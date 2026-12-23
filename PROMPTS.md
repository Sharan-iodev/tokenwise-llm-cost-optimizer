# LLM prompts

## Status: AI workload intake removed

The optional plain-English AI workload intake feature (and its server-side Gemini extraction Edge Function `supabase/functions/intake/index.ts`) has been **removed** from Tokenwise.

Tokenwise now runs **zero runtime LLM API calls**:
- All workloads are created, edited, and saved manually in the browser (with optional quick-start presets).
- All cost calculations, quality-tier filtering, cache-write accounting, non-stacking rules, DeepSeek window selection, and recommendations execute deterministically in TypeScript (`src/engine.ts` and `supabase/functions/_shared/catalogue.ts`).
- `GEMINI_API_KEY` and `GEMINI_MODEL` are no longer required by any frontend or backend component.

*(Note: `intake_budget` and `reserve_intake_budget()` remain in the historical SQL migrations solely to avoid altering previously written migration files; no Edge Function calls them.)*
