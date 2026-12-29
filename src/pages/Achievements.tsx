import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { api } from "@/lib/api";
import type { Achievement, Rank } from "@/lib/types";
import { AchievementBadge } from "@/components/AchievementBadge";
import { ProgressBar, Spinner } from "@/components/ui";

const CATEGORIES = ["All", "Pubs", "Explorer", "Pints", "Sessions", "Collector"];

export default function Achievements() {
  const q = useQuery({ queryKey: ["achievements"], queryFn: () => api<{ achievements: Achievement[]; rank: Rank; pubsVisited: number }>("/api/achievements") });
  const [cat, setCat] = useState("All");
  const [hideLocked, setHideLocked] = useState(false);

  const list = useMemo(() => (q.data?.achievements ?? [])
    .filter((a) => (cat === "All" || a.category === cat) && (!hideLocked || a.unlocked))
    .sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.progress / b.target - a.progress / a.target), [q.data, cat, hideLocked]);

  if (q.isLoading || !q.data) return <Spinner />;
  const unlocked = q.data.achievements.filter((a) => a.unlocked).length;
  const total = q.data.achievements.length;

  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-4 p-6 md:flex-row md:items-center">
        <div className="text-5xl">🏆</div>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">Achievements</h1>
          <p className="text-ink/60">{unlocked} of {total} unlocked · Rank: <b className="text-carpet">{q.data.rank.title}</b></p>
          <ProgressBar value={unlocked} max={total} className="mt-3 max-w-md" color="bg-amber-beer" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => setCat(c)}
            className={clsx("rounded-full px-4 py-1.5 text-sm font-medium transition", cat === c ? "bg-carpet text-white" : "bg-white text-ink/70 shadow-card hover:bg-cream-deep")}>
            {c}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-ink/70">
          <input type="checkbox" checked={hideLocked} onChange={(e) => setHideLocked(e.target.checked)} className="accent-carpet" /> Unlocked only
        </label>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((a) => <AchievementBadge key={a.id} a={a} />)}
      </div>
    </div>
  );
}
