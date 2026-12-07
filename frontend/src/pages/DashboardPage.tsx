import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Archive,
  CheckCircle2,
  Download,
  Home,
  Inbox,
  KeyRound,
  Radar,
  RefreshCw,
  Send,
  Settings,
  Terminal,
} from "lucide-react";
import { api, HealthData, Lead, OutboxItem } from "../api";
import { KovaCanvas3D } from "../components/KovaCanvas3D";
import { LeadProofPanel } from "../components/LeadProofPanel";
import { IcpReadinessCard, PacerDialCard, PipelineVelocityCard } from "../components/TelemetryWidgets";

type Tab = "overview" | "signals" | "outbox" | "settings" | "mcp";

declare global {
  interface Window {
    kovaDesktop?: {
      getAppInfo: () => Promise<{ version: string; isPackaged: boolean; port: number }>;
      checkOta: () => Promise<{ checked: boolean; reason?: string; error?: string }>;
      installOta: () => Promise<{ started: boolean }>;
    };
  }
}

export function DashboardPage({ onBackLanding }: { onBackLanding: () => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [health, setHealth] = useState<HealthData | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stageFilter, setStageFilter] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [selectedMcp, setSelectedMcp] = useState<Record<string, unknown> | null>(null);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("React Python Engineer");
  const [location, setLocation] = useState("Remote");
  const [csvText, setCsvText] = useState("");
  const [busySignals, setBusySignals] = useState(false);

  const [dnsDomain, setDnsDomain] = useState("finstacksystems.com");
  const [dnsRes, setDnsRes] = useState<string | null>(null);
  const [customCap, setCustomCap] = useState(100);
  const [licenseToken, setLicenseToken] = useState("");
  const [smtpCfg, setSmtpCfg] = useState({ host: "", port: 587, username: "", password: "" });

  const [mcpLeadId, setMcpLeadId] = useState("kova_ld_20261207_0042");
  const [mcpOutput, setMcpOutput] = useState<string>("");

  const notify = (text: string) => {
    setToast(text);
    setTimeout(() => setToast(null), 4000);
  };

  const loadAll = useCallback(async () => {
    const [h, l, ob] = await Promise.all([
      api.health(),
      api.listLeads(stageFilter || undefined),
      api.listOutbox(),
    ]);
    setHealth(h);
    setCustomCap(h.linkedin.daily_limit);
    setLeads(l.leads);
    setOutbox(ob.items);

    const targetId = selectedLead?.id || l.leads[0]?.id;
    if (targetId) {
      const detail = await api.getLead(targetId).catch(() => null);
      if (detail) {
        setSelectedLead(detail.lead);
        setSelectedMcp(detail.mcp_payload);
      }
    }
  }, [stageFilter, selectedLead?.id]);

  useEffect(() => {
    loadAll().catch((e) => notify(e.message));
  }, [stageFilter]);

  const selectLeadRow = async (id: string) => {
    const detail = await api.getLead(id);
    setSelectedLead(detail.lead);
    setSelectedMcp(detail.mcp_payload);
  };

  const handleRunJobSpy = async () => {
    setBusySignals(true);
    try {
      const res = await api.runSignals(searchTerm, location, 5);
      notify(`JobSpy discovered ${res.discovered} hiring signals.`);
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : "JobSpy failed");
    } finally {
      setBusySignals(false);
    }
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) return;
    setBusySignals(true);
    try {
      const res = await api.importCsv(csvText);
      notify(`Imported ${res.imported_count} leads into kova.db.`);
      setCsvText("");
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : "CSV import failed");
    } finally {
      setBusySignals(false);
    }
  };

  const handleLinkedInUpdate = async (patch: {
    mode?: string;
    preset?: string;
    custom_limit?: number;
    clear_breaker?: boolean;
  }) => {
    try {
      const updated = await api.setLinkedInPolicy(patch);
      setCustomCap(updated.daily_limit);
      notify(`LinkedIn: ${updated.mode} · ${updated.daily_limit}/day`);
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Policy update failed");
    }
  };

  const handleApproveItem = async (draftId: string) => {
    try {
      await api.approveDraft(draftId);
      notify("Approved draft in Outbox.");
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Approval failed");
    }
  };

  const handleSendItem = async (draftId: string) => {
    if (!smtpCfg.host || !smtpCfg.username || !smtpCfg.password) {
      notify("Enter SMTP host, username, and password first.");
      return;
    }
    try {
      const res = await api.sendDraft(draftId, smtpCfg);
      notify(`Sent plain-text email (${res.message_id}).`);
      await loadAll();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Send failed");
    }
  };

  const totalLeads = Object.values(health?.stage_counts || {}).reduce((a, b) => a + b, 0);
  const avgIcp = leads.length ? Math.round(leads.reduce((s, x) => s + x.icp_score, 0) / leads.length) : 0;

  return (
    <div className="min-h-screen text-[#F4F4F5] flex flex-col">
      {/* Frameless-ready Windows Header (leaves right room for titleBarOverlay controls) */}
      <header className="app-drag h-11 border-b border-white/[0.06] bg-[#090A0C]/90 backdrop-blur-xl px-4 pr-36 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="app-no-drag flex items-center gap-3">
          <button
            onClick={onBackLanding}
            className="inline-flex items-center gap-2 font-display text-sm font-semibold text-zinc-100 hover:text-[#E8C8A9] transition"
          >
            <span className="h-2 w-2 rounded-full bg-[#E8C8A9]" />
            KOVA
          </button>
          <span className="font-mono-tech text-[10px] text-zinc-500 hidden sm:inline">
            v{health?.engine_version || "1.0.0"} · {health?.license.status || "SYNC"}
          </span>
        </div>

        {/* Center Floating Pill Nav */}
        <nav className="app-no-drag flex items-center gap-1 rounded-full border border-white/10 bg-[#111316] p-0.5">
          {(
            [
              ["overview", "Overview", Activity],
              ["signals", "Signals", Radar],
              ["outbox", `Outbox (${health?.outbox_pending ?? 0})`, Inbox],
              ["settings", "Pacer & Mail", Settings],
              ["mcp", "/mcp", Terminal],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition ${
                tab === id ? "bg-[#F4F4F5] text-[#090A0C] font-semibold" : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{label}</span>
            </button>
          ))}
        </nav>

        <div className="app-no-drag flex items-center gap-2">
          <a
            href="/api/export.csv"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#111316] px-2.5 py-1 text-[11px] text-zinc-300 hover:text-white"
          >
            <Download className="w-3 h-3 text-[#E8C8A9]" /> CSV
          </a>
          <button
            onClick={() => loadAll()}
            title="Refresh"
            className="rounded-lg border border-white/10 bg-[#111316] p-1.5 text-zinc-400 hover:text-white"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        </div>
      </header>

      {toast && (
        <div className="bg-[#16181D] border-b border-[#E8C8A9]/30 px-4 py-1.5 text-[11px] font-mono-tech text-[#E8C8A9] text-center">
          {toast}
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto p-5 space-y-5">
        {tab === "overview" && (
          <>
            {/* Top @marcelodesignxh Bento Row: Focal Champagne + Velocity + Pacer Dial */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Signature Single Warm Focal Block */}
              <div className="lg:col-span-5 kova-focal-light rounded-2xl p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#2A2019]">
                    Total Verified Pipeline
                  </span>
                  <span className="font-mono-tech text-[10px] rounded-full bg-[#090A0C]/80 px-2.5 py-0.5 text-[#E8C8A9]">
                    WAL LIVE
                  </span>
                </div>

                <div className="my-5 flex items-end justify-between gap-4">
                  <div>
                    <div className="font-display text-4xl font-bold tracking-tight text-[#090A0C]">
                      {totalLeads} Leads
                    </div>
                    <div className="text-xs font-medium text-[#2A2019] mt-1">
                      {health?.outbox_pending ?? 0} awaiting Outbox approval
                    </div>
                  </div>
                  {/* Subtle monochrome mini waveform bars */}
                  <div className="flex items-end gap-1 h-12">
                    {[38, 62, 48, 84, 56, 95, 76].map((h, i) => (
                      <div
                        key={i}
                        style={{ height: `${h}%` }}
                        className="w-1.5 rounded-full bg-[#090A0C]/45"
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono-tech text-zinc-200 bg-[#090A0C]/65 rounded-xl px-3 py-2">
                  <span className="truncate">{health?.kova_home || "~/.kova"}</span>
                  <button onClick={onBackLanding} className="inline-flex items-center gap-1 text-[#E8C8A9] shrink-0">
                    <Home className="w-3 h-3" /> Landing
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4">
                <PipelineVelocityCard
                  stageCounts={health?.stage_counts || {}}
                  selectedStage={stageFilter}
                  onSelectStage={setStageFilter}
                />
              </div>

              <div className="lg:col-span-3">
                <PacerDialCard policy={health?.linkedin || null} onUpdate={handleLinkedInUpdate} />
              </div>
            </div>

            {/* Middle Row: 3D Stage Monoliths + Quality Gauge */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 kova-card rounded-2xl p-4 flex flex-col">
                <div className="flex items-center justify-between px-1 mb-1">
                  <span className="font-mono-tech text-[10px] text-zinc-400">
                    SPATIAL STAGE MONOLITHS {stageFilter ? `· FILTERED: ${stageFilter}` : "· CLICK BLADE TO FILTER"}
                  </span>
                  {stageFilter && (
                    <button
                      onClick={() => setStageFilter(null)}
                      className="font-mono-tech text-[10px] text-[#E8C8A9] hover:underline"
                    >
                      Reset Filter
                    </button>
                  )}
                </div>
                <KovaCanvas3D
                  mode="radar"
                  stageCounts={health?.stage_counts}
                  selectedStage={stageFilter}
                  onSelectStage={setStageFilter}
                  className="h-40 rounded-xl bg-[#08090B]"
                />
              </div>

              <div className="lg:col-span-4">
                <IcpReadinessCard
                  avgIcp={avgIcp}
                  outboxPending={health?.outbox_pending ?? 0}
                  licenseStatus={health?.license.status || "UNLICENSED"}
                />
              </div>
            </div>

            {/* Bottom Split: Decision Makers Feed + Proof Inspector */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-4 kova-card rounded-2xl p-4 flex flex-col gap-2 max-h-[540px] overflow-y-auto">
                <div className="font-mono-tech text-[10px] text-zinc-400 pb-2 border-b border-white/[0.06] flex justify-between">
                  <span>DECISION MAKERS ({leads.length})</span>
                  <span>ICP</span>
                </div>
                {leads.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => selectLeadRow(item.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      selectedLead?.id === item.id
                        ? "border-[#E8C8A9]/55 bg-[#E8C8A9]/8"
                        : "border-white/[0.06] bg-[#0B0C0E] hover:border-white/15"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-xs text-zinc-100 truncate">{item.full_name}</span>
                      <span className="font-dot text-sm text-[#E8C8A9]">{item.icp_score}</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                      {item.title} · {item.company_name}
                    </div>
                    <div className="font-mono-tech text-[10px] text-zinc-500 mt-1.5 flex justify-between">
                      <span>{item.email_status}</span>
                      <span>{item.stage}</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="lg:col-span-8">
                <LeadProofPanel lead={selectedLead} mcpPayload={selectedMcp} onRefresh={loadAll} />
              </div>
            </div>
          </>
        )}

        {tab === "signals" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="kova-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold">Stage 1 · JobSpy Hiring Signal Discovery</h2>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-mono-tech text-[10px] text-zinc-400">SEARCH ROLE / STACK</label>
                  <input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#090A0C] px-3 py-2 text-zinc-100"
                  />
                </div>
                <div>
                  <label className="font-mono-tech text-[10px] text-zinc-400">LOCATION</label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#090A0C] px-3 py-2 text-zinc-100"
                  />
                </div>
                <button
                  disabled={busySignals}
                  onClick={handleRunJobSpy}
                  className="rounded-xl bg-[#F4F4F5] px-4 py-2 text-xs font-semibold text-[#090A0C] hover:bg-[#E8C8A9] disabled:opacity-50"
                >
                  {busySignals ? "Running JobSpy..." : "Run JobSpy Signal Scrape"}
                </button>
              </div>
            </div>

            <div className="kova-card rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold">Import Prospect CSV</h2>
              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={"full_name,title,company_name,company_domain,email,proof_hook,icp_score\nElena Rostova,CTO,Relay Cloud,relaycloud.io,elena@relaycloud.io,Hiring 3 backend engineers,88"}
                className="w-full rounded-xl border border-white/10 bg-[#090A0C] p-3 font-mono-tech text-[11px] text-zinc-100"
              />
              <button
                disabled={busySignals || !csvText.trim()}
                onClick={handleImportCsv}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs text-zinc-100 hover:border-[#E8C8A9]/60 disabled:opacity-40"
              >
                Import CSV into SQLite WAL
              </button>
            </div>
          </div>
        )}

        {tab === "outbox" && (
          <div className="space-y-4">
            <div className="kova-card rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <input
                placeholder="SMTP Host (e.g. smtp.gmail.com)"
                value={smtpCfg.host}
                onChange={(e) => setSmtpCfg({ ...smtpCfg, host: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#090A0C] px-3 py-2 text-zinc-100"
              />
              <input
                type="number"
                placeholder="587"
                value={smtpCfg.port}
                onChange={(e) => setSmtpCfg({ ...smtpCfg, port: Number(e.target.value) })}
                className="rounded-xl border border-white/10 bg-[#090A0C] px-3 py-2 text-zinc-100"
              />
              <input
                placeholder="Sender Email / Username"
                value={smtpCfg.username}
                onChange={(e) => setSmtpCfg({ ...smtpCfg, username: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#090A0C] px-3 py-2 text-zinc-100"
              />
              <input
                type="password"
                placeholder="App Password"
                value={smtpCfg.password}
                onChange={(e) => setSmtpCfg({ ...smtpCfg, password: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#090A0C] px-3 py-2 text-zinc-100"
              />
            </div>

            <div className="space-y-3">
              {outbox.map((item) => (
                <div key={item.id} className="kova-card rounded-2xl p-5 flex flex-col md:flex-row justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-semibold text-sm">{item.full_name}</span>
                      <span className="font-mono-tech text-[11px] text-zinc-400">
                        {item.company_name} · {item.email}
                      </span>
                      <span className="font-mono-tech text-[10px] rounded-full border border-white/12 px-2.5 py-0.5 text-[#E8C8A9]">
                        {item.approval_status}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-zinc-200">{item.subject}</div>
                    <p className="text-xs text-zinc-400 max-w-3xl">{item.body}</p>
                    <div className="font-mono-tech text-[11px] text-zinc-500">Human Score: {item.human_score}/100</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.approval_status === "PENDING_HUMAN_APPROVAL" && (
                      <button
                        onClick={() => handleApproveItem(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8C8A9]/50 px-3.5 py-2 text-xs text-[#E8C8A9] hover:bg-[#E8C8A9]/10"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                    )}
                    {item.approval_status === "APPROVED" && (
                      <button
                        onClick={() => handleSendItem(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4F4F5] px-3.5 py-2 text-xs font-semibold text-[#090A0C] hover:bg-[#E8C8A9]"
                      >
                        <Send className="w-3.5 h-3.5" /> Send (Port 587)
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "settings" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-4">
              <PacerDialCard policy={health?.linkedin || null} onUpdate={handleLinkedInUpdate} />
              <div className="kova-card rounded-2xl p-5 space-y-2">
                <div className="flex justify-between font-mono-tech text-[11px] text-zinc-400">
                  <span>CUSTOM SLIDER OVERRIDE</span>
                  <span className="text-[#E8C8A9]">{customCap} / day</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={500}
                  step={5}
                  value={customCap}
                  onChange={(e) => setCustomCap(Number(e.target.value))}
                  onMouseUp={() => handleLinkedInUpdate({ custom_limit: customCap })}
                  onTouchEnd={() => handleLinkedInUpdate({ custom_limit: customCap })}
                  className="w-full accent-[#E8C8A9]"
                />
                {health?.linkedin.risk_warning && (
                  <p className="text-[11px] text-amber-300/90">{health.linkedin.risk_warning}</p>
                )}
              </div>
            </div>

            <div className="kova-card rounded-2xl p-6 space-y-4 text-xs">
              <h2 className="font-display text-lg font-semibold">Sender DNS, Backup, License &amp; OTA</h2>

              <div className="flex gap-2">
                <input
                  value={dnsDomain}
                  onChange={(e) => setDnsDomain(e.target.value)}
                  placeholder="senderdomain.com"
                  className="flex-1 rounded-xl border border-white/10 bg-[#090A0C] px-3 py-2 font-mono-tech"
                />
                <button
                  onClick={async () => {
                    try {
                      const d = await api.auditDns(dnsDomain);
                      setDnsRes(`${d.status} (MX: ${d.mx_hosts.join(", ") || "none"})`);
                    } catch (e) {
                      setDnsRes(e instanceof Error ? e.message : "DNS check failed");
                    }
                  }}
                  className="rounded-xl border border-white/15 px-3.5 py-2 hover:border-[#E8C8A9]/50"
                >
                  Check DNS
                </button>
              </div>
              {dnsRes && <div className="font-mono-tech text-[11px] text-[#E8C8A9]">{dnsRes}</div>}

              <div className="pt-3 border-t border-white/[0.06] flex gap-2">
                <input
                  value={licenseToken}
                  onChange={(e) => setLicenseToken(e.target.value)}
                  placeholder="KOVA1.<payload>.<sig>"
                  className="flex-1 rounded-xl border border-white/10 bg-[#090A0C] px-3 py-2 font-mono-tech"
                />
                <button
                  onClick={async () => {
                    try {
                      const r = await api.activateLicense(licenseToken);
                      notify(`License active for ${r.holder}`);
                      await loadAll();
                    } catch (e) {
                      notify(e instanceof Error ? e.message : "Invalid license");
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F4F4F5] px-3.5 py-2 font-semibold text-[#090A0C] hover:bg-[#E8C8A9]"
                >
                  <KeyRound className="w-3.5 h-3.5" /> Activate
                </button>
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                <button
                  onClick={async () => {
                    const b = await api.createBackup();
                    notify(`Backup saved: ${b.snapshot_dir}`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2 hover:border-[#E8C8A9]/50"
                >
                  <Archive className="w-3.5 h-3.5 text-[#E8C8A9]" /> Snapshot WAL DB
                </button>

                <button
                  onClick={async () => {
                    if (!window.kovaDesktop) {
                      notify("Desktop OTA checks run inside KOVA.exe.");
                      return;
                    }
                    const ota = await window.kovaDesktop.checkOta();
                    notify(ota.checked ? "OTA manifest checked." : ota.reason || ota.error || "OTA idle");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2 hover:border-[#E8C8A9]/50"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#E8C8A9]" /> Check Desktop OTA
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "mcp" && (
          <div className="kova-card rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold">/mcp JSON-RPC Live Console</h2>
                <p className="font-mono-tech text-[11px] text-zinc-400">POST /mcp · Local endpoint for Claude, Gemini &amp; Cursor</p>
              </div>
              <div className="flex gap-2">
                <input
                  value={mcpLeadId}
                  onChange={(e) => setMcpLeadId(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#090A0C] px-3 py-1.5 font-mono-tech text-xs"
                />
                <button
                  onClick={async () => {
                    const res = await api.callMcp("tools/call", {
                      name: "kova_get_lead",
                      arguments: { lead_id: mcpLeadId },
                    });
                    setMcpOutput(JSON.stringify(res, null, 2));
                  }}
                  className="rounded-xl bg-[#F4F4F5] px-3.5 py-1.5 text-xs font-semibold text-[#090A0C] hover:bg-[#E8C8A9]"
                >
                  Invoke kova_get_lead
                </button>
                <button
                  onClick={async () => {
                    const res = await api.callMcp("tools/list");
                    setMcpOutput(JSON.stringify(res, null, 2));
                  }}
                  className="rounded-xl border border-white/15 px-3.5 py-1.5 text-xs text-zinc-200"
                >
                  tools/list
                </button>
              </div>
            </div>
            <pre className="rounded-xl border border-white/10 bg-[#08090B] p-4 font-mono-tech text-[11px] text-zinc-300 overflow-x-auto max-h-96">
              {mcpOutput || "// Click tools/list or Invoke kova_get_lead to inspect live JSON-RPC output."}
            </pre>
          </div>
        )}
      </main>
    </div>
  );
}
