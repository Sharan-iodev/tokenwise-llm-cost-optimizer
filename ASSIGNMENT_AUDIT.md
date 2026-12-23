# Assignment Compliance Audit — Tokenwise (LLM Cost Optimizer)

**Original audit date:** 2026-12-23
**Updated:** 2026-12-24 (reflects removal of AI intake feature, conservative catalogue update, and current test/function counts)
**Project root:** `meterline-llm-cost-optimizer/`
**Auditor stance:** Strict evidence-based inspection. Files existing on disk do **not** count as live or verified features. No interviews, quotes, pricing sources, Git history, CI runs, or deployments have been fabricated.

> **Important limitation:** The original **Web Dev Assignment 2026 Credex PDF** is **not present** in this workspace directory. Requirements below are audited against the explicit checklist requested for this audit plus evidence inside the existing repository files. Exact PDF-specific word limits, grading rubrics, and Lighthouse numeric thresholds are marked **Not Verifiable (PDF not in workspace)** where applicable.

---

## Overall Compliance Score

**Formula:** `Fully Satisfied = 1.0`, `Partially Satisfied = 0.5`, `Missing / Not Verifiable = 0.0` across **18 requirement groups**.

| Status | Count | Points |
|---|---:|---:|
| Fully Satisfied | 5 | 5.0 |
| Partially Satisfied | 8 | 4.0 |
| Missing | 4 | 0.0 |
| Not Verifiable | 1 | 0.0 |
| **Total** | **18** | **9.0 / 18 (50.0%)** |

> **Why 50.0% when the app builds and passes all 29 tests?**
> Code-level implementation for the manual calculator, conservative pricing engine, charts, validation, tests, and the 4 remaining Supabase Edge Functions is complete. Overall submission compliance is **50.0%** because the optional plain-English AI intake feature was intentionally removed, and live cloud deployment, verified remaining model modifiers/benchmark evidence, real customer interviews, retrospective, build log, Git commit history, CI run proof, screenshots, demo video, and mobile Lighthouse results are not yet completed or verified.

---

## Requirement-by-Requirement Matrix

### 1. Six required LLM providers (flagship, mid-tier, smallest)
- **Status:** Partially Satisfied (`0.5 / 1.0`)
- **Priority:** High
- **Evidence:** `src/models.ts` (mirrored identically in `supabase/functions/_shared/catalogue.ts`, parity tested in `src/engine.test.ts`, `CATALOGUE_VERSION = "2026-12-23"`). Contains **6 core providers / 17 active entries** plus a read-only **19-entry `legacyModels` archive** (ambiguous `together-llama` removed from active list; duplicate Tier 3 rows removed):
  - OpenAI: `gpt-4.1`, `gpt-4.1-mini`, `gpt-4.1-nano` — marked `deprecated`, `recommendable: false` (shutdown `2027-01-14`)
  - Anthropic: `claude-opus-5-6`, `claude-sonnet-5-6`, `claude-haiku-5-5` — `production`, verified exact API IDs (`cacheWriteRequired: true`; Haiku `≤100K` tier modeled)
  - Google: `gemini-4-carbon` (`production`, paid tier only), `gemini-3.8-flash` (`production`, intro thru `2026-12-31`, scheduled standard `2027-01-01`), `gemini-2.5-flash-lite` (`restricted`, `recommendable: false`)
  - Mistral: `mistral-large-4`, `mistral-small-2603`, `ministral-3b-2512` — `production`, unconfirmed cache/batch modifiers intentionally omitted (`VERIFY`)
  - DeepSeek: `deepseek-v4-pro`, `deepseek-flash` — **2 distinct active endpoints only** (no duplicate Tier 3), `Peak` default + `Off-peak` + illustrative `Blended`
  - Groq: `openai/gpt-oss-120b` (`production`), `qwen/qwen3.8-27b` (`preview`, `recommendable: false`), `openai/gpt-oss-20b` (`production`) — Batch + cache never stack
- **What remains:** Verify replacement OpenAI model IDs (post-`gpt-4.1`), confirm per-model Mistral batch/cache modifiers, note DeepSeek only has 2 active official API endpoints, and verify Google Tier 3 GA option.

### 2. Workload inputs and persistence
- **Status:** Fully Satisfied (`1.0 / 1.0`)
- **Priority:** Low (complete)
- **Evidence:**
  - `src/App.tsx`: add/remove workloads (max 20), reset demo, quick-start presets (`Support bot`, `RAG copilot`, `Batch classifier`, `Code assistant`), `localStorage` persistence under `"tokenwise-lines"` with `sanitizeWorkloads()` crash protection.
  - `src/components/WorkloadCard.tsx`: editable label, provider-grouped model selector (with status tags and billing notes), monthly requests, input tokens, output tokens, 6 task types, 3 quality bars, repeated-prefix slider (`0–100%`), batch-share slider (`0–100%`), clamped numeric bounds (`MAX_REQUESTS = 1_000_000_000`, `MAX_TOKENS = 10_000_000`).
- **What remains:** Manual live browser check for mobile usability and keyboard navigation.

### 3. AI intake, structured output, validation & manual fallback
- **Status:** Missing (`0.0 / 1.0`) — **intentionally removed**
- **Priority:** Critical (if required by the assignment PDF)
- **Evidence:** The plain-English AI workload intake feature, `supabase/functions/intake/index.ts`, `src/intake.ts`, `src/intake.test.ts`, and `GEMINI_API_KEY` / `GEMINI_MODEL` references have been **removed** from Tokenwise (documented in `PROMPTS.md`). Manual workload entry, quick-start presets, Zod schema validation (`src/validation.ts`), and `sanitizeWorkloads()` remain active with **zero runtime LLM API calls**.
- **What remains:** Confirm against the original Credex PDF whether AI intake is mandatory. If required, it would need to be re-implemented cleanly with a deployed backend endpoint and server-side LLM key.

### 4. Cost optimization levers & non-double-counting logic
- **Status:** Fully Satisfied (`1.0 / 1.0`)
- **Priority:** Low (complete)
- **Evidence:**
  - `src/engine.ts` (`calculateLine`, `calculatePortfolio`): sequential waterfall strictly applied to remaining spend — (1) model right-sizing (retains current eligible model if cheaper; excludes deprecated/restricted/preview/legacy models from recommendations), (2) prompt caching (separate cache-write accounting via `cacheWriteRequired` and minimum prefix via `cacheMinTokens`), (3) batch discount (only when explicitly configured; non-stacking with caching on Groq via `batchStacksWithCache: false`), (4) intelligent routing (`20%` traffic to cheapest Tier 3 production model, disabled when `quality === "frontier"`), (5) Meterline committed capacity (`20%` off remaining spend).
  - Effective-date pricing (`scheduledChanges` / `asOfDate`), DeepSeek Peak/Off-peak/Blended windows, unit clamping (`[0, 1]`), and exact client–server parity are tested in `src/engine.test.ts`.
- **What remains:** Optional UI inputs if you later want users to configure `cacheWriteHitRatio` or preview future effective dates interactively.

### 5. Quality-tier recommendations & evidence
- **Status:** Partially Satisfied (`0.5 / 1.0`)
- **Priority:** High
- **Evidence:**
  - `src/engine.ts`: strictly enforces `allowedTier` (`frontier` = 1, `good` ≤ 2, `cheapest` ≤ 3), blocks non-production entries (`isModelRecommendable`), and generates dynamic `reason` strings naming model rates, active/skipped levers, DeepSeek window caveats, task caveats, and `VERIFY` status.
  - `MODEL_TIERS.md`: updated for catalogue `2026-12-23`, documenting all exclusions; honestly discloses that tiers are currently **provisional provider-wide placements**, not task-specific benchmark-validated rankings.
- **What remains:** Add actual benchmark evidence citations (e.g., LiveBench, SWE-bench Verified, Artificial Analysis, MMLU-Pro, or small eval sets) per task type.

### 6. Top-three model comparisons
- **Status:** Fully Satisfied (`1.0 / 1.0`)
- **Priority:** Low (complete)
- **Evidence:**
  - `src/engine.ts`: returns `topOptions: ranked.slice(0, 3)` (production recommendable models only).
  - `src/components/RecommendationsSection.tsx`: renders a 3-column comparison grid showing provider, tier, status/verification badge, per-1M rates, and exact computed monthly spend via `baseCost(r.line, m)`.
- **What remains:** None beyond ongoing pricing verification.

### 7. Honest handling of savings below $50 and above $1,000
- **Status:** Fully Satisfied (`1.0 / 1.0`)
- **Priority:** Low (complete)
- **Evidence:** `src/App.tsx` (Save & Share Report CTA section):
  - `report.monthlySavings >= 1000` → *"Capture more of your savings."* (committed capacity CTA)
  - `report.monthlySavings < 50` → *"Your stack already looks lean. We never invent savings..."*
  - `$50–$999.99` → *"Keep this analysis close."*
- **What remains:** None.

### 8. Lead capture, backend storage & transactional email
- **Status:** Partially Satisfied (`0.5 / 1.0`)
- **Priority:** Critical
- **Evidence:**
  - `src/App.tsx`: email validation, optional company/role (`maxLength={120}`), `SPEND_BANDS` dropdown, loading spinner, truthful `emailSent` status messages (never claims email succeeded if missing/failed).
  - `supabase/functions/save-report/index.ts`: server-side validation, server-side cost recomputation (including `catalogueVersion` and `deepSeekWindow`), deduplication on `(email, payload_hash)` using exact `.eq()`, orphan report cleanup on lead insert failure, Resend API call with 10s timeout.
  - `supabase/migrations/001_initial.sql` & `002_backend_hardening.sql`: `reports` & `leads` tables with RLS enabled, unique partial index `(lower(email), payload_hash)`, `submission_count`.
- **What remains:** Push migrations to Supabase, deploy `save-report`, configure `RESEND_API_KEY` + verified `EMAIL_FROM` + `APP_URL` + `ALLOWED_ORIGIN`, and test live DB persistence, duplicate handling, and actual email inbox delivery.

### 9. Per-IP rate limits, max input length & hard $5/day LLM budget
- **Status:** Partially Satisfied (`0.5 / 1.0`)
- **Priority:** Critical (verify against PDF whether `$5/day` cap still applies with zero runtime LLM calls)
- **Evidence:**
  - **No runtime LLM API calls remain**, so `GEMINI_API_KEY` is no longer required and no LLM spending occurs during normal app usage.
  - `supabase/functions/save-report/index.ts`: 30 KB UTF-8 payload limit and per-IP daily limit via `reserve_report_save()` (**15 saves/day per salted IP hash**).
  - `supabase/migrations/001_initial.sql` & `002_backend_hardening.sql`: `reserve_report_save()` active once deployed; legacy `intake_budget` table and `reserve_intake_budget()` RPC (`8 req/day` per IP, `$4.50/day` global cap) remain defined in historical migrations but are no longer called by any Edge Function.
- **What remains:** Push migrations and deploy the 4 remaining Edge Functions so `reserve_report_save()` is actually enforced in production, and verify HTTP `429` behavior live.

### 10. Unique public report URLs & privacy protection
- **Status:** Partially Satisfied (`0.5 / 1.0`)
- **Priority:** Critical
- **Evidence:**
  - `supabase/migrations/001_initial.sql`: `public_id text unique not null default encode(gen_random_bytes(9),'hex')`, RLS denies anonymous access to `reports` and `leads`.
  - `supabase/functions/save-report/index.ts`: strips custom workload labels to `Workload 1`, `Workload 2`, etc., and records `catalogueVersion` and `deepSeekWindow`.
  - `supabase/functions/public-report/index.ts`: validates 18-hex ID, enforces `expires_at`, returns explicit public field allowlist only (`lines`, `totalCurrent`, `totalOptimized`, `monthlySavings`, `catalogueVersion`, `deepSeekWindow`, `createdAt`).
  - `src/App.tsx`: loads `?report=<id>` safely with `sanitizeWorkloads()`.
- **What remains:** Deploy and verify live in an incognito browser that no email, company, role, or custom label appears in the API JSON or UI.

### 11. Dynamic Open Graph image & Twitter/X metadata
- **Status:** Partially Satisfied (`0.5 / 1.0`)
- **Priority:** High
- **Evidence:**
  - `supabase/functions/share/index.ts`: outputs `og:type`, `og:title`, `og:description`, `og:url`, `og:image`, `og:image:type`, `twitter:card` (`summary_large_image`), `twitter:title`, `twitter:description`, `twitter:image`, canonical URL, HTML escaping, security headers, and redirect to `APP_URL/?report=...`.
  - `supabase/functions/og-image/index.ts`: dynamically generates a `1200x630` SVG showing potential monthly savings, enforces `expires_at`.
  - `supabase/config.toml`: explicitly sets `verify_jwt = false` for `share` and `og-image`.
- **What remains:** Deploy both functions and test link previews on X/Twitter, Slack, Discord, and LinkedIn. **Note:** several social crawlers ignore `image/svg+xml` — consider rendering PNG for universal social preview support.

### 12. Required root documentation files & exact word limits
- **Status:** Partially Satisfied (`0.5 / 1.0`)
- **Priority:** Critical (due to blank mandatory human-evidence files)
- **Inspection status (exact word counts were measured on 2026-12-23 before recent doc updates and should be re-checked against the Credex PDF):**

| File | Inspection Status | Action Needed |
|---|---|---|
| `ARCHITECTURE.md` | ✅ Updated | Reflects manual calculator, no runtime LLM calls, and 4 remaining Edge Functions. |
| `BUILD_LOG.md` | ❌ Incomplete | Day 1 has placeholder hours; Days 2–6 are blank templates (`YYYY-MM-DD`). Fill with real hours/work. |
| `CUSTOMER_CONVERSATIONS.md` | ❌ Blank template | **0 real interviews**, 0 quotes. Requires 3 real 10–15 min conversations with LLM API buyers. |
| `GTM.md` | ✅ Complete draft | Verify against PDF word limit if one exists. |
| `LANDING_COPY.md` | ⚠️ Partially stale | AI-intake FAQ updated; report-storage FAQ lines still mention starter state. |
| `METRICS.md` | ✅ Complete draft | Verify against PDF word limit if one exists. |
| `MODEL_TIERS.md` | ✅ Updated (provisional) | Documents exclusions for `2026-12-23`; add task-specific benchmark evidence once collected. |
| `PRICING_SOURCES.md` | ✅ Updated | Mirrors catalogue `2026-12-23` with official URLs and unresolved limitations. |
| `PROMPTS.md` | ✅ Updated | Clearly records removal of AI intake and zero runtime LLM API calls. |
| `README.md` | ⚠️ Incomplete | Setup updated (`.env.local`, 4 Edge Functions, 29 tests); still missing screenshots & demo video link. |
| `RETRO.md` | ❌ Blank template | All 5 sections blank (hardest bug, reversed decision, prompt evolution, AI tools disclosure, self-rating). |
| `TESTS.md` | ✅ Updated | Accurately lists all **29 tests** across `src/engine.test.ts` and `src/validation.test.ts`. |
| `UNIT_ECONOMICS.md` | ✅ Complete draft | Explicit hypotheses & sensitivity guardrails included. |

- **PDF word limits:** Not verifiable without the source PDF file.

### 13. Minimum eight tests (≥5 cost engine, ≥2 validation)
- **Status:** Fully Satisfied (`1.0 / 1.0`)
- **Priority:** Low (complete; note LLM-output tests no longer apply while AI intake is removed)
- **Evidence:** `vitest run` passes **29 tests** across 2 files:
  - `src/engine.test.ts`: **21 tests** (exceeds ≥5 minimum), covering core math, non-double-counting, deprecated/restricted/preview exclusion, Groq non-stacking, unconfirmed Mistral modifiers, Gemini cache-min tokens, cache-write accounting, effective-date transitions, DeepSeek windows, legacy archive preservation, and client–server parity.
  - `src/validation.test.ts`: **8 tests** (4 Zod manual-workload schema validation tests + 4 sanitization & historical legacy compatibility tests).
- **What remains:** If AI intake is later re-added per the PDF, restore LLM output validation tests alongside it.

### 14. GitHub Actions workflow
- **Status:** Partially Satisfied (`0.5 / 1.0`)
- **Priority:** Medium
- **Evidence:** `.github/workflows/ci.yml` runs `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` on Node 20 for `main` pushes and PRs.
- **What remains:** Commit and push to GitHub so an actual green CI run exists and is verifiable.

### 15. Git history requirements
- **Status:** Missing (`0.0 / 1.0`)
- **Priority:** Critical
- **Evidence:** `git init -b main` was executed in `meterline-llm-cost-optimizer/`. **`0` commits**, **no remote configured**, no commit history. (`.env.local` is safely ignored.)
- **What remains:** Make genuine incremental commits reflecting actual remaining work and push to GitHub. Never fabricate backdated commits.

### 16. Lighthouse mobile requirements
- **Status:** Not Verifiable (`0.0 / 1.0`)
- **Priority:** High
- **Evidence:** No Lighthouse JSON/HTML report exists in the repo, and automated Chrome checks could not connect (`DevToolsActivePort` missing). Latest production bundle `dist/assets/index-*.js` is **1,226.04 kB uncompressed (327.43 kB gzip)** because Three.js + Recharts are bundled in the main chunk, which may impact mobile Performance/LCP.
- **What remains:** Run Lighthouse on Mobile against the deployed Vercel URL (or local preview), record actual scores, and consider lazy-loading `AmbientScene3D` / code-splitting Three.js + Recharts if needed.

### 17. Deployment requirements
- **Status:** Missing (`0.0 / 1.0`)
- **Priority:** Critical
- **Evidence:** `vercel.json`, `supabase/config.toml` (4 functions), and `.env.local` (with project URL and key) exist locally, **but**:
  - No Supabase migrations have been pushed.
  - None of the 4 remaining Edge Functions (`save-report`, `public-report`, `share`, `og-image`) have been deployed. *(An unauthenticated `OPTIONS` check against the project URL previously confirmed functions were not yet deployed.)*
  - No backend secrets (`RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`, `ALLOWED_ORIGIN`, `RATE_LIMIT_SALT`) have been verified on Supabase. *(No `GEMINI_API_KEY` is required.)*
  - No Vercel project/deployment URL exists.
- **What remains:** Complete Steps 1–10 in `README.md` (push migrations, deploy the 4 Edge Functions, set secrets, resolve `sb_publishable_...` vs. `verify_jwt = true`, push to GitHub, deploy to Vercel, run live smoke tests).

### 18. README screenshots & demo video
- **Status:** Missing (`0.0 / 1.0`)
- **Priority:** Critical
- **Evidence:** `docs/screenshots/` does not exist (`Test-Path` = `False`). `README.md` contains no screenshot images and no demo video URL.
- **What remains:** Capture at least 3 genuine screenshots (`01-workload.png`, `02-results.png`, `03-mobile.png`), record a short walkthrough demo video, and embed/link them in `README.md`.

---

## Critical Missing Requirements Summary
1. **Live deployment & end-to-end backend proof** (Supabase migrations, 4 Edge Functions: `save-report`, `public-report`, `share`, `og-image`, secrets, Vercel URL, live smoke tests).
2. **Removed AI intake feature** (confirm against the original Credex PDF whether AI intake and a `$5/day` LLM cap are mandatory or optional).
3. **Real customer interviews (`CUSTOMER_CONVERSATIONS.md`)** — 0 of 3 completed.
4. **Honest retrospective (`RETRO.md`)** — all 5 sections blank.
5. **Authentic `BUILD_LOG.md`** — placeholder hours and empty Days 2–6.
6. **Git commit history & GitHub repo** — 0 commits, no remote, CI never run.
7. **Screenshots & demo video** — `docs/screenshots/` missing, no demo URL in `README.md`.

---

## Prioritized Action Plan to Reach 100% Compliance

### P0 — Critical (Unblock submission)
1. **Create first real Git commit & push to GitHub** (verify `.env.local` is ignored) to trigger `.github/workflows/ci.yml`.
2. **Deploy Supabase backend** (`supabase link`, `supabase db push`, deploy the 4 Edge Functions: `save-report`, `public-report`, `share --no-verify-jwt`, `og-image --no-verify-jwt`, and set server-side secrets: `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`, `ALLOWED_ORIGIN`, `RATE_LIMIT_SALT` — **no `GEMINI_API_KEY` needed**).
3. **Resolve publishable vs. legacy `anon` JWT key** for `verify_jwt = true` on `save-report` and `public-report`.
4. **Deploy frontend to Vercel** with only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then update Supabase `APP_URL` and `ALLOWED_ORIGIN` to the exact Vercel URL.
5. **Smoke-test live endpoints:** report saving, duplicate lead handling, real email delivery, report-save rate limit (`429`), incognito public share link privacy, and OG preview tags.
6. **Conduct 3 real customer interviews** and record actual quotes, roles, spend bands, and product changes in `CUSTOMER_CONVERSATIONS.md`.
7. **Write honest `RETRO.md` and `BUILD_LOG.md`** entries reflecting your real build/debugging experience and AI tool disclosure.
8. **Capture 3+ real screenshots & record demo video**, adding them to `docs/screenshots/` and linking them in `README.md`.

### P1 — High (Quality & credibility)
9. **Reconcile remaining catalogue items** (OpenAI replacement IDs post-`gpt-4.1`, Mistral per-model batch/cache, Google Tier 3 GA alternative, and task-specific benchmark citations in `MODEL_TIERS.md`).
10. **Run Lighthouse Mobile** on the live Vercel URL; lazy-load `AmbientScene3D.tsx` and split `recharts`/`three` if mobile Performance needs improvement.
11. **Verify OG image rendering** on X/Twitter/Slack/LinkedIn — consider switching `og-image` from SVG to PNG if crawlers fail to display it.

### P2 — Medium / Cleanup
12. **Check `LANDING_COPY.md`** starter storage wording and verify exact word limits against the original Web Dev Assignment 2026 Credex PDF.
13. **Tidy parent folder:** remove the stray unused `package-lock.json` outside `meterline-llm-cost-optimizer/` if no longer needed.

---

## Requirements Requiring Genuine Human Input From You
These **cannot** be honestly completed by an AI agent:
1. **3 real customer conversations** (`CUSTOMER_CONVERSATIONS.md`) with people who pay LLM API bills, including permission/consent and direct quotes.
2. **Personal `RETRO.md`** (real hardest bug, reversed decision, prompt/workflow reflection, AI tool usage disclosure, honest 1–10 self-ratings).
3. **Actual hours worked & daily notes** in `BUILD_LOG.md`.
4. **Live accounts and secrets** (Supabase, Resend verified domain/sender, GitHub, Vercel).
5. **Authentic walkthrough demo video** and real browser/mobile screenshots.
6. **Direct check against the original Credex PDF** for exact word limits, whether AI intake is mandatory, scoring weights, and Lighthouse thresholds.
