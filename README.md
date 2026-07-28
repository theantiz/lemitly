# Lemitly

Lemitly is a focused cooldown tracker for AI coding tools and other SaaS services with usage windows. It helps a user remember which account hit a free-tier limit, when that limit was hit, and when the service should be available again.

The app is built around a simple daily problem: when several Gmail accounts are used across tools like OpenAI Codex, Antigravity, and Cursor, it becomes difficult to remember which account is ready, which one is still cooling down, and which one will reset soon. Lemitly turns those scattered reset windows into a single dashboard.

## What The App Does

Lemitly tracks mail accounts and attaches provider-specific cooldown timers to each account. A user can add an email address, choose the providers connected to it, and then mark a provider as cooling down when a limit is reached. The backend calculates the restore date from the provider's configured cooldown duration, and the frontend shows the remaining time, progress, status, and restore date.

The current default providers are:

- OpenAI Codex Free tier: 30 day cooldown
- Antigravity Free tier: 7 day cooldown
- Cursor Free tier: 31 day cooldown

The dashboard is meant to answer a few questions quickly:

- How many accounts are being tracked?
- How many providers are configured across those accounts?
- Which trackers are ready right now?
- Which trackers are still cooling down?
- Which cooldowns are ending soon?

## Core Experience

The main screen is an authenticated dashboard. It shows a top navigation bar, a compact stat overview, search and filtering controls, and expandable account sections. Each account contains provider cards for the services attached to that email address.

Each provider card shows:

- provider name and logo
- cooldown length in days
- current status
- live countdown when cooling down
- progress bar
- restore date
- last limit hit date
- quick actions for starting, editing, restarting, or clearing a timer

Account management is centered around Gmail-style accounts, but the backend model uses a generic account/provider/tracker structure. Creating an account automatically creates trackers for the selected provider connectors. Editing connectors replaces the provider list for that account.

## Cooldown Workflow

When a user hits a service limit, they start a cooldown from the matching provider card. The UI lets them pick one of several restore-date presets:

- the provider's standard cooldown window
- tomorrow
- in two days
- a custom date and time

The frontend sends the equivalent `last_limit_hit_at` value to the API, and the backend calculates `restore_at` by adding the provider cooldown duration. This keeps the server responsible for authoritative tracker status, remaining seconds, and progress percentage.

A tracker can also be restarted from the current time or cleared completely. Clearing a tracker removes the cooldown timestamps and returns the tracker to the ready state.

## Offline-First Behavior

Lemitly includes an offline-first client layer. The frontend stores accounts, trackers, and queued mutations in IndexedDB using a local database named `lemitly-offline`.

The offline layer supports:

- instant local reads from IndexedDB
- optimistic account creation
- optimistic connector updates
- optimistic tracker mutations
- tombstoning local records pending deletion
- a retryable sync queue for account and tracker operations
- network-aware replay when connectivity returns
- visible dirty/tombstoned state for unsynced items

The sync queue records pending operations in enqueue order and replays them against the API. Network failures keep items pending, while repeated failures or conflict-style errors are marked as conflicts after the retry limit.

## Authentication

The app is protected by a first-party authentication system in the FastAPI backend. Users can register, log in, refresh sessions, log out, change passwords, request password resets, and reset passwords.

Important auth details:

- registration currently enforces an `@antiz.xyz` email domain
- passwords are validated for strength before registration or password changes
- access tokens are JWTs
- refresh tokens are opaque server-side sessions
- refresh tokens rotate on use
- refresh token reuse revokes the whole token family
- browser clients use HttpOnly refresh cookies
- CSRF protection uses a double-submit cookie/header pattern
- Capacitor/native clients can receive refresh and CSRF tokens through response fields/headers

Email verification and resend-verification endpoints are present as stubs. Password reset token generation exists, with the actual email delivery step left for SMTP or a transactional email provider.

## Backend

The backend is a FastAPI application organized around API routers, services, repositories, schemas, and SQLAlchemy models.

Main responsibilities:

- seed default providers at startup
- expose health, auth, provider, account, and tracker APIs
- protect account and tracker APIs behind authenticated user ownership
- calculate cooldown status and progress
- normalize response shapes
- apply CORS, rate limiting, request logging, and security headers
- run PostgreSQL migrations through Alembic

The primary backend modules are:

- `backend/app/main.py`: FastAPI app wiring, middleware, routers, startup seeding
- `backend/app/api/v1`: versioned API routes
- `backend/app/services`: business logic
- `backend/app/repositories`: database access
- `backend/app/models`: SQLAlchemy models
- `backend/app/schemas`: Pydantic request and response models
- `backend/app/utils/countdown.py`: status, remaining time, and progress calculations
- `backend/alembic/versions`: database migrations

API responses are wrapped consistently for most non-auth endpoints:

```json
{
  "success": true,
  "message": "",
  "data": {}
}
```

Errors use the same top-level shape with `success: false`, a message, and an errors array.

## Frontend

The frontend is a Next.js app using React, TypeScript, Tailwind CSS, Radix UI primitives, lucide icons, and Framer Motion. It is structured around app routes, dashboard components, auth components, typed API clients, and offline sync utilities.

Main responsibilities:

- render the authenticated dashboard
- manage auth state and guarded routes
- display account/provider tracker state
- provide search, filtering, and sorting
- open dialogs for account, connector, and cooldown actions
- optimistically update local IndexedDB state
- replay offline mutations through the sync queue
- show network and unsynced-state indicators

The primary frontend modules are:

- `frontend/app/page.tsx`: dashboard screen
- `frontend/app/(auth)`: login, registration, forgot-password, and reset-password screens
- `frontend/components/dashboard`: dashboard layout, stats, account list, dialogs
- `frontend/components/tracker`: provider cards, countdowns, status badges, cooldown controls
- `frontend/components/offline`: offline and unsynced indicators
- `frontend/hooks`: account, tracker, provider, search, and timing hooks
- `frontend/lib/api`: typed API clients and response mapping
- `frontend/lib/offline`: IndexedDB persistence, reconciliation, optimistic updates, and sync queue
- `frontend/constants/providers.ts`: frontend provider metadata and cooldown defaults

## Data Model

Lemitly's core data model is intentionally small:

- User: owns accounts and auth sessions
- Account: represents an email address tracked by a user
- Provider: represents a service with a cooldown duration
- Tracker: joins an account to a provider and stores cooldown timestamps
- RefreshSession: stores hashed refresh tokens and token-family metadata
- PasswordResetToken: stores hashed one-time password reset tokens

An account can have many trackers. A provider can be used by many trackers. A tracker belongs to one account and one provider.

## Security And Reliability Notes

The backend includes production-minded safeguards:

- authenticated account and tracker ownership checks
- 404 responses for cross-user tracker access to avoid leaking resource existence
- rate limits on sensitive auth endpoints
- secure response headers
- CORS configuration
- refresh token rotation and reuse detection
- hashed passwords and hashed opaque tokens
- generic messages for flows that should not leak account existence

The frontend is designed to continue being useful during temporary network loss. Local state is updated first, then confirmed by the server when possible.

## Current Scope

Implemented today:

- authenticated dashboard
- account creation and deletion
- provider connector selection per account
- provider listing
- tracker start/edit/restart/clear actions
- cooldown countdown and progress display
- upcoming restore notifications
- offline local storage and sync queue
- backend migrations and tests
- Render deployment configuration for frontend and backend services

Prepared or partially stubbed:

- email delivery for verification and password reset
- custom provider/manual tracker behavior beyond the current default provider set
- richer conflict resolution UI for failed offline sync items

## Project Shape

This repository contains two deployable applications:

- `backend`: FastAPI API service backed by PostgreSQL
- `frontend`: Next.js web app with PWA/native-client preparation through Capacitor assets and config

The root `render.yaml` describes a two-service deployment:

- `lemitly-api`: Dockerized backend service
- `lemitly-web`: Node-based frontend service

The backend README contains environment and deployment details. This README focuses on what Lemitly is, how it behaves, and how the major pieces fit together.
