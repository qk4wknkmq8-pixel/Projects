import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { UserX } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate, pct } from "@/lib/format";
import type { Achievement, Rank } from "@/lib/types";
import { AchievementBadge } from "@/components/AchievementBadge";
import { PubMap, type MapPub } from "@/components/PubMap";
import { Empty, ProgressRing, Spinner } from "@/components/ui";

interface ProfileData {
  user: { username: string; displayName: string; homeTown: string | null; joined: string };
  summary: { pubsVisited: number; totalPubs: number; visits: number; pints: number; rank: Rank; achievementsUnlocked: number; achievementsTotal: number };
  achievements: Achievement[];
  pubs: MapPub[];
}

export default function Profile() {
  const { username } = useParams();
  const q = useQuery({ queryKey: ["profile", username], queryFn: () => api<ProfileData>(`/api/users/${username}`) });
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <Empty icon={<UserX className="h-8 w-8" />} title="No drinker by that name" />;
  const { user, summary: s, achievements, pubs } = q.data;

  return (
    <div className="space-y-6">
      <section className="carpet-bg -mx-4 flex flex-col items-center gap-6 px-6 py-8 text-white sm:mx-0 sm:rounded-3xl md:flex-row md:px-10">
        <ProgressRing value={s.pubsVisited} max={s.totalPubs} size={140}>
          <span className="text-3xl font-extrabold">{s.pubsVisited}</span>
          <span className="text-xs text-white/70">{pct(s.pubsVisited, s.totalPubs)}% done</span>
        </ProgressRing>
        <div className="text-center md:text-left">
          <h1 className="text-4xl font-extrabold">{user.displayName}</h1>
          <p className="text-white/70">@{user.username}{user.homeTown ? ` · ${user.homeTown}` : ""} · joined {formatDate(user.joined)}</p>
          <p className="mt-2 text-xl font-semibold text-amber-beer">{s.rank.title}</p>
          <p className="text-sm text-white/70">{s.visits} check-ins · {s.pints} pints · {s.achievementsUnlocked}/{s.achievementsTotal} badges</p>
        </div>
      </section>

      {pubs.length > 0 && (
        <div className="card overflow-hidden p-2"><PubMap pubs={pubs.map((p) => ({ ...p, visits: 1 }))} height={360} /></div>
      )}

      <div>
        <h2 className="mb-3 text-xl font-semibold">Badges</h2>
        {achievements.length === 0 ? <p className="text-ink/60">No badges yet.</p> : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {achievements.map((a) => <AchievementBadge key={a.id} a={a} compact />)}
          </div>
        )}
      </div>
    </div>
  );
}
