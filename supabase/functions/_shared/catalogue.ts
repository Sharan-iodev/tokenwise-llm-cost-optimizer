export type ModelStatus = "production" | "preview" | "restricted" | "deprecated";
export type DeepSeekWindow = "peak" | "off-peak" | "blended";

export interface ScheduledPriceChange {
  effectiveDate: string;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
  cacheWriteRequired?: boolean;
}

export interface ServerModel {
  id: string;
  tier: 1 | 2 | 3;
  status: ModelStatus;
  recommendable: boolean;
  legacy?: boolean;
  input: number;
  output: number;
  cacheRead?: number;
  cacheWrite?: number;
  cacheWriteRequired?: boolean;
  cacheMinTokens?: number;
  batchDiscount?: number;
  batchStacksWithCache?: boolean;
  pricingWindow?: "standard" | "deepseek-peak-offpeak";
  peakInput?: number;
  peakOutput?: number;
  peakCacheRead?: number;
  offPeakInput?: number;
  offPeakOutput?: number;
  offPeakCacheRead?: number;
  scheduledChanges?: ScheduledPriceChange[];
}

export interface ServerWorkload {
  label: string;
  modelId: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  task: "chat" | "classification" | "summarisation" | "code" | "rag" | "agentic";
  quality: "frontier" | "good" | "cheapest";
  repeatedPrefix: number;
  batchShare: number;
}

export interface ServerCalculationOptions {
  asOfDate?: string;
  deepSeekWindow?: DeepSeekWindow;
  cacheWriteHitRatio?: number;
}

export const CATALOGUE_VERSION = "2026-12-23";
export const MAX_REQUESTS = 1_000_000_000;
export const MAX_TOKENS = 10_000_000;
export const MAX_WORKLOADS = 20;
export const REPORT_ID_RE = /^[a-f0-9]{18}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const DEEPSEEK_PEAK_SHARE = 35 / 168;
export const DEEPSEEK_OFF_PEAK_SHARE = 1 - DEEPSEEK_PEAK_SHARE;

export const TASK_TYPES = new Set<string>([
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
]);

export const QUALITIES = new Set<string>(["frontier", "good", "cheapest"]);

export const SPEND_BANDS = new Set<string>([
  "$0–$100",
  "$100–$1,000",
  "$1,000–$10,000",
  "$10,000–$50,000",
  "$50,000+",
]);

// Keep in strict sync with src/models.ts (enforced by src/engine.test.ts).
export const MODELS: ServerModel[] = [
  { id: "gpt-4.1", tier: 1, status: "deprecated", recommendable: false, input: 2, output: 8, cacheRead: 0.5, batchDiscount: 0.5 },
  { id: "gpt-4.1-mini", tier: 2, status: "deprecated", recommendable: false, input: 0.4, output: 1.6, cacheRead: 0.1, batchDiscount: 0.5 },
  { id: "gpt-4.1-nano", tier: 3, status: "deprecated", recommendable: false, input: 0.1, output: 0.4, cacheRead: 0.025, batchDiscount: 0.5 },

  { id: "claude-opus-5-6", tier: 1, status: "production", recommendable: true, input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5, cacheWriteRequired: true, batchDiscount: 0.5 },
  { id: "claude-sonnet-5-6", tier: 2, status: "production", recommendable: true, input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5, cacheWriteRequired: true, batchDiscount: 0.5 },
  { id: "claude-haiku-5-5", tier: 3, status: "production", recommendable: true, input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125, cacheWriteRequired: true, batchDiscount: 0.5 },

  {
    id: "gemini-4-carbon",
    tier: 1,
    status: "production",
    recommendable: true,
    input: 4,
    output: 20,
    cacheRead: 0.2,
    cacheMinTokens: 4096,
    batchDiscount: 0.5,
    scheduledChanges: [{ effectiveDate: "2027-01-12", cacheWrite: 5, cacheWriteRequired: true }],
  },
  {
    id: "gemini-3.8-flash",
    tier: 2,
    status: "production",
    recommendable: true,
    input: 0.75,
    output: 3.75,
    cacheRead: 0.075,
    cacheMinTokens: 4096,
    batchDiscount: 0.5,
    scheduledChanges: [{ effectiveDate: "2027-01-01", input: 1.5, output: 7.5, cacheRead: 0.15 }],
  },
  { id: "gemini-2.5-flash-lite", tier: 3, status: "restricted", recommendable: false, input: 0.1, output: 0.4, cacheRead: 0.01 },

  { id: "mistral-large-4", tier: 1, status: "production", recommendable: true, input: 0.7, output: 2.1, cacheRead: 0.07, cacheMinTokens: 64 },
  { id: "mistral-small-2603", tier: 2, status: "production", recommendable: true, input: 0.15, output: 0.6 },
  { id: "ministral-3b-2512", tier: 3, status: "production", recommendable: true, input: 0.1, output: 0.1 },

  {
    id: "deepseek-v4-pro",
    tier: 1,
    status: "production",
    recommendable: true,
    input: 1.32,
    output: 3.96,
    cacheRead: 0.044,
    pricingWindow: "deepseek-peak-offpeak",
    peakInput: 1.32,
    peakOutput: 3.96,
    peakCacheRead: 0.044,
    offPeakInput: 0.66,
    offPeakOutput: 1.98,
    offPeakCacheRead: 0.022,
  },
  {
    id: "deepseek-flash",
    tier: 2,
    status: "production",
    recommendable: true,
    input: 0.3,
    output: 1.2,
    cacheRead: 0.006,
    pricingWindow: "deepseek-peak-offpeak",
    peakInput: 0.3,
    peakOutput: 1.2,
    peakCacheRead: 0.006,
    offPeakInput: 0.15,
    offPeakOutput: 0.6,
    offPeakCacheRead: 0.003,
  },

  { id: "openai/gpt-oss-120b", tier: 1, status: "production", recommendable: true, input: 0.33, output: 0.71, cacheRead: 0.17, batchDiscount: 0.5, batchStacksWithCache: false },
  { id: "qwen/qwen3.8-27b", tier: 2, status: "preview", recommendable: false, input: 0.8, output: 4 },
  { id: "openai/gpt-oss-20b", tier: 3, status: "production", recommendable: true, input: 0.17, output: 0.36, cacheRead: 0.09, batchDiscount: 0.5, batchStacksWithCache: false },
];

// Read-only legacy archive for historical saved reports (never silently remapped).
export const LEGACY_MODELS: ServerModel[] = [
  { id: "openai-gpt-4.1", tier: 1, status: "deprecated", recommendable: false, legacy: true, input: 2, output: 8, cacheRead: 0.5, batchDiscount: 0.5 },
  { id: "openai-gpt-4.1-mini", tier: 2, status: "deprecated", recommendable: false, legacy: true, input: 0.4, output: 1.6, cacheRead: 0.1, batchDiscount: 0.5 },
  { id: "openai-gpt-4.1-nano", tier: 3, status: "deprecated", recommendable: false, legacy: true, input: 0.1, output: 0.4, cacheRead: 0.025, batchDiscount: 0.5 },
  { id: "anthropic-sonnet", tier: 1, status: "deprecated", recommendable: false, legacy: true, input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75, cacheWriteRequired: true, batchDiscount: 0.5 },
  { id: "anthropic-haiku", tier: 2, status: "deprecated", recommendable: false, legacy: true, input: 0.8, output: 4, cacheRead: 0.08, cacheWrite: 1, cacheWriteRequired: true, batchDiscount: 0.5 },
  { id: "anthropic-small", tier: 3, status: "deprecated", recommendable: false, legacy: true, input: 0.8, output: 4, cacheRead: 0.08, cacheWrite: 1, cacheWriteRequired: true, batchDiscount: 0.5 },
  { id: "gemini-pro", tier: 1, status: "deprecated", recommendable: false, legacy: true, input: 1.25, output: 10, cacheRead: 0.125 },
  { id: "gemini-flash", tier: 2, status: "deprecated", recommendable: false, legacy: true, input: 0.1, output: 0.4, cacheRead: 0.025 },
  { id: "gemini-flash-lite", tier: 3, status: "deprecated", recommendable: false, legacy: true, input: 0.075, output: 0.3, cacheRead: 0.01875 },
  { id: "mistral-large", tier: 1, status: "deprecated", recommendable: false, legacy: true, input: 2, output: 6 },
  { id: "mistral-small", tier: 2, status: "deprecated", recommendable: false, legacy: true, input: 0.2, output: 0.6 },
  { id: "mistral-nemo", tier: 3, status: "deprecated", recommendable: false, legacy: true, input: 0.1, output: 0.1 },
  { id: "deepseek-reasoner", tier: 1, status: "deprecated", recommendable: false, legacy: true, input: 0.55, output: 2.19 },
  { id: "deepseek-chat", tier: 2, status: "deprecated", recommendable: false, legacy: true, input: 0.27, output: 1.1 },
  { id: "deepseek-small", tier: 3, status: "deprecated", recommendable: false, legacy: true, input: 0.27, output: 1.1 },
  { id: "groq-llama", tier: 1, status: "deprecated", recommendable: false, legacy: true, input: 0.33, output: 0.71, cacheRead: 0.17 },
  { id: "groq-llama-70b-mid", tier: 2, status: "deprecated", recommendable: false, legacy: true, input: 0.8, output: 4 },
  { id: "groq-llama-small", tier: 3, status: "deprecated", recommendable: false, legacy: true, input: 0.17, output: 0.36, cacheRead: 0.09 },
  { id: "together-llama", tier: 1, status: "deprecated", recommendable: false, legacy: true, input: 0.88, output: 0.88 },
];

export const RECOMMENDABLE_MODEL_IDS = new Set<string>(
  MODELS.filter((m) => m.recommendable && m.status === "production").map((m) => m.id),
);
export const MODEL_IDS = new Set<string>([
  ...MODELS.map((m) => m.id),
  ...LEGACY_MODELS.map((m) => m.id),
]);

const MODEL_MAP = new Map<string, ServerModel>(
  [...MODELS, ...LEGACY_MODELS].map((m) => [m.id, m]),
);

const clampRange = (value: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0;

function isRecommendable(model: ServerModel): boolean {
  return model.recommendable === true && model.status === "production" && !model.legacy;
}

function resolveEffectiveServerModel(
  model: ServerModel,
  asOfDate: string,
  deepSeekWindow: DeepSeekWindow,
): ServerModel {
  let effective: ServerModel = { ...model };
  if (model.scheduledChanges?.length) {
    const applicable = [...model.scheduledChanges]
      .filter((c) => c.effectiveDate <= asOfDate)
      .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
    for (const change of applicable) {
      effective = {
        ...effective,
        ...(change.input !== undefined ? { input: change.input } : {}),
        ...(change.output !== undefined ? { output: change.output } : {}),
        ...(change.cacheRead !== undefined ? { cacheRead: change.cacheRead } : {}),
        ...(change.cacheWrite !== undefined ? { cacheWrite: change.cacheWrite } : {}),
        ...(change.cacheWriteRequired !== undefined
          ? { cacheWriteRequired: change.cacheWriteRequired }
          : {}),
      };
    }
  }
  if (
    effective.pricingWindow === "deepseek-peak-offpeak" &&
    effective.peakInput !== undefined &&
    effective.peakOutput !== undefined &&
    effective.offPeakInput !== undefined &&
    effective.offPeakOutput !== undefined
  ) {
    if (deepSeekWindow === "off-peak") {
      effective = {
        ...effective,
        input: effective.offPeakInput,
        output: effective.offPeakOutput,
        cacheRead: effective.offPeakCacheRead ?? effective.cacheRead,
      };
    } else if (deepSeekWindow === "blended") {
      const peakCache = effective.peakCacheRead ?? effective.cacheRead;
      const offCache = effective.offPeakCacheRead ?? effective.cacheRead;
      effective = {
        ...effective,
        input: effective.offPeakInput * DEEPSEEK_OFF_PEAK_SHARE + effective.peakInput * DEEPSEEK_PEAK_SHARE,
        output: effective.offPeakOutput * DEEPSEEK_OFF_PEAK_SHARE + effective.peakOutput * DEEPSEEK_PEAK_SHARE,
        cacheRead:
          peakCache !== undefined && offCache !== undefined
            ? offCache * DEEPSEEK_OFF_PEAK_SHARE + peakCache * DEEPSEEK_PEAK_SHARE
            : effective.cacheRead,
      };
    } else {
      effective = {
        ...effective,
        input: effective.peakInput,
        output: effective.peakOutput,
        cacheRead: effective.peakCacheRead ?? effective.cacheRead,
      };
    }
  }
  return effective;
}

function baseCost(line: ServerWorkload, model: ServerModel): number {
  const requests = clampRange(line.requests, MAX_REQUESTS);
  const inputTokens = clampRange(line.inputTokens, MAX_TOKENS);
  const outputTokens = clampRange(line.outputTokens, MAX_TOKENS);
  return (requests * inputTokens * model.input + requests * outputTokens * model.output) / 1_000_000;
}

function allowedTier(q: ServerWorkload["quality"]): 1 | 2 | 3 {
  return q === "frontier" ? 1 : q === "good" ? 2 : 3;
}

export function calculatePortfolioServer(
  lines: ServerWorkload[],
  options: ServerCalculationOptions = {},
): {
  totalCurrent: number;
  totalOptimized: number;
  monthlySavings: number;
  catalogueVersion: string;
} {
  const asOfDate = options.asOfDate ?? new Date().toISOString().slice(0, 10);
  const deepSeekWindow: DeepSeekWindow = options.deepSeekWindow ?? "peak";
  const cacheWriteHitRatio = options.cacheWriteHitRatio;

  let totalCurrent = 0;
  let totalOptimized = 0;

  for (const line of lines) {
    const rawCurrent = MODEL_MAP.get(line.modelId);
    if (!rawCurrent) throw new Error(`Unknown model: ${line.modelId}`);

    const requests = clampRange(line.requests, MAX_REQUESTS);
    const inputTokens = clampRange(line.inputTokens, MAX_TOKENS);
    const repeatedPrefix = clampRange(line.repeatedPrefix, 1);
    const batchShare = clampRange(line.batchShare, 1);

    const currentModel = resolveEffectiveServerModel(rawCurrent, asOfDate, deepSeekWindow);
    const current = baseCost(line, currentModel);
    const maxTier = allowedTier(line.quality);
    const eligible = MODELS
      .filter((m) => isRecommendable(m) && m.tier <= maxTier)
      .map((m) => resolveEffectiveServerModel(m, asOfDate, deepSeekWindow));
    const ranked = [...eligible].sort((a, b) => baseCost(line, a) - baseCost(line, b));
    const hasEligible = ranked.length > 0;
    const bestCandidate = ranked[0];
    const currentEligible = isRecommendable(currentModel);
    const bestCandidateCost = bestCandidate ? baseCost(line, bestCandidate) : current;
    const retainedCurrent =
      !hasEligible || (currentEligible && (bestCandidate.id === currentModel.id || bestCandidateCost >= current));
    const recommended = retainedCurrent ? currentModel : bestCandidate;
    const downgraded = Math.min(current, baseCost(line, recommended));

    let cached = 0;
    if (
      repeatedPrefix > 0 &&
      recommended.cacheRead !== undefined &&
      recommended.input > 0 &&
      (recommended.cacheMinTokens === undefined || inputTokens >= recommended.cacheMinTokens)
    ) {
      const inputSpend = (requests * inputTokens * recommended.input) / 1_000_000;
      if (recommended.cacheWriteRequired || recommended.cacheWrite !== undefined) {
        if (
          recommended.cacheWrite !== undefined &&
          cacheWriteHitRatio !== undefined &&
          Number.isFinite(cacheWriteHitRatio) &&
          cacheWriteHitRatio > 0
        ) {
          const effRate =
            (recommended.cacheWrite + cacheWriteHitRatio * recommended.cacheRead) /
            (1 + cacheWriteHitRatio);
          const netRate = Math.max(0, 1 - effRate / recommended.input);
          cached = Math.min(downgraded, inputSpend * repeatedPrefix * netRate);
        }
      } else {
        const cacheRate = Math.max(0, 1 - recommended.cacheRead / recommended.input);
        cached = Math.min(downgraded, inputSpend * repeatedPrefix * cacheRate);
      }
    }

    const batchDiscount = clampRange(recommended.batchDiscount ?? 0, 1);
    const stackAllowed = recommended.batchStacksWithCache !== false;
    let batched = 0;
    if (!stackAllowed && cached > 0 && batchShare > 0 && batchDiscount > 0) {
      const batchOnly = Math.min(downgraded, downgraded * batchShare * batchDiscount);
      if (batchOnly >= cached) {
        cached = 0;
        batched = batchOnly;
      } else {
        batched = 0;
      }
    } else {
      const afterCache = Math.max(0, downgraded - cached);
      batched = Math.min(afterCache, afterCache * batchShare * batchDiscount);
    }

    const afterBatch = Math.max(0, downgraded - cached - batched);

    const routingModel =
      line.quality === "frontier"
        ? null
        : MODELS
            .filter((m) => isRecommendable(m) && m.tier === 3 && m.id !== recommended.id)
            .map((m) => resolveEffectiveServerModel(m, asOfDate, deepSeekWindow))
            .sort((a, b) => baseCost(line, a) - baseCost(line, b))[0] ?? null;
    const recommendedCost = baseCost(line, recommended);
    const smallCost = routingModel ? baseCost(line, routingModel) : recommendedCost;
    const routeRate =
      routingModel && recommendedCost > 0 && smallCost < recommendedCost
        ? 1 - smallCost / recommendedCost
        : 0;
    const routed = routeRate > 0 ? Math.min(afterBatch, afterBatch * 0.2 * routeRate) : 0;
    const afterRouting = Math.max(0, afterBatch - routed);

    const optimized = Math.max(0, afterRouting * 0.8);
    totalCurrent += current;
    totalOptimized += optimized;
  }

  const monthlySavings = Math.max(0, totalCurrent - totalOptimized);
  return { totalCurrent, totalOptimized, monthlySavings, catalogueVersion: CATALOGUE_VERSION };
}

export function isValidWorkloadRow(
  row: unknown,
  allowedModelIds: Set<string> = MODEL_IDS,
): row is Record<string, unknown> {
  if (!row || typeof row !== "object") return false;
  const w = row as Record<string, unknown>;
  const numOk = (key: string, max: number, integer: boolean) =>
    typeof w[key] === "number" &&
    Number.isFinite(w[key]) &&
    (w[key] as number) >= 0 &&
    (w[key] as number) <= max &&
    (!integer || Number.isInteger(w[key]));
  return (
    typeof w.label === "string" &&
    w.label.trim().length > 0 &&
    w.label.length <= 100 &&
    typeof w.modelId === "string" &&
    allowedModelIds.has(w.modelId) &&
    numOk("requests", MAX_REQUESTS, true) &&
    numOk("inputTokens", MAX_TOKENS, true) &&
    numOk("outputTokens", MAX_TOKENS, true) &&
    typeof w.task === "string" &&
    TASK_TYPES.has(w.task) &&
    typeof w.quality === "string" &&
    QUALITIES.has(w.quality) &&
    numOk("repeatedPrefix", 1, false) &&
    numOk("batchShare", 1, false)
  );
}

export function isValidIntakeRow(row: unknown): row is Record<string, unknown> {
  if (!isValidWorkloadRow(row, RECOMMENDABLE_MODEL_IDS)) return false;
  const inferred = row.inferredFields;
  if (inferred === undefined) return true;
  return (
    Array.isArray(inferred) &&
    inferred.length <= 12 &&
    inferred.every((f) => typeof f === "string" && f.trim().length > 0 && f.length <= 40)
  );
}

// Explicit server-side allowlist pairing permitted AI-intake models with verified paid-tier rates.
// GEMINI_MODEL cannot be changed independently of its pricing; add new entries only after verifying
// official provider pricing (checked 2026-12-24 on https://ai.google.dev/gemini-api/docs/pricing).
export interface IntakeModelConfig {
  readonly modelId: string;
  readonly inputUsdPerM: number;
  readonly outputUsdPerM: number;
}

export const INTAKE_MAX_DESCRIPTION_CHARS = 5_000;
export const INTAKE_MAX_OUTPUT_TOKENS = 768;
export const INTAKE_SAFETY_MULTIPLIER = 1.25;
export const DEFAULT_INTAKE_MODEL = "gemini-3.5-flash-lite";

export const INTAKE_MODEL_PRICING: Readonly<Record<string, IntakeModelConfig>> = Object.freeze({
  "gemini-3.5-flash-lite": Object.freeze({
    modelId: "gemini-3.5-flash-lite",
    inputUsdPerM: 0.30,
    outputUsdPerM: 2.50,
  }),
});

export function resolveIntakeModel(requested?: string | null): IntakeModelConfig | null {
  const key = requested?.trim() || DEFAULT_INTAKE_MODEL;
  if (!Object.prototype.hasOwnProperty.call(INTAKE_MODEL_PRICING, key)) {
    return null;
  }
  return INTAKE_MODEL_PRICING[key];
}

export function buildIntakePrompt(description: string): string {
  const allowedModelList = [...RECOMMENDABLE_MODEL_IDS].join(", ");
  return `Convert the user's plain-English description into one or more structured LLM workload rows for a cost calculator.
Rules:
- Return JSON ONLY matching the schema below. No markdown fences or commentary.
- Do NOT calculate prices, savings, or recommendations.
- Use ONLY exact modelId values from this production allowlist: ${allowedModelList}. If the user names an unlisted or older model, pick the closest allowlisted model and include "modelId" in inferredFields.
- Never invent exact metrics silently: whenever you estimate or default a field not explicitly stated by the user, include that exact field name in inferredFields.
- Allowed task values: chat, classification, summarisation, code, rag, agentic.
- Allowed quality values: frontier, good, cheapest.
- Defaults when unspecified: task="chat", quality="good", repeatedPrefix=0, batchShare=0.
- Keep all numbers non-negative integers for requests/inputTokens/outputTokens and 0..1 decimals for repeatedPrefix/batchShare.
- Maximum ${MAX_WORKLOADS} workload rows.

Schema:
{"workloads":[{"label":"string","modelId":"allowlist id","requests":10000,"inputTokens":1000,"outputTokens":300,"task":"chat","quality":"good","repeatedPrefix":0,"batchShare":0,"inferredFields":["requests","inputTokens","outputTokens"]}]}

User description:
${description}`;
}

export interface IntakeBudgetEstimate {
  promptChars: number;
  promptBytes: number;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedUsd: number;
}

// Estimates pre-call reservation cost from the FULL assembled prompt (system instructions, rules,
// schema, allowlisted model IDs, and user description), a 768-token output allowance, and a 1.25x
// safety multiplier. NOTE: character/byte-based token estimation is approximate and CANNOT
// guarantee an absolute provider billing cap (tokenizer density, hidden/thinking tokens, provider
// prompt framing, or future price changes may differ). Always pair with a provider-side budget.
export function estimateIntakeBudgetUsd(
  fullPrompt: string,
  model: IntakeModelConfig,
): IntakeBudgetEstimate {
  const promptChars = fullPrompt.length;
  const promptBytes = new TextEncoder().encode(fullPrompt).length;
  const estimatedInputTokens = Math.ceil(Math.max(promptChars, promptBytes) / 3);
  const estimatedOutputTokens = INTAKE_MAX_OUTPUT_TOKENS;
  const baseUsd =
    ((estimatedInputTokens * model.inputUsdPerM) + (estimatedOutputTokens * model.outputUsdPerM)) /
    1_000_000;
  return {
    promptChars,
    promptBytes,
    estimatedInputTokens,
    estimatedOutputTokens,
    estimatedUsd: baseUsd * INTAKE_SAFETY_MULTIPLIER,
  };
}

export function buildCorsHeaders(
  req: Request,
  methods: string,
  allowedOriginEnv = "http://localhost:5173",
): Record<string, string> {
  const configured = allowedOriginEnv
    .split(",")
    .map((o: string) => o.trim())
    .filter(Boolean);
  const reqOrigin = req.headers.get("origin") ?? "";
  const allowedOrigin = configured.includes(reqOrigin) ? reqOrigin : configured[0] ?? "http://localhost:5173";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": methods,
    Vary: "Origin",
  };
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function safeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function getClientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip")?.trim() || "unknown";
}

export function isReportExpired(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return false;
  const ms = Date.parse(expiresAt);
  return Number.isFinite(ms) && ms <= Date.now();
}
