# LLM prompts

## Plain-English workload extraction (`supabase/functions/intake/index.ts`)

Tokenwise restricts its single runtime LLM call strictly to converting a plain-English workload description into structured **draft** rows for review. The LLM **never** calculates costs, savings, or recommendations, and the UI **does not run cost calculations** on extracted rows until the user reviews inferred fields and clicks **Replace existing workloads** or **Add to existing**.

### Model & verified pricing (checked 2026-12-24)
- **Default & sole allowlisted model:** `gemini-3.5-flash-lite` (`INTAKE_MODEL_PRICING` in `supabase/functions/_shared/catalogue.ts`).
- **Locked model/rate pairing:** `GEMINI_MODEL` cannot be changed independently of its verified pricing. Setting `GEMINI_MODEL` to any model ID not explicitly mapped in `INTAKE_MODEL_PRICING` returns HTTP `503` without calling Gemini (users stay on the manual form).
- **Official paid-tier rates** (`https://ai.google.dev/gemini-api/docs/pricing`):
  - Input: **`$0.30` / 1M tokens**
  - Output (including thinking tokens): **`$2.50` / 1M tokens**
- **Note:** Confirm that your Google AI Studio API key has access to `gemini-3.5-flash-lite` (we could not probe your private key from this environment).

### Exact prompt template

```text
Convert the user's plain-English description into one or more structured LLM workload rows for a cost calculator.
Rules:
- Return JSON ONLY matching the schema below. No markdown fences or commentary.
- Do NOT calculate prices, savings, or recommendations.
- Use ONLY exact modelId values from this production allowlist: <RECOMMENDABLE_MODEL_IDS>. If the user names an unlisted or older model, pick the closest allowlisted model and include "modelId" in inferredFields.
- Never invent exact metrics silently: whenever you estimate or default a field not explicitly stated by the user, include that exact field name in inferredFields.
- Allowed task values: chat, classification, summarisation, code, rag, agentic.
- Allowed quality values: frontier, good, cheapest.
- Defaults when unspecified: task="chat", quality="good", repeatedPrefix=0, batchShare=0.
- Keep all numbers non-negative integers for requests/inputTokens/outputTokens and 0..1 decimals for repeatedPrefix/batchShare.
- Maximum 20 workload rows.

Schema:
{"workloads":[{"label":"string","modelId":"allowlist id","requests":10000,"inputTokens":1000,"outputTokens":300,"task":"chat","quality":"good","repeatedPrefix":0,"batchShare":0,"inferredFields":["requests","inputTokens","outputTokens"]}]}

User description:
<user description>
```

### Expected JSON output schema

```json
{
  "workloads": [
    {
      "label": "Customer support bot",
      "modelId": "claude-sonnet-5-6",
      "requests": 40000,
      "inputTokens": 1800,
      "outputTokens": 400,
      "task": "chat",
      "quality": "good",
      "repeatedPrefix": 0.4,
      "batchShare": 0,
      "inferredFields": ["inputTokens", "outputTokens", "repeatedPrefix", "batchShare"]
    }
  ]
}
```

### Double validation & staging review
1. **Server-side (`supabase/functions/intake/index.ts`):** validates row count (`1–20`), exact `RECOMMENDABLE_MODEL_IDS` allowlist (rejects deprecated, restricted, preview, legacy, and unknown IDs), enums, integer bounds, `[0, 1]` ratios, and `inferredFields` (`<= 12` non-empty strings, `<= 40` chars each).
2. **Client-side (`src/validation.ts`):** re-validates via Zod (`validateIntakeResponse`) before placing rows into separate `pending` state.
3. **Human review gate (`src/components/IntakePanel.tsx`):** users inspect flagged `inferredFields`, edit any draft field, and explicitly click **Replace existing workloads** or **Add to existing** (enforcing the 20-workload maximum) or **Discard**. On errors, timeouts, malformed JSON, or rate limits, the manual form stays fully usable.

### Cost, rate-limiting & `$5/day` cap controls
- **Input cap:** `8,000` UTF-8 bytes body / `1–5,000` character description.
- **Output & latency cap:** `maxOutputTokens: 768`, `temperature: 0.1`, `12s` `AbortSignal.timeout`.
- **Atomic pre-call reservation (`reserve_intake_budget`):**
  - **8 requests / day per salted SHA-256 IP hash**
  - **`$4.50 / day` global estimated-cost reservation** (`$0.50` safety buffer under `$5.00/day`), calculated from the **actual fully assembled prompt string** (system instructions, rules, schema, allowlisted model IDs, and user description via `buildIntakePrompt`), using `ceil(max(promptChars, promptBytes) / 3)` estimated input tokens + `768` max output tokens × `1.25` safety multiplier at the paired allowlisted rates (`$0.30/$2.50` per 1M tokens for `gemini-3.5-flash-lite`).
  - Character/byte-based token estimation is approximate and **cannot** guarantee an absolute provider billing cap.
  - Executed **before** every Gemini API request; reservations are **not refunded** on provider failure, timeout, or malformed/invalid output to prevent free abuse loops.
- **Important limitation:** This is an **application-level estimated cap**, **not** an absolute provider billing guarantee (actual token usage or price changes can differ, and leaked keys bypass app code).

### Configuring a provider-side billing limit (Google Cloud / AI Studio)
1. Open the Google Cloud Console project linked to your Gemini API key.
2. Go to **Billing → Budgets & alerts** and create a budget (e.g., `$5/day` or equivalent monthly cap) with alert thresholds at 50%, 90%, and 100%.
3. Optionally restrict **APIs & Services → Enabled APIs → Generative Language API → Quotas** (requests/minute & requests/day) to cap worst-case spend directly at Google's gateway.
4. For hard automatic cutoff, attach a Pub/Sub notification to a Cloud Function that disables billing or revokes the key when the threshold fires (Google Cloud budgets send alerts by default rather than hard-stopping billing automatically).
