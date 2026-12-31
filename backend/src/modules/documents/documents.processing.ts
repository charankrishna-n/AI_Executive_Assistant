import {
  updateDocumentStatus, updateDocumentExtraction, updateDocumentSummary,
} from './documents.repository';

const STOP_WORDS = new Set([
  'the','a','an','and','or','but','in','on','at','to','for','of','with',
  'is','are','was','were','be','been','being','have','has','had','do','does',
  'did','will','would','could','should','may','might','this','that','these',
  'those','it','its','i','we','you','he','she','they','their','our','your',
]);

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/\b[a-z]{3,}\b/g) ?? [];
}

function extractiveSummarize(text: string): { summary: string; keyPoints: string[] } {
  const sentences = text.match(/[^.!?\n]+[.!?]*/g)
    ?.map(s => s.trim()).filter(s => s.length > 30) ?? [];
  if (sentences.length === 0) return { summary: '', keyPoints: [] };

  const freq: Record<string, number> = {};
  for (const word of tokenize(text)) {
    if (!STOP_WORDS.has(word)) freq[word] = (freq[word] ?? 0) + 1;
  }

  const scored = sentences.map((s, i) => {
    const words = tokenize(s).filter(w => !STOP_WORDS.has(w));
    const score = words.reduce((sum, w) => sum + (freq[w] ?? 0), 0) / (words.length || 1);
    return { s, score, i };
  });

  const topSorted = [...scored].sort((a, b) => b.score - a.score);
  const topIndices = new Set(topSorted.slice(0, 5).map(x => x.i));

  const summary = scored.filter(x => topIndices.has(x.i)).map(x => x.s).join(' ');
  const keyPoints = topSorted.filter(x => !topIndices.has(x.i)).slice(0, 5).map(x => x.s);

  return { summary, keyPoints };
}

export async function extractText(
  buffer: Buffer, fileType: string
): Promise<{ text: string; wordCount: number; pageCount?: number }> {
  if (fileType === 'txt' || fileType === 'md') {
    const text = buffer.toString('utf-8');
    return { text, wordCount: text.split(/\s+/).filter(Boolean).length };
  }
  if (fileType === 'pdf') {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(buffer);
    const text = data.text ?? '';
    return { text, wordCount: text.split(/\s+/).filter(Boolean).length, pageCount: data.numpages ?? undefined };
  }
  if (fileType === 'docx') {
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value ?? '';
    return { text, wordCount: text.split(/\s+/).filter(Boolean).length };
  }
  throw new Error(`Unsupported file type: ${fileType}`);
}

export async function runDocumentPipeline(
  documentId: string, buffer: Buffer, fileType: string, userId?: string
): Promise<void> {
  try {
    await updateDocumentStatus(documentId, 'extracting');
    const { text, wordCount, pageCount } = await extractText(buffer, fileType);
    await updateDocumentExtraction(documentId, { extractedText: text, wordCount, pageCount });

    if (text.trim().length > 0) {
      await updateDocumentStatus(documentId, 'summarizing');
      const { summary, keyPoints } = extractiveSummarize(text);
      await updateDocumentSummary(documentId, summary, keyPoints);
    }

    await updateDocumentStatus(documentId, 'completed');

    // Trigger RAG indexing async — non-fatal
    if (text.trim().length > 0 && userId) {
      import('../chatbot/chatbot.service').then(({ indexDocumentForRag }) => {
        indexDocumentForRag(documentId, userId, text).catch(err =>
          console.warn(`[RAG] Indexing skipped for ${documentId}:`, err.message)
        );
      }).catch(() => {});
    }
  } catch (err: any) {
    console.error(`[Documents] Pipeline failed for ${documentId}:`, err.message);
    await updateDocumentStatus(documentId, 'failed', err.message ?? 'Processing failed');
    throw err;
  }
}
