import { ReactNode } from "react";

export type MarketingRoute = "/" | "/download" | "/security" | "/docs" | "/privacy" | "/legal";

interface Props {
  currentPath: string;
  onNavigate: (to: string) => void;
  children: ReactNode;
}

const NAV_ITEMS: { label: string; to: MarketingRoute }[] = [
  { label: "Overview", to: "/" },
  { label: "Download", to: "/download" },
  { label: "Security", to: "/security" },
  { label: "Docs", to: "/docs" },
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/legal" },
];

export function MarketingLayout({ currentPath, onNavigate, children }: Props) {
  const goCheckout = () => {
    if (currentPath !== "/") {
      onNavigate("/");
      setTimeout(() => {
        document.getElementById("checkout")?.scrollIntoView({ behavior: "smooth" });
      }, 140);
    } else {
      document.getElementById("checkout")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen daylight-canvas text-[#0F172A] relative flex flex-col">
      {/* Persistent Floating Liquid Glass Navbar */}
      <div className="fixed top-4 left-0 right-0 z-40 px-4 sm:px-6 pointer-events-none">
        <header className="max-w-6xl mx-auto h-14 px-4 sm:px-5 rounded-full liquid-glass-pill pointer-events-auto flex items-center justify-between gap-4">
          <button
            onClick={() => onNavigate("/")}
            className="inline-flex items-center gap-2.5 text-left focus:outline-none"
          >
            <span className="w-7 h-7 rounded-full border border-slate-900/12 bg-white/80 flex items-center justify-center shadow-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-[#059669]" />
            </span>
            <span className="font-display-glass font-semibold tracking-tight text-sm text-[#0F172A]">
              KOVA
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#475569]">
            {NAV_ITEMS.map((item) => {
              const active =
                item.to === "/"
                  ? currentPath === "/"
                  : currentPath.startsWith(item.to);
              return (
                <button
                  key={item.to}
                  onClick={() => onNavigate(item.to)}
                  className={`transition-colors cursor-pointer ${
                    active
                      ? "text-[#0F172A] font-semibold"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={goCheckout}
              className="rounded-full bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-medium px-4 py-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              Buy license — $1,499
            </button>
          </div>
        </header>

        {/* Compact mobile link row */}
        <nav className="md:hidden max-w-6xl mx-auto mt-2 px-3 py-1.5 rounded-full liquid-glass-pill pointer-events-auto flex items-center justify-center gap-4 text-[11px] font-medium text-[#475569] overflow-x-auto">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.to}
              onClick={() => onNavigate(item.to)}
              className={currentPath === item.to ? "text-[#0F172A] font-semibold" : ""}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 pt-24 md:pt-20 route-transition" key={currentPath}>
        {children}
      </div>

      {/* Clean Minimal 4-Column Liquid Glass Footer */}
      <footer className="relative z-10 mt-20 px-4 sm:px-6 pb-10">
        <div className="max-w-6xl mx-auto rounded-3xl liquid-glass p-8 sm:p-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-xs">
            <div className="col-span-2 md:col-span-1 space-y-2.5">
              <div className="inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#059669]" />
                <span className="font-display-glass font-semibold text-sm text-[#0F172A]">KOVA</span>
              </div>
              <p className="text-[#475569] leading-relaxed">
                Local-first B2B buying-signal and outreach workstation for macOS and Windows.
              </p>
              <div className="font-mono-tech text-[11px] text-[#94A3B8]">
                On-device execution only
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="font-medium text-[#0F172A]">Product</div>
              <ul className="space-y-2 text-[#475569]">
                <li>
                  <button onClick={() => onNavigate("/")} className="hover:text-[#0F172A] cursor-pointer">
                    Overview
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigate("/download")} className="hover:text-[#0F172A] cursor-pointer">
                    Download installers
                  </button>
                </li>
                <li>
                  <button onClick={goCheckout} className="hover:text-[#0F172A] cursor-pointer">
                    Perpetual license
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigate("/app")} className="hover:text-[#0F172A] cursor-pointer">
                    Open workstation UI
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="font-medium text-[#0F172A]">Architecture</div>
              <ul className="space-y-2 text-[#475569]">
                <li>
                  <button onClick={() => onNavigate("/security")} className="hover:text-[#0F172A] cursor-pointer">
                    Security &amp; encryption
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigate("/docs")} className="hover:text-[#0F172A] cursor-pointer">
                    Quickstart docs
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigate("/privacy")} className="hover:text-[#0F172A] cursor-pointer">
                    Zero telemetry guarantee
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="font-medium text-[#0F172A]">Legal</div>
              <ul className="space-y-2 text-[#475569]">
                <li>
                  <button onClick={() => onNavigate("/legal")} className="hover:text-[#0F172A] cursor-pointer">
                    2-Seat Perpetual EULA
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigate("/legal")} className="hover:text-[#0F172A] cursor-pointer">
                    Terms of service
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigate("/legal")} className="hover:text-[#0F172A] cursor-pointer">
                    Seat transfer policy
                  </button>
                </li>
                <li>
                  <button onClick={() => onNavigate("/legal")} className="hover:text-[#0F172A] cursor-pointer">
                    Open-source notices
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-900/8 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#94A3B8] font-mono-tech">
            <span>KOVA Desktop Workstation</span>
            <span>Two personal seats · Perpetual local ownership</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
