import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CheckCircle2, Shield, Sparkles } from "lucide-react";
import { ExplodedOpticalEngine } from "../components/ExplodedOpticalEngine";

export function LandingPage({ onLaunchConsole }: { onLaunchConsole: () => void }) {
  const heroWrapRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = heroWrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = Math.max(el.offsetHeight - window.innerHeight, 1);
      const raw = Math.min(Math.max(-rect.top / total, 0), 1);
      setScrollProgress(raw);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const activeStage = scrollProgress < 0.33 ? 0 : scrollProgress < 0.66 ? 1 : 2;
  const stageLabels = [
    { num: "01", title: "Signal Radar", desc: "Front bezel + emerald optical lens isolate real-time hiring and expansion intent." },
    { num: "02", title: "Verified Decision Makers", desc: "Precision iris aperture filters stakeholders and verifies direct work mailboxes." },
    { num: "03", title: "Human Approval Outbox", desc: "Machined brass timing gear paces humanized plain-text outreach at human cadence." },
  ];

  return (
    <div className="min-h-screen bg-white text-zinc-950">
      {/* Minimal Architectural Header */}
      <header className="sticky top-0 z-40 h-16 border-b border-zinc-200 bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 border border-zinc-950 rounded-[4px] flex items-center justify-center font-mono-tech text-[11px] font-semibold">
              K
            </div>
            <span className="font-semibold tracking-tight text-sm">KOVA</span>
            <span className="font-mono-tech text-[11px] text-zinc-400 hidden sm:inline">WORKSTATION v1.0</span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-xs text-zinc-600 font-medium">
            <a href="#workflow" className="hover:text-zinc-950 transition-colors">Architecture</a>
            <a href="#workday" className="hover:text-zinc-950 transition-colors">Workday Sovereignty</a>
            <a href="#pricing" className="hover:text-zinc-950 transition-colors">Pricing</a>
          </nav>

          <button
            onClick={onLaunchConsole}
            className="shadcn-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
          >
            Open Workstation <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* SPECIMEN 1 + 3 HYBRID: Scroll-Driven Exploded 3D Optical Engine Hero */}
      <div ref={heroWrapRef} className="relative h-[220vh] swiss-grid border-b border-zinc-200">
        <div className="sticky top-16 h-[calc(100vh-4rem)] max-w-7xl mx-auto px-6 flex flex-col justify-between py-10 overflow-hidden">
          {/* Registration Crosshairs (Specimen 3) */}
          <div className="flex items-center justify-between font-mono-tech text-[11px] text-zinc-400">
            <span>+ 01 / LOCAL SIGNAL INTELLIGENCE</span>
            <span className="emerald-pill rounded-full px-2.5 py-0.5 text-[11px] font-medium inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Scroll to explode optical engine ({Math.round(scrollProgress * 100)}%)
            </span>
          </div>

          {/* Monumental Typography + Overlapping 3D Exploded Engine */}
          <div className="relative grid grid-cols-1 lg:grid-cols-12 items-center gap-6 my-auto">
            <div className="lg:col-span-7 z-10 pointer-events-none select-none">
              <h1 className="text-[clamp(3.2rem,8.5vw,7.4rem)] font-bold tracking-[-0.045em] leading-[0.88] text-zinc-950">
                SIGNAL TO
                <br />
                REVENUE
              </h1>
              <p className="mt-6 text-sm sm:text-base text-zinc-600 max-w-md leading-relaxed pointer-events-auto">
                Own your entire B2B pipeline engine locally. Live hiring signals, verified decision-maker mailboxes,
                and humanized outreach—running quietly on your workstation with zero cloud rent.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3 pointer-events-auto">
                <button
                  onClick={onLaunchConsole}
                  className="shadcn-btn-primary px-5 py-2.5 text-xs inline-flex items-center gap-2"
                >
                  Launch Desktop Console <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <a href="#pricing" className="shadcn-btn-outline px-5 py-2.5 text-xs">
                  View Workstation License
                </a>
              </div>
            </div>

            {/* 6-Part Sculta GLB + Three.js Scroll-Exploded Optical Assembly */}
            <div className="lg:col-span-5 h-[360px] lg:h-[460px] relative">
              <ExplodedOpticalEngine progress={scrollProgress} />
              <div className="absolute bottom-2 right-2 bg-white/90 backdrop-blur border border-zinc-200 rounded-lg px-3.5 py-2.5 max-w-xs shadow-sm">
                <div className="font-mono-tech text-[10px] text-emerald-700 font-medium">
                  STAGE {stageLabels[activeStage].num} · {stageLabels[activeStage].title.toUpperCase()}
                </div>
                <p className="text-xs text-zinc-600 mt-1 leading-snug">{stageLabels[activeStage].desc}</p>
              </div>
            </div>
          </div>

          {/* Specimen 3 Razor-Sharp Bottom Ticker Strip */}
          <div className="border-t border-zinc-200 pt-4 flex flex-wrap items-center justify-between gap-4 font-mono-tech text-[11px] text-zinc-500">
            <div className="flex flex-wrap items-center gap-6">
              <span className={activeStage === 0 ? "text-zinc-950 font-semibold" : ""}>01 Signal Radar</span>
              <span className={activeStage === 1 ? "text-zinc-950 font-semibold" : ""}>02 Verified Contacts</span>
              <span className={activeStage === 2 ? "text-zinc-950 font-semibold" : ""}>03 Human Outbox</span>
              <span>Local Encrypted Vault</span>
            </div>
            <span>macOS · Windows · Linux · 2 Hardware Seats</span>
          </div>
        </div>
      </div>

      {/* SECTION 2: Three-Step Architectural Flow */}
      <section id="workflow" className="max-w-7xl mx-auto px-6 py-24 border-b border-zinc-200">
        <div className="max-w-2xl">
          <div className="font-mono-tech text-[11px] text-zinc-400">02 / HOW IT WORKS</div>
          <h2 className="font-serif-editorial text-4xl sm:text-5xl tracking-tight text-zinc-950 mt-3 leading-[1.08]">
            From live buying signal to booked call in three deliberate steps.
          </h2>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="border-t border-zinc-200 pt-6 space-y-4">
            <div className="font-mono-tech text-xs text-zinc-400">01</div>
            <h3 className="font-semibold text-base">Signal Radar</h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Continuously scans active hiring openings, expansion triggers, and optional local business directories to
              isolate accounts spending budget right now.
            </p>
            <div className="shadcn-card p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between font-mono-tech text-[10px] text-zinc-500">
                <span>LIVE INTENT</span>
                <span className="text-emerald-600">● ACTIVE</span>
              </div>
              <div className="border-t border-zinc-100 pt-2">
                <div className="font-medium text-zinc-950">VP Engineering · FinStack Systems</div>
                <div className="text-zinc-500 text-[11px]">2 Senior React/Python roles · 3d ago</div>
              </div>
            </div>
          </div>

          <div className="border-t border-zinc-200 pt-6 space-y-4">
            <div className="font-mono-tech text-xs text-zinc-400">02</div>
            <h3 className="font-semibold text-base">Verified Decision Makers</h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Maps exact leadership stakeholders, verifies direct work emails with catch-all protection, and scores
              every prospect 0–100 against your Target ICP.
            </p>
            <div className="shadcn-card p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">David Morales</span>
                <span className="emerald-pill rounded-full px-2 py-0.5 font-mono-tech text-[10px]">ICP 94</span>
              </div>
              <div className="text-zinc-500 text-[11px]">david.morales@finstacksystems.com</div>
              <div className="flex gap-1.5">
                <span className="emerald-pill rounded px-2 py-0.5 font-mono-tech text-[10px]">✓ VERIFIED</span>
                <span className="border border-zinc-200 rounded px-2 py-0.5 font-mono-tech text-[10px] text-zinc-600">
                  SPF + DMARC PASS
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-zinc-200 pt-6 space-y-4">
            <div className="font-mono-tech text-xs text-zinc-400">03</div>
            <h3 className="font-semibold text-base">Human Approval Outbox</h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Drafts plain-text outreach backed by real company context, blocks AI clichés automatically, and waits for
              your one-click approval before dripping.
            </p>
            <div className="shadcn-card p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] text-zinc-500">HUMAN SCORE</span>
                <span className="emerald-pill rounded px-2 py-0.5 font-mono-tech text-[10px]">94/100 PASS</span>
              </div>
              <p className="text-zinc-600 text-[11px] leading-relaxed">
                &ldquo;David — saw FinStack opened two Senior React/Python roles right after your billing migration
                post...&rdquo;
              </p>
              <div className="shadcn-btn-primary text-center py-1.5 text-[11px]">Approve &amp; Queue Drip →</div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: Local Workday Sovereignty */}
      <section id="workday" className="bg-[#FAFAFB] border-b border-zinc-200">
        <div className="max-w-7xl mx-auto px-6 py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="font-mono-tech text-[11px] text-zinc-400">03 / LOCAL WORKDAY SOVEREIGNTY</div>
            <h2 className="font-serif-editorial text-4xl sm:text-5xl tracking-tight text-zinc-950 leading-[1.06]">
              Runs on your workday.
              <br />
              Never your reputation.
            </h2>
            <ul className="space-y-3.5 text-sm text-zinc-600 pt-2">
              {[
                "Runs quietly in your System Tray during normal work hours — no 24/7 server required.",
                "Executes from your clean home or office IP for safer outreach and higher inbox placement.",
                "Encrypted Local Vault keeps every prospect, draft, and credential strictly on your hardware.",
                "Connects to your existing Claude, ChatGPT, or Gemini plan — zero mandatory AI API bills.",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="shadcn-card p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="font-semibold text-xs">KOVA System Tray</span>
                </div>
                <span className="font-mono-tech text-[11px] text-zinc-500">09:15 AM · WORKDAY ACTIVE</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-[#FAFAFB] border border-zinc-200 p-3.5">
                  <div className="font-mono-tech text-[10px] text-zinc-500">MORNING OUTBOX</div>
                  <div className="text-2xl font-semibold mt-1 tabular-nums">14 drafts</div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">Ready for 5-min approval</div>
                </div>
                <div className="rounded-lg bg-[#FAFAFB] border border-zinc-200 p-3.5">
                  <div className="font-mono-tech text-[10px] text-zinc-500">INBOX WATCHER</div>
                  <div className="text-2xl font-semibold mt-1 tabular-nums">2 replies</div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">Follow-ups auto-stopped</div>
                </div>
              </div>
              <div className="rounded-lg border border-zinc-200 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-zinc-600 inline-flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-emerald-600" /> Domain Shield · SPF + DMARC Pass
                </span>
                <span className="font-mono-tech text-[11px] text-zinc-950 font-medium">98.4% Deliverability</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: High-Ticket Pricing & Minimal Footer */}
      <section id="pricing" className="max-w-5xl mx-auto px-6 py-24">
        <div className="text-center max-w-2xl mx-auto">
          <div className="font-mono-tech text-[11px] text-zinc-400">04 / PRICING &amp; LICENSING</div>
          <h2 className="font-serif-editorial text-4xl sm:text-5xl tracking-tight text-zinc-950 mt-3 leading-[1.06]">
            Own your pipeline engine.
            <br />
            Stop renting leads.
          </h2>
          <p className="text-sm text-zinc-600 mt-3">
            Permanent local workstation ownership or hands-free 24/7 isolated cloud execution.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="shadcn-card p-8 flex flex-col justify-between border-zinc-950">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[11px] text-zinc-500">01 / WORKSTATION</span>
                <span className="emerald-pill rounded-full px-2.5 py-0.5 font-mono-tech text-[10px]">
                  HARDWARE-BOUND · 2 SEATS
                </span>
              </div>
              <h3 className="text-lg font-semibold mt-3">KOVA Workstation License</h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-bold tracking-tight tabular-nums">$1,499</span>
                <span className="text-xs text-zinc-500">one-time</span>
              </div>
              <ul className="mt-6 space-y-2.5 text-xs text-zinc-600">
                {[
                  "Full Desktop Workstation (Windows, macOS, Linux)",
                  "LinkedIn Dual-Mode + Direct SMTP & Composio OAuth",
                  "Unlimited Local Vault + Automated WAL Snapshots",
                  "1-Year Signed OTA Updates Included",
                  "Zero Monthly SaaS or Per-Lead Credits",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              onClick={onLaunchConsole}
              className="shadcn-btn-primary w-full mt-8 py-2.5 text-xs inline-flex items-center justify-center gap-2"
            >
              Activate or Launch Workstation <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="shadcn-card p-8 flex flex-col justify-between bg-[#FAFAFB]">
            <div>
              <span className="font-mono-tech text-[11px] text-zinc-500">02 / MANAGED CLOUD</span>
              <h3 className="text-lg font-semibold mt-3">Managed Cloud Concierge</h3>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-4xl font-bold tracking-tight tabular-nums">$800</span>
                <span className="text-xs text-zinc-500">/ month</span>
              </div>
              <ul className="mt-6 space-y-2.5 text-xs text-zinc-600">
                {[
                  "Dedicated 24/7 Isolated Cloud Box + Static IP",
                  "Done-For-You Domain Warmup & Deliverability Setup",
                  "Private /mcp Endpoint for Your Team's AI Assistants",
                  "Priority Concierge Onboarding & ICP Tuning",
                  "Managed Automated Updates & Monitoring",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              onClick={onLaunchConsole}
              className="shadcn-btn-outline w-full mt-8 py-2.5 text-xs"
            >
              Open Live Demo Console
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-2 font-semibold text-zinc-950">
            <span>KOVA</span>
            <span className="font-mono-tech font-normal text-zinc-400">· Local Signal Intelligence</span>
          </div>
          <div className="font-mono-tech text-[11px]">© 2026 KOVA Workstation · All rights reserved</div>
        </div>
      </footer>
    </div>
  );
}
