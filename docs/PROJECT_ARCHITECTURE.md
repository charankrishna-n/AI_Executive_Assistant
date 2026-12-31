# Project Architecture — AI Executive Assistant

---

## Overview

AI Executive Assistant is a voice-driven productivity system. The architecture is a monorepo with a Node.js/Express/TypeScript backend, a React/Vite/TypeScript web frontend, a React Native/Expo mobile scaffold, and Python AI microservices (future).

---

## Repository Structure

```
AI-EXECUTIVE-ASSISTANT/
├── backend/                  # Node.js + Express + TypeScript API (port 8080)
│   └── src/
│       ├── config/           # database.ts (pg Pool), env.ts (dotenv config)
│       ├── middleware/       # auth.ts (JWT), errorHandler.ts, requestLogger.ts
│       ├── modules/
│       │   ├── email/        # Gmail OAuth + CRUD (COMPLETED)
│       │   ├── calendar/     # Google Calendar OAuth + CRUD (COMPLETED)
│       │   ├── auth/         # (empty — Phase 3)
│       │   ├── chatbot/      # (empty — Phase 8)
│       │   ├── documents/    # (empty — Phase 7)
│       │   ├── meetings/     # (empty — Phase 6)
│       │   ├── reminders/    # (empty — Phase 9)
│       │   ├── tasks/        # (empty — Phase 9)
│       │   ├── users/        # (empty — Phase 3)
│       │   └── voice/        # (empty — Phase 8)
│       ├── routes/           # health.ts
│       ├── types/            # api.ts (shared types)
│       ├── utils/            # encryption.ts (AES-256-GCM)
│       └── app.ts            # Express entry point
│
├── frontend/
│   ├── web/                  # React 19 + Vite 8 + TypeScript + Tailwind CSS v4 (port 5173)
│   │   └── src/
│   │       ├── components/   # layout/ (AppLayout, Sidebar, Topbar), ui/ (Card, StatCard, PlaceholderPage)
│   │       ├── lib/          # api.ts (fetch wrapper with JWT)
│   │       ├── pages/
│   │       │   ├── emails/   # EmailsPage.tsx, useEmail.ts (COMPLETED)
│   │       │   ├── calendar/ # CalendarPage.tsx, useCalendar.ts, calendar.types.ts (COMPLETED)
│   │       │   ├── assistant/# (empty)
│   │       │   ├── DashboardPage.tsx
│   │       │   ├── AssistantPage.tsx (placeholder)
│   │       │   └── index.tsx (placeholder pages for all other modules)
│   │       └── router.tsx
│   ├── mobile/               # React Native + Expo scaffold (no screens)
│   └── shared/               # (empty)
│
├── ai-services/              # Python microservices (all empty — future phases)
│   ├── speech/               # Whisper STT
│   ├── diarization/          # Speaker identification
│   ├── summarization/        # BART/DistilBART
│   └── rag/                  # RAG pipeline
│
├── database/
│   ├── migrations/
│   │   ├── 001_create_users_and_email_integrations.sql
│   │   └── 002_create_calendar_integrations.sql
│   └── seeds/                # (empty)
│
└── docs/
    ├── PROJECT_STATUS.md
    ├── PROJECT_ARCHITECTURE.md
    └── CALENDAR_INTEGRATION_AUDIT.md
```

---

## Technology Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Web Frontend | React | 19 |
| Web Frontend | Vite | 8 |
| Web Frontend | TypeScript | ~7.0 |
| Web Frontend | Tailwind CSS | v4 |
| Web Frontend | React Router | v7 |
| Mobile | React Native + Expo | scaffold only |
| Backend | Node.js + Express | 4 |
| Backend | TypeScript | 5.4 |
| Database | Supabase PostgreSQL (via `pg`) | 8.12 |
| Auth | JWT (`jsonwebtoken`) | 9 |
| Encryption | AES-256-GCM (Node.js `crypto`) | built-in |
| Email | Gmail API (`@googleapis/gmail`) | v22 |
| Calendar | Google Calendar API (`googleapis`) | v189 |
| AI (future) | Whisper, BART, DistilBART, RAG | — |

---

## Backend Architecture

### Module Pattern
Each feature module contains:
- `*.routes.ts` — Express Router with `requireAuth` middleware
- `*.controller.ts` — Request/response handling, input validation
- `*.service.ts` — Business logic, OAuth state management
- `*.repository.ts` — Database queries (pg Pool), token encryption/decryption
- `*.types.ts` — TypeScript interfaces
- `*.oauth.ts` — OAuth2 client creation, auth URL generation, token exchange/refresh
- `*.service.ts` (for Google APIs) — Authenticated API calls

### Authentication Flow
- JWT tokens are stored in browser `localStorage` as `auth_token`
- `requireAuth` middleware extracts `Bearer` token, verifies with `JWT_SECRET`, sets `req.userId` from `payload.sub`
- No login UI yet — tokens must be generated manually via `gen-token.js`

### OAuth Flow (Gmail & Calendar)
1. Frontend calls `GET /connect` → backend generates auth URL with random state (stored in-memory Map with 10-min TTL)
2. User redirected to Google consent screen
3. Google redirects to `/callback?code=...&state=...`
4. Backend validates state, exchanges code for tokens, encrypts and stores in DB
5. Redirects to frontend with `?connected=true` or `?error=...`

### Token Encryption
- Algorithm: AES-256-GCM
- Key: 32-byte key from `GOOGLE_TOKEN_ENCRYPTION_KEY` env var (64 hex chars)
- Format: `base64(IV[12] + AuthTag[16] + Ciphertext)`
- Tokens are never logged or returned in API responses

### Token Refresh
- Checked on every authenticated API call
- Refreshed if expiry is within 5 minutes
- On refresh failure: integration status set to `error`, 401 returned to client

---

## Database Schema

### `users`
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | gen_random_uuid() |
| email | VARCHAR(255) UNIQUE | |
| display_name | VARCHAR(255) | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

### `email_integrations`
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK → users | CASCADE DELETE |
| provider | VARCHAR(50) | 'gmail' |
| email_address | VARCHAR(255) | |
| encrypted_access_token | TEXT | AES-256-GCM |
| encrypted_refresh_token | TEXT | AES-256-GCM |
| token_expiry | TIMESTAMPTZ | |
| granted_scopes | TEXT | |
| connection_status | VARCHAR(20) | connected/disconnected/error |
| UNIQUE | (user_id, provider) | |

### `calendar_integrations`
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK → users | CASCADE DELETE |
| email_address | VARCHAR(255) | |
| encrypted_access_token | TEXT | AES-256-GCM |
| encrypted_refresh_token | TEXT | AES-256-GCM |
| token_expiry | TIMESTAMPTZ | |
| granted_scopes | TEXT | |
| connection_status | VARCHAR(20) | connected/disconnected/error |
| UNIQUE | (user_id) | one calendar per user |

---

## API Routes

### Health
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | None | Health check + DB connectivity |

### Email (Gmail)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/oauth/google/email/connect` | JWT | Get OAuth authorization URL |
| GET | `/api/v1/oauth/google/email/callback` | None | OAuth callback from Google |
| GET | `/api/v1/oauth/google/email/status` | JWT | Connection status |
| POST | `/api/v1/oauth/google/email/disconnect` | JWT | Remove integration |
| GET | `/api/v1/oauth/google/email/messages` | JWT | List inbox messages |
| GET | `/api/v1/oauth/google/email/messages/:id` | JWT | Get message detail |
| GET | `/api/v1/oauth/google/email/search` | JWT | Search messages |
| POST | `/api/v1/oauth/google/email/send` | JWT | Send email |
| POST | `/api/v1/oauth/google/email/drafts` | JWT | Create draft |
| PATCH | `/api/v1/oauth/google/email/messages/:id/read` | JWT | Mark read/unread |
| PATCH | `/api/v1/oauth/google/email/messages/:id/archive` | JWT | Archive message |

### Calendar (Google Calendar)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/oauth/google/calendar/connect` | JWT | Get OAuth authorization URL |
| GET | `/api/v1/oauth/google/calendar/callback` | None | OAuth callback from Google |
| GET | `/api/v1/oauth/google/calendar/status` | JWT | Connection status |
| POST | `/api/v1/oauth/google/calendar/disconnect` | JWT | Remove integration |
| GET | `/api/v1/oauth/google/calendar/events` | JWT | List events (timeMin, timeMax required) |
| GET | `/api/v1/oauth/google/calendar/events/:id` | JWT | Get event detail |
| POST | `/api/v1/oauth/google/calendar/events` | JWT | Create event |
| PATCH | `/api/v1/oauth/google/calendar/events/:id` | JWT | Update event |
| DELETE | `/api/v1/oauth/google/calendar/events/:id` | JWT | Delete event |
| GET | `/api/v1/oauth/google/calendar/availability` | JWT | Free/busy + available slots |

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| PORT | Yes | Backend port (8080 in dev) |
| NODE_ENV | Yes | development/production |
| DB_HOST | Yes | Supabase PostgreSQL host |
| DB_PORT | Yes | Database port (6543 for Supabase pooler) |
| DB_NAME | Yes | Database name |
| DB_USER | Yes | Database user |
| DB_PASSWORD | Yes | Database password |
| DB_SSL | Yes | true for Supabase |
| JWT_SECRET | Yes | Min 32 chars |
| JWT_EXPIRES_IN | No | Default 7d |
| GOOGLE_CLIENT_ID | Yes | Google OAuth client ID |
| GOOGLE_CLIENT_SECRET | Yes | Google OAuth client secret |
| GOOGLE_REDIRECT_URI | Yes | Gmail callback: `http://localhost:8080/api/v1/oauth/google/email/callback` |
| GOOGLE_CALENDAR_REDIRECT_URI | Yes | Calendar callback: `http://localhost:8080/api/v1/oauth/google/calendar/callback` |
| GOOGLE_TOKEN_ENCRYPTION_KEY | Yes | 64 hex chars (32 bytes) |
| ALLOWED_ORIGINS | Yes | CORS origins |
| FRONTEND_URL | Yes | For OAuth redirects |

---

## Frontend Architecture

- Vite dev server proxies `/api` → `http://localhost:8080`
- `lib/api.ts` — thin fetch wrapper, reads JWT from `localStorage.auth_token`, throws on non-2xx
- All pages use React hooks for data fetching (no external state library)
- Design system: inline styles with consistent color tokens (`#172033`, `#3B82F6`, `#7C3AED`, etc.)
- No CSS-in-JS library — Tailwind utility classes + inline style overrides
