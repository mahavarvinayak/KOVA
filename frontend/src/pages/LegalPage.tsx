import { useState } from "react";
import { KineticHeading, RevealSection } from "../components/MotionPrimitives";
import { SettingsLegalNotices } from "../components/WorkstationModals";

type LegalTab = "eula" | "terms" | "transfer" | "notices";

const TABS: Array<{ id: LegalTab; label: string }> = [
  { id: "eula", label: "2-Seat Perpetual EULA" },
  { id: "terms", label: "Terms of Service" },
  { id: "transfer", label: "Hardware Seat Transfer Policy" },
  { id: "notices", label: "Open-Source Legal Notices" },
];

export function LegalPage() {
  const [tab, setTab] = useState<LegalTab>("eula");

  return (
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-10 pb-20 space-y-10">
      <div className="border-b border-[#0B0F12]/10 pb-8 space-y-4">
        <div className="font-mono-tech text-[12px] text-[#047857]">Licensing & Compliance</div>
        <KineticHeading
          lines={["Clear terms for", "perpetual desktop software"]}
          className="font-display-tide text-[38px] sm:text-[50px] font-medium leading-[1.06] text-[#0B0F12]"
        />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[#0B0F12]/10 pb-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-[13px] transition-colors cursor-pointer ${
              tab === t.id
                ? "bg-[#0B0F12] text-white font-medium"
                : "bg-white/70 border border-[#0B0F12]/10 text-[#435058] hover:text-[#0B0F12]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <RevealSection key={tab} className="tide-glass rounded-[20px] border border-[#0B0F12]/10 p-7 sm:p-10 space-y-5">
        {tab === "eula" && (
          <div className="space-y-4 text-[14px] leading-relaxed text-[#435058] max-w-3xl">
            <h2 className="font-display-tide text-[24px] font-medium text-[#0B0F12]">
              2-Seat Perpetual End User License Agreement
            </h2>
            <p>
              Upon payment of the one-time license fee ($1,499), you receive a perpetual, non-exclusive license to install and execute the KOVA Desktop Workstation on up to two (2) personal hardware devices owned or operated by the licensed seat holder.
            </p>
            <p>
              Licenses are verified locally via signed Ed25519 keys. You retain unrestricted ownership over all locally captured signal records, vault snapshots, and exported files.
            </p>
          </div>
        )}

        {tab === "terms" && (
          <div className="space-y-4 text-[14px] leading-relaxed text-[#435058] max-w-3xl">
            <h2 className="font-display-tide text-[24px] font-medium text-[#0B0F12]">
              Terms of Local Workstation Operation
            </h2>
            <p>
              KOVA executes locally inside your operating system environment and relies on your configured inbox and browser sessions. You remain responsible for complying with applicable commercial outreach regulations (including CAN-SPAM, GDPR, and regional privacy statutes) and mailbox rate limits.
            </p>
            <p>
              Because KOVA stores no remote data, deleted local vaults cannot be recovered by our support team unless you maintain offline backups.
            </p>
          </div>
        )}

        {tab === "transfer" && (
          <div className="space-y-4 text-[14px] leading-relaxed text-[#435058] max-w-3xl">
            <h2 className="font-display-tide text-[24px] font-medium text-[#0B0F12]">
              Hardware Seat Deactivation & Transfer Policy
            </h2>
            <p>
              You may deactivate a seat inside Settings {"->"} License & Vault on an active workstation to release that hardware slot before migrating to a replacement laptop or desktop.
            </p>
            <p>
              If hardware is lost or formatted prior to deactivation, present your original Ed25519 license receipt to issue a clean replacement hardware reset across your two allocated seats.
            </p>
          </div>
        )}

        {tab === "notices" && (
          <div className="space-y-4">
            <h2 className="font-display-tide text-[24px] font-medium text-[#0B0F12]">
              Open-Source Legal Notices
            </h2>
            <p className="text-[14px] text-[#435058]">
              Third-party libraries bundled inside the KOVA Desktop runtime remain licensed to their respective authors.
            </p>
            <SettingsLegalNotices defaultExpanded />
          </div>
        )}
      </RevealSection>
    </div>
  );
}
