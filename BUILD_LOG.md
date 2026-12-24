# Build Log

> Honest build log documenting only verified work performed. Unknown hours and personal reflections are left explicitly marked for human input — do not fabricate.

## Day 1 — 2026-12-23
**Hours worked:** [ENTER ACTUAL HOURS]
**Shipped today:** Audited starter app and pricing; implemented approved conservative model catalogue (`CATALOGUE_VERSION = "2026-12-23"`, 17 active models + 19 read-only legacy archive entries) with client–server parity; fixed non-double-counting waterfall, separate cache-write accounting, Groq non-stacking rule, unconfirmed Mistral modifier handling, DeepSeek Peak/Off-peak/Blended windows, and effective-date price scheduling; added SaaS UI redesign with light/dark themes, charts, local photography, and Three.js hero backdrop; prepared Supabase migrations (`001_initial.sql`, `002_backend_hardening.sql`) and Edge Functions.
**Learned:** [ADD PERSONAL NOTE — e.g., why schema-qualifying `extensions.gen_random_bytes` and verifying actual model API IDs mattered.]
**Stuck on:** Remaining unverified model modifiers (Mistral batch/cache, OpenAI replacements post-`gpt-4.1`, Google Tier 3 GA); Resend domain/API key not yet configured.
**Tomorrow:** Verify live deployment, restore AI intake with budget safety, and test report saving end-to-end.

## Day 2 — 2026-12-24
**Hours worked:** [ENTER ACTUAL HOURS]
**Shipped today:**
- Initialized and pushed GitHub repo (`Sharan-iodev/tokenwise-llm-cost-optimizer`) with CI workflow (`.github/workflows/ci.yml`).
- Fixed `001_initial.sql` `extensions.gen_random_bytes(9)` schema qualification and clarified email-delivery-unavailable messaging (`13907ba`).
- Restored plain-English AI workload intake (`src/components/IntakePanel.tsx`, `supabase/functions/intake/index.ts`) using `gemini-3.5-flash-lite` with explicit `INTAKE_MODEL_PRICING` allowlist, full assembled-prompt budget estimator (`buildIntakePrompt` + `estimateIntakeBudgetUsd`), non-refundable pre-call `reserve_intake_budget` RPC, double validation, and staging review (`c5881db`).
- Deployed all 5 Supabase Edge Functions (`intake`, `save-report`, `public-report`, `share`, `og-image`) and live Vercel frontend (`https://tokenwise-llm-cost-optimizer-alpha.vercel.app/`).
- Diagnosed and fixed live `save-report` HTTP `500` root cause: missing `service_role` DML privileges on `public.reports` and `public.leads` (plus unqualified `public_id` default). Created and applied `003_fix_reports_public_id_default.sql`, added safe structured DB error logging to `save-report`, redeployed, and verified full live save/duplicate/public-report/share/og-image/RLS flow (`127623f`).
- Added safe redacted Gemini error diagnostics to `supabase/functions/intake/index.ts` (`6453f22`) and aligned remote migration history (`supabase db push --dry-run --remote` → `upToDate: true`).
- Automated test suite expanded to **38 passing Vitest tests** (`21` engine + `17` validation/intake/budget safety).
**Learned:** [ADD PERSONAL NOTE — e.g., checking actual live Postgres ACLs (`pg_class.relacl` / `has_table_privilege`) rather than assuming `service_role` has default DML grants.]
**Stuck on:** Missing human deliverables before submission: 3 real customer interviews, screenshots, demo video, Lighthouse Mobile measurement, and Resend email configuration (`RESEND_API_KEY` / `EMAIL_FROM`).
**Tomorrow / Next:** [ADD REAL NEXT STEPS]

## Days 3–6 — Not completed
*(All 6 commits to date occurred on `2026-12-24`. Do not invent prior or future multi-day entries.)*
