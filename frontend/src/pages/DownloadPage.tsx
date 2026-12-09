import { useState } from "react";
import { Check, Copy, Cpu, Download, HardDrive, Monitor } from "lucide-react";
import { KineticHeading, RevealSection } from "../components/MotionPrimitives";

const PLATFORMS = [
  {
    id: "macos",
    os: "macOS Desktop",
    arch: "Universal · Apple Silicon & Intel",
    artifact: "KOVA-Workstation-3.2.0-universal.dmg",
    size: "84 MB",
    badge: "Apple Notarized",
    sha256: "e8a9c3b1407f91d8c22f4b80e6a3719fd0b4586a2f81034c7a9d3f44b29c1014",
    requirements: "macOS 13 Ventura or later · 8 GB RAM · 1.2 GB free disk space",
  },
  {
    id: "windows",
    os: "Windows Desktop",
    arch: "Windows 11 / 10 · 64-bit x64",
    artifact: "KOVA-Workstation-3.2.0-x64.exe",
    size: "91 MB",
    badge: "Authenticode Signed",
    sha256: "4b7d21f80e392ca951f7c8603a8e1d94b2f6c10e774a98213d0f9b6311e25a08",
    requirements: "Windows 10 22H2 or Windows 11 · 8 GB RAM · 1.2 GB free disk space",
  },
];

export function DownloadPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<string | null>(null);

  const copySha = (id: string, sha: string) => {
    navigator.clipboard?.writeText(sha).catch(() => undefined);
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-10 pb-20 space-y-14">
      <div className="border-b border-[#0B0F12]/10 pb-10 space-y-4">
        <div className="font-mono-tech text-[12px] text-[#047857]">Native binaries · Release 3.2.0</div>
        <KineticHeading
          lines={["Install KOVA directly", "on your computer"]}
          className="font-display-tide text-[40px] sm:text-[54px] font-medium leading-[1.04] text-[#0B0F12]"
        />
        <p className="text-[16px] text-[#435058] max-w-2xl leading-relaxed">
          Signed standalone installers with zero background cloud agents. Verify the SHA-256 digest before moving KOVA to Applications or Program Files.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {PLATFORMS.map((item) => (
          <RevealSection
            key={item.id}
            className="tide-glass rounded-[20px] border border-[#0B0F12]/10 p-7 sm:p-9 flex flex-col justify-between gap-7"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[#0B0F12]">
                  <Monitor className="w-4 h-4 text-[#047857]" />
                  <span>{item.os}</span>
                </div>
                <span className="rounded-full bg-[#047857]/10 px-3 py-1 font-mono-tech text-[11px] text-[#047857]">
                  {item.badge}
                </span>
              </div>

              <div>
                <h2 className="font-display-tide text-[24px] font-medium text-[#0B0F12]">{item.arch}</h2>
                <div className="font-mono-tech text-[13px] text-[#435058] mt-1">
                  {item.artifact} · {item.size}
                </div>
              </div>

              <div className="rounded-[12px] border border-[#0B0F12]/10 bg-white/75 p-4 space-y-2">
                <div className="flex items-center justify-between text-[12px] text-[#435058]">
                  <span>SHA-256 verification digest</span>
                  <button
                    onClick={() => copySha(item.id, item.sha256)}
                    className="inline-flex items-center gap-1.5 text-[#047857] hover:text-[#0B0F12] font-medium cursor-pointer"
                  >
                    {copiedId === item.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === item.id ? "Copied" : "Copy hash"}</span>
                  </button>
                </div>
                <div className="font-mono-tech text-[11px] text-[#0B0F12] break-all">{item.sha256}</div>
              </div>
            </div>

            <div className="space-y-4 border-t border-[#0B0F12]/8 pt-5">
              <div className="text-[13px] text-[#435058]">{item.requirements}</div>
              <button
                onClick={() => setSelectedNotice(item.artifact)}
                className="w-full rounded-full bg-[#0B0F12] py-3 px-5 text-[14px] font-medium text-[#F5F7F6] hover:bg-[#192127] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download {item.os} ({item.size})</span>
              </button>
            </div>
          </RevealSection>
        ))}
      </div>

      {selectedNotice && (
        <div className="rounded-[14px] border border-[#047857]/25 bg-white/90 p-5 flex flex-wrap items-center justify-between gap-4 text-[13px]">
          <div>
            <span className="font-medium text-[#0B0F12]">Installer package prepared: </span>
            <span className="font-mono-tech text-[#047857]">{selectedNotice}</span>
            <p className="text-[#435058] mt-1">
              Build your distributable installer locally with <code className="font-mono-tech">npm run dist</code> inside the desktop folder.
            </p>
          </div>
          <button
            onClick={() => setSelectedNotice(null)}
            className="rounded-full border border-[#0B0F12]/15 px-4 py-1.5 text-[12px] font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <RevealSection className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#0B0F12]/10 pt-10">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-medium text-[14px] text-[#0B0F12]">
            <Cpu className="w-4 h-4 text-[#047857]" />
            <span>Isolated runtime home</span>
          </div>
          <p className="text-[13px] text-[#435058] leading-relaxed">
            Installs engine dependencies strictly under your local <code className="font-mono-tech">.kova</code> directory without altering global system packages.
          </p>
        </div>
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-medium text-[14px] text-[#0B0F12]">
            <HardDrive className="w-4 h-4 text-[#047857]" />
            <span>Zero cloud footprint</span>
          </div>
          <p className="text-[13px] text-[#435058] leading-relaxed">
            All contact records, DNS checks, and outreach drafts remain on local SSD storage.
          </p>
        </div>
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 font-medium text-[14px] text-[#0B0F12]">
            <Check className="w-4 h-4 text-[#047857]" />
            <span>Pre-update vault snapshots</span>
          </div>
          <p className="text-[13px] text-[#435058] leading-relaxed">
            Every signed application update snapshots your encrypted vault and active license state before swapping binaries.
          </p>
        </div>
      </RevealSection>
    </div>
  );
}
