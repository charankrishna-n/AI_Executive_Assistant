import {
  updateMeetingStatus, upsertTranscript, upsertSegments,
  upsertSummary, insertActionItems, getMeetingDetail,
} from './meetings.repository';

// ── Speech service client ─────────────────────────────────────────────────────

const SPEECH_SERVICE_URL = process.env.SPEECH_SERVICE_URL ?? 'http://localhost:8001';

interface SpeechSegment {
  speaker: string;
  start: number;
  end: number;
  text: string;
}

interface SpeechResult {
  language: string;
  full_transcript: string;
  segments: SpeechSegment[];
}

async function callSpeechService(audioBuffer: Buffer, filename: string): Promise<SpeechResult> {
  const blob = new Blob([audioBuffer]);
  const form = new FormData();
  form.append('file', blob, filename);

  const res = await fetch(`${SPEECH_SERVICE_URL}/process`, {
    method: 'POST',
    body: form,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`Speech service error ${res.status}: ${text}`);
  }

  return res.json() as Promise<SpeechResult>;
}

// ── Ollama client ─────────────────────────────────────────────────────────────

const OLLAMA_HOST  = process.env.OLLAMA_HOST       ?? 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_CHAT_MODEL  ?? 'llama3.2:1b';

async function ollamaGenerate(prompt: string): Promise<string> {
  const res = await fetch(`${OLLAMA_HOST}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: OLLAMA_MODEL, prompt, stream: false }),
  });

  if (!res.ok) throw new Error(`Ollama error ${res.status}: ${await res.text()}`);
  const data = await res.json() as { response: string };
  return data.response ?? '';
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function stripFences(raw: string): string {
  return raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
}

function safeParse<T>(raw: string, fallback: T): T {
  const start = raw.search(/[{[]/);
  if (start === -1) return fallback;
  try { return JSON.parse(raw.slice(start)); } catch { /* ignore */ }
  try { return JSON.parse(stripFences(raw)); } catch { return fallback; }
}

function extFromMime(mimeType: string): string {
  if (mimeType.includes('webm'))  return 'webm';
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'mp4';
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) return 'mp3';
  if (mimeType.includes('ogg'))   return 'ogg';
  if (mimeType.includes('flac'))  return 'flac';
  return 'wav';
}

// ── Transcription + Diarization ───────────────────────────────────────────────

export async function transcribeMeeting(
  meetingId: string,
  userId: string,
  audioBuffer: Buffer,
  mimeType: string
): Promise<void> {
  const filename = `audio.${extFromMime(mimeType)}`;

  let result: SpeechResult;
  try {
    result = await callSpeechService(audioBuffer, filename);
  } catch (err: any) {
    throw Object.assign(
      new Error(
        `Transcription failed: ${err.message}. ` +
        `Make sure the speech service is running: cd ai-services/speech && python main.py`
      ),
      { statusCode: 503 }
    );
  }

  const fullText = result.full_transcript ?? '';
  const language = result.language ?? 'en';

  await upsertTranscript({ meetingId, userId, transcriptText: fullText, language });

  const segments = (result.segments ?? [])
    .filter(s => s.text.trim().length > 0)
    .map(s => ({
      speaker_label: s.speaker,
      start_time: s.start,
      end_time: s.end,
      text: s.text.trim(),
    }));

  if (segments.length > 0) {
    await upsertSegments(meetingId, segments);
  } else if (fullText) {
    const sentences = fullText.match(/[^.!?]+[.!?]+/g) ?? [fullText];
    await upsertSegments(meetingId, sentences.map((t, i) => ({
      speaker_label: 'Speaker A',
      start_time: i,
      end_time: i + 1,
      text: t.trim(),
    })));
  }
}

// ── Summarization + Action Items via Ollama ───────────────────────────────────

const ANALYSE_PROMPT = `You are an expert meeting analyst. Analyse the meeting transcript below.

Respond with valid JSON only — no markdown, no explanation, no text before or after the JSON:
{
  "overview": "2-3 sentence overview",
  "detailed_summary": "comprehensive paragraph covering all main topics",
  "key_points": ["point 1", "point 2"],
  "decisions": ["decision 1"],
  "unresolved_issues": ["issue 1"],
  "action_items": [
    {
      "task_title": "short action title",
      "description": "details or null",
      "assigned_to": "person name or null",
      "deadline": "YYYY-MM-DD or null",
      "priority": "low|medium|high"
    }
  ]
}

Rules:
- Base everything strictly on the transcript. Do not invent information.
- Use null for unknown action item fields.
- If no action items are mentioned, return an empty array.
- If no decisions were made, return an empty array.

Meeting transcript:
`;

export async function analyseMeeting(
  meetingId: string,
  userId: string,
  transcriptText: string
): Promise<void> {
  // Cap at 8000 chars — llama3.2:1b has a limited context window
  const text = transcriptText.length > 8000
    ? transcriptText.slice(0, 8000) + '\n[transcript truncated]'
    : transcriptText;

  let result: any = null;
  try {
    const raw = await ollamaGenerate(`${ANALYSE_PROMPT}${text}`);
    result = safeParse(raw, null);
  } catch (err: any) {
    console.error(`[Meetings] Ollama analysis failed: ${err.message}`);
  }

  if (!result) {
    await upsertSummary({
      meetingId, userId,
      overview: 'Summary could not be generated — please retry.',
      detailedSummary: '',
      keyPoints: [], decisions: [], unresolvedIssues: [],
    });
    await insertActionItems(meetingId, userId, []);
    return;
  }

  await upsertSummary({
    meetingId,
    userId,
    overview: result.overview ?? '',
    detailedSummary: result.detailed_summary ?? '',
    keyPoints: Array.isArray(result.key_points) ? result.key_points : [],
    decisions: Array.isArray(result.decisions) ? result.decisions : [],
    unresolvedIssues: Array.isArray(result.unresolved_issues) ? result.unresolved_issues : [],
  });

  const items = Array.isArray(result.action_items) ? result.action_items : [];
  await insertActionItems(meetingId, userId, items.map((item: any) => ({
    task_title: String(item.task_title ?? 'Untitled task'),
    description: item.description ?? null,
    assigned_to: item.assigned_to ?? null,
    deadline: item.deadline ?? null,
    priority: ['low', 'medium', 'high'].includes(item.priority) ? item.priority : 'medium',
  })));
}

// ── Full pipeline ─────────────────────────────────────────────────────────────

export async function runProcessingPipeline(
  meetingId: string,
  userId: string,
  audioBuffer: Buffer,
  mimeType: string
): Promise<void> {
  try {
    await updateMeetingStatus(meetingId, 'transcribing');
    await transcribeMeeting(meetingId, userId, audioBuffer, mimeType);

    await updateMeetingStatus(meetingId, 'summarizing');
    const detail = await getMeetingDetail(meetingId, userId);
    const transcriptText = detail?.transcript?.transcript_text ?? '';

    if (transcriptText) {
      await updateMeetingStatus(meetingId, 'extracting_actions');
      await analyseMeeting(meetingId, userId, transcriptText);
    }

    await updateMeetingStatus(meetingId, 'completed');
  } catch (err: any) {
    console.error(`[Meetings] Pipeline failed for ${meetingId}:`, err.message);
    await updateMeetingStatus(meetingId, 'failed', err.message ?? 'Processing failed');
    throw err;
  }
}
