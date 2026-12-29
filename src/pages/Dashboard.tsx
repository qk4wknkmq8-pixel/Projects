import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Beer, Camera, Dices, MapPin, PoundSterling, Receipt, Trophy } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePubs } from "@/lib/hooks";
import { COUNTRY_FLAGS, distanceKm, formatDate, pct } from "@/lib/format";
import type { Achievement, Pub, Rank } from "@/lib/types";
import { AchievementBadge } from "@/components/AchievementBadge";
import { PubMap } from "@/components/PubMap";
import { Empty, ProgressBar, ProgressRing, Spinner, StatCard, Stars } from "@/components/ui";

interface Stats {
  summary: {
    pubsVisited: number; totalPubs: number; visits: number; pints: number; drinks: number; photos: number;
    achievementsUnlocked: number; achievementsTotal: number; rank: Rank; spentPence: number; firstVisit: string | null; lastPub: string | null;
  };
  countries: { country: string; total: number; visited: number }[];
  regions: { region: string; country: string; total: number; visited: number }[];
  monthly: { month: string; visits: number; pints: number }[];
  topDrinks: { name: string; category: string; quantity: number }[];
  topPubs: { slug: string; name: string; locality: string; visits: number }[];
  recentUnlocks: Achievement[];
}

interface RecentVisit {
  id: number; visitedAt: string; rating: number | null; pints: number; drinkNames: string | null; photo: string | null;
  pub: { slug: string; name: string; locality: string };
}

function Roulette({ pubs }: { pubs: Pub[] }) {
  const [pick, setPick] = useState<(Pub & { km?: number }) | null>(null);
  const [status, setStatus] = useState("");
  const unvisited = useMemo(() => pubs.filter((p) => !p.visits), [pubs]);

  const spin = () => {
    if (!unvisited.length) return setStatus("You've done them all. Legend.");
    setStatus("Finding your location…");
    const random = () => {
      setPick(unvisited[Math.floor(Math.random() * unvisited.length)]);
      setStatus("");
    };
    if (!navigator.geolocation) return random();
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const near = unvisited.map((p) => ({ ...p, km: distanceKm(here, p) })).sort((a, b) => a.km - b.km).slice(0, 8);
        setPick(near[Math.floor(Math.random() * near.length)]);
        setStatus("");
      },
      random,
      { timeout: 8000 },
    );
  };

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Spoons roulette</h3>
          <p className="text-sm text-ink/60">Can't decide? We'll pick an unvisited Spoons near you.</p>
        </div>
        <button className="btn-amber shrink-0" onClick={spin}><Dices className="h-4 w-4" /> Spin</button>
      </div>
      {status && <p className="mt-3 text-sm text-ink/60">{status}</p>}
      {pick && (
        <Link to={`/pubs/${pick.slug}`} className="mt-4 block rounded-xl bg-amber-foam p-4 transition hover:brightness-95">
          <div className="font-display text-xl font-bold text-carpet">{pick.name}</div>
          <div className="text-sm text-ink/70">{pick.locality}{pick.km != null && ` · ${pick.km < 1 ? "<1" : Math.round(pick.km)} km away`}</div>
        </Link>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const stats = useQuery({ queryKey: ["stats"], queryFn: () => api<Stats>("/api/stats") });
  const recent = useQuery({ queryKey: ["visits", 6], queryFn: () => api<{ visits: RecentVisit[] }>("/api/visits?limit=6") });
  const pubs = usePubs();
  const visitedPubs = useMemo(() => (pubs.data ?? []).filter((p) => p.visits > 0), [pubs.data]);

  if (stats.isLoading || !stats.data) return <Spinner />;
  const { summary: s, countries, regions, monthly, topDrinks, topPubs, recentUnlocks } = stats.data;

  return (
    <div className="space-y-6">
      <section className="carpet-bg -mx-4 overflow-hidden px-6 py-8 text-white sm:mx-0 sm:rounded-3xl md:px-10">
        <div className="flex flex-col items-center gap-8 md:flex-row">
          <ProgressRing value={s.pubsVisited} max={s.totalPubs} size={176}>
            <span className="text-4xl font-extrabold">{s.pubsVisited}</span>
            <span className="text-xs text-white/70">of {s.totalPubs} pubs</span>
            <span className="text-xs font-semibold text-amber-beer">{pct(s.pubsVisited, s.totalPubs)}%</span>
          </ProgressRing>
          <div className="flex-1 text-center md:text-left">
            <p className="text-white/70">Cheers, {user?.displayName}</p>
            <h1 className="text-3xl font-extrabold md:text-4xl">{s.rank.title}</h1>
            {s.rank.next && (
              <div className="mt-3 max-w-md">
                <ProgressBar value={s.pubsVisited} max={s.rank.next.at} color="bg-amber-beer" className="bg-white/20" />
                <p className="mt-1.5 text-sm text-white/70">{s.rank.next.at - s.pubsVisited} more pubs to become <b className="text-white">{s.rank.next.title}</b></p>
              </div>
            )}
            <div className="mt-5 flex flex-wrap justify-center gap-3 md:justify-start">
              <Link to="/check-in" className="btn-amber"><Beer className="h-4 w-4" /> Check in</Link>
              <Link to="/pubs?status=unvisited" className="btn text-white ring-1 ring-white/40 hover:bg-white/10"><MapPin className="h-4 w-4" /> Find a new pub</Link>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Check-ins" value={s.visits} icon={<Receipt className="h-5 w-5" />} hint={s.firstVisit ? `Since ${formatDate(s.firstVisit)}` : undefined} />
        <StatCard label="Pints logged" value={s.pints} icon={<Beer className="h-5 w-5" />} hint={`${s.drinks} drinks in total`} />
        <StatCard label="Achievements" value={`${s.achievementsUnlocked}/${s.achievementsTotal}`} icon={<Trophy className="h-5 w-5" />} />
        <StatCard label={s.spentPence ? "Spent (logged)" : "Photos"} value={s.spentPence ? `£${(s.spentPence / 100).toFixed(2)}` : s.photos}
          icon={s.spentPence ? <PoundSterling className="h-5 w-5" /> : <Camera className="h-5 w-5" />} hint={s.spentPence ? `${s.photos} photos` : undefined} />
      </div>

      {s.visits === 0 ? (
        <Empty icon={<Beer className="h-8 w-8" />} title="Your passport is empty">
          Head to your nearest Wetherspoon, grab a pint and <Link to="/check-in" className="font-semibold text-carpet">check in</Link> to earn your first stamp.
        </Empty>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <div className="card overflow-hidden p-2">
              <PubMap pubs={visitedPubs} height={340} />
            </div>

            <div className="card p-5">
              <h3 className="text-lg font-semibold">Pints & visits by month</h3>
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthly} margin={{ left: -20, right: 8 }}>
                    <CartesianGrid vertical={false} stroke="#1b1f3b14" />
                    <XAxis dataKey="month" tickFormatter={(m: string) => new Date(`${m}-01`).toLocaleDateString("en-GB", { month: "short" })} tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                    <Tooltip cursor={{ fill: "#e8a33d22" }} contentStyle={{ borderRadius: 12, border: "none", boxShadow: "0 4px 16px #0002" }} />
                    <Bar dataKey="pints" name="Pints" fill="#e8a33d" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="visits" name="Check-ins" fill="#7a1f3d" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Recent check-ins</h3>
                <Link to="/gallery" className="text-sm font-semibold text-carpet">Gallery →</Link>
              </div>
              <ul className="mt-3 divide-y divide-ink/5">
                {recent.data?.visits.map((v) => (
                  <li key={v.id}>
                    <Link to={`/pubs/${v.pub.slug}`} className="flex items-center gap-3 py-3 hover:bg-cream/60">
                      {v.photo ? <img src={v.photo} alt="" className="h-12 w-12 rounded-lg object-cover" />
                        : <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-amber-foam text-xl">🍺</div>}
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{v.pub.name}</div>
                        <div className="truncate text-sm text-ink/60">{v.pub.locality} · {formatDate(v.visitedAt)}{v.drinkNames ? ` · ${v.drinkNames}` : ""}</div>
                      </div>
                      {v.rating && <Stars value={v.rating} size={14} />}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="min-w-0 space-y-6">
            <Roulette pubs={pubs.data ?? []} />

            <div className="card p-5">
              <h3 className="text-lg font-semibold">Countries</h3>
              <div className="mt-4 space-y-3">
                {countries.map((c) => (
                  <div key={c.country}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{COUNTRY_FLAGS[c.country] ?? "🏳️"} {c.country}</span>
                      <span className="tabular-nums text-ink/60">{c.visited}/{c.total}</span>
                    </div>
                    <ProgressBar value={c.visited} max={c.total} color={c.visited === c.total ? "bg-pint-green" : "bg-carpet"} />
                  </div>
                ))}
              </div>
            </div>

            {regions.length > 0 && (
              <div className="card p-5">
                <h3 className="text-lg font-semibold">Best counties</h3>
                <div className="mt-4 space-y-3">
                  {regions.slice(0, 6).map((r) => (
                    <div key={r.region}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="truncate">{r.region}</span>
                        <span className="tabular-nums text-ink/60">{r.visited}/{r.total}</span>
                      </div>
                      <ProgressBar value={r.visited} max={r.total} color={r.visited === r.total ? "bg-pint-green" : "bg-amber-beer"} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {topDrinks.length > 0 && (
              <div className="card p-5">
                <h3 className="text-lg font-semibold">Top drinks</h3>
                <ol className="mt-3 space-y-2">
                  {topDrinks.slice(0, 5).map((d, i) => (
                    <li key={d.name} className="flex items-center gap-3 text-sm">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-foam text-xs font-bold text-carpet">{i + 1}</span>
                      <span className="flex-1 truncate">{d.name}</span>
                      <span className="tabular-nums text-ink/60">×{d.quantity}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {topPubs.length > 0 && (
              <div className="card p-5">
                <h3 className="text-lg font-semibold">Your locals</h3>
                <ol className="mt-3 space-y-2">
                  {topPubs.map((p) => (
                    <li key={p.slug}>
                      <Link to={`/pubs/${p.slug}`} className="flex items-center justify-between gap-2 text-sm hover:text-carpet">
                        <span className="truncate">{p.name} <span className="text-ink/50">· {p.locality}</span></span>
                        <span className="shrink-0 tabular-nums text-ink/60">{p.visits}×</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {recentUnlocks.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Latest badges</h3>
                  <Link to="/achievements" className="text-sm font-semibold text-carpet">All →</Link>
                </div>
                {recentUnlocks.map((a) => <AchievementBadge key={a.id} a={a} compact />)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
