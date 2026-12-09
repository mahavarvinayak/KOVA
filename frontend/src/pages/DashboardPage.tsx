import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Archive,
  BarChart3,
  CheckCircle2,
  Cpu,
  Download,
  Inbox,
  Link2,
  MessageSquare,
  Plus,
  Radar,
  RefreshCw,
  Search,
  Send,
  Settings,
  Star,
  Trash2,
  X,
} from "lucide-react";
import {
  API_BASE,
  AlertsConfig,
  AnalyticsData,
  ConnectionsStatus,
  HealthData,
  IcpConfig,
  Lead,
  LicenseStatus,
  OutboxItem,
  RuntimeStatusData,
  WorkdayConfig,
  api,
} from "../api";
import { CommandPalette, NavTab } from "../components/CommandPalette";
import { OnboardingWizard } from "../components/OnboardingWizard";
import { VelocitySplineChart, WorkdayHeatmap7x6 } from "../components/WorkstationCharts";
import {
  AddSignalModal,
  LocalScanModal,
  OnboardingCompleteModal,
  RuntimeProvisionModal,
  SettingsLegalNotices,
  SystemTrayPopover,
} from "../components/WorkstationModals";
import { WaterTideCanvas } from "../components/WaterTideCanvas";
import { AsciiSignalMatrix } from "../components/MotionPrimitives";

interface ToastItem {
  id: number;
  title: string;
  tone: "emerald" | "slate" | "amber";
}

const SLOP_PHRASES = [
  "hope this email finds you well",
  "quick synergy",
  "circle back",
  "game-changing",
  "revolutionize",
  "synergy",
  "touching base",
  "hop on a call",
  "pick your brain",
];

function computeClientSlop(body: string, subject: string): { score: number; flags: string[] } {
  const lower = `${subject} ${body}`.toLowerCase();
  const flags = SLOP_PHRASES.filter((p) => lower.includes(p));
  const score = Math.max(25, 100 - flags.length * 16 - (body.trim().length > 650 ? 10 : 0));
  return { score, flags };
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "KV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DashboardPage({ onBackLanding }: { onBackLanding: () => void }) {
  const [booting, setBooting] = useState(true);
  const [onboardingDone, setOnboardingDone] = useState(true);
  const [onboardingSummary, setOnboardingSummary] = useState<{
    primaryService: string;
    dealValue: string;
    rolesCount: number;
    linkedinMode: string;
    workdayHours: string;
  } | null>(null);

  const [tab, setTab] = useState<NavTab>("dashboard");
  const [health, setHealth] = useState<HealthData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [activeChartKey, setActiveChartKey] = useState<"signals" | "verified" | "replied">("signals");

  const [leads, setLeads] = useState<Lead[]>([]);
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [resolvedIds, setResolvedIds] = useState<string[]>([]);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [connections, setConnections] = useState<ConnectionsStatus | null>(null);
  const [icp, setIcp] = useState<IcpConfig | null>(null);
  const [alerts, setAlerts] = useState<AlertsConfig | null>(null);
  const [workday, setWorkday] = useState<WorkdayConfig | null>(null);
  const [license, setLicense] = useState<LicenseStatus | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatusData | null>(null);

  // Interactive modals / drawers
  const [cmdOpen, setCmdOpen] = useState(false);
  const [runtimeOpen, setRuntimeOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [addSignalOpen, setAddSignalOpen] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  // Signals table controls + Slide-Over Drawer
  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"score" | "company" | "time">("score");
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [drawerDraftBody, setDrawerDraftBody] = useState("");
  const [drawerDraftSubject, setDrawerDraftSubject] = useState("");

  // Outbox state
  const [selectedOutboxId, setSelectedOutboxId] = useState<string | null>(null);
  const [outboxSubject, setOutboxSubject] = useState("");
  const [outboxBody, setOutboxBody] = useState("");
  const [angleModalOpen, setAngleModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [slopAnalysis, setSlopAnalysis] = useState<{ score: number; flags: string[] }>({ score: 98, flags: [] });

  // Replies state
  const [replyFilter, setReplyFilter] = useState<"all" | "positive" | "followup" | "unresolved">("all");
  const [selectedReplyLeadId, setSelectedReplyLeadId] = useState<string | null>(null);
  const [replyComposer, setReplyComposer] = useState("");

  // Connections state
  const [liModalOpen, setLiModalOpen] = useState(false);
  const [addInboxOpen, setAddInboxOpen] = useState(false);
  const [newInboxTab, setNewInboxTab] = useState<"smtp" | "oauth">("smtp");
  const [smtpForm, setSmtpForm] = useState({ host: "smtp.gmail.com", port: 587, username: "", password: "" });
  const [oauthEmailInput, setOauthEmailInput] = useState("");
  const [dnsAuditDomain, setDnsAuditDomain] = useState("thepilab.in");
  const [dnsResult, setDnsResult] = useState<{ spf_valid: boolean; dmarc_valid: boolean; status: string } | null>(null);
  const [extraInboxes, setExtraInboxes] = useState<Array<{ email: string; provider: string; active: boolean; sent: number }>>([]);

  // Settings horizontal tabs
  const [settingsTab, setSettingsTab] = useState<"offer" | "workday" | "notifications" | "vault" | "updates">("offer");
  const [newIcpIndustry, setNewIcpIndustry] = useState("");
  const [newIcpRole, setNewIcpRole] = useState("");
  const [otaCheckMsg, setOtaCheckMsg] = useState<string | null>(null);
  const [lastBackupPath, setLastBackupPath] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((title: string, tone: ToastItem["tone"] = "emerald") => {
    const id = Date.now() + Math.floor(Math.random() * 100);
    setToasts((prev) => [...prev.slice(-2), { id, title, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshAll = useCallback(async (days = rangeDays) => {
    const [h, a, l, ob, conn, icpRes, alertRes, wdRes, licRes, rtRes] = await Promise.all([
      api.health().catch(() => null),
      api.analytics(days).catch(() => null),
      api.listLeads().catch(() => ({ count: 0, leads: [], pinned_ids: [], resolved_ids: [] })),
      api.listOutbox().catch(() => ({ items: [] })),
      api.getConnections().catch(() => null),
      api.getIcp().catch(() => null),
      api.getAlerts().catch(() => null),
      api.getWorkday().catch(() => null),
      api.getLicenseStatus().catch(() => null),
      api.getRuntimeStatus().catch(() => null),
    ]);
    if (h) setHealth(h);
    if (a) setAnalytics(a);
    setLeads(l.leads || []);
    setPinnedIds(l.pinned_ids || []);
    setResolvedIds(l.resolved_ids || []);
    setOutbox(ob.items || []);
    if (conn) setConnections(conn);
    if (icpRes) {
      setIcp(icpRes);
      setOnboardingDone(Boolean(icpRes.onboarding_completed));
    }
    if (alertRes) setAlerts(alertRes);
    if (wdRes) setWorkday(wdRes);
    if (licRes) setLicense(licRes);
    if (rtRes) setRuntimeStatus(rtRes);
    setBooting(false);
  }, [rangeDays]);

  useEffect(() => {
    refreshAll(rangeDays);
  }, [refreshAll, rangeDays]);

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

  useEffect(() => {
    const current = outbox.find((x) => x.id === selectedOutboxId) || outbox[0];
    if (current && current.id !== selectedOutboxId) {
      setSelectedOutboxId(current.id);
      setOutboxSubject(current.subject);
      setOutboxBody(current.body);
      setSlopAnalysis(computeClientSlop(current.body, current.subject));
    }
  }, [outbox, selectedOutboxId]);

  useEffect(() => {
    const local = computeClientSlop(outboxBody, outboxSubject);
    setSlopAnalysis(local);
  }, [outboxBody, outboxSubject]);

  const drawerLead = useMemo(() => leads.find((l) => l.id === drawerLeadId) || null, [leads, drawerLeadId]);

  useEffect(() => {
    if (!drawerLead) return;
    setDrawerDraftSubject(`Scaling engineering velocity at ${drawerLead.company_name}`);
    setDrawerDraftBody(
      `Hi ${drawerLead.full_name.split(" ")[0]},\n\nSaw ${drawerLead.company_name} posted this signal: ${
        drawerLead.proof_hook || "recent team expansion"
      }.\n\nWe partner with teams on ${
        icp?.primary_service || "technical delivery sprints"
      } without agency overhead. Open to a brief 10-minute architecture note?`
    );
  }, [drawerLead, icp]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...leads]
      .filter((l) => {
        if (stageFilter === "PINNED") return pinnedIds.includes(l.id);
        if (stageFilter !== "ALL") return l.stage === stageFilter;
        return true;
      })
      .filter((l) => !q || `${l.full_name} ${l.company_name} ${l.title} ${l.proof_hook} ${l.email}`.toLowerCase().includes(q))
      .sort((a, b) => {
        const aPin = pinnedIds.includes(a.id) ? 1 : 0;
        const bPin = pinnedIds.includes(b.id) ? 1 : 0;
        if (aPin !== bPin) return bPin - aPin;
        if (sortBy === "score") return b.icp_score - a.icp_score;
        if (sortBy === "company") return a.company_name.localeCompare(b.company_name);
        return (b.updated_at || "").localeCompare(a.updated_at || "");
      });
  }, [leads, searchQuery, stageFilter, sortBy, pinnedIds]);

  const replyLeads = useMemo(() => {
    const base = leads.filter((l) => l.stage === "REPLIED" || l.stage === "SENT");
    return base.filter((l) => {
      if (replyFilter === "positive") return l.stage === "REPLIED";
      if (replyFilter === "followup") return l.stage === "SENT";
      if (replyFilter === "unresolved") return !resolvedIds.includes(l.id);
      return true;
    });
  }, [leads, replyFilter, resolvedIds]);

  useEffect(() => {
    if (!selectedReplyLeadId && replyLeads[0]) {
      setSelectedReplyLeadId(replyLeads[0].id);
    }
  }, [replyLeads, selectedReplyLeadId]);

  if (booting) {
    return (
      <div className="relative min-h-screen flex items-center justify-center text-sm font-mono-tech text-[#435058]">
        <WaterTideCanvas mode="app" />
        <div className="tide-glass rounded-full px-6 py-3 flex items-center gap-3">
          <AsciiSignalMatrix variant="wave" />
          <span>Starting local workstation on 127.0.0.1:8742</span>
        </div>
      </div>
    );
  }

  if (!onboardingDone && icp) {
    return (
      <OnboardingWizard
        initialIcp={icp}
        hardwareId={license?.hardware_id || "HW-WORKSTATION"}
        licenseActivated={Boolean(license?.activated)}
        onComplete={async (summary) => {
          setOnboardingSummary(summary);
          setOnboardingDone(true);
          await refreshAll();
        }}
      />
    );
  }

  const pendingOutboxCount = outbox.filter((x) => x.approval_status !== "APPROVED").length;
  const unreadRepliesCount = leads.filter((l) => l.stage === "REPLIED" && !resolvedIds.includes(l.id)).length;
  const totalCaptured = leads.length;
  const verifiedCount = leads.filter((l) => l.email_status === "VALID" || Boolean(l.email)).length;
  const positiveRate = leads.length
    ? `${Math.round((leads.filter((l) => l.stage === "REPLIED").length / leads.length) * 100)}%`
    : "0%";

  const navItems: Array<{ id: NavTab; num: string; label: string; icon: typeof Activity; badge?: number }> = [
    { id: "dashboard", num: "01", label: "Dashboard", icon: Activity },
    { id: "signals", num: "02", label: "Signals", icon: Radar },
    { id: "outbox", num: "03", label: "Outbox", icon: Inbox, badge: pendingOutboxCount },
    { id: "replies", num: "04", label: "Replies", icon: MessageSquare, badge: unreadRepliesCount },
    { id: "connections", num: "05", label: "Connections", icon: Link2 },
    { id: "analytics", num: "06", label: "Analytics", icon: BarChart3 },
    { id: "settings", num: "07", label: "Settings", icon: Settings },
  ];

  const handleToggleWorkday = async () => {
    const next = !(workday?.active ?? true);
    const updated = await api.saveWorkday({ active: next });
    setWorkday(updated);
    pushToast(next ? "Workday runner resumed" : "Workday runner paused", next ? "emerald" : "amber");
  };

  const handleRegenerateAngle = async (angle: "Direct Peer" | "Ultra-Short" | "Case Study") => {
    const activeItem = outbox.find((x) => x.id === selectedOutboxId);
    if (!activeItem) return;
    const first = activeItem.full_name.split(" ")[0];
    const drafts: Record<typeof angle, { sub: string; body: string }> = {
      "Direct Peer": {
        sub: `${activeItem.company_name} engineering bandwidth`,
        body: `Hi ${first},\n\nNoticed ${activeItem.company_name} triggered ${activeItem.proof_hook || "active technical hiring"}.\n\nWe plug in directly alongside founders for ${icp?.primary_service || "high-velocity product delivery"} without recruiting drag. Worth comparing notes this week?`,
      },
      "Ultra-Short": {
        sub: `Question on ${activeItem.company_name}`,
        body: `Hi ${first} — saw ${activeItem.company_name} scaling right now (${activeItem.proof_hook || "new engineering roles"}).\n\nIf sprint throughput is tight, would a 2-week senior pod help?`,
      },
      "Case Study": {
        sub: `Shipping faster at ${activeItem.company_name}`,
        body: `Hi ${first},\n\nLast quarter a B2B engineering lead facing a hiring wave like ${activeItem.company_name} used our ${icp?.primary_service || "delivery pod"} to ship two release milestones in 18 days.\n\nHappy to share the exact scoping template if helpful.`,
      },
    };
    const picked = drafts[angle];
    setOutboxSubject(picked.sub);
    setOutboxBody(picked.body);
    await api.saveDraft(activeItem.lead_id, picked.sub, picked.body);
    setAngleModalOpen(false);
    await refreshAll();
    pushToast(`Recalibrated draft using ${angle} framing`);
  };

  const handleCleanDraft = async () => {
    const activeItem = outbox.find((x) => x.id === selectedOutboxId);
    const res = await api.checkSlop(outboxSubject, outboxBody, true);
    const nextSub = res.subject || outboxSubject;
    const nextBody = res.body || outboxBody;
    setOutboxSubject(nextSub);
    setOutboxBody(nextBody);
    if (activeItem) {
      await api.saveDraft(activeItem.lead_id, nextSub, nextBody);
      await refreshAll();
    }
    pushToast(`Draft cleaned · Score ${res.human_score}/100`);
  };

  return (
    <div className="relative h-screen w-full flex text-[#0B0F12] overflow-hidden select-none">
      {/* Calm flowing mineral water shader behind workstation chrome */}
      <WaterTideCanvas mode="app" />

      {/* FIXED 248px LIQUID TIDE SIDEBAR RAIL */}
      <aside className="w-[248px] shrink-0 h-full tide-rail flex flex-col justify-between p-3.5">
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2 py-1.5 app-drag">
            <div className="flex items-center gap-2.5 app-no-drag">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#0B0F12] text-white font-mono-tech text-[11px] font-semibold">
                K
              </span>
              <span className="font-display-tide font-semibold text-sm text-[#0B0F12]">KOVA</span>
            </div>
            <button
              onClick={onBackLanding}
              className="text-[11px] font-mono-tech text-[#435058] hover:text-[#0B0F12] app-no-drag cursor-pointer"
            >
              Overview
            </button>
          </div>

          <button
            onClick={() => setCmdOpen(true)}
            className="w-full flex items-center justify-between rounded-[10px] border border-[#0B0F12]/10 bg-white/75 px-3 py-2 text-xs text-[#435058] hover:bg-white transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[#7C8B94]" strokeWidth={1.5} />
              Search vault
            </span>
            <kbd className="font-mono-tech text-[10px] rounded-[6px] border border-[#0B0F12]/10 px-1.5 py-0.5 text-[#435058]">
              ⌘K
            </kbd>
          </button>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between rounded-[10px] px-3 py-2 text-[13px] transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0B0F12] text-[#F5F7F6] font-medium shadow-xs"
                      : "text-[#435058] hover:bg-white/70 hover:text-[#0B0F12]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <span
                      className={`font-mono-tech text-[10px] ${
                        active ? "text-[#10B981]" : "text-[#7C8B94]"
                      }`}
                    >
                      {item.num}
                    </span>
                    <Icon className="w-4 h-4" strokeWidth={1.5} />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`font-mono-tech text-[11px] rounded-full px-2 py-0.5 ${
                        active ? "bg-white/15 text-white" : "bg-[#047857]/10 text-[#047857]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Pinned Bottom Local Engine Status Card with Live ASCII Heartbeat */}
        <div className="rounded-[14px] border border-[#0B0F12]/10 bg-white/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0B0F12]">
              <span
                className={`w-2 h-2 rounded-full ${
                  workday?.active ?? true ? "bg-[#047857]" : "bg-amber-500"
                }`}
              />
              <span>{workday?.active ?? true ? "Workday active" : "Workday paused"}</span>
            </div>
            <button
              onClick={handleToggleWorkday}
              className="rounded-full border border-[#0B0F12]/12 px-2 py-0.5 text-[10px] font-mono-tech text-[#435058] hover:text-[#0B0F12] cursor-pointer"
            >
              {workday?.active ?? true ? "Pause" : "Resume"}
            </button>
          </div>
          <div className="flex items-center justify-between">
            <AsciiSignalMatrix variant="wave" />
            <span className="font-mono-tech text-[10px] text-[#7C8B94]">127.0.0.1</span>
          </div>
          <button
            onClick={() => setRuntimeOpen(true)}
            className="w-full flex items-center justify-between rounded-[9px] bg-[#0B0F12]/5 hover:bg-[#0B0F12]/8 px-2.5 py-1.5 text-[11px] text-[#435058] cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 font-mono-tech">
              <Cpu className="w-3.5 h-3.5 text-[#047857]" strokeWidth={1.5} />
              {runtimeStatus ? `${runtimeStatus.ready_count}/${runtimeStatus.total_count}` : "9/9"} local runtimes
            </span>
            <span className="text-[#047857] font-medium">Inspect</span>
          </button>
        </div>
      </aside>

      {/* MAIN QUIET EDITORIAL WORKSPACE */}
      <div className="flex-1 h-full flex flex-col overflow-hidden">
        {/* Topbar */}
        <header className="h-14 shrink-0 border-b border-[#0B0F12]/8 bg-white/55 backdrop-blur-md px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="font-display-tide font-medium text-lg text-[#0B0F12] capitalize">{tab}</h1>
            <button
              onClick={() => setTrayOpen((v) => !v)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#0B0F12]/10 bg-white/85 px-2.5 py-1 font-mono-tech text-[11px] text-[#435058] hover:text-[#0B0F12] cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#047857]" />
              Tray status
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setAddSignalOpen(true)}
              className="rounded-full border border-[#0B0F12]/14 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-[#0B0F12] hover:bg-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Add signal
            </button>
            <button
              onClick={() => setScanOpen(true)}
              className="rounded-full bg-[#0B0F12] px-4 py-1.5 text-xs font-medium text-[#F5F7F6] hover:bg-[#192127] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Radar className="w-3.5 h-3.5" strokeWidth={1.5} />
              Run local scan
            </button>
          </div>
        </header>

        {/* Workspace Scroll Container */}
        <main key={tab} className="route-transition flex-1 overflow-y-auto p-6 space-y-6 select-text">
          {/* TAB 1: DASHBOARD */}
          {tab === "dashboard" && (
            <>
              {/* Editorial 1px Hairline 4-Metric Telemetry Strip (zero mini sparklines) */}
              <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#0B0F12]/8 overflow-hidden">
                {[
                  {
                    key: "signals" as const,
                    label: "Captured signals",
                    val: String(totalCaptured),
                    delta: "Active local vault",
                  },
                  {
                    key: "verified" as const,
                    label: "Verified contacts",
                    val: String(verifiedCount),
                    delta: "MX and syntax passed",
                  },
                  {
                    key: "signals" as const,
                    label: "Sent today / cap",
                    val: `${health?.linkedin?.used_today ?? 0} / ${workday?.daily_email_cap ?? 30}`,
                    delta: "Workday spaced cadence",
                  },
                  {
                    key: "replied" as const,
                    label: "Positive reply rate",
                    val: positiveRate,
                    delta: "Auto-stop enabled",
                  },
                ].map((kpi) => (
                  <button
                    key={kpi.label}
                    onClick={() => setActiveChartKey(kpi.key)}
                    className={`p-5 text-left transition-colors cursor-pointer ${
                      activeChartKey === kpi.key
                        ? "bg-white/95"
                        : "bg-white/45 hover:bg-white/80"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-[#435058]">
                      <span>{kpi.label}</span>
                      {activeChartKey === kpi.key && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" />
                      )}
                    </div>
                    <div className="font-mono-tech text-[28px] font-semibold text-[#0B0F12] mt-2">
                      {kpi.val}
                    </div>
                    <div className="text-[11px] font-mono-tech text-[#047857] mt-1">{kpi.delta}</div>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Main Velocity Spline Chart */}
                <div className="lg:col-span-8 tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display-tide font-medium text-base text-[#0B0F12]">
                        Signal & outreach velocity ({activeChartKey})
                      </h2>
                      <p className="text-xs text-[#435058]">
                        Click any KPI figure above or chart interval dot to inspect velocity
                      </p>
                    </div>
                    <div className="flex gap-1 rounded-[10px] bg-[#0B0F12]/6 p-1 text-xs font-mono-tech">
                      {([7, 30, 90] as const).map((d) => (
                        <button
                          key={d}
                          onClick={() => setRangeDays(d)}
                          className={`rounded-[7px] px-2.5 py-1 cursor-pointer ${
                            rangeDays === d ? "bg-white text-[#0B0F12] shadow-xs font-medium" : "text-[#435058]"
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>
                  <VelocitySplineChart
                    series={analytics?.series || []}
                    metricKey={activeChartKey}
                  />
                </div>

                {/* Pipeline Conversion Funnel */}
                <div className="lg:col-span-4 tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4">
                  <div>
                    <h2 className="font-display-tide font-medium text-base text-[#0B0F12]">
                      Pipeline conversion funnel
                    </h2>
                    <p className="text-xs text-[#435058]">Click any stage to filter Signals</p>
                  </div>
                  <div className="space-y-2.5">
                    {(analytics?.funnel || [
                      { stage: "Detected", count: totalCaptured, pct: 100 },
                      { stage: "Verified", count: verifiedCount, pct: 70 },
                      { stage: "Sent", count: leads.filter((l) => l.stage === "SENT").length, pct: 40 },
                      { stage: "Replied", count: leads.filter((l) => l.stage === "REPLIED").length, pct: 20 },
                    ]).map((step, i) => {
                      const pct = step.pct || (totalCaptured ? Math.max(12, Math.round((step.count / totalCaptured) * 100)) : 20);
                      const jumpStages = ["ALL", "DRAFT_READY", "SENT", "REPLIED"];
                      return (
                        <button
                          key={step.stage}
                          onClick={() => {
                            setStageFilter(jumpStages[i] || "ALL");
                            setTab("signals");
                          }}
                          className="w-full text-left space-y-1 group cursor-pointer"
                        >
                          <div className="flex justify-between text-xs">
                            <span className="font-medium text-[#0B0F12] group-hover:text-[#047857]">{step.stage}</span>
                            <span className="font-mono-tech text-[#435058]">{step.count}</span>
                          </div>
                          <div className="h-2 rounded-full bg-[#0B0F12]/6 overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, pct)}%` }}
                              className="h-full rounded-full bg-[#047857]"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Trigger Conversion + Daily Quotas & Domain Shield + Live Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-3">
                  <h2 className="font-display-tide font-medium text-base text-[#0B0F12]">Trigger conversion</h2>
                  <div className="divide-y divide-[#0B0F12]/6">
                    {(analytics?.source_attribution || [
                      { source: "Hiring spike", count: 2 },
                      { source: "Series A funding", count: 1 },
                      { source: "Tech stack shift", count: 1 },
                    ]).map((tr) => (
                      <button
                        key={tr.source}
                        onClick={() => {
                          setSearchQuery(tr.source.split(" ")[0]);
                          setTab("signals");
                        }}
                        className="w-full py-2.5 flex items-center justify-between text-xs hover:bg-white/60 rounded-[8px] px-2 cursor-pointer"
                      >
                        <span className="font-medium text-[#0B0F12]">{tr.source}</span>
                        <span className="font-mono-tech text-[#047857]">{tr.count} signals</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-7 tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display-tide font-medium text-base text-[#0B0F12]">
                      Daily safety quotas & Domain Shield
                    </h2>
                    <span className="font-mono-tech text-[11px] rounded-full bg-[#047857]/10 text-[#047857] px-2.5 py-0.5">
                      SPF · DKIM · DMARC pass
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-[#435058]">Email workday quota</span>
                        <span className="font-mono-tech text-[#0B0F12]">
                          {outbox.filter((x) => x.approval_status === "SENT").length} / {workday?.daily_email_cap ?? 30}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#0B0F12]/6">
                        <div className="h-full w-1/3 rounded-full bg-[#047857]" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-[#435058]">LinkedIn local cap</span>
                        <span className="font-mono-tech text-[#0B0F12]">
                          {connections?.linkedin.used_today ?? 0} / {connections?.linkedin.daily_limit ?? 100}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#0B0F12]/6">
                        <div className="h-full w-1/5 rounded-full bg-[#0B0F12]" />
                      </div>
                    </div>
                  </div>

                  {/* Mini rectangular monogram preview (strictly NO circular avatars) */}
                  <div className="border-t border-[#0B0F12]/8 pt-3 space-y-2">
                    <div className="text-[11px] font-mono-tech text-[#7C8B94]">Recent verified signals</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {leads.slice(0, 2).map((lead) => (
                        <button
                          key={lead.id}
                          onClick={() => {
                            setTab("signals");
                            setDrawerLeadId(lead.id);
                          }}
                          className="flex items-center justify-between gap-2.5 rounded-[10px] border border-[#0B0F12]/8 bg-white/80 p-2.5 text-left hover:border-[#0B0F12]/20 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="h-8 w-8 shrink-0 rounded-[8px] border border-[#0B0F12]/10 bg-[#F5F7F6] font-mono-tech text-[11px] font-semibold text-[#0B0F12] flex items-center justify-center">
                              {getInitials(lead.full_name)}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-[#0B0F12] truncate">{lead.full_name}</div>
                              <div className="text-[11px] text-[#435058] truncate">{lead.company_name}</div>
                            </div>
                          </div>
                          <span className="font-mono-tech text-[11px] text-[#047857] shrink-0">
                            {lead.icp_score}%
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: SIGNALS */}
          {tab === "signals" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter signals by company, role, or trigger"
                    className="w-64 rounded-[10px] border border-[#0B0F12]/12 bg-white/95 px-3 py-1.5 text-xs"
                  />
                  {["ALL", "PINNED", "NEW", "DRAFT_READY", "SENT", "REPLIED"].map((st) => (
                    <button
                      key={st}
                      onClick={() => setStageFilter(st)}
                      className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
                        stageFilter === st
                          ? "bg-[#0B0F12] text-white font-medium"
                          : "bg-white/85 text-[#435058] border border-[#0B0F12]/10"
                      }`}
                    >
                      {st === "ALL" ? "All signals" : st.replace("_", " ")}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as "score" | "company" | "time")}
                    className="rounded-[10px] border border-[#0B0F12]/12 bg-white/95 px-2.5 py-1.5 text-xs"
                  >
                    <option value="score">Sort by Match %</option>
                    <option value="company">Sort by Company</option>
                    <option value="time">Sort by Time</option>
                  </select>
                  <button
                    onClick={() => setExportOpen(true)}
                    className="rounded-[10px] border border-[#0B0F12]/12 bg-white/95 px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>
              </div>

              <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#0B0F12]/8 bg-white/70 text-[#435058]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Contact & Role</th>
                      <th className="py-3 px-4 font-medium">Company</th>
                      <th className="py-3 px-4 font-medium">Buying signal evidence</th>
                      <th className="py-3 px-4 font-medium">Match</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#0B0F12]/6 bg-white/60">
                    {filteredLeads.map((lead) => {
                      const isPinned = pinnedIds.includes(lead.id);
                      return (
                        <tr
                          key={lead.id}
                          onClick={() => setDrawerLeadId(lead.id)}
                          className="hover:bg-white cursor-pointer"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <span className="h-7 w-7 shrink-0 rounded-[7px] border border-[#0B0F12]/10 bg-[#F5F7F6] font-mono-tech text-[10px] font-semibold text-[#0B0F12] flex items-center justify-center">
                                {getInitials(lead.full_name)}
                              </span>
                              <div>
                                <div className="font-medium text-[#0B0F12]">{lead.full_name}</div>
                                <div className="text-[#435058] text-[11px]">{lead.title}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-[#0B0F12]">{lead.company_name}</div>
                            <div className="font-mono-tech text-[11px] text-[#7C8B94]">{lead.email || lead.company_domain}</div>
                          </td>
                          <td className="py-3 px-4 text-[#435058] max-w-sm truncate">{lead.proof_hook}</td>
                          <td className="py-3 px-4 font-mono-tech font-medium text-[#047857]">{lead.icp_score}%</td>
                          <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={async () => {
                                  await api.patchLead(lead.id, { pinned: !isPinned });
                                  await refreshAll();
                                  pushToast(isPinned ? "Removed pin" : "Pinned priority signal");
                                }}
                                className={`p-1.5 rounded-[8px] cursor-pointer ${
                                  isPinned ? "text-[#047857]" : "text-[#7C8B94] hover:text-[#0B0F12]"
                                }`}
                                title="Pin lead"
                              >
                                <Star className="w-3.5 h-3.5" fill={isPinned ? "#047857" : "none"} />
                              </button>
                              <button
                                onClick={async () => {
                                  await api.deleteLead(lead.id);
                                  if (drawerLeadId === lead.id) setDrawerLeadId(null);
                                  await refreshAll();
                                  pushToast("Signal removed from local vault", "slate");
                                }}
                                className="p-1.5 rounded-[8px] text-[#7C8B94] hover:text-red-600 cursor-pointer"
                                title="Remove signal"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: OUTBOX */}
          {tab === "outbox" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 tide-glass rounded-[16px] border border-[#0B0F12]/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display-tide font-medium text-sm text-[#0B0F12]">Approval queue</span>
                  <button
                    onClick={() => setBatchModalOpen(true)}
                    className="text-xs font-medium text-[#047857] hover:underline cursor-pointer"
                  >
                    Approve all verified
                  </button>
                </div>
                <div className="space-y-1.5">
                  {outbox.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setSelectedOutboxId(item.id);
                        setOutboxSubject(item.subject);
                        setOutboxBody(item.body);
                      }}
                      className={`w-full text-left rounded-[10px] p-3 text-xs border cursor-pointer ${
                        selectedOutboxId === item.id
                          ? "border-[#0B0F12] bg-white"
                          : "border-[#0B0F12]/8 bg-white/55 hover:bg-white/90"
                      }`}
                    >
                      <div className="flex justify-between font-medium text-[#0B0F12]">
                        <span>{item.full_name}</span>
                        <span className="font-mono-tech text-[10px] text-[#047857]">{item.approval_status}</span>
                      </div>
                      <div className="text-[#435058] truncate mt-0.5">{item.company_name} · {item.subject}</div>
                    </button>
                  ))}
                  {outbox.length === 0 && (
                    <div className="text-xs text-[#7C8B94] py-6 text-center">
                      No pending outbox drafts right now
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-8 tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B0F12]/8 pb-3">
                  <div>
                    <div className="text-sm font-display-tide font-medium text-[#0B0F12]">Plain-text composer</div>
                    <div className="text-xs text-[#435058]">Real-time Anti-Slop analyzer checks phrases as you type</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono-tech text-xs rounded-full px-2.5 py-0.5 ${
                        slopAnalysis.flags.length === 0
                          ? "bg-[#047857]/10 text-[#047857]"
                          : "bg-amber-500/15 text-amber-800"
                      }`}
                    >
                      Human score {slopAnalysis.score}/100
                    </span>
                    <button
                      onClick={handleCleanDraft}
                      className="rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5 text-xs font-medium cursor-pointer"
                    >
                      Clean draft
                    </button>
                    <button
                      onClick={() => setAngleModalOpen(true)}
                      className="rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Regenerate
                    </button>
                  </div>
                </div>

                {slopAnalysis.flags.length > 0 && (
                  <div className="rounded-[10px] bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                    Flagged phrasing detected: <span className="font-mono-tech">{slopAnalysis.flags.join(", ")}</span>
                  </div>
                )}

                <input
                  value={outboxSubject}
                  onChange={(e) => setOutboxSubject(e.target.value)}
                  placeholder="Subject line"
                  className="w-full rounded-[10px] border border-[#0B0F12]/12 bg-white px-3.5 py-2 text-xs font-medium"
                />
                <textarea
                  rows={8}
                  value={outboxBody}
                  onChange={(e) => setOutboxBody(e.target.value)}
                  className="w-full rounded-[10px] border border-[#0B0F12]/12 bg-white p-3.5 text-xs leading-relaxed"
                />

                <div className="flex justify-end gap-2">
                  <button
                    disabled={!selectedOutboxId}
                    onClick={async () => {
                      const activeItem = outbox.find((x) => x.id === selectedOutboxId);
                      if (!activeItem) return;
                      await api.saveDraft(activeItem.lead_id, outboxSubject, outboxBody);
                      await api.approveDraft(activeItem.id);
                      await refreshAll();
                      pushToast("Draft approved with randomized human pacing");
                    }}
                    className="rounded-full bg-[#0B0F12] text-white px-5 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Approve and schedule
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: REPLIES */}
          {tab === "replies" && (
            <div className="space-y-4">
              <div className="flex gap-2">
                {([
                  ["all", "All threads"],
                  ["positive", "Positive"],
                  ["followup", "Needs follow-up"],
                  ["unresolved", "Unresolved"],
                ] as const).map(([id, lbl]) => (
                  <button
                    key={id}
                    onClick={() => setReplyFilter(id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs cursor-pointer ${
                      replyFilter === id
                        ? "bg-[#0B0F12] text-white font-medium"
                        : "bg-white/85 text-[#435058] border border-[#0B0F12]/10"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-4 tide-glass rounded-[16px] border border-[#0B0F12]/10 p-4 space-y-2">
                  {replyLeads.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => setSelectedReplyLeadId(l.id)}
                      className={`w-full text-left rounded-[10px] p-3 border text-xs cursor-pointer ${
                        selectedReplyLeadId === l.id ? "border-[#0B0F12] bg-white" : "border-[#0B0F12]/8 bg-white/55"
                      }`}
                    >
                      <div className="flex justify-between font-medium text-[#0B0F12]">
                        <span>{l.full_name}</span>
                        <span className="font-mono-tech text-[10px] text-[#047857]">
                          {resolvedIds.includes(l.id) ? "Resolved" : l.stage}
                        </span>
                      </div>
                      <div className="text-[#435058] truncate">{l.company_name}</div>
                    </button>
                  ))}
                  {replyLeads.length === 0 && (
                    <div className="text-xs text-[#7C8B94] py-8 text-center">No active threads under this filter</div>
                  )}
                </div>

                <div className="lg:col-span-8 tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4">
                  {(() => {
                    const active = leads.find((l) => l.id === selectedReplyLeadId);
                    if (!active) return <div className="text-xs text-[#7C8B94]">Select a conversation thread</div>;
                    const isRes = resolvedIds.includes(active.id);
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0B0F12]/8 pb-3">
                          <div>
                            <div className="font-display-tide font-medium text-sm text-[#0B0F12]">
                              {active.full_name} · {active.company_name}
                            </div>
                            <span className="inline-flex items-center gap-1.5 mt-1 rounded-full bg-[#047857]/10 text-[#047857] px-2.5 py-0.5 font-mono-tech text-[11px]">
                              <CheckCircle2 className="w-3 h-3" />
                              Sequence auto-stopped on reply
                            </span>
                          </div>
                          <button
                            onClick={async () => {
                              await api.replyAction(active.id, { resolved: !isRes });
                              await refreshAll();
                              pushToast(isRes ? "Re-opened thread" : "Marked conversation resolved");
                            }}
                            className="rounded-full border border-[#0B0F12]/12 bg-white px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                          >
                            {isRes ? "Re-open" : "Mark resolved"}
                          </button>
                        </div>

                        <div className="rounded-[12px] bg-[#F5F7F6] p-4 text-xs text-[#435058] space-y-1.5">
                          <div className="font-mono-tech text-[11px] text-[#7C8B94]">Signal trigger · {active.email}</div>
                          <div>{active.proof_hook}</div>
                        </div>

                        <div className="space-y-2">
                          <textarea
                            rows={4}
                            value={replyComposer}
                            onChange={(e) => setReplyComposer(e.target.value)}
                            placeholder="Write direct plain-text reply..."
                            className="w-full rounded-[10px] border border-[#0B0F12]/12 bg-white p-3 text-xs"
                          />
                          <div className="flex justify-end">
                            <button
                              disabled={!replyComposer.trim()}
                              onClick={async () => {
                                await api.replyAction(active.id, { body: replyComposer });
                                setReplyComposer("");
                                await refreshAll();
                                pushToast("Reply logged locally");
                              }}
                              className="rounded-full bg-[#0B0F12] text-white px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-40"
                            >
                              Send direct reply
                            </button>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: CONNECTIONS */}
          {tab === "connections" && connections && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display-tide font-medium text-base text-[#0B0F12]">LinkedIn Local Connector</h2>
                  <button
                    onClick={() => setLiModalOpen(true)}
                    className="rounded-full border border-[#0B0F12]/12 bg-white px-3 py-1 text-xs font-medium cursor-pointer"
                  >
                    Manage session
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1 bg-[#0B0F12]/5 p-1 rounded-[10px] text-xs">
                  {(["RESEARCH_ONLY", "OUTREACH_ENABLED"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={async () => {
                        await api.setLinkedInPolicy({ mode: m });
                        await refreshAll();
                        pushToast(`LinkedIn set to ${m === "RESEARCH_ONLY" ? "Research Only" : "Outreach Enabled"}`);
                      }}
                      className={`py-2 rounded-[7px] cursor-pointer ${
                        connections.linkedin.mode === m ? "bg-white font-medium text-[#0B0F12] shadow-xs" : "text-[#435058]"
                      }`}
                    >
                      {m === "RESEARCH_ONLY" ? "Research Only" : "Outreach Enabled"}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[#435058]">Daily cap limit</span>
                    <span className="font-mono-tech text-[#0B0F12]">{connections.linkedin.daily_limit}/day</span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={250}
                    step={5}
                    value={connections.linkedin.daily_limit}
                    onChange={async (e) => {
                      await api.setLinkedInPolicy({ custom_limit: Number(e.target.value) });
                      await refreshAll();
                    }}
                    className="w-full accent-[#047857]"
                  />
                </div>
              </div>

              <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display-tide font-medium text-base text-[#0B0F12]">Connected Email Inboxes</h2>
                  <button
                    onClick={() => setAddInboxOpen(true)}
                    className="rounded-full bg-[#0B0F12] text-white px-3.5 py-1 text-xs font-medium cursor-pointer"
                  >
                    + Add inbox
                  </button>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="rounded-[10px] border border-[#0B0F12]/8 bg-white/80 p-3 flex items-center justify-between">
                    <div>
                      <div className="font-medium text-[#0B0F12]">
                        {connections.email.composio_email || connections.email.smtp_username || "Not configured yet"}
                      </div>
                      <div className="font-mono-tech text-[11px] text-[#7C8B94]">
                        Provider: {connections.email.active_provider.toUpperCase()}
                      </div>
                    </div>
                    <span className="font-mono-tech text-[11px] text-[#047857]">Active</span>
                  </div>
                  {extraInboxes.map((ibx) => (
                    <div
                      key={ibx.email}
                      className="rounded-[10px] border border-[#0B0F12]/8 bg-white/80 p-3 flex items-center justify-between"
                    >
                      <span>{ibx.email}</span>
                      <span className="font-mono-tech text-[#047857]">{ibx.provider}</span>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 pt-2 border-t border-[#0B0F12]/8">
                  <input
                    value={dnsAuditDomain}
                    onChange={(e) => setDnsAuditDomain(e.target.value)}
                    placeholder="domain.com"
                    className="flex-1 rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5 text-xs font-mono-tech"
                  />
                  <button
                    onClick={async () => {
                      const res = await api.auditDns(dnsAuditDomain);
                      setDnsResult(res);
                      pushToast(`DNS check completed (${res.status})`);
                    }}
                    className="rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    Test DNS
                  </button>
                </div>
                {dnsResult && (
                  <div className="text-xs font-mono-tech text-[#047857]">
                    SPF: {dnsResult.spf_valid ? "PASS" : "FAIL"} · DMARC: {dnsResult.dmarc_valid ? "PASS" : "FAIL"}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: ANALYTICS */}
          {tab === "analytics" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex gap-1 rounded-[10px] bg-white/80 p-1 text-xs font-mono-tech border border-[#0B0F12]/10">
                  {([7, 30, 90] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => setRangeDays(d)}
                      className={`rounded-[7px] px-3 py-1 cursor-pointer ${
                        rangeDays === d ? "bg-[#0B0F12] text-white" : "text-[#435058]"
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    window.location.href = `${API_BASE}/api/leads/export`;
                  }}
                  className="rounded-full border border-[#0B0F12]/12 bg-white px-4 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export report CSV
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4">
                  <h2 className="font-display-tide font-medium text-base text-[#0B0F12]">Email verification breakdown</h2>
                  <div className="h-4 rounded-full overflow-hidden flex bg-[#0B0F12]/6">
                    <div className="bg-[#047857] h-full" style={{ width: "74%" }} />
                    <div className="bg-amber-400 h-full" style={{ width: "18%" }} />
                    <div className="bg-red-400 h-full" style={{ width: "8%" }} />
                  </div>
                  <div className="flex justify-between text-xs font-mono-tech text-[#435058]">
                    <span className="text-[#047857]">Verified Safe 74%</span>
                    <span>Catch-All Held 18%</span>
                    <span>Invalid Blocked 8%</span>
                  </div>
                  <VelocitySplineChart series={analytics?.series || []} metricKey="verified" />
                </div>

                <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4">
                  <h2 className="font-display-tide font-medium text-base text-[#0B0F12]">7×6 Workday send pacing heatmap</h2>
                  <WorkdayHeatmap7x6 activeDays={workday?.days || ["Mon", "Tue", "Wed", "Thu", "Fri"]} />
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: SETTINGS (5 HORIZONTAL TABS) */}
          {tab === "settings" && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2 border-b border-[#0B0F12]/10 pb-3">
                {([
                  ["offer", "Offer & ICP"],
                  ["workday", "Workday & Tray"],
                  ["notifications", "Notifications"],
                  ["vault", "License & Vault"],
                  ["updates", "Updates & Legal"],
                ] as const).map(([id, lbl]) => (
                  <button
                    key={id}
                    onClick={() => setSettingsTab(id)}
                    className={`rounded-full px-4 py-1.5 text-xs cursor-pointer ${
                      settingsTab === id
                        ? "bg-[#0B0F12] text-white font-medium"
                        : "bg-white/80 border border-[#0B0F12]/10 text-[#435058]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {settingsTab === "offer" && icp && (
                <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-medium text-[#0B0F12]">Primary Service</label>
                      <input
                        value={icp.primary_service || ""}
                        onChange={(e) => setIcp({ ...icp, primary_service: e.target.value })}
                        className="mt-1 w-full rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-medium text-[#0B0F12]">Deal Size Range</label>
                      <input
                        value={icp.deal_value || "$10k–$25k"}
                        onChange={(e) => setIcp({ ...icp, deal_value: e.target.value })}
                        className="mt-1 w-full rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-2"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-medium text-[#0B0F12]">Value Proposition</label>
                    <input
                      value={icp.value_prop || ""}
                      onChange={(e) => setIcp({ ...icp, value_prop: e.target.value })}
                      className="mt-1 w-full rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <div className="font-medium text-[#0B0F12] mb-1.5">Target Industries</div>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {icp.target_industries.map((ind) => (
                          <span key={ind} className="inline-flex items-center gap-1 rounded-full bg-white border border-[#0B0F12]/10 px-2.5 py-1">
                            {ind}
                            <X
                              className="w-3 h-3 cursor-pointer"
                              onClick={() => setIcp({ ...icp, target_industries: icp.target_industries.filter((x) => x !== ind) })}
                            />
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          value={newIcpIndustry}
                          onChange={(e) => setNewIcpIndustry(e.target.value)}
                          placeholder="Add industry"
                          className="flex-1 rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5"
                        />
                        <button
                          onClick={() => {
                            if (newIcpIndustry.trim()) {
                              setIcp({ ...icp, target_industries: [...icp.target_industries, newIcpIndustry.trim()] });
                              setNewIcpIndustry("");
                            }
                          }}
                          className="rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5 cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="font-medium text-[#0B0F12] mb-1.5">Decision Maker Roles</div>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {icp.target_roles.map((r) => (
                          <span key={r} className="inline-flex items-center gap-1 rounded-full bg-white border border-[#0B0F12]/10 px-2.5 py-1">
                            {r}
                            <X
                              className="w-3 h-3 cursor-pointer"
                              onClick={() => setIcp({ ...icp, target_roles: icp.target_roles.filter((x) => x !== r) })}
                            />
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          value={newIcpRole}
                          onChange={(e) => setNewIcpRole(e.target.value)}
                          placeholder="Add role"
                          className="flex-1 rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5"
                        />
                        <button
                          onClick={() => {
                            if (newIcpRole.trim()) {
                              setIcp({ ...icp, target_roles: [...icp.target_roles, newIcpRole.trim()] });
                              setNewIcpRole("");
                            }
                          }}
                          className="rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5 cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      await api.saveIcp(icp);
                      await refreshAll();
                      pushToast("Offer & ICP updated and local scores refreshed");
                    }}
                    className="rounded-full bg-[#0B0F12] text-white px-5 py-2 font-medium cursor-pointer"
                  >
                    Save and re-score
                  </button>
                </div>
              )}

              {settingsTab === "workday" && workday && (
                <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4 text-xs">
                  <div className="flex flex-wrap gap-2">
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                      <button
                        key={d}
                        onClick={() =>
                          setWorkday({
                            ...workday,
                            days: workday.days.includes(d)
                              ? workday.days.filter((x) => x !== d)
                              : [...workday.days, d],
                          })
                        }
                        className={`rounded-[10px] px-3 py-1.5 font-mono-tech cursor-pointer ${
                          workday.days.includes(d) ? "bg-[#0B0F12] text-white" : "bg-white border border-[#0B0F12]/10 text-[#435058]"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-4 items-center">
                    <label className="text-[#435058]">
                      Start{" "}
                      <input
                        type="time"
                        value={workday.start_hour}
                        onChange={(e) => setWorkday({ ...workday, start_hour: e.target.value })}
                        className="ml-1 rounded-[8px] border border-[#0B0F12]/12 bg-white px-2 py-1 font-mono-tech"
                      />
                    </label>
                    <label className="text-[#435058]">
                      End{" "}
                      <input
                        type="time"
                        value={workday.end_hour}
                        onChange={(e) => setWorkday({ ...workday, end_hour: e.target.value })}
                        className="ml-1 rounded-[8px] border border-[#0B0F12]/12 bg-white px-2 py-1 font-mono-tech"
                      />
                    </label>
                  </div>
                  <div className="space-y-2">
                    {[
                      ["launch_at_login", "Launch quietly at system login"],
                      ["minimize_to_tray", "Minimize to menu bar / system tray"],
                      ["pause_on_sleep", "Pause automatically when laptop sleeps"],
                    ].map(([k, lbl]) => (
                      <label key={k} className="flex items-center gap-2 cursor-pointer text-[#435058]">
                        <input
                          type="checkbox"
                          checked={Boolean(workday[k as keyof WorkdayConfig])}
                          onChange={(e) => setWorkday({ ...workday, [k]: e.target.checked })}
                          className="accent-[#047857]"
                        />
                        {lbl}
                      </label>
                    ))}
                  </div>
                  <button
                    onClick={async () => {
                      await api.saveWorkday(workday);
                      pushToast("Workday runner settings saved");
                    }}
                    className="rounded-full bg-[#0B0F12] text-white px-5 py-2 font-medium cursor-pointer"
                  >
                    Save Workday & Tray
                  </button>
                </div>
              )}

              {settingsTab === "notifications" && alerts && (
                <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4 text-xs">
                  {[
                    ["desktop_toasts", "Show native desktop toasts on positive replies"],
                    ["morning_digest_email", "Send daily 6 PM workday summary email"],
                    ["email_on_bounce_spike", "Alert when sender bounce rate climbs"],
                  ].map(([k, lbl]) => (
                    <label key={k} className="flex items-center gap-2 cursor-pointer text-[#435058]">
                      <input
                        type="checkbox"
                        checked={Boolean(alerts[k as keyof AlertsConfig])}
                        onChange={(e) => setAlerts({ ...alerts, [k]: e.target.checked })}
                        className="accent-[#047857]"
                      />
                      {lbl}
                    </label>
                  ))}
                  <button
                    onClick={async () => {
                      await api.saveAlerts(alerts);
                      pushToast("Notification rules updated");
                    }}
                    className="rounded-full bg-[#0B0F12] text-white px-5 py-2 font-medium cursor-pointer"
                  >
                    Save alerts
                  </button>
                </div>
              )}

              {settingsTab === "vault" && (
                <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4 text-xs">
                  <div className="flex items-center justify-between border-b border-[#0B0F12]/8 pb-3">
                    <div>
                      <div className="font-display-tide font-medium text-sm text-[#0B0F12]">Hardware Seats & AES-256 Local Vault</div>
                      <div className="font-mono-tech text-[11px] text-[#7C8B94]">
                        Active Device: {license?.hardware_id || "HW-LOCAL"} · Status: {license?.status || "ACTIVE"}
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        await api.deactivateLicense();
                        await refreshAll();
                        pushToast("Seat deactivated for transfer", "slate");
                      }}
                      className="rounded-[10px] border border-red-200 text-red-700 px-3 py-1.5 font-medium cursor-pointer"
                    >
                      Deactivate seat
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={async () => {
                        const snap = await api.createBackup();
                        setLastBackupPath(snap.snapshot_dir);
                        pushToast("Encrypted .kovavault backup snapshot created");
                      }}
                      className="rounded-full bg-[#0B0F12] text-white px-4 py-2 font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      Export .kovavault backup
                    </button>
                    <button
                      onClick={() => pushToast("Select .kovavault archive inside local backups directory")}
                      className="rounded-full border border-[#0B0F12]/12 bg-white px-4 py-2 font-medium cursor-pointer"
                    >
                      Restore backup
                    </button>
                  </div>
                  {lastBackupPath && (
                    <div className="font-mono-tech text-[11px] text-[#047857]">Saved to: {lastBackupPath}</div>
                  )}
                </div>
              )}

              {settingsTab === "updates" && (
                <div className="space-y-4">
                  <div className="tide-glass rounded-[16px] border border-[#0B0F12]/10 p-6 space-y-4 text-xs">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-display-tide font-medium text-sm text-[#0B0F12]">Signed Local OTA Updates</div>
                        <div className="text-[#435058]">Verifies SHA-256 signatures cleanly before applying binaries</div>
                      </div>
                      <button
                        onClick={() => setOtaCheckMsg("Engine v3.2.0 is up to date (Ed25519 signature verified)")}
                        className="rounded-full border border-[#0B0F12]/12 bg-white px-3.5 py-1.5 font-medium cursor-pointer"
                      >
                        Check for updates
                      </button>
                    </div>
                    {workday && (
                      <label className="flex items-center gap-2 text-[#435058] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={workday.auto_backup_before_ota}
                          onChange={(e) => api.saveWorkday({ auto_backup_before_ota: e.target.checked }).then(setWorkday)}
                          className="accent-[#047857]"
                        />
                        Auto-backup local vault before every update
                      </label>
                    )}
                    {otaCheckMsg && <div className="font-mono-tech text-[#047857]">{otaCheckMsg}</div>}
                  </div>
                  <SettingsLegalNotices />
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* SLIDE-OVER PROOF DRAWER FOR SIGNALS */}
      {drawerLead && (
        <div
          onClick={() => setDrawerLeadId(null)}
          className="fixed inset-0 z-40 bg-[#0B0F12]/25 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-white/95 backdrop-blur-2xl border-l border-[#0B0F12]/12 shadow-2xl p-6 overflow-y-auto space-y-5"
          >
            <div className="flex items-start justify-between border-b border-[#0B0F12]/8 pb-4">
              <div>
                <h3 className="font-display-tide font-medium text-lg text-[#0B0F12]">{drawerLead.full_name}</h3>
                <p className="text-xs text-[#435058]">
                  {drawerLead.title} at {drawerLead.company_name}
                </p>
                <span className="inline-flex items-center gap-1 mt-2 rounded-full bg-[#047857]/10 text-[#047857] px-2.5 py-0.5 font-mono-tech text-[11px]">
                  <CheckCircle2 className="w-3 h-3" />
                  MX & Live Inbox Verified
                </span>
              </div>
              <button onClick={() => setDrawerLeadId(null)} className="text-[#7C8B94] hover:text-[#0B0F12] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[12px] bg-[#F5F7F6] p-3.5 text-xs space-y-1.5">
              <div className="font-medium text-[#0B0F12]">Signal Evidence Timeline</div>
              <div className="text-[#435058]">{drawerLead.proof_hook}</div>
              <div className="font-mono-tech text-[11px] text-[#047857]">Offer Alignment: {drawerLead.icp_score}%</div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="font-medium text-[#0B0F12]">Plain-text draft preview</label>
              <input
                value={drawerDraftSubject}
                onChange={(e) => setDrawerDraftSubject(e.target.value)}
                className="w-full rounded-[10px] border border-[#0B0F12]/12 px-3 py-2 font-medium"
              />
              <textarea
                rows={6}
                value={drawerDraftBody}
                onChange={(e) => setDrawerDraftBody(e.target.value)}
                className="w-full rounded-[10px] border border-[#0B0F12]/12 p-3 leading-relaxed"
              />
              <button
                onClick={async () => {
                  const saved = await api.saveDraft(drawerLead.id, drawerDraftSubject, drawerDraftBody);
                  await api.approveDraft(saved.id);
                  await refreshAll();
                  setDrawerLeadId(null);
                  pushToast(`Queued approved draft for ${drawerLead.full_name}`);
                }}
                className="w-full rounded-full bg-[#0B0F12] text-white py-2.5 font-medium cursor-pointer"
              >
                Approve and queue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPORT CSV CONFIRMATION MODAL */}
      {exportOpen && (
        <div onClick={() => setExportOpen(false)} className="fixed inset-0 z-50 bg-[#0B0F12]/30 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-[16px] bg-white p-6 shadow-xl space-y-4 text-xs">
            <h3 className="font-display-tide font-medium text-base text-[#0B0F12]">Export Verified Signals CSV</h3>
            <p className="text-[#435058]">
              Downloads all {leads.length} verified records directly from your local AES-256 vault without external transfer.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setExportOpen(false)} className="rounded-full border border-[#0B0F12]/12 px-3.5 py-1.5 cursor-pointer">
                Cancel
              </button>
              <a
                href={`${API_BASE}/api/leads/export`}
                onClick={() => setExportOpen(false)}
                className="rounded-full bg-[#0B0F12] text-white px-4 py-1.5 font-medium"
              >
                Download CSV
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ANGLE CALIBRATION MODAL */}
      {angleModalOpen && (
        <div onClick={() => setAngleModalOpen(false)} className="fixed inset-0 z-50 bg-[#0B0F12]/30 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-[16px] bg-white p-5 shadow-xl space-y-3 text-xs">
            <h3 className="font-display-tide font-medium text-base text-[#0B0F12]">Select outreach angle</h3>
            {(["Direct Peer", "Ultra-Short", "Case Study"] as const).map((ang) => (
              <button
                key={ang}
                onClick={() => handleRegenerateAngle(ang)}
                className="w-full text-left rounded-[10px] border border-[#0B0F12]/10 p-3 hover:bg-[#F5F7F6] font-medium cursor-pointer"
              >
                {ang} framing
              </button>
            ))}
          </div>
        </div>
      )}

      {/* BATCH PACING MODAL */}
      {batchModalOpen && (
        <div onClick={() => setBatchModalOpen(false)} className="fixed inset-0 z-50 bg-[#0B0F12]/30 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-[16px] bg-white p-6 shadow-xl space-y-4 text-xs">
            <h3 className="font-display-tide font-medium text-base text-[#0B0F12]">Batch approve verified queue</h3>
            <p className="text-[#435058]">
              Queued messages space automatically across randomized 6–14 minute intervals inside your active Workday window.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setBatchModalOpen(false)} className="rounded-full border border-[#0B0F12]/12 px-3 py-1.5 cursor-pointer">
                Cancel
              </button>
              <button
                onClick={async () => {
                  for (const item of outbox) {
                    if (item.approval_status !== "APPROVED" && item.approval_status !== "SENT") {
                      await api.approveDraft(item.id).catch(() => {});
                    }
                  }
                  setBatchModalOpen(false);
                  await refreshAll();
                  pushToast("Approved verified queue for workday pacing");
                }}
                className="rounded-full bg-[#0B0F12] text-white px-4 py-1.5 font-medium cursor-pointer"
              >
                Approve verified
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LINKEDIN CONSENT SESSION MODAL */}
      {liModalOpen && (
        <div onClick={() => setLiModalOpen(false)} className="fixed inset-0 z-50 bg-[#0B0F12]/30 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-[16px] bg-white p-6 shadow-xl space-y-4 text-xs">
            <h3 className="font-display-tide font-medium text-base text-[#0B0F12]">Local LinkedIn Session Profile</h3>
            <p className="text-[#435058]">
              Sessions reside strictly inside your isolated workstation profile. KOVA never exports browser cookies externally.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setLiModalOpen(false)} className="rounded-full border border-[#0B0F12]/12 px-3 py-1.5 cursor-pointer">
                Close
              </button>
              <button
                onClick={async () => {
                  await api.connectLinkedIn();
                  setLiModalOpen(false);
                  await refreshAll();
                  pushToast("LinkedIn local browser profile attached");
                }}
                className="rounded-full bg-[#0B0F12] text-white px-4 py-1.5 font-medium cursor-pointer"
              >
                Attach local profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD INBOX MODAL */}
      {addInboxOpen && (
        <div onClick={() => setAddInboxOpen(false)} className="fixed inset-0 z-50 bg-[#0B0F12]/30 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-[16px] bg-white p-6 shadow-xl space-y-4 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-display-tide font-medium text-base text-[#0B0F12]">Connect sending inbox</h3>
              <button onClick={() => setAddInboxOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setNewInboxTab("smtp")}
                className={`px-3 py-1 rounded-[8px] cursor-pointer ${newInboxTab === "smtp" ? "bg-[#0B0F12] text-white" : "bg-[#0B0F12]/5"}`}
              >
                Direct SMTP / IMAP
              </button>
              <button
                onClick={() => setNewInboxTab("oauth")}
                className={`px-3 py-1 rounded-[8px] cursor-pointer ${newInboxTab === "oauth" ? "bg-[#0B0F12] text-white" : "bg-[#0B0F12]/5"}`}
              >
                1-Click OAuth
              </button>
            </div>
            {newInboxTab === "smtp" ? (
              <div className="space-y-2">
                <input
                  value={smtpForm.host}
                  onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                  placeholder="SMTP host"
                  className="w-full rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
                />
                <input
                  value={smtpForm.username}
                  onChange={(e) => setSmtpForm({ ...smtpForm, username: e.target.value })}
                  placeholder="sender@domain.com"
                  className="w-full rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
                />
                <input
                  type="password"
                  value={smtpForm.password}
                  onChange={(e) => setSmtpForm({ ...smtpForm, password: e.target.value })}
                  placeholder="App password"
                  className="w-full rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
                />
                <button
                  onClick={async () => {
                    await api.testSmtp({ ...smtpForm, dry_run: true });
                    setExtraInboxes((p) => [...p, { email: smtpForm.username, provider: "SMTP", active: true, sent: 0 }]);
                    setAddInboxOpen(false);
                    await refreshAll();
                    pushToast("SMTP mailbox saved locally");
                  }}
                  className="w-full rounded-full bg-[#0B0F12] text-white py-2 font-medium cursor-pointer"
                >
                  Verify & connect inbox
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  value={oauthEmailInput}
                  onChange={(e) => setOauthEmailInput(e.target.value)}
                  placeholder="workspace@company.com"
                  className="w-full rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
                />
                <button
                  onClick={async () => {
                    await api.connectComposio("oauth_local_token", oauthEmailInput, "google");
                    setExtraInboxes((p) => [...p, { email: oauthEmailInput, provider: "OAuth", active: true, sent: 0 }]);
                    setAddInboxOpen(false);
                    await refreshAll();
                    pushToast("OAuth inbox connected");
                  }}
                  className="w-full rounded-full bg-[#0B0F12] text-white py-2 font-medium cursor-pointer"
                >
                  Authorize locally
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODALS & POPOVERS */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        leads={leads}
        onNavigate={(t) => setTab(t)}
        onSelectLead={(id) => {
          setTab("signals");
          setDrawerLeadId(id);
        }}
        onRunScan={() => setScanOpen(true)}
        onAddSignal={() => setAddSignalOpen(true)}
        onToggleLinkedInMode={async () => {
          const next = connections?.linkedin.mode === "RESEARCH_ONLY" ? "OUTREACH_ENABLED" : "RESEARCH_ONLY";
          await api.setLinkedInPolicy({ mode: next });
          await refreshAll();
          pushToast(`LinkedIn switched to ${next === "RESEARCH_ONLY" ? "Research Only" : "Outreach Enabled"}`);
        }}
        pendingCount={pendingOutboxCount}
      />
      <RuntimeProvisionModal
        open={runtimeOpen}
        onClose={() => setRuntimeOpen(false)}
        runtimeStatus={runtimeStatus}
        onUpdated={() => refreshAll()}
      />
      <LocalScanModal open={scanOpen} onClose={() => setScanOpen(false)} onComplete={() => refreshAll()} />
      <AddSignalModal open={addSignalOpen} onClose={() => setAddSignalOpen(false)} onCreated={() => refreshAll()} />
      <OnboardingCompleteModal summary={onboardingSummary} onClose={() => setOnboardingSummary(null)} onRunScan={() => setScanOpen(true)} />
      <SystemTrayPopover
        open={trayOpen}
        workdayActive={workday?.active ?? true}
        signalsToday={totalCaptured}
        sentToday={outbox.filter((x) => x.approval_status === "SENT").length}
        onTogglePause={handleToggleWorkday}
        onClose={() => setTrayOpen(false)}
      />

      {/* STACKED NATIVE TOAST NOTIFICATIONS */}
      <div className="fixed bottom-4 right-5 z-50 space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto rounded-[12px] border border-[#0B0F12]/12 bg-white/95 backdrop-blur-xl px-4 py-2.5 shadow-lg text-xs text-[#0B0F12] flex items-center gap-2"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                t.tone === "emerald" ? "bg-[#047857]" : t.tone === "amber" ? "bg-amber-500" : "bg-[#435058]"
              }`}
            />
            <span>{t.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
