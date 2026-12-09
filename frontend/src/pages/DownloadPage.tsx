import { useState } from "react";
import { Check, Copy, Download, Laptop, Monitor } from "lucide-react";

const INSTALLERS = [
  {
    id: "macos",
    platform: "macOS",
    arch: "Apple Silicon and Intel (Universal)",
    filename: "KOVA-1.0.0-universal.dmg",
    size: "84 MB",
    verification: "Apple Notarized",
    sha256: "8f4d2c9e1a6b7304d5c8f92e14a7b309c2d5e8f1a4b7c0d3e6f9a2b5c8d1e4f7",
    req: "macOS 13 Ventura or newer",
  },
  {
    id: "windows",
    platform: "Windows 11",
    arch: "64-bit Desktop Installer",
    filename: "KOVA-Setup-1.0.0-x64.exe",
    size: "91 MB",
    verification: "Authenticode Signed",
    sha256: "3a7f91c4e2b805d6f1a3c9e7b2d408f6a1c5e3b9d7f204a6c8e1b3d5f709a2c4",
    req: "Windows 10 or Windows 11 (x64)",
  },
];

export function DownloadPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  const copyHash = async (id: string, hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(id);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="max-w-2xl space-y-3">
        <div className="text-xs font-medium text-[#059669]">Desktop packages</div>
        <h1 className="font-display-glass font-semibold text-4xl tracking-[-0.03em] text-[#0F172A]">
          Download KOVA for your workstation
        </h1>
        <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
          Self-contained local installers with automated sandboxed setup and zero dependency conflicts.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {INSTALLERS.map((item) => {
          const Icon = item.id === "macos" ? Laptop : Monitor;
          return (
            <div key={item.id} className="liquid-glass rounded-3xl p-7 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                    <Icon className="w-4 h-4 text-[#059669]" />
                    <span>{item.platform}</span>
                  </div>
                  <span className="rounded-full bg-[#059669]/10 text-[#059669] px-2.5 py-0.5 text-[11px] font-medium">
                    {item.verification}
                  </span>
                </div>

                <div>
                  <div className="font-mono-tech text-sm font-medium text-[#0F172A]">{item.filename}</div>
                  <div className="text-xs text-[#475569] mt-1">
                    {item.arch} · <span className="font-mono-tech">{item.size}</span>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/60 border border-white/90 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#475569]">
                    <span>SHA-256 checksum</span>
                    <button
                      onClick={() => copyHash(item.id, item.sha256)}
                      className="inline-flex items-center gap-1 text-[#0F172A] hover:text-[#059669] font-medium cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3 h-3 text-[#059669]" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                  <div className="font-mono-tech text-[11px] text-[#0F172A] break-all leading-relaxed">
                    {item.sha256}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  onClick={() => setDownloadedId(item.id)}
                  className="w-full rounded-full bg-[#0F172A] hover:bg-[#1E293B] text-white text-sm font-medium py-3 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download {item.platform} ({item.size})</span>
                </button>
                {downloadedId === item.id && (
                  <div className="text-center text-xs text-[#059669]">
                    Package queued: verify {item.sha256.slice(0, 12)}... after download
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="liquid-glass rounded-3xl p-7 space-y-4">
        <h2 className="font-display-glass font-semibold text-lg text-[#0F172A]">Local system requirements</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {[
            ["Operating system", "macOS 13+ or Windows 10/11 64-bit"],
            ["Memory", "4 GB RAM minimum (8 GB recommended)"],
            ["Local disk space", "2 GB free space for local vault and snapshots"],
            ["Network ports", "Outbound HTTPS 443, SMTP 587, IMAP 993"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-white/55 border border-white/85 p-4 space-y-1">
              <div className="text-[#475569]">{k}</div>
              <div className="font-medium text-[#0F172A]">{v}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
