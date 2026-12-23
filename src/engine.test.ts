import { describe, expect, it } from "vitest";
import {
  baseCost,
  calculateLine,
  calculatePortfolio,
  DEEPSEEK_OFF_PEAK_SHARE,
  DEEPSEEK_PEAK_SHARE,
  MAX_REQUESTS,
  MAX_TOKENS,
  resolveEffectiveModel,
} from "./engine";
import { CATALOGUE_VERSION, legacyModels, models } from "./models";
import type { Workload } from "./types";
import {
  calculatePortfolioServer,
  CATALOGUE_VERSION as SERVER_VERSION,
  LEGACY_MODELS as SERVER_LEGACY,
  MODELS as SERVER_MODELS,
} from "../supabase/functions/_shared/catalogue";

const sample: Workload = {
  id: "t",
  label: "test",
  modelId: "claude-sonnet-5-6",
  requests: 1000,
  inputTokens: 1000,
  outputTokens: 500,
  task: "chat",
  quality: "good",
  repeatedPrefix: 0.5,
  batchShare: 0.5,
};

describe("cost engine core math", () => {
  it("calculates token cost per million", () => {
    const sonnet = models.find((m) => m.id === "claude-sonnet-5-6")!;
    // 1M input @ $2.00 + 0.5M output @ $10.00 = $7.00
    expect(baseCost(sample, sonnet)).toBeCloseTo(7);
  });
  it("returns a cheaper production recommendation within selected quality ceiling", () => {
    const r = calculateLine(sample);
    expect(r.recommended.tier).toBeLessThanOrEqual(2);
    expect(r.recommended.status).toBe("production");
    expect(r.recommended.recommendable).toBe(true);
  });
  it("never produces negative costs", () => {
    expect(calculateLine({ ...sample, requests: 0 }).optimized).toBeGreaterThanOrEqual(0);
  });
  it("zero workload costs zero and savingsPercent is zero (not NaN)", () => {
    const p = calculatePortfolio([{ ...sample, requests: 0 }]);
    expect(p.totalCurrent).toBe(0);
    expect(p.totalOptimized).toBe(0);
    expect(p.savingsPercent).toBe(0);
  });
  it("empty portfolio returns zeros cleanly and records catalogue version", () => {
    const p = calculatePortfolio([]);
    expect(p.totalCurrent).toBe(0);
    expect(p.monthlySavings).toBe(0);
    expect(p.annualSavings).toBe(0);
    expect(p.savingsPercent).toBe(0);
    expect(p.catalogueVersion).toBe(CATALOGUE_VERSION);
  });
  it("higher volume scales linearly", () => {
    const m = models.find((x) => x.id === "claude-sonnet-5-6")!;
    expect(baseCost({ ...sample, requests: 2000 }, m)).toBeCloseTo(baseCost(sample, m) * 2);
  });
  it("does not double count levers: optimized equals sequential remainder", () => {
    const r = calculateLine(sample);
    expect(r.optimized).toBeCloseTo((r.downgraded - r.cached - r.batched - r.routed) * 0.8);
  });
  it("portfolio totals equal line sums and include annual savings & percentage", () => {
    const p = calculatePortfolio([sample, sample]);
    const single = calculateLine(sample);
    expect(p.totalCurrent).toBeCloseTo(2 * single.current);
    expect(p.totalOptimized).toBeCloseTo(2 * single.optimized);
    expect(p.monthlySavings).toBeCloseTo(p.totalCurrent - p.totalOptimized);
    expect(p.annualSavings).toBeCloseTo(p.monthlySavings * 12);
    expect(p.savingsPercent).toBeCloseTo((p.monthlySavings / p.totalCurrent) * 100);
  });
  it("retains cheaper eligible current model when quality ceiling is higher", () => {
    const cheapOnFrontier = { ...sample, modelId: "ministral-3b-2512", quality: "frontier" as const };
    const r = calculateLine(cheapOnFrontier);
    expect(r.retainedCurrent).toBe(true);
    expect(r.recommended.id).toBe("ministral-3b-2512");
    expect(r.downgraded).toBeCloseTo(r.current);
  });
  it("disables Tier 3 routing when quality is frontier", () => {
    const r = calculateLine({ ...sample, quality: "frontier" });
    expect(r.routed).toBe(0);
    expect(r.routingModel).toBeNull();
    expect(r.reason).toContain("Must stay frontier");
  });
  it("clamps negative, NaN, and extremely large inputs safely", () => {
    const neg = calculateLine({ ...sample, requests: -500, inputTokens: -10, outputTokens: -20, repeatedPrefix: -1, batchShare: -1 });
    expect(neg.current).toBe(0);
    expect(neg.optimized).toBe(0);

    const nan = calculateLine({ ...sample, requests: Number.NaN, inputTokens: Number.NaN, outputTokens: Number.POSITIVE_INFINITY });
    expect(nan.current).toBe(0);
    expect(Number.isFinite(nan.optimized)).toBe(true);

    const m = models.find((x) => x.id === "claude-sonnet-5-6")!;
    const huge = baseCost({ ...sample, requests: MAX_REQUESTS * 10, inputTokens: MAX_TOKENS * 10, outputTokens: MAX_TOKENS * 10 }, m);
    const capped = baseCost({ ...sample, requests: MAX_REQUESTS, inputTokens: MAX_TOKENS, outputTokens: MAX_TOKENS }, m);
    expect(huge).toBeCloseTo(capped);
  });
  it("rejects unknown model ids", () => {
    expect(() => calculateLine({ ...sample, modelId: "missing" })).toThrow();
  });
});

describe("conservative catalogue governance rules", () => {
  it("never recommends deprecated, restricted, preview, or legacy models", () => {
    const testCases: Workload[] = [
      { ...sample, modelId: "gpt-4.1", quality: "frontier" },
      { ...sample, modelId: "gpt-4.1-mini", quality: "good" },
      { ...sample, modelId: "gpt-4.1-nano", quality: "cheapest" },
      { ...sample, modelId: "gemini-2.5-flash-lite", quality: "cheapest" },
      { ...sample, modelId: "qwen/qwen3.8-27b", quality: "good" },
    ];
    for (const wl of testCases) {
      const r = calculateLine(wl);
      expect(r.recommended.status).toBe("production");
      expect(r.recommended.recommendable).toBe(true);
      expect(r.routingModel?.status ?? "production").toBe("production");
      for (const opt of r.topOptions) {
        expect(opt.status).toBe("production");
        expect(opt.recommendable).toBe(true);
      }
    }
  });

  it("never stacks Groq batch savings and prompt-cache savings", () => {
    const groqOnly = [models.find((m) => m.id === "openai/gpt-oss-120b")!];
    const r = calculateLine(
      { ...sample, modelId: "openai/gpt-oss-120b", quality: "frontier", repeatedPrefix: 0.9, batchShare: 1.0 },
      groqOnly,
    );
    // Exactly one of cached or batched must be zero (non-stacking).
    expect(r.cached === 0 || r.batched === 0).toBe(true);
    expect(r.batched).toBeGreaterThan(0);
    expect(r.reason).toContain("cannot stack");
  });

  it("credits $0 for unconfirmed Mistral batch and cache modifiers", () => {
    const smallOnly = [models.find((m) => m.id === "mistral-small-2603")!];
    const rSmall = calculateLine({ ...sample, modelId: "mistral-small-2603", quality: "good", repeatedPrefix: 1, batchShare: 1 }, smallOnly);
    expect(rSmall.cached).toBe(0);
    expect(rSmall.batched).toBe(0);

    const largeOnly = [models.find((m) => m.id === "mistral-large-4")!];
    const rLarge = calculateLine({ ...sample, modelId: "mistral-large-4", inputTokens: 2000, quality: "frontier", repeatedPrefix: 1, batchShare: 1 }, largeOnly);
    expect(rLarge.batched).toBe(0);
    expect(rLarge.cached).toBeGreaterThan(0);
  });

  it("enforces cache minimum token threshold (e.g. 4096 on Gemini)", () => {
    const carbonOnly = [models.find((m) => m.id === "gemini-4-carbon")!];
    const below = calculateLine({ ...sample, modelId: "gemini-4-carbon", inputTokens: 1000, quality: "frontier", repeatedPrefix: 0.8, batchShare: 0 }, carbonOnly, { asOfDate: "2026-12-23" });
    expect(below.cached).toBe(0);
    expect(below.reason).toContain("4096");

    const above = calculateLine({ ...sample, modelId: "gemini-4-carbon", inputTokens: 5000, quality: "frontier", repeatedPrefix: 0.8, batchShare: 0 }, carbonOnly, { asOfDate: "2026-12-23" });
    expect(above.cached).toBeGreaterThan(0);
  });

  it("models cache-write fees separately and never assumes caching is automatically profitable", () => {
    const opusOnly = [models.find((m) => m.id === "claude-opus-5-6")!];
    const noRatio = calculateLine({ ...sample, modelId: "claude-opus-5-6", quality: "frontier", repeatedPrefix: 0.8, batchShare: 0 }, opusOnly);
    expect(noRatio.cached).toBe(0);
    expect(noRatio.reason).toContain("cache-write fee");

    // Low reuse (0.1 reads/write): effective rate exceeds base input ($4.00) -> $0 savings!
    const lowReuse = calculateLine({ ...sample, modelId: "claude-opus-5-6", quality: "frontier", repeatedPrefix: 0.8, batchShare: 0 }, opusOnly, { cacheWriteHitRatio: 0.1 });
    expect(lowReuse.cached).toBe(0);

    // High reuse (10 reads/write): (5 + 10*0.2) / 11 = $0.636/1M << $4.00/1M -> positive net savings!
    const highReuse = calculateLine({ ...sample, modelId: "claude-opus-5-6", quality: "frontier", repeatedPrefix: 0.8, batchShare: 0 }, opusOnly, { cacheWriteHitRatio: 10 });
    expect(highReuse.cached).toBeGreaterThan(0);
  });

  it("applies scheduled price changes by effective date", () => {
    const flash = models.find((m) => m.id === "gemini-3.8-flash")!;
    const intro = resolveEffectiveModel(flash, "2026-12-23");
    expect(intro.input).toBe(0.75);
    expect(intro.output).toBe(3.75);
    const std2027 = resolveEffectiveModel(flash, "2027-01-01");
    expect(std2027.input).toBe(1.5);
    expect(std2027.output).toBe(7.5);
    expect(std2027.cacheRead).toBe(0.15);

    const carbon = models.find((m) => m.id === "gemini-4-carbon")!;
    expect(resolveEffectiveModel(carbon, "2026-12-23").cacheWriteRequired).toBeUndefined();
    const carbonAfter = resolveEffectiveModel(carbon, "2027-01-12");
    expect(carbonAfter.cacheWrite).toBe(5);
    expect(carbonAfter.cacheWriteRequired).toBe(true);
  });

  it("handles DeepSeek Peak (default), Off-peak, and Blended windows transparently", () => {
    const proOnly = [models.find((m) => m.id === "deepseek-v4-pro")!];
    const wl: Workload = { ...sample, modelId: "deepseek-v4-pro", quality: "frontier", repeatedPrefix: 0, batchShare: 0 };

    const peak = calculateLine(wl, proOnly); // default Peak
    const offPeak = calculateLine(wl, proOnly, { deepSeekWindow: "off-peak" });
    const blended = calculateLine(wl, proOnly, { deepSeekWindow: "blended" });

    expect(offPeak.current).toBeCloseTo(peak.current * 0.5);
    const expectedBlendFactor = DEEPSEEK_OFF_PEAK_SHARE * 0.5 + DEEPSEEK_PEAK_SHARE * 1.0;
    expect(blended.current).toBeCloseTo(peak.current * expectedBlendFactor);
    expect(peak.reason).toContain("Peak rate");
    expect(blended.reason).toContain("illustrative 24x7 uniform-traffic");
  });

  it("preserves legacy historical model IDs read-only without silent remapping", () => {
    const r = calculateLine({ ...sample, modelId: "deepseek-chat", quality: "good" });
    expect(r.isLegacyCurrent).toBe(true);
    expect(r.currentModel.id).toBe("deepseek-chat");
    expect(r.currentModel.legacy).toBe(true);
    expect(r.recommended.legacy).toBeFalsy();
    expect(r.recommended.status).toBe("production");
    expect(r.reason).toContain("never silently remapped");
  });

  it("keeps frontend and backend catalogues, legacy archive, and engine math in exact sync", () => {
    expect(SERVER_VERSION).toBe(CATALOGUE_VERSION);
    expect(SERVER_MODELS.length).toBe(models.length);
    expect(SERVER_LEGACY.length).toBe(legacyModels.length);

    for (const m of models) {
      const sm = SERVER_MODELS.find((x) => x.id === m.id);
      expect(sm).toBeDefined();
      expect(sm?.tier).toBe(m.tier);
      expect(sm?.status).toBe(m.status);
      expect(sm?.recommendable).toBe(m.recommendable);
      expect(sm?.input).toBe(m.input);
      expect(sm?.output).toBe(m.output);
      expect(sm?.cacheRead).toBe(m.cacheRead);
      expect(sm?.cacheWrite).toBe(m.cacheWrite);
      expect(sm?.cacheWriteRequired).toBe(m.cacheWriteRequired);
      expect(sm?.cacheMinTokens).toBe(m.cacheMinTokens);
      expect(sm?.batchDiscount).toBe(m.batchDiscount);
      expect(sm?.batchStacksWithCache).toBe(m.batchStacksWithCache);
    }

    const portfolio: Workload[] = [
      sample,
      { ...sample, id: "t2", modelId: "openai/gpt-oss-120b", quality: "frontier", repeatedPrefix: 0.9, batchShare: 0.9 },
      { ...sample, id: "t3", modelId: "deepseek-flash", quality: "good", repeatedPrefix: 0.4, batchShare: 0.2 },
      { ...sample, id: "t4", modelId: "gemini-3.8-flash", inputTokens: 5000, quality: "good", repeatedPrefix: 0.5, batchShare: 0.3 },
      { ...sample, id: "t5", modelId: "together-llama", quality: "frontier" },
    ];

    for (const opts of [
      { asOfDate: "2026-12-23", deepSeekWindow: "peak" as const },
      { asOfDate: "2027-01-15", deepSeekWindow: "blended" as const, cacheWriteHitRatio: 8 },
    ]) {
      const client = calculatePortfolio(portfolio, models, opts);
      const server = calculatePortfolioServer(portfolio, opts);
      expect(server.totalCurrent).toBeCloseTo(client.totalCurrent, 6);
      expect(server.totalOptimized).toBeCloseTo(client.totalOptimized, 6);
      expect(server.monthlySavings).toBeCloseTo(client.monthlySavings, 6);
    }
  });
});
