import { Trash2 } from "lucide-react";
import { findModelById, legacyModels, models, providers } from "../models";
import { MAX_REQUESTS, MAX_TOKENS } from "../engine";
import { sanitizeNumber } from "../validation";
import type { Quality, TaskType, Workload } from "../types";

interface WorkloadCardProps {
  line: Workload;
  index: number;
  currentCost: number;
  optimizedCost: number;
  tasks: { value: TaskType; label: string }[];
  money: (n: number) => string;
  onUpdate: (id: string, patch: Partial<Workload>) => void;
  onRemove: (id: string) => void;
}

export function WorkloadCard({
  line,
  index,
  currentCost,
  optimizedCost,
  tasks,
  money,
  onUpdate,
  onRemove,
}: WorkloadCardProps) {
  const prefixPct = Math.round(line.repeatedPrefix * 100);
  const batchPct = Math.round(line.batchShare * 100);
  const selectedModel = findModelById(line.modelId);
  const statusTag = (status: string) =>
    status === "production" ? "" : ` [${status}]`;

  return (
    <article className="line-card">
      <div className="line-title">
        <span className="line-index">{String(index + 1).padStart(2, "0")}</span>
        <input
          className="line-name"
          aria-label={`Workload ${index + 1} name`}
          maxLength={100}
          value={line.label}
          onChange={(e) => onUpdate(line.id, { label: e.target.value })}
        />
        <span className="line-cost-chip tabular" title="Current monthly cost → Estimated optimized cost">
          {money(currentCost)} → <strong>{money(optimizedCost)}</strong>
        </span>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Remove ${line.label || `workload ${index + 1}`}`}
          onClick={() => onRemove(line.id)}
        >
          <Trash2 size={16} />
        </button>
      </div>

      <div className="fields">
        <div className="field wide">
          <label htmlFor={`model-${line.id}`}>Current model</label>
          <select
            id={`model-${line.id}`}
            value={line.modelId}
            onChange={(e) => onUpdate(line.id, { modelId: e.target.value })}
          >
            {providers.map((p) => (
              <optgroup label={p} key={p}>
                {models
                  .filter((m) => m.provider === p)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (${m.input}/${m.output} per 1M){statusTag(m.status)}
                    </option>
                  ))}
              </optgroup>
            ))}
            {selectedModel?.legacy ? (
              <optgroup label="Legacy snapshot (read-only)">
                {legacyModels
                  .filter((m) => m.id === selectedModel.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (${m.input}/${m.output} per 1M)
                    </option>
                  ))}
              </optgroup>
            ) : null}
          </select>
          {selectedModel?.billingNote ? (
            <small
              style={{
                display: "block",
                marginTop: 5,
                fontSize: 11,
                color: selectedModel.status === "production" ? "var(--text-muted)" : "var(--amber)",
                lineHeight: 1.4,
              }}
            >
              {selectedModel.billingNote}
            </small>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor={`req-${line.id}`}>Requests / mo</label>
          <input
            id={`req-${line.id}`}
            type="number"
            min={0}
            max={MAX_REQUESTS}
            step={1}
            className="tabular"
            value={line.requests}
            onChange={(e) =>
              onUpdate(line.id, {
                requests: sanitizeNumber(e.target.value, MAX_REQUESTS, true),
              })
            }
          />
        </div>

        <div className="field">
          <label htmlFor={`in-${line.id}`}>Input tokens / req</label>
          <input
            id={`in-${line.id}`}
            type="number"
            min={0}
            max={MAX_TOKENS}
            step={1}
            className="tabular"
            value={line.inputTokens}
            onChange={(e) =>
              onUpdate(line.id, {
                inputTokens: sanitizeNumber(e.target.value, MAX_TOKENS, true),
              })
            }
          />
        </div>

        <div className="field">
          <label htmlFor={`out-${line.id}`}>Output tokens / req</label>
          <input
            id={`out-${line.id}`}
            type="number"
            min={0}
            max={MAX_TOKENS}
            step={1}
            className="tabular"
            value={line.outputTokens}
            onChange={(e) =>
              onUpdate(line.id, {
                outputTokens: sanitizeNumber(e.target.value, MAX_TOKENS, true),
              })
            }
          />
        </div>

        <div className="field span-2">
          <label htmlFor={`task-${line.id}`}>Task category</label>
          <select
            id={`task-${line.id}`}
            value={line.task}
            onChange={(e) =>
              onUpdate(line.id, { task: e.target.value as TaskType })
            }
          >
            {tasks.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor={`qual-${line.id}`}>Quality bar</label>
          <select
            id={`qual-${line.id}`}
            value={line.quality}
            onChange={(e) =>
              onUpdate(line.id, { quality: e.target.value as Quality })
            }
          >
            <option value="frontier">Must stay frontier</option>
            <option value="good">Good enough is fine</option>
            <option value="cheapest">Cheapest that works</option>
          </select>
        </div>

        <div className="slider-wrap">
          <div className="field">
            <label htmlFor={`cache-${line.id}`}>
              <span>Repeated prefix</span>
              <span className="slider-pill tabular">{prefixPct}%</span>
            </label>
            <input
              id={`cache-${line.id}`}
              type="range"
              min={0}
              max={100}
              className="range-input"
              style={{
                background: `linear-gradient(to right, #52e5b8 ${prefixPct}%, rgba(148,179,214,0.18) ${prefixPct}%)`,
              }}
              value={prefixPct}
              onChange={(e) =>
                onUpdate(line.id, {
                  repeatedPrefix: sanitizeNumber(e.target.value, 100) / 100,
                })
              }
            />
          </div>

          <div className="field">
            <label htmlFor={`batch-${line.id}`}>
              <span>Can wait 24h (batch)</span>
              <span className="slider-pill tabular">{batchPct}%</span>
            </label>
            <input
              id={`batch-${line.id}`}
              type="range"
              min={0}
              max={100}
              className="range-input"
              style={{
                background: `linear-gradient(to right, #60a5fa ${batchPct}%, rgba(148,179,214,0.18) ${batchPct}%)`,
              }}
              value={batchPct}
              onChange={(e) =>
                onUpdate(line.id, {
                  batchShare: sanitizeNumber(e.target.value, 100) / 100,
                })
              }
            />
          </div>
        </div>
      </div>
    </article>
  );
}
