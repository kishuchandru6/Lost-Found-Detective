# Lost & Found Detective

An AI-assisted, privacy-first **Lost & Found** community recovery platform built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **Prisma + PostgreSQL**, **Zod**, and the official **Google Gemini SDK (`@google/genai`)**.

The platform autonomously ranks opposite-type lost/found reports with transparent factor breakdowns, protects private ownership clues with zero-leak verification questions, requires human reviewer approval before unlocking safe public handovers, and delivers deduplicated in-app notifications.

---

## Architecture & Tech Stack

- **Frontend & Backend:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4
- **Database:** PostgreSQL via Prisma ORM (`prisma/schema.prisma`, `prisma db push`, and idempotent seed script)
- **Validation:** Shared Zod schemas (`src/lib/validation.ts`) for client & server validation + Gemini structured JSON validation
- **Security:**
  - `crypto.scryptSync` salted password hashing + constant-time `timingSafeEqual` verification
  - HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` session cookies
  - Strict server-side RBAC (`USER` vs `REVIEWER`) and ownership checks on every read/write endpoint
  - Sliding-window rate limiting on sign-up, sign-in, and claim submission
  - Server-side upload validation: MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), magic-byte signature verification, 5 MB limit, UUID filenames, and path-traversal protection behind a pluggable `StorageProvider` interface (`src/lib/storage.ts`)
  - Strict public/private serializers (`src/lib/serializers.ts`) ensuring `privateVerificationDetails`, `expectedHintRef`, exact coordinates, and personal emails never leak publicly or in notifications
- **AI & Google Services:**
  - Server-side `@google/genai` (`Interactions API`, default model `gemini-4-hydrogen`) for multimodal image analysis, match explanations, and verification question suggestions
  - Optional client-side Google Maps / Places Autocomplete (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`)
  - Honest, fully functional local fallbacks when API keys are omitted

---

## Observable Agentic Workflow

Every report runs an idempotent, logged 7-step detective workflow visible via the **Agentic Activity Timeline** on `/items/[id]` and `/dashboard`:

1. `REPORT_DETECTED` — Report created or updated
2. `CONTENT_ANALYZED` — Attributes and uploaded photos analyzed (`Gemini AI` or `Deterministic Fallback`)
3. `MATCHES_RANKED` — Opposite-type active reports scored with dynamic missing-data weight redistribution and persisted (`@@unique([lostReportId, foundReportId])`)
4. `NOTIFICATIONS_DISPATCHED` — Deduplicated alerts sent (`@@unique([userId, dedupeKey])`)
5. `VERIFICATION_PREPARED` — Non-leaking ownership verification questions generated from private clues
6. `AWAITING_HUMAN_REVIEW` — Paused for an authorized `REVIEWER` decision (`APPROVED`, `NEEDS_MORE_INFO`, or `REJECTED` — AI never auto-approves)
7. `RECOVERY_COMPLETED` — Safe public handover confirmed and linked claim, match, and reports marked `RECOVERED`

Failures are captured cleanly as `FAILED` workflow events without crashing requests, and **Retry Processing** resumes safely without duplicating matches or notifications.

---

## Quick Start (Zero Paid API Keys Required)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set your PostgreSQL connection string (`DATABASE_URL`) and `SESSION_SECRET`:
   ```bash
   cp .env.example .env
   ```
3. **Generate Prisma client, push schema, and seed demo data:**
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Seeded Demo Accounts (Local Development Only)

Seeded sample listings are clearly marked with a **Demo Data** badge (`isDemo: true`).

| Role | Email | Password | Scenario |
| :--- | :--- | :--- | :--- |
| `USER` | `alice@demo.local` | `DemoPass123!` | Has lost reports, a strong headphones match, and an active key claim |
| `USER` | `bob@demo.local` | `DemoPass123!` | Has found reports and incoming claim alerts |
| `REVIEWER` | `reviewer@demo.local` | `ReviewerPass123!` | Access to `/review` Reviewer Queue & admin controls in `/settings` |

---

## Google Services Setup & Fallback Behavior

All integration states are transparently displayed in **`/settings` → Integrations & Engine Status** (read-only, never exposing secret keys).

| Service | Env Variable | Active Mode | Fallback Mode (Default) |
| :--- | :--- | :--- | :--- |
| **Google Gemini API** | `GEMINI_API_KEY` (server-only) | Multimodal photo analysis, match refinement, and verification question drafting via `@google/genai` (Zod-validated) | Deterministic text, attribute, date, and location scorer. UI explicitly states **Deterministic Fallback Mode** and never claims photo matching ran. |
| **Google Maps / Places** | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Places autocomplete and coordinate pinning on report creation | Structured manual location, landmark, and optional coordinate inputs. |
| **Email (SMTP)** | `SMTP_HOST`, `SMTP_USER`, `SMTP_FROM` | Configured status shown alongside in-app alerts | Persistent in-app notifications only; never claims an email was sent. |
| **File Storage** | `UPLOAD_DIR` | Local disk storage (`./storage/uploads`) behind `StorageProvider` | Ready to swap for GCS/S3 by implementing `StorageProvider`. |

---

## Testing & Verification Commands

```bash
# TypeScript strict typecheck
npm run typecheck

# Run full Vitest automated test suite (validation, uploads, matching/Gemini fallback, auth/privacy, notifications deduplication, and E2E report-to-recovery)
npm test

# Production build
npm run build
```

---

## Known Privacy & Production-Hardening Notes

- **Rate Limiting:** Currently uses an in-memory sliding window (`src/lib/rate-limit.ts`). For multi-instance production deployments, replace with Redis/Upstash.
- **Session Secret & HTTPS Cookies:** Always set a strong 32+ character random `SESSION_SECRET` and `COOKIE_SECURE="true"` when serving over HTTPS in production.
- **Storage:** Replace `LocalDiskStorageProvider` with signed-URL cloud object storage (GCS/S3) when deploying to ephemeral/serverless filesystems.
- **Database:** Configured for PostgreSQL (`postgresql://` / `postgres://`) for production and CI parity (e.g. Neon, Supabase, Prisma Postgres, or local Postgres).

---

## Vercel Deployment

The `vercel-build` script (`scripts/vercel-build.mjs`) generates the Prisma Client, runs `npx prisma db push --skip-generate` when a PostgreSQL connection string is configured (`DATABASE_URL`, `POSTGRES_PRISMA_URL`, `PRISMA_DATABASE_URL`, `POSTGRES_URL`, or `NEON_DATABASE_URL`), and builds Next.js.

Configure at least these environment variables in your Vercel project:
- `DATABASE_URL` (PostgreSQL connection string starting with `postgresql://` or `postgres://`)
- `SESSION_SECRET` (random string of 32+ characters)

---

## GitHub Actions CI & Repository Setup

The repository includes `.gitignore` (excluding `.env`, `node_modules`, `.next`, `prisma/*.db`, and local uploads) and a GitHub Actions workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) that provisions a `postgres:16` service container and runs `npx prisma generate`, `npx prisma db push --skip-generate`, `npm run typecheck`, `npm test`, and `npm run build` on every push and pull request to `main` / `master`.

```bash
git init
git add .
git commit -m "Initial commit: Lost & Found Detective"
git branch -M main
git remote add origin https://github.com/<your-username>/Lost-Found-Detective.git
git push -u origin main
```
