# Meetings Module Analysis — AI Executive Assistant

_Created: Phase 6 (Meetings Implementation)_

---

## Existing State

### Backend — `backend/src/modules/meetings/`
- **Status: EMPTY** — directory exists, zero files inside.

### Frontend — `frontend/web/src/pages/`
- **Status: PLACEHOLDER ONLY** — `MeetingsPage` in `index.tsx` renders a static card with no functionality.

### AI Services
- `ai-services/speech/` — empty
- `ai-services/diarization/` — empty
- `ai-services/summarization/` — empty
- All four ai-services directories are completely empty. No Python code, no requirements.txt, no models configured.

### Database
- No meetings-related tables exist. Only `users`, `email_integrations`, `calendar_integrations`.

### Dependencies
- No audio processing, file upload, or AI/ML packages installed in backend.
- No Whisper, OpenAI, or transcription API configured.
- No Supabase Storage client installed.
- `multer` (file upload middleware) not installed.

---

## Architecture Decision: Whisper via OpenAI API

The ai-services directories are empty. Running local Whisper requires Python, CUDA/CPU setup, and significant infrastructure. For this project the pragmatic choice is:

- **Transcription**: OpenAI Whisper API (`openai` npm package, `whisper-1` model)
- **Summarization + Action Items**: OpenAI GPT-4o-mini via chat completions
- **Speaker Diarization**: Structural diarization via transcript segmentation (true speaker diarization requires pyannote.audio which needs Python — this will be clearly marked BLOCKED until Python service is added)

This approach:
- Uses existing Node.js/TypeScript backend
- Requires only `OPENAI_API_KEY` environment variable
- Produces real transcripts from real audio
- Does not fake AI output

---

## Implementation Plan

### Database (Migration 003)
- `meetings` table
- `meeting_transcripts` table
- `meeting_segments` table
- `meeting_summaries` table
- `meeting_action_items` table

### Backend
- `meetings.types.ts`
- `meetings.repository.ts`
- `meetings.service.ts`
- `meetings.controller.ts`
- `meetings.routes.ts`
- `meetings.processing.ts` (pipeline orchestration)

### Frontend
- `frontend/web/src/pages/meetings/MeetingsPage.tsx`
- `frontend/web/src/pages/meetings/useMeetings.ts`
- `frontend/web/src/pages/meetings/meetings.types.ts`

### Audio Storage
- Supabase Storage via REST API (no additional SDK needed — uses fetch with service role key)
- Private bucket: `meeting-audio`
- Path pattern: `{userId}/{meetingId}.{ext}`

### Processing Pipeline
```
Upload Audio → Store in Supabase Storage → Transcribe (Whisper API)
→ Segment by speaker (structural) → Summarize (GPT-4o-mini)
→ Extract action items (GPT-4o-mini) → Save to DB → Display
```

### Processing States
`uploaded` → `transcribing` → `summarizing` → `extracting_actions` → `completed` | `failed`

---

## Blockers Identified

| Blocker | Impact | Resolution |
|---------|--------|------------|
| `OPENAI_API_KEY` not in `.env` | Transcription + summarization BLOCKED | User must add key |
| `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` not in `.env` | Audio storage BLOCKED | User must add keys |
| True speaker diarization (pyannote) | Diarization BLOCKED | Python service needed in future phase |
| `multer` not installed | File upload blocked | Install during implementation |
| `openai` npm package not installed | Whisper API blocked | Install during implementation |

---

## What Will Be Implemented

| Feature | Implementation |
|---------|---------------|
| Audio file upload (WAV/MP3/M4A/WebM) | multer + Supabase Storage |
| Browser microphone recording | MediaRecorder API (frontend) |
| Whisper transcription | OpenAI API (real, not mocked) |
| Speaker segmentation | Structural (paragraph breaks, not true diarization) |
| Meeting summarization | GPT-4o-mini |
| Action item extraction | GPT-4o-mini |
| Meeting history | PostgreSQL |
| Audio playback | HTML5 audio element |
| Processing status polling | Frontend polling every 3s |

## What Will NOT Be Implemented (This Phase)

| Feature | Reason |
|---------|--------|
| True speaker diarization | Requires Python/pyannote.audio |
| Real-time streaming transcription | Out of scope |
| Background job queue (Bull/Redis) | Overkill for current scale — async processing in-request |
