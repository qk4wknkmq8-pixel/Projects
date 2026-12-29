import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { api } from "@/lib/api";
import { Empty, ProgressBar, Spinner } from "@/components/ui";
import { Users } from "lucide-react";

interface Leader {
  position: number; username: string; displayName: string; homeTown: string | null;
  pubs: number; visits: number; pints: number; rank: string; isMe: boolean;
}

export default function Leaderboard() {
  const q = useQuery({ queryKey: ["leaderboard"], queryFn: () => api<{ totalPubs: number; leaders: Leader[] }>("/api/leaderboard") });
  if (q.isLoading || !q.data) return <Spinner />;
  const { leaders, totalPubs } = q.data;
  const medal = ["🥇", "🥈", "🥉"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Leaderboard</h1>
        <p className="text-ink/60">Ranked by different Wetherspoons visited, then pints.</p>
      </div>
      {leaders.length === 0 ? (
        <Empty icon={<Users className="h-8 w-8" />} title="Nobody's on the board yet">Be the first!</Empty>
      ) : (
        <div className="card divide-y divide-ink/5 overflow-hidden">
          {leaders.map((l) => (
            <Link key={l.username} to={`/u/${l.username}`}
              className={clsx("flex items-center gap-4 px-4 py-3 transition hover:bg-cream", l.isMe && "bg-amber-foam/70")}>
              <div className="w-8 text-center text-lg font-bold text-ink/50">{medal[l.position - 1] ?? l.position}</div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-carpet font-bold text-white">
                {l.displayName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{l.displayName} {l.isMe && <span className="text-xs text-carpet">(you)</span>}</div>
                <div className="truncate text-xs text-ink/50">@{l.username} · {l.rank}{l.homeTown ? ` · ${l.homeTown}` : ""}</div>
                <ProgressBar value={l.pubs} max={totalPubs} className="mt-1.5 h-1.5 max-w-xs" color="bg-amber-beer" />
              </div>
              <div className="text-right">
                <div className="text-xl font-bold tabular-nums">{l.pubs}</div>
                <div className="text-xs text-ink/50">pubs · {l.pints} pints</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
