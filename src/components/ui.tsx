import clsx from "clsx";
import type { ReactNode } from "react";

export function ProgressBar({ value, max, className, color = "bg-carpet" }: { value: number; max: number; className?: string; color?: string }) {
  const p = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={clsx("h-2 w-full overflow-hidden rounded-full bg-ink/10", className)}>
      <div className={clsx("h-full rounded-full transition-all duration-700", color)} style={{ width: `${p}%` }} />
    </div>
  );
}

export function ProgressRing({ value, max, size = 160, children }: { value: number; max: number; size?: number; children?: ReactNode }) {
  const stroke = size / 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = max ? Math.min(1, value / max) : 0;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e8a33d" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - p)} style={{ transition: "stroke-dashoffset 1s ease" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function StatCard({ label, value, icon, hint }: { label: string; value: ReactNode; icon: ReactNode; hint?: ReactNode }) {
  return (
    <div className="card flex items-start gap-3 p-4">
      <div className="rounded-xl bg-amber-foam p-2.5 text-carpet">{icon}</div>
      <div className="min-w-0">
        <div className="text-2xl font-bold leading-tight">{value}</div>
        <div className="text-sm text-ink/60">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-ink/45">{hint}</div>}
      </div>
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="rounded-full bg-amber-foam p-4 text-carpet">{icon}</div>
      <h3 className="text-xl font-semibold">{title}</h3>
      <div className="max-w-md text-sm text-ink/60">{children}</div>
    </div>
  );
}

export function Spinner({ label = "Pulling a pint…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-ink/50">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-beer border-t-transparent" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function Stars({ value, onChange, size = 20 }: { value: number | null; onChange?: (v: number | null) => void; size?: number }) {
  return (
    <div className="flex items-center gap-0.5" role={onChange ? "radiogroup" : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange?.(value === n ? null : n)}
          className={clsx("leading-none transition", onChange && "hover:scale-110", (value ?? 0) >= n ? "text-amber-beer" : "text-ink/20")}
          style={{ fontSize: size }}>
          ★
        </button>
      ))}
    </div>
  );
}
