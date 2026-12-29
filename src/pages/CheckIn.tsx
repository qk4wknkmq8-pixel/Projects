import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, LocateFixed, Minus, Plus, Search, X } from "lucide-react";
import clsx from "clsx";
import { api } from "@/lib/api";
import { usePubs } from "@/lib/hooks";
import { compressImage } from "@/lib/image";
import { DRINK_CATEGORIES, DRINK_SIZES, POPULAR_DRINKS, distanceKm, nowLocalInput } from "@/lib/format";
import type { Achievement, Drink, Pub } from "@/lib/types";
import { AchievementBadge } from "@/components/AchievementBadge";
import { Spinner, Stars } from "@/components/ui";

type DraftDrink = Drink & { key: number; price: string };
let nextKey = 1;
const newDrink = (name = "", category = "lager"): DraftDrink => ({ key: nextKey++, name, category, size: "pint", quantity: 1, price: "" });

function PubPicker({ pubs, value, onChange }: { pubs: Pub[]; value: Pub | null; onChange: (p: Pub | null) => void }) {
  const [q, setQ] = useState("");
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = pubs.map((p) => ({ ...p, km: here ? distanceKm(here, p) : undefined }));
    if (needle) list = list.filter((p) => `${p.name} ${p.locality} ${p.postcode} ${p.region}`.toLowerCase().includes(needle));
    if (here) list.sort((a, b) => a.km! - b.km!);
    return needle || here ? list.slice(0, 8) : [];
  }, [pubs, q, here]);

  const locate = () => {
    setLocating(true);
    navigator.geolocation?.getCurrentPosition(
      (pos) => { setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setLocating(false); },
      () => { setLocating(false); alert("Couldn't get your location."); },
      { timeout: 10000, enableHighAccuracy: true },
    );
  };

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-xl border-2 border-carpet bg-carpet/5 p-4">
        <div className="min-w-0 flex-1">
          <div className="font-display text-xl font-bold text-carpet">{value.name}</div>
          <div className="text-sm text-ink/60">{value.locality}{value.visits > 0 ? ` · visited ${value.visits}× before` : " · first visit! 🎉"}</div>
        </div>
        <button type="button" className="btn-ghost" onClick={() => onChange(null)}>Change</button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
          <input className="input pl-9" placeholder="Search for the pub, town or postcode…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        </label>
        <button type="button" className="btn-outline" onClick={locate} disabled={locating}>
          <LocateFixed className="h-4 w-4" /> <span className="hidden sm:inline">{locating ? "Locating…" : "Nearest"}</span>
        </button>
      </div>
      {results.length > 0 && (
        <ul className="divide-y divide-ink/5 overflow-hidden rounded-xl border border-ink/10 bg-white">
          {results.map((p) => (
            <li key={p.slug}>
              <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-cream" onClick={() => onChange(p)}>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{p.name}</div>
                  <div className="truncate text-sm text-ink/60">{p.street}, {p.locality}</div>
                </div>
                {p.km != null && <span className="text-xs text-ink/50">{p.km < 1 ? `${Math.round(p.km * 1000)} m` : `${p.km.toFixed(1)} km`}</span>}
                {p.visits > 0 && <span className="chip bg-pint-green/10 text-pint-green">✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function CheckIn() {
  const pubs = usePubs();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [pub, setPub] = useState<Pub | null>(null);
  const [visitedAt, setVisitedAt] = useState(nowLocalInput());
  const [drinks, setDrinks] = useState<DraftDrink[]>([newDrink()]);
  const [rating, setRating] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [unlocked, setUnlocked] = useState<Achievement[] | null>(null);

  useEffect(() => {
    const slug = params.get("pub");
    if (slug && pubs.data && !pub) setPub(pubs.data.find((p) => p.slug === slug) ?? null);
  }, [params, pubs.data, pub]);

  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const setDrink = (key: number, patch: Partial<DraftDrink>) => setDrinks((ds) => ds.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  const addPhotos = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files).slice(0, 6 - photos.length).map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPhotos([...photos, ...next]);
    if (fileRef.current) fileRef.current.value = "";
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pub) return setError("Pick which Spoons you're in first.");
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("pubId", String(pub.id));
      fd.append("visitedAt", visitedAt);
      if (rating) fd.append("rating", String(rating));
      fd.append("notes", notes);
      fd.append("drinks", JSON.stringify(drinks.filter((d) => d.name.trim()).map((d) => ({
        name: d.name, category: d.category, size: d.size, quantity: d.quantity,
        pricePence: d.price ? Math.round(parseFloat(d.price) * 100) : null,
      }))));
      for (const p of photos) fd.append("photos", await compressImage(p.file));
      const res = await api<{ newlyUnlocked: Achievement[] }>("/api/visits", { method: "POST", body: fd });
      for (const key of ["pubs", "stats", "visits", "photos", "achievements", "pub"]) qc.invalidateQueries({ queryKey: [key] });
      if (res.newlyUnlocked.length) setUnlocked(res.newlyUnlocked);
      else navigate(`/pubs/${pub.slug}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (pubs.isLoading) return <Spinner />;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold">Check in 🍺</h1>
      <p className="text-ink/60">Stamp your passport. Log your drinks, add a photo and rate the place.</p>

      <form onSubmit={submit} className="mt-6 space-y-5">
        <section className="card space-y-3 p-5">
          <h2 className="text-lg font-semibold">Where are you?</h2>
          <PubPicker pubs={pubs.data ?? []} value={pub} onChange={setPub} />
          <div>
            <label className="label" htmlFor="when">When</label>
            <input id="when" type="datetime-local" className="input" value={visitedAt} max={nowLocalInput()} required
              onChange={(e) => setVisitedAt(e.target.value)} />
          </div>
        </section>

        <section className="card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">What did you drink?</h2>
            <span className="text-sm text-ink/50">{drinks.reduce((s, d) => s + (d.size === "pint" && d.name ? d.quantity : 0), 0)} pints</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {POPULAR_DRINKS.map((p) => (
              <button key={p.name} type="button" className="chip bg-amber-foam text-ink hover:bg-amber-beer/40"
                onClick={() => {
                  const same = drinks.find((d) => d.name.trim().toLowerCase() === p.name.toLowerCase());
                  if (same) return setDrink(same.key, { quantity: Math.min(50, same.quantity + 1) });
                  const blank = drinks.find((d) => !d.name.trim());
                  if (blank) setDrink(blank.key, { name: p.name, category: p.category, size: p.category === "coffee" || p.category === "soft" ? "glass" : "pint" });
                  else setDrinks([...drinks, { ...newDrink(p.name, p.category), size: p.category === "coffee" || p.category === "soft" ? "glass" : "pint" }]);
                }}>
                + {p.name}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {drinks.map((d) => (
              <div key={d.key} className="rounded-xl border border-ink/10 p-3">
                <div className="flex gap-2">
                  <input className="input flex-1" placeholder="Drink name (e.g. Carling)" value={d.name} maxLength={80}
                    onChange={(e) => setDrink(d.key, { name: e.target.value })} />
                  <button type="button" className="btn-ghost px-2 text-ink/40" aria-label="Remove drink"
                    onClick={() => setDrinks(drinks.length > 1 ? drinks.filter((x) => x.key !== d.key) : [newDrink()])}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <select className="input" value={d.category} onChange={(e) => setDrink(d.key, { category: e.target.value })} aria-label="Type">
                    {DRINK_CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <select className="input" value={d.size} onChange={(e) => setDrink(d.key, { size: e.target.value })} aria-label="Size">
                    {DRINK_SIZES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <div className="flex items-center justify-between rounded-xl border border-ink/15 bg-white px-1">
                    <button type="button" className="p-2" aria-label="Fewer" onClick={() => setDrink(d.key, { quantity: Math.max(1, d.quantity - 1) })}><Minus className="h-4 w-4" /></button>
                    <span className="font-semibold tabular-nums">{d.quantity}</span>
                    <button type="button" className="p-2" aria-label="More" onClick={() => setDrink(d.key, { quantity: Math.min(50, d.quantity + 1) })}><Plus className="h-4 w-4" /></button>
                  </div>
                  <label className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink/40">£</span>
                    <input className="input pl-7" inputMode="decimal" placeholder="Price each" value={d.price}
                      onChange={(e) => setDrink(d.key, { price: e.target.value.replace(/[^\d.]/g, "") })} />
                  </label>
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="btn-outline w-full" onClick={() => setDrinks([...drinks, newDrink()])}><Plus className="h-4 w-4" /> Add another drink</button>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-semibold">Photos</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((p, i) => (
              <div key={p.url} className="relative aspect-square overflow-hidden rounded-xl">
                <img src={p.url} alt="" className="h-full w-full object-cover" />
                <button type="button" className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white" aria-label="Remove photo"
                  onClick={() => { URL.revokeObjectURL(p.url); setPhotos(photos.filter((_, j) => j !== i)); }}><X className="h-3.5 w-3.5" /></button>
              </div>
            ))}
            {photos.length < 6 && (
              <button type="button" onClick={() => fileRef.current?.click()}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ink/20 text-sm text-ink/50 hover:border-carpet hover:text-carpet">
                <Camera className="h-6 w-6" /> Add photo
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
          <p className="text-xs text-ink/50">Up to 6 photos. On your phone this opens the camera or your gallery.</p>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-semibold">How was it?</h2>
          <Stars value={rating} onChange={setRating} size={32} />
          <textarea className="input min-h-24" placeholder="Notes: sticky tables? great beer garden? the curry club was elite?" maxLength={2000}
            value={notes} onChange={(e) => setNotes(e.target.value)} />
        </section>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className={clsx("btn-primary w-full py-3.5 text-base")} disabled={busy || !pub}>
          {busy ? "Stamping your passport…" : "Check in"}
        </button>
      </form>

      {unlocked && pub && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-ink/70 p-4">
          <div className="card w-full max-w-md overflow-hidden">
            <div className="carpet-bg px-6 py-8 text-center text-white">
              <div className="text-6xl">🏆</div>
              <h2 className="mt-2 text-3xl font-extrabold">Achievement{unlocked.length > 1 ? "s" : ""} unlocked!</h2>
            </div>
            <div className="max-h-[50vh] space-y-3 overflow-y-auto p-5">
              {unlocked.map((a) => <AchievementBadge key={a.id} a={a} compact />)}
            </div>
            <div className="grid grid-cols-2 gap-2 p-5 pt-0">
              <Link to="/achievements" className="btn-outline">All badges</Link>
              <Link to={`/pubs/${pub.slug}`} className="btn-primary">Cheers!</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
