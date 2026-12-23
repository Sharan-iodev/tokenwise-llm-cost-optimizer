# Architecture

```mermaid
flowchart TD
  U[Visitor] --> W[React manual workload form & presets]
  W --> L[localStorage draft]
  W --> E[Deterministic cost engine]
  E --> R[Results, savings waterfall & recommendations]
  R --> S[save-report Edge Function]
  S --> DB[(Supabase Postgres + RLS)]
  S --> MAIL[Resend transactional email]
  DB --> PUB[public-report / share / og-image]
```

## Data flow
Users enter workloads manually or pick a quick-start preset. Drafts persist locally in `localStorage` and are validated/sanitized via `src/validation.ts`. The deterministic engine (`src/engine.ts`) calculates token spend and applies model right-sizing, prompt caching (with separate cache-write accounting), batch discounts (non-stacking on Groq), routing (disabled for frontier workloads), and committed capacity sequentially. When saving a report, `save-report` validates inputs, recomputes totals server-side using `supabase/functions/_shared/catalogue.ts`, stores the snapshot in Supabase with RLS enabled, and optionally emails the shareable link via Resend.

## Stack
React + TypeScript + Vite keeps the client fast and deployable to static hosting (Vercel). Supabase provides Postgres persistence and Edge Functions (`save-report`, `public-report`, `share`, `og-image`). Recharts renders interactive cost visualizations; Three.js renders the subtle ambient hero backdrop. Vitest tests arithmetic, catalogue governance, validation, and client–server parity.

## Runtime LLM usage
Tokenwise makes **no runtime LLM API calls**. The earlier plain-English AI intake Edge Function (`intake`) and Gemini API configuration have been removed.

## Security and rate bounds
Report saves are bounded by a per-IP daily limit (`reserve_report_save`, 15 saves/day per salted IP hash). Public report endpoints return explicit field allowlists, enforce `expires_at`, and strip custom workload labels. Row Level Security denies direct anonymous access to `reports`, `leads`, and rate-limit tables.

## At 10,000 reports/day
Cache static catalogue data, use indexed report IDs, apply write quotas and bot protection, queue transactional email, and generate PNG OG images asynchronously. Add observability for latency, failure rate, and abuse signals. Partition/expire report records according to retention policy.
