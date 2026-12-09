import { ReactNode, useState } from "react";
import { Menu, X } from "lucide-react";
import { WaterTideCanvas } from "./WaterTideCanvas";
import { useSmoothScroll } from "./MotionPrimitives";

interface MarketingLayoutProps {
  currentPath: string;
  onNavigate: (to: string) => void;
  children: ReactNode;
}

const NAV_LINKS = [
  { label: "Overview", to: "/" },
  { label: "Download", to: "/download" },
  { label: "Security", to: "/security" },
  { label: "Docs", to: "/docs" },
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/legal" },
];

export function KovaGeometricMark({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] border font-mono-tech text-[11px] font-semibold tracking-tight ${
        dark
          ? "border-white/25 bg-white/10 text-white"
          : "border-[#0B0F12]/15 bg-[#0B0F12] text-[#F5F7F6]"
      }`}
    >
      K
    </span>
  );
}

export function MarketingLayout({ currentPath, onNavigate, children }: MarketingLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  useSmoothScroll(true);

  const handleNav = (to: string) => {
    setMobileOpen(false);
    if (to === "/#license") {
      if (currentPath !== "/") {
        onNavigate("/");
        setTimeout(() => {
          document.getElementById("license")?.scrollIntoView({ behavior: "smooth" });
        }, 120);
      } else {
        document.getElementById("license")?.scrollIntoView({ behavior: "smooth" });
      }
      return;
    }
    onNavigate(to);
  };

  const isActive = (to: string) => {
    if (to === "/") return currentPath === "/" || currentPath === "";
    if (to === "/legal") return currentPath.startsWith("/legal") || currentPath.startsWith("/terms");
    return currentPath.startsWith(to);
  };

  return (
    <div className="relative min-h-screen text-[#0B0F12]">
      {/* Real-time WebGL flowing water-caustic background shader */}
      <WaterTideCanvas mode="marketing" />

      {/* Left architectural scroll-depth hairline */}
      <div className="scroll-spine" aria-hidden="true">
        <div className="scroll-spine-fill" />
      </div>

      {/* Persistent floating liquid-glass header */}
      <header className="fixed inset-x-0 top-0 z-40 px-4 sm:px-8 pt-4 pointer-events-none">
        <div className="mx-auto max-w-[1280px] pointer-events-auto">
          <nav
            aria-label="Primary"
            className="tide-glass-pill rounded-full px-3 sm:px-5 h-13 flex items-center justify-between gap-4"
          >
            <button
              onClick={() => handleNav("/")}
              className="inline-flex items-center gap-2.5 px-1 py-1 text-left cursor-pointer"
            >
              <KovaGeometricMark />
              <span className="font-display-tide text-[15px] font-semibold text-[#0B0F12]">
                KOVA
              </span>
              <span className="hidden xl:inline-block h-3.5 w-px bg-[#0B0F12]/12" />
              <span className="hidden xl:inline-block font-mono-tech text-[11px] text-[#435058]">
                Local desktop
              </span>
            </button>

            <div className="hidden md:flex items-center gap-1">
              {NAV_LINKS.map((item) => {
                const active = isActive(item.to);
                return (
                  <button
                    key={item.to}
                    onClick={() => handleNav(item.to)}
                    className={`rounded-full px-3.5 py-1.5 text-[13px] transition-colors cursor-pointer ${
                      active
                        ? "bg-[#0B0F12]/8 text-[#0B0F12] font-medium"
                        : "text-[#435058] hover:text-[#0B0F12] hover:bg-[#0B0F12]/4"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleNav("/#license")}
                className="hidden sm:inline-flex items-center gap-2 rounded-full bg-[#0B0F12] px-4 py-2 text-[13px] font-medium text-[#F5F7F6] hover:bg-[#192127] transition-colors cursor-pointer"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                <span>Buy license — $1,499</span>
              </button>
              <button
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
                className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#0B0F12]/10 bg-white/70 text-[#0B0F12] cursor-pointer"
              >
                {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </nav>

          {mobileOpen && (
            <div className="mt-2 md:hidden tide-glass rounded-2xl p-4 space-y-1">
              {NAV_LINKS.map((item) => (
                <button
                  key={item.to}
                  onClick={() => handleNav(item.to)}
                  className={`block w-full text-left rounded-xl px-3.5 py-2.5 text-sm cursor-pointer ${
                    isActive(item.to) ? "bg-[#0B0F12]/8 font-medium text-[#0B0F12]" : "text-[#435058]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                onClick={() => handleNav("/#license")}
                className="mt-2 w-full rounded-xl bg-[#0B0F12] px-4 py-2.5 text-sm font-medium text-[#F5F7F6] cursor-pointer"
              >
                Buy license — $1,499
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Route transition canvas */}
      <main key={currentPath} className="route-transition pt-24">
        {children}
      </main>

      {/* Architectural 4-column footer */}
      <footer className="border-t border-[#0B0F12]/10 bg-white/45 backdrop-blur-xl mt-28">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <KovaGeometricMark />
              <span className="font-display-tide text-base font-semibold text-[#0B0F12]">KOVA</span>
            </div>
            <p className="text-[13px] leading-relaxed text-[#435058] max-w-xs">
              Local-first B2B buying-signal and plain-text outreach workstation for macOS and Windows.
            </p>
            <p className="font-mono-tech text-[11px] text-[#047857]">
              Local residency · Zero cloud servers
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-[13px] font-medium text-[#0B0F12]">Software</div>
            <ul className="space-y-2 text-[13px] text-[#435058]">
              <li>
                <button onClick={() => handleNav("/")} className="hover:text-[#0B0F12] cursor-pointer">
                  Overview
                </button>
              </li>
              <li>
                <button onClick={() => handleNav("/download")} className="hover:text-[#0B0F12] cursor-pointer">
                  Download installers
                </button>
              </li>
              <li>
                <button onClick={() => handleNav("/app")} className="hover:text-[#0B0F12] cursor-pointer">
                  Open workstation
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="text-[13px] font-medium text-[#0B0F12]">Architecture</div>
            <ul className="space-y-2 text-[13px] text-[#435058]">
              <li>
                <button onClick={() => handleNav("/security")} className="hover:text-[#0B0F12] cursor-pointer">
                  Security and encryption
                </button>
              </li>
              <li>
                <button onClick={() => handleNav("/docs")} className="hover:text-[#0B0F12] cursor-pointer">
                  Quickstart guide
                </button>
              </li>
              <li>
                <button onClick={() => handleNav("/privacy")} className="hover:text-[#0B0F12] cursor-pointer">
                  Zero telemetry policy
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="text-[13px] font-medium text-[#0B0F12]">Ownership</div>
            <ul className="space-y-2 text-[13px] text-[#435058]">
              <li>
                <button onClick={() => handleNav("/#license")} className="hover:text-[#0B0F12] cursor-pointer">
                  Perpetual license ($1,499)
                </button>
              </li>
              <li>
                <button onClick={() => handleNav("/legal")} className="hover:text-[#0B0F12] cursor-pointer">
                  Terms and seat transfers
                </button>
              </li>
            </ul>
            <p className="font-mono-tech text-[11px] text-[#7C8B94] pt-2">
              2 personal hardware seats · Ed25519
            </p>
          </div>
        </div>
        <div className="border-t border-[#0B0F12]/8">
          <div className="mx-auto max-w-[1280px] px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-[12px] text-[#7C8B94]">
            <span>© 2026 KOVA Desktop Software</span>
            <span className="font-mono-tech">Build target: macOS universal & Windows x64</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
