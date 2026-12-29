import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { User } from "@/lib/types";

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const [displayName, setDisplayName] = useState(user!.displayName);
  const [homeTown, setHomeTown] = useState(user!.homeTown ?? "");
  const [msg, setMsg] = useState("");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const res = await api<{ user: User }>("/api/me", { method: "PATCH", json: { displayName, homeTown: homeTown || null } });
      setUser(res.user);
      setMsg("Saved ✓");
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="text-3xl font-bold">Settings</h1>
      <form onSubmit={save} className="card space-y-4 p-6">
        <div>
          <label className="label">Username</label>
          <input className="input bg-cream" value={user!.username} disabled />
        </div>
        <div>
          <label className="label">Email</label>
          <input className="input bg-cream" value={user!.email} disabled />
        </div>
        <div>
          <label className="label" htmlFor="dn">Display name</label>
          <input id="dn" className="input" required maxLength={60} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="ht">Home town</label>
          <input id="ht" className="input" maxLength={80} placeholder="e.g. Wolverhampton" value={homeTown} onChange={(e) => setHomeTown(e.target.value)} />
        </div>
        <div className="flex items-center gap-3">
          <button className="btn-primary">Save</button>
          {msg && <span className="text-sm text-ink/60">{msg}</span>}
        </div>
      </form>
      <p className="text-sm text-ink/60">Your public profile: <Link className="font-semibold text-carpet" to={`/u/${user!.username}`}>/u/{user!.username}</Link></p>
    </div>
  );
}
