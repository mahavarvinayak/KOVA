import { useState } from "react";
import { CheckCircle2, Cpu, KeyRound } from "lucide-react";
import { api } from "../api";

interface ActivationModalProps {
  hardwareId: string;
  onActivated: () => void;
  onSkipDev: () => void;
}

export function ActivationModal({ hardwareId, onActivated, onSkipDev }: ActivationModalProps) {
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleActivate = async () => {
    if (!token.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.activateLicense(token.trim());
      onActivated();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid hardware license key.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/35 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl shadow-2xl p-8 text-center space-y-5">
        <div className="mx-auto w-10 h-10 border border-zinc-950 rounded-lg flex items-center justify-center font-mono-tech text-base font-bold">
          K
        </div>
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-950">Activate KOVA Workstation</h2>
          <p className="text-xs text-zinc-500 mt-1.5">
            Enter your hardware-bound license key to unlock local execution.
          </p>
        </div>

        <div className="text-left space-y-2">
          <label className="font-mono-tech text-[10px] uppercase tracking-wider text-zinc-500">
            License Key
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
            <input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="KOVA1.<payload>.<signature>"
              className="w-full rounded-lg border border-zinc-200 bg-[#FAFAFB] pl-9 pr-3 py-2 font-mono-tech text-xs text-zinc-950 focus:outline-none focus:border-zinc-950"
            />
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-zinc-100 border border-zinc-200 px-3 py-1 font-mono-tech text-[11px] text-zinc-600">
          <Cpu className="w-3.5 h-3.5 text-zinc-500" />
          <span>{hardwareId || "HW-LOCAL-01"}</span>
          <span className="text-zinc-300">·</span>
          <span className="text-emerald-700 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> 1 of 2 seats
          </span>
        </div>

        <button
          disabled={busy || !token.trim()}
          onClick={handleActivate}
          className="shadcn-btn-primary w-full py-2.5 text-xs disabled:opacity-40"
        >
          {busy ? "Verifying Ed25519 Signature..." : "Activate Workstation"}
        </button>

        <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px] text-zinc-500">
          <span>One-time workstation license</span>
          <button onClick={onSkipDev} className="underline hover:text-zinc-950">
            Preview Workspace
          </button>
        </div>
      </div>
    </div>
  );
}
