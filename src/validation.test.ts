import { describe, expect, it } from "vitest";
import { sanitizeNumber, sanitizeWorkloads, validateWorkload } from "./validation";
import { MAX_REQUESTS } from "./engine";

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
