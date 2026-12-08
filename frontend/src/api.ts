export interface Lead {
  id: string;
  full_name: string;
  title: string;
  tenure: string;
  location: string;
  linkedin_url: string;
  recent_activity: string;
  company_name: string;
  company_domain: string;
  company_size: string;
  website_summary: string;
  signal_source: string;
  proof_hook: string;
  osint_pattern: string;
  email: string;
  email_status: string;
  is_catch_all: number | boolean;
  verified_by: string;
  sender_dns_health: string;
  icp_score: number;
  stage: string;
  created_at: string;
  updated_at: string;
  draft?: Draft | null;
}

export interface Draft {
  id: string;
  lead_id: string;
  channel: string;
  subject: string;
  body: string;
  human_score: number;
  slop_flags: string;
  approval_status: string;
  approved_at: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface OutboxItem extends Draft {
  full_name: string;
  title: string;
  company_name: string;
  email: string;
  email_status: string;
  icp_score: number;
  proof_hook?: string;
}

export interface LinkedInPolicy {
  mode: "RESEARCH_ONLY" | "OUTREACH_ENABLED";
  preset: string;
  daily_limit: number;
  used_today: number;
  remaining_today: number;
  circuit_open: boolean;
  paused_until: string | null;
  risk_warning: string | null;
}

export interface HealthData {
  status: string;
  engine_version: string;
  kova_home: string;
  hardware_id: string;
  license: {
    activated: boolean;
    status: string;
    holder: string | null;
    plan: string;
    seats?: number;
    hardware_id?: string;
    error?: string;
  };
  linkedin: LinkedInPolicy;
  stage_counts: Record<string, number>;
  outbox_pending: number;
}

export interface AnalyticsData {
  range_days: number;
  kpis: {
    total_leads: number;
    verified_leads: number;
    pending_outbox: number;
    sent_outbound: number;
    replied_meetings: number;
    reply_rate_pct: number;
    bounce_rate_pct: number;
    deliverability_pct: number;
    avg_icp_score: number;
  };
  series: Array<{ label: string; signals: number; verified: number; replied: number }>;
  funnel: Array<{ stage: string; count: number; pct: number }>;
  source_attribution: Array<{ source: string; count: number }>;
  recent_movements: Array<{
    id: number;
    event_type: string;
    company: string;
    person: string;
    summary: string;
    created_at: string;
  }>;
}

export interface IcpConfig {
  target_roles: string[];
  target_industries: string[];
  min_employees: number;
  max_employees: number;
  geographies: string[];
  exclusion_domains: string[];
  voice_tone: string;
  onboarding_completed: boolean;
}

export interface AlertsConfig {
  desktop_toasts: boolean;
  email_on_session_expiry: boolean;
  email_on_bounce_spike: boolean;
  morning_digest_email: boolean;
  alert_email: string;
}

export interface ConnectionsStatus {
  linkedin: LinkedInPolicy & { connected: boolean; account_label: string };
  email: {
    active_provider: "smtp" | "composio";
    smtp_configured: boolean;
    smtp_host: string;
    smtp_username: string;
    composio_connected: boolean;
    composio_email: string;
  };
  ai_assistants: {
    mcp_endpoint: string;
    clients: Array<{ id: string; name: string; subtitle: string; config_snippet: string }>;
  };
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || data?.error?.message || `HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  health: () => req<HealthData>("/api/health"),
  analytics: (rangeDays = 30) => req<AnalyticsData>(`/api/analytics?range_days=${rangeDays}`),
  getIcp: () => req<IcpConfig>("/api/icp"),
  saveIcp: (patch: Partial<IcpConfig>) =>
    req<IcpConfig>("/api/icp", { method: "POST", body: JSON.stringify(patch) }),
  getAlerts: () => req<AlertsConfig>("/api/alerts"),
  saveAlerts: (patch: Partial<AlertsConfig>) =>
    req<AlertsConfig>("/api/alerts", { method: "POST", body: JSON.stringify(patch) }),
  getConnections: () => req<ConnectionsStatus>("/api/connections"),
  connectLinkedIn: (accountLabel = "Workstation LinkedIn Session") =>
    req<ConnectionsStatus["linkedin"]>("/api/connections/linkedin/connect", {
      method: "POST",
      body: JSON.stringify({ account_label: accountLabel, check_live: false }),
    }),
  testSmtp: (smtp: { host: string; port: number; username: string; password: string; dry_run?: boolean }) =>
    req<{ ok: boolean; sender: string; domain_shield: { status: string; spf_valid?: boolean; dmarc_valid?: boolean } }>(
      "/api/connections/smtp/test",
      { method: "POST", body: JSON.stringify(smtp) }
    ),
  connectComposio: (api_key: string, connected_email: string, provider = "google") =>
    req<{ ok: boolean; connected_email: string; domain_shield: { status: string } }>(
      "/api/connections/composio",
      { method: "POST", body: JSON.stringify({ api_key, connected_email, provider }) }
    ),
  listLeads: (stage?: string) =>
    req<{ count: number; leads: Lead[] }>(stage ? `/api/leads?stage=${encodeURIComponent(stage)}` : "/api/leads"),
  getLead: (id: string) => req<{ lead: Lead; mcp_payload: Record<string, unknown> }>(`/api/leads/${id}`),
  importCsv: (csv_text: string) =>
    req<{ imported_count: number; updated_count?: number; lead_ids: string[] }>("/api/leads/import-csv", {
      method: "POST",
      body: JSON.stringify({ csv_text }),
    }),
  runSignals: (search_term: string, location: string, results_wanted: number, local_maps_mode = false) =>
    req<{ discovered: number; lead_ids: string[] }>("/api/signals/run", {
      method: "POST",
      body: JSON.stringify({ search_term, location, results_wanted, local_maps_mode }),
    }),
  enrichLead: (id: string) =>
    req<{ lead_id: string; web: Record<string, unknown>; verification: Record<string, unknown> }>(
      `/api/leads/${id}/enrich`,
      { method: "POST" }
    ),
  auditDns: (domain: string) =>
    req<{ domain: string; spf_valid: boolean; dmarc_valid: boolean; mx_hosts: string[]; status: string }>(
      "/api/dns/audit",
      { method: "POST", body: JSON.stringify({ domain }) }
    ),
  checkHumanizer: (subject: string, body: string, auto_humanize = false) =>
    req<{ human_score: number; passed: boolean; slop_flags: string[]; verdict: string; subject?: string; body?: string }>(
      "/api/humanizer/check",
      { method: "POST", body: JSON.stringify({ subject, body, auto_humanize }) }
    ),
  listOutbox: () => req<{ items: OutboxItem[] }>("/api/outbox"),
  saveDraft: (leadId: string, subject: string, body: string, channel = "EMAIL_AND_LINKEDIN") =>
    req<{ id: string; human_score: number; passed: boolean; slop_flags: string[]; verdict: string }>(
      `/api/outbox/${leadId}/draft`,
      { method: "POST", body: JSON.stringify({ subject, body, channel }) }
    ),
  approveDraft: (draftId: string) =>
    req<{ draft_id: string; approval_status: string }>(`/api/outbox/${draftId}/approve`, { method: "POST" }),
  sendDraft: (draftId: string, smtp: { host: string; port: number; username: string; password: string }) =>
    req<{ sent: boolean; message_id: string; sent_at: string }>(`/api/outbox/${draftId}/send`, {
      method: "POST",
      body: JSON.stringify(smtp),
    }),
  setLinkedInPolicy: (body: { mode?: string; preset?: string; custom_limit?: number; clear_breaker?: boolean }) =>
    req<LinkedInPolicy>("/api/settings/linkedin", { method: "POST", body: JSON.stringify(body) }),
  activateLicense: (token: string) =>
    req<{ activated: boolean; status: string; holder: string; plan: string }>("/api/ops/license", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),
  createBackup: () =>
    req<{ snapshot_dir: string; created_at: string; files: Record<string, string> }>("/api/ops/backup", {
      method: "POST",
    }),
  callMcp: (method: string, params?: Record<string, unknown>) =>
    req<{ jsonrpc: string; id: number; result?: unknown; error?: { code: number; message: string } }>("/mcp", {
      method: "POST",
      body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params }),
    }),
};
