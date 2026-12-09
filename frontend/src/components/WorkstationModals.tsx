import { useState } from "react";
import { Check, CheckCircle2, Cpu, Laptop, Loader2, X } from "lucide-react";
import { api, RuntimeStatusData } from "../api";

export function RuntimeProvisionModal({
  open,
  onClose,
  runtimeStatus,
  onUpdated,
}: {
  open: boolean;
  onClose: () => void;
  runtimeStatus: RuntimeStatusData | null;
  onUpdated: () => Promise<void>;
}) {
  const [provisioning, setProvisioning] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleProvision = async (includeOptional: boolean) => {
    setProvisioning(true);
    setMsg(null);
    try {
      await api.provisionRuntimes(includeOptional);
      await onUpdated();
      setMsg("Local isolated runtimes checked and ready");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Runtime check failed");
    } finally {
      setProvisioning(false);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-[#0B0F12]/30 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-[16px] border border-[#0B0F12]/12 bg-white/95 backdrop-blur-2xl p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[#0B0F12]/8 pb-3">
          <div>
            <h3 className="font-display-tide font-medium text-base text-[#0B0F12]">Local Workstation Runtimes</h3>
            <p className="font-mono-tech text-xs text-[#435058]">
              {runtimeStatus ? `${runtimeStatus.ready_count} / ${runtimeStatus.total_count} local engines ready` : "Checking local modules"}
            </p>
          </div>
          <button onClick={onClose} className="text-[#7C8B94] hover:text-[#0B0F12] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-[#0B0F12]/6">
          {(runtimeStatus?.engines || []).map((eng, idx) => (
            <div key={eng.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-medium text-[#0B0F12]">Module 0{idx + 1} · {eng.description}</div>
                <div className="font-mono-tech text-[11px] text-[#7C8B94] truncate max-w-sm">
                  {eng.location || "Fallback built-in engine active"}
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono-tech text-[11px] ${
                  eng.available ? "bg-[#047857]/10 text-[#047857]" : "bg-[#0B0F12]/5 text-[#435058]"
                }`}
              >
                {eng.available ? "Ready" : "Standby"}
              </span>
            </div>
          ))}
        </div>

        {msg && <div className="text-xs text-[#047857]">{msg}</div>}

        <div className="flex justify-end gap-2 pt-2 border-t border-[#0B0F12]/8">
          <button
            disabled={provisioning}
            onClick={() => handleProvision(false)}
            className="rounded-[10px] border border-[#0B0F12]/12 px-4 py-2 text-xs font-medium text-[#0B0F12] hover:bg-[#0B0F12]/4 cursor-pointer"
          >
            {provisioning ? "Verifying" : "Verify runtimes"}
          </button>
          <button
            disabled={provisioning}
            onClick={() => handleProvision(true)}
            className="rounded-[10px] bg-[#0B0F12] text-white px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            Provision optional runtimes
          </button>
        </div>
      </div>
    </div>
  );
}

export function LocalScanModal({
  open,
  onClose,
  onComplete,
}: {
  open: boolean;
  onClose: () => void;
  onComplete: () => Promise<void>;
}) {
  const [role, setRole] = useState("React Python Engineer");
  const [loc, setLoc] = useState("Remote");
  const [stageIdx, setStageIdx] = useState<number | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  if (!open) return null;

  const stages = [
    "Scanning hiring and expansion triggers",
    "Resolving corporate domain profiles",
    "Auditing MX and live inbox reachability",
    "Storing scored records into encrypted local vault",
  ];

  const startScan = async () => {
    setResultMsg(null);
    setStageIdx(0);
    const timer = setInterval(() => {
      setStageIdx((s) => (s !== null && s < 2 ? s + 1 : s));
    }, 600);
    try {
      const res = await api.runSignals(role, loc, 6);
      clearInterval(timer);
      setStageIdx(3);
      setResultMsg(`Added ${res.discovered} fresh signals into encrypted vault`);
      await onComplete();
    } catch (e) {
      clearInterval(timer);
      setStageIdx(null);
      setResultMsg(e instanceof Error ? e.message : "Scan encountered a network limit");
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-[#0B0F12]/30 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[16px] border border-[#0B0F12]/12 bg-white/95 backdrop-blur-2xl p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display-tide font-medium text-base text-[#0B0F12]">Run local signal scan</h3>
          <button onClick={onClose} className="text-[#7C8B94] hover:text-[#0B0F12] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="text-[#435058] font-medium">Role or buying trigger query</label>
            <input
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-[#0B0F12]/12 px-3 py-2 text-[#0B0F12]"
            />
          </div>
          <div>
            <label className="text-[#435058] font-medium">Geography</label>
            <input
              value={loc}
              onChange={(e) => setLoc(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-[#0B0F12]/12 px-3 py-2 text-[#0B0F12]"
            />
          </div>
        </div>

        <div className="space-y-2 pt-1">
          {stages.map((lbl, idx) => {
            const done = stageIdx !== null && stageIdx > idx;
            const active = stageIdx === idx;
            return (
              <div key={lbl} className="flex items-center justify-between text-xs rounded-[10px] bg-[#F5F7F6] px-3 py-2">
                <span className={done || active ? "text-[#0B0F12] font-medium" : "text-[#7C8B94]"}>{lbl}</span>
                {done ? (
                  <Check className="w-3.5 h-3.5 text-[#047857]" />
                ) : active ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#047857] animate-spin" />
                ) : (
                  <span className="font-mono-tech text-[10px] text-[#7C8B94]">Queued</span>
                )}
              </div>
            );
          })}
        </div>

        {resultMsg && <div className="text-xs text-[#047857] font-medium">{resultMsg}</div>}

        <div className="flex items-center justify-between pt-2">
          <button onClick={onClose} className="text-xs text-[#435058] hover:text-[#0B0F12] cursor-pointer">
            Continue in system tray
          </button>
          <button
            onClick={startScan}
            className="rounded-[10px] bg-[#0B0F12] text-white text-xs font-medium px-4 py-2 cursor-pointer"
          >
            Start local scan
          </button>
        </div>
      </div>
    </div>
  );
}

export function AddSignalModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    full_name: "",
    title: "",
    company_name: "",
    company_domain: "",
    email: "",
    proof_hook: "",
  });
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.company_name.trim()) return;
    setBusy(true);
    try {
      await api.createLead(form);
      await onCreated();
      setForm({ full_name: "", title: "", company_name: "", company_domain: "", email: "", proof_hook: "" });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-[#0B0F12]/30 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[16px] border border-[#0B0F12]/12 bg-white/95 backdrop-blur-2xl p-6 shadow-2xl space-y-3.5 text-xs"
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#0B0F12]/8">
          <h3 className="font-display-tide font-medium text-base text-[#0B0F12]">Add signal manually</h3>
          <button type="button" onClick={onClose} className="text-[#7C8B94] hover:text-[#0B0F12] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            required
            placeholder="Full name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
          />
          <input
            placeholder="Role or title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            required
            placeholder="Company name"
            value={form.company_name}
            onChange={(e) => setForm({ ...form, company_name: e.target.value })}
            className="rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
          />
          <input
            placeholder="Domain (company.com)"
            value={form.company_domain}
            onChange={(e) => setForm({ ...form, company_domain: e.target.value })}
            className="rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
          />
        </div>
        <input
          placeholder="Work email (optional)"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="w-full rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
        />
        <textarea
          rows={2}
          placeholder="Buying signal or trigger evidence"
          value={form.proof_hook}
          onChange={(e) => setForm({ ...form, proof_hook: e.target.value })}
          className="w-full rounded-[10px] border border-[#0B0F12]/12 px-3 py-2"
        />
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-[10px] border border-[#0B0F12]/12 px-3.5 py-2 cursor-pointer">
            Cancel
          </button>
          <button
            disabled={busy}
            type="submit"
            className="rounded-[10px] bg-[#0B0F12] text-white px-4 py-2 font-medium cursor-pointer"
          >
            Save to vault
          </button>
        </div>
      </form>
    </div>
  );
}

export function OnboardingCompleteModal({
  summary,
  onClose,
  onRunScan,
}: {
  summary: {
    primaryService: string;
    dealValue: string;
    rolesCount: number;
    linkedinMode: string;
    workdayHours: string;
  } | null;
  onClose: () => void;
  onRunScan: () => void;
}) {
  if (!summary) return null;
  return (
    <div onClick={onClose} className="fixed inset-0 z-50 bg-[#0B0F12]/30 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[16px] border border-[#0B0F12]/12 bg-white/95 backdrop-blur-2xl p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-[#047857]" strokeWidth={1.5} />
          <h3 className="font-display-tide font-medium text-lg text-[#0B0F12]">You are all set</h3>
        </div>
        <div className="space-y-2 text-xs">
          {[
            ["Primary offer", `${summary.primaryService} (${summary.dealValue})`],
            ["ICP targets", `${summary.rolesCount} decision-maker roles active`],
            ["LinkedIn mode", summary.linkedinMode],
            ["Workday tray", summary.workdayHours],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between rounded-[10px] bg-[#F5F7F6] px-3 py-2">
              <span className="text-[#435058]">{k}</span>
              <span className="font-medium text-[#0B0F12] text-right">{v}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="rounded-[10px] border border-[#0B0F12]/12 px-4 py-2 text-xs cursor-pointer">
            Open dashboard
          </button>
          <button
            onClick={() => {
              onClose();
              onRunScan();
            }}
            className="rounded-[10px] bg-[#0B0F12] text-white px-4 py-2 text-xs font-medium cursor-pointer"
          >
            Run first signal scan
          </button>
        </div>
      </div>
    </div>
  );
}

export function SystemTrayPopover({
  open,
  workdayActive,
  signalsToday,
  sentToday,
  onTogglePause,
  onClose,
}: {
  open: boolean;
  workdayActive: boolean;
  signalsToday: number;
  sentToday: number;
  onTogglePause: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed bottom-16 left-6 z-50 w-64 rounded-[16px] border border-[#0B0F12]/12 bg-white/95 backdrop-blur-2xl shadow-2xl p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between border-b border-[#0B0F12]/8 pb-2">
        <div className="inline-flex items-center gap-1.5 font-medium text-[#0B0F12]">
          <Laptop className="w-3.5 h-3.5 text-[#047857]" strokeWidth={1.5} />
          <span>KOVA Tray Runner</span>
        </div>
        <button onClick={onClose} className="text-[#7C8B94] hover:text-[#0B0F12] cursor-pointer">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="font-mono-tech text-[11px] space-y-1 text-[#435058]">
        <div className="flex justify-between">
          <span>State</span>
          <span className={workdayActive ? "text-[#047857]" : "text-amber-700"}>
            {workdayActive ? "Workday active" : "Paused"}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Signals today</span>
          <span className="text-[#0B0F12]">{signalsToday}</span>
        </div>
        <div className="flex justify-between">
          <span>Sent today</span>
          <span className="text-[#0B0F12]">{sentToday}</span>
        </div>
      </div>
      <button
        onClick={onTogglePause}
        className="w-full rounded-[10px] border border-[#0B0F12]/12 py-1.5 font-medium text-[#0B0F12] hover:bg-[#0B0F12]/4 cursor-pointer"
      >
        {workdayActive ? "Pause background runner" : "Resume workday runner"}
      </button>
    </div>
  );
}

export function SettingsLegalNotices({ defaultExpanded = false }: { defaultExpanded?: boolean }) {
  const [open, setOpen] = useState(defaultExpanded);
  return (
    <div className="rounded-[14px] border border-[#0B0F12]/10 bg-white/90 p-4 space-y-2 text-xs">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between font-medium text-[#0B0F12] cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#435058]" strokeWidth={1.5} />
          Open-Source Legal Notices and Library Attributions
        </span>
        <span className="font-mono-tech text-[#435058]">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="pt-2 border-t border-[#0B0F12]/8 space-y-2 text-[#435058] leading-relaxed">
          <p>
            KOVA Desktop Workstation runs permissive open-source components locally: Python toolchain management via{" "}
            <span className="font-mono-tech text-[#0B0F12]">uv</span>, hiring signal ingestion via{" "}
            <span className="font-mono-tech text-[#0B0F12]">JobSpy</span>, local domain verification via{" "}
            <span className="font-mono-tech text-[#0B0F12]">Reacher</span> and{" "}
            <span className="font-mono-tech text-[#0B0F12]">checkdmarc</span>, browser research via{" "}
            <span className="font-mono-tech text-[#0B0F12]">Obscura</span>, async transport via{" "}
            <span className="font-mono-tech text-[#0B0F12]">aiosmtplib</span> /{" "}
            <span className="font-mono-tech text-[#0B0F12]">imap_tools</span>, and local vault storage via{" "}
            <span className="font-mono-tech text-[#0B0F12]">SQLite</span>.
          </p>
          <p>
            Optional GPL-2.0 domain OSINT (<span className="font-mono-tech text-[#0B0F12]">theHarvester</span>) executes
            strictly as an isolated Python 3.14 CLI subprocess without linking into proprietary application binaries.
          </p>
        </div>
      )}
    </div>
  );
}
