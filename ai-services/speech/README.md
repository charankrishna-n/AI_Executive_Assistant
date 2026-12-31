# Speech Processing Microservice

Local AI speech processing using OpenAI Whisper (transcription) and simple-diarizer (speaker identification).

## Setup

```bash
cd ai-services/speech

# Create virtual environment
python -m venv venv

# Activate (Windows)
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

## Run

```bash
# With venv activated
python main.py
```

Service runs at: `http://localhost:8001`

Health check: `GET http://localhost:8001/health`

## Whisper Model Size

Set the `WHISPER_MODEL` environment variable to control accuracy vs speed:

| Model  | Size   | Speed  | Accuracy |
|--------|--------|--------|----------|
| tiny   | 75 MB  | Fast   | Basic    |
| base   | 145 MB | Fast   | Good     |
| small  | 461 MB | Medium | Better   |
| medium | 1.5 GB | Slow   | Best local |

Default is `base`. To use a different model:

```bash
set WHISPER_MODEL=small
python main.py
```

## Notes

- First run downloads the Whisper model (~145 MB for base).
- Diarization uses x-vector embeddings — no Hugging Face token required.
- If diarization fails for any reason, the service falls back to single-speaker output gracefully.
