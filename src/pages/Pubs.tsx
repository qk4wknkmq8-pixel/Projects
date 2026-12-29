import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, List, LocateFixed, Map as MapIcon, Plus, Search, Star } from "lucide-react";
import clsx from "clsx";
import { usePubs } from "@/lib/hooks";
import { useAuth } from "@/lib/auth";
import { COUNTRY_FLAGS, distanceKm } from "@/lib/format";
import { PubMap } from "@/components/PubMap";
import { Empty, Spinner } from "@/components/ui";

const PAGE = 60;
type Status = "all" | "visited" | "unvisited" | "wishlist";

export default function Pubs() {
  const { user } = useAuth();
  const pubs = usePubs();
  const [params, setParams] = useSearchParams();
  const [shown, setShown] = useState(PAGE);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const q = params.get("q") ?? "";
  const country = params.get("country") ?? "";
  const region = params.get("region") ?? "";
  const status = (params.get("status") as Status) ?? "all";
  const view = params.get("view") === "map" ? "map" : "list";

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    setParams(next, { replace: true });
    setShown(PAGE);
  };

  const all = pubs.data ?? [];
  const countries = useMemo(() => [...new Set(all.map((p) => p.country))].sort(), [all]);
  const regions = useMemo(
    () => [...new Set(all.filter((p) => !country || p.country === country).map((p) => p.region).filter(Boolean))].sort(),
    [all, country],
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = all.filter((p) =>
      (!needle || `${p.name} ${p.locality} ${p.street} ${p.postcode} ${p.region}`.toLowerCase().includes(needle)) &&
      (!country || p.country === country) &&
      (!region || p.region === region) &&
      (status === "all" || (status === "visited" ? p.visits > 0 : status === "unvisited" ? p.visits === 0 : p.wishlisted)));
    if (here) list = list.map((p) => ({ ...p, km: distanceKm(here, p) })).sort((a, b) => a.km - b.km);
    return list as (typeof all[number] & { km?: number })[];
  }, [all, q, country, region, status, here]);

  const locate = () => {
    if (here) return setHere(null);
    setLocating(true);
    navigator.geolocation?.getCurrentPosition(
      (pos) => { setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setLocating(false); },
      () => { setLocating(false); alert("Couldn't get your location. Check your browser's location permission."); },
      { timeout: 10000 },
    );
  };

  if (pubs.isLoading) return <Spinner label="Loading every Spoons…" />;
  const visitedCount = all.filter((p) => p.visits > 0).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">All {all.length} Wetherspoons</h1>
          <p className="text-ink/60">{user ? `You've visited ${visitedCount}. ${all.length - visitedCount} to go.` : "Log in to track which ones you've visited."}</p>
        </div>
        <div className="flex gap-2">
          {user && <Link to="/pubs/new" className="btn-outline"><Plus className="h-4 w-4" /> Missing pub?</Link>}
          <div className="flex rounded-xl border border-ink/15 bg-white p-1">
            {(["list", "map"] as const).map((v) => (
              <button key={v} onClick={() => update({ view: v === "list" ? "" : v })}
                className={clsx("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium capitalize", view === v ? "bg-carpet text-white" : "text-ink/70")}>
                {v === "list" ? <List className="h-4 w-4" /> : <MapIcon className="h-4 w-4" />} {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card grid gap-3 p-4 md:grid-cols-[1fr_auto_auto_auto_auto]">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <input className="input pl-9" placeholder="Search name, town, postcode…" value={q} onChange={(e) => update({ q: e.target.value })} />
        </label>
        <select className="input md:w-44" value={country} onChange={(e) => update({ country: e.target.value, region: "" })} aria-label="Country">
          <option value="">All countries</option>
          {countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input md:w-44" value={region} onChange={(e) => update({ region: e.target.value })} aria-label="County / region">
          <option value="">All counties</option>
          {regions.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        {user && (
          <select className="input md:w-36" value={status} onChange={(e) => update({ status: e.target.value === "all" ? "" : e.target.value })} aria-label="Status">
            <option value="all">All pubs</option>
            <option value="visited">Visited</option>
            <option value="unvisited">Not visited</option>
            <option value="wishlist">Wishlist</option>
          </select>
        )}
        <button className={clsx("btn-outline", here && "border-carpet text-carpet")} onClick={locate} disabled={locating}>
          <LocateFixed className="h-4 w-4" /> {locating ? "Locating…" : here ? "Nearest ✓" : "Near me"}
        </button>
      </div>

      <p className="text-sm text-ink/60">{filtered.length} pub{filtered.length === 1 ? "" : "s"}{here ? " · sorted by distance" : ""}</p>

      {filtered.length === 0 ? (
        <Empty icon={<Search className="h-8 w-8" />} title="No pubs match">Try a different search or clear some filters.</Empty>
      ) : view === "map" ? (
        <div className="card overflow-hidden p-2">
          <PubMap pubs={filtered} height="70vh" focus={here ? [here.lat, here.lng] : null} />
          <div className="flex flex-wrap gap-4 px-3 py-2 text-xs text-ink/60">
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-pint-green" />Visited</span>
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-amber-beer" />Wishlist</span>
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-carpet" />Not visited</span>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, shown).map((p) => (
              <Link key={p.slug} to={`/pubs/${p.slug}`}
                className={clsx("card group flex gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lg", p.visits > 0 && "ring-2 ring-pint-green/40")}>
                <div className={clsx("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg",
                  p.visits > 0 ? "bg-pint-green text-white" : "bg-amber-foam")}>
                  {p.visits > 0 ? <CheckCircle2 className="h-5 w-5" /> : COUNTRY_FLAGS[p.country] ?? "🍺"}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate font-sans font-semibold group-hover:text-carpet">{p.name}</h3>
                    {p.wishlisted && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-beer text-amber-beer" />}
                  </div>
                  <p className="truncate text-sm text-ink/60">{p.locality}{p.region && p.region !== p.locality ? `, ${p.region}` : ""}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
                    {p.visits > 0 && <span className="chip bg-pint-green/10 text-pint-green">Visited {p.visits}×</span>}
                    {p.tags.includes("airport") && <span className="chip bg-sky-100 text-sky-700">✈ Airport</span>}
                    {p.community && <span className="chip bg-ink/5 text-ink/60">Community added</span>}
                    {p.km != null && <span className="chip bg-ink/5 text-ink/60">{p.km < 1 ? `${Math.round(p.km * 1000)} m` : `${p.km.toFixed(1)} km`}</span>}
                  </div>
                </div>
              </Link>
            ))}
          </div>
          {shown < filtered.length && (
            <div className="text-center">
              <button className="btn-outline" onClick={() => setShown(shown + PAGE)}>Show more ({filtered.length - shown} left)</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
