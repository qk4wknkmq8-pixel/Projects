// Achievements are derived from a user's history on every request rather than
// stored, so adding or tweaking one applies retroactively to everybody.

export interface PubInfo {
  id: number;
  name: string;
  country: string;
  region: string;
  lat: number;
  lng: number;
  tags: string[];
}

export interface VisitInfo {
  pubId: number;
  visitedAt: string; // "YYYY-MM-DDTHH:mm" local time as entered by the user
  rating: number | null;
}

export interface DrinkInfo {
  name: string;
  size: string;
  quantity: number;
}

export interface AchievementInput {
  pubs: PubInfo[]; // every pub in the catalogue
  visits: VisitInfo[];
  drinks: DrinkInfo[];
  photoCount: number;
}

export type Tier = "bronze" | "silver" | "gold" | "legendary";

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string; // lucide icon name, resolved on the client
  category: "Pubs" | "Explorer" | "Pints" | "Sessions" | "Collector";
  tier: Tier;
  progress: number;
  target: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export const UK_IRELAND = ["England", "Scotland", "Wales", "Northern Ireland", "Republic of Ireland"];

/** Pint-equivalents of draught drinks: a half is half a pint, anything else counts as zero. */
export function pintsOf(d: DrinkInfo) {
  if (d.size === "pint") return d.quantity;
  if (d.size === "half") return d.quantity / 2;
  if (d.size === "two-thirds") return (d.quantity * 2) / 3;
  return 0;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** ISO week key such as "2026-W07", used for streaks. */
function weekIndex(date: string) {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  // Days since a Monday epoch, divided into weeks.
  return Math.floor((d.getTime() / 86400000 + 3) / 7);
}

function longestWeekStreak(visits: VisitInfo[]) {
  const weeks = [...new Set(visits.map((v) => weekIndex(v.visitedAt)))].sort((a, b) => a - b);
  let best = 0, run = 0, prev = NaN;
  for (const w of weeks) {
    run = w === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }
  return best;
}

export const RANKS = [
  { min: 0, title: "Thirsty Newcomer" },
  { min: 1, title: "Spoons Rookie" },
  { min: 10, title: "Local Regular" },
  { min: 25, title: "Carpet Connoisseur" },
  { min: 50, title: "Pub Pilgrim" },
  { min: 100, title: "Spoons Veteran" },
  { min: 250, title: "Tap Room Titan" },
  { min: 500, title: "Grand Master of Spoons" },
  { min: 800, title: "Living Legend" },
];

export function rankFor(pubCount: number) {
  let rank = RANKS[0];
  for (const r of RANKS) if (pubCount >= r.min) rank = r;
  const next = RANKS.find((r) => r.min > pubCount) ?? null;
  return { title: rank.title, next: next ? { title: next.title, at: next.min } : null };
}

export function computeAchievements(input: AchievementInput): Achievement[] {
  const pubById = new Map(input.pubs.map((p) => [p.id, p]));
  const visits = [...input.visits].sort((a, b) => a.visitedAt.localeCompare(b.visitedAt));
  const list: Achievement[] = [];

  // Date on which the n-th distinct item was first reached, given a key per visit.
  const nthDistinctDate = (key: (v: VisitInfo) => string | null, n: number, filter?: (v: VisitInfo) => boolean) => {
    const seen = new Set<string>();
    for (const v of visits) {
      if (filter && !filter(v)) continue;
      const k = key(v);
      if (k == null) continue;
      seen.add(k);
      if (seen.size >= n) return v.visitedAt;
    }
    return null;
  };

  const add = (
    a: Omit<Achievement, "unlocked" | "unlockedAt" | "progress"> & { progress: number; unlockedAt?: string | null },
  ) => {
    const unlocked = a.progress >= a.target;
    list.push({ ...a, progress: Math.min(a.progress, a.target), unlocked, unlockedAt: unlocked ? a.unlockedAt ?? null : null });
  };

  const visitedPubIds = new Set(visits.map((v) => v.pubId));
  const visitedPubs = [...visitedPubIds].map((id) => pubById.get(id)).filter((p): p is PubInfo => !!p);
  const byPub = (v: VisitInfo) => String(v.pubId);
  const pubCountry = (v: VisitInfo) => pubById.get(v.pubId)?.country ?? null;

  // --- Pubs visited --------------------------------------------------------
  const catalogue = input.pubs.length;
  const pubMilestones: [number, string, string, Tier][] = [
    [1, "First Spoons", "Check in to your very first Wetherspoon.", "bronze"],
    [10, "Getting the Hang of It", "Visit 10 different Wetherspoons.", "bronze"],
    [25, "Carpet Enthusiast", "Visit 25 different Wetherspoons.", "silver"],
    [50, "Half-Century", "Visit 50 different Wetherspoons.", "silver"],
    [100, "Centurion", "Visit 100 different Wetherspoons.", "gold"],
    [250, "Quarter-Thousand", "Visit 250 different Wetherspoons.", "gold"],
    [500, "Five Hundred Club", "Visit 500 different Wetherspoons.", "legendary"],
  ];
  for (const [n, name, description, tier] of pubMilestones) {
    add({ id: `pubs-${n}`, name, description, icon: "Beer", category: "Pubs", tier, target: n,
      progress: visitedPubIds.size, unlockedAt: nthDistinctDate(byPub, n) });
  }
  add({ id: "pubs-all", name: "The Full Spoons", description: `Visit every single Wetherspoon in the catalogue (${catalogue}).`,
    icon: "Crown", category: "Pubs", tier: "legendary", target: catalogue, progress: visitedPubIds.size,
    unlockedAt: nthDistinctDate(byPub, catalogue) });

  // --- Countries & places --------------------------------------------------
  const countryIcons: Record<string, string> = {
    England: "Castle", Scotland: "Mountain", Wales: "Flame", "Northern Ireland": "Anchor", "Republic of Ireland": "Clover",
  };
  for (const country of UK_IRELAND) {
    const has = input.pubs.some((p) => p.country === country);
    if (!has) continue;
    add({ id: `country-${country.toLowerCase().replace(/\s+/g, "-")}`, name: `Passport Stamp: ${country}`,
      description: `Visit a Wetherspoon in ${country}.`, icon: countryIcons[country] ?? "Stamp", category: "Explorer",
      tier: "bronze", target: 1, progress: visitedPubs.some((p) => p.country === country) ? 1 : 0,
      unlockedAt: nthDistinctDate(byPub, 1, (v) => pubCountry(v) === country) });
  }
  const homeNations = ["England", "Scotland", "Wales", "Northern Ireland"];
  const visitedCountries = new Set(visitedPubs.map((p) => p.country));
  add({ id: "home-nations", name: "Home Nations", description: "Visit a Wetherspoon in all four UK nations.",
    icon: "Flag", category: "Explorer", tier: "gold", target: 4,
    progress: homeNations.filter((c) => visitedCountries.has(c)).length,
    unlockedAt: nthDistinctDate(pubCountry, 4, (v) => homeNations.includes(pubCountry(v) ?? "")) });
  add({ id: "five-nations", name: "Five Nations", description: "Visit a Wetherspoon in all four UK nations and the Republic of Ireland.",
    icon: "Globe", category: "Explorer", tier: "gold", target: 5,
    progress: UK_IRELAND.filter((c) => visitedCountries.has(c)).length,
    unlockedAt: nthDistinctDate(pubCountry, 5, (v) => UK_IRELAND.includes(pubCountry(v) ?? "")) });
  add({ id: "abroad", name: "¡Olé! Spoons Abroad", description: "Visit a Wetherspoon outside the UK and Ireland (hello, Alicante).",
    icon: "Plane", category: "Explorer", tier: "gold", target: 1,
    progress: visitedPubs.some((p) => !UK_IRELAND.includes(p.country)) ? 1 : 0,
    unlockedAt: nthDistinctDate(byPub, 1, (v) => !UK_IRELAND.includes(pubCountry(v) ?? "England")) });

  const isAirport = (v: VisitInfo) => pubById.get(v.pubId)?.tags.includes("airport") ?? false;
  const airportCount = visitedPubs.filter((p) => p.tags.includes("airport")).length;
  add({ id: "airport-1", name: "Departure Lounge", description: "Have a pre-flight drink at an airport Wetherspoon.",
    icon: "PlaneTakeoff", category: "Explorer", tier: "bronze", target: 1, progress: airportCount,
    unlockedAt: nthDistinctDate(byPub, 1, isAirport) });
  add({ id: "airport-3", name: "Frequent Flyer", description: "Visit 3 different airport Wetherspoons.",
    icon: "Luggage", category: "Explorer", tier: "silver", target: 3, progress: airportCount,
    unlockedAt: nthDistinctDate(byPub, 3, isAirport) });

  const regionTotals = new Map<string, number>();
  for (const p of input.pubs) if (p.region) regionTotals.set(p.region, (regionTotals.get(p.region) ?? 0) + 1);
  const regionVisited = new Map<string, number>();
  for (const p of visitedPubs) if (p.region) regionVisited.set(p.region, (regionVisited.get(p.region) ?? 0) + 1);
  const pubRegion = (v: VisitInfo) => pubById.get(v.pubId)?.region || null;
  add({ id: "regions-10", name: "County Hopper", description: "Visit Wetherspoons in 10 different counties/regions.",
    icon: "Map", category: "Explorer", tier: "silver", target: 10, progress: regionVisited.size,
    unlockedAt: nthDistinctDate(pubRegion, 10) });
  add({ id: "regions-40", name: "Cartographer", description: "Visit Wetherspoons in 40 different counties/regions.",
    icon: "Compass", category: "Explorer", tier: "gold", target: 40, progress: regionVisited.size,
    unlockedAt: nthDistinctDate(pubRegion, 40) });
  const completedRegions = [...regionTotals].filter(([r, total]) => total >= 2 && regionVisited.get(r) === total).length;
  add({ id: "region-complete", name: "County Champion", description: "Visit every Wetherspoon in a county/region (with at least 2 pubs).",
    icon: "Trophy", category: "Explorer", tier: "gold", target: 1, progress: completedRegions });

  let maxSpanKm = 0;
  for (let i = 0; i < visitedPubs.length; i++)
    for (let j = i + 1; j < visitedPubs.length; j++)
      maxSpanKm = Math.max(maxSpanKm, haversineKm(visitedPubs[i], visitedPubs[j]));
  add({ id: "span-500", name: "Length of the Land", description: "Visit two Wetherspoons at least 500 km apart.",
    icon: "Ruler", category: "Explorer", tier: "silver", target: 500, progress: Math.round(maxSpanKm) });

  // --- Pints -------------------------------------------------------------
  const pints = input.drinks.reduce((s, d) => s + pintsOf(d), 0);
  const pintMilestones: [number, string, string, Tier][] = [
    [1, "First Pint", "Log your first pint.", "bronze"],
    [10, "Ten Pint Tuesday", "Log 10 pints.", "bronze"],
    [50, "Barrel Scraper", "Log 50 pints.", "silver"],
    [100, "Hundred Pint Hero", "Log 100 pints.", "gold"],
    [500, "Keg Legend", "Log 500 pints.", "legendary"],
  ];
  for (const [n, name, description, tier] of pintMilestones) {
    add({ id: `pints-${n}`, name, description, icon: "Beer", category: "Pints", tier, target: n, progress: Math.floor(pints) });
  }
  const distinctDrinks = new Set(input.drinks.map((d) => d.name.trim().toLowerCase())).size;
  add({ id: "variety-10", name: "Connoisseur", description: "Log 10 different drinks.",
    icon: "Wine", category: "Pints", tier: "silver", target: 10, progress: distinctDrinks });

  // --- Sessions ----------------------------------------------------------
  const pubsPerDay = new Map<string, Set<number>>();
  for (const v of visits) {
    const day = v.visitedAt.slice(0, 10);
    if (!pubsPerDay.has(day)) pubsPerDay.set(day, new Set());
    pubsPerDay.get(day)!.add(v.pubId);
  }
  const bestDay = Math.max(0, ...[...pubsPerDay.values()].map((s) => s.size));
  const firstDayWith = (n: number) => [...pubsPerDay].find(([, s]) => s.size >= n)?.[0] ?? null;
  add({ id: "crawl-3", name: "Pub Crawl", description: "Visit 3 different Wetherspoons in one day.",
    icon: "Footprints", category: "Sessions", tier: "silver", target: 3, progress: bestDay, unlockedAt: firstDayWith(3) });
  add({ id: "crawl-5", name: "Marathon Crawl", description: "Visit 5 different Wetherspoons in one day.",
    icon: "Medal", category: "Sessions", tier: "gold", target: 5, progress: bestDay, unlockedAt: firstDayWith(5) });

  const visitsPerPub = new Map<number, number>();
  for (const v of visits) visitsPerPub.set(v.pubId, (visitsPerPub.get(v.pubId) ?? 0) + 1);
  add({ id: "regular", name: "Part of the Furniture", description: "Check in to the same Wetherspoon 10 times.",
    icon: "Armchair", category: "Sessions", tier: "silver", target: 10, progress: Math.max(0, ...visitsPerPub.values()) });

  const hour = (v: VisitInfo) => Number(v.visitedAt.slice(11, 13));
  const early = visits.find((v) => v.visitedAt.length >= 13 && hour(v) < 9);
  add({ id: "early-bird", name: "Breakfast Club", description: "Check in before 9am.",
    icon: "Sunrise", category: "Sessions", tier: "bronze", target: 1, progress: early ? 1 : 0, unlockedAt: early?.visitedAt });
  const late = visits.find((v) => v.visitedAt.length >= 13 && hour(v) >= 23);
  add({ id: "night-owl", name: "Last Orders", description: "Check in at 11pm or later.",
    icon: "Moon", category: "Sessions", tier: "bronze", target: 1, progress: late ? 1 : 0, unlockedAt: late?.visitedAt });
  add({ id: "streak-4", name: "Weekly Ritual", description: "Check in during 4 consecutive weeks.",
    icon: "CalendarCheck", category: "Sessions", tier: "silver", target: 4, progress: longestWeekStreak(visits) });

  // --- Collector ---------------------------------------------------------
  for (const [n, name, tier] of [[1, "Say Cheese", "bronze"], [10, "Photographer", "silver"], [50, "Paparazzi", "gold"]] as const) {
    add({ id: `photos-${n}`, name, description: `Upload ${n} photo${n > 1 ? "s" : ""}.`,
      icon: "Camera", category: "Collector", tier, target: n, progress: input.photoCount });
  }
  const rated = new Set(visits.filter((v) => v.rating != null).map((v) => v.pubId)).size;
  add({ id: "critic", name: "Pub Critic", description: "Rate 10 different Wetherspoons.",
    icon: "Star", category: "Collector", tier: "silver", target: 10, progress: rated });

  const moon = (p: PubInfo) => /moon under water/i.test(p.name);
  add({ id: "moon", name: "Moon Under Water", description: "Visit a pub named The Moon Under Water, after Orwell's ideal pub.",
    icon: "MoonStar", category: "Collector", tier: "bronze", target: 1, progress: visitedPubs.some(moon) ? 1 : 0 });
  const nameCounts = new Map<string, number>();
  for (const p of visitedPubs) {
    const k = p.name.toLowerCase().replace(/^the\s+/, "");
    nameCounts.set(k, (nameCounts.get(k) ?? 0) + 1);
  }
  add({ id: "deja-brew", name: "Déjà Brew", description: "Visit two different Wetherspoons with the same name.",
    icon: "Copy", category: "Collector", tier: "silver", target: 2, progress: Math.max(0, ...nameCounts.values()) });
  add({ id: "lloyds", name: "Lloyds Late Licence", description: "Visit a Lloyds No.1 bar.",
    icon: "Music", category: "Collector", tier: "bronze", target: 1,
    progress: visitedPubs.some((p) => /lloyds/i.test(p.name)) ? 1 : 0 });

  return list;
}
