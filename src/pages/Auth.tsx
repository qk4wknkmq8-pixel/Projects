import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";

function AuthCard({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md">
      <div className="card overflow-hidden">
        <div className="carpet-bg px-8 py-8 text-white">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mt-1 text-white/75">{subtitle}</p>
        </div>
        <div className="p-8">{children}</div>
      </div>
    </div>
  );
}

function useRedirect() {
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/dashboard";
  return () => navigate(from, { replace: true });
}

export function Login() {
  const { login } = useAuth();
  const done = useRedirect();
  const [form, setForm] = useState({ login: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(form.login, form.password);
      done();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Welcome back" subtitle="Your round. Log in to carry on collecting.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="login">Username or email</label>
          <input id="login" className="input" autoComplete="username" required value={form.login}
            onChange={(e) => setForm({ ...form, login: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" className="input" autoComplete="current-password" required value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
        <p className="text-center text-sm text-ink/60">New here? <Link to="/register" className="font-semibold text-carpet">Create an account</Link></p>
      </form>
    </AuthCard>
  );
}

export function Register() {
  const { register } = useAuth();
  const done = useRedirect();
  const [form, setForm] = useState({ username: "", displayName: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) return setError("Passwords don't match.");
    setBusy(true);
    setError("");
    try {
      await register({ username: form.username, email: form.email, password: form.password, displayName: form.displayName || undefined });
      done();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Get your passport" subtitle="Takes 20 seconds. Quicker than getting served on a Friday.">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="username">Username</label>
            <input id="username" className="input" autoComplete="username" required minLength={3} maxLength={24}
              pattern="[A-Za-z0-9_]+" title="Letters, numbers and underscores" value={form.username} onChange={set("username")} />
          </div>
          <div>
            <label className="label" htmlFor="displayName">Display name</label>
            <input id="displayName" className="input" placeholder="Optional" maxLength={60} value={form.displayName} onChange={set("displayName")} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" required value={form.email} onChange={set("email")} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" className="input" autoComplete="new-password" required minLength={8} value={form.password} onChange={set("password")} />
        </div>
        <div>
          <label className="label" htmlFor="confirm">Confirm password</label>
          <input id="confirm" type="password" className="input" autoComplete="new-password" required minLength={8} value={form.confirm} onChange={set("confirm")} />
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        <p className="text-center text-sm text-ink/60">Already have one? <Link to="/login" className="font-semibold text-carpet">Log in</Link></p>
      </form>
    </AuthCard>
  );
}
