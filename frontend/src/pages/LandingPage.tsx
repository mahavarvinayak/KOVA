import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Check, Laptop, Lock, Mail, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { RollingGlassSphere, SphereTargetState } from "../components/RollingGlassSphere";

gsap.registerPlugin(ScrollTrigger);

interface Props {
  onLaunchConsole: () => void;
  onNavigate: (to: string) => void;
}

const STAGES = [
  {
    step: "01",
    title: "Detect hiring and funding triggers",
    detail: "Monitors public role openings, leadership shifts, and expansion signals across target accounts on schedule.",
  },
  {
    step: "02",
    title: "Verify MX and live inbox reachability",
    detail: "Validates DNS records, sender health, and mailbox deliverability before any prospect enters your active queue.",
  },
  {
    step: "03",
    title: "Store in AES-256 local vault",
    detail: "Every company profile, proof hook, and draft lives encrypted on your own SSD inside your user folder.",
  },
  {
    step: "04",
    title: "Send human-paced plain text with auto-stop on reply",
    detail: "Dispatches spaced plain-text threads through your own inbox and halts follow-ups the moment a reply arrives.",
  },
];

export function LandingPage({ onLaunchConsole, onNavigate }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const stagesRef = useRef<HTMLElement | null>(null);
  const workstationRef = useRef<HTMLElement | null>(null);
  const localRef = useRef<HTMLElement | null>(null);
  const pricingRef = useRef<HTMLElement | null>(null);

  const sphereTargetRef = useRef<SphereTargetState>({
    x: 2.3,
    y: -0.25,
    z: 0,
    scale: 1.15,
    rollX: 0.1,
    rollZ: 0.05,
    opacity: 0.96,
  });

  const [activeStage, setActiveStage] = useState(0);
  const [workstationRaise, setWorkstationRaise] = useState(0);
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [checkoutOs, setCheckoutOs] = useState<"macos" | "windows">("macos");
  const [localConfirmed, setLocalConfirmed] = useState(false);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
    });
    lenis.on("scroll", ScrollTrigger.update);

    const tickerFn = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      // Chapter 2 (20%–45%): Roll smoothly from right to left across hairline stage track
      if (stagesRef.current) {
        ScrollTrigger.create({
          trigger: stagesRef.current,
          start: "top 75%",
          end: "bottom 40%",
          scrub: true,
          onUpdate: (self) => {
            const p = self.progress;
            sphereTargetRef.current = {
              x: 2.5 - p * 5.0,
              y: -0.1 + Math.sin(p * Math.PI) * 0.25,
              z: -0.35,
              scale: 1.05,
              rollX: 0.2 + p * 2.4,
              rollZ: p * 3.1,
              opacity: 0.95,
            };
            const idx = Math.min(3, Math.floor(p * 4));
            setActiveStage(idx);
          },
        });
      }

      // Chapter 3 (45%–70%): Settle bottom-right while macOS Workstation preview rises cleanly
      if (workstationRef.current) {
        ScrollTrigger.create({
          trigger: workstationRef.current,
          start: "top 80%",
          end: "bottom 50%",
          scrub: true,
          onUpdate: (self) => {
            const p = self.progress;
            sphereTargetRef.current = {
              x: -2.4 + p * 5.05,
              y: -0.2 - p * 0.95,
              z: -0.2,
              scale: 1.0 - p * 0.28,
              rollX: 2.6 + p * 1.4,
              rollZ: 3.1 - p * 1.8,
              opacity: 0.9,
            };
            setWorkstationRaise(p);
          },
        });
      }

      // Chapter 4 (70%–85%): Center inside Local Transparency architectural diagram
      if (localRef.current) {
        ScrollTrigger.create({
          trigger: localRef.current,
          start: "top 78%",
          end: "bottom 55%",
          scrub: true,
          onUpdate: (self) => {
            const p = self.progress;
            sphereTargetRef.current = {
              x: 2.65 * (1 - p),
              y: -1.15 * (1 - p) + 0.05 * p,
              z: -0.4,
              scale: 0.72 + p * 0.24,
              rollX: 4.0 + p * 0.9,
              rollZ: 1.3 - p * 1.3,
              opacity: 0.88,
            };
          },
        });
      }

      // Chapter 5 (85%–100%): Glide gently behind the Perpetual Ownership card
      if (pricingRef.current) {
        ScrollTrigger.create({
          trigger: pricingRef.current,
          start: "top 82%",
          end: "bottom 70%",
          scrub: true,
          onUpdate: (self) => {
            const p = self.progress;
            sphereTargetRef.current = {
              x: -1.9 * p,
              y: 0.05 + p * 0.12,
              z: -0.5,
              scale: 0.92 - p * 0.08,
              rollX: 4.9 + p * 0.8,
              rollZ: -p * 1.2,
              opacity: 0.82,
            };
          },
        });
      }

      // Reset smoothly when scrolled back into Hero Chapter 1
      if (heroRef.current) {
        ScrollTrigger.create({
          trigger: heroRef.current,
          start: "top top",
          end: "bottom 60%",
          scrub: true,
          onUpdate: (self) => {
            if (self.progress < 0.85) {
              const p = self.progress;
              sphereTargetRef.current = {
                x: 2.3 - p * 0.2,
                y: -0.25 + p * 0.1,
                z: 0,
                scale: 1.15 - p * 0.08,
                rollX: 0.1 + p * 0.3,
                rollZ: 0.05,
                opacity: 0.96,
              };
            }
          },
        });
      }
    }, rootRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tickerFn);
      lenis.destroy();
    };
  }, []);

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!localConfirmed || !checkoutEmail.trim()) return;
    setOrderNotice(
      `Checkout reservation ready for ${checkoutEmail.trim()} (${
        checkoutOs === "macos" ? "macOS Universal .dmg" : "Windows 11 64-bit .exe"
      }) — 2 personal device seats issued upon payment confirmation.`
    );
  };

  return (
    <div ref={rootRef} className="relative">
      {/* Fixed Transparent Full-Viewport Rolling Optical Glass Sphere Layer */}
      <RollingGlassSphere targetRef={sphereTargetRef} />

      {/* Chapter 1 (0%–20%): Hero */}
      <section ref={heroRef} className="relative z-10 min-h-[88vh] flex items-center px-4 sm:px-6">
        <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center py-12">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full liquid-glass-pill px-3.5 py-1.5 text-xs font-medium text-[#0F172A]">
              <span className="w-2 h-2 rounded-full bg-[#059669]" />
              <span>Desktop workstation for macOS and Windows</span>
            </div>

            <h1 className="font-display-glass font-semibold text-4xl sm:text-5xl lg:text-[56px] tracking-[-0.03em] leading-[1.06] text-[#0F172A]">
              B2B buying signals and outreach that never leave your desk
            </h1>

            <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-xl">
              KOVA runs privately on your own computer. Discover hiring momentum, verify direct work inboxes, and pace
              human-reviewed outreach with zero remote servers or recurring fees.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#checkout"
                className="rounded-full bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-medium px-6 py-3 transition-colors"
              >
                Buy license — $1,499
              </a>
              <button
                onClick={() => onNavigate("/download")}
                className="rounded-full liquid-glass-pill text-sm font-medium text-[#0F172A] px-6 py-3 hover:bg-white/80 transition-colors cursor-pointer"
              >
                Download installers
              </button>
              <button
                onClick={onLaunchConsole}
                className="text-sm font-medium text-[#475569] hover:text-[#0F172A] px-3 py-3 transition-colors cursor-pointer"
              >
                Open local console
              </button>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-900/8 max-w-lg">
              <div>
                <div className="font-mono-tech text-lg font-semibold text-[#0F172A]">100%</div>
                <div className="text-xs text-[#475569] mt-0.5">On-device data vault</div>
              </div>
              <div>
                <div className="font-mono-tech text-lg font-semibold text-[#059669]">2 seats</div>
                <div className="text-xs text-[#475569] mt-0.5">Hardware-bound keys</div>
              </div>
              <div>
                <div className="font-mono-tech text-lg font-semibold text-[#0F172A]">$0 / mo</div>
                <div className="text-xs text-[#475569] mt-0.5">Zero cloud subscriptions</div>
              </div>
            </div>
          </div>

          {/* Balanced clear optical breathing room over Hero Sphere */}
          <div className="lg:col-span-5 hidden lg:flex justify-end">
            <div className="liquid-glass rounded-3xl p-5 max-w-xs space-y-3 mt-44">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#0F172A]">Workstation telemetry</span>
                <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] text-[#059669]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
                  Local
                </span>
              </div>
              <div className="font-mono-tech text-xs text-[#475569] space-y-1.5">
                <div className="flex justify-between">
                  <span>Vault encryption</span>
                  <span className="text-[#0F172A]">AES-256</span>
                </div>
                <div className="flex justify-between">
                  <span>Daily outbound pace</span>
                  <span className="text-[#0F172A]">Human gated</span>
                </div>
                <div className="flex justify-between">
                  <span>Telemetry sent out</span>
                  <span className="text-[#059669]">0 bytes</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 2 (20%–45%): Four Local Stages */}
      <section ref={stagesRef} className="relative z-10 py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-medium text-[#059669]">Four local stages</div>
            <h2 className="font-display-glass font-semibold text-3xl sm:text-4xl tracking-[-0.025em] text-[#0F172A]">
              From live company signal to verified reply inside one folder
            </h2>
            <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
              Every discovery job, inbox validation check, and sequenced reply stays strictly local on your machine.
            </p>
          </div>

          <div className="relative">
            {/* Delicate hairline orbital guide track behind stage cards */}
            <div
              aria-hidden="true"
              className="hidden lg:block absolute left-4 right-4 top-1/2 -translate-y-1/2 h-px bg-slate-900/10"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 relative">
              {STAGES.map((stage, idx) => {
                const isActive = activeStage === idx;
                return (
                  <div
                    key={stage.step}
                    onMouseEnter={() => setActiveStage(idx)}
                    className={`liquid-glass rounded-3xl p-6 transition-all duration-300 ${
                      isActive
                        ? "scale-[1.03] ring-1 ring-[#059669]/35"
                        : "opacity-90"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-5">
                      <span className="font-mono-tech text-xs text-[#475569]">Stage {stage.step}</span>
                      <span
                        className={`w-2 h-2 rounded-full transition-colors ${
                          isActive ? "bg-[#059669]" : "bg-slate-400/40"
                        }`}
                      />
                    </div>
                    <h3 className="font-display-glass font-semibold text-lg leading-snug text-[#0F172A]">
                      {stage.title}
                    </h3>
                    <p className="text-xs text-[#475569] leading-relaxed mt-3">{stage.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 3 (45%–70%): Native Workstation Showcase (Pure Liquid Glass UI, zero stock photos) */}
      <section ref={workstationRef} className="relative z-10 py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-medium text-[#059669]">Native macOS and Windows interface</div>
            <h2 className="font-display-glass font-semibold text-3xl sm:text-4xl tracking-[-0.025em] text-[#0F172A]">
              Quiet engineering control over every prospect and message
            </h2>
          </div>

          {/* Elevated macOS KOVA Desktop Preview Window rising smoothly with scroll progress */}
          <div
            style={{
              transform: `translateY(${Math.round((1 - workstationRaise) * 32)}px)`,
              transition: "transform 120ms ease-out",
            }}
            className="liquid-glass rounded-[28px] overflow-hidden"
          >
            {/* macOS Daylight Window Chrome */}
            <div className="h-12 px-5 border-b border-slate-900/8 flex items-center justify-between bg-white/40">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#FF5F57]" />
                <span className="w-3 h-3 rounded-full bg-[#FEBC2E]" />
                <span className="w-3 h-3 rounded-full bg-[#28C840]" />
                <span className="ml-3 text-xs font-medium text-[#0F172A]">KOVA Workstation</span>
              </div>
              <div className="flex items-center gap-3 font-mono-tech text-[11px] text-[#475569]">
                <span className="inline-flex items-center gap-1.5 text-[#059669]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
                  Vault active
                </span>
                <span className="hidden sm:inline">2 / 2 seats paired</span>
              </div>
            </div>

            {/* Real Tabular Metrics & Hiring Feed */}
            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white/55 border border-white/80 p-5">
                  <div className="text-xs text-[#475569]">Verified decision makers</div>
                  <div className="font-mono-tech text-3xl font-semibold text-[#0F172A] mt-2">1,248</div>
                  <div className="text-[11px] text-[#059669] font-mono-tech mt-1">Direct inbox confirmed</div>
                </div>
                <div className="rounded-2xl bg-white/55 border border-white/80 p-5">
                  <div className="text-xs text-[#475569]">Primary inbox placement</div>
                  <div className="font-mono-tech text-3xl font-semibold text-[#059669] mt-2">99.4%</div>
                  <div className="text-[11px] text-[#475569] font-mono-tech mt-1">SPF + DMARC verified</div>
                </div>
                <div className="rounded-2xl bg-white/55 border border-white/80 p-5">
                  <div className="text-xs text-[#475569]">Active hiring triggers</div>
                  <div className="font-mono-tech text-3xl font-semibold text-[#0F172A] mt-2">42</div>
                  <div className="text-[11px] text-[#475569] font-mono-tech mt-1">Human approval gated</div>
                </div>
              </div>

              <div className="rounded-2xl bg-white/50 border border-white/80 overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-900/8 flex items-center justify-between text-xs font-medium text-[#475569]">
                  <span>Live buying-signal queue</span>
                  <span className="font-mono-tech text-[11px]">Auto-stop armed</span>
                </div>
                <div className="divide-y divide-slate-900/6 text-xs">
                  {[
                    [
                      "David Morales",
                      "VP of Engineering · FinStack Systems",
                      "2 Senior React + Python roles (3d ago)",
                      "92 fit",
                      "Draft ready",
                    ],
                    [
                      "Claire Lindqvist",
                      "Head of Revenue · Northbridge Ops",
                      "Series A expansion + 4 SDR openings",
                      "89 fit",
                      "Inbox verified",
                    ],
                    [
                      "Rohan Deshmukh",
                      "Managing Partner · Harborline Advisory",
                      "Platform replatforming initiative post",
                      "91 fit",
                      "Approved",
                    ],
                  ].map(([person, role, signal, score, state]) => (
                    <div
                      key={person}
                      className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center"
                    >
                      <div className="md:col-span-4">
                        <div className="font-medium text-[#0F172A]">{person}</div>
                        <div className="text-[#475569] text-[11px]">{role}</div>
                      </div>
                      <div className="md:col-span-5 text-[#475569]">{signal}</div>
                      <div className="md:col-span-3 flex items-center md:justify-end gap-3 font-mono-tech text-[11px]">
                        <span className="text-[#0F172A]">{score}</span>
                        <span className="rounded-full bg-[#059669]/10 text-[#059669] px-2.5 py-0.5">
                          {state}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#475569]">
                  Plain-text sequences pause immediately on reply or bounce.
                </span>
                <button
                  onClick={onLaunchConsole}
                  className="rounded-full bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-medium px-4 py-2 transition-colors cursor-pointer"
                >
                  Open live console
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 4 (70%–85%): 100% Local Transparency */}
      <section ref={localRef} className="relative z-10 py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="liquid-glass rounded-[28px] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="text-xs font-medium text-[#059669]">100% local transparency</div>
              <h2 className="font-display-glass font-semibold text-3xl sm:text-4xl tracking-[-0.025em] text-[#0F172A]">
                Cannot be hosted on any VPS or cloud server
              </h2>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                KOVA runs directly on your workstation hardware so your residential IP, credentials, and prospect notes
                stay completely off third-party infrastructure. It sits quietly in your macOS menu bar or Windows
                system tray during your workday and pauses automatically the moment you close your laptop.
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  icon: Laptop,
                  title: "Menu bar & system tray",
                  desc: "Active only while your Mac or Windows machine is awake and unlocked for work.",
                },
                {
                  icon: Lock,
                  title: "Zero remote database",
                  desc: "Your leads never touch external servers, shared buckets, or hosted queues.",
                },
                {
                  icon: ShieldCheck,
                  title: "Residential identity",
                  desc: "Verification and outreach run from your own authenticated desk session.",
                },
                {
                  icon: SlidersHorizontal,
                  title: "Clean sleep pause",
                  desc: "Closing your lid halts queued drips immediately and resumes safely later.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl bg-white/60 border border-white/85 p-5 space-y-2"
                  >
                    <Icon className="w-4 h-4 text-[#059669]" />
                    <div className="font-medium text-sm text-[#0F172A]">{item.title}</div>
                    <p className="text-xs text-[#475569] leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 5 (85%–100%): Perpetual Ownership */}
      <section ref={pricingRef} id="checkout" className="relative z-10 py-24 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="liquid-glass rounded-[32px] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#059669]/10 text-[#059669] px-3 py-1 text-xs font-medium">
                Perpetual desktop ownership
              </div>

              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono-tech text-5xl font-semibold tracking-tight text-[#0F172A]">
                    $1,499
                  </span>
                  <span className="text-sm text-[#475569]">one-time payment</span>
                </div>
                <p className="text-xs text-[#475569] mt-2">
                  2 personal device seats · zero monthly subscriptions · local macOS and Windows builds
                </p>
              </div>

              <ul className="space-y-3 text-sm text-[#475569] pt-2">
                {[
                  "macOS Universal (.dmg) and Windows 11 64-bit (.exe)",
                  "2 hardware-bound device seats with self-serve transfers",
                  "On-device AES-256 encrypted vault and snapshots",
                  "Direct inbox delivery with automatic reply pause",
                  "Offline Ed25519 key verification and signed updates",
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <form
              onSubmit={handleCheckoutSubmit}
              className="lg:col-span-6 rounded-2xl bg-white/65 border border-white/90 p-6 space-y-4"
            >
              <div className="font-display-glass font-semibold text-base text-[#0F172A]">
                Purchase desktop license
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#475569]">Delivery email for license key</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={checkoutEmail}
                    onChange={(e) => setCheckoutEmail(e.target.value)}
                    placeholder="founder@company.com"
                    className="w-full rounded-xl border border-slate-900/12 bg-white/85 pl-9 pr-3 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#475569]">Primary workstation OS</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["macos", "macOS (.dmg)"],
                      ["windows", "Windows 11 (.exe)"],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCheckoutOs(val)}
                      className={`rounded-xl border py-2 text-xs font-medium transition-colors cursor-pointer ${
                        checkoutOs === val
                          ? "border-[#0F172A] bg-[#0F172A] text-white"
                          : "border-slate-900/10 bg-white/70 text-[#475569] hover:text-[#0F172A]"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={localConfirmed}
                  onChange={(e) => setLocalConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#059669] focus:ring-[#059669]"
                />
                <span className="text-xs text-[#475569] leading-snug">
                  I understand KOVA runs locally on my Mac or Windows computer
                </span>
              </label>

              <button
                type="submit"
                disabled={!localConfirmed || !checkoutEmail.trim()}
                className="w-full rounded-full bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-40 text-white text-sm font-medium py-3 transition-colors cursor-pointer"
              >
                Complete license purchase — $1,499
              </button>

              {orderNotice && (
                <div className="rounded-xl bg-[#059669]/10 border border-[#059669]/25 p-3 text-xs text-[#0F172A]">
                  {orderNotice}
                </div>
              )}
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
