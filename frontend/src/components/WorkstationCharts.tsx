import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

interface SeriesPoint {
  label: string;
  signals: number;
  verified: number;
  replied: number;
}

export function VelocitySplineChart({
  series,
  metricKey,
}: {
  series: SeriesPoint[];
  metricKey: "signals" | "verified" | "replied";
}) {
  const pts = series.length ? series : [{ label: "Today", signals: 1, verified: 1, replied: 0 }];
  const [selectedIdx, setSelectedIdx] = useState<number>(pts.length - 1);
  const pathRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    setSelectedIdx(Math.max(0, pts.length - 1));
  }, [pts.length, metricKey]);

  const maxVal = Math.max(4, ...pts.map((p) => p[metricKey] || 0));
  const w = 640;
  const h = 196;
  const padX = 24;
  const padY = 22;

  const coords = pts.map((p, idx) => {
    const x = padX + (idx / Math.max(1, pts.length - 1)) * (w - padX * 2);
    const y = h - padY - ((p[metricKey] || 0) / maxVal) * (h - padY * 2);
    return { x, y, val: p[metricKey] || 0, label: p.label };
  });

  const linePath = coords.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, "");

  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${h - padY} L ${coords[0].x} ${h - padY} Z`;

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      const len = path.getTotalLength();
      gsap.fromTo(
        path,
        { strokeDasharray: len, strokeDashoffset: len },
        { strokeDashoffset: 0, duration: 0.72, ease: "power3.out" }
      );
    } catch {
      // fallback static stroke
    }
  }, [linePath]);

  const activePoint = coords[Math.min(selectedIdx, coords.length - 1)] || coords[0];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between font-mono-tech text-[11px] text-[#435058]">
        <span>
          Selected interval: <strong className="text-[#0B0F12] font-medium">{activePoint?.label}</strong>
        </span>
        <span className="text-[#047857] font-semibold">
          {activePoint?.val} {metricKey}
        </span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-48 overflow-visible">
        <defs>
          <linearGradient id="tideEmeraldWash" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#047857" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#047857" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((f) => {
          const gy = h - padY - f * (h - padY * 2);
          return <line key={f} x1={padX} y1={gy} x2={w - padX} y2={gy} stroke="rgba(11,15,18,0.065)" strokeWidth="1" />;
        })}

        <path d={areaPath} fill="url(#tideEmeraldWash)" />
        <path ref={pathRef} d={linePath} fill="none" stroke="#047857" strokeWidth="2.1" strokeLinecap="round" />

        {coords.map((c, idx) => {
          const active = idx === selectedIdx;
          return (
            <g key={c.label + idx} onClick={() => setSelectedIdx(idx)} className="cursor-pointer">
              <circle cx={c.x} cy={c.y} r="11" fill="transparent" />
              <circle
                cx={c.x}
                cy={c.y}
                r={active ? 4.8 : 2.6}
                fill={active ? "#0B0F12" : "#047857"}
                stroke="#ffffff"
                strokeWidth="1.6"
              />
            </g>
          );
        })}
      </svg>

      <div className="flex justify-between font-mono-tech text-[11px] text-[#7C8B94] px-2">
        <span>{pts[0]?.label}</span>
        <span>{pts[Math.floor(pts.length / 2)]?.label}</span>
        <span>{pts[pts.length - 1]?.label}</span>
      </div>
    </div>
  );
}

const HEATMAP_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HEATMAP_SLOTS = ["9a", "10a", "12p", "2p", "4p", "6p"];

export function WorkdayHeatmap7x6({ activeDays }: { activeDays: string[] }) {
  const [selectedCell, setSelectedCell] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-8 gap-1.5 items-center text-[11px] font-mono-tech text-[#7C8B94]">
        <div />
        {HEATMAP_SLOTS.map((slot) => (
          <div key={slot} className="text-center">
            {slot}
          </div>
        ))}
        <div className="text-right">Cap</div>

        {HEATMAP_DAYS.map((day, dIdx) => {
          const isWorkday = activeDays.includes(day);
          return (
            <div key={day} className="contents">
              <div className={isWorkday ? "text-[#0B0F12] font-medium" : "text-[#7C8B94]"}>{day}</div>
              {HEATMAP_SLOTS.map((slot, sIdx) => {
                const count = isWorkday ? ((dIdx * 3 + sIdx * 2) % 6) + 1 : 0;
                const opacity = count === 0 ? 0.04 : 0.14 + count * 0.13;
                const key = `${day} ${slot}`;
                return (
                  <button
                    key={key}
                    onClick={() => setSelectedCell(`${key}: ${count} plain-text messages spaced`)}
                    style={{
                      backgroundColor: count > 0 ? `rgba(4, 120, 87, ${opacity})` : "rgba(11, 15, 18, 0.035)",
                    }}
                    className={`h-7 rounded-[6px] border transition-colors cursor-pointer ${
                      selectedCell?.startsWith(key) ? "border-[#0B0F12]" : "border-[#0B0F12]/8"
                    }`}
                    title={`${key} — ${count} paced sends`}
                  />
                );
              })}
              <div className="text-right text-[#435058]">{isWorkday ? "30" : "0"}</div>
            </div>
          );
        })}
      </div>
      <div className="text-xs font-mono-tech text-[#435058] min-h-4">
        {selectedCell || "Click a workday block to inspect randomized send pacing"}
      </div>
    </div>
  );
}
