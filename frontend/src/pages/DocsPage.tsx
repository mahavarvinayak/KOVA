import { KineticHeading, RevealSection } from "../components/MotionPrimitives";

const QUICKSTART_STEPS = [
  {
    step: "01",
    title: "Install native workstation binary",
    body: "Mount the signed macOS DMG or run the Windows x64 installer. On first launch KOVA creates an isolated local runtime directory inside your home folder.",
    cmd: "kova --verify-home",
  },
  {
    step: "02",
    title: "Activate hardware-bound 2-seat key",
    body: "Paste your Ed25519 token into Step 2 of the onboarding wizard. The workstation binds Seat 1 to your current device fingerprint offline.",
    cmd: "KOVA1.<payload>.<ed25519_sig>",
  },
  {
    step: "03",
    title: "Define your service offer and ICP",
    body: "Enter your core service line, typical contract range, target buyer roles, industries, and hiring or funding triggers to score every captured company.",
    cmd: "POST /api/icp  ·  match threshold >= 80",
  },
  {
    step: "04",
    title: "Enable silent Workday mode",
    body: "Configure your active Mon–Fri hours and daily cap. KOVA sits quietly in your menu bar or system tray and pauses outreach automatically when your laptop sleeps.",
    cmd: "POST /api/workday  ·  stop_on_reply=true",
  },
];

export function DocsPage() {
  return (
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-10 pb-20 space-y-14">
      <div className="border-b border-[#0B0F12]/10 pb-10 space-y-4">
        <div className="font-mono-tech text-[12px] text-[#047857]">3-Minute Quickstart</div>
        <KineticHeading
          lines={["From install to verified", "first scan in four steps"]}
          className="font-display-tide text-[40px] sm:text-[54px] font-medium leading-[1.04] text-[#0B0F12]"
        />
        <p className="text-[16px] text-[#435058] max-w-2xl leading-relaxed">
          Everything runs over your local loopback service on port <code className="font-mono-tech">8742</code> with strict host isolation and human-reviewed sending.
        </p>
      </div>

      <div className="space-y-4">
        {QUICKSTART_STEPS.map((item) => (
          <RevealSection
            key={item.step}
            className="tide-glass rounded-[18px] border border-[#0B0F12]/10 p-7 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
          >
            <div className="lg:col-span-7 space-y-2">
              <div className="flex items-center gap-3">
                <span className="font-mono-tech text-[12px] rounded-md bg-[#0B0F12] text-white px-2.5 py-0.5">
                  {item.step}
                </span>
                <h2 className="font-display-tide text-[21px] font-medium text-[#0B0F12]">{item.title}</h2>
              </div>
              <p className="text-[14px] leading-relaxed text-[#435058]">{item.body}</p>
            </div>
            <div className="lg:col-span-5 rounded-[12px] border border-[#0B0F12]/10 bg-white/80 px-4 py-3 font-mono-tech text-[12px] text-[#047857] overflow-x-auto">
              {item.cmd}
            </div>
          </RevealSection>
        ))}
      </div>

      <RevealSection className="tide-glass rounded-[18px] border border-[#0B0F12]/10 p-7 sm:p-8 space-y-3">
        <h3 className="font-display-tide text-[20px] font-medium text-[#0B0F12]">Local AI assistant bridge (MCP)</h3>
        <p className="text-[14px] text-[#435058] leading-relaxed max-w-3xl">
          Connect Claude Desktop or Cursor directly to <code className="font-mono-tech">http://127.0.0.1:8742/mcp</code> to query verified contacts, inspect proof hooks, or run phrase checks safely inside your local machine without uploading lead data.
        </p>
      </RevealSection>
    </div>
  );
}
