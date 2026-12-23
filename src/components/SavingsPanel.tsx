import { useState } from "react";
import { Info } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DeepSeekWindow, PortfolioResult } from "../types";
import type { Theme } from "../hooks/useTheme";

interface SavingsPanelProps {
  report: PortfolioResult;
  theme: Theme;
  money: (n: number) => string;
  deepSeekWindow: DeepSeekWindow;
  onDeepSeekWindowChange: (window: DeepSeekWindow) => void;
}

const LEVER_COLORS_DARK = ["#52e5b8", "#2dd4bf", "#38bdf8", "#818cf8", "#f3c978"];
const LEVER_COLORS_LIGHT = ["#059669", "#0d9488", "#0284c7", "#6366f1", "#d97706"];

function formatAxisDollar(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}k`;
  return `$${v}`;
}

export function SavingsPanel({
  report,
  theme,
  money,
  deepSeekWindow,
  onDeepSeekWindowChange,
}: SavingsPanelProps) {
  const [view, setView] = useState<"waterfall" | "levers" | "compare">("waterfall");
  const isLight = theme === "light";
  const colors = isLight ? LEVER_COLORS_LIGHT : LEVER_COLORS_DARK;
  const gridStroke = isLight ? "rgba(15,23,42,0.08)" : "rgba(148,179,214,0.1)";
  const tickColor = isLight ? "#475569" : "#8c9eb7";
  const primaryStroke = isLight ? "#059669" : "#52e5b8";
  const compareCurrentFill = isLight ? "#94a3b8" : "#475569";

  const waterfallData = [
    { name: "Current", short: "Current", cost: report.totalCurrent },
    {
      name: "After model choice",
      short: "Model",
      cost: report.results.reduce((s, r) => s + r.downgraded, 0),
    },
    {
      name: "After caching",
      short: "Cache",
      cost: report.results.reduce((s, r) => s + r.downgraded - r.cached, 0),
    },
    {
      name: "After batch",
      short: "Batch",
      cost: report.results.reduce(
        (s, r) => s + r.downgraded - r.cached - r.batched,
        0,
      ),
    },
    {
      name: "After routing",
      short: "Route",
      cost: report.results.reduce(
        (s, r) => s + r.downgraded - r.cached - r.batched - r.routed,
        0,
      ),
    },
    { name: "Optimized", short: "Final", cost: report.totalOptimized },
  ];

  const levers = [
    {
      name: "Model selection",
      short: "Model",
      value: report.results.reduce((s, r) => s + (r.current - r.downgraded), 0),
    },
    {
      name: "Prompt caching",
      short: "Cache",
      value: report.results.reduce((s, r) => s + r.cached, 0),
    },
    {
      name: "Batch pricing",
      short: "Batch",
      value: report.results.reduce((s, r) => s + r.batched, 0),
    },
    {
      name: "Intelligent routing",
      short: "Route",
      value: report.results.reduce((s, r) => s + r.routed, 0),
    },
    {
      name: "Meterline committed",
      short: "Commit",
      value: report.results.reduce((s, r) => s + r.committed, 0),
    },
  ];

  const compareData = report.results.map((r, i) => ({
    name: r.line.label ? (r.line.label.length > 10 ? `#${i + 1}` : r.line.label) : `#${i + 1}`,
    fullLabel: r.line.label || `Workload ${i + 1}`,
    Current: r.current,
    Optimized: r.optimized,
  }));

  const maxLever = Math.max(...levers.map((l) => l.value), 1);
  const clampedSavingsPct = Math.min(100, Math.max(0, report.savingsPercent));

  return (
    <aside id="savings-map" className="panel results-panel">
      <div className="chart-head">
        <div>
          <div className="eyebrow">02 / The Opportunity</div>
          <h2>Savings map</h2>
          <p className="muted">Sequential levers prevent double-counting.</p>
        </div>
        <div className="segmented" role="tablist" aria-label="Chart view">
          <button
            type="button"
            role="tab"
            aria-selected={view === "waterfall"}
            className={view === "waterfall" ? "active" : undefined}
            onClick={() => setView("waterfall")}
          >
            Waterfall
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "levers"}
            className={view === "levers" ? "active" : undefined}
            onClick={() => setView("levers")}
          >
            Levers
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "compare"}
            className={view === "compare" ? "active" : undefined}
            onClick={() => setView("compare")}
          >
            Compare
          </button>
        </div>
      </div>

      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height={232}>
          {view === "waterfall" ? (
            <AreaChart data={waterfallData} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="tokenwiseFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={primaryStroke} stopOpacity={isLight ? 0.28 : 0.34} />
                  <stop offset="100%" stopColor={primaryStroke} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="short"
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: tickColor, fontSize: 10.5 }}
                tickFormatter={formatAxisDollar}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip
                cursor={{ stroke: primaryStroke, strokeOpacity: 0.45, strokeDasharray: "4 4" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0].payload as { name: string; cost: number };
                  const pctOfCurrent =
                    report.totalCurrent > 0
                      ? `${((point.cost / report.totalCurrent) * 100).toFixed(1)}% of current spend`
                      : "No active spend";
                  return (
                    <div className="custom-tooltip">
                      <div className="custom-tooltip-label">{point.name}</div>
                      <div className="custom-tooltip-val tabular">{money(point.cost)}</div>
                      <div className="custom-tooltip-sub">{pctOfCurrent}</div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="cost"
                stroke={primaryStroke}
                strokeWidth={2.5}
                fill="url(#tokenwiseFill)"
                activeDot={{ r: 5, fill: primaryStroke, stroke: isLight ? "#fff" : "#06121a", strokeWidth: 2 }}
              />
            </AreaChart>
          ) : view === "levers" ? (
            <BarChart data={levers} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="short"
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: tickColor, fontSize: 10.5 }}
                tickFormatter={formatAxisDollar}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip
                cursor={{ fill: isLight ? "rgba(15,23,42,0.04)" : "rgba(148,179,214,0.07)" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0].payload as { name: string; value: number };
                  const share =
                    report.monthlySavings > 0
                      ? `${((point.value / report.monthlySavings) * 100).toFixed(1)}% of total savings`
                      : "0% of total savings";
                  return (
                    <div className="custom-tooltip">
                      <div className="custom-tooltip-label">{point.name}</div>
                      <div className="custom-tooltip-val tabular">{money(point.value)}</div>
                      <div className="custom-tooltip-sub">{share}</div>
                    </div>
                  );
                }}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {levers.map((entry, idx) => (
                  <Cell key={entry.name} fill={colors[idx % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          ) : (
            <BarChart data={compareData} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
              <CartesianGrid stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: tickColor, fontSize: 10.5 }}
                tickFormatter={formatAxisDollar}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Legend
                wrapperStyle={{ fontSize: 11, color: tickColor }}
                iconType="circle"
              />
              <Tooltip
                cursor={{ fill: isLight ? "rgba(15,23,42,0.04)" : "rgba(148,179,214,0.07)" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0].payload as {
                    fullLabel: string;
                    Current: number;
                    Optimized: number;
                  };
                  return (
                    <div className="custom-tooltip">
                      <div className="custom-tooltip-label">{point.fullLabel}</div>
                      <div className="custom-tooltip-sub">
                        Current: <strong className="tabular">{money(point.Current)}</strong>
                      </div>
                      <div className="custom-tooltip-val tabular">
                        Optimized: {money(point.Optimized)}
                      </div>
                    </div>
                  );
                }}
              />
              <Bar dataKey="Current" fill={compareCurrentFill} radius={[5, 5, 0, 0]} />
              <Bar dataKey="Optimized" fill={primaryStroke} radius={[5, 5, 0, 0]} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      <div className="savings-meter">
        <div className="savings-meter-head">
          <span>Projected spend reduction</span>
          <strong className="tabular">{clampedSavingsPct.toFixed(1)}% saved</strong>
        </div>
        <div className="meter-track">
          <div className="meter-fill" style={{ width: `${clampedSavingsPct}%` }} />
        </div>
      </div>

      <div className="lever-list">
        {levers.map((l, i) => {
          const pct = (l.value / maxLever) * 100;
          const color = colors[i % colors.length];
          return (
            <div className="lever-row" key={l.name}>
              <div className="lever-top">
                <span className="lever-dot" style={{ background: color }} />
                <span>{l.name}</span>
                <b className="lever-amount tabular">{money(l.value)}</b>
              </div>
              <div className="lever-bar">
                <div
                  className="lever-bar-fill"
                  style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="assumption-box">
        <strong>
          <Info size={13} /> Assumptions to review · Catalogue {report.catalogueVersion}
        </strong>
        <p>
          Routing shifts 20% of traffic to the lowest-cost Tier 3 <em>production</em> model
          (disabled for “Must stay frontier”). Deprecated, restricted, and preview models are
          excluded from recommendations. Cache-write fees require a reuse ratio to credit
          caching; Groq Batch (50%) and prompt caching never stack. Unconfirmed Mistral
          modifiers remain omitted.
        </p>
        <div style={{ marginTop: 10 }}>
          <label
            htmlFor="deepseek-window"
            style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 4 }}
          >
            DeepSeek pricing window (Peak default)
          </label>
          <select
            id="deepseek-window"
            value={deepSeekWindow}
            onChange={(e) => onDeepSeekWindowChange(e.target.value as DeepSeekWindow)}
            style={{
              width: "100%",
              height: 32,
              borderRadius: 8,
              border: "1px solid var(--border-strong)",
              background: "var(--input-bg)",
              color: "var(--text)",
              fontSize: 12,
              padding: "0 8px",
            }}
          >
            <option value="peak">Peak — conservative default (01–04 &amp; 06–10 UTC Mon–Fri)</option>
            <option value="off-peak">Off-peak — 50% lower (excl. peak hours &amp; CN holidays)</option>
            <option value="blended">Blended 24×7 — illustrative uniform-traffic estimate</option>
          </select>
        </div>
      </div>
    </aside>
  );
}
