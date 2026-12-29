import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Beer, Images, LayoutDashboard, LogOut, MapPin, Plus, Settings, Trophy, Users } from "lucide-react";
import clsx from "clsx";
import { useAuth } from "@/lib/auth";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/pubs", label: "Pubs", icon: MapPin },
  { to: "/gallery", label: "Gallery", icon: Images },
  { to: "/achievements", label: "Achievements", icon: Trophy },
  { to: "/leaderboard", label: "Leaderboard", icon: Users },
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className={clsx("flex items-center gap-2 font-display text-xl font-extrabold", light ? "text-white" : "text-carpet")}>
      <img src="/favicon.svg" alt="" className="h-8 w-8" />
      <span>Spoons<span className="text-amber-beer">Passport</span></span>
    </Link>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-[1000] border-b border-ink/5 bg-cream/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Logo />
          {user && (
            <nav className="hidden flex-1 items-center gap-1 md:flex">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} className={({ isActive }) => clsx("rounded-lg px-3 py-2 text-sm font-medium transition",
                  isActive ? "bg-carpet/10 text-carpet" : "text-ink/70 hover:bg-ink/5")}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-2">
            {user ? (
              <>
                <Link to="/check-in" className="btn-primary hidden sm:inline-flex"><Plus className="h-4 w-4" /> Check in</Link>
                <Link to={`/u/${user.username}`} className="hidden h-9 w-9 items-center justify-center rounded-full bg-amber-beer font-bold text-ink sm:flex"
                  title="Your public profile">
                  {user.displayName.slice(0, 1).toUpperCase()}
                </Link>
                <Link to="/settings" className="btn-ghost px-2.5" aria-label="Settings"><Settings className="h-5 w-5" /></Link>
                <button className="btn-ghost px-2.5" aria-label="Log out" onClick={async () => { await logout(); navigate("/"); }}>
                  <LogOut className="h-5 w-5" />
                </button>
              </>
            ) : (
              <>
                <Link to="/pubs" className="btn-ghost hidden sm:inline-flex">Browse pubs</Link>
                <Link to="/login" className="btn-ghost">Log in</Link>
                <Link to="/register" className="btn-primary">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 md:py-10">
        <Outlet />
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-center text-xs text-ink/40">
        Spoons Passport is a fan project and is not affiliated with or endorsed by J D Wetherspoon plc. Please drink responsibly.
      </footer>

      {user && (
        <nav className="fixed inset-x-0 bottom-0 z-[1000] grid grid-cols-5 border-t border-ink/10 bg-white md:hidden">
          {[NAV[0], NAV[1], { to: "/check-in", label: "Check in", icon: Beer }, NAV[2], NAV[3]].map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => clsx("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium",
              isActive ? "text-carpet" : "text-ink/55", n.to === "/check-in" && "text-carpet")}>
              {n.to === "/check-in" ? (
                <span className="-mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-carpet text-white shadow-lg"><n.icon className="h-6 w-6" /></span>
              ) : <n.icon className="h-5 w-5" />}
              {n.label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
