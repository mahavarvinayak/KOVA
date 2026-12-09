import { Archive, EyeOff, KeyRound, ShieldCheck } from "lucide-react";

const PILLARS = [
  {
    icon: ShieldCheck,
    title: "On-device AES-256 encrypted vault",
    badge: "At-rest isolation",
    body: "All discovered signals, verified contacts, message drafts, and account tokens reside exclusively inside an encrypted store inside your user home directory. OS keychain protection guards mailbox passwords.",
  },
  {
    icon: EyeOff,
    title: "Strict zero telemetry boundary",
    badge: "0 bytes outbound",
    body: "KOVA includes no analytics trackers, crash-payload exfiltration, or remote prospect syncing. Your outbound campaigns and reply threads remain invisible to us.",
  },
  {
    icon: KeyRound,
    title: "Offline Ed25519 2-seat license",
    badge: "Cryptographic verification",
    body: "Your perpetual key verifies offline using embedded Ed25519 signatures bound to up to two workstation seats, removing recurring cloud auth dependencies.",
  },
  {
    icon: Archive,
    title: "Signed OTA updates with pre-update vault backup",
    badge: "Atomic rollback",
    body: "Before applying any signed release delta, KOVA automatically creates a verified vault snapshot inside your local backups folder so data stays recoverable.",
  },
];

export function SecurityPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="max-w-2xl space-y-3">
        <div className="text-xs font-medium text-[#059669]">Security architecture</div>
        <h1 className="font-display-glass font-semibold text-4xl tracking-[-0.03em] text-[#0F172A]">
          Engineered so your data never crosses a wire you do not own
        </h1>
        <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
          Every storage, licensing, and update boundary is verifiable directly on your workstation.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {PILLARS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="liquid-glass rounded-3xl p-7 space-y-3">
              <div className="flex items-center justify-between">
                <Icon className="w-5 h-5 text-[#059669]" />
                <span className="rounded-full bg-[#059669]/10 text-[#059669] px-2.5 py-0.5 text-[11px] font-medium">
                  {item.badge}
                </span>
              </div>
              <h2 className="font-display-glass font-semibold text-xl text-[#0F172A]">{item.title}</h2>
              <p className="text-sm text-[#475569] leading-relaxed">{item.body}</p>
            </div>
          );
        })}
      </div>

      <div className="liquid-glass rounded-3xl p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="font-display-glass font-semibold text-base text-[#0F172A]">
            Prompt-injection sanitization before drafting
          </div>
          <p className="text-xs text-[#475569]">
            Hidden instructions embedded on third-party websites are stripped cleanly before local message drafting.
          </p>
        </div>
        <span className="font-mono-tech text-xs text-[#059669] shrink-0">Active by default</span>
      </div>
    </div>
  );
}
