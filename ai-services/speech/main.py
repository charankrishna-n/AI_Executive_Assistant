"""
AI Executive Assistant — Speech Processing Microservice
Handles: transcription (Whisper) + speaker diarization (simple-diarizer)
Runs on: http://localhost:8001
"""

import os
import tempfile
import traceback
from pathlib import Path

import whisper
from simple_diarizer.diarizer import Diarizer
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse

app = FastAPI(title="Speech Processing Service")

# ── Model loading (done once at startup) ─────────────────────────────────────

WHISPER_MODEL_SIZE = os.getenv("WHISPER_MODEL", "base")  # tiny | base | small | medium | large
_whisper_model = None
_diarizer = None


def get_whisper():
    global _whisper_model
    if _whisper_model is None:
        print(f"[Speech] Loading Whisper model: {WHISPER_MODEL_SIZE}")
        _whisper_model = whisper.load_model(WHISPER_MODEL_SIZE)
        print("[Speech] Whisper model loaded")
    return _whisper_model


def get_diarizer():
    global _diarizer
    if _diarizer is None:
        print("[Speech] Loading diarizer")
        # Patch torch.hub._check_repo_is_trusted to bypass the interactive prompt
        # for snakers4/silero-vad which is required by simple-diarizer.
        import torch.hub as _hub
        _original_check = _hub._check_repo_is_trusted
        def _patched_check(repo_owner, repo_name, caller_name, trust_repo=None):
            if f"{repo_owner}/{repo_name}" == "snakers4/silero-vad":
                return
            return _original_check(repo_owner, repo_name, caller_name, trust_repo)
        _hub._check_repo_is_trusted = _patched_check
        try:
            _diarizer = Diarizer(
                embed_model="xvec",
                cluster_method="sc",
            )
        finally:
            _hub._check_repo_is_trusted = _original_check
        print("[Speech] Diarizer loaded")
    return _diarizer


# ── Helpers ───────────────────────────────────────────────────────────────────

def assign_speakers_to_segments(whisper_segments: list, diar_segments: list) -> list:
    """
    Map Whisper word-level segments to diarization speaker labels.
    For each Whisper segment, find the diarization segment with the most overlap.
    Falls back to 'Speaker A' if diarization produced no results.
    """
    if not diar_segments:
        return [
            {
                "speaker": "Speaker A",
                "start": float(s["start"]),
                "end": float(s["end"]),
                "text": s["text"].strip(),
            }
            for s in whisper_segments
            if s["text"].strip()
        ]

    result = []
    for seg in whisper_segments:
        text = seg["text"].strip()
        if not text:
            continue

        seg_start = float(seg["start"])
        seg_end = float(seg["end"])
        best_speaker = "Speaker A"
        best_overlap = -1.0

        for d in diar_segments:
            overlap_start = max(seg_start, float(d["start"]))
            overlap_end = min(seg_end, float(d["end"]))
            overlap = max(0.0, overlap_end - overlap_start)
            if overlap > best_overlap:
                best_overlap = overlap
                # Convert numeric speaker index to letter label
                idx = int(d.get("label", 0))
                best_speaker = f"Speaker {chr(65 + idx % 26)}"

        result.append({
            "speaker": best_speaker,
            "start": seg_start,
            "end": seg_end,
            "text": text,
        })

    return result


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "whisper_model": WHISPER_MODEL_SIZE}


@app.post("/process")
async def process_audio(file: UploadFile = File(...)):
    """
    Accepts an audio file, returns:
    {
      "language": "en",
      "full_transcript": "...",
      "segments": [
        { "speaker": "Speaker A", "start": 0.0, "end": 5.2, "text": "..." }
      ]
    }
    """
    # Save upload to a temp file (Whisper needs a file path)
    suffix = Path(file.filename or "audio.wav").suffix or ".wav"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(await file.read())
        tmp_path = tmp.name

    try:
        # ── Transcription ─────────────────────────────────────────────────────
        model = get_whisper()
        print(f"[Speech] Transcribing {tmp_path}")
        result = model.transcribe(tmp_path, word_timestamps=False, verbose=False)

        full_transcript: str = result.get("text", "").strip()
        language: str = result.get("language", "en")
        whisper_segments: list = result.get("segments", [])

        # ── Diarization ───────────────────────────────────────────────────────
        diar_segments = []
        try:
            diarizer = get_diarizer()
            print("[Speech] Running diarization")
            # simple-diarizer returns list of dicts: {start, end, label}
            diar_segments = diarizer.diarize(tmp_path, num_speakers=None)
            print(f"[Speech] Diarization found {len(set(d['label'] for d in diar_segments))} speaker(s)")
        except Exception as diar_err:
            # Diarization failure is non-fatal — fall back to single speaker
            print(f"[Speech] Diarization failed (non-fatal): {diar_err}")
            diar_segments = []

        # ── Merge ─────────────────────────────────────────────────────────────
        segments = assign_speakers_to_segments(whisper_segments, diar_segments)

        return JSONResponse({
            "language": language,
            "full_transcript": full_transcript,
            "segments": segments,
        })

    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        os.unlink(tmp_path)


if __name__ == "__main__":
    import uvicorn
    # Pre-load models at startup
    get_whisper()
    get_diarizer()
    uvicorn.run(app, host="0.0.0.0", port=8001)
