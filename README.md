# Tokenwise — LLM Cost Optimizer

Tokenwise is a free workload-cost estimator for engineers and founders who want to understand LLM API spend. It compares a current workload with deterministic model and pricing levers, without requiring an account.

## Current status
- Local checks pass: `eslint`, `tsc -b`, 29 Vitest unit tests, and `vite build`.
- Backend code and SQL migrations are ready to deploy, **but not yet connected to a live Supabase project or deployed to Vercel**.
- The plain-English AI workload intake feature and Gemini dependency have been removed; Tokenwise is now 100% deterministic with zero runtime LLM API calls.
- See `PRICING_SOURCES.md` and `MODEL_TIERS.md` for catalogue verification statuses, exclusions, and remaining unresolved modifiers.

## Quick start (local calculator)
1. Install Node.js 20+.
2. Clone the repository and enter the project folder:
   ```bash
   git clone https://github.com/Sharan-iodev/tokenwise-llm-cost-optimizer.git
   cd tokenwise-llm-cost-optimizer
   ```
3. Run `npm install`.
4. *(Optional)* Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` only after creating a Supabase project. The manual calculator works without any backend configured.
5. Run `npm run dev`.
6. Run verification checks: `npm run lint && npm run typecheck && npm test && npm run build`.

---

## Environment variables reference

Never commit `.env` or `.env.local` to Git. Never put backend secrets in any variable starting with `VITE_`.

### Frontend variables (public — browser-safe)
Configure locally in `.env.local` and in production under **Vercel → Project → Settings → Environment Variables**:

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase Project URL (`https://YOUR_PROJECT_REF.supabase.co`). |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase **anon public** JWT key (never `service_role`). |

### Supabase Edge Function secrets (server-side only)
Configure via `supabase secrets set` or **Supabase Dashboard → Project Settings → Edge Functions → Secrets**:

| Secret | Required? | Description |
|---|---|---|
| `RESEND_API_KEY` | For email delivery | Resend API key. If omitted, reports still save and return a share link, honestly reporting that no email was sent. |
| `EMAIL_FROM` | For email delivery | Verified sender address in Resend (e.g. `Tokenwise <reports@yourdomain.com>`). |
| `APP_URL` | Yes | Deployed Vercel frontend URL with no trailing slash (e.g. `https://your-app.vercel.app`). |
| `ALLOWED_ORIGIN` | Yes | Exact allowed CORS origin matching your Vercel URL (comma-separated if you also allow `http://localhost:5173`). |
| `RATE_LIMIT_SALT` | Recommended | Long random string used to salt IP hashes before storing rate-limit records. |

*(Supabase automatically supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` inside Edge Functions.)*

---

## Beginner-friendly cloud deployment guide

> **Safety reminder:** Never paste database passwords, `service_role` keys, or private API keys into chat messages, GitHub, or `VITE_` variables.

### Step 1: Create a Supabase project
1. Go to https://supabase.com and sign in or create an account.
2. Click **New project**, pick a name (for example `tokenwise`), choose a region close to your users, and save your database password in a password manager.
3. Wait for the project to finish provisioning.
4. Open **Project Settings → General** and copy your **Reference ID** (`YOUR_PROJECT_REF`).
5. Open **Project Settings → API** and copy:
   - **Project URL** (for `VITE_SUPABASE_URL`)
   - **anon public** JWT key (for `VITE_SUPABASE_ANON_KEY` — do **not** copy `service_role`).

### Step 2: Apply database migrations
Install the Supabase CLI, log in, link your project, and push both SQL migrations in order (`001_initial.sql`, then `002_backend_hardening.sql`):

```bash
# Install Supabase CLI (run once; or use `npx supabase ...` instead of global install)
npm install -g supabase

# Make sure you are inside the repository root
cd tokenwise-llm-cost-optimizer

# Log in to Supabase (opens your browser)
supabase login

# Link to your new Supabase project
supabase link --project-ref YOUR_PROJECT_REF

# Apply 001_initial.sql and 002_backend_hardening.sql in order
supabase db push
```

*(Alternative: paste the contents of `supabase/migrations/001_initial.sql`, run it in the Supabase **SQL Editor**, then paste and run `supabase/migrations/002_backend_hardening.sql`.)*

Verify in **Table Editor** that these tables exist with **RLS enabled**:
- `reports`
- `leads`
- `report_save_limits`
- `intake_budget` *(legacy table retained in migration history; no longer called by any Edge Function)*

### Step 3: Deploy Supabase Edge Functions
JWT rules are already pinned in `supabase/config.toml` (`save-report` and `public-report` verify JWT; `share` and `og-image` allow public browser/crawler access without an `Authorization` header):

```bash
supabase functions deploy save-report
supabase functions deploy public-report
supabase functions deploy share --no-verify-jwt
supabase functions deploy og-image --no-verify-jwt
```

*(Note: If you use a modern non-JWT `sb_publishable_...` key in `.env.local` instead of the legacy JWT `anon` key, configure `verify_jwt` accordingly or use the legacy `anon` JWT key so `Authorization: Bearer ...` passes the gateway check.)*

### Step 4: Configure Resend (transactional email)
1. Sign up at https://resend.com.
2. Add and verify your sending domain under **Domains** (for quick testing, Resend provides `onboarding@resend.dev`, which only sends to your own verified Resend account email).
3. Create an API key under **API Keys** and store it safely (`YOUR_RESEND_API_KEY`).
4. Note your sender address (`EMAIL_FROM`, e.g., `Tokenwise <reports@yourdomain.com>`).

### Step 5: Set Supabase backend secrets
Save all backend secrets in Supabase (replace placeholders locally on your machine):

```bash
# Generate a random salt (PowerShell example: -join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Max 256) }))
supabase secrets set RESEND_API_KEY=YOUR_RESEND_API_KEY EMAIL_FROM="Tokenwise <reports@YOUR_VERIFIED_DOMAIN>" APP_URL=https://YOUR_VERCEL_APP.vercel.app ALLOWED_ORIGIN=https://YOUR_VERCEL_APP.vercel.app RATE_LIMIT_SALT=YOUR_LONG_RANDOM_SECRET
```

*(If you don't know your Vercel URL yet, set a temporary value now and update `APP_URL` and `ALLOWED_ORIGIN` right after Step 9.)*

### Step 6: GitHub repository (already created & pushed)
The GitHub repository already exists and has been pushed:
- **Repository:** https://github.com/Sharan-iodev/tokenwise-llm-cost-optimizer

Do not create another repository or re-initialize Git. Before pushing any future changes, check `git status` to confirm `.env` and `.env.local` are **not** staged:

```bash
git status        # Confirm .env and .env.local do NOT appear
```

### Step 7: Import the project into Vercel
1. Sign in at https://vercel.com and click **Add New → Project**.
2. Import **Sharan-iodev/tokenwise-llm-cost-optimizer**.
3. Verify the build settings (Vercel reads `vercel.json` automatically):
   - **Root Directory:** `.` (the application is at the repository root)
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`

### Step 8: Set Vercel environment variables
In Vercel under **Settings → Environment Variables**, add **only** the two public frontend variables:
- `VITE_SUPABASE_URL` = `https://YOUR_PROJECT_REF.supabase.co`
- `VITE_SUPABASE_ANON_KEY` = `YOUR_SUPABASE_ANON_PUBLIC_KEY`

Select **Production** (and Preview if desired). Do **not** add `RESEND_API_KEY`, `RATE_LIMIT_SALT`, or `SUPABASE_SERVICE_ROLE_KEY` to Vercel.

### Step 9: Deploy the frontend
1. Click **Deploy** in Vercel.
2. Copy your assigned production URL (e.g. `https://tokenwise-xyz.vercel.app`).
3. Update Supabase secrets with the exact deployed origin (no trailing slash) so CORS and share redirects match:

```bash
supabase secrets set APP_URL=https://YOUR_EXACT_VERCEL_URL ALLOWED_ORIGIN=https://YOUR_EXACT_VERCEL_URL
```

*(If you want to also test local dev against the deployed Edge Functions, set `ALLOWED_ORIGIN=https://YOUR_EXACT_VERCEL_URL,http://localhost:5173`.)*

### Step 10: Test the live application
Open your deployed Vercel URL and verify each flow:
1. **Manual calculator:** edit requests, input/output tokens, task, quality (`Must stay frontier` disables Tier 3 routing), caching/batch sliders, add/remove workloads, DeepSeek window selector; confirm KPIs, savings `%`, charts, and recommendations update immediately.
2. **Persistence:** reload the page and confirm workloads persist from `localStorage`.
3. **Save report & email:** submit a valid email (and test invalid email rejection). Confirm:
   - A row appears in `reports` and `leads` (no custom label leaked in `reports.payload`).
   - Submitting the exact same email + workload again increments `submission_count` instead of creating a duplicate lead row.
   - If `RESEND_API_KEY` is configured, you receive the email; if not, the UI clearly warns that no email was sent while still showing the shareable link.
4. **Public sharing & privacy:** open the `share` link in an incognito window; confirm it redirects to `/?report=...`, displays the saved workloads, and exposes **no** email, company, role, or custom workload labels. Confirm social preview metadata (`og:image`, `og:title`) returns correctly (note: the preview image is SVG — check platform compatibility).
5. **Mobile & console:** open DevTools on a mobile viewport (e.g. 375px width) and confirm no horizontal overflow or console errors.

---

## Security & rate limiting summary
- **Row Level Security (RLS):** enabled on `reports`, `leads`, `report_save_limits`, and `intake_budget`. Direct anonymous client access is denied; only Edge Functions using the server-side `service_role` key read/write tables.
- **Public report privacy:** `public-report` returns an explicit allowlist of public fields (`lines`, `totalCurrent`, `totalOptimized`, `monthlySavings`, `catalogueVersion`, `deepSeekWindow`, `createdAt`) and enforces `expires_at`. Custom workload labels are replaced with `Workload 1`, `Workload 2`, etc.
- **Server-side cost integrity:** `save-report` validates every workload row against the server catalogue and recomputes `totalCurrent`, `totalOptimized`, and `monthlySavings` server-side so clients cannot forge savings numbers.
- **Rate limit:** `save-report` enforces **15 saves/day per salted IP hash** via `reserve_report_save()` (active once migrations and Edge Functions are deployed).
- **Vercel security headers:** `vercel.json` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

## Architecture decisions
1. **React + TypeScript + Vite:** typed workload models and fast static deployment on Vercel.
2. **Deterministic cost engine:** reproducible, tested arithmetic (`src/engine.ts`) mirrored in `supabase/functions/_shared/catalogue.ts` (parity verified by Vitest).
3. **Browser `localStorage` drafts:** no login required; drafts stay device-local until saved.
4. **No runtime LLM calls:** all calculations, recommendations, and validations are deterministic and explainable.
5. **Sequential savings waterfall:** each lever applies only to remaining spend to avoid double-counting.

## Screenshots and demo *(pending)*
*(Not yet added — capture and commit at least three genuine screenshots after testing the live app:)*
- `docs/screenshots/01-workload.png` *(pending)*
- `docs/screenshots/02-results.png` *(pending)*
- `docs/screenshots/03-mobile.png` *(pending)*

Demo video: *(pending — add your recorded walkthrough URL after recording it.)*
