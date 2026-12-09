import { KeyRound, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import { AsciiSignalMatrix, KineticHeading, RevealSection } from "../components/MotionPrimitives";

const PILLARS = [
  {
    icon: Lock,
    code: "SEC-01",
    title: "On-device AES-256 local vault",
    desc: "Every lead, buying trigger, message draft, and inbox thread is committed directly to encrypted storage inside your user profile directory on macOS or Windows.",
  },
  {
    icon: ShieldCheck,
    code: "SEC-02",
    title: "Strict zero-telemetry boundary",
    desc: "The desktop binary never emits product analytics, lead lists, or session cookies to remote collectors. Outbound network connections go strictly to targets you trigger or configure.",
  },
  {
    icon: KeyRound,
    code: "SEC-03",
    title: "Offline Ed25519 2-seat verification",
    desc: "Licenses verify locally using asymmetric Ed25519 signatures bound to your machine fingerprint, keeping your two seats operational even during air-gapped work.",
  },
  {
    icon: RefreshCw,
    code: "SEC-04",
    title: "Signed updates with vault snapshot",
    desc: "Updates verify release hashes against our embedded public key and generate a timestamped backup of your encrypted vault before applying any binary replacement.",
  },
];

export function SecurityPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-10 pb-20 space-y-14">
      <div className="border-b border-[#0B0F12]/10 pb-10 space-y-4">
        <div className="font-mono-tech text-[12px] text-[#047857]">Security architecture</div>
        <KineticHeading
          lines={["Built so your data never", "crosses a third-party server"]}
          className="font-display-tide text-[40px] sm:text-[54px] font-medium leading-[1.04] text-[#0B0F12]"
        />
        <p className="text-[16px] text-[#435058] max-w-2xl leading-relaxed">
          KOVA eliminates multi-tenant data exposure by keeping storage, enrichment, verification, and message dispatch inside the local workstation process.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <RevealSection
              key={pillar.code}
              className="tide-glass rounded-[18px] border border-[#0B0F12]/10 p-7 sm:p-8 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#0B0F12]/10 bg-white">
                  <Icon className="w-4 h-4 text-[#047857]" />
                </div>
                <span className="font-mono-tech text-[12px] text-[#7C8B94]">{pillar.code}</span>
              </div>
              <h2 className="font-display-tide text-[22px] font-medium text-[#0B0F12]">{pillar.title}</h2>
              <p className="text-[14px] leading-relaxed text-[#435058]">{pillar.desc}</p>
            </RevealSection>
          );
        })}
      </div>

      <RevealSection className="tide-dark-panel rounded-[20px] p-8 sm:p-10 text-white space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <h3 className="font-display-tide text-[20px] font-medium">Process isolation verification</h3>
          <span className="font-mono-tech text-[12px] text-[#10B981]">Loopback only · 127.0.0.1:8742</span>
        </div>
        <AsciiSignalMatrix variant="boundary" dark />
      </RevealSection>
    </div>
  );
}
