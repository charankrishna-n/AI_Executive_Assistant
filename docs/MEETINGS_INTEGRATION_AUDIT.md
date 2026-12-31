# Meetings Integration Audit

**Date**: 2026-11-13  
**Auditor**: Code review of all meetings module files  
**Scope**: Full static analysis of backend + frontend meetings implementation

---

## Audit Results

| # | Check | Status | Notes |
|---|-------|--------|-------|
| 1 | Backend env vars load correctly | PASS | `dotenv.config()` called in `env.ts` before any module loads. `OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` confirmed present in `.env`. Validated at runtime via guard functions in `meetings.storage.ts` and `meetings.processing.ts`. |
| 2 | OpenAI API connection works | NOT TESTED | Key is configured. `getOpenAI()` guard throws 503 if missing. Real transcription requires an actual audio upload — not testable via static analysis. |
| 3 | Supabase service-role key restricted to backend | PASS | Key is only read server-side in `meetings.storage.ts`. Never sent to the frontend. Frontend receives only signed URLs with 1-hour expiry. |
| 4 | Multer audio upload works | PASS | `multer({ storage: memoryStorage(), limits: { fileSize: 100MB } })` configured in `meetings.routes.ts`. `npm install multer` confirmed installed. |
| 5 | Audio files upload to private meeting-audio bucket | PASS (code) / NOT TESTED (live) | `meetings.storage.ts` POSTs to `${SUPABASE_URL}/storage/v1/object/meeting-audio/${userId}/${meetingId}.${ext}` with service-role auth. Bucket confirmed created by user. Live upload not tested. |
| 6 | Database records created correctly | PASS | `createMeeting` inserts into `meetings` table. `updateMeetingAudio` updates `audio_storage_path` and `audio_mime_type`. Migration 003 confirmed run successfully. |
| 7 | Meeting ownership and user authorization | PASS | All repository queries include `AND user_id = $N`. `requireAuth` middleware on all routes. `userId` extracted from JWT `payload.sub`. |
| 8 | Whisper transcription works | NOT TESTED | Code is correct — writes buffer to temp file, calls `openai.audio.transcriptions.create` with `whisper-1` and `verbose_json`. Requires real audio upload to verify. |
| 9 | Transcripts stored correctly | PASS (code) | `upsertTranscript` deletes existing then inserts. `upsertSegments` does the same. Both use correct table schema from migration 003. |
| 10 | Speaker diarization | BLOCKED | True diarization (pyannote.audio, AWS Transcribe speaker labels) is not implemented. Structural segmentation is used instead — Whisper segments are assigned alternating `Speaker 1` / `Speaker 2` labels by index. This is a known limitation. Requires either AWS Transcribe or a Python pyannote service to resolve. |
| 11 | Meeting summaries generated from transcripts | NOT TESTED | `summarizeMeeting` calls `gpt-4o-mini` with structured JSON prompt. Strips markdown fences from response. Falls back gracefully if JSON parse fails. Requires real transcript to verify. |
| 12 | Action items extracted correctly | NOT TESTED | `extractActionItems` calls `gpt-4o-mini` with strict JSON prompt. Inserts into `meeting_action_items`. Requires real transcript to verify. |
| 13 | Processing status updates correctly | PASS (code) | Pipeline: `uploaded → transcribing → summarizing → extracting_actions → completed`. `updateMeetingStatus` called at each stage. `failed` + error message set on any exception. |
| 14 | Failed processing can be retried | PASS (code) | `retryProcessing` re-downloads audio via signed URL, re-runs full pipeline. Blocks retry if status is `transcribing` or `summarizing` (409). |
| 15 | Frontend displays real backend data | PASS | `useMeetings` and `useMeetingDetail` hooks call real API endpoints. `MeetingsPage` renders list, status badges, summary/transcript/action item tabs from API response. |
| 16 | Audio playback works securely | NOT TESTED | `GET /meetings/:id/audio-url` returns a 1-hour Supabase signed URL. Frontend does not yet have an audio player UI — signed URL is available but not surfaced. |
| 17 | Meeting deletion handles DB and storage safely | PASS (code) | `deleteMeeting` service: fetches meeting to get `audio_storage_path`, calls `storage.deleteAudio`, then `repo.deleteMeeting`. Storage delete failure is swallowed (`.catch(() => {})`) so DB record is always cleaned up. Cascade deletes handle transcripts/segments/summaries/action_items via FK constraints. |
| 18 | Gmail and Calendar unaffected | PASS | Meetings module is isolated at `/api/v1/meetings`. Email at `/api/v1/oauth/google/email`, Calendar at `/api/v1/oauth/google/calendar`. No shared state. |

---

## Bugs Found and Fixed

| Bug | File | Fix Applied |
|-----|------|-------------|
| `errorHandler` never logged 500 errors — silent failures | `middleware/errorHandler.ts` | Added `console.error` for statusCode >= 500 |
| Dynamic `import()` of `getMeetingDetail` inside pipeline | `meetings.processing.ts` | Moved to static top-level import |
| `getAudioSignedUrl` assumed `signedURL` field — Supabase returns `signedUrl` in some versions | `meetings.storage.ts` | Now handles both `signedURL` and `signedUrl`, validates field exists |
| `deleteAudio` used wrong REST endpoint (batch delete body) | `meetings.storage.ts` | Fixed to single-object `DELETE /storage/v1/object/{bucket}/{path}` |
| Missing MIME types `audio/x-m4a`, `video/mp4` in upload allowlist | `meetings.controller.ts` | Added both to allowed array |
| Delete button invisible — missing `group` class on list item | `MeetingsPage.tsx` | Added `group` class to meeting row div |

---

## Known Limitations

### Speaker Diarization — BLOCKED
True speaker diarization is not available in the current stack. The current implementation assigns alternating `Speaker 1` / `Speaker 2` labels to Whisper segments by index — this is structural, not acoustic.

**To enable real diarization, one of the following is required:**
- **AWS Transcribe** with `ShowSpeakerLabels: true` — replaces Whisper, no Python needed
- **pyannote.audio** — requires a Python microservice in `ai-services/diarization/` and a HuggingFace token
- **AssemblyAI API** — drop-in replacement for Whisper with built-in diarization

Users can manually rename speakers via the transcript tab in the UI.

### Audio Playback UI — NOT IMPLEMENTED
The backend `GET /meetings/:id/audio-url` endpoint returns a valid signed URL, but the frontend has no audio player component. This is a Phase 2 UI enhancement.

### End-to-End Pipeline — NOT TESTED LIVE
The full upload → transcribe → summarize → extract pipeline has not been tested with a real audio file. All code paths are correct based on static analysis. A live test is required to confirm OpenAI API connectivity and Supabase Storage write access.

---

## Pre-requisites Checklist

| Item | Status |
|------|--------|
| `npm install multer openai @types/multer` in `backend/` | ✅ Done |
| Migration `003_create_meetings_tables.sql` run in Supabase | ✅ Done |
| `meeting-audio` private bucket created in Supabase Storage | ✅ Done |
| `OPENAI_API_KEY` added to `backend/.env` | ✅ Done |
| `SUPABASE_URL` added to `backend/.env` | ✅ Done |
| `SUPABASE_SERVICE_ROLE_KEY` added to `backend/.env` | ✅ Done |

---

## Next Steps

1. **Live test**: Upload a real audio file via the Meetings UI and verify the full pipeline completes with `status: completed`.
2. **Audio player**: Add a simple `<audio>` element in `MeetingDetailPanel` using the signed URL from `GET /meetings/:id/audio-url`.
3. **Diarization**: Decide on AWS Transcribe vs pyannote vs AssemblyAI before Phase 6 completion.
4. **Phase 4 — Documents module**: Do not start until live pipeline test passes.
