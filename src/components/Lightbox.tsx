import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Trash2, X } from "lucide-react";
import { formatDate } from "@/lib/format";
import type { Photo } from "@/lib/types";

export function Lightbox({ photos, index, onIndex, onClose, onDelete }: {
  photos: Photo[]; index: number; onIndex: (i: number) => void; onClose: () => void; onDelete?: (p: Photo) => void;
}) {
  const p = photos[index];
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndex((index + 1) % photos.length);
      if (e.key === "ArrowLeft") onIndex((index - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index, photos.length, onClose, onIndex]);
  if (!p) return null;

  return (
    <div className="fixed inset-0 z-[2000] flex flex-col bg-black/90 text-white" onClick={onClose} role="dialog" aria-modal>
      <div className="flex items-center gap-3 p-4" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 flex-1">
          {p.pub && <Link to={`/pubs/${p.pub.slug}`} className="font-semibold hover:underline">{p.pub.name}</Link>}
          <div className="text-sm text-white/60">{[p.pub?.locality, formatDate(p.visitedAt ?? p.createdAt)].filter(Boolean).join(" · ")}</div>
        </div>
        {onDelete && (
          <button className="btn-ghost text-white hover:bg-white/10" onClick={() => confirm("Delete this photo?") && onDelete(p)} aria-label="Delete photo">
            <Trash2 className="h-5 w-5" />
          </button>
        )}
        <button className="btn-ghost text-white hover:bg-white/10" onClick={onClose} aria-label="Close"><X className="h-6 w-6" /></button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4">
        <img src={p.url} alt={p.caption ?? ""} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
        {photos.length > 1 && (
          <>
            <button className="absolute left-2 rounded-full bg-white/10 p-2 hover:bg-white/20" aria-label="Previous"
              onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + photos.length) % photos.length); }}><ChevronLeft /></button>
            <button className="absolute right-2 rounded-full bg-white/10 p-2 hover:bg-white/20" aria-label="Next"
              onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % photos.length); }}><ChevronRight /></button>
          </>
        )}
      </div>
      {p.caption && <p className="px-4 pb-6 text-center text-white/80">{p.caption}</p>}
    </div>
  );
}
