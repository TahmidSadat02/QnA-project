# Enigma QnA

Minimal, anonymous public Q&A web app built with Next.js (App Router), TypeScript, Tailwind CSS, and Supabase (PostgreSQL).

- No accounts, no profiles, no login.
- Questions are always public. Answers are public by default.
- Askers can toggle **Make answers private** on their own question. When enabled, the server only returns answers to the asker (each answerer can still see their own answer).
- Questions and answers that receive reports from **3 or more distinct anonymous reporters** are automatically hidden from all public API responses.

---

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Set up Supabase

1. Create a new Supabase project.
2. Open the **SQL Editor** in your Supabase dashboard.
3. Paste and run the full contents of [`supabase/schema.sql`](supabase/schema.sql).
   - Creates `questions`, `answers`, and `reports` tables with constraints and indexes.
   - Enables Row Level Security (RLS) and revokes direct `anon`/`authenticated` Data API access.
   - Creates the `reports_auto_hide_trigger` trigger (auto-hides items at 3+ distinct `reporter_hash` values).
   - Creates `get_visible_answer_counts` for efficient feed counts without N+1 queries.

### 3. Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in:

- `SUPABASE_URL`: Your project URL (`Project Settings -> API` / `Data API`).
- `SUPABASE_SERVICE_ROLE_KEY`: Your Supabase secret key (`sb_secret_...`) or legacy `service_role` key.

Keep `SUPABASE_SERVICE_ROLE_KEY` strictly server-side. Never prefix it with `NEXT_PUBLIC_` and never commit `.env.local`.

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Note on cookie `Secure` flag:** The anonymous cookie is `httpOnly`, `sameSite: "lax"`, and `secure: process.env.NODE_ENV === "production"`. That ensures local HTTP development works in `next dev`, while production HTTPS deployments (Vercel) strictly enforce `Secure`.

---

## Deploy to Vercel

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the project in Vercel.
3. Add the environment variables in **Project Settings -> Environment Variables**:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Deploy. All API routes and dynamic pages set uncached rendering (`Cache-Control: private, no-store, max-age=0`, `Vary: Cookie`) so viewer-specific state (`is_mine`, private answers) is never cached across users.

---

## Security & Privacy Notes

- **Anonymous identity:** On first visit (`src/proxy.ts`) or direct API call, a 32-byte random token is stored in an `httpOnly` cookie (`shudhai_anon`). Only its SHA-256 hex digest (`asker_hash`, `answerer_hash`, `reporter_hash`) is stored in Postgres.
- **No hashes exposed:** API responses omit all hash columns and `hidden` flags, returning only `is_mine: boolean`.
- **Server-side private filtering:** When `answers_private` is `true` and the viewer is not the asker, Postgres filters `answerer_hash = viewer_hash` directly in `src/lib/queries.ts` (other users' answers are never fetched or sent to the client), and `answer_count` is returned as `null` on the feed.
- **Auto-hide moderation:** When a question or answer receives reports from 3 or more distinct `reporter_hash` values, `hidden` is set to `true` and all public queries filter `hidden = false`. Duplicate reports from the same token are ignored via a unique constraint on `(target_type, target_id, reporter_hash)`.
- **RLS locked down:** All three tables have RLS enabled with zero public policies and direct privileges revoked from `anon` and `authenticated`. All reads/writes go through server API routes.

---

## Safety & Customization

### Rate limiting (important limitation)

- Current limits: **5 questions/hour** and **20 answers/hour** per anonymous token hash (checked against Postgres `created_at` timestamps so it works across stateless Vercel serverless functions).
- Hidden/reported posts still count toward the hourly quota.
- **Limitation:** Because rate limiting is per anonymous cookie token only, **a user can bypass it by clearing cookies or using a private/incognito window.**
- To add IP-hash rate limiting later (without storing raw IP addresses), see the extension point documented in [`src/lib/rate-limit.ts`](src/lib/rate-limit.ts) and the optional `RATE_LIMIT_IP_SALT` placeholder in `.env.example`.

### Banned-words filter (Bangla & Banglish)

- Edit [`src/lib/moderation.ts`](src/lib/moderation.ts) to customize:
  - `BANNED_BANGLA_WORDS` (Unicode Bangla script, with NFC + nukta normalization and Unicode-aware boundaries)
  - `BANNED_BANGLISH_WORDS` (Latin-script Bengali, with leetspeak, separator, and repeat normalization)
  - `BANNED_ENGLISH_WORDS` (optional extra English spam/abuse terms)

### Character limits

- Questions: 280 characters (`QUESTION_MAX_LENGTH` in `src/lib/types.ts` and `CHECK` constraint in `supabase/schema.sql`).
- Answers: 500 characters (`ANSWER_MAX_LENGTH` in `src/lib/types.ts` and `CHECK` constraint in `supabase/schema.sql`).

---

## Scripts

```bash
npm run dev      # Start local dev server
npm run lint     # Run ESLint
npm run build    # Production build
npm run start    # Start production server
```
