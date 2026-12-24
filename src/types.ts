export type TaskType = "chat" | "classification" | "summarisation" | "code" | "rag" | "agentic";
export type Quality = "frontier" | "good" | "cheapest";
export type ModelStatus = "production" | "preview" | "restricted" | "deprecated";
export type DeepSeekWindow = "peak" | "off-peak" | "blended";

export interface ScheduledPriceChange {
  effectiveDate: string; // ISO YYYY-MM-DD (UTC)
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
  cacheWriteRequired?: boolean;
  note: string;
}

export interface Model {
  id: string;
  provider: string;
  name: string;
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
  billingNote?: string;
  scheduledChanges?: ScheduledPriceChange[];
  source: string;
  checked: string;
}

export interface CalculationOptions {
  asOfDate?: string; // ISO YYYY-MM-DD (UTC)
  deepSeekWindow?: DeepSeekWindow;
  cacheWriteHitRatio?: number; // read hits per 1 cache write; if omitted, models requiring write cost credit $0 caching
}

export interface Workload {
  id: string;
  label: string;
  modelId: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  task: TaskType;
  quality: Quality;
  repeatedPrefix: number;
  batchShare: number;
}

export interface ExtractedWorkloadDraft extends Workload {
  inferredFields: string[];
}

export interface LineResult {
  line: Workload;
  current: number;
  downgraded: number;
  cached: number;
  batched: number;
  routed: number;
  committed: number;
  optimized: number;
  recommended: Model;
  currentModel: Model;
  topOptions: Model[];
  retainedCurrent: boolean;
  isLegacyCurrent: boolean;
  routingModel: Model | null;
  reason: string;
}

export interface PortfolioResult {
  results: LineResult[];
  totalCurrent: number;
  totalOptimized: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  catalogueVersion: string;
  deepSeekWindow: DeepSeekWindow;
  asOfDate: string;
}
