import { KineticHeading, RevealSection } from "../components/MotionPrimitives";

const GUARANTEES = [
  {
    heading: "Zero telemetry collection",
    detail:
      "We do not operate analytics collectors, crash beacons with lead payloads, or usage telemetry servers. Once installed, your workstation does not ping external vendor analytics.",
  },
  {
    heading: "Zero lead & email harvesting",
    detail:
      "Your discovered companies, verified addresses, email drafts, and inbox replies are stored locally on your machine. We cannot inspect, sell, or train on your outreach pipeline.",
  },
  {
    heading: "Direct session ownership",
    detail:
      "Your SMTP credentials, IMAP credentials, and browser session states reside exclusively on your workstation filesystem under OS-level permissions.",
  },
  {
    heading: "Clean offline uninstall",
    detail:
      "Removing the application binary and deleting your local .kova directory removes every operational database, runtime module, and backup snapshot cleanly.",
  },
];

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-10 pb-20 space-y-14">
      <div className="border-b border-[#0B0F12]/10 pb-10 space-y-4">
        <div className="font-mono-tech text-[12px] text-[#047857]">Zero-Telemetry Guarantee</div>
        <KineticHeading
          lines={["We never see your leads,", "emails, or sessions"]}
          className="font-display-tide text-[40px] sm:text-[54px] font-medium leading-[1.04] text-[#0B0F12]"
        />
        <p className="text-[16px] text-[#435058] max-w-2xl leading-relaxed">
          We never see your leads, emails, or LinkedIn sessions because they never leave your computer. Privacy in KOVA is a local architectural boundary, not just a policy document.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {GUARANTEES.map((g) => (
          <RevealSection
            key={g.heading}
            className="tide-glass rounded-[18px] border border-[#0B0F12]/10 p-7 sm:p-8 space-y-3"
          >
            <h2 className="font-display-tide text-[22px] font-medium text-[#0B0F12]">{g.heading}</h2>
            <p className="text-[14px] leading-relaxed text-[#435058]">{g.detail}</p>
          </RevealSection>
        ))}
      </div>
    </div>
  );
}
