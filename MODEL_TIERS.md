# Model quality tiers & recommendation exclusions

**Catalogue version:** `2026-12-23`

## Important status

Tiers (`1` = flagship/frontier, `2` = mid-tier/balanced, `3` = smallest/economical) are **provisional provider-wide placements**, not yet task-specific benchmark-validated rankings. No numerical benchmark scores are fabricated here. Every UI recommendation instructs users to evaluate candidates against their own representative evaluation set before switching production traffic.

## Active exclusions (`recommendable: false`)

The cost engine (`isModelRecommendable` in `src/engine.ts` and `supabase/functions/_shared/catalogue.ts`) strictly blocks non-production entries from appearing as ordinary production recommendations or Tier 3 routing targets:

| Model ID | Status | Reason Excluded from Production Recommendations |
|---|---|---|
| `gpt-4.1`, `gpt-4.1-mini`, `gpt-4.1-nano` | `deprecated` | OpenAI deprecated `gpt-4.1` family on `2026-10-14` with scheduled shutdown `2027-01-14` (`404 model_not_found`). Retained solely for historical compatibility. |
| `gemini-2.5-flash-lite` | `restricted` | Restricted to applications with prior usage history; unavailable to new API accounts. |
| `qwen/qwen3.8-27b` | `preview` | Groq preview model intended for evaluation/testing only (no production SLA; cache/batch unconfirmed). Also priced higher (`$0.80/$4.00`) than Groq's Tier 1 `openai/gpt-oss-120b` (`$0.33/$0.71`). |
| All 19 `legacyModels` entries | `deprecated` (`legacy: true`) | Read-only archive so historical saved reports keep their exact original pricing without silent remapping to different models. |

## Provider-by-provider tier choices

- **OpenAI:** No active recommendable models until replacement IDs (e.g., post-`gpt-4.1`) are independently verified against official docs.
- **Anthropic:** T1 `claude-opus-5-6`, T2 `claude-sonnet-5-6`, T3 `claude-haiku-5-5` (exact callable IDs verified; `≤100K` tier modeled for Haiku).
- **Google Gemini:** T1 `gemini-4-carbon` (paid tier only; no free tier), T2 `gemini-3.8-flash` (intro pricing through `2026-12-31`, scheduled standard pricing `2027-01-01`). No eligible Tier 3 production Google model while `gemini-2.5-flash-lite` remains restricted.
- **Mistral:** T1 `mistral-large-4`, T2 `mistral-small-2603`, T3 `ministral-3b-2512`. Unconfirmed cache/batch modifiers are omitted.
- **DeepSeek:** T1 `deepseek-v4-pro`, T2 `deepseek-flash` (`DeepSeek-V4.1-Flash-1214`). **No Tier 3 entry** because DeepSeek has only two active official API endpoints (duplicates are prohibited). Peak pricing is the conservative default.
- **Groq:** T1 `openai/gpt-oss-120b`, T3 `openai/gpt-oss-20b`. T2 `qwen/qwen3.8-27b` is marked `preview` and excluded from normal recommendations. Tiers reflect capability/hosting class rather than strictly monotonic price ordering.

## Evidence sources for future task-specific calibration

- Artificial Analysis: https://artificialanalysis.ai/
- LiveBench 2.0: https://livebench.ai/
- SWE-bench Verified: https://www.swebench.com/
- MMLU-Pro: https://github.com/TIGER-AI-Lab/MMLU-Pro

| Task | What to prioritize | Evidence needed before asserting tier equivalence |
|---|---|---|
| Chat | Instruction following, factuality, tone, latency | General reasoning + human preference eval |
| Classification / extraction | Exact labels, JSON validity, recall/precision | Task-specific F1 and schema-validity tests |
| Summarisation | Coverage, factual consistency, compression | Long-context and factuality evaluation |
| Code generation | Correctness, tests passed, tool use | SWE-bench Verified plus repo unit tests |
| RAG / Q&A | Groundedness, citation correctness, abstention | Retrieval-grounded QA evaluation |
| Agentic / multi-step | Tool selection, completion rate, recovery | Multi-step end-to-end task success |

## Key judgment calls & limitations

1. Benchmarks are not interchangeable across tasks.
2. Conservative defaults favor never understating cost: DeepSeek defaults to **Peak**, caching with write fees defaults to **$0** unless a reuse ratio is provided, Groq disallows stacking batch + cache, and unconfirmed Mistral modifiers are omitted.
3. Quality-ceiling enforcement disables Tier 3 routing whenever a workload requires `"frontier"` quality.
