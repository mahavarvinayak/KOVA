import { useEffect, useState } from "react";
import { Check, Sparkles, Send, ShieldCheck, FileCode2 } from "lucide-react";
import { api, Lead } from "../api";

interface Props {
  lead: Lead | null;
  mcpPayload: Record<string, unknown> | null;
  onRefresh: () => Promise<void>;
}

export function LeadProofPanel({ lead, mcpPayload, onRefresh }: Props) {
  const [view, setView] = useState<"card" | "csv" | "mcp">("card");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [scoreInfo, setScoreInfo] = useState<{ human_score: number; slop_flags: string[]; verdict: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!lead) return;
    setSubject(lead.draft?.subject || `Question on ${lead.company_name}`);
    setBody(lead.draft?.body || "");
    if (lead.draft) {
      let flags: string[] = [];
      try {
        flags = JSON.parse(lead.draft.slop_flags || "[]");
      } catch {
        flags = [];
      }
      setScoreInfo({
        human_score: lead.draft.human_score,
        slop_flags: flags,
        verdict: `${lead.draft.human_score}/100`,
      });
    } else {
      setScoreInfo(null);
    }
    setMsg(null);
  }, [lead]);

  if (!lead) {
    return (
      <div className="kova-glass rounded-xl p-6 text-sm text-zinc-400">
        Select a lead from the Decision Makers list to inspect signals, verification proof, and draft approval.
      </div>
    );
  }

  const handleEnrich = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.enrichLead(lead.id);
      const status = (res.verification as Record<string, unknown>)?.email_status || "ENRICHED";
      setMsg(`Enriched · Email status: ${String(status)}`);
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Enrich failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOrHumanize = async (autoHumanize: boolean) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await api.checkHumanizer(subject, body, autoHumanize);
      if (autoHumanize && res.body !== undefined) {
        setBody(res.body);
        if (res.subject !== undefined) setSubject(res.subject);
      }
      setScoreInfo({ human_score: res.human_score, slop_flags: res.slop_flags, verdict: res.verdict });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Check failed");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAndApprove = async (alsoApprove: boolean) => {
    setBusy(true);
    setMsg(null);
    try {
      const saved = await api.saveDraft(lead.id, subject, body);
      setScoreInfo({ human_score: saved.human_score, slop_flags: saved.slop_flags, verdict: saved.verdict });
      if (alsoApprove) {
        await api.approveDraft(saved.id);
        setMsg("Draft saved & APPROVED in Outbox.");
      } else {
        setMsg("Draft saved to Human Approval Outbox.");
      }
      await onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const csvRow = [
    lead.full_name,
    `${lead.title} · ${lead.company_name}`,
    `${lead.email || "—"} (${lead.email_status})`,
    String(lead.icp_score),
    lead.proof_hook,
    lead.stage,
  ];

  return (
    <div className="kova-card rounded-2xl p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg font-semibold text-zinc-100">{lead.full_name}</h3>
            <span className="font-mono-tech text-[11px] rounded-full border border-white/12 px-2 py-0.5 text-zinc-300">
              {lead.stage}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5">
            {lead.title} · {lead.company_name} ({lead.company_domain || "no domain"}) · {lead.tenure || "—"}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(["card", "csv", "mcp"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setView(t)}
              className={`font-mono-tech text-[11px] uppercase px-2.5 py-1 rounded-md border transition ${
                view === t
                  ? "border-[#E8C8A9]/50 bg-[#E8C8A9]/15 text-[#E8C8A9]"
                  : "border-white/10 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {t === "mcp" ? "/mcp JSON" : t}
            </button>
          ))}
        </div>
      </div>

      {view === "card" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg border border-white/8 bg-[#0E1013] p-3.5 space-y-2">
            <div className="font-mono-tech text-[11px] text-zinc-400 flex items-center justify-between">
              <span>VERIFIED CONTACT & DNS</span>
              <span className="text-[#E8C8A9]">ICP {lead.icp_score}/100</span>
            </div>
            <div className="text-zinc-200 font-mono-tech break-all">
              {lead.email || "No email extracted"} ·{" "}
              <span className="text-[#E8C8A9]">{lead.email_status}</span>
            </div>
            <div className="text-zinc-400">Verified by: {lead.verified_by || "pending"}</div>
            <div className="text-zinc-400">DNS: {lead.sender_dns_health}</div>
            <button
              disabled={busy}
              onClick={handleEnrich}
              className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-white/12 px-2.5 py-1 text-[11px] text-zinc-200 hover:border-[#E8C8A9]/50 disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#E8C8A9]" />
              Run Web Enrich & Honest Verify
            </button>
          </div>

          <div className="rounded-lg border border-white/8 bg-[#0E1013] p-3.5 space-y-2">
            <div className="font-mono-tech text-[11px] text-zinc-400">BUYING SIGNAL (PROOF-HOOK)</div>
            <div className="text-zinc-200 leading-relaxed">{lead.proof_hook || "—"}</div>
            <div className="text-zinc-400">Source: {lead.signal_source}</div>
            <div className="text-zinc-500">Activity: {lead.recent_activity || lead.website_summary || "—"}</div>
          </div>
        </div>
      )}

      {view === "csv" && (
        <div className="overflow-x-auto rounded-lg border border-white/10 bg-[#0E1013] p-3">
          <table className="w-full text-left text-xs font-mono-tech">
            <thead className="text-zinc-500 border-b border-white/10">
              <tr>
                <th className="py-1.5 pr-3">Name</th>
                <th className="py-1.5 pr-3">Title &amp; Company</th>
                <th className="py-1.5 pr-3">Email &amp; Status</th>
                <th className="py-1.5 pr-3">ICP</th>
                <th className="py-1.5 pr-3">Buying Signal</th>
                <th className="py-1.5">Stage</th>
              </tr>
            </thead>
            <tbody>
              <tr className="text-zinc-200">
                {csvRow.map((cell, idx) => (
                  <td key={idx} className="py-2 pr-3 align-top">
                    {cell}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {view === "mcp" && (
        <pre className="rounded-lg border border-white/10 bg-[#0A0B0D] p-3.5 text-[11px] font-mono-tech text-zinc-300 overflow-x-auto max-h-64">
          {JSON.stringify(mcpPayload || lead, null, 2)}
        </pre>
      )}

      {/* Anti-Slop Draft Editor & Approval Gate */}
      <div className="rounded-lg border border-white/8 bg-[#0E1013] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono-tech text-[11px] text-zinc-400">
            <FileCode2 className="w-3.5 h-3.5 text-[#E8C8A9]" />
            <span>HUMAN APPROVAL DRAFT & ANTI-SLOP GATE</span>
          </div>
          {scoreInfo && (
            <span className="font-mono-tech text-xs text-[#E8C8A9]">
              Human Score: {scoreInfo.human_score}/100 ({scoreInfo.slop_flags.length} flags)
            </span>
          )}
        </div>

        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Email subject..."
          className="w-full rounded-md border border-white/10 bg-[#131518] px-3 py-1.5 text-xs text-zinc-100 focus:border-[#E8C8A9]/60 focus:outline-none"
        />
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Plain-text message tied to the live buying signal..."
          className="w-full rounded-md border border-white/10 bg-[#131518] px-3 py-2 text-xs text-zinc-100 focus:border-[#E8C8A9]/60 focus:outline-none"
        />

        {scoreInfo && scoreInfo.slop_flags.length > 0 && (
          <div className="font-mono-tech text-[11px] text-amber-300/90">
            Flags: {scoreInfo.slop_flags.join(" · ")}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              disabled={busy || !body.trim()}
              onClick={() => handleCheckOrHumanize(false)}
              className="rounded-md border border-white/12 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white disabled:opacity-40"
            >
              Detect Slop
            </button>
            <button
              disabled={busy || !body.trim()}
              onClick={() => handleCheckOrHumanize(true)}
              className="inline-flex items-center gap-1 rounded-md border border-white/12 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-[#E8C8A9]/50 disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E8C8A9]" />
              Humanize
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={busy || !body.trim()}
              onClick={() => handleSaveAndApprove(false)}
              className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/5 disabled:opacity-40"
            >
              Save Pending
            </button>
            <button
              disabled={busy || !body.trim()}
              onClick={() => handleSaveAndApprove(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#E8C8A9] px-3 py-1.5 text-xs font-medium text-[#0B0C0E] hover:bg-[#f1d8bf] disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              Approve for Outbox
            </button>
          </div>
        </div>

        {msg && (
          <div className="flex items-center gap-1.5 font-mono-tech text-[11px] text-[#E8C8A9]">
            <Send className="w-3 h-3" /> {msg}
          </div>
        )}
      </div>
    </div>
  );
}
