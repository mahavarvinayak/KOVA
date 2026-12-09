import { useEffect, useState } from "react";
import { BarChart3, Download, Inbox, Link2, MessageSquare, Radar, Search, Settings, Shield } from "lucide-react";
import { Lead } from "../api";

export type NavTab = "dashboard" | "signals" | "outbox" | "replies" | "connections" | "analytics" | "settings";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  leads: Lead[];
  onNavigate: (tab: NavTab) => void;
  onSelectLead: (leadId: string) => void;
  onRunScan: () => void;
  onAddSignal: () => void;
  onToggleLinkedInMode: () => void;
  pendingCount: number;
}

export function CommandPalette({
  open,
  onClose,
  leads,
  onNavigate,
  onSelectLead,
  onRunScan,
  onAddSignal,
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

  const q = query.trim().toLowerCase();

  const actions = [
    { label: "Run local signal scan", hint: "Action", icon: Radar, run: onRunScan },
    { label: "Add manual buying signal", hint: "Action", icon: Radar, run: onAddSignal },
    { label: "Toggle LinkedIn Research and Outreach mode", hint: "Policy", icon: Shield, run: onToggleLinkedInMode },
    { label: `Open Outbox (${pendingCount} pending)`, hint: "View", icon: Inbox, run: () => onNavigate("outbox") },
    { label: "Open Replies inbox", hint: "View", icon: MessageSquare, run: () => onNavigate("replies") },
    { label: "Open Connections & DNS shield", hint: "View", icon: Link2, run: () => onNavigate("connections") },
    { label: "Open Analytics & heatmap", hint: "View", icon: BarChart3, run: () => onNavigate("analytics") },
    { label: "Open Settings & Vault", hint: "View", icon: Settings, run: () => onNavigate("settings") },
    {
      label: "Export verified leads CSV",
      hint: "Export",
      icon: Download,
      run: () => {
        window.location.href = "/api/leads/export";
      },
    },
  ].filter((a) => !q || a.label.toLowerCase().includes(q));

  const matchedLeads = q
    ? leads
        .filter((l) => `${l.full_name} ${l.company_name} ${l.title} ${l.email}`.toLowerCase().includes(q))
        .slice(0, 6)
    : leads.slice(0, 4);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0B0F12]/30 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[16px] border border-[#0B0F12]/12 bg-white/95 backdrop-blur-2xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[#0B0F12]/8">
          <Search className="w-4 h-4 text-[#7C8B94]" strokeWidth={1.5} />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to contact, tab, or workstation command"
            className="flex-1 text-sm text-[#0B0F12] placeholder:text-[#7C8B94] focus:outline-none bg-transparent"
          />
          <kbd className="font-mono-tech text-[11px] border border-[#0B0F12]/10 rounded-[6px] px-1.5 py-0.5 text-[#435058]">
            Esc
          </kbd>
        </div>

        <div className="p-2 max-h-96 overflow-y-auto space-y-2">
          {matchedLeads.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[11px] font-medium text-[#7C8B94]">Contacts and signals</div>
              {matchedLeads.map((l) => (
                <button
                  key={l.id}
                  onClick={() => {
                    onSelectLead(l.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-[10px] text-xs text-[#0B0F12] hover:bg-[#0B0F12]/5 cursor-pointer"
                >
                  <span>
                    {l.full_name} <span className="text-[#435058]">· {l.company_name}</span>
                  </span>
                  <span className="font-mono-tech text-[11px] text-[#047857]">{l.icp_score}%</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="px-2.5 py-1 text-[11px] font-medium text-[#7C8B94]">Workstation actions</div>
            {actions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.label}
                  onClick={() => {
                    act.run();
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-[10px] text-xs text-[#0B0F12] hover:bg-[#0B0F12]/5 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-3.5 h-3.5 text-[#435058]" strokeWidth={1.5} />
                    {act.label}
                  </span>
                  <span className="font-mono-tech text-[11px] text-[#7C8B94]">{act.hint}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
