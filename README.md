# DocuMind – AI Document Workspace

> INFO 6150 · Fall 2026 · Final Project

DocuMind lets a team **upload documents (invoices, contracts, policies…), have an LLM summarise them and extract the key fields, confirm those fields, ask questions with cited answers, share documents, and send them through a manager approval workflow** – with an admin console and audit trail.

**Live URL:** https://documindpro.netlify.app · **API docs (Swagger):** `https://documind-api-zwzn.onrender.com/docs`

## Features

| Area | What you get |
|---|---|
| **Roles** | Admin · Manager · Employee (role-based UI *and* API access control) |
| **Auth** | Email + password (bcrypt), server-side sessions in MongoDB, **Sign in with Google (OAuth 2.0)** |
| **Documents** | Upload (PDF, DOCX, TXT, MD, CSV, PNG/JPG/WEBP), full CRUD, search, filters, pagination, download |
| **AI** | Auto summary + category + tags + key-field extraction; scanned PDFs/images read via Gemini vision; **chatbot with source citations** per document or across the workspace |
| **Human in the loop** | AI-extracted fields are editable and must be *confirmed* by the owner |
| **Workflow** | Draft → In review → Approved / Rejected (atomic transitions, reviewer notes, history) |
| **Sharing** | Share with view/comment access, optional expiry date, revoke any time |
| **Export** | Extracted data as CSV / JSON / TXT |
| **Admin** | User management, analytics dashboard, audit log of every important action |
| **Quality** | Validation on client + server, rate limiting, consistent error responses, optimistic concurrency |

## Team

| Member | Main responsibility |
|---|---|
| Neelu | Repo and integration, dashboard and due-date alerts, analytics, deployment, documentation |
| Karthik | Authentication, sessions, roles, user management, Google OAuth |
| Nidhi | Upload, documents, sharing, review workflow, export |
| Yikai | Gemini integration, extraction, chatbot, AI testing |

## Tech stack

- **Frontend:** React 18 (Vite) · React Router · **Tailwind CSS** · Axios · lucide-react · react-markdown
- **Backend:** Node.js · Express 4 · **MVC** (models / controllers / routes) · REST
- **Database:** MongoDB (Mongoose)
- **Security:** bcrypt, express-session + connect-mongo, Passport (Google OAuth 2.0), helmet, CORS, express-validator, express-rate-limit
- **Uploads:** Multer (local disk) with type / size / signature validation
- **AI:** Google Gemini API (free tier) via REST – no SDK
- **Docs:** Swagger UI (OpenAPI 3) at `/docs`

## Project structure

```
documind/
├─ client/                 React app
│  └─ src/ pages/ components/ context/ api.js
├─ server/
│  ├─ src/
│  │  ├─ models/           User, Document, ChatMessage, Activity
│  │  ├─ controllers/      auth, user, document, chat, admin
│  │  ├─ routes/           route definitions + validation rules
│  │  ├─ middleware/       auth (RBAC), upload (Multer), validate, error
│  │  ├─ services/         ai, extract, retrieval, processing, audit
│  │  ├─ config/           db, passport, swagger
│  │  ├─ app.js · server.js · seed.js
│  └─ uploads/             stored files (git-ignored)
├─ README.md · TEAM_PLAN.md · REQUIREMENTS_CHECKLIST.md · GIT_WORKFLOW.md
```

## Getting started (Windows / macOS / Linux)

**Prerequisites:** Node.js 18+ · MongoDB running locally (the MongoDB Server you installed; **Compass** is just its GUI – connect to `mongodb://127.0.0.1:27017` to browse the data).

```powershell
# 1. install everything
npm install                 # root (adds the "concurrently" dev tool)
npm run install:all         # server + client dependencies

# 2. configure the server
copy server\.env.example server\.env      # macOS/Linux: cp server/.env.example server/.env
#    then edit server/.env  (see "Environment variables")

# 3. load demo users + sample documents
npm run seed

# 4. run API (http://localhost:5000) and web app (http://localhost:5173)
npm run dev
```

Open **http://localhost:5173**. Swagger docs: **http://localhost:5000/docs**.

**Demo accounts** (created by `npm run seed`):

| Role | Email | Password |
|---|---|---|
| Admin | admin@documind.test | Admin@12345 |
| Manager | manager@documind.test | Manager@12345 |
| Employee | employee@documind.test | Employee@12345 |

### Environment variables (`server/.env`)

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/documind` locally; an Atlas `mongodb+srv://…` URI in production |
| `SESSION_SECRET` | Long random string used to sign session cookies |
| `CLIENT_URL` | Where the React app runs (`http://localhost:5173` in dev; your live URL in production) |
| `GEMINI_API_KEY` | Free key from <https://aistudio.google.com/apikey>. Without it the app still works (basic extraction) but the chatbot is disabled |
| `GEMINI_MODEL` | Defaults to `gemini-3.5-flash-lite`; the server automatically tries `gemini-flash-latest` and `gemini-flash-lite-latest` if a model is retired |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_CALLBACK_URL` | Google OAuth (below). Without them the Google button is hidden |
| `MAX_FILE_MB` | Upload size limit (default 10) |

### Setting up Google OAuth 2.0

1. Go to <https://console.cloud.google.com> → create a project → **APIs & Services → OAuth consent screen** (External, add your email as a test user).
2. **Credentials → Create credentials → OAuth client ID → Web application.**
3. **Authorized redirect URI:** `http://localhost:5000/api/auth/google/callback` and `https://documindpro.netlify.app/api/auth/google/callback`.
4. Copy the Client ID and Secret into `server/.env`, restart the server. The **Continue with Google** button appears on the login page.

## The three required end-to-end flows (+ more)

1. **Employee:** Login → Upload document → AI summarises & extracts fields → review/confirm fields → ask the AI questions → share with a colleague → export CSV → submit for review.
2. **Manager:** Login → open Review queue → inspect summary & fields (or ask the AI) → approve or reject with a note.
3. **Admin:** Login → create/deactivate users & change roles → view analytics → inspect the audit log → manage any document.

Each role takes part in at least one flow, as the guidelines require.

## API documentation

Interactive docs for **every** endpoint (descriptions, parameters, request bodies, response schemas, allowed roles) live at **`/docs`** (raw JSON at `/docs.json`). Sign in with `POST /auth/login` first; Swagger then reuses the session cookie.

| Group | Endpoints |
|---|---|
| Auth | `POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` · `GET /auth/google` · `GET /auth/google/callback` · `GET /auth/google/status` |
| Users | `GET /users/directory` · `PUT /users/me` · `PUT /users/me/password` · admin: `GET/POST /users` · `GET/PUT/DELETE /users/{id}` |
| Documents | `POST/GET /documents` · `GET /documents/stats` · `GET/PUT/DELETE /documents/{id}` · `/download` · `/export` · `/analyze` · `/share` · `/share/{userId}` · `/submit` · `/review` |
| Assistant | `POST /chat` · `GET/DELETE /chat/history` |
| Admin | `GET /admin/stats` · `GET /admin/activity` |

### Using the AI endpoints

All routes need a signed-in session (`POST /api/auth/login` first). Set `GEMINI_API_KEY` in `server/.env`; without it, uploads still work with basic extraction and the chatbot replies that AI is not configured.

- **Automatic extraction:** `POST /api/documents` (multipart field `file`) returns the document with `aiStatus: "pending"`. Gemini then fills `summary`, `category`, `tags` and `extractedFields` in the background, and `aiStatus` becomes `done`. `POST /api/documents/{id}/analyze` re-runs it.
- **Ask one document:** `POST /api/chat` with `{ "message": "What is the monthly rent?", "documentId": "<id>" }`.
- **Ask the whole workspace:** the same call without `documentId`. It searches every document you can see.
- The reply has `content` (an answer with `[1]`-style citations) and `sources` (`documentId`, `title`, `snippet`).
- **History:** `GET /api/chat/history?documentId=<id>` loads the conversation, and `DELETE` with the same query clears it.
- Limits: 15 questions per minute per user, and 1,500 characters per question.

Accuracy results (10 test questions across 4 files in 3 formats) are in [`docs/AI_TEST_REPORT.md`](docs/AI_TEST_REPORT.md).

## External APIs used

- **Google Gemini API** (`generativelanguage.googleapis.com`) – document analysis, OCR-style transcription, chat. Errors are handled with retries/back-off for 429/5xx, model fallback, and a graceful degraded mode (basic extraction) when the key is missing or the call fails.
- **Google OAuth 2.0** – sign-in.

## Security notes

bcrypt (cost 12) password hashing · httpOnly, SameSite session cookies stored in MongoDB · role checks on every protected route (`requireAuth`, `requireRole`) plus document-level ownership/sharing checks · generic login error messages · login/register and chat rate limits · upload allow-list with MIME + extension + file-signature validation and size limit · uploaded files are stored under random names and only served through authorised endpoints · helmet headers · deactivated users are signed out immediately.

## Data consistency & error handling

- Mongoose **optimistic concurrency** on documents, plus a `version` check on edits → HTTP 409 with a clear "reload" message.
- Submit/review transitions use atomic `findOneAndUpdate` guards so a document cannot be double-submitted or reviewed twice.
- Central error handler maps validation, cast, duplicate-key, upload and version errors to consistent JSON; the UI shows toasts and inline field errors, and every list handles loading / empty / error states.

## Deployment (bonus +10)

The app is deployed as two services:

| Part | Host | Address |
|---|---|---|
| React client | Netlify | https://documindpro.netlify.app |
| Express API + Swagger | Render | https://documind-api-zwzn.onrender.com |
| Database | MongoDB Atlas | free cluster |

Netlify forwards every `/api/*` request to Render through `netlify.toml`, so the browser talks to one address and session cookies and Google sign-in work.

**Render:** root `server`, build `npm install`, start `npm start`. Environment variables: `NODE_ENV=production`, `MONGODB_URI`, `SESSION_SECRET`, `GEMINI_API_KEY`, `CLIENT_URL=https://documindpro.netlify.app`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL=https://documindpro.netlify.app/api/auth/google/callback`.

**Netlify:** base `client`, build `npm run build`, publish `dist`.

**Google Cloud:** add the callback URL above as an authorized redirect URI. Seed the demo accounts once with `npm run seed` against the Atlas connection string.

> Note: Render's free tier sleeps when idle, so the first request can take about a minute. Uploaded files are stored on local disk and reset when Render redeploys.

Due-date alerts: the dashboard lists your documents' due or expiry dates that are overdue or within 30 days.

## Deviations & clarifications (as required by the guidelines)

- **Payment gateway:** not implemented – the guidelines require it only for e-commerce projects; DocuMind is not one.
- **MVC "View":** the View layer is the React client; the Express server contains Models, Controllers and Routes.
- **File storage:** local disk via Multer (allowed option).
- **Database:** MongoDB (preferred option).
- **Deployment:** the client and API are hosted separately (Netlify and Render) instead of one service, with `/api` proxied through Netlify.

## Manual test checklist

- [ ] Register → login → logout; wrong password shows a generic error; 6+ rapid failures are rate-limited
- [ ] Google sign-in works (when configured) and links to an existing email
- [ ] Upload PDF/DOCX/TXT/PNG; a `.exe`, a >10 MB file, and a renamed fake PDF are rejected with clear messages
- [ ] AI summary + fields appear; edit a field → Confirm; re-analyse
- [ ] Ask a question on a document and across the workspace; sources link to documents
- [ ] Share with expiry; the recipient sees it under *Shared with me*; revoke removes access
- [ ] Submit → manager approves/rejects → history updates; a second reviewer gets a 409
- [ ] Employee opening `/admin/users` or calling `/api/admin/stats` is blocked (UI redirect + HTTP 403)
- [ ] Admin: create user, change role, deactivate (user is signed out), delete; audit log shows the actions
- [ ] Layout works at 375 px (mobile drawer), 768 px and desktop

## Troubleshooting

- **"Could not connect to MongoDB"** – start the *MongoDB Server* Windows service (Services → MongoDB) or check `MONGODB_URI`. Use `127.0.0.1`, not `localhost`, if you see `::1` connection errors.
- **Chat says AI is not configured** – add `GEMINI_API_KEY` and restart the API.
- **Gemini 429 errors** – free-tier rate limit; wait a minute (the server already retries). Use a lighter model via `GEMINI_MODEL`.
- **Google sign-in redirect mismatch** – the redirect URI in Google Console must exactly match `GOOGLE_CALLBACK_URL`.

