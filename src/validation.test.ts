import { describe, expect, it } from "vitest";
import {
  draftToWorkload,
  MAX_WORKLOADS,
  sanitizeNumber,
  sanitizeWorkloads,
  toExtractedDrafts,
  validateIntakeResponse,
  validateWorkload,
} from "./validation";
import { MAX_REQUESTS } from "./engine";
import {
  buildIntakePrompt,
  DEFAULT_INTAKE_MODEL,
  estimateIntakeBudgetUsd,
  INTAKE_MAX_DESCRIPTION_CHARS,
  INTAKE_MAX_OUTPUT_TOKENS,
  INTAKE_MODEL_PRICING,
  INTAKE_SAFETY_MULTIPLIER,
  isValidIntakeRow,
  RECOMMENDABLE_MODEL_IDS,
  resolveIntakeModel,
} from "../supabase/functions/_shared/catalogue";

const valid = {
  label: "Support",
  modelId: "claude-sonnet-5-6",
  requests: 100,
  inputTokens: 200,
  outputTokens: 50,
  task: "chat",
  quality: "good",
  repeatedPrefix: 0.2,
  batchShare: 0.1,
};

describe("manual workload schema validation", () => {
  it("accepts a valid production workload", () => {
    expect(validateWorkload(valid).modelId).toBe("claude-sonnet-5-6");
  });
  it("rejects invalid task types", () => {
    expect(() => validateWorkload({ ...valid, task: "guess" })).toThrow();
  });
  it("rejects out-of-range cache percentages", () => {
    expect(() => validateWorkload({ ...valid, repeatedPrefix: 2 })).toThrow();
  });
  it("rejects unknown, deprecated, restricted, preview, and legacy model IDs", () => {
    for (const badId of [
      "fake-llm",
      "gpt-4.1",
      "gemini-2.5-flash-lite",
      "qwen/qwen3.8-27b",
      "openai-gpt-4.1",
      "deepseek-chat",
    ]) {
      expect(() => validateWorkload({ ...valid, modelId: badId })).toThrow();
    }
  });
});

describe("LLM intake output validation", () => {
  it("accepts valid structured LLM response with inferredFields", () => {
    const parsed = validateIntakeResponse({
      workloads: [{ ...valid, inferredFields: ["inputTokens", "outputTokens"] }],
    });
    expect(parsed.workloads).toHaveLength(1);
    expect(parsed.workloads[0].inferredFields).toEqual(["inputTokens", "outputTokens"]);

    const drafts = toExtractedDrafts(parsed);
    expect(drafts[0].inferredFields).toEqual(["inputTokens", "outputTokens"]);

    // Accepted workload strips draft-only inferredFields cleanly.
    const accepted = draftToWorkload(drafts[0]);
    expect("inferredFields" in accepted).toBe(false);
    expect(accepted.modelId).toBe("claude-sonnet-5-6");
  });

  it("rejects empty, malformed, or >20-row LLM responses", () => {
    expect(() => validateIntakeResponse(null)).toThrow();
    expect(() => validateIntakeResponse({})).toThrow();
    expect(() => validateIntakeResponse({ workloads: [] })).toThrow();
    expect(() =>
      validateIntakeResponse({
        workloads: Array.from({ length: MAX_WORKLOADS + 1 }, () => valid),
      }),
    ).toThrow();
  });

  it("rejects LLM output with disallowed models, invalid enums, or out-of-bounds numbers", () => {
    expect(() =>
      validateIntakeResponse({ workloads: [{ ...valid, modelId: "gpt-4.1" }] }),
    ).toThrow();
    expect(() =>
      validateIntakeResponse({ workloads: [{ ...valid, modelId: "gemini-2.5-flash-lite" }] }),
    ).toThrow();
    expect(() =>
      validateIntakeResponse({ workloads: [{ ...valid, task: "invented" }] }),
    ).toThrow();
    expect(() =>
      validateIntakeResponse({ workloads: [{ ...valid, quality: "ultra" }] }),
    ).toThrow();
    expect(() =>
      validateIntakeResponse({ workloads: [{ ...valid, requests: -5 }] }),
    ).toThrow();
    expect(() =>
      validateIntakeResponse({ workloads: [{ ...valid, batchShare: 1.5 }] }),
    ).toThrow();
  });

  it("rejects oversized or invalid inferredFields arrays", () => {
    expect(() =>
      validateIntakeResponse({
        workloads: [{ ...valid, inferredFields: Array.from({ length: 13 }, (_, i) => `f${i}`) }],
      }),
    ).toThrow();
    expect(() =>
      validateIntakeResponse({ workloads: [{ ...valid, inferredFields: [""] }] }),
    ).toThrow();
  });

  it("matches server-side isValidIntakeRow validation rules", () => {
    expect(isValidIntakeRow({ ...valid, inferredFields: ["requests"] })).toBe(true);
    expect(isValidIntakeRow({ ...valid, modelId: "gpt-4.1" })).toBe(false);
    expect(isValidIntakeRow({ ...valid, modelId: "qwen/qwen3.8-27b" })).toBe(false);
    expect(isValidIntakeRow({ ...valid, inferredFields: ["a".repeat(41)] })).toBe(false);
  });
});

describe("input sanitization & historical report compatibility", () => {
  it("clamps numbers to safe bounds", () => {
    expect(sanitizeNumber("-5", MAX_REQUESTS, true)).toBe(0);
    expect(sanitizeNumber("not-a-number", MAX_REQUESTS, true)).toBe(0);
    expect(sanitizeNumber(1e15, MAX_REQUESTS, true)).toBe(MAX_REQUESTS);
    expect(sanitizeNumber(42.7, MAX_REQUESTS, true)).toBe(43);
  });

  it("preserves legacy saved report model IDs without silent remapping", () => {
    const cleaned = sanitizeWorkloads([
      {
        modelId: "openai-gpt-4.1",
        requests: 100,
        inputTokens: 200,
        outputTokens: 50,
        task: "chat",
        quality: "frontier",
        repeatedPrefix: 0.1,
        batchShare: 0,
      },
      { modelId: "unknown-model", requests: 100 },
    ]);
    expect(cleaned).not.toBeNull();
    expect(cleaned).toHaveLength(1);
    expect(cleaned![0].modelId).toBe("openai-gpt-4.1");
  });

  it("clamps corrupted numeric/enum fields safely", () => {
    const cleaned = sanitizeWorkloads([
      null,
      {
        modelId: "claude-sonnet-5-6",
        requests: -50,
        inputTokens: 1000,
        outputTokens: 200,
        task: "bad-task",
        quality: "bad-q",
        repeatedPrefix: 9,
        batchShare: -1,
      },
    ]);
    expect(cleaned).not.toBeNull();
    expect(cleaned).toHaveLength(1);
    expect(cleaned![0].requests).toBe(0);
    expect(cleaned![0].task).toBe("chat");
    expect(cleaned![0].quality).toBe("good");
    expect(cleaned![0].repeatedPrefix).toBe(1);
    expect(cleaned![0].batchShare).toBe(0);
  });

  it("returns null when no valid workload rows remain", () => {
    expect(sanitizeWorkloads([{ modelId: "nonexistent" }])).toBeNull();
    expect(sanitizeWorkloads("invalid")).toBeNull();
  });
});

describe("AI intake budget estimator & model allowlist", () => {
  it("estimates input tokens from the actual fully assembled prompt string", () => {
    const model = resolveIntakeModel()!;
    const shortPrompt = buildIntakePrompt("hi");
    const longerPrompt = buildIntakePrompt("Summarize 50,000 support tickets per month with Claude Sonnet.");

    expect(shortPrompt).toContain("Schema:");
    for (const modelId of RECOMMENDABLE_MODEL_IDS) {
      expect(shortPrompt).toContain(modelId);
    }
    expect(shortPrompt.length - "hi".length).toBeGreaterThan(950);

    const shortEst = estimateIntakeBudgetUsd(shortPrompt, model);
    const longerEst = estimateIntakeBudgetUsd(longerPrompt, model);
    expect(shortEst.promptChars).toBe(shortPrompt.length);
    expect(shortEst.estimatedInputTokens).toBe(Math.ceil(shortEst.promptBytes / 3));
    expect(shortEst.estimatedOutputTokens).toBe(INTAKE_MAX_OUTPUT_TOKENS);
    expect(longerEst.estimatedInputTokens).toBeGreaterThan(shortEst.estimatedInputTokens);
    expect(longerEst.estimatedUsd).toBeGreaterThan(shortEst.estimatedUsd);
  });

  it("computes conservative budget reservation for maximum-length 5,000-char input", () => {
    const model = resolveIntakeModel(DEFAULT_INTAKE_MODEL)!;
    const maxDescription = "a".repeat(INTAKE_MAX_DESCRIPTION_CHARS);
    const fullPrompt = buildIntakePrompt(maxDescription);
    const est = estimateIntakeBudgetUsd(fullPrompt, model);

    const expectedInputTokens = Math.ceil(fullPrompt.length / 3);
    const unmultipliedUsd =
      ((expectedInputTokens * model.inputUsdPerM) + (768 * model.outputUsdPerM)) / 1_000_000;
    const oldHardcodedEstimateUsd =
      (((Math.ceil((950 + INTAKE_MAX_DESCRIPTION_CHARS) / 3) * model.inputUsdPerM) +
        (768 * model.outputUsdPerM)) /
        1_000_000) *
      1.25;

    expect(INTAKE_MAX_DESCRIPTION_CHARS).toBe(5_000);
    expect(INTAKE_MAX_OUTPUT_TOKENS).toBe(768);
    expect(INTAKE_SAFETY_MULTIPLIER).toBe(1.25);
    expect(est.estimatedInputTokens).toBe(expectedInputTokens);
    expect(est.estimatedUsd).toBeCloseTo(unmultipliedUsd * 1.25, 10);
    expect(est.estimatedUsd).toBeGreaterThan(unmultipliedUsd);
    expect(est.estimatedUsd).toBeGreaterThan(oldHardcodedEstimateUsd);
  });

  it("uses UTF-8 byte length when multi-byte characters exceed UTF-16 code units", () => {
    const model = resolveIntakeModel()!;
    const unicodePrompt = buildIntakePrompt("日本語テスト".repeat(50));
    const est = estimateIntakeBudgetUsd(unicodePrompt, model);

    expect(est.promptBytes).toBeGreaterThan(est.promptChars);
    expect(est.estimatedInputTokens).toBe(Math.ceil(est.promptBytes / 3));
  });

  it("pairs permitted intake models with verified pricing and rejects unlisted overrides", () => {
    expect(Object.keys(INTAKE_MODEL_PRICING)).toEqual(["gemini-3.5-flash-lite"]);

    const defaultCfg = resolveIntakeModel(undefined);
    expect(defaultCfg).toEqual({
      modelId: "gemini-3.5-flash-lite",
      inputUsdPerM: 0.30,
      outputUsdPerM: 2.50,
    });
    expect(resolveIntakeModel("")).toEqual(defaultCfg);
    expect(resolveIntakeModel("   ")).toEqual(defaultCfg);
    expect(resolveIntakeModel(" gemini-3.5-flash-lite ")).toEqual(defaultCfg);

    for (const badModel of [
      "gemini-2.5-flash-lite",
      "gemini-2.5-pro",
      "gpt-4.1",
      "unverified-model",
      "toString",
      "__proto__",
    ]) {
      expect(resolveIntakeModel(badModel)).toBeNull();
    }
  });
});
