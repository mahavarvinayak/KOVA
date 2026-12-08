import { useEffect, useState } from "react";
import { Download, Inbox, Link2, Radar, Search, Settings, Shield, Users } from "lucide-react";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: "overview" | "connections" | "signals" | "people" | "outbox" | "settings") => void;
  onToggleLinkedInMode: () => void;
  pendingCount: number;
}

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onToggleLinkedInMode,
  pendingCount,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const actions = [
    { label: "Run Signal Scan", shortcut: "⌘S", icon: Radar, run: () => onNavigate("signals") },
    { label: "Switch LinkedIn Mode (Research ↔ Outreach)", shortcut: "⌘L", icon: Shield, run: onToggleLinkedInMode },
    { label: `Review Approval Outbox (${pendingCount} pending)`, shortcut: "⌘O", icon: Inbox, run: () => onNavigate("outbox") },
    { label: "Open Connections Hub (LinkedIn, SMTP, Composio, AI)", shortcut: "⌘C", icon: Link2, run: () => onNavigate("connections") },
    { label: "Browse People Directory", shortcut: "⌘P", icon: Users, run: () => onNavigate("people") },
    { label: "Edit Target ICP & System Settings", shortcut: "⌘,", icon: Settings, run: () => onNavigate("settings") },
    { label: "Export Verified Leads CSV", shortcut: "⌘E", icon: Download, run: () => { window.location.href = "/api/export.csv"; } },
  ].filter((a) => a.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-zinc-950/25 backdrop-blur-[2px] flex items-start justify-center pt-24 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-zinc-200 rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-zinc-200">
          <Search className="w-4 h-4 text-zinc-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search actions, people, signals..."
            className="flex-1 text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none"
          />
          <kbd className="font-mono-tech text-[10px] border border-zinc-200 rounded px-1.5 py-0.5 text-zinc-500">ESC</kbd>
        </div>
        <div className="p-2 max-h-80 overflow-y-auto">
          <div className="px-2.5 py-1.5 font-mono-tech text-[10px] text-zinc-400 uppercase">Quick Actions</div>
          {actions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                onClick={() => {
                  act.run();
                  onClose();
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-zinc-800 hover:bg-zinc-100 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-3.5 h-3.5 text-zinc-500" />
                  {act.label}
                </span>
                <kbd className="font-mono-tech text-[10px] border border-zinc-200 bg-white rounded px-1.5 py-0.5 text-zinc-500">
                  {act.shortcut}
                </kbd>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
