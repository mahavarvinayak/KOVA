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
  license: { activated: boolean; status: string; holder: string | null; plan: string; error?: string };
  linkedin: LinkedInPolicy;
  stage_counts: Record<string, number>;
  outbox_pending: number;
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
  listLeads: (stage?: string) =>
    req<{ count: number; leads: Lead[] }>(stage ? `/api/leads?stage=${encodeURIComponent(stage)}` : "/api/leads"),
  getLead: (id: string) => req<{ lead: Lead; mcp_payload: Record<string, unknown> }>(`/api/leads/${id}`),
  importCsv: (csv_text: string) =>
    req<{ imported_count: number; lead_ids: string[] }>("/api/leads/import-csv", {
      method: "POST",
      body: JSON.stringify({ csv_text }),
    }),
  runSignals: (search_term: string, location: string, results_wanted: number) =>
    req<{ discovered: number; lead_ids: string[] }>("/api/signals/run", {
      method: "POST",
      body: JSON.stringify({ search_term, location, results_wanted }),
    }),
  enrichLead: (id: string) =>
    req<{ lead_id: string; web: Record<string, unknown>; osint: Record<string, unknown>; verification: Record<string, unknown> }>(
      `/api/leads/${id}/enrich`,
      { method: "POST" }
    ),
  auditDns: (domain: string) =>
    req<{ domain: string; spf_valid: boolean; dmarc_valid: boolean; mx_hosts: string[]; status: string }>(
      "/api/dns/audit",
      { method: "POST", body: JSON.stringify({ domain }) }
    ),
  checkHumanizer: (subject: string, body: string, auto_humanize = false) =>
    req<{
      human_score: number;
      passed: boolean;
      slop_flags: string[];
      verdict: string;
      subject?: string;
      body?: string;
    }>("/api/humanizer/check", {
      method: "POST",
      body: JSON.stringify({ subject, body, auto_humanize }),
    }),
  listOutbox: () => req<{ items: OutboxItem[] }>("/api/outbox"),
  saveDraft: (leadId: string, subject: string, body: string, channel = "EMAIL_AND_LINKEDIN") =>
    req<{ id: string; human_score: number; passed: boolean; slop_flags: string[]; verdict: string }>(
      `/api/outbox/${leadId}/draft`,
      { method: "POST", body: JSON.stringify({ subject, body, channel }) }
    ),
  approveDraft: (draftId: string) =>
    req<{ draft_id: string; approval_status: string }>(`/api/outbox/${draftId}/approve`, { method: "POST" }),
  sendDraft: (
    draftId: string,
    smtp: { host: string; port: number; username: string; password: string }
  ) =>
    req<{ sent: boolean; message_id: string; sent_at: string }>(`/api/outbox/${draftId}/send`, {
      method: "POST",
      body: JSON.stringify(smtp),
    }),
  setLinkedInPolicy: (body: {
    mode?: string;
    preset?: string;
    custom_limit?: number;
    clear_breaker?: boolean;
  }) => req<LinkedInPolicy>("/api/settings/linkedin", { method: "POST", body: JSON.stringify(body) }),
  pollImap: (imap: { host: string; port: number; username: string; password: string }) =>
    req<{ checked: number; replied_lead_ids: string[]; bounced_lead_ids: string[] }>("/api/imap/poll", {
      method: "POST",
      body: JSON.stringify(imap),
    }),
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
