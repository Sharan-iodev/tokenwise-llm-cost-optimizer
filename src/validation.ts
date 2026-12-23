import { z } from "zod";
import type { TaskType, Quality, Workload } from "./types";
import { allKnownModels, recommendableModels } from "./models";
import { MAX_REQUESTS, MAX_TOKENS } from "./engine";

export const VALID_TASKS: TaskType[] = ["chat", "classification", "summarisation", "code", "rag", "agentic"];
export const VALID_QUALITIES: Quality[] = ["frontier", "good", "cheapest"];
export const SPEND_BANDS = ["$0–$100", "$100–$1,000", "$1,000–$10,000", "$10,000–$50,000", "$50,000+"] as const;

const recommendableIdSet = new Set(recommendableModels.map((m) => m.id));
const knownModelIdSet = new Set(allKnownModels.map((m) => m.id));

export const workloadSchema = z.object({
  label: z.string().min(1).max(100),
  modelId: z.string(),
  requests: z.number().int().nonnegative().max(MAX_REQUESTS),
  inputTokens: z.number().int().nonnegative().max(MAX_TOKENS),
  outputTokens: z.number().int().nonnegative().max(MAX_TOKENS),
  task: z.enum(["chat", "classification", "summarisation", "code", "rag", "agentic"]),
  quality: z.enum(["frontier", "good", "cheapest"]),
  repeatedPrefix: z.number().min(0).max(1),
  batchShare: z.number().min(0).max(1),
}).refine((w) => recommendableIdSet.has(w.modelId), {
  message: "Unknown or non-production model ID",
  path: ["modelId"],
});

export function validateWorkload(data: unknown) {
  return workloadSchema.parse(data);
}

export function sanitizeNumber(value: unknown, max: number, integer = false): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return 0;
  const clamped = Math.min(max, Math.max(0, num));
  return integer ? Math.round(clamped) : clamped;
}

export function sanitizeWorkloads(raw: unknown, idPrefix = "w"): Workload[] | null {
  if (!Array.isArray(raw)) return null;
  const sanitized: Workload[] = [];
  for (let i = 0; i < Math.min(raw.length, 20); i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const w = item as Record<string, unknown>;
    const modelId = typeof w.modelId === "string" && knownModelIdSet.has(w.modelId) ? w.modelId : null;
    if (!modelId) continue;
    const task = typeof w.task === "string" && (VALID_TASKS as string[]).includes(w.task) ? (w.task as TaskType) : "chat";
    const quality = typeof w.quality === "string" && (VALID_QUALITIES as string[]).includes(w.quality) ? (w.quality as Quality) : "good";
    const label = typeof w.label === "string" && w.label.trim() ? w.label.trim().slice(0, 100) : `Workload ${i + 1}`;
    const id = typeof w.id === "string" && w.id.trim() ? w.id.trim().slice(0, 80) : `${idPrefix}-${i + 1}`;
    sanitized.push({
      id,
      label,
      modelId,
      requests: sanitizeNumber(w.requests, MAX_REQUESTS, true),
      inputTokens: sanitizeNumber(w.inputTokens, MAX_TOKENS, true),
      outputTokens: sanitizeNumber(w.outputTokens, MAX_TOKENS, true),
      task,
      quality,
      repeatedPrefix: sanitizeNumber(w.repeatedPrefix, 1, false),
      batchShare: sanitizeNumber(w.batchShare, 1, false),
    });
  }
  return sanitized.length > 0 ? sanitized : null;
}
