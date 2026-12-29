import { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { Link } from "react-router-dom";
import "leaflet/dist/leaflet.css";

export interface MapPub {
  slug: string;
  name: string;
  locality: string;
  lat: number;
  lng: number;
  visits?: number;
  wishlisted?: boolean;
}

function FitBounds({ pubs, focus }: { pubs: MapPub[]; focus?: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (focus) map.setView(focus, 12);
  }, [focus, map]);
  useEffect(() => {
    if (focus || !pubs.length) return;
    // Keep the view on the British Isles unless every pub is elsewhere (e.g. only Alicante).
    const uk = pubs.filter((p) => p.lat > 49 && p.lng > -11);
    const pts = (uk.length ? uk : pubs).map((p) => [p.lat, p.lng] as [number, number]);
    if (pts.length === 1) map.setView(pts[0], 13);
    else map.fitBounds(pts, { padding: [24, 24], maxZoom: 13 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pubs.length, map]);
  return null;
}

export function PubMap({ pubs, height = 520, focus }: { pubs: MapPub[]; height?: number | string; focus?: [number, number] | null }) {
  return (
    <MapContainer center={[54.2, -3]} zoom={6} preferCanvas style={{ height, width: "100%" }} scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds pubs={pubs} focus={focus} />
      {pubs.map((p) => {
        const visited = (p.visits ?? 0) > 0;
        const color = visited ? "#2f7d4f" : p.wishlisted ? "#e8a33d" : "#7a1f3d";
        return (
          <CircleMarker key={p.slug} center={[p.lat, p.lng]} radius={visited ? 7 : 5}
            pathOptions={{ color: "#fff", weight: 1.5, fillColor: color, fillOpacity: visited ? 0.95 : 0.75 }}>
            <Popup>
              <div className="min-w-[160px]">
                <div className="font-semibold text-ink">{p.name}</div>
                <div className="text-xs text-ink/60">{p.locality}</div>
                <div className="mt-1 text-xs">{visited ? `✅ Visited ${p.visits}×` : p.wishlisted ? "⭐ On your wishlist" : "Not visited yet"}</div>
                <Link to={`/pubs/${p.slug}`} className="mt-2 inline-block text-xs font-semibold text-carpet">View pub →</Link>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
