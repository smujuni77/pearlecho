# PearlEcho — The Living Memory of Uganda

> _So the stories don't disappear._

**PearlEcho** is an AI-powered living archive for Ugandan oral culture. It
preserves original recordings of stories, songs, riddles and proverbs — never altering the
source — and makes them responsibly discoverable and transmissible across generations.

> **PearlEcho Archive** remembers. **PearlEcho AI** interprets. **The community** decides.

This repository contains **PearlEcho v0** (Alpha), the foundational implementation of the
PearlEcho Cultural Object: the atomic, provenance-aware, rights-aware, multimodal digital
representation of one piece of cultural memory.

## Core principles

1. **The original recording is never altered.** Everything the AI produces is a derivative
   layer on top of an immutable source.
2. **Cultural consent is a first-class system.** Permissions and consents are recorded and checked in code. This is an alpha: enforcement has not been evaluated, and permission changes are currently controlled by a per-object creator key, not by community or custodian governance.
3. **Provenance is immutable.** Every significant event in an object's life is recorded.
4. **The archive outlives any AI model.** The schema is designed so vector search, knowledge
   graphs and AI pipelines can be added later without rebuilding the core.

## MVP scope (Alpha 0.1)

- **3 languages**: Luganda, Runyankole-Rukiga, Acholi
- **4 content types**: stories, songs, riddles, proverbs
- One complete Cultural Object lifecycle:
  create → upload original → checksum → transcribe → review → translate → permissions →
  provenance → publish → search → adapt (permission-aware)

## Repository layout

```
pearlecho/
├── backend/            # FastAPI + SQLAlchemy + Alembic + PostgreSQL
│   └── app/
│       ├── core/       # config, database, storage, enums
│       ├── models/     # SQLAlchemy ORM models
│       ├── schemas/    # Pydantic schemas (API representation)
│       ├── routers/    # API routes
│       ├── services/   # business logic
│       └── seed/       # seed data
├── frontend/           # Next.js (App Router) + React + Tailwind
│   └── src/
│       ├── app/        # / (home), /archive, /record, /object/[id], /review, /ai
│       ├── components/ # navbar, object card
│       └── lib/        # API client + types
└── docker-compose.yml  # PostgreSQL 17 + MinIO (S3-compatible)
```

## Tech stack

| Layer      | Choice                                                      |
| ---------- | ----------------------------------------------------------- |
| Frontend   | Next.js 16 (App Router), React 19, Tailwind CSS 4           |
| Backend    | FastAPI, Python 3.13, SQLAlchemy 2, Pydantic v2             |
| Database   | PostgreSQL 17 (+ `pgvector` optional for semantic search)   |
| Storage    | S3-compatible object storage (MinIO locally; boto3 in prod) |
| Migrations | Alembic                                                     |
| Infra      | Docker Compose (Postgres + MinIO)                           |

## Running locally (from scratch)

Step-by-step instructions to get the full stack running on a fresh machine, then verify and
test it.

### Prerequisites

| Tool       | Version           | Used for                                |
| ---------- | ----------------- | --------------------------------------- |
| Python     | 3.13+             | Backend (FastAPI)                       |
| Node.js    | 20+               | Frontend (Next.js)                      |
| PostgreSQL | 17                | Database                                |
| Docker     | recent (optional) | PostgreSQL + MinIO via `docker compose` |

Docker is optional: a locally installed PostgreSQL 17 works just as well. Object storage
defaults to local disk (`backend/data/`), so MinIO/S3 is not required for development.

### 1. Get the code

```bash
git clone https://github.com/smujuni77/pearlecho.git
cd pearlecho
```

### 2. Start the database

**Option A — Docker (easiest if installed).** Starts PostgreSQL 17 and MinIO with credentials
that match the app defaults:

```bash
docker compose up -d
```

**Option B — local PostgreSQL 17.** Start the PostgreSQL service, then create the role and
database once (run as a PostgreSQL superuser, e.g. `psql -U postgres`):

```sql
CREATE ROLE pearlecho LOGIN PASSWORD 'pearlecho';
CREATE DATABASE pearlecho OWNER pearlecho;
```

Both options match the default `DATABASE_URL`
(`postgresql+psycopg://pearlecho:pearlecho@localhost:5432/pearlecho`). If your database uses
different credentials, host or port, set the matching `DATABASE_URL` in `backend/.env` (step 3).
MinIO/S3 is optional — `STORAGE_BACKEND=local` stores uploaded files under `backend/data/`.

### 3. Backend (FastAPI)

Run from a terminal in `backend/`:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows  (source .venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
copy .env.example .env          # Windows  (cp .env.example .env on macOS/Linux)
alembic upgrade head            # create/update the schema
python -m app.seed.seed         # seed reference data + demo content (idempotent)
uvicorn app.main:app --reload   # http://localhost:8000  (docs at /docs)
```

Copying `.env.example` to `.env` is optional for local development — its values are the same
defaults the app already uses — but gives you one place to edit settings such as `DATABASE_URL`.

Leave this terminal running and verify the API is up: `http://localhost:8000/health` returns
`{"status": "ok"}`.

Seeded development accounts (replace before any real deployment):

| Email                | Password           | Role     |
| -------------------- | ------------------ | -------- |
| `admin@pearlecho.app`   | `PearlEchoAdmin!2026` | admin    |
| `mukasa@pearlecho.app`  | `Mukasa!2026`      | reviewer |
| `nalongo@pearlecho.app` | `Nalongo!2026`     | member   |
| `owor@pearlecho.app`    | `Owor!2026`        | member   |

### 4. Frontend (Next.js)

Open a **second terminal** in `frontend/` and leave the backend running:

```bash
cd frontend
npm install
copy .env.example .env.local    # Windows  (cp .env.example .env.local on macOS/Linux)
npm run dev                     # http://localhost:3000
```

`.env.local` is optional too — with no overrides the frontend calls the API on its own origin
at `/api/v1`, and `next.config.ts` proxies `/api/*` to `BACKEND_ORIGIN` (default
`http://127.0.0.1:8000`). That keeps the HttpOnly session cookie and the CSRF double-submit
cookie first-party, so logins survive page reloads without tokens in `localStorage`. If uvicorn
runs on another port set `BACKEND_ORIGIN` in `frontend/.env.local`. Setting
`NEXT_PUBLIC_API_BASE_URL` to a full absolute URL bypasses the proxy; in that deployment the
API must be same-site over HTTPS with `COOKIE_SECURE=true` and `COOKIE_SAMESITE=none` (or a
shared parent-domain setup), and `CORS_ORIGINS` must list the frontend origin.

### 5. Verify the running stack

With both terminals running, open `http://localhost:3000` and check:

| Check                                   | Expected                                             |
| --------------------------------------- | ---------------------------------------------------- |
| `http://localhost:3000`                 | Home page loads ("What did your grandmother tell you?") |
| `http://localhost:3000/archive`         | The seeded demo objects are listed                   |
| Sign in at `http://localhost:3000/login`| A seeded account from the table above logs in        |
| `http://localhost:8000/health`          | `{"status": "ok"}`                                   |
| `http://localhost:8000/docs`            | Interactive API documentation                        |

Stop either server with `Ctrl+C`; stop Docker services with `docker compose down`.

### Security notes (deployment)

- **Creator-key escrow encryption at rest.** `creator_key_escrows` stores only Fernet
  ciphertext. Set `ESCROW_ENCRYPTION_KEY` (or `SECRET_KEY`) to a long random value in
  production; the development default is rejected when `APP_ENV=production`. Keys are
  never returned by the admin ledger — the recovery flow decrypts in-process only to
  email the key to the contributor's registered address.
- **Cookie sessions + CSRF.** Login/register set the HttpOnly `pearlecho_session` cookie and
  a readable `pearlecho_csrf` cookie. Cookie-authenticated `POST`/`PUT`/`PATCH`/`DELETE`
  requests must send `X-CSRF-Token` matching the CSRF cookie. `Authorization: Bearer`
  continues to work for API clients. Cookies are `Secure` by default when
  `APP_ENV=production` (override with `COOKIE_SECURE`, `COOKIE_SAMESITE=strict|lax|none`).
- **Creator key cookie.** Creating an object also sets an HttpOnly, object-scoped cookie
  `pearlecho_ck_<object_id>` (Path `/api/v1/cultural-objects/<object_id>`) so the creating
  browser can grant public access without persisting the key in JavaScript. The plaintext
  key is still shown exactly once in the creation response and is recoverable via the
  admin recovery flow. Session tokens are never accepted in media URLs.
- **Shared rate limiting.** Lockout/throttle counters live in the `rate_limit_counters`
  table so every worker enforces the same limits. Set `RATE_LIMIT_BACKEND=memory` only
  for a single-process development fallback.
- **Other knobs:** `DOCS_ENABLED`, `ALLOWED_HOSTS`, `MAX_REQUEST_BYTES` (2 MB default),
  `MAX_UPLOAD_BYTES` (50 MB default), `SECURITY_HSTS`, `LOGIN_MAX_FAILURES`,
  `LOGIN_LOCKOUT_SECONDS`, `REGISTER_RATE_LIMIT_PER_MINUTE`,
  `UPLOAD_RATE_LIMIT_PER_MINUTE`; frontend `NEXT_ENABLE_HSTS=1`.

Screens (per the concept-notes blueprint):

| Route          | Purpose                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------ |
| `/`            | Home — "What did your grandmother tell you?"                                               |
| `/archive`     | Browse & filter the archive, full-text search                                              |
| `/record`      | Contribute: create object, upload, transcribe, translate                                   |
| `/object/[id]` | Cultural Object: original media, transcript, translation, provenance timeline, permissions |
| `/review`      | Human-in-the-loop transcription/translation review                                         |
| `/ai`          | Permission-aware AI adaptation ("Ask PearlEcho")                                           |

### 6. Tests and checks

Backend — pytest runs against a dedicated `pearlecho_test` database (if it does not exist yet,
set `PG_SUPERUSER` / `PG_SUPERPASSWORD` so it can be created; override the target with
`TEST_DATABASE_URL`):

```bash
cd backend
.venv\Scripts\python -m pytest      # Windows  (python -m pytest on macOS/Linux)
```

Frontend:

```bash
cd frontend
npm run lint
npm run build
```

### 7. Troubleshooting

| Symptom                                      | Fix                                                                                                              |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| "Unable to reach the ... API" in the UI      | Start the backend and make sure `NEXT_PUBLIC_API_BASE_URL` matches its port                                      |
| Database connection error on backend startup | Start PostgreSQL (`docker compose up -d` or the local service); check `DATABASE_URL` in `backend/.env`           |
| `alembic upgrade head` fails                 | The database/role must exist (step 1); run migrations from `backend/`                                            |
| 403 when changing an object's permissions    | The creating browser's object-scoped creator-key cookie, or an `X-Creator-Key` header, is required (key shown once at creation; recoverable via the administrator) |
| 401/403 after signing in on a custom origin | Use the default `/api/v1` proxy or configure `CORS_ORIGINS`, `COOKIE_SECURE` and `COOKIE_SAMESITE` for your deployment |

## Cultural Object model

Every cultural object carries a stable, human-readable identity, e.g.

```
MZ-UG-LGD-STORY-00000001
PearlEcho · Uganda · Luganda · Story · #1
```

- `UUID` primary key (database), `object_code` (humans, researchers, citations)
- `status`: draft → processing → review → verified → published → restricted/withdrawn/archived
- `verification_status`: unverified → ai_processed → human_reviewed → community_verified → expert_verified
- **Permissions** (first-class): preservation, public_access, educational_use, ai_analysis,
  ai_training, derivative_work, commercial_use, voice_cloning. **Only the creator** can change
  them: each object stores a SHA-256 hash of a creator key returned exactly once at creation
  (and kept in the contributor's browser). Permission changes require the `X-Creator-Key`
  header; a wrong or missing key is `403`.
- **Consents** with type, scope, grant/expiry/revocation and evidence references
- **Provenance events**: an append-only audit trail per object
- **Media assets**: original file stored immutably with SHA-256 checksum
- **Derivatives**: every AI/derivative work is permanently linked to its source(s)
- `ON DELETE RESTRICT` everywhere — an archive behaves like an archive, not a social app.

## API (excerpt)

| Method | Endpoint                                       | Purpose                              |
| ------ | ---------------------------------------------- | ------------------------------------ |
| POST   | `/api/v1/cultural-objects`                     | Create a Cultural Object             |
| GET    | `/api/v1/cultural-objects/{id}`                | Fetch one (full representation)      |
| POST   | `/api/v1/cultural-objects/{id}/media`          | Upload original recording            |
| POST   | `/api/v1/cultural-objects/{id}/transcriptions` | Generate/attach transcript           |
| POST   | `/api/v1/cultural-objects/{id}/translations`   | Generate/attach translation          |
| GET    | `/api/v1/search?q=...`                         | Full-text + (optional) vector search |
| POST   | `/api/v1/cultural-objects/{id}/derivatives`    | Permission-aware AI adaptation       |

Interactive docs: `http://localhost:8000/docs`.

## Roadmap

- **Alpha 0.1** (this codebase): Cultural Object lifecycle, object codes, provenance,
  media upload + checksum, transcription + review, translation, permissions/consents, search.
- **Alpha 0.2**: pgvector semantic search, cultural relationships (knowledge graph).
- **Alpha 0.3**: permission-aware AI adaptation and cultural retrieval service.
- **Beta**: cultural map, collections, institutional access, PearlEcho API.

## License

MIT — see [LICENSE](LICENSE). Cultural material remains owned/custodied by the
communities that contributed it, per the consent records in the archive.
