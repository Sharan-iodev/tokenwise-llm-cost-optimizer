import { useState } from "react";
import { AlertTriangle, Check, Loader2, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { findModelById, recommendableModels } from "../models";
import { MAX_REQUESTS, MAX_TOKENS } from "../engine";
import { functionHeaders, getSupabaseConfig } from "../lib/api";
import {
  MAX_INTAKE_DESCRIPTION_CHARS,
  MAX_WORKLOADS,
  sanitizeNumber,
  toExtractedDrafts,
  validateIntakeResponse,
} from "../validation";
import type { ExtractedWorkloadDraft, Quality, TaskType, Workload } from "../types";
import { draftToWorkload } from "../validation";

interface IntakePanelProps {
  existingCount: number;
  tasks: { value: TaskType; label: string }[];
  onReplace: (workloads: Workload[]) => void;
  onAppend: (workloads: Workload[]) => void;
}

export function IntakePanel({
  existingCount,
  tasks,
  onReplace,
  onAppend,
}: IntakePanelProps) {
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "error" | "warn" | "info"; text: string } | null>(null);
  const [pending, setPending] = useState<ExtractedWorkloadDraft[]>([]);

  async function extractDrafts() {
    const trimmed = description.trim();
    if (!trimmed) return;
    if (trimmed.length > MAX_INTAKE_DESCRIPTION_CHARS) {
      setStatus({
        kind: "error",
        text: `Keep the description under ${MAX_INTAKE_DESCRIPTION_CHARS.toLocaleString()} characters.`,
      });
      return;
    }

    const config = getSupabaseConfig();
    if (!config) {
      setStatus({
        kind: "warn",
        text: "Supabase is not configured in this environment. Use the manual workload form below.",
      });
      return;
    }

    setBusy(true);
    setStatus({
      kind: "info",
      text: "Extracting structured draft… Costs will not be calculated until you review and accept.",
    });
    try {
      const res = await fetch(`${config.url}/functions/v1/intake`, {
        method: "POST",
        headers: functionHeaders(config.anonKey, true),
        body: JSON.stringify({ description: trimmed }),
      });
      const raw = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          typeof raw?.error === "string"
            ? raw.error
            : `AI intake unavailable (HTTP ${res.status}).`,
        );
      }
      const validated = validateIntakeResponse(raw);
      const drafts = toExtractedDrafts(validated);
      setPending(drafts);
      setStatus({
        kind: "warn",
        text: `Extracted ${drafts.length} draft workload${drafts.length === 1 ? "" : "s"}. Review inferred fields below, then choose Replace or Add. Costs have not been calculated yet.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "AI intake returned invalid data.";
      setStatus({
        kind: "error",
        text: `${msg} Your manual form remains fully usable.`,
      });
    } finally {
      setBusy(false);
    }
  }

  function updateDraft(id: string, patch: Partial<ExtractedWorkloadDraft>) {
    setPending((old) => old.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  function removeDraft(id: string) {
    setPending((old) => old.filter((d) => d.id !== id));
  }

  function handleReplace() {
    if (pending.length === 0) return;
    if (pending.length > MAX_WORKLOADS) {
      setStatus({
        kind: "error",
        text: `Cannot replace: extracted list exceeds the ${MAX_WORKLOADS}-workload limit.`,
      });
      return;
    }
    onReplace(pending.map(draftToWorkload));
    setPending([]);
    setDescription("");
    setStatus({
      kind: "info",
      text: "Replaced existing workloads with the accepted draft. Calculations updated.",
    });
  }

  function handleAppend() {
    if (pending.length === 0) return;
    if (existingCount + pending.length > MAX_WORKLOADS) {
      setStatus({
        kind: "error",
        text: `Adding ${pending.length} workload${pending.length === 1 ? "" : "s"} to ${existingCount} existing would exceed the ${MAX_WORKLOADS}-workload limit. Remove a line or choose Replace.`,
      });
      return;
    }
    onAppend(pending.map(draftToWorkload));
    setPending([]);
    setDescription("");
    setStatus({
      kind: "info",
      text: "Added accepted draft workloads to your list. Calculations updated.",
    });
  }

  const wouldOverflowAppend = existingCount + pending.length > MAX_WORKLOADS;

  return (
    <div className="intake-card">
      <div className="intake-head">
        <label htmlFor="intake-description">
          <Sparkles size={14} style={{ color: "var(--mint)" }} />
          Describe your workload in plain English
        </label>
        <span className="char-count tabular">
          {description.length} / {MAX_INTAKE_DESCRIPTION_CHARS.toLocaleString()}
        </span>
      </div>

      <textarea
        id="intake-description"
        maxLength={MAX_INTAKE_DESCRIPTION_CHARS}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={
          "“We run a customer support bot on a mid-tier model handling 40k chats/month with ~1,800 input tokens, ~400 output tokens, and a long repeated system prompt…”"
        }
      />

      <div className="intake-actions">
        <button
          type="button"
          className="outline-btn"
          disabled={busy || !description.trim()}
          onClick={extractDrafts}
        >
          {busy ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
          {busy ? "Extracting draft…" : "Extract workload draft"}
        </button>
        <span className="muted" style={{ fontSize: 11.5 }}>
          Review before accepting · No costs computed until accepted
        </span>
      </div>

      {status && (
        <div
          className={`intake-status ${status.kind}`}
          role="status"
          aria-live="polite"
        >
          {status.kind === "error" || status.kind === "warn" ? (
            <AlertTriangle size={13} />
          ) : (
            <Check size={13} />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {pending.length > 0 && (
        <div className="intake-review" aria-label="Review extracted workloads">
          <div className="intake-review-head">
            <strong>
              Pending review ({pending.length} draft{pending.length === 1 ? "" : "s"})
            </strong>
            <span className="muted" style={{ fontSize: 11 }}>
              Edit any field before accepting
            </span>
          </div>

          <div className="intake-draft-list">
            {pending.map((d) => {
              const modelName = findModelById(d.modelId)?.name ?? d.modelId;
              return (
                <div className="intake-draft" key={d.id}>
                  <div className="intake-draft-top">
                    <input
                      type="text"
                      maxLength={100}
                      aria-label="Draft workload name"
                      value={d.label}
                      onChange={(e) => updateDraft(d.id, { label: e.target.value })}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Remove extracted draft"
                      onClick={() => removeDraft(d.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  {d.inferredFields.length > 0 && (
                    <div className="inferred-banner">
                      <AlertTriangle size={12} />
                      <span>
                        Inferred fields (please review):{" "}
                        {d.inferredFields.join(", ")}
                      </span>
                    </div>
                  )}

                  <div className="intake-draft-grid">
                    <label>
                      Model ({modelName})
                      <select
                        value={d.modelId}
                        onChange={(e) => updateDraft(d.id, { modelId: e.target.value })}
                      >
                        {recommendableModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.provider} · {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Requests/mo
                      <input
                        type="number"
                        min={0}
                        max={MAX_REQUESTS}
                        value={d.requests}
                        onChange={(e) =>
                          updateDraft(d.id, {
                            requests: sanitizeNumber(e.target.value, MAX_REQUESTS, true),
                          })
                        }
                      />
                    </label>
                    <label>
                      Input tok
                      <input
                        type="number"
                        min={0}
                        max={MAX_TOKENS}
                        value={d.inputTokens}
                        onChange={(e) =>
                          updateDraft(d.id, {
                            inputTokens: sanitizeNumber(e.target.value, MAX_TOKENS, true),
                          })
                        }
                      />
                    </label>
                    <label>
                      Output tok
                      <input
                        type="number"
                        min={0}
                        max={MAX_TOKENS}
                        value={d.outputTokens}
                        onChange={(e) =>
                          updateDraft(d.id, {
                            outputTokens: sanitizeNumber(e.target.value, MAX_TOKENS, true),
                          })
                        }
                      />
                    </label>
                    <label>
                      Task
                      <select
                        value={d.task}
                        onChange={(e) =>
                          updateDraft(d.id, { task: e.target.value as TaskType })
                        }
                      >
                        {tasks.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Quality
                      <select
                        value={d.quality}
                        onChange={(e) =>
                          updateDraft(d.id, { quality: e.target.value as Quality })
                        }
                      >
                        <option value="frontier">Must stay frontier</option>
                        <option value="good">Good enough is fine</option>
                        <option value="cheapest">Cheapest that works</option>
                      </select>
                    </label>
                    <label>
                      Cache prefix %
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={Math.round(d.repeatedPrefix * 100)}
                        onChange={(e) =>
                          updateDraft(d.id, {
                            repeatedPrefix: sanitizeNumber(e.target.value, 100) / 100,
                          })
                        }
                      />
                    </label>
                    <label>
                      Batch share %
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={Math.round(d.batchShare * 100)}
                        onChange={(e) =>
                          updateDraft(d.id, {
                            batchShare: sanitizeNumber(e.target.value, 100) / 100,
                          })
                        }
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="intake-review-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={handleReplace}
              style={{ padding: "8px 14px", fontSize: 12.5 }}
            >
              <RefreshCw size={13} /> Replace existing workloads
            </button>
            <button
              type="button"
              className="add-btn"
              onClick={handleAppend}
              disabled={wouldOverflowAppend}
              title={
                wouldOverflowAppend
                  ? `Exceeds ${MAX_WORKLOADS}-workload maximum`
                  : undefined
              }
            >
              <Plus size={13} /> Add to existing ({existingCount + pending.length}/{MAX_WORKLOADS})
            </button>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => {
                setPending([]);
                setStatus({ kind: "info", text: "Extracted draft discarded." });
              }}
            >
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
