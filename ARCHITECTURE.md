# Architecture

```mermaid
flowchart TD
  U[Visitor] --> W[React manual workload form & presets]
  U --> AI[Plain-English IntakePanel]
  AI --> FN_IN[intake Edge Function]
  FN_IN --> BUD[(reserve_intake_budget RPC)]
  FN_IN --> GEM[Gemini API - gemini-3.5-flash-lite]
  FN_IN --> REV[Staging review with inferredFields]
  REV --> W
  W --> L[localStorage draft]
  W --> E[Deterministic cost engine]
  E --> R[Results, savings waterfall & recommendations]
  R --> S[save-report Edge Function]
  S --> DB[(Supabase Postgres + RLS)]
  S --> MAIL[Resend email - optional / not yet configured]
  DB --> PUB[public-report / share / og-image]
```

## Data flow
Users enter workloads manually, pick a quick-start preset, or describe their stack in plain English (`IntakePanel.tsx`). The `intake` Edge Function reserves per-IP and global estimated budget via `reserve_intake_budget` before calling Gemini (`gemini-3.5-flash-lite`), validates the structured JSON response server-side against `RECOMMENDABLE_MODEL_IDS`, and returns drafts for client-side Zod re-validation and human review (`inferredFields`). Costs are **never** calculated until the user clicks **Replace** or **Add**.

Drafts persist locally in `localStorage`. The deterministic engine (`src/engine.ts`) calculates token spend and applies model right-sizing, prompt caching (separate cache-write accounting), batch discounts (non-stacking on Groq), routing (disabled for `frontier`), and committed capacity sequentially. `save-report` validates inputs, recomputes totals server-side using `supabase/functions/_shared/catalogue.ts`, stores the snapshot in Supabase (`reports` + `leads`) with RLS enabled, and returns a shareable link.

## Stack & live deployment
- **Frontend:** React + TypeScript + Vite deployed on Vercel (`https://tokenwise-llm-cost-optimizer-alpha.vercel.app/`). Recharts renders interactive cost visualizations; Three.js renders the ambient hero backdrop.
- **Backend:** Supabase Postgres (`kzjvzjmzmksdemesylrp`, migrations `001`–`003`) with 5 deployed Edge Functions: `intake`, `save-report`, `public-report`, `share`, and `og-image`.
- **Testing:** Vitest (**38 tests**: 21 engine/catalogue parity + 17 validation/intake/budget-safety tests).

## Runtime LLM usage
Tokenwise uses **one** scoped server-side LLM call (`supabase/functions/intake/index.ts`) strictly to extract structured workload drafts from plain English. All pricing math, savings, and recommendations remain 100% deterministic.

## Security and rate bounds
- **AI intake:** `verify_jwt = true`, `8 KB` body / `5,000`-char input cap, `maxOutputTokens: 768`, `12s` timeout, explicit `INTAKE_MODEL_PRICING` allowlist, non-refundable pre-call reservation (`8 req/day/IP` and `$4.50/day` global estimated cap from the full assembled prompt), safe redacted error logs, and manual fallback.
- **Reports & leads:** `save-report` enforces `15 saves/day/IP` (`reserve_report_save`) and `30 KB` body limit. Public endpoints return explicit field allowlists, enforce `expires_at`, and strip custom workload labels.
- **Database:** RLS is enabled on all tables. `anon` and `authenticated` have no direct DML/SELECT access (`401` verified live); `service_role` holds least-privilege DML on `reports` (`SELECT, INSERT, DELETE`) and `leads` (`SELECT, INSERT, UPDATE`).

## At 10,000 reports/day
Cache static catalogue data, use indexed report IDs, apply write quotas and bot protection, queue transactional email via Resend, and generate PNG OG images asynchronously. Add observability for latency, failure rate, and abuse signals. Partition/expire report records according to retention policy.
