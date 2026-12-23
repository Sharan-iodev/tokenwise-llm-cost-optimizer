# Pricing sources & catalogue record

**Catalogue version:** `2026-12-23`
**Frontend catalogue:** `src/models.ts` (17 active entries + 19 read-only `legacyModels` archive entries)
**Backend catalogue:** `supabase/functions/_shared/catalogue.ts` (parity enforced by automated test in `src/engine.test.ts`)

> **Policy:** No prices, modifiers, or benchmark scores are guessed or invented. Deprecated, restricted, and preview entries have `recommendable: false` and are excluded from production recommendations and Tier 3 routing targets. Unconfirmed cache and batch modifiers are intentionally left `undefined`. All prices are **USD per 1M tokens**.

---

## Active Catalogue (17 entries across 6 core providers)

| Provider | Exact API Model ID | Status | Rec? | Tier | Input | Output | Cache Read (Write) | Batch | Checked | Official Source URL |
|---|---|---|---|---:|---:|---:|---|---|---|---|
| **OpenAI** | `gpt-4.1` | `deprecated` | No | 1 | $2.00 | $8.00 | $0.50 (none) | 50% | 2026-12-23 | https://platform.openai.com/docs/models/gpt-4.1 |
| **OpenAI** | `gpt-4.1-mini` | `deprecated` | No | 2 | $0.40 | $1.60 | $0.10 (none) | 50% | 2026-12-23 | https://platform.openai.com/docs/models/gpt-4.1-mini |
| **OpenAI** | `gpt-4.1-nano` | `deprecated` | No | 3 | $0.10 | $0.40 | $0.025 (none) | 50% | 2026-12-23 | https://platform.openai.com/docs/models/gpt-4.1-nano |
| **Anthropic** | `claude-opus-5-6` | `production` | Yes | 1 | $4.00 | $20.00 | $0.20 (5m $5.00)* | 50% | 2026-12-23 | https://docs.claude.com/en/docs/about-claude/models/overview |
| **Anthropic** | `claude-sonnet-5-6` | `production` | Yes | 2 | $2.00 | $10.00 | $0.10 (5m $2.50)* | 50% | 2026-12-23 | https://docs.claude.com/en/docs/about-claude/models/overview |
| **Anthropic** | `claude-haiku-5-5` | `production` | Yes | 3 | $0.10† | $0.50† | $0.01 (5m $0.125)*† | 50% | 2026-12-23 | https://docs.claude.com/en/docs/about-claude/models/overview |
| **Google** | `gemini-4-carbon` | `production` | Yes | 1 | $4.00 | $20.00 | $0.20‡ | 50% | 2026-12-23 | https://ai.google.dev/gemini-api/docs/pricing |
| **Google** | `gemini-3.8-flash` | `production` | Yes | 2 | $0.75§ | $3.75§ | $0.075§ | 50% | 2026-12-23 | https://ai.google.dev/gemini-api/docs/pricing |
| **Google** | `gemini-2.5-flash-lite` | `restricted` | No | 3 | $0.10 | $0.40 | $0.01 | — | VERIFY | https://ai.google.dev/gemini-api/docs/pricing |
| **Mistral** | `mistral-large-4` | `production` | Yes | 1 | $0.70 | $2.10 | $0.07 (64-tok min) | — | VERIFY | https://docs.mistral.ai/inference/pricing |
| **Mistral** | `mistral-small-2603` | `production` | Yes | 2 | $0.15 | $0.60 | — | — | VERIFY | https://docs.mistral.ai/inference/pricing |
| **Mistral** | `ministral-3b-2512` | `production` | Yes | 3 | $0.10 | $0.10 | — | — | VERIFY | https://docs.mistral.ai/inference/pricing |
| **DeepSeek** | `deepseek-v4-pro` | `production` | Yes | 1 | $1.32 Peak / $0.66 Off / $0.7975 Blend | $3.96 Peak / $1.98 Off / $2.3925 Blend | $0.044 Peak / $0.022 Off / $0.0266 Blend | — | 2026-12-23 | https://api-docs.deepseek.com/quick_start/pricing/ |
| **DeepSeek** | `deepseek-flash` | `production` | Yes | 2 | $0.30 Peak / $0.15 Off / $0.1813 Blend | $1.20 Peak / $0.60 Off / $0.7250 Blend | $0.006 Peak / $0.003 Off / $0.0036 Blend | — | 2026-12-23 | https://api-docs.deepseek.com/quick_start/pricing/ |
| **Groq** | `openai/gpt-oss-120b` | `production` | Yes | 1 | $0.33 | $0.71 | $0.17 | 50% (no stack) | 2026-12-23 | https://console.groq.com/docs/model/openai/gpt-oss-120b |
| **Groq** | `qwen/qwen3.8-27b` | `preview` | No | 2 | $0.80 | $4.00 | — | — | VERIFY | https://console.groq.com/docs/model/qwen/qwen3.8-27b |
| **Groq** | `openai/gpt-oss-20b` | `production` | Yes | 3 | $0.17 | $0.36 | $0.09 | 50% (no stack) | 2026-12-23 | https://console.groq.com/docs/model/openai/gpt-oss-20b |

*\*Anthropic 1-hr cache writes: Opus `$8.00`, Sonnet `$4.00`, Haiku `$0.20` (≤100K). Engine credits `$0` cache savings when `cacheWriteHitRatio` is not explicitly provided, and nets write + read costs when provided.*
*†`claude-haiku-5-5` rates shown are for prompts `≤100K` tokens; prompts `>100K` are 5× (`$0.50/$2.50`, cache read `$0.05`, 5m write `$0.625`).*
*‡`gemini-4-carbon`: Paid tier only (billing required, no free tier). Minimum 4,096-token cache prefix. Scheduled `2027-01-12` change adds a 5-min TTL cache-write fee (`$5.00/1M`, `1.25×` base input).*
*§`gemini-3.8-flash`: Current published introductory rate through `2026-12-31`. Scheduled `2027-01-01` standard rate is `$1.50` input / `$7.50` output / `$0.15` cache read (modeled by `scheduledChanges` and `asOfDate`).*

---

## Key Evidence Notes & Resolved Discrepancies

### OpenAI deprecation
- Source: https://platform.openai.com/docs/deprecations
- `gpt-4.1` and `gpt-4.1-nano` were deprecated `2026-10-14` with scheduled shutdown `2027-01-14` (`404 model_not_found`). Kept for historical compatibility only; excluded from new recommendations. Replacement GPT-6 model IDs will only be added once independently verified.

### Groq historical price change
- Sources: https://console.groq.com/docs/model/openai/gpt-oss-120b and https://console.groq.com/docs/model/openai/gpt-oss-20b
- Groq increased `openai/gpt-oss-120b` from its earlier launch rate (`$0.15/$0.60`) to `$0.33/$0.71` (cached `$0.17`), and `openai/gpt-oss-20b` from `$0.075/$0.30` to `$0.17/$0.36` (cached `$0.09`).
- Groq disallows stacking Batch API (50%) with prompt caching (`batchStacksWithCache: false` in both frontend and backend engines; engine credits strictly the single higher modifier).
- `qwen/qwen3.8-27b` is marked `preview` (evaluation only, no production SLA) and excluded from normal recommendations.

### DeepSeek peak / off-peak / blended windows
- Sources: https://api-docs.deepseek.com/quick_start/pricing/ and https://api-docs.deepseek.com/guides/kv_cache
- Active endpoints only: `deepseek-v4-pro` (`DeepSeek-V4-Pro-0813`) and `deepseek-flash` (`DeepSeek-V4.1-Flash-1214`). Retired `deepseek-chat` and `deepseek-reasoner` endpoints exist only in the read-only `legacyModels` archive.
- **Peak hours:** Mon–Fri, `01:00–04:00` and `06:00–10:00 UTC` (excluding Chinese public holidays) = `35 / 168` hours (`20.83%`).
- **Off-peak:** `50%` lower than Peak.
- **Default:** `Peak` (conservative).
- **Blended (`24×7`):** illustrative weighted average assuming **uniform traffic** across all 168 hours/week (`1.2083×` off-peak, ignoring Chinese public holidays) — **not a guaranteed customer rate**.

### Mistral unconfirmed modifiers
- Source: https://docs.mistral.ai/inference/pricing
- Only `mistral-large-4`'s `$0.07` cache read rate (64-token minimum block) is explicitly itemized. `mistral-small-2603` cache read, `ministral-3b-2512` cache read, and per-model Batch API eligibility across all 3 Mistral models remain `undefined` (omitted) until individually confirmed.

### Together AI & Legacy Archive
- `together-llama` (ambiguous size/version) and all 18 other previous catalogue IDs are preserved read-only inside `legacyModels` (`src/models.ts`) and `LEGACY_MODELS` (`supabase/functions/_shared/catalogue.ts`). They are **never silently remapped** and **never offered as new recommendations**.

---

## Remaining Unresolved Limitations
1. OpenAI replacement model IDs (after `gpt-4.1` shutdown on `2027-01-14`) still need direct official verification before adding to the active catalogue.
2. Google `gemini-2.5-flash-lite` is restricted to prior-usage apps; per-model Batch API discount is unconfirmed.
3. Mistral per-model Batch API eligibility and cache-read rates for `mistral-small-2603` / `ministral-3b-2512` are unconfirmed.
4. Groq `qwen/qwen3.8-27b` remains `preview` with unconfirmed cache/batch rates.
5. `claude-haiku-5-5` `>100K` prompt-length pricing (`5×` jump) is documented as a caveat, not yet dynamically switched by `inputTokens` inside the engine.
6. DeepSeek peak/off-peak selection is portfolio-wide (`Peak` default); holiday calendars are not dynamically modeled.
