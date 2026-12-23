import type {
  CalculationOptions,
  DeepSeekWindow,
  LineResult,
  Model,
  PortfolioResult,
  Workload,
} from "./types";
import { CATALOGUE_VERSION, findModelById, models } from "./models";

export const MAX_REQUESTS = 1_000_000_000;
export const MAX_TOKENS = 10_000_000;
export const ROUTING_TRAFFIC_SHARE = 0.2;
export const COMMITTED_DISCOUNT = 0.2;

// DeepSeek peak hours: Mon-Fri 01:00-04:00 & 06:00-10:00 UTC (7h/weekday = 35h/168h).
export const DEEPSEEK_PEAK_SHARE = 35 / 168;
export const DEEPSEEK_OFF_PEAK_SHARE = 1 - DEEPSEEK_PEAK_SHARE;

const clampRange = (value: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0;
const clampUnit = (value: number) => clampRange(value, 1);
const nonNegative = (value: number) => (Number.isFinite(value) ? Math.max(0, value) : 0);

export function todayUtcIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function resolveEffectiveModel(
  model: Model,
  asOfDate: string = todayUtcIso(),
  deepSeekWindow: DeepSeekWindow = "peak",
): Model {
  let effective: Model = { ...model };

  // Apply scheduled price changes chronologically up to asOfDate.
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

  // Apply DeepSeek pricing window explicitly (Peak is the conservative default).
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
        input:
          effective.offPeakInput * DEEPSEEK_OFF_PEAK_SHARE +
          effective.peakInput * DEEPSEEK_PEAK_SHARE,
        output:
          effective.offPeakOutput * DEEPSEEK_OFF_PEAK_SHARE +
          effective.peakOutput * DEEPSEEK_PEAK_SHARE,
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

export function baseCost(line: Workload, model: Model): number {
  const requests = clampRange(line.requests, MAX_REQUESTS);
  const inputTokens = clampRange(line.inputTokens, MAX_TOKENS);
  const outputTokens = clampRange(line.outputTokens, MAX_TOKENS);
  return (requests * inputTokens * model.input + requests * outputTokens * model.output) / 1_000_000;
}

export function allowedTier(q: Workload["quality"]): 1 | 2 | 3 {
  return q === "frontier" ? 1 : q === "good" ? 2 : 3;
}

function qualityLabel(q: Workload["quality"]): string {
  if (q === "frontier") return "Tier 1 (frontier)";
  if (q === "good") return "Tier 1–2 (good enough)";
  return "Tier 1–3 (cheapest that works)";
}

export function isModelRecommendable(model: Model): boolean {
  return model.recommendable === true && model.status === "production" && !model.legacy;
}

function computeCacheSavings(
  line: Workload,
  model: Model,
  maxSavings: number,
  cacheWriteHitRatio?: number,
): { amount: number; note: string | null } {
  const repeatedPrefix = clampUnit(line.repeatedPrefix);
  if (repeatedPrefix <= 0) return { amount: 0, note: null };

  const requests = clampRange(line.requests, MAX_REQUESTS);
  const inputTokens = clampRange(line.inputTokens, MAX_TOKENS);

  if (model.cacheRead === undefined || model.input <= 0) {
    return {
      amount: 0,
      note: "Prompt caching savings set to $0 (no confirmed cache-read rate).",
    };
  }
  if (model.cacheMinTokens !== undefined && inputTokens < model.cacheMinTokens) {
    return {
      amount: 0,
      note: `Prompt caching savings set to $0 (input ${inputTokens} tok is below ${model.cacheMinTokens}-tok cache minimum).`,
    };
  }

  const inputSpend = (requests * inputTokens * model.input) / 1_000_000;

  // Separate cache-write accounting: never assume caching is profitable without reuse ratio.
  if (model.cacheWriteRequired || model.cacheWrite !== undefined) {
    if (
      model.cacheWrite === undefined ||
      cacheWriteHitRatio === undefined ||
      !Number.isFinite(cacheWriteHitRatio) ||
      cacheWriteHitRatio <= 0
    ) {
      return {
        amount: 0,
        note: "Prompt caching savings set to $0 (cache-write fee applies and read-per-write reuse ratio is not provided).",
      };
    }
    const effectiveRepeatedRate =
      (model.cacheWrite + cacheWriteHitRatio * model.cacheRead) / (1 + cacheWriteHitRatio);
    const netRate = Math.max(0, 1 - effectiveRepeatedRate / model.input);
    if (netRate <= 0) {
      return {
        amount: 0,
        note: `Prompt caching savings set to $0 (at ${cacheWriteHitRatio} reads/write, cache-write fee offsets read savings).`,
      };
    }
    const amount = Math.min(maxSavings, inputSpend * repeatedPrefix * netRate);
    return {
      amount,
      note: `Prompt caching nets write ($${model.cacheWrite}/1M) + read ($${model.cacheRead}/1M) at ${cacheWriteHitRatio} reads/write.`,
    };
  }

  const cacheRate = Math.max(0, 1 - model.cacheRead / model.input);
  const amount = Math.min(maxSavings, inputSpend * repeatedPrefix * cacheRate);
  return {
    amount,
    note: amount > 0 ? `Prompt caching uses $${model.cacheRead.toFixed(4).replace(/\.?0+$/, "")}/1M cache-read rate.` : null,
  };
}

function buildReason(params: {
  line: Workload;
  currentModel: Model;
  recommended: Model;
  retainedCurrent: boolean;
  isLegacyCurrent: boolean;
  currentCost: number;
  downgradedCost: number;
  cacheNote: string | null;
  batched: number;
  batchBlockedByGroq: boolean;
  routed: number;
  routingModel: Model | null;
  deepSeekWindow: DeepSeekWindow;
  hasEligibleCandidate: boolean;
}): string {
  const {
    line,
    currentModel,
    recommended,
    retainedCurrent,
    isLegacyCurrent,
    currentCost,
    downgradedCost,
    cacheNote,
    batched,
    batchBlockedByGroq,
    routed,
    routingModel,
    deepSeekWindow,
    hasEligibleCandidate,
  } = params;
  const parts: string[] = [];

  if (isLegacyCurrent) {
    parts.push(`Current model "${currentModel.id}" is a read-only legacy snapshot (never silently remapped).`);
  } else if (currentModel.status !== "production") {
    parts.push(`Current model "${currentModel.name}" is ${currentModel.status} and excluded from new recommendations.`);
  }

  if (!hasEligibleCandidate) {
    parts.push(`No eligible production model found within ${qualityLabel(line.quality)}; keeping current cost baseline.`);
  } else if (retainedCurrent) {
    parts.push(
      `Kept ${currentModel.name} (${currentModel.provider}, $${recommended.input.toFixed(2)}/$${recommended.output.toFixed(2)} per 1M) — already lowest-cost eligible option.`,
    );
  } else {
    const modelDiff = currentCost - downgradedCost;
    parts.push(
      `Lowest-cost production model within ${qualityLabel(line.quality)}: ${recommended.name} (${recommended.provider}, $${recommended.input.toFixed(2)}/$${recommended.output.toFixed(2)} per 1M), saving $${modelDiff.toFixed(2)}/mo vs ${currentModel.name}.`,
    );
  }

  if (recommended.pricingWindow === "deepseek-peak-offpeak") {
    if (deepSeekWindow === "blended") {
      parts.push(
        "DeepSeek Blended rate is an illustrative 24x7 uniform-traffic estimate (20.8% peak, excl. Chinese public holidays), not a guaranteed rate.",
      );
    } else if (deepSeekWindow === "off-peak") {
      parts.push("DeepSeek Off-peak rate shown (50% lower than Peak; excl. 01:00–04:00 & 06:00–10:00 UTC Mon–Fri).");
    } else {
      parts.push("DeepSeek Peak rate used as conservative default (01:00–04:00 & 06:00–10:00 UTC Mon–Fri, excl. Chinese public holidays).");
    }
  }

  if (cacheNote) parts.push(cacheNote);

  if (line.batchShare > 0) {
    if (batchBlockedByGroq) {
      parts.push("Groq Batch API (50%) cannot stack with prompt caching; credited the higher single modifier only.");
    } else if (recommended.batchDiscount === undefined || recommended.batchDiscount <= 0) {
      parts.push("Batch discount set to $0 (no confirmed per-model batch discount).");
    } else if (batched > 0) {
      parts.push(`Batch pricing applies ${Math.round(recommended.batchDiscount * 100)}% confirmed discount.`);
    }
  }

  if (line.quality === "frontier") {
    parts.push("Routing disabled to respect the 'Must stay frontier' requirement.");
  } else if (routed > 0 && routingModel) {
    parts.push(`Routing shifts ${Math.round(ROUTING_TRAFFIC_SHARE * 100)}% of traffic to ${routingModel.name} (Tier 3 production).`);
  } else {
    parts.push("No cheaper Tier 3 production routing model available.");
  }

  if (recommended.checked === "VERIFY") {
    parts.push("Pricing marked VERIFY; confirm current provider rates.");
  }
  parts.push(`Task (${line.task}) uses provisional tier placement — validate on your own eval set.`);
  return parts.join(" ");
}

export function calculateLine(
  line: Workload,
  catalogue: Model[] = models,
  options: CalculationOptions = {},
): LineResult {
  const asOfDate = options.asOfDate ?? todayUtcIso();
  const deepSeekWindow: DeepSeekWindow = options.deepSeekWindow ?? "peak";
  const rawCurrent = findModelById(line.modelId, catalogue);
  if (!rawCurrent) throw new Error(`Unknown model: ${line.modelId}`);

  const isLegacyCurrent = rawCurrent.legacy === true;
  const currentModel = resolveEffectiveModel(rawCurrent, asOfDate, deepSeekWindow);
  const current = baseCost(line, currentModel);

  const maxTier = allowedTier(line.quality);
  // Only production, recommendable, non-legacy models are eligible as recommendations.
  const eligible = catalogue
    .filter((m) => isModelRecommendable(m) && m.tier <= maxTier)
    .map((m) => resolveEffectiveModel(m, asOfDate, deepSeekWindow));
  const ranked = [...eligible].sort((a, b) => baseCost(line, a) - baseCost(line, b));
  const hasEligibleCandidate = ranked.length > 0;
  const bestCandidate = ranked[0];

  const currentIsEligible = isModelRecommendable(currentModel);
  const bestCandidateCost = bestCandidate ? baseCost(line, bestCandidate) : current;
  // Never switch to a more expensive candidate; if current is deprecated/restricted/preview/legacy
  // and an eligible production model is available, recommend the eligible production candidate
  // without artificially inflating cost above `current` when comparing cost.
  const retainedCurrent =
    !hasEligibleCandidate ||
    (currentIsEligible && (bestCandidate.id === currentModel.id || bestCandidateCost >= current));
  const recommended = retainedCurrent ? currentModel : bestCandidate;
  const downgraded = Math.min(current, baseCost(line, recommended));

  const batchShare = clampUnit(line.batchShare);
  const batchDiscount = clampUnit(recommended.batchDiscount ?? 0);
  const stackAllowed = recommended.batchStacksWithCache !== false;

  const cacheResult = computeCacheSavings(
    line,
    recommended,
    downgraded,
    options.cacheWriteHitRatio,
  );
  let cached = cacheResult.amount;
  let cacheNote = cacheResult.note;
  let batched = 0;
  let batchBlockedByGroq = false;

  if (!stackAllowed && cached > 0 && batchShare > 0 && batchDiscount > 0) {
    // Disallow stacking (e.g. Groq): evaluate each modifier independently and keep only the better one.
    const batchOnly = Math.min(downgraded, downgraded * batchShare * batchDiscount);
    batchBlockedByGroq = true;
    if (batchOnly >= cached) {
      cached = 0;
      batched = batchOnly;
      cacheNote = "Prompt caching skipped because Groq Batch API yields equal or higher savings (non-stackable).";
    } else {
      batched = 0;
    }
  } else {
    const afterCache = Math.max(0, downgraded - cached);
    batched = Math.min(afterCache, afterCache * batchShare * batchDiscount);
  }

  const afterBatch = Math.max(0, downgraded - cached - batched);

  // Respect "Must stay frontier" and only route to eligible Tier 3 production models.
  const routingModel =
    line.quality === "frontier"
      ? null
      : catalogue
          .filter((m) => isModelRecommendable(m) && m.tier === 3 && m.id !== recommended.id)
          .map((m) => resolveEffectiveModel(m, asOfDate, deepSeekWindow))
          .sort((a, b) => baseCost(line, a) - baseCost(line, b))[0] ?? null;

  const recommendedCost = baseCost(line, recommended);
  const smallCost = routingModel ? baseCost(line, routingModel) : recommendedCost;
  const routeRate =
    routingModel && recommendedCost > 0 && smallCost < recommendedCost
      ? 1 - smallCost / recommendedCost
      : 0;
  const routed =
    routeRate > 0 ? Math.min(afterBatch, afterBatch * ROUTING_TRAFFIC_SHARE * routeRate) : 0;
  const afterRouting = Math.max(0, afterBatch - routed);

  const committed = afterRouting * COMMITTED_DISCOUNT;
  const optimized = Math.max(0, afterRouting - committed);

  const reason = buildReason({
    line,
    currentModel,
    recommended,
    retainedCurrent,
    isLegacyCurrent,
    currentCost: current,
    downgradedCost: downgraded,
    cacheNote,
    batched,
    batchBlockedByGroq,
    routed,
    routingModel: routeRate > 0 ? routingModel : null,
    deepSeekWindow,
    hasEligibleCandidate,
  });

  return {
    line,
    current,
    downgraded,
    cached,
    batched,
    routed,
    committed,
    optimized,
    recommended,
    currentModel,
    topOptions: ranked.slice(0, 3),
    retainedCurrent,
    isLegacyCurrent,
    routingModel: routeRate > 0 ? routingModel : null,
    reason,
  };
}

export function calculatePortfolio(
  lines: Workload[],
  catalogue: Model[] = models,
  options: CalculationOptions = {},
): PortfolioResult {
  const asOfDate = options.asOfDate ?? todayUtcIso();
  const deepSeekWindow: DeepSeekWindow = options.deepSeekWindow ?? "peak";
  const results = lines.map((line) => calculateLine(line, catalogue, { ...options, asOfDate, deepSeekWindow }));
  const totalCurrent = results.reduce((sum, result) => sum + result.current, 0);
  const totalOptimized = results.reduce((sum, result) => sum + result.optimized, 0);
  const monthlySavings = nonNegative(totalCurrent - totalOptimized);
  const savingsPercent = totalCurrent > 0 ? (monthlySavings / totalCurrent) * 100 : 0;
  return {
    results,
    totalCurrent,
    totalOptimized,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    savingsPercent,
    catalogueVersion: CATALOGUE_VERSION,
    deepSeekWindow,
    asOfDate,
  };
}
