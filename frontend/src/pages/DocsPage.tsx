import { useState } from "react";

const QUICKSTART_STEPS = [
  {
    num: "01",
    title: "Install KOVA on macOS or Windows",
    time: "45 seconds",
    summary:
      "Open the notarized .dmg on macOS or signed 64-bit .exe on Windows 11. KOVA initializes its self-contained runtime folder inside your user directory without modifying global system packages.",
    snippet: "~/.kova/\n  vault/\n  profiles/\n  backups/\n  license.key",
  },
  {
    num: "02",
    title: "Activate your 2-seat key",
    time: "20 seconds",
    summary:
      "Paste your Ed25519 desktop key inside Settings. The key binds cryptographically to your current workstation hardware ID while reserving a second personal device seat for your backup laptop.",
    snippet: "kova license status\nStatus: Active (Workstation Seat 1 of 2)\nVerification: Offline Ed25519",
  },
  {
    num: "03",
    title: "Set offer and ideal customer profile",
    time: "60 seconds",
    summary:
      "Define target job titles, hiring triggers, geographies, and sender DNS health. Connect your work mailbox via direct Port 587/993 or one-click OAuth and choose your LinkedIn daily pace.",
    snippet: "LinkedIn Mode: Research Only (Read-Only Default)\nSender Health: SPF + DMARC Pass\nHuman Approval Outbox: Required",
  },
  {
    num: "04",
    title: "Run quietly in menu bar mode",
    time: "Daily workflow",
    summary:
      "Keep KOVA docked in your macOS menu bar or Windows system tray during work hours. Closing your laptop pauses outbound drips cleanly and resumes without duplicate sends when you return.",
    snippet: "Drip Spacing: 4 to 12 minutes randomized\nReply Detection: Immediate auto-stop enabled",
  },
];

export function DocsPage() {
  const [selected, setSelected] = useState(0);
  const current = QUICKSTART_STEPS[selected];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="max-w-2xl space-y-3">
        <div className="text-xs font-medium text-[#059669]">3-minute quickstart</div>
        <h1 className="font-display-glass font-semibold text-4xl tracking-[-0.03em] text-[#0F172A]">
          From installer to verified outreach in four steps
        </h1>
        <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
          Everything you need to install, license, and run KOVA safely on your desktop.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-3">
          {QUICKSTART_STEPS.map((st, idx) => (
            <button
              key={st.num}
              onClick={() => setSelected(idx)}
              className={`w-full text-left liquid-glass rounded-2xl p-4 transition-all cursor-pointer ${
                selected === idx ? "ring-1 ring-[#059669]/45" : "opacity-80 hover:opacity-100"
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-tech text-[#059669]">Step {st.num}</span>
                <span className="font-mono-tech text-[#94A3B8]">{st.time}</span>
              </div>
              <div className="font-display-glass font-semibold text-sm text-[#0F172A] mt-1">
                {st.title}
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 liquid-glass rounded-3xl p-7 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-900/8 pb-4">
            <div>
              <div className="font-mono-tech text-xs text-[#059669]">Step {current.num}</div>
              <h2 className="font-display-glass font-semibold text-2xl text-[#0F172A] mt-1">
                {current.title}
              </h2>
            </div>
            <span className="font-mono-tech text-xs text-[#475569]">{current.time}</span>
          </div>

          <p className="text-sm text-[#475569] leading-relaxed">{current.summary}</p>

          <pre className="rounded-2xl bg-white/70 border border-white/95 p-4 font-mono-tech text-xs text-[#0F172A] overflow-x-auto leading-relaxed">
            {current.snippet}
          </pre>
        </div>
      </div>
    </div>
  );
}
