# AI Executive Assistant

An intelligent, voice-driven productivity system that helps users manage their daily workflow through AI-powered email management, calendar scheduling, meeting transcription, document search, and context-aware conversations.

---

## Project Structure

```
AI-EXECUTIVE-ASSISTANT/
├── backend/                  # Node.js + Express + TypeScript API
│   └── src/
│       ├── config/           # Database & environment config
│       ├── routes/           # API route definitions
│       ├── controllers/      # Request handlers
│       ├── services/         # Business logic
│       ├── middleware/        # Auth, logging, error handling
│       ├── modules/          # Feature modules (auth, email, calendar, etc.)
│       ├── types/            # Shared TypeScript types
│       └── app.ts            # Express entry point
│
├── frontend/
│   ├── web/                  # React + Vite + TypeScript + Tailwind CSS
│   ├── mobile/               # React Native + Expo + TypeScript
│   └── shared/               # Shared types and utilities
│
├── ai-services/              # Python AI microservices (future)
│   ├── speech/               # Whisper speech-to-text
│   ├── diarization/          # Speaker identification
│   ├── summarization/        # BART/DistilBART summarization
│   └── rag/                  # RAG pipeline
│
├── database/
│   ├── migrations/           # SQL migration files
│   └── seeds/                # Seed data
│
└── docs/                     # Architecture and API documentation
```

---

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Web Frontend | React 19, Vite 8, TypeScript, Tailwind CSS v4, React Router v7 |
| Mobile | React Native, Expo, TypeScript |
| Backend | Node.js, Express 4, TypeScript |
| Database | Supabase PostgreSQL (via `pg`) |
| Auth | JWT + OAuth 2.0 (Google) |
| AI | Whisper, BART, DistilBART, RAG |
| Integrations | Gmail API, Google Calendar API |
| Real-time | WebSockets (`ws`) |

---

## Getting Started

### Prerequisites
- Node.js 20+
- npm 10+
- A Supabase project (for database)
- Google Cloud project (for OAuth + Gmail/Calendar APIs)

### Backend

```bash
cd backend
cp .env.example .env
# Fill in your credentials in .env
npm install
npm run dev
```

API runs at: `http://localhost:5000`

Health check: `GET http://localhost:5000/api/health`

### Web Frontend

```bash
cd frontend/web
npm install
npm run dev
```

Web app runs at: `http://localhost:5173`

### Mobile

```bash
cd frontend/mobile
npm install
npm run android   # Android
npm run ios       # iOS (macOS only)
npm run web       # Expo web
```

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure:

| Variable | Description |
|----------|-------------|
| `PORT` | Backend server port (default: 5000) |
| `DB_HOST` | Supabase PostgreSQL host |
| `DB_PORT` | Database port (default: 5432) |
| `DB_NAME` | Database name |
| `DB_USER` | Database user |
| `DB_PASSWORD` | Database password |
| `DB_SSL` | Enable SSL (`true` for Supabase) |
| `JWT_SECRET` | JWT signing secret (min 32 chars) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check + database connectivity |

More endpoints will be added as modules are implemented.

---

## Remaining Configuration

Before running the application:

1. **Supabase**: Create a project at [supabase.com](https://supabase.com), get the connection string from Project Settings → Database.
2. **Google OAuth**: Create credentials at [console.cloud.google.com](https://console.cloud.google.com), enable Gmail API and Google Calendar API.
3. **JWT Secret**: Generate a secure random string (min 32 characters).
4. **Database Schema**: Run migrations (to be implemented in Phase 2).

---

## Development Phases

- [x] **Phase 1** — Foundation: monorepo structure, backend API, web dashboard shell, mobile scaffold
- [ ] **Phase 2** — Database schema and migrations
- [ ] **Phase 3** — Authentication (JWT + Google OAuth)
- [ ] **Phase 4** — Email module (Gmail API)
- [ ] **Phase 5** — Calendar module (Google Calendar API)
- [ ] **Phase 6** — Meetings (transcription + summarization)
- [ ] **Phase 7** — Documents (upload + RAG search)
- [ ] **Phase 8** — AI Assistant (voice + chat)
- [ ] **Phase 9** — Tasks & Reminders
- [ ] **Phase 10** — Real-time notifications (WebSockets)
