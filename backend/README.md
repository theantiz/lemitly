# Lemitly Backend

Production FastAPI backend for Lemitly, a SaaS cooldown tracker.

## Stack

- Python 3.13
- FastAPI
- SQLAlchemy 2.0 async
- PostgreSQL 17 with asyncpg
- Alembic
- Pydantic v2
- pytest

## Run Locally

### Docker

Start Docker Desktop first. Then run:

```bash
docker compose up --build
```

The API container runs Alembic migrations automatically before starting Uvicorn. Docker Compose provides its own database URL, so `.env` is not required for Docker.
Swagger is available at `http://localhost:8000/docs`.

If you see this error, Docker Desktop is not running:

```text
failed to connect to the docker API ... docker.sock: no such file or directory
```

Start Docker Desktop and rerun `docker compose up --build`.

### Without Docker

Create a virtualenv and install dependencies:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create/update `.env`, create the local PostgreSQL role/database, and run migrations:

```bash
./scripts/setup_local.sh
```

Then run the API:

```bash
uvicorn app.main:app --reload
```

If Alembic says `role "lemitly" does not exist`, rerun `./scripts/setup_local.sh`.
If Alembic says `role "limitly" does not exist`, your `.env` has the old database spelling; `./scripts/setup_local.sh` rewrites it to `lemitly`.

## Deploy on Render with Aiven Postgres

This repo includes `render.yaml` for two Render web services:

- `lemitly-api`: FastAPI backend from `backend/Dockerfile`
- `lemitly-web`: Next.js frontend from `frontend`

It intentionally does not create a Render Postgres database. Use your Aiven PostgreSQL connection string for the backend `DATABASE_URL`.

Backend Render environment:

```env
DATABASE_URL=postgresql+asyncpg://avnadmin:YOUR_AIVEN_PASSWORD@YOUR_AIVEN_HOST:28466/defaultdb
DATABASE_SSL_MODE=auto
DATABASE_SSL_CA_FILE=
FRONTEND_URL=https://lemitly-web.onrender.com
CORS_ORIGINS=https://lemitly-web.onrender.com
```

Frontend Render environment:

```env
NEXT_PUBLIC_API_BASE_URL=https://lemitly-api.onrender.com/api/v1
```

Render runs `alembic upgrade head` before starting the backend, so your Aiven database is migrated during deploy. Make sure the Aiven password is current before deploying.

## API

All non-health responses use:

```json
{
  "success": true,
  "message": "",
  "data": {}
}
```

Errors use:

```json
{
  "success": false,
  "message": "Tracker not found",
  "errors": []
}
```

### Sample Requests

```bash
curl http://localhost:8000/api/v1/health
curl http://localhost:8000/api/v1/providers
curl http://localhost:8000/api/v1/accounts
curl -X POST http://localhost:8000/api/v1/accounts \
  -H 'Content-Type: application/json' \
  -d '{"email":"jay@gmail.com"}'
curl -X POST http://localhost:8000/api/v1/trackers/{id}/start-cooldown \
  -H 'Content-Type: application/json' \
  -d '{"last_limit_hit_at":"2026-07-27T10:00:00Z"}'
curl -X PUT http://localhost:8000/api/v1/trackers/{id}/edit-cooldown \
  -H 'Content-Type: application/json' \
  -d '{"last_limit_hit_at":"2026-07-27T10:00:00Z"}'
curl -X POST http://localhost:8000/api/v1/trackers/{id}/restart
curl -X POST http://localhost:8000/api/v1/trackers/{id}/clear
curl -X DELETE http://localhost:8000/api/v1/accounts/{id}
```

### Sample Account Response

```json
{
  "success": true,
  "message": "",
  "data": {
    "id": "2f4a61bc-16a7-4a69-b52a-2a8ffbd9019b",
    "email": "jay@gmail.com",
    "nickname": null,
    "created_at": "2026-07-27T10:00:00Z",
    "updated_at": "2026-07-27T10:00:00Z",
    "trackers": [
      {
        "id": "75c8e8d4-857e-48aa-b57d-d29d1bd0a268",
        "status": "READY",
        "last_limit_hit_at": null,
        "restore_at": null,
        "remaining_seconds": 0,
        "progress_percentage": 0,
        "provider": {
          "id": "0f9a2c53-908e-40b6-9e3d-2990f359fb02",
          "name": "Codex",
          "slug": "codex",
          "cooldown_days": 30,
          "logo": "",
          "brand_color": "#3B82F6"
        }
      }
    ]
  }
}
```

## ER Diagram

```mermaid
erDiagram
    PROVIDERS ||--o{ TRACKERS : owns
    ACCOUNTS ||--o{ TRACKERS : has

    PROVIDERS {
        uuid id PK
        string name
        string slug UK
        int cooldown_days
        string logo
        string brand_color
        string website
        timestamptz created_at
        timestamptz updated_at
    }

    ACCOUNTS {
        uuid id PK
        string email UK
        string nickname
        timestamptz created_at
        timestamptz updated_at
    }

    TRACKERS {
        uuid id PK
        uuid account_id FK
        uuid provider_id FK
        timestamptz last_limit_hit_at
        timestamptz restore_at
        timestamptz created_at
        timestamptz updated_at
    }
```
