# Development Log (`DEVLOG.md`)

> Strictly factual log built solely from verified Git commit history and confirmed live deployment/testing events. No dates, hours, or activities have been invented. See `BUILD_LOG.md` for placeholder entries awaiting personal hours and notes.

**Repository:** https://github.com/Sharan-iodev/tokenwise-llm-cost-optimizer
**Live frontend (Vercel):** https://tokenwise-llm-cost-optimizer-alpha.vercel.app/
**Supabase project:** `kzjvzjmzmksdemesylrp`
**Distinct commit calendar days:** `1` (`2026-12-24`, **7 commits** prior to the commit adding this file)

---

## 2026-12-24

### `5d1df3b` — `00:28:28+05:30` — `feat: initial Tokenwise LLM cost optimizer release`
- Initial commit of the repository (**58 files, 13,689 insertions**), including:
  - React + TypeScript + Vite frontend with light/dark theme, local photography (`public/images/`), Three.js ambient hero scene (`AmbientScene3D.tsx`), Recharts visualizations (`SavingsPanel.tsx`), workload cards (`WorkloadCard.tsx`), and recommendation comparisons (`RecommendationsSection.tsx`).
  - Deterministic cost engine (`src/engine.ts`), conservative model catalogue (`src/models.ts`, mirrored in `supabase/functions/_shared/catalogue.ts`), and Zod validation (`src/validation.ts`).
  - Initial Supabase setup: migrations `001_initial.sql` and `002_backend_hardening.sql`, `supabase/config.toml`, and 4 Edge Functions (`save-report`, `public-report`, `share`, `og-image`).
  - Automated Vitest suites (`src/engine.test.ts`, `src/validation.test.ts`), GitHub Actions CI workflow (`.github/workflows/ci.yml`), `vercel.json`, and root documentation files.

### `6e86918` — `00:35:19+05:30` — `docs: improve README deployment guide`
- Updated `README.md` (`+20 / -21`) to reflect the repository name, existing GitHub repo URL, and Vercel root directory `.`.

### `13907ba` — `01:22:27+05:30` — `fix: clarify email availability and pgcrypto migration`
- Updated `src/App.tsx` and `src/components/FeatureShowcase.tsx` to state clearly that email delivery is not yet available (no Resend secret configured).
- Updated `supabase/migrations/001_initial.sql` to schema-qualify `extensions.gen_random_bytes(9)` for `public.reports.public_id`.

### `c5881db` — `19:41:35+05:30` — `Restore plain-English AI workload intake with budget safety`
- Restored plain-English AI workload intake (**12 files, `+1,212 / -22`**):
  - Added `src/components/IntakePanel.tsx` and `supabase/functions/intake/index.ts`, registered `[functions.intake]` with `verify_jwt = true` in `supabase/config.toml`.
  - Extended `src/validation.ts`, `src/types.ts`, and `supabase/functions/_shared/catalogue.ts` with `INTAKE_MODEL_PRICING` (`gemini-3.5-flash-lite` locked to `$0.30/$2.50` per 1M tokens), `resolveIntakeModel`, `buildIntakePrompt`, `estimateIntakeBudgetUsd` (full assembled prompt length, `768` output allowance, `1.25×` multiplier), and double validation (`isValidIntakeRow` + `validateIntakeResponse`).
  - Expanded `src/validation.test.ts` to 17 tests (38 total Vitest tests across 2 files). Updated `.env.example`, `PROMPTS.md`, and `TESTS.md`.
- **Verified live event:** `intake` Edge Function deployed at version 4 (`2026-12-24T14:21:25.352Z`). Live checks confirmed `OPTIONS 200`, no-JWT `401`, empty-POST `400`, and active `public.intake_budget` tracking (`4` requests / `$0.010468` reserved on `2026-12-24`).

### `127623f` — `20:31:09+05:30` — `fix: grant service_role DML on reports/leads and log safe save-report errors`
- **Problem diagnosed live:** `POST /functions/v1/save-report` returned HTTP `500` (`"Could not save report."`) while `OPTIONS` returned `200` and `reserve_report_save` succeeded. Querying `pg_class.relacl` and `has_table_privilege` on `kzjvzjmzmksdemesylrp` confirmed `service_role` lacked `SELECT`/`INSERT`/`UPDATE`/`DELETE` privileges on `public.reports` and `public.leads`, and `reports.public_id` still had the unqualified `gen_random_bytes(9)` default.
- **Fix applied:** Added `supabase/migrations/003_fix_reports_public_id_default.sql` (least-privilege `service_role` DML grants on `reports` and `leads` + `extensions.gen_random_bytes(9)` default; RLS kept enabled and `anon`/`authenticated` denied) and updated `supabase/functions/save-report/index.ts` with safe structured DB error logging (`stage`, `code`, `message`, `hint`, `details`) and clean `500` handling on RPC errors.
- **Verified live end-to-end:** Applied SQL and redeployed `save-report`; confirmed `save-report` `200` (new report + repeat `duplicate: true` returning the same `publicId`), `public-report` `200` (zero PII/custom label leaks), `share` `200` (OG meta tags), `og-image` `200` (`image/svg+xml`), `anon` REST denial (`401` on `reports` and `leads`), and cleaned up synthetic test rows. Aligned remote migration history (`supabase db push --dry-run --remote` → `upToDate: true`).

### `6453f22` — `20:34:01+05:30` — `fix(intake): log safe Gemini API error diagnostics`
- Added safe structured `console.error` logging (`httpStatus`, `model`, `errorCode`, `errorStatus`, redacted/truncated `errorMessage`) on non-2xx Gemini responses in `supabase/functions/intake/index.ts` (`+36` lines), keeping client-facing errors generic.

### `df692a3` — `20:45:43+05:30` — `docs: align submission docs with live deployment and honest status`
- Updated `README.md`, `ARCHITECTURE.md`, `LANDING_COPY.md`, `ASSIGNMENT_AUDIT.md`, `BUILD_LOG.md`, and `RETRO.md` (`+123 / -301`) to reflect the deployed Vercel/Supabase state, 5 Edge Functions, 38 passing tests, and honest gaps.

---

## Verified checks as of `df692a3`
- `npm run lint`: pass (exit `0`)
- `npm run typecheck`: pass (exit `0`)
- `npm test`: pass (`2` files, `38` tests: `21` in `src/engine.test.ts`, `17` in `src/validation.test.ts`)
- `npm run build`: pass (exit `0`, Vite chunk-size warning >500 kB for main bundle)
- `supabase db push --dry-run --remote`: `upToDate: true`
- Live Vercel frontend (`https://tokenwise-llm-cost-optimizer-alpha.vercel.app/`): serving bundle containing both `IntakePanel` and `save-report`.

## Open / unverified items
- Real customer conversations (`CUSTOMER_CONVERSATIONS.md`): `0 / 3` completed.
- Screenshots (`docs/screenshots/`) and demo video URL: pending.
- Personal hours/reflections/AI disclosure/self-ratings (`BUILD_LOG.md`, `RETRO.md`): pending human input.
- Lighthouse Mobile audit: not yet measured.
- Transactional email (`RESEND_API_KEY`, `EMAIL_FROM`): not configured in production (`save-report` honestly returns `emailSent: false`).
- Successful live HTTP `200` Gemini extraction via `intake`: not confirmed in the automated read-only checks.
- Task-specific benchmark citations (`MODEL_TIERS.md`): provisional only.
