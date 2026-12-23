import { AlertTriangle, CheckCircle2, Layers } from "lucide-react";
import { baseCost } from "../engine";
import type { LineResult } from "../types";

interface RecommendationsSectionProps {
  results: LineResult[];
  money: (n: number) => string;
}

export function RecommendationsSection({
  results,
  money,
}: RecommendationsSectionProps) {
  return (
    <section id="recommendations" className="panel breakdown">
      <div className="panel-head">
        <div>
          <div className="eyebrow">03 / Line-by-Line</div>
          <h2>Model recommendations</h2>
          <p className="muted">
            Lower price does not guarantee equal quality. Validate candidates on your own
            evaluation set. Rows marked VERIFY require rate confirmation before switching.
          </p>
        </div>
        <span className="tag sky">
          <Layers size={12} /> {results.length} workload{results.length === 1 ? "" : "s"}
        </span>
      </div>

      {results.length === 0 ? (
        <div className="empty-state" style={{ marginTop: 18 }}>
          <p>Add a workload above to generate line-by-line model recommendations.</p>
        </div>
      ) : (
        <div className="rec-list">
          {results.map((r) => {
            const lineSavings = Math.max(0, r.current - r.optimized);
            const linePct = r.current > 0 ? (lineSavings / r.current) * 100 : 0;
            return (
              <article className="rec-card" key={r.line.id}>
                <div className="rec-main">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="rec-badges">
                      <span className="tag">{r.line.label || "Untitled workload"}</span>
                      <span className="tag sky">{r.line.task}</span>
                      <span className="tag">{r.line.quality}</span>
                      {r.retainedCurrent ? (
                        <span className="tag mint">Kept current</span>
                      ) : (
                        <span className="tag mint">Switch candidate</span>
                      )}
                      {r.isLegacyCurrent ? (
                        <span className="tag amber">Legacy snapshot</span>
                      ) : r.currentModel.status !== "production" ? (
                        <span className="tag amber">{r.currentModel.status}</span>
                      ) : null}
                      {r.recommended.checked === "VERIFY" ? (
                        <span className="tag amber">
                          <AlertTriangle size={11} /> Rate: VERIFY
                        </span>
                      ) : (
                        <span className="tag mint">
                          <CheckCircle2 size={11} /> Checked {r.recommended.checked}
                        </span>
                      )}
                    </div>
                    <h3>{r.recommended.name}</h3>
                    <span className="rec-reason">{r.reason}</span>
                    {r.recommended.billingNote ? (
                      <small style={{ display: "block", marginTop: 6, fontSize: 11, color: "var(--text-muted)" }}>
                        {r.recommended.billingNote}
                      </small>
                    ) : null}
                  </div>

                  <div className="rec-price">
                    <span>Est. optimized / month</span>
                    <b className="tabular">{money(r.optimized)}</b>
                    <small className="tabular">
                      from {money(r.current)} · −{linePct.toFixed(0)}%
                    </small>
                  </div>
                </div>

                <div className="options">
                  {r.topOptions.map((m) => {
                    const isSelected = m.id === r.recommended.id;
                    return (
                      <div
                        className={`option-card${isSelected ? " selected" : ""}`}
                        key={m.id}
                      >
                        <div className="option-head">
                          <b>{m.name}</b>
                          {isSelected ? (
                            <span className="tag mint" style={{ padding: "2px 7px", fontSize: 9.5 }}>
                              Selected
                            </span>
                          ) : null}
                        </div>
                        <div className="option-meta">
                          <span>{m.provider}</span>
                          <span>·</span>
                          <span>Tier {m.tier}</span>
                          <span>·</span>
                          <span>
                            {m.checked === "VERIFY" ? "VERIFY" : `Checked ${m.checked}`}
                          </span>
                        </div>
                        <div className="option-foot">
                          <strong className="tabular">{money(baseCost(r.line, m))}</strong>
                          <span className="option-rates tabular">
                            ${m.input}/${m.output} / 1M
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
