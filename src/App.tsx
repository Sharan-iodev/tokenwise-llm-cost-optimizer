import { type FormEvent, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  CircleHelp,
  Code2,
  Copy,
  Cpu,
  Database,
  DollarSign,
  ExternalLink,
  Layers,
  Loader2,
  Lock,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingDown,
  X,
  Zap,
} from "lucide-react";
import { models } from "./models";
import { calculatePortfolio } from "./engine";
import { sanitizeWorkloads, SPEND_BANDS } from "./validation";
import { functionHeaders, getSupabaseConfig } from "./lib/api";
import { useTheme } from "./hooks/useTheme";
import { useAnimatedNumber } from "./hooks/useAnimatedNumber";
import { AmbientScene3D } from "./components/AmbientScene3D";
import { WorkloadCard } from "./components/WorkloadCard";
import { IntakePanel } from "./components/IntakePanel";
import { SavingsPanel } from "./components/SavingsPanel";
import { RecommendationsSection } from "./components/RecommendationsSection";
import { FeatureShowcase } from "./components/FeatureShowcase";
import type { DeepSeekWindow, Workload, TaskType, Quality } from "./types";

const MAX_WORKLOADS = 20;
const STORAGE_KEY = "tokenwise-lines";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REPORT_ID_RE = /^[a-f0-9]{18}$/;

const starter: Workload[] = [
  {
    id: "w1",
    label: "Customer support assistant",
    modelId: "claude-sonnet-5-6",
    requests: 40000,
    inputTokens: 1800,
    outputTokens: 450,
    task: "chat",
    quality: "good",
    repeatedPrefix: 0.45,
    batchShare: 0.1,
  },
  {
    id: "w2",
    label: "Nightly ticket tagging",
    modelId: "gemini-3.8-flash",
    requests: 200000,
    inputTokens: 350,
    outputTokens: 40,
    task: "classification",
    quality: "cheapest",
    repeatedPrefix: 0.2,
    batchShare: 0.9,
  },
];

const PRESETS: {
  id: string;
  label: string;
  description: string;
  meta: string;
  icon: "bot" | "rag" | "batch" | "code";
  workload: Omit<Workload, "id">;
}[] = [
  {
    id: "support",
    label: "Support bot",
    description: "High-volume customer chat with a shared system prompt.",
    meta: "60k/mo · Good · 55% cache",
    icon: "bot",
    workload: {
      label: "Support chat bot",
      modelId: "claude-sonnet-5-6",
      requests: 60000,
      inputTokens: 2000,
      outputTokens: 380,
      task: "chat",
      quality: "good",
      repeatedPrefix: 0.55,
      batchShare: 0,
    },
  },
  {
    id: "rag",
    label: "RAG copilot",
    description: "Long-context internal Q&A with strict accuracy needs.",
    meta: "25k/mo · Frontier · 4.2k in",
    icon: "rag",
    workload: {
      label: "Internal docs RAG",
      modelId: "gemini-4-carbon",
      requests: 25000,
      inputTokens: 4200,
      outputTokens: 500,
      task: "rag",
      quality: "frontier",
      repeatedPrefix: 0.4,
      batchShare: 0.1,
    },
  },
  {
    id: "batch",
    label: "Batch classifier",
    description: "Overnight tagging & extraction eligible for batch discounts.",
    meta: "500k/mo · Cheapest · 95% batch",
    icon: "batch",
    workload: {
      label: "Overnight classifier",
      modelId: "openai/gpt-oss-120b",
      requests: 500000,
      inputTokens: 400,
      outputTokens: 30,
      task: "classification",
      quality: "cheapest",
      repeatedPrefix: 0.3,
      batchShare: 0.95,
    },
  },
  {
    id: "code",
    label: "Code assistant",
    description: "Multi-file PR reviews with frontier reasoning demands.",
    meta: "15k/mo · Frontier · 900 out",
    icon: "code",
    workload: {
      label: "PR review assistant",
      modelId: "claude-opus-5-6",
      requests: 15000,
      inputTokens: 3500,
      outputTokens: 900,
      task: "code",
      quality: "frontier",
      repeatedPrefix: 0.25,
      batchShare: 0.2,
    },
  },
];

const money = (n: number) =>
  (Number.isFinite(n) ? n : 0).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });

const tasks: { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat" },
  { value: "classification", label: "Classification / extraction" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code", label: "Code generation" },
  { value: "rag", label: "RAG / Q&A" },
  { value: "agentic", label: "Agentic / multi-step" },
];

function PresetIcon({ kind }: { kind: "bot" | "rag" | "batch" | "code" }) {
  if (kind === "bot") return <Bot size={17} />;
  if (kind === "rag") return <Database size={17} />;
  if (kind === "batch") return <Layers size={17} />;
  return <Code2 size={17} />;
}

function persistLines(next: Workload[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

function loadInitialLines(): Workload[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return starter;
    const parsed = JSON.parse(raw);
    return sanitizeWorkloads(parsed, "w") ?? starter;
  } catch {
    return starter;
  }
}

function App() {
  const { theme, toggleTheme } = useTheme();
  const supabaseConfig = useMemo(() => getSupabaseConfig(), []);
  const [lines, setLines] = useState<Workload[]>(loadInitialLines);
  const [notice, setNotice] = useState(
    "Your workload is stored in this browser while you work. No account required.",
  );
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<string>(SPEND_BANDS[1]);
  const [shareUrl, setShareUrl] = useState("");
  const [saveMessage, setSaveMessage] = useState<{
    kind: "success" | "warn" | "error";
    text: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [deepSeekWindow, setDeepSeekWindow] = useState<DeepSeekWindow>("peak");

  const report = useMemo(
    () => calculatePortfolio(lines, models, { deepSeekWindow }),
    [lines, deepSeekWindow],
  );

  // Smooth animated counters for KPI presentation (exact math stays in `report`).
  const animCurrent = useAnimatedNumber(report.totalCurrent);
  const animOptimized = useAnimatedNumber(report.totalOptimized);
  const animMonthly = useAnimatedNumber(report.monthlySavings);
  const animAnnual = useAnimatedNumber(report.annualSavings);
  const animPct = useAnimatedNumber(report.savingsPercent);

  useEffect(() => {
    const reportId = new URLSearchParams(window.location.search).get("report");
    if (!reportId) return;
    if (!REPORT_ID_RE.test(reportId)) {
      setNotice("This public report link is invalid.");
      return;
    }
    if (!supabaseConfig) {
      setNotice(
        "Cannot load this public report because Supabase is not configured in this environment.",
      );
      return;
    }
    let cancelled = false;
    setNotice("Loading shared public report…");
    fetch(
      `${supabaseConfig.url}/functions/v1/public-report?id=${encodeURIComponent(reportId)}`,
      { headers: functionHeaders(supabaseConfig.anonKey) },
    )
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.error || "Report not found");
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        const restored = sanitizeWorkloads(data?.lines, "shared");
        if (!restored) throw new Error("Saved report contained no valid workloads");
        setLines(restored);
        persistLines(restored);
        if (data.deepSeekWindow === "off-peak" || data.deepSeekWindow === "blended" || data.deepSeekWindow === "peak") {
          setDeepSeekWindow(data.deepSeekWindow);
        }
        const versionNote =
          typeof data.catalogueVersion === "string"
            ? ` · catalogue ${data.catalogueVersion}`
            : "";
        const created =
          typeof data.createdAt === "string"
            ? ` (saved ${new Date(data.createdAt).toLocaleDateString("en-US")}${versionNote})`
            : "";
        setNotice(
          `Viewing a public report${created}. Contact details and custom labels are not included.`,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setNotice(
            "This public report could not be loaded. It may have expired or the link may be invalid.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [supabaseConfig]);

  const update = (id: string, patch: Partial<Workload>) =>
    setLines((old) => {
      const next = old.map((x) => (x.id === id ? { ...x, ...patch } : x));
      persistLines(next);
      return next;
    });

  const add = () =>
    setLines((old) => {
      if (old.length >= MAX_WORKLOADS) {
        setNotice(`Maximum of ${MAX_WORKLOADS} workloads per estimate reached.`);
        return old;
      }
      const next = [
        ...old,
        {
          id: crypto.randomUUID(),
          label: "New workload",
          modelId: "claude-sonnet-5-6",
          requests: 10000,
          inputTokens: 1000,
          outputTokens: 300,
          task: "chat" as TaskType,
          quality: "good" as Quality,
          repeatedPrefix: 0.3,
          batchShare: 0,
        },
      ];
      persistLines(next);
      return next;
    });

  const addPreset = (preset: Omit<Workload, "id">) => {
    setLines((old) => {
      if (old.length >= MAX_WORKLOADS) {
        setNotice(`Maximum of ${MAX_WORKLOADS} workloads per estimate reached.`);
        return old;
      }
      const next = [...old, { ...preset, id: crypto.randomUUID() }];
      persistLines(next);
      setNotice(`Added preset "${preset.label}". Adjust volumes to match your real traffic.`);
      return next;
    });
    document.getElementById("calculator")?.scrollIntoView({ behavior: "smooth" });
  };

  const remove = (id: string) =>
    setLines((old) => {
      const next = old.filter((x) => x.id !== id);
      persistLines(next);
      return next;
    });

  const resetDemo = () => {
    setLines(starter);
    persistLines(starter);
    setShareUrl("");
    setSaveMessage(null);
    setMobileMenuOpen(false);
    setNotice("Demo workloads restored.");
  };

  async function saveReport(event?: FormEvent) {
    event?.preventDefault();
    setSaveMessage(null);
    setShareUrl("");
    setCopied(false);

    if (lines.length === 0) {
      setSaveMessage({
        kind: "error",
        text: "Add at least one workload before saving a report.",
      });
      return;
    }
    const trimmedEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmedEmail) || trimmedEmail.length > 254) {
      setSaveMessage({
        kind: "error",
        text: "Enter a valid email address to save your report.",
      });
      return;
    }
    if (!supabaseConfig) {
      setSaveMessage({
        kind: "warn",
        text: "Backend not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and deploy save-report to save and share reports. Your local estimate remains usable.",
      });
      return;
    }

    setSaveBusy(true);
    setSaveMessage({ kind: "warn", text: "Saving your report…" });
    try {
      const response = await fetch(`${supabaseConfig.url}/functions/v1/save-report`, {
        method: "POST",
        headers: functionHeaders(supabaseConfig.anonKey, true),
        body: JSON.stringify({
          email: trimmedEmail,
          company: company.trim().slice(0, 120),
          role: role.trim().slice(0, 120),
          spendBand,
          payload: {
            lines,
            deepSeekWindow,
            monthlySavings: report.monthlySavings,
            totalCurrent: report.totalCurrent,
            totalOptimized: report.totalOptimized,
          },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (data?.shareUrl && typeof data.shareUrl === "string") {
        setShareUrl(data.shareUrl);
      }
      if (!response.ok) {
        throw new Error(data?.error || "Could not save report. Please try again.");
      }
      if (data?.emailSent === true) {
        const dupNote = data.duplicate
          ? " (existing submission detected — returning your saved link)"
          : "";
        setSaveMessage({
          kind: "success",
          text: `Report saved and sent to ${trimmedEmail}${dupNote}. Contact details and custom labels stay private.`,
        });
      } else {
        setSaveMessage({
          kind: "warn",
          text: "Your report has been saved successfully. Email delivery is not available yet, but you can share your report using the generated link.",
        });
      }
    } catch (error) {
      setSaveMessage({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not save report. Please try again.",
      });
    } finally {
      setSaveBusy(false);
    }
  }

  async function copyShareLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setSaveMessage({
        kind: "warn",
        text: "Clipboard access was blocked. Copy the link URL directly.",
      });
    }
  }

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <div id="top">
      <div className="nav-wrap">
        <nav className="nav" aria-label="Primary navigation">
          <a href="#top" className="brand">
            <span className="brand-icon">
              <Zap size={18} strokeWidth={2.5} />
            </span>
            <span>tokenwise</span>
            <span className="beta">BETA</span>
          </a>

          <div className="nav-links">
            <a href="#presets">Presets</a>
            <a href="#calculator">Calculator</a>
            <a href="#savings-map">Savings Map</a>
            <a href="#recommendations">Recommendations</a>
            <a href="#save-report">Report</a>
          </div>

          <div className="nav-right">
            <span className="status-pill">
              <span className={`status-dot${supabaseConfig ? "" : " local"}`} />
              {supabaseConfig ? "Supabase linked" : "Local mode"}
            </span>

            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>

            <button type="button" className="ghost-btn" onClick={resetDemo}>
              <RotateCcw size={13} /> Reset
            </button>

            <button
              type="button"
              className="mobile-menu-btn"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </nav>

        <div className={`mobile-drawer${mobileMenuOpen ? " open" : ""}`}>
          <a href="#presets" onClick={closeMenu}>Presets</a>
          <a href="#calculator" onClick={closeMenu}>Calculator</a>
          <a href="#savings-map" onClick={closeMenu}>Savings Map</a>
          <a href="#recommendations" onClick={closeMenu}>Recommendations</a>
          <a href="#save-report" onClick={closeMenu}>Save Report</a>
          <div className="mobile-drawer-actions">
            <button type="button" className="ghost-btn" style={{ flex: 1, justifyContent: "center" }} onClick={resetDemo}>
              <RotateCcw size={13} /> Reset demo
            </button>
          </div>
        </div>
      </div>

      {/* Full-bleed Hero with real AI data center photograph + Three.js 3D scene */}
      <header className="hero-banner hero">
        <img
          src="/images/hero-datacenter.jpg"
          alt="Rows of illuminated enterprise AI data center server racks with high-density network cabling"
          className="hero-photo"
        />
        <div className="hero-overlay" aria-hidden="true" />
        <div className="hero-grid-mesh" aria-hidden="true" />
        <AmbientScene3D theme={theme} className="hero-scene-3d" />

        <div className="hero-inner">
          <div className="hero-copy">
            <div className="hero-pill">
              <Sparkles size={13} /> LLM Spend Intelligence
            </div>
            <h1>
              Your AI bill has
              <br />
              <em>room to shrink.</em>
            </h1>
            <p className="hero-sub">
              Model your production token volumes, evaluate right-sized models across
              providers, and uncover deterministic savings before switching a single endpoint.
            </p>

            <div className="hero-actions">
              <a href="#calculator" className="btn-primary">
                Launch calculator <ArrowRight size={15} />
              </a>
              <a href="#recommendations" className="btn-secondary">
                Inspect recommendations
              </a>
            </div>

            <div className="trust-row">
              <span>
                <ShieldCheck size={15} /> No login required
              </span>
              <span>
                <Activity size={15} /> Deterministic math
              </span>
              <span>
                <Cpu size={15} /> Multi-provider
              </span>
              <span>
                <Lock size={15} /> Private by default
              </span>
            </div>
          </div>

          <aside className="hero-snapshot" aria-label="Live portfolio savings snapshot">
            <div className="snapshot-head">
              <span className="snapshot-title">Live estimate</span>
              <span className="snapshot-live">
                <span className="status-dot" /> {lines.length} workload{lines.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="snapshot-main">
              <small>Projected annual savings</small>
              <div className="snapshot-value tabular">{money(animAnnual)}</div>
              <span className="delta-badge tabular">
                <ArrowDownRight size={12} /> {animPct.toFixed(1)}% estimated reduction
              </span>
            </div>
            <div className="snapshot-grid">
              <div className="snapshot-stat">
                <span>Current / month</span>
                <strong className="tabular">{money(animCurrent)}</strong>
              </div>
              <div className="snapshot-stat">
                <span>Optimized / month</span>
                <strong className="tabular" style={{ color: "var(--mint-bright)" }}>
                  {money(animOptimized)}
                </strong>
              </div>
            </div>
          </aside>
        </div>
      </header>

      <main className="shell">
        {/* Quick Workload Preset Cards */}
        <section id="presets" className="preset-section" aria-label="Quick workload presets">
          <div className="section-mini-head">
            <div>
              <div className="eyebrow">Quick Start Templates</div>
              <h2>Drop in a realistic workload</h2>
            </div>
            <span className="muted">Click any template to populate the live calculator.</span>
          </div>
          <div className="preset-grid">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="preset-card"
                onClick={() => addPreset(p.workload)}
              >
                <div className="preset-card-top">
                  <span className="preset-icon">
                    <PresetIcon kind={p.icon} />
                  </span>
                  <span className="preset-plus">
                    <Plus size={14} />
                  </span>
                </div>
                <h3>{p.label}</h3>
                <p>{p.description}</p>
                <span className="preset-meta">{p.meta}</span>
              </button>
            ))}
          </div>
        </section>

        {/* 4-Card KPI Strip with Animated Numbers */}
        <section className="summary-grid" aria-label="Cost summary metrics">
          <article className="metric-card">
            <div className="metric-top">
              <span className="metric-label">Current monthly spend</span>
              <span className="metric-icon">
                <DollarSign size={15} />
              </span>
            </div>
            <div className="metric-value tabular">{money(animCurrent)}</div>
            <div className="metric-foot">
              Across {lines.length} active workload{lines.length === 1 ? "" : "s"}
            </div>
          </article>

          <article className="metric-card featured">
            <div className="metric-top">
              <span className="metric-label">Optimized monthly</span>
              <span className="metric-icon">
                <TrendingDown size={15} />
              </span>
            </div>
            <div className="metric-value mint tabular">{money(animOptimized)}</div>
            <div className="metric-foot">
              <span className="delta-badge tabular">
                <ArrowDownRight size={12} /> −{animPct.toFixed(1)}%
              </span>
              <span>After sequential levers</span>
            </div>
          </article>

          <article className="metric-card">
            <div className="metric-top">
              <span className="metric-label">Monthly savings</span>
              <span className="metric-icon">
                <Sparkles size={15} />
              </span>
            </div>
            <div className="metric-value mint tabular">{money(animMonthly)}</div>
            <div className="metric-foot">Computed deterministically</div>
          </article>

          <article className="metric-card">
            <div className="metric-top">
              <span className="metric-label">Annual savings</span>
              <span className="metric-icon">
                <Activity size={15} />
              </span>
            </div>
            <div className="metric-value mint tabular">{money(animAnnual)}</div>
            <div className="metric-foot">Projected 12-month impact · USD</div>
          </article>
        </section>

        {/* Main Workspace: Workload Config + Sticky Savings Map */}
        <div className="content-grid">
          <section id="calculator" className="panel workload-panel">
            <div className="panel-head">
              <div>
                <div className="eyebrow">01 / Your Workload</div>
                <h2>
                  What are you running?
                  <span className="count-pill tabular">
                    {lines.length}/{MAX_WORKLOADS}
                  </span>
                </h2>
                <p className="muted">
                  Model each distinct workflow separately for accurate right-sizing.
                </p>
              </div>
              <button
                type="button"
                className="add-btn"
                onClick={add}
                disabled={lines.length >= MAX_WORKLOADS}
              >
                <Plus size={15} /> Add workload
              </button>
            </div>

            <IntakePanel
              existingCount={lines.length}
              tasks={tasks}
              onReplace={(accepted) => {
                const bounded = accepted.slice(0, MAX_WORKLOADS);
                setLines(bounded);
                persistLines(bounded);
                setNotice(`Replaced workloads with ${bounded.length} accepted AI-extracted draft${bounded.length === 1 ? "" : "s"}.`);
              }}
              onAppend={(accepted) => {
                setLines((old) => {
                  const combined = [...old, ...accepted];
                  if (combined.length > MAX_WORKLOADS) {
                    setNotice(`Cannot add extracted workloads: exceeds maximum of ${MAX_WORKLOADS}.`);
                    return old;
                  }
                  persistLines(combined);
                  setNotice(`Added ${accepted.length} accepted AI-extracted workload${accepted.length === 1 ? "" : "s"}.`);
                  return combined;
                });
              }}
            />

            <div className="notice-bar" role="status" aria-live="polite" style={{ marginTop: 14 }}>
              <CircleHelp size={14} />
              <span>{notice}</span>
            </div>

            <div className="lines">
              {lines.length === 0 ? (
                <div className="empty-state">
                  <Cpu size={24} style={{ color: "var(--mint)", margin: "0 auto" }} />
                  <p>No workloads configured yet. Add a line or choose a preset above.</p>
                  <button type="button" className="add-btn" onClick={add}>
                    <Plus size={15} /> Add your first workload
                  </button>
                </div>
              ) : (
                lines.map((line, index) => {
                  const res = report.results[index];
                  return (
                    <WorkloadCard
                      key={line.id}
                      line={line}
                      index={index}
                      currentCost={res?.current ?? 0}
                      optimizedCost={res?.optimized ?? 0}
                      tasks={tasks}
                      money={money}
                      onUpdate={update}
                      onRemove={remove}
                    />
                  );
                })
              )}
            </div>
          </section>

          <SavingsPanel
            report={report}
            theme={theme}
            money={money}
            deepSeekWindow={deepSeekWindow}
            onDeepSeekWindowChange={setDeepSeekWindow}
          />
        </div>

        {/* Recommendations */}
        <RecommendationsSection results={report.results} money={money} />

        {/* Real-life photographic feature showcase */}
        <FeatureShowcase />

        {/* Photographic Glass Save & Share Report Section */}
        <section id="save-report" className="cta">
          <img
            src="/images/cta-fiber.jpg"
            alt="High-speed fiber optic network cables connected to an enterprise switch rack"
            className="cta-bg-photo"
            loading="lazy"
          />
          <div className="cta-bg-overlay" aria-hidden="true" />

          <div>
            <div className="eyebrow">04 / Save &amp; Share Report</div>
            <h2>
              {report.monthlySavings >= 1000
                ? "Capture more of your savings."
                : report.monthlySavings < 50
                  ? "Your stack already looks lean."
                  : "Keep this analysis close."}
            </h2>
            <p>
              {report.monthlySavings >= 1000
                ? "Save this estimate to share with your team and evaluate committed capacity options before switching production traffic."
                : report.monthlySavings < 50
                  ? "We never invent savings. Save a baseline snapshot and revisit when model prices or traffic shift."
                  : "Generate a privacy-safe shareable link for your team. Email delivery is not yet available (coming soon)."}
            </p>
            <div className="cta-points">
              <span>
                <CheckCircle2 size={14} /> Contact details stay private
              </span>
              <span>
                <CheckCircle2 size={14} /> Custom labels stripped
              </span>
              <span>
                <CheckCircle2 size={14} /> Server-verified math
              </span>
              <span>
                <CheckCircle2 size={14} /> Shareable preview link
              </span>
              <span className="tag amber" style={{ justifySelf: "start" }}>
                Email delivery not yet available
              </span>
            </div>
          </div>

          <form className="email-form" onSubmit={saveReport} noValidate>
            <input
              type="email"
              className="span-full"
              aria-label="Work email (saved privately; email delivery not yet available)"
              placeholder="you@company.com (saved privately)"
              maxLength={254}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="text"
              aria-label="Company (optional)"
              placeholder="Company (optional)"
              maxLength={120}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
            <input
              type="text"
              aria-label="Role (optional)"
              placeholder="Role (optional)"
              maxLength={120}
              value={role}
              onChange={(e) => setRole(e.target.value)}
            />
            <select
              className="span-full"
              aria-label="Current monthly AI spend band"
              value={spendBand}
              onChange={(e) => setSpendBand(e.target.value)}
            >
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  Monthly AI spend: {band}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="btn-primary"
              disabled={saveBusy || lines.length === 0}
            >
              {saveBusy ? (
                <>
                  <Loader2 size={15} className="spin" /> Saving report…
                </>
              ) : (
                <>
                  Save report &amp; get link <ArrowRight size={15} />
                </>
              )}
            </button>
            <small
              className="span-full"
              style={{ fontSize: 11, color: "var(--text-muted)", textAlign: "center" }}
            >
              Email delivery coming soon — reports are saved with a shareable link only.
            </small>

            {saveMessage && (
              <small
                className={`save-status ${saveMessage.kind}`}
                role="status"
                aria-live="polite"
              >
                {saveMessage.text}
              </small>
            )}

            {shareUrl && (
              <div className="share-box">
                <input
                  type="text"
                  readOnly
                  className="share-url-input"
                  value={shareUrl}
                  aria-label="Shareable report URL"
                />
                <div className="share-actions">
                  <button
                    type="button"
                    className="share-chip"
                    onClick={copyShareLink}
                  >
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="share-chip"
                  >
                    <ExternalLink size={12} /> Open
                  </a>
                </div>
              </div>
            )}
          </form>
        </section>

        <footer className="site-footer">
          <div className="footer-top">
            <div className="footer-brand">
              <span className="brand-icon" style={{ width: 26, height: 26, borderRadius: 8 }}>
                <Zap size={14} strokeWidth={2.5} />
              </span>
              <span>tokenwise</span>
            </div>
            <div className="footer-links">
              <a href="#presets">Presets</a>
              <a href="#calculator">Calculator</a>
              <a href="#savings-map">Savings Map</a>
              <a href="#recommendations">Recommendations</a>
              <a href="#save-report">Save Report</a>
            </div>
          </div>
          <div className="footer-bottom">
            <span>
              Estimates, not guarantees. Verify current provider pricing and model quality
              before changing production traffic.
            </span>
            <span>
              Photography via Unsplash License (data center, hardware, engineering, fiber optics).
            </span>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default App;
