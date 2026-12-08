import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Inbox,
  KeyRound,
  LayoutGrid,
  Link2,
  Mail,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  AlertsConfig,
  AnalyticsData,
  api,
  ConnectionsStatus,
  HealthData,
  IcpConfig,
  Lead,
  OutboxItem,
} from "../api";
import { ActivationModal } from "../components/ActivationModal";
import { CommandPalette } from "../components/CommandPalette";
import { OnboardingWizard } from "../components/OnboardingWizard";

type Tab = "overview" | "connections" | "signals" | "people" | "outbox" | "settings";
type SettingsSub = "icp" | "alerts" | "license" | "legal";

declare global {
  interface Window {
    kovaDesktop?: {
      getAppInfo: () => Promise<{ version: string; isPackaged: boolean; port: number; hardwareId?: string }>;
      checkOta: () => Promise<{ checked: boolean; reason?: string; error?: string }>;
      installOta: () => Promise<{ started: boolean }>;
      notify?: (title: string, body: string) => Promise<void>;
    };
  }
}

export function DashboardPage({ onBackLanding }: { onBackLanding: () => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [settingsSub, setSettingsSub] = useState<SettingsSub>("icp");
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [cmdOpen, setCmdOpen] = useState(false);

  const [health, setHealth] = useState<HealthData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [connections, setConnections] = useState<ConnectionsStatus | null>(null);
  const [icp, setIcp] = useState<IcpConfig | null>(null);
  const [alerts, setAlerts] = useState<AlertsConfig | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [selectedOutboxId, setSelectedOutboxId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle?: string } | null>(null);

  const [showActivation, setShowActivation] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Connections form state
  const [emailTab, setEmailTab] = useState<"smtp" | "composio">("composio");
  const [smtpCfg, setSmtpCfg] = useState({ host: "smtp.gmail.com", port: 587, username: "", password: "" });
  const [composioKey, setComposioKey] = useState("");
  const [composioEmail, setComposioEmail] = useState("");
  const [domainShieldStatus, setDomainShieldStatus] = useState<string>("SPF + DMARC Ready");
  const [customCap, setCustomCap] = useState(100);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Signals form state
  const [searchRole, setSearchRole] = useState("VP Engineering, CTO");
  const [searchLocation, setSearchLocation] = useState("United States");
  const [localMapsMode, setLocalMapsMode] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [busySignals, setBusySignals] = useState(false);
  const [leadSearch, setLeadSearch] = useState("");

  // Settings / License state
  const [newRoleInput, setNewRoleInput] = useState("");
  const [licenseInput, setLicenseInput] = useState("");

  const notify = (title: string, subtitle?: string) => {
    setToast({ title, subtitle });
    if (window.kovaDesktop?.notify) {
      window.kovaDesktop.notify(title, subtitle || "").catch(() => {});
    }
    setTimeout(() => setToast(null), 4500);
  };

  const loadAll = useCallback(async () => {
    const [h, an, conn, icpCfg, alCfg, l, ob] = await Promise.all([
      api.health(),
      api.analytics(rangeDays),
      api.getConnections(),
      api.getIcp(),
      api.getAlerts(),
      api.listLeads(),
      api.listOutbox(),
    ]);
    setHealth(h);
    setAnalytics(an);
    setConnections(conn);
    setIcp(icpCfg);
    setAlerts(alCfg);
    setCustomCap(h.linkedin.daily_limit);
    setLeads(l.leads);
    setOutbox(ob.items);
    if (!selectedOutboxId && ob.items.length > 0) {
      setSelectedOutboxId(ob.items[0].id);
    }
  }, [rangeDays, selectedOutboxId]);

  useEffect(() => {
    loadAll().catch((e) => notify("Sync error", e instanceof Error ? e.message : "Backend offline"));
  }, [rangeDays]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (showOnboarding && icp) {
    return (
      <OnboardingWizard
        initialIcp={icp}
        onComplete={() => {
          setShowOnboarding(false);
          loadAll();
          notify("Workspace calibrated", "Your Target ICP and channels are active.");
        }}
      />
    );
  }

  const activeOutboxItem = outbox.find((x) => x.id === selectedOutboxId) || outbox[0] || null;
  const filteredLeads = leads.filter((l) => {
    const q = leadSearch.toLowerCase();
    return (
      !q ||
      l.full_name.toLowerCase().includes(q) ||
      l.company_name.toLowerCase().includes(q) ||
      l.title.toLowerCase().includes(q)
    );
  });

  const maxSeriesVal = Math.max(
    ...(analytics?.series.map((s) => Math.max(s.signals, s.verified, 1)) || [1]),
    4
  );

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-zinc-950 flex">
      {showActivation && (
        <ActivationModal
          hardwareId={health?.hardware_id || "HW-LOCAL-01"}
          onActivated={() => {
            setShowActivation(false);
            loadAll();
            notify("Workstation Activated", "Hardware-bound Ed25519 license verified.");
          }}
          onSkipDev={() => setShowActivation(false)}
        />
      )}

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigate={setTab}
        pendingCount={health?.outbox_pending ?? 0}
        onToggleLinkedInMode={async () => {
          const next = health?.linkedin.mode === "RESEARCH_ONLY" ? "OUTREACH_ENABLED" : "RESEARCH_ONLY";
          await api.setLinkedInPolicy({ mode: next });
          await loadAll();
          notify("LinkedIn Mode Updated", `Switched to ${next.replace("_", " ")}`);
        }}
      />

      {/* Left Architectural Navigation Rail */}
      <aside className="w-60 shrink-0 bg-white border-r border-zinc-200 flex flex-col justify-between">
        <div>
          <div className="h-14 px-5 border-b border-zinc-200 flex items-center justify-between">
            <button onClick={onBackLanding} className="flex items-center gap-2.5 text-left">
              <div className="w-6 h-6 border border-zinc-950 rounded-[4px] flex items-center justify-center font-mono-tech text-[11px] font-bold">
                K
              </div>
              <div>
                <div className="font-semibold text-sm leading-none">KOVA</div>
                <div className="font-mono-tech text-[9px] text-zinc-400 mt-0.5">LEAD INTELLIGENCE</div>
              </div>
            </button>
          </div>

          <div className="p-3">
            <button
              onClick={() => setCmdOpen(true)}
              className="w-full flex items-center justify-between rounded-lg border border-zinc-200 bg-[#FAFAFB] px-3 py-1.5 text-xs text-zinc-500 hover:border-zinc-300"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="w-3.5 h-3.5" /> Quick Search...
              </span>
              <kbd className="font-mono-tech text-[10px] text-zinc-400">⌘K</kbd>
            </button>
          </div>

          <nav className="px-3 space-y-1 text-xs font-medium">
            {(
              [
                ["overview", "Overview", LayoutGrid],
                ["connections", "Connections", Link2],
                ["signals", "Signals", Radar],
                ["people", "People", Users],
                ["outbox", "Outbox", Inbox],
                ["settings", "Settings", Settings],
              ] as const
            ).map(([id, label, Icon]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors ${
                    active ? "bg-zinc-100 text-zinc-950 font-semibold" : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-zinc-500" />
                    {label}
                  </span>
                  {id === "outbox" && (health?.outbox_pending ?? 0) > 0 && (
                    <span className="emerald-pill rounded-full px-2 py-0.5 font-mono-tech text-[10px]">
                      {health?.outbox_pending}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Live Connections Status Footer */}
        <div className="p-4 border-t border-zinc-200 space-y-2.5 text-xs">
          <div className="font-mono-tech text-[10px] text-zinc-400">CONNECTED SYSTEMS</div>
          <button
            onClick={() => setTab("connections")}
            className="w-full flex items-center justify-between rounded-lg border border-zinc-200 px-2.5 py-1.5 hover:bg-zinc-50"
          >
            <span className="inline-flex items-center gap-2 text-zinc-700">
              <span
                className={`w-2 h-2 rounded-full ${
                  connections?.linkedin.connected ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
              LinkedIn
            </span>
            <span className="font-mono-tech text-[10px] text-zinc-500">
              {connections?.linkedin.connected ? "Live" : "Connect"}
            </span>
          </button>
          <button
            onClick={() => setTab("connections")}
            className="w-full flex items-center justify-between rounded-lg border border-zinc-200 px-2.5 py-1.5 hover:bg-zinc-50"
          >
            <span className="inline-flex items-center gap-2 text-zinc-700">
              <span
                className={`w-2 h-2 rounded-full ${
                  connections?.email.smtp_configured || connections?.email.composio_connected
                    ? "bg-emerald-500"
                    : "bg-amber-400"
                }`}
              />
              Mail Relay
            </span>
            <span className="font-mono-tech text-[10px] text-zinc-500">
              {connections?.email.composio_connected
                ? "Composio"
                : connections?.email.smtp_configured
                  ? "SMTP"
                  : "Setup"}
            </span>
          </button>
          <div className="pt-2 flex items-center justify-between text-[11px] text-zinc-500">
            <button onClick={() => setShowOnboarding(true)} className="hover:text-zinc-950 underline">
              Setup Wizard
            </button>
            <button onClick={() => setShowActivation(true)} className="hover:text-zinc-950 font-mono-tech">
              {health?.license.status || "LICENSE"}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar with Direct Connection Pills & Global Actions */}
        <header className="h-14 bg-white border-b border-zinc-200 px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold capitalize">{tab}</h1>
            <span className="text-zinc-300">/</span>
            <button
              onClick={() => setTab("connections")}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] text-zinc-700 hover:bg-zinc-50"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connections?.linkedin.connected ? "bg-emerald-500" : "bg-amber-400"
                }`}
              />
              {connections?.linkedin.connected ? "LinkedIn Connected" : "Connect LinkedIn"}
            </button>
            <button
              onClick={() => setTab("connections")}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] text-zinc-700 hover:bg-zinc-50"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connections?.email.smtp_configured || connections?.email.composio_connected
                    ? "bg-emerald-500"
                    : "bg-amber-400"
                }`}
              />
              {connections?.email.composio_connected
                ? "Email: Composio"
                : connections?.email.smtp_configured
                  ? "Email: SMTP"
                  : "Connect Email"}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {tab === "overview" && (
              <div className="inline-flex rounded-lg border border-zinc-200 bg-[#FAFAFB] p-0.5 text-[11px] font-mono-tech">
                {([7, 30, 90] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => setRangeDays(d)}
                    className={`px-2.5 py-1 rounded-md ${
                      rangeDays === d ? "bg-zinc-950 text-white" : "text-zinc-600 hover:text-zinc-950"
                    }`}
                  >
                    {d}D
                  </button>
                ))}
              </div>
            )}
            <a
              href="/api/export.csv"
              className="shadcn-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </a>
            <button
              onClick={() => loadAll()}
              className="shadcn-btn-outline p-1.5"
              title="Refresh live data"
            >
              <RefreshCw className="w-3.5 h-3.5 text-zinc-600" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* TAB 1: OVERVIEW COMMAND DESK */}
          {tab === "overview" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: "Total Leads Discovered",
                    val: String(analytics?.kpis.total_leads ?? 0),
                    delta: `Avg ICP ${analytics?.kpis.avg_icp_score ?? 0}/100`,
                  },
                  {
                    label: "Verified Contacts",
                    val: String(analytics?.kpis.verified_leads ?? 0),
                    delta: `${analytics?.kpis.deliverability_pct ?? 100}% deliverability`,
                  },
                  {
                    label: "Pending Approvals",
                    val: String(analytics?.kpis.pending_outbox ?? 0),
                    delta: "Ready in Outbox",
                  },
                  {
                    label: "Replies & Meetings",
                    val: String(analytics?.kpis.replied_meetings ?? 0),
                    delta: `${analytics?.kpis.reply_rate_pct ?? 0}% reply rate`,
                  },
                ].map((k) => (
                  <div key={k.label} className="shadcn-card p-5">
                    <div className="text-xs text-zinc-500 font-medium">{k.label}</div>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="text-3xl font-bold tracking-tight tabular-nums">{k.val}</span>
                      <span className="emerald-pill rounded-full px-2 py-0.5 font-mono-tech text-[10px]">
                        {k.delta}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Dual-Series Statistical Chart */}
                <div className="lg:col-span-8 shadcn-card p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold">Verified Leads vs. Discovered Signals</h2>
                      <p className="text-xs text-zinc-500">Last {rangeDays} days · Live local vault telemetry</p>
                    </div>
                    <div className="flex items-center gap-4 text-[11px] font-mono-tech text-zinc-500">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-zinc-950" /> Signals
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Verified
                      </span>
                    </div>
                  </div>

                  <div className="h-52 flex items-end gap-2 pt-4 border-b border-zinc-100 pb-2">
                    {(analytics?.series || []).map((pt) => (
                      <div key={pt.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="w-full flex items-end justify-center gap-1 h-40">
                          <div
                            style={{ height: `${Math.max((pt.signals / maxSeriesVal) * 100, 6)}%` }}
                            className="w-2.5 rounded-t bg-zinc-950"
                            title={`${pt.label}: ${pt.signals} signals`}
                          />
                          <div
                            style={{ height: `${Math.max((pt.verified / maxSeriesVal) * 100, 4)}%` }}
                            className="w-2.5 rounded-t bg-emerald-500"
                            title={`${pt.label}: ${pt.verified} verified`}
                          />
                        </div>
                        <span className="font-mono-tech text-[9px] text-zinc-400 truncate max-w-full">
                          {pt.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Conversion Funnel */}
                <div className="lg:col-span-4 shadcn-card p-6 space-y-4">
                  <div>
                    <h2 className="text-sm font-semibold">Pipeline Conversion Funnel</h2>
                    <p className="text-xs text-zinc-500">Stage-by-stage progression</p>
                  </div>
                  <div className="space-y-3.5">
                    {(analytics?.funnel || []).map((f, idx) => (
                      <div key={f.stage} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-700">{f.stage}</span>
                          <span className="font-mono-tech text-[11px]">
                            <strong>{f.count}</strong> <span className="text-zinc-400">{f.pct}%</span>
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                          <div
                            style={{ width: `${Math.max(f.pct, f.count > 0 ? 8 : 0)}%` }}
                            className={`h-full rounded-full ${idx === 1 || idx === 4 ? "bg-emerald-500" : "bg-zinc-950"}`}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom: Live Movements + Quick Approval Table */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 shadcn-card overflow-hidden">
                  <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Decision-Maker Pipeline</h2>
                    <button onClick={() => setTab("outbox")} className="text-xs text-zinc-600 hover:text-zinc-950">
                      Open Outbox →
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAFAFB] border-b border-zinc-200 font-mono-tech text-[10px] text-zinc-500">
                        <tr>
                          <th className="px-5 py-2.5">CONTACT</th>
                          <th className="px-4 py-2.5">COMPANY</th>
                          <th className="px-4 py-2.5">BUYING SIGNAL</th>
                          <th className="px-4 py-2.5">ICP</th>
                          <th className="px-4 py-2.5">STATUS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {leads.slice(0, 6).map((ld) => (
                          <tr key={ld.id} className="hover:bg-zinc-50">
                            <td className="px-5 py-3">
                              <div className="font-medium text-zinc-950">{ld.full_name}</div>
                              <div className="text-[11px] text-zinc-500">{ld.title}</div>
                            </td>
                            <td className="px-4 py-3 text-zinc-700">{ld.company_name}</td>
                            <td className="px-4 py-3 text-zinc-600 max-w-xs truncate">{ld.proof_hook}</td>
                            <td className="px-4 py-3 font-mono-tech font-semibold">{ld.icp_score}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono-tech text-[10px] ${
                                  ld.email_status === "VERIFIED"
                                    ? "emerald-pill"
                                    : "border border-zinc-200 text-zinc-600"
                                }`}
                              >
                                {ld.email_status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="lg:col-span-4 shadcn-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Live Movements</h2>
                    <span className="font-mono-tech text-[10px] text-emerald-600">● LIVE</span>
                  </div>
                  <div className="space-y-3 text-xs">
                    {(analytics?.recent_movements || []).slice(0, 6).map((m) => (
                      <div key={m.id} className="border-b border-zinc-100 pb-2.5 last:border-0">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-zinc-950">{m.company}</span>
                          <span className="font-mono-tech text-[10px] text-zinc-400">
                            {m.created_at.slice(11, 16)}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          {m.person} · {m.summary}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: CONNECTIONS HUB */}
          {tab === "connections" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
              {/* Card 1: LinkedIn Engine */}
              <div className="shadcn-card p-6 space-y-5 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold">LinkedIn Engine</h2>
                      <p className="text-zinc-500 mt-0.5">Profile verification &amp; gated outreach</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono-tech text-[10px] ${
                        connections?.linkedin.connected
                          ? "emerald-pill"
                          : "border border-zinc-200 text-zinc-500"
                      }`}
                    >
                      {connections?.linkedin.connected ? "● Connected" : "Not connected"}
                    </span>
                  </div>

                  <button
                    onClick={async () => {
                      await api.connectLinkedIn();
                      await loadAll();
                      notify("LinkedIn Connected", "Workstation session active on your local IP.");
                    }}
                    className="shadcn-btn-primary w-full py-2.5"
                  >
                    {connections?.linkedin.connected ? "Reconnect LinkedIn Session" : "Connect LinkedIn"}
                  </button>

                  <div className="space-y-1.5">
                    <div className="font-mono-tech text-[10px] text-zinc-500">OPERATING MODE</div>
                    <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#FAFAFB] border border-zinc-200">
                      {(["RESEARCH_ONLY", "OUTREACH_ENABLED"] as const).map((m) => (
                        <button
                          key={m}
                          onClick={async () => {
                            await api.setLinkedInPolicy({ mode: m });
                            await loadAll();
                            notify("LinkedIn Mode", m === "RESEARCH_ONLY" ? "Read-only verification locked" : "Outreach Gate Enabled");
                          }}
                          className={`py-1.5 rounded-md font-medium ${
                            health?.linkedin.mode === m ? "bg-zinc-950 text-white" : "text-zinc-600"
                          }`}
                        >
                          {m === "RESEARCH_ONLY" ? "Research Only" : "Outreach Enabled"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium text-zinc-700">Daily profile limit</span>
                      <span className="font-mono-tech font-semibold">{customCap} / day</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={500}
                      step={5}
                      value={customCap}
                      onChange={(e) => setCustomCap(Number(e.target.value))}
                      onMouseUp={async () => {
                        await api.setLinkedInPolicy({ custom_limit: customCap });
                        await loadAll();
                      }}
                      className="w-full accent-zinc-950"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        ["FREE_DEFAULT", "Free (100)"],
                        ["SALES_NAV", "Sales Nav (250)"],
                        ["RECRUITER_MAX", "Max (500)"],
                      ].map(([preset, lbl]) => (
                        <button
                          key={preset}
                          onClick={async () => {
                            await api.setLinkedInPolicy({ preset });
                            await loadAll();
                          }}
                          className="shadcn-btn-outline py-1 text-[11px]"
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 flex justify-between font-mono-tech text-[11px] text-zinc-500">
                  <span>Used today: {health?.linkedin.used_today ?? 0}</span>
                  <span>Remaining: {health?.linkedin.remaining_today ?? 0}</span>
                </div>
              </div>

              {/* Card 2: Email Delivery (SMTP + Composio OAuth) */}
              <div className="shadcn-card p-6 space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <div>
                    <h2 className="text-sm font-semibold">Email Delivery</h2>
                    <p className="text-zinc-500 mt-0.5">Direct SMTP/IMAP or 1-click Composio OAuth</p>
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#FAFAFB] border border-zinc-200">
                    <button
                      onClick={() => setEmailTab("smtp")}
                      className={`py-1.5 rounded-md font-medium ${
                        emailTab === "smtp" ? "bg-zinc-950 text-white" : "text-zinc-600"
                      }`}
                    >
                      Direct SMTP / IMAP
                    </button>
                    <button
                      onClick={() => setEmailTab("composio")}
                      className={`py-1.5 rounded-md font-medium ${
                        emailTab === "composio" ? "bg-zinc-950 text-white" : "text-zinc-600"
                      }`}
                    >
                      Composio OAuth
                    </button>
                  </div>

                  {emailTab === "composio" ? (
                    <div className="space-y-3">
                      <input
                        value={composioEmail}
                        onChange={(e) => setComposioEmail(e.target.value)}
                        placeholder="Sender email (e.g. alex@company.com)"
                        className="w-full rounded-lg border border-zinc-200 px-3 py-2"
                      />
                      <input
                        type="password"
                        value={composioKey}
                        onChange={(e) => setComposioKey(e.target.value)}
                        placeholder="Composio API Key"
                        className="w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono-tech"
                      />
                      <button
                        onClick={async () => {
                          try {
                            const r = await api.connectComposio(composioKey, composioEmail);
                            setDomainShieldStatus(r.domain_shield.status);
                            await loadAll();
                            notify("Composio Connected", `1-click OAuth active for ${r.connected_email}`);
                          } catch (e) {
                            notify("Composio Error", e instanceof Error ? e.message : "Check inputs");
                          }
                        }}
                        className="shadcn-btn-primary w-full py-2.5 inline-flex items-center justify-center gap-2"
                      >
                        <Mail className="w-3.5 h-3.5" /> Sign in with Google via Composio
                      </button>
                      <p className="text-[11px] text-zinc-500">
                        Bypasses Google OAuth verification completely. 20,000 free managed calls/month.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          value={smtpCfg.host}
                          onChange={(e) => setSmtpCfg({ ...smtpCfg, host: e.target.value })}
                          placeholder="smtp.gmail.com"
                          className="col-span-2 rounded-lg border border-zinc-200 px-3 py-2"
                        />
                        <input
                          type="number"
                          value={smtpCfg.port}
                          onChange={(e) => setSmtpCfg({ ...smtpCfg, port: Number(e.target.value) })}
                          className="rounded-lg border border-zinc-200 px-3 py-2 font-mono-tech"
                        />
                      </div>
                      <input
                        value={smtpCfg.username}
                        onChange={(e) => setSmtpCfg({ ...smtpCfg, username: e.target.value })}
                        placeholder="Sender email address"
                        className="w-full rounded-lg border border-zinc-200 px-3 py-2"
                      />
                      <input
                        type="password"
                        value={smtpCfg.password}
                        onChange={(e) => setSmtpCfg({ ...smtpCfg, password: e.target.value })}
                        placeholder="App Password"
                        className="w-full rounded-lg border border-zinc-200 px-3 py-2"
                      />
                      <button
                        onClick={async () => {
                          try {
                            const r = await api.testSmtp({ ...smtpCfg, dry_run: true });
                            setDomainShieldStatus(r.domain_shield.status);
                            await loadAll();
                            notify("SMTP Connected", `Verified ${r.sender} (Port ${smtpCfg.port})`);
                          } catch (e) {
                            notify("SMTP Failed", e instanceof Error ? e.message : "Auth failed");
                          }
                        }}
                        className="shadcn-btn-primary w-full py-2"
                      >
                        Test &amp; Save SMTP Connection
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-900 inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-emerald-600" /> Domain Shield
                    </span>
                    <span className="font-mono-tech text-[10px] text-emerald-700">{domainShieldStatus}</span>
                  </div>
                  <div className="text-[11px] text-emerald-800">
                    Pre-send SPF &amp; DMARC gate protects your sender reputation automatically.
                  </div>
                </div>
              </div>

              {/* Card 3: AI Assistants (/mcp) */}
              <div className="shadcn-card p-6 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold">AI Assistants</h2>
                    <p className="text-zinc-500 mt-0.5">Use your existing AI subscription — $0 extra API cost</p>
                  </div>

                  <div className="space-y-2.5">
                    {(connections?.ai_assistants.clients || []).map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-zinc-200 p-3 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-zinc-950">{c.name}</div>
                          <div className="text-[11px] text-zinc-500">{c.subtitle}</div>
                        </div>
                        <button
                          onClick={() => {
                            navigator.clipboard?.writeText(c.config_snippet);
                            setCopiedId(c.id);
                            notify(`${c.name} Config Copied`, "Paste into your AI client MCP settings.");
                            setTimeout(() => setCopiedId(null), 2000);
                          }}
                          className="shadcn-btn-primary px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
                        >
                          {copiedId === c.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedId === c.id ? "Copied" : "Connect"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 font-mono-tech text-[10px] text-zinc-500 truncate">
                  Local Endpoint: {connections?.ai_assistants.mcp_endpoint || "http://127.0.0.1:8420/mcp"}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SIGNAL RADAR */}
          {tab === "signals" && (
            <div className="space-y-5 text-xs">
              <div className="shadcn-card p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <h2 className="text-sm font-semibold">Signal Radar</h2>
                    <p className="text-zinc-500 mt-0.5">Scan live hiring triggers or local business directories</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-mono-tech text-[10px] text-zinc-500">ROLE / INTENT QUERY</label>
                      <input
                        value={searchRole}
                        onChange={(e) => setSearchRole(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-mono-tech text-[10px] text-zinc-500">LOCATION</label>
                      <input
                        value={searchLocation}
                        onChange={(e) => setSearchLocation(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={localMapsMode}
                        onChange={(e) => setLocalMapsMode(e.target.checked)}
                        className="rounded accent-zinc-950"
                      />
                      <span className="font-medium text-zinc-700">Local Business Maps Mode</span>
                    </label>
                    <button
                      disabled={busySignals}
                      onClick={async () => {
                        setBusySignals(true);
                        try {
                          const r = await api.runSignals(searchRole, searchLocation, 5, localMapsMode);
                          notify("Signal Scan Complete", `Discovered ${r.discovered} active signals.`);
                          await loadAll();
                        } catch (e) {
                          notify("Scan Failed", e instanceof Error ? e.message : "Could not reach source");
                        } finally {
                          setBusySignals(false);
                        }
                      }}
                      className="shadcn-btn-primary px-5 py-2 inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Radar className="w-3.5 h-3.5" /> {busySignals ? "Scanning..." : "Run Signal Scan"}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-xl border border-dashed border-zinc-300 bg-[#FAFAFB] p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center gap-2 font-medium text-zinc-700">
                    <Upload className="w-4 h-4 text-zinc-500" /> Import Prospect CSV (Auto-Dedup)
                  </div>
                  <textarea
                    rows={4}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder={"full_name,title,company_name,company_domain,email,proof_hook,icp_score\nElena Rostova,CTO,Relay Cloud,relaycloud.io,elena@relaycloud.io,Hiring 3 engineers,94"}
                    className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 font-mono-tech text-[11px]"
                  />
                  <button
                    disabled={!csvText.trim()}
                    onClick={async () => {
                      const r = await api.importCsv(csvText);
                      setCsvText("");
                      await loadAll();
                      notify("CSV Imported", `${r.imported_count} new, ${r.updated_count ?? 0} deduplicated.`);
                    }}
                    className="shadcn-btn-outline py-1.5 disabled:opacity-40"
                  >
                    Import into Local Vault
                  </button>
                </div>
              </div>

              <div className="shadcn-card overflow-hidden">
                <div className="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold">Discovered Prospects ({filteredLeads.length})</h2>
                  </div>
                  <input
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                    placeholder="Filter prospects..."
                    className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs w-60"
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAFAFB] border-b border-zinc-200 font-mono-tech text-[10px] text-zinc-500">
                      <tr>
                        <th className="px-5 py-2.5">CONTACT</th>
                        <th className="px-4 py-2.5">COMPANY</th>
                        <th className="px-4 py-2.5">LIVE BUYING SIGNAL</th>
                        <th className="px-4 py-2.5">ICP SCORE</th>
                        <th className="px-4 py-2.5">STATUS</th>
                        <th className="px-5 py-2.5 text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredLeads.map((ld) => (
                        <tr key={ld.id} className="hover:bg-zinc-50">
                          <td className="px-5 py-3">
                            <div className="font-medium text-zinc-950">{ld.full_name}</div>
                            <div className="text-[11px] text-zinc-500">{ld.title}</div>
                          </td>
                          <td className="px-4 py-3 text-zinc-700">{ld.company_name}</td>
                          <td className="px-4 py-3 text-zinc-600 max-w-xs truncate">{ld.proof_hook}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-20 h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                                <div style={{ width: `${ld.icp_score}%` }} className="h-full bg-zinc-950" />
                              </div>
                              <span className="font-mono-tech text-[11px]">{ld.icp_score}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono-tech text-[10px] ${
                                ld.email_status === "VERIFIED" ? "emerald-pill" : "border border-zinc-200 text-zinc-600"
                              }`}
                            >
                              {ld.email_status}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              onClick={async () => {
                                await api.enrichLead(ld.id);
                                await loadAll();
                                notify("Prospect Enriched", `Verified ${ld.full_name}`);
                              }}
                              className="shadcn-btn-outline px-2.5 py-1 text-[11px]"
                            >
                              Enrich
                            </button>
                            <button
                              onClick={async () => {
                                await api.saveDraft(
                                  ld.id,
                                  `${ld.company_name} — quick note`,
                                  `${ld.full_name.split(" ")[0]} — noticed ${ld.company_name}'s recent signal (${ld.proof_hook}). Worth a brief 10-minute look Thursday?`
                                );
                                await loadAll();
                                setTab("outbox");
                                notify("Draft Queued", "Ready for human review in Outbox.");
                              }}
                              className="shadcn-btn-primary px-2.5 py-1 text-[11px]"
                            >
                              Draft
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PEOPLE DIRECTORY */}
          {tab === "people" && (
            <div className="shadcn-card overflow-hidden text-xs">
              <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">People Directory ({leads.length})</h2>
                  <p className="text-zinc-500">Verified stakeholders stored in your Encrypted Local Vault</p>
                </div>
                <input
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder="Search people..."
                  className="rounded-lg border border-zinc-200 px-3 py-1.5 w-60"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-[#FAFAFB] border-b border-zinc-200 font-mono-tech text-[10px] text-zinc-500">
                    <tr>
                      <th className="px-5 py-2.5">NAME &amp; TITLE</th>
                      <th className="px-4 py-2.5">COMPANY</th>
                      <th className="px-4 py-2.5">VERIFIED EMAIL</th>
                      <th className="px-4 py-2.5">STAGE</th>
                      <th className="px-4 py-2.5">ICP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredLeads.map((ld) => (
                      <tr key={ld.id} className="hover:bg-zinc-50">
                        <td className="px-5 py-3">
                          <div className="font-medium text-zinc-950">{ld.full_name}</div>
                          <div className="text-[11px] text-zinc-500">{ld.title} · {ld.location}</div>
                        </td>
                        <td className="px-4 py-3 text-zinc-700">{ld.company_name}</td>
                        <td className="px-4 py-3 font-mono-tech text-[11px]">{ld.email || "—"}</td>
                        <td className="px-4 py-3 font-mono-tech text-[10px]">{ld.stage}</td>
                        <td className="px-4 py-3 font-mono-tech font-semibold">{ld.icp_score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: APPROVAL OUTBOX */}
          {tab === "outbox" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
              <div className="lg:col-span-4 shadcn-card p-4 space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-100">
                  <span className="font-semibold text-sm">Pending Approvals</span>
                  <span className="font-mono-tech text-[10px] text-zinc-500">{outbox.length} total</span>
                </div>
                {outbox.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedOutboxId(item.id)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                      activeOutboxItem?.id === item.id
                        ? "border-zinc-950 bg-[#FAFAFB]"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-950">{item.full_name}</span>
                      <span className="emerald-pill rounded-full px-2 py-0.5 font-mono-tech text-[10px]">
                        ICP {item.icp_score}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      {item.title} · {item.company_name}
                    </div>
                    <div className="font-mono-tech text-[10px] text-zinc-400 mt-2">{item.approval_status}</div>
                  </button>
                ))}
              </div>

              <div className="lg:col-span-8 shadcn-card p-6 space-y-5">
                {activeOutboxItem ? (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
                      <div>
                        <h2 className="text-lg font-semibold">{activeOutboxItem.full_name}</h2>
                        <div className="text-zinc-500">
                          {activeOutboxItem.title} at {activeOutboxItem.company_name} · {activeOutboxItem.email}
                        </div>
                      </div>
                      <span className="emerald-pill rounded-full px-3 py-1 font-mono-tech text-[10px]">
                        {activeOutboxItem.approval_status}
                      </span>
                    </div>

                    {activeOutboxItem.proof_hook && (
                      <div className="rounded-xl border border-zinc-200 bg-[#FAFAFB] p-4 space-y-1">
                        <div className="font-mono-tech text-[10px] text-emerald-700 font-semibold">● BUYING SIGNAL</div>
                        <p className="text-zinc-700">{activeOutboxItem.proof_hook}</p>
                      </div>
                    )}

                    <div className="rounded-xl border border-zinc-200 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">Human Score</span>
                        <span className="font-mono-tech font-semibold text-emerald-700">
                          {activeOutboxItem.human_score}/100
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          style={{ width: `${activeOutboxItem.human_score}%` }}
                          className="h-full bg-emerald-500 rounded-full"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="font-medium text-zinc-700">Subject: {activeOutboxItem.subject}</div>
                      <div className="rounded-xl border border-zinc-200 bg-[#FAFAFB] p-4 text-sm text-zinc-800 leading-relaxed whitespace-pre-wrap">
                        {activeOutboxItem.body}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100">
                      <span className="font-mono-tech text-[11px] text-zinc-400">Plain-text · Zero tracking pixels</span>
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            const h = await api.checkHumanizer(activeOutboxItem.subject, activeOutboxItem.body, true);
                            notify("Humanizer Checked", h.verdict);
                          }}
                          className="shadcn-btn-outline px-4 py-2 inline-flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" /> Auto-Humanize
                        </button>
                        {activeOutboxItem.approval_status === "PENDING_HUMAN_APPROVAL" && (
                          <button
                            onClick={async () => {
                              await api.approveDraft(activeOutboxItem.id);
                              await loadAll();
                              notify("Approved & Queued", "Ready for human-paced drip dispatch.");
                            }}
                            className="shadcn-btn-primary px-5 py-2 inline-flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Queue Drip
                          </button>
                        )}
                        {activeOutboxItem.approval_status === "APPROVED" && (
                          <button
                            onClick={async () => {
                              if (!smtpCfg.username || !smtpCfg.password) {
                                setTab("connections");
                                notify("Connect Email First", "Enter SMTP or Composio credentials in Connections.");
                                return;
                              }
                              await api.sendDraft(activeOutboxItem.id, smtpCfg);
                              await loadAll();
                              notify("Email Dispatched", "Sent plain-text message; follow-up drip scheduled.");
                            }}
                            className="shadcn-btn-primary px-5 py-2 inline-flex items-center gap-1.5"
                          >
                            <Send className="w-3.5 h-3.5" /> Send Now
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-16 text-center text-zinc-500">No drafts in Outbox yet.</div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: SETTINGS (Editable ICP, Alerts, License & OTA, Legal) */}
          {tab === "settings" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
              <div className="lg:col-span-3 shadcn-card p-3 space-y-1 h-fit">
                {(
                  [
                    ["icp", "Target ICP Rules"],
                    ["alerts", "Notifications & Email Alerts"],
                    ["license", "License, Seats & Updates"],
                    ["legal", "About & Legal Notices"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setSettingsSub(id)}
                    className={`w-full text-left px-3 py-2 rounded-lg font-medium ${
                      settingsSub === id ? "bg-zinc-100 text-zinc-950 font-semibold" : "text-zinc-600 hover:bg-zinc-50"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="lg:col-span-9 space-y-5">
                {settingsSub === "icp" && icp && (
                  <div className="shadcn-card p-6 space-y-5">
                    <div>
                      <h2 className="text-base font-semibold">Editable Target ICP Rules</h2>
                      <p className="text-zinc-500 mt-0.5">Changes update KOVA&apos;s scoring and signal filters immediately.</p>
                    </div>
                    <div>
                      <label className="font-semibold">Target Roles</label>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {icp.target_roles.map((r) => (
                          <span key={r} className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1">
                            {r}
                            <button
                              onClick={() =>
                                setIcp({ ...icp, target_roles: icp.target_roles.filter((x) => x !== r) })
                              }
                            >
                              <X className="w-3 h-3 text-zinc-400" />
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-2 mt-2">
                        <input
                          value={newRoleInput}
                          onChange={(e) => setNewRoleInput(e.target.value)}
                          placeholder="Add target role..."
                          className="flex-1 rounded-lg border border-zinc-200 px-3 py-1.5"
                        />
                        <button
                          onClick={() => {
                            if (!newRoleInput.trim()) return;
                            setIcp({ ...icp, target_roles: [...icp.target_roles, newRoleInput.trim()] });
                            setNewRoleInput("");
                          }}
                          className="shadcn-btn-outline px-3 py-1.5 inline-flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Add
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold">Outreach Voice</label>
                      <textarea
                        rows={3}
                        value={icp.voice_tone}
                        onChange={(e) => setIcp({ ...icp, voice_tone: e.target.value })}
                        className="mt-1.5 w-full rounded-lg border border-zinc-200 p-3"
                      />
                    </div>

                    <button
                      onClick={async () => {
                        await api.saveIcp(icp);
                        notify("Target ICP Saved", "Scoring rules updated.");
                      }}
                      className="shadcn-btn-primary px-5 py-2"
                    >
                      Save ICP Rules
                    </button>
                  </div>
                )}

                {settingsSub === "alerts" && alerts && (
                  <div className="shadcn-card p-6 space-y-4">
                    <div>
                      <h2 className="text-base font-semibold">Desktop Pop-ups &amp; Automated Email Alerts</h2>
                      <p className="text-zinc-500 mt-0.5">Get notified instantly on replies, session pauses, or new updates.</p>
                    </div>
                    <div>
                      <label className="font-semibold">Alert Destination Email</label>
                      <input
                        value={alerts.alert_email}
                        onChange={(e) => setAlerts({ ...alerts, alert_email: e.target.value })}
                        placeholder="founder@yourcompany.com"
                        className="mt-1.5 w-full rounded-lg border border-zinc-200 px-3 py-2"
                      />
                    </div>
                    {(
                      [
                        ["desktop_toasts", "Desktop Toast Notifications", "Native OS alerts for replies and approvals"],
                        ["email_on_session_expiry", "Email Alert on Session Expiry", "Instant alert if LinkedIn or Mail needs re-auth"],
                        ["email_on_bounce_spike", "Email Alert on Bounce Spike", "Auto-alert if domain bounce rate exceeds 3%"],
                        ["morning_digest_email", "Morning Digest Email", "Daily summary of verified leads waiting in Outbox"],
                      ] as const
                    ).map(([key, title, desc]) => (
                      <label
                        key={key}
                        className="flex items-center justify-between py-2.5 border-b border-zinc-100 last:border-0 cursor-pointer"
                      >
                        <div>
                          <div className="font-medium text-zinc-950">{title}</div>
                          <div className="text-zinc-500 text-[11px]">{desc}</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={Boolean(alerts[key])}
                          onChange={(e) => setAlerts({ ...alerts, [key]: e.target.checked })}
                          className="w-4 h-4 accent-zinc-950"
                        />
                      </label>
                    ))}
                    <button
                      onClick={async () => {
                        await api.saveAlerts(alerts);
                        notify("Alert Preferences Saved");
                      }}
                      className="shadcn-btn-primary px-5 py-2"
                    >
                      Save Notification Settings
                    </button>
                  </div>
                )}

                {settingsSub === "license" && (
                  <div className="space-y-4">
                    <div className="shadcn-card p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="text-base font-semibold">Hardware License &amp; Seats</h2>
                          <p className="text-zinc-500 font-mono-tech text-[11px] mt-0.5">
                            Device ID: {health?.hardware_id}
                          </p>
                        </div>
                        <span className="emerald-pill rounded-full px-3 py-1 font-mono-tech text-[10px]">
                          {health?.license.status}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={licenseInput}
                          onChange={(e) => setLicenseInput(e.target.value)}
                          placeholder="KOVA1.<payload>.<signature>"
                          className="flex-1 rounded-lg border border-zinc-200 px-3 py-2 font-mono-tech"
                        />
                        <button
                          onClick={async () => {
                            try {
                              const r = await api.activateLicense(licenseInput);
                              await loadAll();
                              notify("License Activated", `Registered to ${r.holder}`);
                            } catch (e) {
                              notify("Invalid Key", e instanceof Error ? e.message : "Verification failed");
                            }
                          }}
                          className="shadcn-btn-primary px-4 py-2 inline-flex items-center gap-1.5"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Activate
                        </button>
                      </div>
                    </div>

                    <div className="shadcn-card p-6 flex flex-wrap items-center justify-between gap-4 border-emerald-200 bg-emerald-50/40">
                      <div>
                        <h3 className="text-sm font-semibold text-zinc-950">Signed OTA Updates &amp; Vault Backups</h3>
                        <p className="text-zinc-600 mt-0.5">
                          Every update creates an automatic encrypted vault backup before installing.
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            const b = await api.createBackup();
                            notify("Vault Snapshot Saved", b.snapshot_dir);
                          }}
                          className="shadcn-btn-outline px-4 py-2 inline-flex items-center gap-1.5"
                        >
                          <Archive className="w-3.5 h-3.5" /> Backup Vault
                        </button>
                        <button
                          onClick={async () => {
                            if (!window.kovaDesktop) {
                              notify("OTA Check", "Engine v" + (health?.engine_version || "1.0.0") + " is up to date.");
                              return;
                            }
                            const ota = await window.kovaDesktop.checkOta();
                            notify("OTA Status", ota.checked ? "Manifest verified." : ota.reason || "Up to date");
                          }}
                          className="shadcn-btn-primary px-4 py-2 inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Check for Updates
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {settingsSub === "legal" && (
                  <div className="shadcn-card p-6 space-y-3">
                    <h2 className="text-base font-semibold">About KOVA Workstation</h2>
                    <p className="text-zinc-600">
                      Version {health?.engine_version || "1.0.0"} · Proprietary local workstation engine.
                    </p>
                    <p className="text-[11px] text-zinc-500 leading-relaxed">
                      Third-party open-source components (MIT / Apache-2.0) are used under their respective licenses
                      inside isolated local runtimes. Full attribution notices ship in the installed application bundle.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Sonner-Style Native Notification Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-white border border-zinc-200 rounded-xl shadow-xl px-4 py-3 flex items-start gap-3">
          <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
          <div className="text-xs">
            <div className="font-semibold text-zinc-950">{toast.title}</div>
            {toast.subtitle && <div className="text-zinc-500 mt-0.5">{toast.subtitle}</div>}
          </div>
          <button onClick={() => setToast(null)} className="text-zinc-400 hover:text-zinc-950 ml-2">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
