import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import clsx from "clsx";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Photo } from "@/lib/types";
import { Lightbox } from "@/components/Lightbox";
import { Empty, Spinner } from "@/components/ui";

export default function Gallery() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["photos"], queryFn: () => api<{ photos: Photo[] }>("/api/photos") });
  const [open, setOpen] = useState<number | null>(null);
  const [pubFilter, setPubFilter] = useState("");
  const del = useMutation({
    mutationFn: (id: number) => api(`/api/photos/${id}`, { method: "DELETE" }),
    onSuccess: () => { setOpen(null); qc.invalidateQueries(); },
  });

  const photos = useMemo(() => (q.data?.photos ?? []).filter((p) => !pubFilter || p.pub?.slug === pubFilter), [q.data, pubFilter]);
  const pubOptions = useMemo(() => {
    const m = new Map<string, { name: string; count: number }>();
    for (const p of q.data?.photos ?? []) if (p.pub) m.set(p.pub.slug, { name: p.pub.name, count: (m.get(p.pub.slug)?.count ?? 0) + 1 });
    return [...m].sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [q.data]);

  // Group by month for a scrapbook feel.
  const groups = useMemo(() => {
    const g: { label: string; items: { p: Photo; i: number }[] }[] = [];
    photos.forEach((p, i) => {
      const d = new Date((p.visitedAt ?? p.createdAt).slice(0, 10));
      const label = d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      if (g.at(-1)?.label !== label) g.push({ label, items: [] });
      g.at(-1)!.items.push({ p, i });
    });
    return g;
  }, [photos]);

  if (q.isLoading) return <Spinner />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Gallery</h1>
          <p className="text-ink/60">
            {q.data?.photos.length ?? 0} photo{q.data?.photos.length === 1 ? "" : "s"} from {pubOptions.length} pub{pubOptions.length === 1 ? "" : "s"}
          </p>
        </div>
        {pubOptions.length > 1 && (
          <select className="input w-auto" value={pubFilter} onChange={(e) => setPubFilter(e.target.value)} aria-label="Filter by pub">
            <option value="">All pubs</option>
            {pubOptions.map(([slug, v]) => <option key={slug} value={slug}>{v.name} ({v.count})</option>)}
          </select>
        )}
      </div>

      {photos.length === 0 ? (
        <Empty icon={<Camera className="h-8 w-8" />} title="No photos yet">
          Add photos when you <Link to="/check-in" className="font-semibold text-carpet">check in</Link>, or from any pub's page.
        </Empty>
      ) : groups.map((g) => (
        <section key={g.label}>
          <h2 className="mb-3 text-lg font-semibold text-ink/70">{g.label}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {g.items.map(({ p, i }, k) => (
              <button key={p.id} onClick={() => setOpen(i)}
                className={clsx("group relative overflow-hidden rounded-2xl bg-white p-2 pb-10 text-left shadow-card transition hover:-translate-y-0.5",
                  k % 3 === 0 ? "-rotate-1" : k % 3 === 1 ? "rotate-1" : "rotate-0")}>
                <img src={p.url} alt={p.caption ?? ""} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                <div className="absolute inset-x-3 bottom-2">
                  <div className="truncate text-sm font-semibold">{p.pub?.name}</div>
                  <div className="truncate text-xs text-ink/50">{p.pub?.locality} · {formatDate(p.visitedAt ?? p.createdAt)}</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      ))}

      {open != null && (
        <Lightbox photos={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} onDelete={(p) => del.mutate(p.id)} />
      )}
    </div>
  );
}
