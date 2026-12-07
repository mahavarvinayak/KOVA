import { useState } from "react";
import { LinkedInPolicy } from "../api";

interface PacerProps {
  policy: LinkedInPolicy | null;
  onUpdate: (patch: { mode?: string; preset?: string; custom_limit?: number }) => Promise<void>;
}

const PRESET_TICKS = [
  { key: "SAFE", value: 30, label: "Safe" },
  { key: "FREE_DEFAULT", value: 100, label: "Free" },
  { key: "SALES_NAV", value: 250, label: "Nav" },
  { key: "RECRUITER_MAX", value: 500, label: "Max" },
];

export function PacerDialCard({ policy, onUpdate }: PacerProps) {
  const mode = policy?.mode || "RESEARCH_ONLY";
  const limit = policy?.daily_limit ?? 100;
  const used = policy?.used_today ?? 0;

  // Sweep angle from -125deg to +125deg across 10..500 scale
  const ratio = Math.min(1, Math.max(0, (limit - 10) / 490));
  const ticks = 28;
  const activeTicks = Math.round(ratio * ticks);

  return (
    <div className="kova-card rounded-2xl p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-zinc-200">LinkedIn Pacer</div>
          <div className="font-mono-tech text-[10px] text-zinc-500">
            {used} / {limit} today
          </div>
        </div>
        <div className="inline-flex rounded-full border border-white/10 bg-[#090A0C] p-0.5">
          {(["RESEARCH_ONLY", "OUTREACH_ENABLED"] as const).map((m) => (
            <button
              key={m}
              onClick={() => onUpdate({ mode: m })}
              className={`font-mono-tech text-[10px] px-2.5 py-1 rounded-full transition ${
                mode === m ? "bg-[#F4F4F5] text-[#090A0C] font-semibold" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {m === "RESEARCH_ONLY" ? "Research" : "Outreach"}
            </button>
          ))}
        </div>
      </div>

      {/* Bloom-inspired radial tick arc gauge */}
      <div className="relative flex flex-col items-center justify-center py-3">
        <svg viewBox="0 0 180 120" className="w-44 h-28 overflow-visible">
          {Array.from({ length: ticks }).map((_, idx) => {
            const deg = -210 + (idx / (ticks - 1)) * 240;
            const rad = (deg * Math.PI) / 180;
            const x1 = 90 + Math.cos(rad) * 58;
            const y1 = 80 + Math.sin(rad) * 58;
            const x2 = 90 + Math.cos(rad) * 70;
            const y2 = 80 + Math.sin(rad) * 70;
            const on = idx <= activeTicks;
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={on ? "#E8C8A9" : "#2A2D35"}
                strokeWidth={idx === activeTicks ? 3 : 2}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
        <div className="absolute top-[52%] flex flex-col items-center">
          <span className="font-dot text-3xl leading-none text-zinc-100">{limit}</span>
          <span className="font-mono-tech text-[10px] text-zinc-500 mt-1">PROFILES / DAY</span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5 pt-1">
        {PRESET_TICKS.map((p) => (
          <button
            key={p.key}
            onClick={() => onUpdate({ preset: p.key })}
            className={`rounded-lg border py-1 font-mono-tech text-[10px] transition ${
              policy?.preset === p.key
                ? "border-[#E8C8A9]/60 bg-[#E8C8A9]/12 text-[#E8C8A9]"
                : "border-white/8 bg-[#0B0C0E] text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {p.label} {p.value}
          </button>
        ))}
      </div>
    </div>
  );
}

interface VelocityProps {
  stageCounts: Record<string, number>;
  selectedStage: string | null;
  onSelectStage: (stage: string | null) => void;
}

const VELOCITY_COLS = [
  { key: "SIGNAL", short: "SIG" },
  { key: "ENRICHED", short: "ENR" },
  { key: "VERIFIED", short: "VER" },
  { key: "DRAFT_READY", short: "DRF" },
  { key: "APPROVED", short: "APR" },
  { key: "SENT", short: "SNT" },
  { key: "REPLIED", short: "RPL" },
];

export function PipelineVelocityCard({ stageCounts, selectedStage, onSelectStage }: VelocityProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const maxVal = Math.max(1, ...VELOCITY_COLS.map((c) => stageCounts[c.key] ?? 0));

  return (
    <div className="kova-card rounded-2xl p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-medium text-zinc-200">Pipeline Stage Distribution</div>
          <div className="font-mono-tech text-[10px] text-zinc-500">Click bar to filter lead table</div>
        </div>
        {selectedStage && (
          <button
            onClick={() => onSelectStage(null)}
            className="font-mono-tech text-[10px] text-[#E8C8A9] hover:underline"
          >
            Clear ({selectedStage})
          </button>
        )}
      </div>

      <div className="h-36 pt-6 flex items-end justify-between gap-2.5">
        {VELOCITY_COLS.map((col) => {
          const val = stageCounts[col.key] ?? 0;
          const pct = Math.max(12, Math.round((val / maxVal) * 100));
          const active = selectedStage === col.key || hovered === col.key;
          return (
            <button
              key={col.key}
              onMouseEnter={() => setHovered(col.key)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelectStage(selectedStage === col.key ? null : col.key)}
              className="relative flex-1 h-full flex flex-col items-center justify-end group"
            >
              {hovered === col.key && (
                <div className="absolute -top-6 rounded-md bg-[#F4F4F5] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[#090A0C] shadow-lg whitespace-nowrap">
                  {col.key}: {val}
                </div>
              )}
              <div className="w-full max-w-[34px] h-[84%] rounded-lg bg-[#1A1C22] flex items-end overflow-hidden p-0.5">
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full rounded-md transition-all duration-300 ${
                    val > 0 || active
                      ? "bg-gradient-to-t from-[#5C4B3B] to-[#F2DAC2]"
                      : "bg-[#252830]"
                  }`}
                />
              </div>
              <span
                className={`mt-2 font-mono-tech text-[10px] ${
                  active ? "text-[#E8C8A9]" : "text-zinc-500"
                }`}
              >
                {col.short}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function IcpReadinessCard({
  avgIcp,
  outboxPending,
  licenseStatus,
}: {
  avgIcp: number;
  outboxPending: number;
  licenseStatus: string;
}) {
  const dash = Math.round((Math.min(100, Math.max(0, avgIcp)) / 100) * 173);
  return (
    <div className="kova-corner-glow rounded-2xl p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-200">Quality &amp; License</span>
        <span className="font-mono-tech text-[10px] rounded-full border border-white/10 px-2 py-0.5 text-[#E8C8A9]">
          {licenseStatus}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4 my-2">
        <div>
          <div className="font-dot text-4xl text-zinc-100">{avgIcp}%</div>
          <div className="font-mono-tech text-[10px] text-zinc-400 mt-1">AVG VERIFIED ICP FIT</div>
        </div>
        <svg viewBox="0 0 130 78" className="w-28 h-16">
          <path
            d="M 10 68 A 55 55 0 0 1 120 68"
            fill="none"
            stroke="#242730"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M 10 68 A 55 55 0 0 1 120 68"
            fill="none"
            stroke="#E8C8A9"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={`${dash} 173`}
          />
        </svg>
      </div>

      <div className="font-mono-tech text-[11px] text-zinc-400 border-t border-white/8 pt-2.5 flex justify-between">
        <span>PENDING OUTBOX</span>
        <span className="text-zinc-100">{outboxPending} DRAFTS</span>
      </div>
    </div>
  );
}
