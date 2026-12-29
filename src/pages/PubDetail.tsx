import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Beer, Camera, ExternalLink, MapPin, Navigation, Phone, Star, Trash2, Users } from "lucide-react";
import clsx from "clsx";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { compressImage } from "@/lib/image";
import { COUNTRY_FLAGS, DRINK_SIZES, formatDate } from "@/lib/format";
import type { Photo, Pub, Visit } from "@/lib/types";
import { PubMap } from "@/components/PubMap";
import { Lightbox } from "@/components/Lightbox";
import { Empty, Spinner, Stars } from "@/components/ui";

interface Detail {
  pub: Pub;
  community: { visitors: number; checkins: number; avgRating: number | null; ratings: number };
  visits: Visit[];
  photos: Photo[];
}

const sizeLabel = (s: string) => DRINK_SIZES.find(([k]) => k === s)?.[1] ?? s;

export default function PubDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["pub", slug], queryFn: () => api<Detail>(`/api/pubs/${slug}`) });
  const [lightbox, setLightbox] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["pub", slug] });
    qc.invalidateQueries({ queryKey: ["pubs"] });
    qc.invalidateQueries({ queryKey: ["stats"] });
    qc.invalidateQueries({ queryKey: ["photos"] });
  };

  const wish = useMutation({
    mutationFn: (on: boolean) => api(`/api/pubs/${q.data!.pub.id}/wishlist`, { method: on ? "PUT" : "DELETE" }),
    onSuccess: refresh,
  });
  const delVisit = useMutation({ mutationFn: (id: number) => api(`/api/visits/${id}`, { method: "DELETE" }), onSuccess: refresh });
  const delPhoto = useMutation({
    mutationFn: (id: number) => api(`/api/photos/${id}`, { method: "DELETE" }),
    onSuccess: () => { setLightbox(null); refresh(); },
  });

  const uploadPhotos = async (files: FileList | null) => {
    if (!files?.length || !q.data) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("pubId", String(q.data.pub.id));
      for (const f of Array.from(files).slice(0, 6)) fd.append("photos", await compressImage(f));
      await api("/api/photos", { method: "POST", body: fd });
      refresh();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <Empty icon={<MapPin className="h-8 w-8" />} title="Pub not found">We couldn't find that one. <Link className="text-carpet" to="/pubs">Back to all pubs</Link></Empty>;
  const { pub, community, visits, photos } = q.data;
  const visited = visits.length > 0;
  const address = [pub.street, pub.locality, pub.region !== pub.locality ? pub.region : "", pub.postcode].filter(Boolean).join(", ");
  const photosWithPub = photos.map((p) => ({ ...p, pub: { slug: pub.slug, name: pub.name, locality: pub.locality, country: pub.country } }));

  return (
    <div className="space-y-6">
      <section className="carpet-bg -mx-4 px-6 py-8 text-white sm:mx-0 sm:rounded-3xl md:px-10">
        <Link to="/pubs" className="text-sm text-white/70 hover:text-white">← All pubs</Link>
        <div className="mt-3 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex flex-wrap gap-2">
              <span className="chip bg-white/15">{COUNTRY_FLAGS[pub.country] ?? "🏳️"} {pub.country}</span>
              {pub.tags.includes("airport") && <span className="chip bg-sky-400/30">✈ Airport</span>}
              {visited && <span className="chip bg-pint-green">✓ Visited {visits.length}×</span>}
            </div>
            <h1 className="mt-3 text-4xl font-extrabold md:text-5xl">{pub.name}</h1>
            <p className="mt-2 flex items-start gap-1.5 text-white/80"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{address}</p>
          </div>
          {user ? (
            <div className="flex flex-wrap gap-2">
              <Link to={`/check-in?pub=${pub.slug}`} className="btn-amber"><Beer className="h-4 w-4" /> {visited ? "Check in again" : "Check in"}</Link>
              <button className={clsx("btn text-white ring-1 ring-white/40 hover:bg-white/10", pub.wishlisted && "bg-white/15")}
                onClick={() => wish.mutate(!pub.wishlisted)} disabled={wish.isPending}>
                <Star className={clsx("h-4 w-4", pub.wishlisted && "fill-amber-beer text-amber-beer")} /> {pub.wishlisted ? "On wishlist" : "Wishlist"}
              </button>
            </div>
          ) : (
            <Link to="/login" state={{ from: `/pubs/${pub.slug}` }} className="btn-amber">Log in to check in</Link>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {user && (
            <div className="card p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Your photos</h2>
                <button className="btn-outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  <Camera className="h-4 w-4" /> {uploading ? "Uploading…" : "Add photos"}
                </button>
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => uploadPhotos(e.target.files)} />
              </div>
              {photos.length === 0 ? (
                <p className="mt-3 text-sm text-ink/60">No photos yet. Snap the pint, the carpet or the crew.</p>
              ) : (
                <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {photosWithPub.map((p, i) => (
                    <button key={p.id} className="aspect-square overflow-hidden rounded-xl" onClick={() => setLightbox(i)}>
                      <img src={p.url} alt={p.caption ?? ""} loading="lazy" className="h-full w-full object-cover transition hover:scale-105" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {user && (
            <div className="card p-5">
              <h2 className="text-xl font-semibold">Your visits</h2>
              {visits.length === 0 ? (
                <p className="mt-3 text-sm text-ink/60">You haven't checked in here yet.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {visits.map((v) => (
                    <li key={v.id} className="rounded-xl border border-ink/10 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-semibold">{formatDate(v.visitedAt, true)}</div>
                          {v.rating && <Stars value={v.rating} size={16} />}
                        </div>
                        <button className="text-ink/40 hover:text-red-600" aria-label="Delete visit"
                          onClick={() => confirm("Delete this check-in? Its drinks and photos go too.") && delVisit.mutate(v.id)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {v.drinks.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {v.drinks.map((d) => (
                            <span key={d.id} className="chip bg-amber-foam text-ink">
                              🍺 {d.quantity > 1 && `${d.quantity}× `}{d.name} <span className="text-ink/50">({sizeLabel(d.size)}{d.pricePence != null ? `, £${(d.pricePence / 100).toFixed(2)}` : ""})</span>
                            </span>
                          ))}
                        </div>
                      )}
                      {v.notes && <p className="mt-2 whitespace-pre-line text-sm text-ink/70">{v.notes}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card overflow-hidden p-2">
            <PubMap pubs={[{ ...pub, visits: visits.length }]} height={240} />
            <div className="grid grid-cols-2 gap-2 p-2">
              <a className="btn-outline" target="_blank" rel="noreferrer"
                href={`https://www.google.com/maps/dir/?api=1&destination=${pub.lat},${pub.lng}`}><Navigation className="h-4 w-4" /> Directions</a>
              {pub.url ? (
                <a className="btn-outline" target="_blank" rel="noreferrer" href={pub.url}><ExternalLink className="h-4 w-4" /> Official page</a>
              ) : <span />}
            </div>
          </div>
          <div className="card space-y-3 p-5 text-sm">
            <h3 className="text-lg font-semibold">Community</h3>
            <div className="flex items-center gap-2"><Users className="h-4 w-4 text-carpet" /> {community.visitors} drinker{community.visitors === 1 ? "" : "s"} · {community.checkins} check-in{community.checkins === 1 ? "" : "s"}</div>
            <div className="flex items-center gap-2">
              <Stars value={community.avgRating ? Math.round(community.avgRating) : null} size={16} />
              <span className="text-ink/60">{community.avgRating ? `${community.avgRating} from ${community.ratings} rating${community.ratings === 1 ? "" : "s"}` : "No ratings yet"}</span>
            </div>
            {pub.phone && <a href={`tel:${pub.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 hover:text-carpet"><Phone className="h-4 w-4 text-carpet" /> {pub.phone}</a>}
            {pub.community && <p className="text-xs text-ink/50">Added by the community. Details may be approximate.</p>}
          </div>
        </div>
      </div>

      {lightbox != null && (
        <Lightbox photos={photosWithPub} index={lightbox} onIndex={setLightbox} onClose={() => setLightbox(null)}
          onDelete={(p) => delPhoto.mutate(p.id)} />
      )}
    </div>
  );
}
