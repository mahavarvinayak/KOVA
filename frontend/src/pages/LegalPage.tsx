import { useState } from "react";

const TABS = [
  {
    id: "eula",
    label: "2-Seat Perpetual EULA",
    title: "Two-Seat Perpetual Workstation License Agreement",
    updated: "Effective December 2026",
    sections: [
      {
        heading: "1. Perpetual grant of two local seats",
        text: "Upon payment of the one-time $1,499 fee, KOVA grants you a non-exclusive, perpetual license to install and operate the software locally on up to two personal macOS or Windows computers owned or controlled by your team.",
      },
      {
        heading: "2. Local execution restriction",
        text: "KOVA is licensed strictly as a desktop workstation application. Reselling multi-tenant remote hosting or repackaging the installer binaries as a hosted cloud SaaS bureau is prohibited.",
      },
      {
        heading: "3. Updates included",
        text: "Perpetual licenses include signed maintenance updates and compatibility patches without mandatory recurring monthly renewal fees.",
      },
    ],
  },
  {
    id: "terms",
    label: "Terms of Service",
    title: "Workstation Terms of Service",
    updated: "Effective December 2026",
    sections: [
      {
        heading: "1. Responsible outreach compliance",
        text: "Operators remain solely responsible for honoring applicable regional email regulations, recipient opt-out requests, and platform terms when configuring outreach cadences.",
      },
      {
        heading: "2. Local backups and data stewardship",
        text: "Because KOVA stores zero prospect data on external vendor servers, maintaining off-machine encrypted backups of your local vault directory remains your responsibility.",
      },
    ],
  },
  {
    id: "seats",
    label: "Hardware Seat Transfer Policy",
    title: "Hardware Seat Deactivation and Transfer Policy",
    updated: "Effective December 2026",
    sections: [
      {
        heading: "1. Two active machine slots",
        text: "Each license key authorizes two hardware-bound workstation fingerprints simultaneously, such as one desktop tower and one portable laptop.",
      },
      {
        heading: "2. Replacing a workstation",
        text: "When upgrading your Mac or Windows PC, deactivate the retired seat inside Settings before re-activating on the new machine. Self-serve seat resets cover hardware replacements cleanly.",
      },
    ],
  },
  {
    id: "oss",
    label: "Open-Source Legal Notices",
    title: "Third-Party Open-Source Component Notices",
    updated: "Effective December 2026",
    sections: [
      {
        heading: "1. Permissive ecosystem components",
        text: "KOVA incorporates permissively licensed UI, 3D WebGL, cryptography, async networking, and desktop shell libraries distributed under MIT and Apache-2.0 licenses, whose copyright notices ship inside the application bundle.",
      },
      {
        heading: "2. Isolated optional utilities",
        text: "Any optional passive domain discovery utility subject to copyleft licensing runs exclusively as a cleanly separated CLI subprocess boundary and is never linked into proprietary desktop modules.",
      },
    ],
  },
] as const;

export function LegalPage() {
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]["id"]>("eula");
  const current = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="max-w-2xl space-y-3">
        <div className="text-xs font-medium text-[#059669]">Legal and licensing</div>
        <h1 className="font-display-glass font-semibold text-4xl tracking-[-0.03em] text-[#0F172A]">
          Clear terms built for local desktop ownership
        </h1>
      </div>

      {/* Liquid Glass Interactive Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-full px-4 py-2 text-xs font-medium transition-all cursor-pointer ${
              activeTab === tab.id
                ? "bg-[#0F172A] text-white"
                : "liquid-glass-pill text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="liquid-glass rounded-3xl p-8 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-900/8 pb-4">
          <h2 className="font-display-glass font-semibold text-2xl text-[#0F172A]">{current.title}</h2>
          <span className="font-mono-tech text-xs text-[#94A3B8]">{current.updated}</span>
        </div>

        <div className="space-y-6">
          {current.sections.map((sec) => (
            <div key={sec.heading} className="space-y-2">
              <h3 className="font-medium text-sm text-[#0F172A]">{sec.heading}</h3>
              <p className="text-sm text-[#475569] leading-relaxed">{sec.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
