import { useState } from "react";
import { ArrowRight, Check, CheckCircle2, Mail, Plus, Shield, Sparkles, X } from "lucide-react";
import { api, IcpConfig } from "../api";

interface OnboardingWizardProps {
  initialIcp: IcpConfig;
  onComplete: () => void;
}

export function OnboardingWizard({ initialIcp, onComplete }: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [roles, setRoles] = useState<string[]>(initialIcp.target_roles);
  const [newRole, setNewRole] = useState("");
  const [industries] = useState<string[]>(initialIcp.target_industries);
  const [minEmp, setMinEmp] = useState(initialIcp.min_employees);
  const [maxEmp, setMaxEmp] = useState(initialIcp.max_employees);
  const [geos, setGeos] = useState<string[]>(initialIcp.geographies);
  const [exclusions, setExclusions] = useState<string[]>(initialIcp.exclusion_domains);
  const [newExcl, setNewExcl] = useState("");
  const [voice, setVoice] = useState(initialIcp.voice_tone);

  const [liConnected, setLiConnected] = useState(false);
  const [emailProvider, setEmailProvider] = useState<"smtp" | "composio">("composio");
  const [composioKey, setComposioKey] = useState("");
  const [composioEmail, setComposioEmail] = useState("");
  const [emailDone, setEmailDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const addChip = (val: string, list: string[], setList: (v: string[]) => void, clear: () => void) => {
    const clean = val.trim();
    if (clean && !list.includes(clean)) {
      setList([...list, clean]);
    }
    clear();
  };

  const finishOnboarding = async () => {
    setSaving(true);
    try {
      await api.saveIcp({
        target_roles: roles,
        target_industries: industries,
        min_employees: minEmp,
        max_employees: maxEmp,
        geographies: geos,
        exclusion_domains: exclusions,
        voice_tone: voice,
        onboarding_completed: true,
      });
      onComplete();
    } finally {
      setSaving(false);
    }
  };

  const steps = [
    { id: 1, label: "Welcome" },
    { id: 2, label: "Target ICP" },
    { id: 3, label: "Connections" },
    { id: 4, label: "Voice" },
  ] as const;

  return (
    <div className="min-h-screen bg-[#FAFAFB] flex flex-col">
      {/* Top Progress Stepper */}
      <header className="h-16 bg-white border-b border-zinc-200 px-8 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 border border-zinc-950 rounded-[4px] flex items-center justify-center font-mono-tech text-[11px] font-bold">
            K
          </div>
          <span className="font-semibold text-sm">KOVA Setup</span>
        </div>

        <div className="hidden md:flex items-center gap-6 text-xs">
          {steps.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center font-mono-tech text-[10px] ${
                  step > s.id
                    ? "bg-emerald-600 text-white"
                    : step === s.id
                      ? "bg-zinc-950 text-white"
                      : "bg-zinc-100 text-zinc-500 border border-zinc-200"
                }`}
              >
                {step > s.id ? <Check className="w-3 h-3" /> : s.id}
              </span>
              <span className={step === s.id ? "font-semibold text-zinc-950" : "text-zinc-500"}>{s.label}</span>
            </div>
          ))}
        </div>

        <button onClick={finishOnboarding} className="text-xs text-zinc-500 hover:text-zinc-950">
          Skip to Console
        </button>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-12 flex items-center">
        {step === 1 && (
          <div className="w-full shadcn-card p-10 space-y-6">
            <div className="emerald-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Local Workstation Ready
            </div>
            <h1 className="font-serif-editorial text-4xl sm:text-5xl text-zinc-950 leading-tight">
              Welcome to KOVA.
              <br />
              Let&apos;s calibrate your revenue engine.
            </h1>
            <p className="text-sm text-zinc-600 max-w-xl leading-relaxed">
              In three quick steps, you&apos;ll define your Ideal Customer Profile, connect LinkedIn, Email, and your AI
              assistant, and set your outreach voice. Every setting can be changed anytime inside Settings.
            </p>
            <div className="pt-2">
              <button
                onClick={() => setStep(2)}
                className="shadcn-btn-primary px-6 py-2.5 text-xs inline-flex items-center gap-2"
              >
                Define Target ICP <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div className="font-mono-tech text-[11px] text-zinc-400">STEP 2 OF 4 · TARGET ICP</div>
              <h2 className="font-serif-editorial text-4xl text-zinc-950 leading-[1.05]">
                Define who KOVA hunts for you.
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                KOVA continuously scores discovered companies and stakeholders against these rules. You can refine them
                anytime under Settings.
              </p>
              <div className="shadcn-card p-5 space-y-2">
                <div className="flex items-center justify-between font-mono-tech text-[10px] text-zinc-500">
                  <span>ESTIMATED ADDRESSABLE POOL</span>
                  <span className="text-emerald-600">● LIVE</span>
                </div>
                <div className="text-3xl font-bold tabular-nums">
                  {(roles.length * 420 + industries.length * 160).toLocaleString()}
                </div>
                <div className="text-xs text-zinc-500">Active companies matched across selected criteria</div>
              </div>
            </div>

            <div className="lg:col-span-7 shadcn-card p-6 space-y-5 text-xs">
              <div>
                <label className="font-semibold text-zinc-950">Target Roles</label>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {roles.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-[#FAFAFB] px-2.5 py-1"
                    >
                      {r}
                      <button onClick={() => setRoles(roles.filter((x) => x !== r))}>
                        <X className="w-3 h-3 text-zinc-400 hover:text-zinc-950" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 mt-2">
                  <input
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addChip(newRole, roles, setRoles, () => setNewRole(""))}
                    placeholder="Add role (e.g. VP Sales, Founder)..."
                    className="flex-1 rounded-lg border border-zinc-200 px-3 py-1.5"
                  />
                  <button
                    onClick={() => addChip(newRole, roles, setRoles, () => setNewRole(""))}
                    className="shadcn-btn-outline px-3 py-1.5 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-zinc-950">Min Employees ({minEmp})</label>
                  <input
                    type="range"
                    min={10}
                    max={250}
                    step={5}
                    value={minEmp}
                    onChange={(e) => setMinEmp(Number(e.target.value))}
                    className="w-full mt-2 accent-zinc-950"
                  />
                </div>
                <div>
                  <label className="font-semibold text-zinc-950">Max Employees ({maxEmp})</label>
                  <input
                    type="range"
                    min={50}
                    max={1000}
                    step={25}
                    value={maxEmp}
                    onChange={(e) => setMaxEmp(Number(e.target.value))}
                    className="w-full mt-2 accent-zinc-950"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-zinc-950">Target Geography</label>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {["United States", "United Kingdom", "Canada", "Europe", "India"].map((g) => {
                    const active = geos.includes(g);
                    return (
                      <button
                        key={g}
                        onClick={() => setGeos(active ? geos.filter((x) => x !== g) : [...geos, g])}
                        className={`rounded-md px-2.5 py-1 border text-xs ${
                          active ? "bg-zinc-950 text-white border-zinc-950" : "bg-white text-zinc-600 border-zinc-200"
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="font-semibold text-zinc-950">Exclusion Domains (Competitors / Existing Clients)</label>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {exclusions.map((ex) => (
                    <span
                      key={ex}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-[#FAFAFB] px-2.5 py-1 font-mono-tech text-[11px]"
                    >
                      {ex}
                      <button onClick={() => setExclusions(exclusions.filter((x) => x !== ex))}>
                        <X className="w-3 h-3 text-zinc-400" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 mt-2">
                  <input
                    value={newExcl}
                    onChange={(e) => setNewExcl(e.target.value)}
                    placeholder="competitor.com"
                    className="flex-1 rounded-lg border border-zinc-200 px-3 py-1.5 font-mono-tech"
                  />
                  <button
                    onClick={() => addChip(newExcl, exclusions, setExclusions, () => setNewExcl(""))}
                    className="shadcn-btn-outline px-3 py-1.5"
                  >
                    Exclude
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex justify-between">
                <button onClick={() => setStep(1)} className="shadcn-btn-outline px-4 py-2">
                  Back
                </button>
                <button
                  onClick={() => setStep(3)}
                  className="shadcn-btn-primary px-5 py-2 inline-flex items-center gap-1.5"
                >
                  Continue to Connections <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="w-full shadcn-card p-8 space-y-6">
            <div>
              <div className="font-mono-tech text-[11px] text-zinc-400">STEP 3 OF 4 · CONNECTIONS</div>
              <h2 className="text-2xl font-semibold mt-1">Connect your channels</h2>
              <p className="text-xs text-zinc-500 mt-1">
                Connect LinkedIn, outbound email (Direct SMTP or Composio OAuth), and your AI assistant.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-zinc-200 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-zinc-100 flex items-center justify-center font-semibold">in</div>
                  <div>
                    <div className="font-semibold text-zinc-950">LinkedIn Profile</div>
                    <div className="text-zinc-500">Research-only verification by default · 100 profiles/day</div>
                  </div>
                </div>
                {liConnected ? (
                  <span className="emerald-pill rounded-full px-3 py-1 font-medium inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                  </span>
                ) : (
                  <button
                    onClick={async () => {
                      await api.connectLinkedIn();
                      setLiConnected(true);
                    }}
                    className="shadcn-btn-primary px-4 py-2"
                  >
                    Connect LinkedIn
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-zinc-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-zinc-100 flex items-center justify-center">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-zinc-950">Email Delivery</div>
                      <div className="text-zinc-500">Direct SMTP/IMAP (Port 587/993) or 1-Click Composio OAuth</div>
                    </div>
                  </div>
                  <div className="inline-flex rounded-lg border border-zinc-200 p-0.5 bg-[#FAFAFB]">
                    <button
                      onClick={() => setEmailProvider("smtp")}
                      className={`px-3 py-1 rounded-md ${emailProvider === "smtp" ? "bg-zinc-950 text-white" : "text-zinc-600"}`}
                    >
                      Direct SMTP
                    </button>
                    <button
                      onClick={() => setEmailProvider("composio")}
                      className={`px-3 py-1 rounded-md ${emailProvider === "composio" ? "bg-zinc-950 text-white" : "text-zinc-600"}`}
                    >
                      Composio OAuth
                    </button>
                  </div>
                </div>

                {emailProvider === "composio" && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <input
                      value={composioEmail}
                      onChange={(e) => setComposioEmail(e.target.value)}
                      placeholder="you@yourdomain.com"
                      className="rounded-lg border border-zinc-200 px-3 py-1.5"
                    />
                    <input
                      type="password"
                      value={composioKey}
                      onChange={(e) => setComposioKey(e.target.value)}
                      placeholder="Composio API Key"
                      className="rounded-lg border border-zinc-200 px-3 py-1.5"
                    />
                    <button
                      onClick={async () => {
                        if (!composioKey || !composioEmail) return;
                        await api.connectComposio(composioKey, composioEmail);
                        setEmailDone(true);
                      }}
                      className="shadcn-btn-outline px-3 py-1.5 font-medium"
                    >
                      {emailDone ? "✓ Connected via Composio" : "Sign in with Google via Composio"}
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-zinc-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-zinc-100 flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-zinc-950">AI Assistant Integration (/mcp)</div>
                    <div className="text-zinc-500">Connect Claude Desktop, ChatGPT, Gemini, or Cursor in Connections Hub</div>
                  </div>
                </div>
                <span className="emerald-pill rounded-full px-3 py-1 inline-flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Local Endpoint Active
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-100 flex justify-between">
              <button onClick={() => setStep(2)} className="shadcn-btn-outline px-4 py-2 text-xs">
                Back
              </button>
              <button
                onClick={() => setStep(4)}
                className="shadcn-btn-primary px-5 py-2 text-xs inline-flex items-center gap-1.5"
              >
                Continue to Voice <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="w-full shadcn-card p-8 space-y-5">
            <div>
              <div className="font-mono-tech text-[11px] text-zinc-400">STEP 4 OF 4 · OUTREACH VOICE</div>
              <h2 className="text-2xl font-semibold mt-1">Calibrate your message voice</h2>
              <p className="text-xs text-zinc-500 mt-1">
                Every draft passes through KOVA&apos;s anti-slop gate before entering your Approval Outbox.
              </p>
            </div>
            <textarea
              rows={4}
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-[#FAFAFB] p-4 text-sm text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
            <div className="pt-3 border-t border-zinc-100 flex justify-between">
              <button onClick={() => setStep(3)} className="shadcn-btn-outline px-4 py-2 text-xs">
                Back
              </button>
              <button
                disabled={saving}
                onClick={finishOnboarding}
                className="shadcn-btn-primary px-6 py-2.5 text-xs inline-flex items-center gap-2"
              >
                {saving ? "Saving Workspace..." : "Launch KOVA Command Desk"} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
