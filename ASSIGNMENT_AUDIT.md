# Assignment Compliance Audit — Tokenwise (LLM Cost Optimizer)

**Audit updated:** 2026-12-24
**Live frontend:** https://tokenwise-llm-cost-optimizer-alpha.vercel.app/
**GitHub:** https://github.com/Sharan-iodev/tokenwise-llm-cost-optimizer
**Supabase project:** `kzjvzjmzmksdemesylrp` (migrations `001`–`003` aligned; `upToDate: true`)
**Auditor stance:** Strict evidence-based status. No interviews, screenshots, Lighthouse scores, benchmark results, email deliveries, or multi-day Git history have been fabricated.

> **Source limitation:** The original assignment PDF is not present in this workspace, so exact PDF word limits and numeric Lighthouse thresholds cannot be independently confirmed against the PDF text.

---

## Summary Status (Verified 2026-12-24)

| Area | Status | Evidence |
|---|---|---|
| Deterministic cost engine & non-double-counting waterfall | **COMPLETE** | `src/engine.ts`, parity tested against `supabase/functions/_shared/catalogue.ts` (21 tests in `src/engine.test.ts`). |
| Workload inputs, presets & `localStorage` persistence | **COMPLETE** | `src/App.tsx`, `src/components/WorkloadCard.tsx`, `src/validation.ts`. |
| Top-3 model comparisons & honest `<$50` / `≥$1,000` CTAs | **COMPLETE** | `src/components/RecommendationsSection.tsx`, `src/App.tsx`. |
| Automated tests (≥8 min, ≥5 engine, ≥2 LLM validation) | **COMPLETE** | **38 passing Vitest tests** (`21` engine + `17` validation/intake/budget safety). |
| Database schema, migrations `001`–`003` & RLS | **COMPLETE** | Applied & aligned live (`supabase db push --dry-run --remote` → `upToDate: true`). `anon` REST queries blocked (`401`). |
| Report saving, dedup, public share URLs & privacy | **COMPLETE** | Verified live (`127623f`): `save-report` `200`, repeat `duplicate: true`, `public-report` `200` (zero PII/label leaks), `share` `200` OG tags, `og-image` `200` SVG. |
| Rate limits, input caps & estimated `$4.50/day` budget | **COMPLETE** | `reserve_report_save` (`15/day/IP`), `reserve_intake_budget` (`8/day/IP`, `$4.50/day` global pre-call reservation, non-refundable), `service_role`-only RPCs. |
| Cloud deployment (Vercel + 5 Supabase Edge Functions) | **COMPLETE** | Live Vercel bundle serves `IntakePanel` + `save-report`; all 5 functions (`intake`, `save-report`, `public-report`, `share`, `og-image`) deployed and `ACTIVE`. |
| GitHub Actions CI file | **COMPLETE (status unverified)** | `.github/workflows/ci.yml` committed & pushed to `main` (GitHub web check status not queried here). |
| Six providers × 3 distinct tiers | **PARTIAL** | 6 providers (17 active + 19 legacy). OpenAI `gpt-4.1*` deprecated, Google `gemini-2.5-flash-lite` restricted, Groq `qwen/qwen3.8-27b` preview, DeepSeek 2 active endpoints only, Mistral cache/batch unconfirmed (`MODEL_TIERS.md` provisional). |
| Plain-English AI intake live Gemini call | **PARTIAL** | UI, validation, budget lock, secret `GEMINI_API_KEY`, and `intake` v4 live; `OPTIONS 200`, no-JWT `401`, empty-POST `400`, `intake_budget` active (`4` reqs today). Confirm 1 HTTP `200` Gemini extraction live. |
| Transactional email delivery | **PARTIAL** | Resend integration coded with honest fallback; `RESEND_API_KEY` & `EMAIL_FROM` are **not set** in Supabase secrets (`emailSent: false`). |
| Dynamic OG preview image | **PARTIAL** | Returns `200` `image/svg+xml`; SVG may be ignored by some social crawlers compared to PNG. |
| Multi-day Git commit history | **PARTIAL** | 6 feature/fix commits prior to this docs commit, **all on 1 calendar day (`2026-12-24`)**. |
| `BUILD_LOG.md` & `RETRO.md` | **PARTIAL** | Updated with verified technical facts; personal hours, reflections, AI disclosure, and self-ratings left marked for human input. |
| `CUSTOMER_CONVERSATIONS.md` | **MISSING** | **0 / 3 real interviews** completed (blank template). |
| README screenshots (`docs/screenshots/`) & demo video | **MISSING** | `docs/screenshots/` does not exist; demo URL pending. |
| Lighthouse Mobile measurement | **MISSING** | No Lighthouse report in repo; main JS bundle is `1,234.63 kB` uncompressed (`330.05 kB` gzip). |
| Task-specific benchmark citations | **MISSING** | Not yet collected (`MODEL_TIERS.md` explicitly states tiers are provisional). |

## Remaining submission blockers (require human action)
1. **3 real customer conversations** (`CUSTOMER_CONVERSATIONS.md`) — or honest disclosure if not completed in time.
2. **Screenshots (`docs/screenshots/`) & demo video URL** linked in `README.md`.
3. **Personal entries** in `BUILD_LOG.md` (hours/notes) and `RETRO.md` (personal reflections, AI disclosure, 1–10 ratings).
4. **Lighthouse Mobile run** against https://tokenwise-llm-cost-optimizer-alpha.vercel.app/.
5. **Confirm 1 live AI intake extraction (`HTTP 200`)** and optionally configure `RESEND_API_KEY` + `EMAIL_FROM` for live email delivery and `RATE_LIMIT_SALT` for a dedicated IP-hash salt.
