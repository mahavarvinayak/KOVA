import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Check, CheckCircle2, Lock, ShieldCheck, Terminal, X } from "lucide-react";
import {
  AsciiSignalMatrix,
  KineticHeading,
  RevealSection,
  ScrollScrubStatement,
} from "../components/MotionPrimitives";

gsap.registerPlugin(ScrollTrigger);

interface LandingPageProps {
  onLaunchConsole: () => void;
  onNavigate: (to: string) => void;
}

const STAGES = [
  {
    index: "01",
    title: "Detect hiring and funding triggers",
    summary:
      "Monitors public hiring velocity, technical team expansion, and fresh announcements directly from your local machine.",
    detail: "Runs silently inside your desktop runtime on your schedule without remote scrapers.",
    code: "trigger.scan(scope='icp_filters', mode='local')",
  },
  {
    index: "02",
    title: "Verify MX and live inbox reachability",
    summary:
      "Checks domain MX records, SPF/DMARC posture, and real mailbox availability before a contact enters your queue.",
    detail: "Quarantines catch-all domains automatically so your primary sender reputation stays intact.",
    code: "dns.probe(mx=True, spf=True, bounce_shield=True)",
  },
  {
    index: "03",
    title: "Seal in AES-256 local vault",
    summary:
      "Every signal, contact record, and reply thread stays encrypted on your own SSD rather than a third-party database.",
    detail: "Portable encrypted vault snapshots let you back up or transfer between your two licensed machines.",
    code: "vault.commit(cipher='AES-256-GCM', host='127.0.0.1')",
  },
  {
    index: "04",
    title: "Send plain text with reply auto-stop",
    summary:
      "Human-reviewed outreach runs at randomized workday pacing through your own inbox and stops immediately on any reply.",
    detail: "Built-in phrase hygiene flags generic phrasing live so every note reads like an engineer wrote it.",
    code: "outbox.dispatch(format='plain_text', stop_on_reply=True)",
  },
];

const PREVIEW_PANES = [
  {
    id: "signals",
    label: "Live signal intake",
    headline: "Verified buying intent ranked against your service offer",
    rows: [
      { company: "Northbeam Systems", trigger: "Added 4 senior backend roles", score: "96%", status: "MX verified" },
      { company: "Vantage Industrial", trigger: "Opened Series A expansion desk", score: "93%", status: "MX verified" },
      { company: "Kestrel Robotics", trigger: "Migrated CI stack to distributed", score: "91%", status: "Catch-all held" },
    ],
  },
  {
    id: "outbox",
    label: "Anti-slop composer",
    headline: "Real-time cliché detection before anything leaves your inbox",
    rows: [
      { company: "Plain-text envelope", trigger: "Zero HTML trackers or pixels", score: "99/100", status: "Clean" },
      { company: "Phrase filter", trigger: "No filler openings or hype claims", score: "0 flags", status: "Passed" },
      { company: "Reply kill-switch", trigger: "Halts sequence within seconds", score: "Active", status: "Armed" },
    ],
  },
  {
    id: "workday",
    label: "Workday tray cadence",
    headline: "Paces sends smoothly between 9 AM and 6 PM on your laptop",
    rows: [
      { company: "Active window", trigger: "Mon to Fri · 09:00 – 18:00 local", score: "42/60", status: "Running" },
      { company: "Sleep protection", trigger: "Pauses immediately on lid close", score: "Enabled", status: "Safe" },
      { company: "Session boundary", trigger: "All tokens bound to localhost", score: "0 bytes out", status: "Isolated" },
    ],
  },
];

export function LandingPage({ onLaunchConsole, onNavigate }: LandingPageProps) {
  const [activeStage, setActiveStage] = useState(0);
  const [previewTab, setPreviewTab] = useState(0);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [localAck, setLocalAck] = useState(false);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [orderDone, setOrderDone] = useState(false);

  const stageSectionRef = useRef<HTMLDivElement | null>(null);
  const pipelineSvgRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    const el = stageSectionRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: "top 28%",
        end: "bottom 65%",
        scrub: true,
        onUpdate: (self) => {
          const idx = Math.min(STAGES.length - 1, Math.floor(self.progress * STAGES.length));
          setActiveStage(idx);
        },
      });

      if (pipelineSvgRef.current) {
        const len = pipelineSvgRef.current.getTotalLength();
        gsap.set(pipelineSvgRef.current, { strokeDasharray: len, strokeDashoffset: len });
        gsap.to(pipelineSvgRef.current, {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top 65%",
            end: "bottom 75%",
            scrub: 0.6,
          },
        });
      }
    }, el);

    return () => ctx.revert();
  }, []);

  const currentPreview = PREVIEW_PANES[previewTab];

  return (
    <div className="pb-12">
      {/* CHAPTER 1: ARCHITECTURAL EDITORIAL HERO */}
      <section className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-8 pb-20 lg:pt-14 lg:pb-28">
        <div className="border border-[#0B0F12]/10 tide-glass rounded-[20px] overflow-hidden">
          {/* Top hairline specification strip */}
          <div className="border-b border-[#0B0F12]/8 px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#435058]">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-[#047857]" />
              <span className="font-mono-tech">v3.2 Desktop Workstation · macOS & Windows</span>
            </div>
            <span className="font-mono-tech text-[#7C8B94]">Perpetual local license · 2 device seats</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left 7 columns: Kinetic typography + core promise */}
            <div className="lg:col-span-7 p-7 sm:p-11 lg:p-14 flex flex-col justify-between gap-10 border-b lg:border-b-0 lg:border-r border-[#0B0F12]/8">
              <div className="space-y-6">
                <KineticHeading
                  lines={[
                    "B2B buying signals",
                    "and outreach that never",
                    "leave your desk",
                  ]}
                  className="font-display-tide text-[40px] sm:text-[54px] lg:text-[64px] font-medium leading-[1.03] text-[#0B0F12]"
                />
                <p className="text-[16px] sm:text-[18px] leading-[1.6] text-[#435058] max-w-xl">
                  Detect hiring shifts, verify live MX reachability, and send disciplined plain-text outreach directly from your own laptop without cloud subscriptions.
                </p>
              </div>

              <div className="space-y-8">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => setCheckoutOpen(true)}
                    className="rounded-full bg-[#0B0F12] px-6 py-3.5 text-[14px] font-medium text-[#F5F7F6] hover:bg-[#192127] transition-colors cursor-pointer"
                  >
                    Buy perpetual license — $1,499
                  </button>
                  <button
                    onClick={onLaunchConsole}
                    className="rounded-full border border-[#0B0F12]/16 bg-white/75 px-6 py-3.5 text-[14px] font-medium text-[#0B0F12] hover:bg-white transition-colors cursor-pointer"
                  >
                    Launch workstation
                  </button>
                </div>

                {/* Hairline metric ledger */}
                <div className="grid grid-cols-3 border-t border-[#0B0F12]/10 pt-6 gap-4">
                  <div>
                    <div className="font-mono-tech text-[22px] sm:text-[26px] font-semibold text-[#0B0F12]">$1,499</div>
                    <div className="text-[12px] text-[#435058] mt-1">One-time payment</div>
                  </div>
                  <div>
                    <div className="font-mono-tech text-[22px] sm:text-[26px] font-semibold text-[#047857]">2 seats</div>
                    <div className="text-[12px] text-[#435058] mt-1">Offline hardware keys</div>
                  </div>
                  <div>
                    <div className="font-mono-tech text-[22px] sm:text-[26px] font-semibold text-[#0B0F12]">0 cloud</div>
                    <div className="text-[12px] text-[#435058] mt-1">No remote servers</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 columns: Editorial Telemetry Frame & Refined ASCII Matrix */}
            <div className="lg:col-span-5 bg-white/55 p-6 sm:p-9 flex flex-col justify-between gap-6 mineral-grid">
              <div className="rounded-[14px] border border-[#0B0F12]/10 bg-white/90 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#0B0F12]/8 pb-3">
                  <span className="text-[13px] font-medium text-[#0B0F12]">Local engine state</span>
                  <span className="font-mono-tech text-[11px] text-[#047857]">Active · Workday</span>
                </div>

                <AsciiSignalMatrix variant="pipeline" />
              </div>

              {/* Clean interactive snapshot tile */}
              <div className="rounded-[14px] border border-[#0B0F12]/10 bg-white/92 p-5 space-y-3">
                <div className="flex items-center justify-between text-[12px] text-[#435058]">
                  <span>Latest verified contact</span>
                  <span className="font-mono-tech text-[#047857]">SPF · DKIM · MX ok</span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <div>
                    <div className="font-display-tide text-[16px] font-medium text-[#0B0F12]">David Morales</div>
                    <div className="text-[13px] text-[#435058]">VP Engineering · Finstack Systems</div>
                  </div>
                  <span className="rounded-md bg-[#047857]/10 px-2.5 py-1 font-mono-tech text-[12px] font-medium text-[#047857]">
                    94 match
                  </span>
                </div>
                <div className="border-t border-[#0B0F12]/8 pt-3 text-[12px] text-[#435058]">
                  Signal: Opened 5 senior platform engineering positions this week
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CHAPTER 2: PINNED 01-04 SCROLLYTELING ARCHITECTURE */}
      <section ref={stageSectionRef} className="mx-auto max-w-[1280px] px-5 sm:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Sticky left narrative column */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <div className="font-mono-tech text-[12px] text-[#047857]">Execution flow</div>
            <KineticHeading
              lines={["Four quiet stages", "from raw trigger to", "direct conversation"]}
              as="h2"
              triggerOnScroll
              className="font-display-tide text-[34px] sm:text-[44px] font-medium leading-[1.08] text-[#0B0F12]"
            />
            <p className="text-[15px] leading-relaxed text-[#435058]">
              Instead of uploading spreadsheets to shared SaaS queues, every stage executes inside isolated runtimes bound to your workstation.
            </p>

            {/* Self-drawing architectural SVG flow */}
            <div className="rounded-[14px] border border-[#0B0F12]/10 bg-white/75 p-5 space-y-3">
              <svg viewBox="0 0 360 56" className="w-full h-14 overflow-visible" aria-hidden="true">
                <path
                  d="M 16 28 L 344 28"
                  fill="none"
                  stroke="rgba(11,15,18,0.12)"
                  strokeWidth="1.5"
                />
                <path
                  ref={pipelineSvgRef}
                  d="M 16 28 C 75 6, 135 50, 180 28 C 225 6, 285 50, 344 28"
                  fill="none"
                  stroke="#047857"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {[16, 125, 235, 344].map((cx, i) => (
                  <circle
                    key={cx}
                    cx={cx}
                    cy={28}
                    r={activeStage === i ? 6 : 4}
                    fill={i <= activeStage ? "#047857" : "#F5F7F6"}
                    stroke="#047857"
                    strokeWidth="2"
                  />
                ))}
              </svg>
              <div className="flex items-center justify-between font-mono-tech text-[11px] text-[#435058]">
                <span>Active step: 0{activeStage + 1} / 04</span>
                <span>{STAGES[activeStage].code.split("(")[0]}</span>
              </div>
            </div>
          </div>

          {/* Right stacked hairline chapters */}
          <div className="lg:col-span-7 space-y-5">
            {STAGES.map((stage, i) => {
              const isCurrent = i === activeStage;
              return (
                <div
                  key={stage.index}
                  onClick={() => setActiveStage(i)}
                  className={`rounded-[16px] border p-7 sm:p-8 transition-colors cursor-pointer ${
                    isCurrent
                      ? "bg-white/95 border-[#0B0F12]/25 shadow-sm"
                      : "bg-white/55 border-[#0B0F12]/8 hover:bg-white/80"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono-tech text-[12px] px-2.5 py-0.5 rounded-md ${
                            isCurrent
                              ? "bg-[#047857] text-white"
                              : "bg-[#0B0F12]/6 text-[#435058]"
                          }`}
                        >
                          {stage.index}
                        </span>
                        <h3 className="font-display-tide text-[20px] sm:text-[22px] font-medium text-[#0B0F12]">
                          {stage.title}
                        </h3>
                      </div>
                      <p className="text-[14px] sm:text-[15px] leading-relaxed text-[#435058]">
                        {stage.summary}
                      </p>
                      <p className="text-[13px] text-[#7C8B94]">{stage.detail}</p>
                    </div>
                  </div>
                  <div className="mt-5 border-t border-[#0B0F12]/8 pt-3 font-mono-tech text-[12px] text-[#047857]">
                    {stage.code}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CHAPTER 3: SCROLL-SCRUBBED STATEMENT & LIVE WORKSTATION PREVIEW */}
      <section className="mx-auto max-w-[1280px] px-5 sm:px-8 py-16 lg:py-24 space-y-12">
        <ScrollScrubStatement
          text="Software you purchase once, running quietly on hardware you already own"
          className="font-display-tide text-[34px] sm:text-[48px] lg:text-[56px] font-medium leading-[1.06] text-[#0B0F12] max-w-4xl"
        />

        <RevealSection className="tide-glass rounded-[20px] border border-[#0B0F12]/10 overflow-hidden">
          {/* Interactive workstation showcase tabs */}
          <div className="border-b border-[#0B0F12]/8 px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {PREVIEW_PANES.map((pane, idx) => (
                <button
                  key={pane.id}
                  onClick={() => setPreviewTab(idx)}
                  className={`rounded-full px-4 py-1.5 text-[13px] transition-colors cursor-pointer ${
                    previewTab === idx
                      ? "bg-[#0B0F12] text-[#F5F7F6] font-medium"
                      : "text-[#435058] hover:text-[#0B0F12] hover:bg-[#0B0F12]/5"
                  }`}
                >
                  {pane.label}
                </button>
              ))}
            </div>
            <button
              onClick={onLaunchConsole}
              className="text-[13px] font-medium text-[#047857] hover:text-[#0B0F12] transition-colors cursor-pointer"
            >
              Open full workstation
            </button>
          </div>

          <div className="p-6 sm:p-10 space-y-8 bg-white/55">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h3 className="font-display-tide text-[24px] sm:text-[28px] font-medium text-[#0B0F12] max-w-2xl">
                {currentPreview.headline}
              </h3>
              <span className="font-mono-tech text-[12px] text-[#7C8B94]">127.0.0.1:8742</span>
            </div>

            <div className="divide-y divide-[#0B0F12]/8 border-y border-[#0B0F12]/10">
              {currentPreview.rows.map((row) => (
                <div
                  key={row.company}
                  className="py-4 grid grid-cols-1 sm:grid-cols-12 items-center gap-3 text-[14px]"
                >
                  <div className="sm:col-span-4 font-medium text-[#0B0F12]">{row.company}</div>
                  <div className="sm:col-span-5 text-[#435058]">{row.trigger}</div>
                  <div className="sm:col-span-1 font-mono-tech text-[#0B0F12]">{row.score}</div>
                  <div className="sm:col-span-2 sm:text-right">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#047857]/10 px-2.5 py-0.5 font-mono-tech text-[11px] text-[#047857]">
                      <CheckCircle2 className="w-3 h-3" />
                      {row.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>
      </section>

      {/* CHAPTER 4: DEEP ABYSSAL OBSIDIAN LOCAL BOUNDARY SECTION */}
      <section className="mx-auto max-w-[1280px] px-5 sm:px-8 py-12">
        <RevealSection className="tide-dark-panel rounded-[22px] border border-white/10 p-8 sm:p-12 lg:p-16 text-[#F5F7F6]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1 font-mono-tech text-[12px] text-[#10B981]">
                <Lock className="w-3.5 h-3.5" />
                Zero cloud tenancy
              </div>
              <KineticHeading
                lines={["Built strictly for", "your desk, never", "a remote VPS"]}
                as="h2"
                triggerOnScroll
                className="font-display-tide text-[34px] sm:text-[44px] font-medium leading-[1.06] text-white"
              />
              <p className="text-[15px] leading-relaxed text-slate-300">
                KOVA cannot be deployed to shared cloud workers or third-party servers. It runs quietly in your macOS menu bar or Windows system tray during workday hours and pauses automatically when you close your laptop.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="rounded-xl border border-white/10 bg-white/4 p-4">
                  <div className="font-mono-tech text-[13px] text-white">AES-256 local vault</div>
                  <div className="text-[12px] text-slate-400 mt-1">
                    Leads, sessions, and sequences stay on your encrypted drive.
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/4 p-4">
                  <div className="font-mono-tech text-[13px] text-white">Offline Ed25519 key</div>
                  <div className="text-[12px] text-slate-400 mt-1">
                    No recurring license phone-home checks or remote kill switches.
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-[16px] border border-white/12 bg-black/45 p-6 sm:p-7">
              <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4 text-[12px] text-slate-400 font-mono-tech">
                <span>Architecture boundary verification</span>
                <span className="text-[#10B981]">100% localhost</span>
              </div>
              <AsciiSignalMatrix variant="boundary" dark />
            </div>
          </div>
        </RevealSection>
      </section>

      {/* CHAPTER 5: SINGLE PERPETUAL LOCAL LICENSE ($1,499) */}
      <section id="license" className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-16 pb-10">
        <RevealSection className="mx-auto max-w-3xl tide-glass rounded-[22px] border border-[#0B0F12]/12 p-8 sm:p-12">
          <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[#0B0F12]/10 pb-8">
            <div className="space-y-2">
              <div className="font-mono-tech text-[12px] text-[#047857]">Perpetual local software</div>
              <h2 className="font-display-tide text-[32px] sm:text-[38px] font-medium text-[#0B0F12]">
                KOVA Desktop Workstation
              </h2>
              <p className="text-[14px] text-[#435058]">
                Single payment. No monthly seat fees, no cloud markups, no usage tiers.
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="font-mono-tech text-[42px] font-semibold tracking-tight text-[#0B0F12]">
                $1,499
              </div>
              <div className="font-mono-tech text-[12px] text-[#7C8B94]">One-time · 2 device seats</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-8 text-[14px] text-[#0B0F12]">
            {[
              "macOS Apple Silicon/Intel & Windows 11 builds",
              "2 personal hardware-bound license seats",
              "All 9 local signal, MX & inbox modules included",
              "AES-256 local vault with 1-click snapshot backup",
              "Live Anti-Slop gate & automated reply stop",
              "Signed local OTA updates with pre-update backup",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#0B0F12]/10 pt-7">
            <div className="flex items-center gap-3 text-[13px] text-[#435058]">
              <ShieldCheck className="w-4 h-4 text-[#047857]" />
              <span>Includes SHA-256 verified offline installers</span>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate("/download")}
                className="rounded-full border border-[#0B0F12]/16 px-5 py-2.5 text-[13px] font-medium text-[#0B0F12] hover:bg-white cursor-pointer"
              >
                View system specs
              </button>
              <button
                onClick={() => setCheckoutOpen(true)}
                className="rounded-full bg-[#0B0F12] px-6 py-2.5 text-[13px] font-medium text-[#F5F7F6] hover:bg-[#192127] cursor-pointer"
              >
                Buy license — $1,499
              </button>
            </div>
          </div>
        </RevealSection>
      </section>

      {/* DIRECT CHECKOUT MODAL WITH MANDATORY LOCAL CONFIRMATION */}
      {checkoutOpen && (
        <div
          onClick={() => setCheckoutOpen(false)}
          className="fixed inset-0 z-50 bg-[#0B0F12]/35 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[18px] border border-[#0B0F12]/12 bg-white p-7 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#0B0F12]/8 pb-4">
              <div>
                <h3 className="font-display-tide text-[20px] font-medium text-[#0B0F12]">
                  Perpetual Workstation License
                </h3>
                <p className="font-mono-tech text-[12px] text-[#047857] mt-0.5">
                  $1,499 one-time · 2 device seats
                </p>
              </div>
              <button
                onClick={() => setCheckoutOpen(false)}
                aria-label="Close checkout"
                className="text-[#7C8B94] hover:text-[#0B0F12] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {orderDone ? (
              <div className="space-y-4 py-2">
                <div className="rounded-xl border border-[#047857]/20 bg-[#047857]/6 p-4 text-[13px] text-[#0B0F12] space-y-1.5">
                  <div className="font-medium text-[#047857] flex items-center gap-2">
                    <Terminal className="w-4 h-4" />
                    License reservation ready
                  </div>
                  <p className="text-[#435058]">
                    Installer links and your Ed25519 2-seat key template are prepared for {buyerEmail}.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => {
                      setCheckoutOpen(false);
                      onNavigate("/download");
                    }}
                    className="rounded-full border border-[#0B0F12]/15 px-4 py-2 text-[13px] font-medium cursor-pointer"
                  >
                    Go to downloads
                  </button>
                  <button
                    onClick={() => {
                      setCheckoutOpen(false);
                      onLaunchConsole();
                    }}
                    className="rounded-full bg-[#0B0F12] text-white px-5 py-2 text-[13px] font-medium cursor-pointer"
                  >
                    Launch workstation
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!localAck || !buyerEmail.trim()) return;
                  setOrderDone(true);
                }}
                className="space-y-4"
              >
                <div className="space-y-1.5">
                  <label className="text-[12px] font-medium text-[#0B0F12]">
                    Delivery email for installers and Ed25519 key
                  </label>
                  <input
                    type="email"
                    required
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    placeholder="operator@company.com"
                    className="w-full rounded-[10px] border border-[#0B0F12]/15 bg-[#F5F7F6] px-3.5 py-2.5 text-[14px] text-[#0B0F12] focus:outline-none focus:border-[#047857]"
                  />
                </div>

                <label className="flex items-start gap-2.5 rounded-[10px] border border-[#0B0F12]/10 bg-[#F5F7F6] p-3 text-[13px] text-[#435058] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={localAck}
                    onChange={(e) => setLocalAck(e.target.checked)}
                    className="mt-1 accent-[#047857]"
                  />
                  <span>I understand KOVA runs locally on my Mac or Windows computer</span>
                </label>

                <button
                  type="submit"
                  disabled={!localAck || !buyerEmail.trim()}
                  className="w-full rounded-full bg-[#0B0F12] py-3 text-[14px] font-medium text-white hover:bg-[#192127] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  Continue to local key issuance — $1,499
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
