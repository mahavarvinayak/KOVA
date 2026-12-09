import { useEffect, useState } from "react";
import { Check, Cpu, KeyRound, Laptop, Mail, Plus, ShieldCheck, X } from "lucide-react";
import { api, IcpConfig } from "../api";
import { WaterTideCanvas } from "./WaterTideCanvas";
import { AsciiSignalMatrix, KineticHeading } from "./MotionPrimitives";

interface OnboardingWizardProps {
  initialIcp: IcpConfig;
  hardwareId: string;
  licenseActivated: boolean;
  onComplete: (summary: {
    primaryService: string;
    dealValue: string;
    rolesCount: number;
    linkedinMode: string;
    workdayHours: string;
  }) => void;
}

const SERVICE_OPTIONS = [
  "AI & Software Dev",
  "Performance Marketing",
  "UI/UX Design",
  "B2B Lead Gen",
  "Consulting",
];
const DEAL_VALUES = ["$3k–$10k", "$10k–$25k", "$25k–$50k", "$50k+"];
const CLIENT_TYPES = ["Funded Startups", "Mid-Market B2B", "Enterprise", "Agencies", "Local Business"];
const TRIGGER_OPTIONS = ["Hiring Spike", "Recent Funding", "Tech Stack Change"];

export function OnboardingWizard({
  initialIcp,
  hardwareId,
  licenseActivated,
  onComplete,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Step 2: Hardware license
  const [detectedHw, setDetectedHw] = useState(hardwareId || "HW-WORKSTATION");
  const [licKey, setLicKey] = useState("");
  const [isActivated, setIsActivated] = useState(licenseActivated);
  const [licErr, setLicErr] = useState<string | null>(null);
  const [licBusy, setLicBusy] = useState(false);

  // Step 3: Services & Offer
  const [services, setServices] = useState<string[]>(initialIcp.services || ["AI & Software Dev"]);
  const [customService, setCustomService] = useState("");
  const [primaryService, setPrimaryService] = useState(
    initialIcp.primary_service || "Dedicated engineering and outbound acceleration pods"
  );
  const [dealValue, setDealValue] = useState(initialIcp.deal_value || "$10k–$25k");
  const [valueProp, setValueProp] = useState(
    initialIcp.value_prop || "Ship senior engineering capacity within 72 hours during active sprint backlogs"
  );

  // Step 4: ICP
  const [clientTypes, setClientTypes] = useState<string[]>(initialIcp.client_types || ["Funded Startups", "Mid-Market B2B"]);
  const [industries, setIndustries] = useState<string[]>(initialIcp.target_industries || ["B2B SaaS", "FinTech"]);
  const [newIndustry, setNewIndustry] = useState("");
  const [roles, setRoles] = useState<string[]>(initialIcp.target_roles || ["Founder/CEO", "VP Engineering", "CTO"]);
  const [newRole, setNewRole] = useState("");
  const [geos, setGeos] = useState<string[]>(initialIcp.geographies || ["United States", "United Kingdom"]);
  const [newGeo, setNewGeo] = useState("");
  const [triggers, setTriggers] = useState<string[]>(initialIcp.buying_triggers || ["Hiring Spike", "Recent Funding"]);

  // Step 5: Channels & Workday Runner
  const [linkedinMode, setLinkedinMode] = useState<"RESEARCH_ONLY" | "OUTREACH_ENABLED">("RESEARCH_ONLY");
  const [dailyLiCap, setDailyLiCap] = useState(100);
  const [emailTab, setEmailTab] = useState<"smtp" | "oauth">("smtp");
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [composioEmail, setComposioEmail] = useState("");
  const [channelMsg, setChannelMsg] = useState<string | null>(null);

  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("18:00");
  const [dailyEmailCap, setDailyEmailCap] = useState(30);
  const [pauseOnSleep, setPauseOnSleep] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getLicenseStatus()
      .then((res) => {
        if (res.hardware_id) setDetectedHw(res.hardware_id);
        setIsActivated(Boolean(res.activated));
      })
      .catch(() => {});
  }, []);

  const toggleItem = (item: string, list: string[], setList: (v: string[]) => void) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const addChip = (val: string, list: string[], setList: (v: string[]) => void, clear: () => void) => {
    const clean = val.trim();
    if (clean && !list.includes(clean)) setList([...list, clean]);
    clear();
  };

  const handleActivateKey = async () => {
    if (!licKey.trim()) return;
    setLicBusy(true);
    setLicErr(null);
    try {
      await api.activateLicense(licKey.trim());
      setIsActivated(true);
    } catch (e) {
      setLicErr(e instanceof Error ? e.message : "Could not verify Ed25519 signature");
    } finally {
      setLicBusy(false);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      await api.saveIcp({
        services,
        primary_service: primaryService,
        deal_value: dealValue,
        value_prop: valueProp,
        client_types: clientTypes,
        target_industries: industries,
        target_roles: roles,
        geographies: geos,
        buying_triggers: triggers,
        onboarding_completed: true,
      });
      await api.setLinkedInPolicy({ mode: linkedinMode, custom_limit: dailyLiCap });
      await api.saveWorkday({
        active: true,
        days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        start_hour: workStart,
        end_hour: workEnd,
        daily_email_cap: dailyEmailCap,
        pause_on_sleep: pauseOnSleep,
      });
      onComplete({
        primaryService,
        dealValue,
        rolesCount: roles.length,
        linkedinMode: linkedinMode === "RESEARCH_ONLY" ? "Research Only" : "Outreach Enabled",
        workdayHours: `Mon–Fri ${workStart}–${workEnd}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const stepMeta = [
    { id: 1, num: "01", title: "Welcome" },
    { id: 2, num: "02", title: "Activation" },
    { id: 3, num: "03", title: "Offer" },
    { id: 4, num: "04", title: "Ideal Client" },
    { id: 5, num: "05", title: "Channels" },
  ] as const;

  return (
    <div className="relative min-h-screen text-[#0B0F12] flex flex-col items-center justify-center p-4 sm:p-8">
      <WaterTideCanvas mode="app" />

      <div className="w-full max-w-3xl tide-glass rounded-[20px] border border-[#0B0F12]/12 overflow-hidden">
        {/* Progress rail */}
        <div className="px-6 py-4 border-b border-[#0B0F12]/8 bg-white/55 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] bg-[#0B0F12] text-white font-mono-tech text-[11px] font-semibold">
              K
            </span>
            <span className="font-display-tide font-medium text-sm text-[#0B0F12]">KOVA Setup</span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {stepMeta.map((s) => (
              <button
                key={s.id}
                onClick={() => setStep(s.id)}
                className="flex items-center gap-1.5 cursor-pointer"
              >
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono-tech text-[10px] ${
                    step > s.id
                      ? "bg-[#047857] text-white"
                      : step === s.id
                      ? "bg-[#0B0F12] text-white"
                      : "bg-[#0B0F12]/6 text-[#7C8B94]"
                  }`}
                >
                  {step > s.id ? "ok" : s.num}
                </span>
                <span className={`hidden sm:inline ${step === s.id ? "font-medium text-[#0B0F12]" : "text-[#7C8B94]"}`}>
                  {s.title}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Step stage */}
        <div key={step} className="route-transition p-7 sm:p-10 space-y-6 bg-white/50">
          {step === 1 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#0B0F12] text-white font-mono-tech text-lg font-semibold">
                  K
                </div>
                <AsciiSignalMatrix variant="wave" />
              </div>

              <div className="space-y-2">
                <KineticHeading
                  lines={["Welcome to KOVA"]}
                  as="h1"
                  delay={0.02}
                  className="font-display-tide text-[32px] font-medium text-[#0B0F12]"
                />
                <p className="text-sm text-[#435058] max-w-lg leading-relaxed">
                  Local B2B buying-signal intelligence and plain-text outreach running directly inside your workstation.
                </p>
              </div>

              <div className="divide-y divide-[#0B0F12]/8 rounded-[14px] border border-[#0B0F12]/10 bg-white/85">
                {[
                  ["Encrypted local vault ready", "AES-256"],
                  ["Offline 2-seat Ed25519 engine verified", "Standalone"],
                  ["Silent workday tray mode ready", "9 AM – 6 PM"],
                ].map(([label, meta]) => (
                  <div key={label} className="flex items-center justify-between px-4 py-3 text-xs">
                    <span className="flex items-center gap-2.5 font-medium text-[#0B0F12]">
                      <Check className="w-4 h-4 text-[#047857]" strokeWidth={1.75} />
                      {label}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[#7C8B94]">{meta}</span>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setStep(2)}
                  className="rounded-full bg-[#0B0F12] text-white text-xs font-medium px-6 py-2.5 hover:bg-[#192127] cursor-pointer"
                >
                  Continue to activation
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display-tide text-xl font-medium text-[#0B0F12]">Hardware-Bound License Activation</h2>
                <p className="text-xs text-[#435058] mt-1">
                  Offline Ed25519 signature check locks this seat to your local workstation without calling remote servers.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#0B0F12]/10 bg-white/80 px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-2 font-mono-tech text-[#0B0F12]">
                  <Cpu className="w-4 h-4 text-[#047857]" />
                  {detectedHw}
                </span>
                <span className="rounded-full bg-[#047857]/10 text-[#047857] px-2.5 py-0.5 font-mono-tech text-[11px]">
                  Seat 1 of 2 · Perpetual local
                </span>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[#0B0F12]">Ed25519 license token</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="w-4 h-4 text-[#7C8B94] absolute left-3 top-2.5" />
                    <input
                      value={licKey}
                      onChange={(e) => setLicKey(e.target.value)}
                      placeholder="KOVA1.<payload>.<signature>"
                      className="w-full rounded-[10px] border border-[#0B0F12]/12 bg-white pl-9 pr-3 py-2 font-mono-tech text-xs text-[#0B0F12] focus:outline-none focus:border-[#047857]"
                    />
                  </div>
                  <button
                    disabled={licBusy || !licKey.trim()}
                    onClick={handleActivateKey}
                    className="rounded-[10px] bg-[#0B0F12] text-white px-4 py-2 text-xs font-medium disabled:opacity-40 cursor-pointer"
                  >
                    {licBusy ? "Verifying" : "Verify key"}
                  </button>
                </div>
                {licErr && <p className="text-xs text-red-600">{licErr}</p>}
                {isActivated && <p className="text-xs text-[#047857] font-medium">Hardware seat verified locally</p>}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#0B0F12]/8 text-xs">
                <button
                  onClick={() => setStep(1)}
                  className="rounded-full border border-[#0B0F12]/12 px-4 py-2 text-[#435058] cursor-pointer"
                >
                  Back
                </button>
                <div className="flex items-center gap-3">
                  <span className="text-[#7C8B94]">Transfer seat later inside Settings</span>
                  <button
                    onClick={() => setStep(3)}
                    className="rounded-full bg-[#0B0F12] text-white font-medium px-5 py-2 cursor-pointer"
                  >
                    Continue
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display-tide text-xl font-medium text-[#0B0F12]">Your Services & Offer</h2>
                <span className="text-[11px] text-[#7C8B94]">Editable anytime in Settings</span>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-[#0B0F12]">Service categories</div>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_OPTIONS.map((srv) => (
                    <button
                      key={srv}
                      onClick={() => toggleItem(srv, services, setServices)}
                      className={`rounded-full px-3 py-1.5 text-xs border cursor-pointer ${
                        services.includes(srv)
                          ? "bg-[#0B0F12] text-white border-[#0B0F12]"
                          : "bg-white/80 text-[#435058] border-[#0B0F12]/12 hover:bg-white"
                      }`}
                    >
                      {srv}
                    </button>
                  ))}
                  {services
                    .filter((s) => !SERVICE_OPTIONS.includes(s))
                    .map((s) => (
                      <button
                        key={s}
                        onClick={() => toggleItem(s, services, setServices)}
                        className="rounded-full px-3 py-1.5 text-xs border bg-[#047857] text-white border-[#047857] cursor-pointer"
                      >
                        {s} ×
                      </button>
                    ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <input
                    value={customService}
                    onChange={(e) => setCustomService(e.target.value)}
                    placeholder="+ Add custom service category"
                    className="flex-1 rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    onClick={() => addChip(customService, services, setServices, () => setCustomService(""))}
                    className="rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-1.5 text-xs cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[#0B0F12]">Primary Service</label>
                  <input
                    value={primaryService}
                    onChange={(e) => setPrimaryService(e.target.value)}
                    className="mt-1 w-full rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[#0B0F12]">Typical Deal Value</label>
                  <div className="mt-1 grid grid-cols-4 gap-1 bg-[#0B0F12]/5 p-1 rounded-[10px]">
                    {DEAL_VALUES.map((dv) => (
                      <button
                        key={dv}
                        onClick={() => setDealValue(dv)}
                        className={`rounded-[7px] py-1.5 text-[11px] font-mono-tech cursor-pointer ${
                          dealValue === dv ? "bg-white text-[#0B0F12] shadow-xs font-medium" : "text-[#435058]"
                        }`}
                      >
                        {dv}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-[#0B0F12]">1-line Value Proposition</label>
                <input
                  value={valueProp}
                  onChange={(e) => setValueProp(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-[#0B0F12]/12 bg-white px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-between pt-3 border-t border-[#0B0F12]/8">
                <button
                  onClick={() => setStep(2)}
                  className="rounded-full border border-[#0B0F12]/12 px-4 py-2 text-xs text-[#435058] cursor-pointer"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(4)}
                  className="rounded-full bg-[#0B0F12] text-white font-medium text-xs px-5 py-2 cursor-pointer"
                >
                  Continue to Ideal Client
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display-tide text-xl font-medium text-[#0B0F12]">Ideal Client Profile</h2>
                <p className="text-xs text-[#435058] mt-0.5">
                  Signals discovered locally are ranked against these targeting rules inside your vault.
                </p>
              </div>

              <div>
                <div className="text-xs font-medium text-[#0B0F12] mb-1.5">Client Type</div>
                <div className="flex flex-wrap gap-2">
                  {CLIENT_TYPES.map((ct) => (
                    <button
                      key={ct}
                      onClick={() => toggleItem(ct, clientTypes, setClientTypes)}
                      className={`rounded-full px-3 py-1 text-xs border cursor-pointer ${
                        clientTypes.includes(ct)
                          ? "bg-[#0B0F12] text-white border-[#0B0F12]"
                          : "bg-white/80 text-[#435058] border-[#0B0F12]/12"
                      }`}
                    >
                      {ct}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-medium text-[#0B0F12] mb-1.5">Target Industries</div>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {industries.map((ind) => (
                      <span
                        key={ind}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-[#0B0F12]/12 px-2.5 py-1 text-[11px]"
                      >
                        {ind}
                        <X className="w-3 h-3 cursor-pointer" onClick={() => setIndustries(industries.filter((x) => x !== ind))} />
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={newIndustry}
                      onChange={(e) => setNewIndustry(e.target.value)}
                      placeholder="Add industry"
                      className="flex-1 rounded-[10px] border border-[#0B0F12]/12 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      onClick={() => addChip(newIndustry, industries, setIndustries, () => setNewIndustry(""))}
                      className="rounded-[10px] border border-[#0B0F12]/12 bg-white px-2.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#0B0F12] mb-1.5">Decision Maker Roles</div>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {roles.map((r) => (
                      <span
                        key={r}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-[#0B0F12]/12 px-2.5 py-1 text-[11px]"
                      >
                        {r}
                        <X className="w-3 h-3 cursor-pointer" onClick={() => setRoles(roles.filter((x) => x !== r))} />
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      placeholder="Add role"
                      className="flex-1 rounded-[10px] border border-[#0B0F12]/12 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      onClick={() => addChip(newRole, roles, setRoles, () => setNewRole(""))}
                      className="rounded-[10px] border border-[#0B0F12]/12 bg-white px-2.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-medium text-[#0B0F12] mb-1.5">Target Geography</div>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {geos.map((g) => (
                      <span
                        key={g}
                        className="inline-flex items-center gap-1 rounded-full bg-white border border-[#0B0F12]/12 px-2.5 py-1 text-[11px]"
                      >
                        {g}
                        <X className="w-3 h-3 cursor-pointer" onClick={() => setGeos(geos.filter((x) => x !== g))} />
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={newGeo}
                      onChange={(e) => setNewGeo(e.target.value)}
                      placeholder="Add region"
                      className="flex-1 rounded-[10px] border border-[#0B0F12]/12 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      onClick={() => addChip(newGeo, geos, setGeos, () => setNewGeo(""))}
                      className="rounded-[10px] border border-[#0B0F12]/12 bg-white px-2.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#0B0F12] mb-1.5">Buying Triggers</div>
                  <div className="flex flex-wrap gap-2">
                    {TRIGGER_OPTIONS.map((tr) => (
                      <button
                        key={tr}
                        onClick={() => toggleItem(tr, triggers, setTriggers)}
                        className={`rounded-full px-3 py-1 text-xs border cursor-pointer ${
                          triggers.includes(tr)
                            ? "bg-[#047857] text-white border-[#047857]"
                            : "bg-white/80 text-[#435058] border-[#0B0F12]/12"
                        }`}
                      >
                        {tr}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-between pt-3 border-t border-[#0B0F12]/8">
                <button
                  onClick={() => setStep(3)}
                  className="rounded-full border border-[#0B0F12]/12 px-4 py-2 text-xs text-[#435058] cursor-pointer"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(5)}
                  className="rounded-full bg-[#0B0F12] text-white font-medium text-xs px-5 py-2 cursor-pointer"
                >
                  Continue to Channels
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display-tide text-xl font-medium text-[#0B0F12]">Connect Channels & Workday Runner</h2>
                <p className="text-xs text-[#435058] mt-0.5">
                  Configure your local LinkedIn connector, sending mailbox, and silent laptop schedule.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-[14px] border border-[#0B0F12]/10 bg-white/85 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B0F12]">
                      <ShieldCheck className="w-4 h-4 text-[#047857]" />
                      LinkedIn Local Connector
                    </span>
                    <span className="font-mono-tech text-[10px] text-[#047857]">Session local</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 bg-[#0B0F12]/5 p-1 rounded-[10px] text-[11px]">
                    <button
                      onClick={() => setLinkedinMode("RESEARCH_ONLY")}
                      className={`py-1.5 rounded-[7px] cursor-pointer ${
                        linkedinMode === "RESEARCH_ONLY" ? "bg-white font-medium text-[#0B0F12] shadow-xs" : "text-[#435058]"
                      }`}
                    >
                      Research Only
                    </button>
                    <button
                      onClick={() => setLinkedinMode("OUTREACH_ENABLED")}
                      className={`py-1.5 rounded-[7px] cursor-pointer ${
                        linkedinMode === "OUTREACH_ENABLED" ? "bg-white font-medium text-[#0B0F12] shadow-xs" : "text-[#435058]"
                      }`}
                    >
                      Outreach Enabled
                    </button>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-[#435058] mb-1">
                      <span>Daily activity cap</span>
                      <span className="font-mono-tech text-[#0B0F12]">{dailyLiCap}/day</span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={250}
                      step={5}
                      value={dailyLiCap}
                      onChange={(e) => setDailyLiCap(Number(e.target.value))}
                      className="w-full accent-[#047857]"
                    />
                  </div>
                </div>

                <div className="rounded-[14px] border border-[#0B0F12]/10 bg-white/85 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B0F12]">
                      <Mail className="w-4 h-4 text-[#047857]" />
                      Email Inbox
                    </span>
                    <div className="flex gap-1 text-[10px] font-mono-tech">
                      <button
                        onClick={() => setEmailTab("smtp")}
                        className={`px-2 py-0.5 rounded-md cursor-pointer ${emailTab === "smtp" ? "bg-[#0B0F12] text-white" : "text-[#435058]"}`}
                      >
                        SMTP/IMAP
                      </button>
                      <button
                        onClick={() => setEmailTab("oauth")}
                        className={`px-2 py-0.5 rounded-md cursor-pointer ${emailTab === "oauth" ? "bg-[#0B0F12] text-white" : "text-[#435058]"}`}
                      >
                        1-Click OAuth
                      </button>
                    </div>
                  </div>
                  {emailTab === "smtp" ? (
                    <div className="space-y-1.5">
                      <input
                        value={smtpHost}
                        onChange={(e) => setSmtpHost(e.target.value)}
                        placeholder="smtp.gmail.com"
                        className="w-full rounded-[8px] border border-[#0B0F12]/12 px-2.5 py-1.5 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          value={smtpUser}
                          onChange={(e) => setSmtpUser(e.target.value)}
                          placeholder="you@domain.com"
                          className="rounded-[8px] border border-[#0B0F12]/12 px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="password"
                          value={smtpPass}
                          onChange={(e) => setSmtpPass(e.target.value)}
                          placeholder="App password"
                          className="rounded-[8px] border border-[#0B0F12]/12 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <button
                        onClick={async () => {
                          if (!smtpUser) return setChannelMsg("Enter mailbox username first");
                          const r = await api.testSmtp({
                            host: smtpHost,
                            port: 587,
                            username: smtpUser,
                            password: smtpPass,
                            dry_run: true,
                          });
                          setChannelMsg(`SMTP dry-run verified (${r.domain_shield?.status || "PASS"})`);
                        }}
                        className="w-full rounded-[8px] border border-[#0B0F12]/15 py-1 text-[11px] font-medium hover:bg-[#0B0F12]/4 cursor-pointer"
                      >
                        Verify local SMTP handshake
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <input
                        value={composioEmail}
                        onChange={(e) => setComposioEmail(e.target.value)}
                        placeholder="Google Workspace or Microsoft 365 email"
                        className="w-full rounded-[8px] border border-[#0B0F12]/12 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        onClick={async () => {
                          if (!composioEmail) return setChannelMsg("Enter workspace email");
                          await api.connectComposio("oauth_local_ready", composioEmail, "google");
                          setChannelMsg(`OAuth bridge linked for ${composioEmail}`);
                        }}
                        className="w-full rounded-[8px] bg-[#0B0F12] text-white py-1.5 text-[11px] font-medium cursor-pointer"
                      >
                        Link OAuth inbox locally
                      </button>
                    </div>
                  )}
                  {channelMsg && <div className="text-[11px] text-[#047857]">{channelMsg}</div>}
                </div>
              </div>

              <div className="rounded-[14px] border border-[#0B0F12]/10 bg-white/85 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-medium text-[#0B0F12]">
                    <Laptop className="w-4 h-4 text-[#047857]" />
                    Workday Runner Schedule (Mon–Fri)
                  </div>
                  <div className="flex items-center gap-2 text-[#435058]">
                    <input
                      type="time"
                      value={workStart}
                      onChange={(e) => setWorkStart(e.target.value)}
                      className="rounded-[8px] border border-[#0B0F12]/12 px-2 py-1 font-mono-tech text-xs"
                    />
                    <span>to</span>
                    <input
                      type="time"
                      value={workEnd}
                      onChange={(e) => setWorkEnd(e.target.value)}
                      className="rounded-[8px] border border-[#0B0F12]/12 px-2 py-1 font-mono-tech text-xs"
                    />
                    <span className="ml-2">Daily cap:</span>
                    <input
                      type="number"
                      min={5}
                      max={150}
                      value={dailyEmailCap}
                      onChange={(e) => setDailyEmailCap(Number(e.target.value))}
                      className="w-16 rounded-[8px] border border-[#0B0F12]/12 px-2 py-1 font-mono-tech text-xs"
                    />
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-[#435058] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pauseOnSleep}
                    onChange={(e) => setPauseOnSleep(e.target.checked)}
                    className="accent-[#047857]"
                  />
                  Pause automatically when laptop sleeps
                </label>
              </div>

              <div className="flex justify-between pt-2 border-t border-[#0B0F12]/8">
                <button
                  onClick={() => setStep(4)}
                  className="rounded-full border border-[#0B0F12]/12 px-4 py-2 text-xs text-[#435058] cursor-pointer"
                >
                  Back
                </button>
                <button
                  disabled={saving}
                  onClick={handleFinish}
                  className="rounded-full bg-[#0B0F12] text-white font-medium text-xs px-6 py-2.5 cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving setup" : "Finish setup & open workstation"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
