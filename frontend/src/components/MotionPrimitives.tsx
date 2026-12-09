import { ReactNode, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

/** Smooth buttery inertia scroll (Scrolltide / Motionsites style) with zero cursor side effects */
export function useSmoothScroll(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [enabled]);
}

/** Kinetic line-by-line masked reveal typography */
export function KineticHeading({
  lines,
  className = "",
  as = "h1",
  delay = 0.05,
  triggerOnScroll = false,
}: {
  lines: string[];
  className?: string;
  as?: "h1" | "h2" | "h3";
  delay?: number;
  triggerOnScroll?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const targets = el.querySelectorAll<HTMLElement>("[data-kinetic-line]");
    const ctx = gsap.context(() => {
      gsap.fromTo(
        targets,
        { yPercent: 112, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.92,
          stagger: 0.09,
          delay,
          ease: "power4.out",
          ...(triggerOnScroll
            ? {
                scrollTrigger: {
                  trigger: el,
                  start: "top 84%",
                  once: true,
                },
              }
            : {}),
        }
      );
    }, el);

    return () => ctx.revert();
  }, [lines.join("|"), delay, triggerOnScroll]);

  const Tag = as;

  return (
    <div ref={rootRef}>
      <Tag className={className}>
        {lines.map((line, i) => (
          <span key={i} className="block overflow-hidden pb-[0.06em] -mb-[0.06em]">
            <span data-kinetic-line className="block will-change-transform">
              {line}
            </span>
          </span>
        ))}
      </Tag>
    </div>
  );
}

/** Mid-page editorial statement that scrubs a clean left-to-right clip reveal on scroll */
export function ScrollScrubStatement({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const ref = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { clipPath: "inset(0 85% 0 0)", opacity: 0.35 },
        {
          clipPath: "inset(0 0% 0 0)",
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: el,
            start: "top 88%",
            end: "top 42%",
            scrub: 0.5,
          },
        }
      );
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <h2 ref={ref} className={className}>
      {text}
    </h2>
  );
}

/** Clean upward arrival container synced to scroll viewport */
export function RevealSection({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { y: 26, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.78,
          delay,
          ease: "power3.out",
          scrollTrigger: {
            trigger: el,
            start: "top 86%",
            once: true,
          },
        }
      );
    }, el);

    return () => ctx.revert();
  }, [delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Surgical, crisp monospaced ASCII radar / wave telemetry schematic — never messy or random */
export function AsciiSignalMatrix({
  variant = "pipeline",
  dark = false,
}: {
  variant?: "pipeline" | "wave" | "boundary";
  dark?: boolean;
}) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setTick((t) => (t + 1) % 16), 240);
    return () => window.clearInterval(id);
  }, []);

  const glyphs = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "▆", "▅", "▄", "▃", "▂"];
  const bars = Array.from({ length: 18 }, (_, i) => glyphs[(i + tick) % glyphs.length]).join("");

  if (variant === "wave") {
    return (
      <span
        aria-hidden="true"
        className={`font-mono-tech text-[11px] tracking-tight select-none ${
          dark ? "text-[#10B981]" : "text-[#047857]"
        }`}
      >
        [{bars.slice(0, 10)}]
      </span>
    );
  }

  if (variant === "boundary") {
    return (
      <pre
        aria-label="Local workstation isolation schematic"
        className="font-mono-tech text-[11px] sm:text-[12px] leading-[1.65] text-slate-300 overflow-x-auto select-none"
      >
{`┌────────────── HOST WORKSTATION (LOCAL ONLY) ──────────────┐
│                                                           │
│  [01] Signal Collector ──▶ [02] Live MX / SMTP Probe      │
│             │                             │               │
│             ▼                             ▼               │
│  [03] AES-256 Vault ◀── [04] Human-Paced Mail / Session   │
│                                                           │
│  telemetry_out: 0 bytes   wave: ${bars}   │
└───────────────────────────────────────────────────────────┘
              ✕  cloud_tenant = unreachable  ✕
              ✕  vps_runner   = disabled     ✕`}
      </pre>
    );
  }

  return (
    <pre
      aria-label="Local engine telemetry matrix"
      className={`font-mono-tech text-[11px] leading-[1.6] overflow-x-auto select-none ${
        dark ? "text-slate-300" : "text-[#435058]"
      }`}
    >
{`KOVA://LOCAL_HOST  [PID 8742]  STATUS: READY
├── TRIGGER_FEED   ${bars.slice(0, 12)}  01_HIRING_FUNDING
├── DNS_VERIFIER   MX + SPF + DMARC  02_LIVE_PROBE
├── LOCAL_VAULT    AES-256 SEALED    03_ZERO_CLOUD
└── OUTBOX_PACE    HUMAN_INTERVAL    04_AUTO_STOP`}
    </pre>
  );
}
