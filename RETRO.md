# Retrospective

> Pre-filled only with verified technical facts from actual repository work. Personal reflections, specific prompt examples, AI-tool disclosures, and self-ratings are explicitly left for your own honest input.

## 1. Hardest bug
**Verified technical facts (`127623f`):**
- **Symptom:** `POST /functions/v1/save-report` returned HTTP `500` (`"Could not save report."`) even though `OPTIONS` returned `200`, input validation returned `400`, and `reserve_report_save` succeeded.
- **Investigation:** Queried live `information_schema.columns`, `pg_policies`, `pg_proc`, and `pg_class.relacl` on `kzjvzjmzmksdemesylrp`. Confirmed `reserve_report_save` succeeded because it is `SECURITY DEFINER`, while `public.reports` and `public.leads` had `sr_select = false, sr_insert = false, sr_update = false, sr_delete = false` (only `Dxtm` granted to `service_role`, no `arwd` DML grants). Also confirmed `public.reports.public_id` still had the unqualified `gen_random_bytes(9)` default.
- **Fix:** Added `supabase/migrations/003_fix_reports_public_id_default.sql` granting least-privilege DML to `service_role` (`SELECT, INSERT, DELETE` on `reports`; `SELECT, INSERT, UPDATE` on `leads`) and setting `encode(extensions.gen_random_bytes(9), 'hex')` default; kept RLS enabled and `anon`/`authenticated` denied (`401` verified live). Added safe structured error logging (`stage`, `code`, `message`, `hint`, `details`) to `save-report/index.ts`.
- **Verification:** Live `save-report` (`200`), duplicate dedup (`200`, `duplicate: true`), `public-report` (`200`, zero PII/custom label leaks), `share` (`200`, OG tags), `og-image` (`200` SVG), and anon REST denial (`401`).
- **Your reflection:** [ADD 1–2 SENTENCES ON YOUR INITIAL SUSPICION AND WHAT THIS TAUGHT YOU.]

## 2. Reversed decision
**Verified technical facts (`c5881db`):**
- Plain-English AI intake was earlier removed after hitting `Failed to fetch` before Edge Functions were deployed, leaving Tokenwise purely manual/deterministic.
- Later restored with `gemini-3.5-flash-lite` locked to verified pricing (`INTAKE_MODEL_PRICING`), non-refundable pre-call `reserve_intake_budget`, double validation, and staging review (`inferredFields`).
- **Your reflection:** [CONFIRM WHY YOU REVERSED THIS AND WHAT TRADE-OFF YOU ACCEPTED.]

## 3. Intake prompt evolution
**Verified technical facts (`c5881db`, `6453f22`, `src/validation.test.ts`):**
- Replaced hardcoded `PROMPT_TEMPLATE_OVERHEAD_CHARS = 950` (which underestimated the real `1,471`-char assembled prompt template including the 12 allowlisted model IDs) with `buildIntakePrompt()` + `estimateIntakeBudgetUsd()` computing input tokens from the actual assembled prompt (`max(chars, UTF-8 bytes) / 3`, `768` output tokens, `1.25×` multiplier).
- Added safe redacted Gemini error diagnostics logging only `{ httpStatus, model, errorCode, errorStatus, errorMessage }`.
- **Real failing input (optional):** [PASTE ONE REAL INPUT THAT BROKE AN EARLIER PROMPT OR RETURNED INVALID OUTPUT, IF TESTED.]

## 4. AI coding tools
[ENTER HONEST DISCLOSURE: which tools you used (e.g., Antigravity / other assistants), which parts they helped generate, what you personally reviewed/verified, and one specific incorrect assumption or bug you caught.]

## 5. Self-rating
Rate each from 1–10 with one evidence-based sentence:
- Discipline: [SCORE / 10 — REASON]
- Code quality: [SCORE / 10 — REASON]
- Design sense: [SCORE / 10 — REASON]
- Problem-solving: [SCORE / 10 — REASON]
- Product thinking: [SCORE / 10 — REASON]
