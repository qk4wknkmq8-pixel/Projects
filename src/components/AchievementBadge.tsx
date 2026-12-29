import clsx from "clsx";
import { Lock } from "lucide-react";
import { Icon } from "./Icon";
import { ProgressBar } from "./ui";
import { formatDate } from "@/lib/format";
import type { Achievement } from "@/lib/types";

const TIER_STYLES = {
  bronze: "from-[#c98a5a] to-[#8a5530]",
  silver: "from-[#cfd4de] to-[#8b93a6]",
  gold: "from-[#f5cf62] to-[#c98f16]",
  legendary: "from-[#a8385c] via-[#e8a33d] to-[#5a1530]",
};

export function AchievementBadge({ a, compact = false }: { a: Achievement; compact?: boolean }) {
  return (
    <div className={clsx("card flex gap-3 p-4 transition", !a.unlocked && "opacity-80", compact && "p-3")}>
      <div className={clsx("relative flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-inner",
        compact ? "h-11 w-11" : "h-14 w-14", a.unlocked ? TIER_STYLES[a.tier] : "from-ink/20 to-ink/30 grayscale")}>
        <Icon name={a.icon} className={compact ? "h-5 w-5" : "h-6 w-6"} />
        {!a.unlocked && <Lock className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-white p-1 text-ink/60 shadow" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h4 className="truncate font-semibold">{a.name}</h4>
          <span className={clsx("chip shrink-0 capitalize", a.unlocked ? "bg-amber-foam text-carpet" : "bg-ink/5 text-ink/50")}>{a.tier}</span>
        </div>
        <p className="text-sm text-ink/60">{a.description}</p>
        {a.unlocked ? (
          <p className="mt-1 text-xs font-medium text-pint-green">✓ Unlocked{a.unlockedAt ? ` ${formatDate(a.unlockedAt)}` : ""}</p>
        ) : !compact && (
          <div className="mt-2 flex items-center gap-2">
            <ProgressBar value={a.progress} max={a.target} color="bg-amber-beer" />
            <span className="shrink-0 text-xs tabular-nums text-ink/50">{a.progress}/{a.target}</span>
          </div>
        )}
      </div>
    </div>
  );
}
