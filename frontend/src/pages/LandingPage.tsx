import { useState } from "react";
import { ArrowRight, Download, Lock, Mail, Shield, Cpu } from "lucide-react";
import { KovaCanvas3D } from "../components/KovaCanvas3D";

const RUNTIME_LAYERS = [
  {
    name: "py313 · Core & /mcp",
    detail: "FastAPI /mcp gateway, JobSpy signals, checkdmarc DNS gate, aiosmtplib + imap_tools, anti-slop gate.",
  },
  {
    name: "py314 · Isolated OSINT",
    detail: "theHarvester P0 passive email & domain pattern discovery isolated strictly as CLI subprocess.",
  },
  {
    name: "bin/ · Native Verifiers",
    detail: "Optional Obscura headless Markdown scraper & Reacher SMTP verifier hooks with honest Port-25 fallback.",
  },
  {
    name: "data/kova.db · WAL",
    detail: "Zero-lock local SQLite WAL CRM, Ed25519 offline license key, and pre-OTA backup snapshots.",
  },
];

export function LandingPage({ onLaunchConsole }: { onLaunchConsole: () => void }) {
  const [activeLayer, setActiveLayer] = useState(0);
  const [simMode, setSimMode] = useState<"RESEARCH_ONLY" | "OUTREACH_ENABLED">("RESEARCH_ONLY");
  const [proofTab, setProofTab] = useState<"card" | "csv" | "mcp">("card");

  return (
    <div className="min-h-screen text-[#F4F4F5] flex flex-col">
      {/* Top Floating Bar */}
      <header className="app-drag sticky top-0 z-30 border-b border-white/[0.06] bg-[#090A0C]/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between pr-6 sm:pr-36 lg:pr-6">
          <div className="app-no-drag flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-[#E8C8A9]" />
            <span className="font-display font-semibold tracking-tight text-sm">KOVA</span>
            <span className="font-mono-tech text-[11px] text-zinc-500 hidden sm:inline">DESKTOP v1.0</span>
          </div>
          <nav className="app-no-drag hidden md:flex items-center gap-7 text-xs text-zinc-400">
            <a href="#architecture" className="hover:text-zinc-100 transition">Architecture</a>
            <a href="#dual-mode" className="hover:text-zinc-100 transition">Dual Mode</a>
            <a href="#proof" className="hover:text-zinc-100 transition">Proof Format</a>
          </nav>
          <button
            onClick={onLaunchConsole}
            className="app-no-drag inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F5] px-4 py-1.5 text-xs font-semibold text-[#090A0C] hover:bg-[#E8C8A9] transition"
          >
            Open Console <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto w-full px-6 pt-16 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#111316] px-3 py-1 font-mono-tech text-[11px] text-zinc-300">
            <span>ISOLATED ~/.kova/</span>
            <span className="text-zinc-600">·</span>
            <span className="text-[#E8C8A9]">WINDOWS NATIVE</span>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.05] text-zinc-100">
            Local Signal Intelligence. Zero Cloud Lock-In.
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
            One self-contained desktop engine uniting hiring signals, isolated OSINT enrichment, LinkedIn Dual-Mode
            gating, anti-slop scoring, and Port 587/993 email execution inside local SQLite WAL storage.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={onLaunchConsole}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F4F4F5] px-5 py-2.5 text-xs font-semibold text-[#090A0C] hover:bg-[#E8C8A9] transition"
            >
              Launch Live Console <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="/api/export.csv"
              className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-[#111316] px-4 py-2.5 text-xs text-zinc-200 hover:border-[#E8C8A9]/50 transition"
            >
              <Download className="w-3.5 h-3.5 text-[#E8C8A9]" />
              Export Spec CSV
            </a>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-6 border-t border-white/[0.08]">
            {[
              ["$0 VPS", "Local Execution"],
              ["100 /DAY", "Configurable Pacer"],
              ["1-CLICK UV", "Py 3.13 + 3.14"],
              ["587 / 993", "Direct SMTP + IMAP"],
            ].map(([val, lbl]) => (
              <div key={val}>
                <div className="font-dot text-lg text-zinc-100">{val}</div>
                <div className="text-[11px] text-zinc-500 mt-0.5">{lbl}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Sculptural 3D Smoked-Quartz Core */}
        <div className="lg:col-span-6 kova-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="font-mono-tech text-[11px] text-zinc-400">3D RUNTIME ARCHITECTURE · ~/.kova/</span>
            <span className="font-mono-tech text-[11px] text-[#E8C8A9]">{RUNTIME_LAYERS[activeLayer].name}</span>
          </div>
          <KovaCanvas3D mode="landing" activeLayerIndex={activeLayer} className="h-72 rounded-xl bg-[#08090B]" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {RUNTIME_LAYERS.map((layer, idx) => (
              <button
                key={layer.name}
                onClick={() => setActiveLayer(idx)}
                className={`rounded-xl border px-2.5 py-2 text-left transition ${
                  activeLayer === idx
                    ? "border-[#E8C8A9]/60 bg-[#E8C8A9]/12 text-zinc-100"
                    : "border-white/[0.06] bg-[#0B0C0E] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <div className="font-mono-tech text-[10px] truncate">{layer.name}</div>
              </button>
            ))}
          </div>
          <p className="text-xs text-zinc-400 px-1">{RUNTIME_LAYERS[activeLayer].detail}</p>
        </div>
      </section>

      {/* Dual Mode + Engine Section */}
      <section id="dual-mode" className="border-y border-white/[0.06] bg-[#0C0D10]">
        <div className="max-w-6xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div id="architecture" className="kova-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono-tech text-xs text-zinc-300">
                <Shield className="w-4 h-4 text-[#E8C8A9]" />
                LINKEDIN DUAL-MODE GATE
              </div>
              <div className="inline-flex rounded-full border border-white/12 p-0.5 bg-[#090A0C]">
                {(["RESEARCH_ONLY", "OUTREACH_ENABLED"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setSimMode(m)}
                    className={`font-mono-tech text-[10px] px-2.5 py-1 rounded-full transition ${
                      simMode === m ? "bg-[#F4F4F5] text-[#090A0C] font-semibold" : "text-zinc-400"
                    }`}
                  >
                    {m === "RESEARCH_ONLY" ? "Research" : "Outreach"}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              {simMode === "RESEARCH_ONLY" ? (
                <>
                  <span className="text-zinc-100 font-medium">Read-only verification locked ON:</span> Profile, company,
                  and post signals run normally while <code className="text-[#E8C8A9]">connect_with_person</code> and{" "}
                  <code className="text-[#E8C8A9]">send_message</code> stay hard-blocked inside Python.
                </>
              ) : (
                <>
                  <span className="text-[#E8C8A9] font-medium">Outreach gated via Human Outbox:</span> Actions pass
                  human review, configurable daily limits (30–500/day), and a 24h circuit breaker.
                </>
              )}
            </p>
          </div>

          <div className="kova-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 font-mono-tech text-xs text-zinc-300">
              <Mail className="w-4 h-4 text-[#E8C8A9]" />
              ZERO-CASA SMTP 587 + IMAP 993 ENGINE
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Standard Port 587 STARTTLS plain-text drips (4–12 min jitter, <code>checkdmarc</code> SPF/DMARC check)
              paired with Port 993 IMAP polling that auto-stops sequences on reply or bounce—zero Google CASA audit.
            </p>
            <div className="flex flex-wrap gap-2 font-mono-tech text-[10px] text-zinc-300">
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#090A0C] px-2.5 py-1">
                <Lock className="w-3 h-3 text-[#E8C8A9]" /> Ed25519 Offline License
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#090A0C] px-2.5 py-1">
                <Cpu className="w-3 h-3 text-[#E8C8A9]" /> Pre-OTA WAL Snapshots
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Proof Output Spec */}
      <section id="proof" className="max-w-6xl mx-auto w-full px-6 py-16 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight">Verified Lead Specification</h2>
            <p className="text-xs text-zinc-400 mt-1">Single SQLite WAL record across Card, CSV Export, and /mcp JSON.</p>
          </div>
          <div className="flex gap-1.5">
            {(["card", "csv", "mcp"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setProofTab(t)}
                className={`font-mono-tech text-[11px] uppercase px-3 py-1.5 rounded-lg border ${
                  proofTab === t
                    ? "border-[#E8C8A9]/60 bg-[#E8C8A9]/15 text-[#E8C8A9]"
                    : "border-white/10 text-zinc-400"
                }`}
              >
                {t === "mcp" ? "/mcp JSON" : t}
              </button>
            ))}
          </div>
        </div>

        <div className="kova-focal-light rounded-2xl p-6 text-[#090A0C]">
          {proofTab === "card" && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
              <div>
                <div className="font-display text-xl font-bold">David Morales</div>
                <div className="text-[#27201B] font-medium mt-0.5">VP of Engineering · FinStack Systems</div>
                <div className="font-mono-tech font-semibold mt-3 text-[#090A0C]">ICP 92/100 · SMTP VERIFIED</div>
              </div>
              <div className="text-zinc-100 bg-[#0B0C0E]/75 rounded-xl p-4 border border-white/10">
                <div className="font-mono-tech text-[10px] text-[#E8C8A9] mb-1">LIVE SIGNAL</div>
                <p className="leading-relaxed">
                  JobSpy (Indeed): 2 Senior React + Python openings posted 3d ago + billing API migration post.
                </p>
              </div>
              <div className="text-zinc-100 bg-[#0B0C0E]/85 rounded-xl p-4 border border-white/10">
                <div className="font-mono-tech text-[10px] text-[#E8C8A9] mb-1">HUMAN SCORE 94/100</div>
                <p className="italic">
                  &ldquo;David — saw FinStack opened two Senior React/Python roles right after your post on moving
                  billing off the monolith...&rdquo;
                </p>
              </div>
            </div>
          )}
          {proofTab === "csv" && (
            <div className="rounded-xl bg-[#0B0C0E]/90 p-4 font-mono-tech text-xs text-zinc-200 overflow-x-auto">
              David Morales | VP of Engineering · FinStack Systems | david.morales@finstacksystems.com (VERIFIED) | 92 |
              Hiring 2 React/Python devs (3d ago) | DRAFT_READY
            </div>
          )}
          {proofTab === "mcp" && (
            <pre className="rounded-xl bg-[#0B0C0E]/90 p-4 font-mono-tech text-[11px] text-zinc-200 overflow-x-auto">
{`{
  "lead_id": "kova_ld_20261207_0042",
  "icp_score": 92,
  "stage": "DRAFT_READY",
  "contact": { "email": "david.morales@finstacksystems.com", "email_status": "VERIFIED", "verified_by": "reacher_smtp" },
  "outreach": { "human_score": "94/100 (PASS - 0 slop triggers)", "approval_status": "PENDING_HUMAN_APPROVAL" }
}`}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
