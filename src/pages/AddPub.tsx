import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { LocateFixed } from "lucide-react";
import { api } from "@/lib/api";

export default function AddPub() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: "", street: "", locality: "", region: "", postcode: "", country: "England", lat: "", lng: "" });
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const useLocation = () => navigator.geolocation?.getCurrentPosition(
    (p) => setF((x) => ({ ...x, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })),
    () => setError("Couldn't get your location."),
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const { pub } = await api<{ pub: { slug: string } }>("/api/pubs", { method: "POST", json: f });
      qc.invalidateQueries({ queryKey: ["pubs"] });
      navigate(`/pubs/${pub.slug}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-3xl font-bold">Add a missing pub</h1>
      <p className="text-ink/60">New Spoons opened near you? Add it so everyone can check in. Please only add genuine Wetherspoon pubs.</p>
      <form onSubmit={submit} className="card space-y-4 p-6">
        <div><label className="label">Pub name</label><input className="input" required value={f.name} onChange={set("name")} /></div>
        <div><label className="label">Street</label><input className="input" value={f.street} onChange={set("street")} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Town / city</label><input className="input" required value={f.locality} onChange={set("locality")} /></div>
          <div><label className="label">County / region</label><input className="input" value={f.region} onChange={set("region")} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Postcode</label><input className="input" value={f.postcode} onChange={set("postcode")} /></div>
          <div>
            <label className="label">Country</label>
            <select className="input" value={f.country} onChange={set("country")}>
              {["England", "Scotland", "Wales", "Northern Ireland", "Republic of Ireland", "Spain", "Other"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
          <div><label className="label">Latitude</label><input className="input" required inputMode="decimal" value={f.lat} onChange={set("lat")} /></div>
          <div><label className="label">Longitude</label><input className="input" required inputMode="decimal" value={f.lng} onChange={set("lng")} /></div>
          <button type="button" className="btn-outline" onClick={useLocation} title="I'm there now"><LocateFixed className="h-4 w-4" /></button>
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full">Add pub</button>
      </form>
    </div>
  );
}
