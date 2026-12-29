import { Link } from "react-router-dom";
import { Beer, Camera, MapPin, Plane, Trophy, Users } from "lucide-react";
import { usePubs } from "@/lib/hooks";

const FEATURES = [
  { icon: MapPin, title: "Every single Spoons", text: "All the UK & Ireland pubs, plus the new one airside at Alicante airport — on a map and searchable." },
  { icon: Beer, title: "Log every pint", text: "Record what you drank, how many, and what it cost. Watch the pint counter climb." },
  { icon: Camera, title: "Photo gallery", text: "Snap the carpet, the pint, the mates. Every photo is pinned to the pub you took it in." },
  { icon: Trophy, title: "Achievements", text: "Pub Crawl, Home Nations, Déjà Brew, The Full Spoons… 40+ badges to unlock." },
  { icon: Users, title: "Leaderboard", text: "See how your tally stacks up against your mates and the rest of the country." },
  { icon: Plane, title: "Spoons abroad", text: "Grab the ¡Olé! badge with a pint at Castell de Santa Bàrbera in Alicante." },
];

export default function Landing() {
  const pubs = usePubs();
  const total = pubs.data?.length ?? 850;

  return (
    <div className="space-y-16">
      <section className="carpet-bg relative -mx-4 overflow-hidden rounded-none px-6 py-16 text-white sm:mx-0 sm:rounded-3xl md:px-14 md:py-24">
        <div className="max-w-2xl">
          <span className="chip bg-white/15 text-amber-foam">🍺 {total} pubs and counting</span>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight md:text-6xl">
            How many Spoons<br />have you <span className="text-amber-beer">conquered?</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-white/80">
            Your passport to every Wetherspoon. Check in, log your pints, snap photos, unlock achievements
            and chase the ultimate goal: visiting all {total} of them.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn-amber px-6 py-3 text-base">Start your passport</Link>
            <Link to="/pubs" className="btn px-6 py-3 text-base text-white ring-1 ring-white/40 hover:bg-white/10">Browse all pubs</Link>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-10 bottom-0 hidden select-none text-[220px] leading-none opacity-90 md:block">🍺</div>
      </section>

      <section>
        <h2 className="text-center text-3xl font-bold">Everything a Spoons collector needs</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-6">
              <div className="inline-flex rounded-xl bg-amber-foam p-3 text-carpet"><f.icon className="h-6 w-6" /></div>
              <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-ink/60">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card flex flex-col items-center gap-4 p-10 text-center">
        <h2 className="text-3xl font-bold">Your first badge is one pint away</h2>
        <p className="text-ink/60">Free to use. Make an account, check in to your local and you're off.</p>
        <Link to="/register" className="btn-primary px-6 py-3 text-base">Create an account</Link>
      </section>
    </div>
  );
}
