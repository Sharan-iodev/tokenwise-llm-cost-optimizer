import { CheckCircle2, Cpu, ShieldCheck, Terminal, Zap } from "lucide-react";

export function FeatureShowcase() {
  return (
    <section className="features-section" aria-label="Platform architecture and methodology">
      <div className="feature-band">
        <div className="feature-media">
          <img
            src="/images/feature-hardware.jpg"
            alt="Close-up macro photograph of dark blue enterprise circuit board with gold conductive traces representing compute efficiency"
            loading="lazy"
          />
          <div className="feature-media-scrim" aria-hidden="true" />
          <div className="feature-caption">
            <span>
              <Cpu size={12} /> Multi-provider token pricing
            </span>
            <span>Deterministic math</span>
          </div>
        </div>
        <div className="feature-copy">
          <div className="eyebrow">Built for Engineering Rigor</div>
          <h2>Every dollar traced back to real token math.</h2>
          <p>
            Unlike vague savings estimators, Tokenwise applies each lever sequentially —
            model right-sizing, prompt caching, batch APIs, intelligent routing, and
            committed capacity — so savings are never double-counted.
          </p>
          <div className="feature-list">
            <div className="feature-item">
              <CheckCircle2 size={16} />
              <span>
                Quality ceilings are strictly enforced: Tier 3 routing is disabled when you
                require frontier accuracy.
              </span>
            </div>
            <div className="feature-item">
              <CheckCircle2 size={16} />
              <span>
                Unverified provider rates stay visibly flagged with <code>VERIFY</code>{" "}
                badges instead of being presented as guaranteed quotes.
              </span>
            </div>
            <div className="feature-item">
              <CheckCircle2 size={16} />
              <span>
                Server-side recalculation mirrors the client engine identically via a
                shared catalogue tested in CI.
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="feature-band reverse">
        <div className="feature-media">
          <img
            src="/images/feature-engineering.jpg"
            alt="Software engineer working on code at a laptop in a modern dark studio environment"
            loading="lazy"
          />
          <div className="feature-media-scrim" aria-hidden="true" />
          <div className="feature-caption">
            <span>
              <Terminal size={12} /> Zero-login workflow
            </span>
            <span>Privacy first</span>
          </div>
        </div>
        <div className="feature-copy">
          <div className="eyebrow">Privacy-First Architecture</div>
          <h2>Share cost models without exposing sensitive details.</h2>
          <p>
            Explore workloads entirely in your browser with automatic local persistence.
            When you save a report for your team, private contact information and custom
            workload labels are stripped before generating a shareable link.
          </p>
          <div className="feature-list">
            <div className="feature-item">
              <ShieldCheck size={16} />
              <span>
                Row Level Security locks down database tables; anonymous browsers never
                read or write raw lead records directly.
              </span>
            </div>
            <div className="feature-item">
              <Zap size={16} />
              <span>
                Server-side rate limiting and Row Level Security protect report saving and
                public sharing endpoints from abuse.
              </span>
            </div>
            <div className="feature-item">
              <CheckCircle2 size={16} />
              <span>
                Email delivery is not yet available (coming soon) — Tokenwise never
                pretends an email was sent when only a shareable link was generated.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
