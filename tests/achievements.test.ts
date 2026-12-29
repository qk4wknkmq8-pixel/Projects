import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { computeAchievements, pintsOf, rankFor, type PubInfo } from "../server/achievements.ts";

const pubs: PubInfo[] = [
  { id: 1, name: "The Moon Under Water", country: "England", region: "Greater Manchester", lat: 53.48, lng: -2.24, tags: [] },
  { id: 2, name: "The Society Room", country: "Scotland", region: "Glasgow", lat: 55.86, lng: -4.25, tags: [] },
  { id: 3, name: "The Central Bar", country: "Wales", region: "Cardiff", lat: 51.48, lng: -3.18, tags: [] },
  { id: 4, name: "The Central Bar", country: "Northern Ireland", region: "Belfast", lat: 54.6, lng: -5.93, tags: [] },
  { id: 5, name: "Castell de Santa Bàrbera", country: "Spain", region: "Alicante", lat: 38.28, lng: -0.56, tags: ["airport", "abroad"] },
  { id: 6, name: "The Bank", country: "Scotland", region: "Glasgow", lat: 55.86, lng: -4.26, tags: [] },
];
const get = (list: ReturnType<typeof computeAchievements>, id: string) => list.find((a) => a.id === id)!;

describe("computeAchievements", () => {
  it("starts with nothing unlocked", () => {
    const list = computeAchievements({ pubs, visits: [], drinks: [], photoCount: 0 });
    expect(list.filter((a) => a.unlocked)).toEqual([]);
    expect(new Set(list.map((a) => a.id)).size).toBe(list.length);
  });

  it("unlocks first visit, countries, crawls, abroad and same-name badges", () => {
    const list = computeAchievements({
      pubs,
      visits: [
        { pubId: 1, visitedAt: "2026-05-01T08:30", rating: 4 },
        { pubId: 2, visitedAt: "2026-05-01T13:00", rating: null },
        { pubId: 6, visitedAt: "2026-05-01T23:15", rating: 3 },
        { pubId: 3, visitedAt: "2026-05-09T18:00", rating: null },
        { pubId: 4, visitedAt: "2026-05-16T18:00", rating: null },
        { pubId: 5, visitedAt: "2026-05-23T05:45", rating: 5 },
      ],
      drinks: [{ name: "Carling", size: "pint", quantity: 9 }, { name: "Guinness", size: "half", quantity: 2 }],
      photoCount: 1,
    });
    expect(get(list, "pubs-1")).toMatchObject({ unlocked: true, unlockedAt: "2026-05-01T08:30" });
    expect(get(list, "pubs-10").unlocked).toBe(false);
    expect(get(list, "pubs-10").progress).toBe(6);
    expect(get(list, "home-nations")).toMatchObject({ unlocked: true, unlockedAt: "2026-05-16T18:00" });
    expect(get(list, "five-nations").unlocked).toBe(false);
    expect(get(list, "abroad")).toMatchObject({ unlocked: true, unlockedAt: "2026-05-23T05:45" });
    expect(get(list, "airport-1").unlocked).toBe(true);
    expect(get(list, "crawl-3")).toMatchObject({ unlocked: true, unlockedAt: "2026-05-01" });
    expect(get(list, "early-bird").unlocked).toBe(true);
    expect(get(list, "night-owl").unlocked).toBe(true);
    expect(get(list, "moon").unlocked).toBe(true);
    expect(get(list, "deja-brew").unlocked).toBe(true); // two "Central Bar"s
    expect(get(list, "region-complete").unlocked).toBe(true); // both Glasgow pubs
    expect(get(list, "streak-4").unlocked).toBe(true);
    expect(get(list, "span-500").unlocked).toBe(true);
    expect(get(list, "pints-10").unlocked).toBe(true); // 9 pints + 2 halves
    expect(get(list, "photos-1").unlocked).toBe(true);
    expect(get(list, "pubs-all").unlocked).toBe(true); // all 6 test pubs visited
  });

  it("needs every pub for The Full Spoons", () => {
    const most = pubs.slice(1).map((p) => ({ pubId: p.id, visitedAt: "2026-01-01T12:00", rating: null }));
    expect(get(computeAchievements({ pubs, visits: most, drinks: [], photoCount: 0 }), "pubs-all").unlocked).toBe(false);
    const visits = pubs.map((p, i) => ({ pubId: p.id, visitedAt: `2026-01-0${i + 1}T12:00`, rating: null }));
    const list = computeAchievements({ pubs, visits, drinks: [], photoCount: 0 });
    expect(get(list, "pubs-all")).toMatchObject({ unlocked: true, unlockedAt: "2026-01-06T12:00" });
  });

  it("uses icons the client knows how to render", () => {
    const iconFile = readFileSync(new URL("../src/components/Icon.tsx", import.meta.url), "utf8");
    for (const a of computeAchievements({ pubs, visits: [], drinks: [], photoCount: 0 })) {
      expect(iconFile, `icon ${a.icon} for ${a.id}`).toMatch(new RegExp(`\\b${a.icon}\\b`));
    }
  });
});

describe("helpers", () => {
  it("converts drink sizes to pints", () => {
    expect(pintsOf({ name: "x", size: "pint", quantity: 3 })).toBe(3);
    expect(pintsOf({ name: "x", size: "half", quantity: 3 })).toBe(1.5);
    expect(pintsOf({ name: "x", size: "glass", quantity: 3 })).toBe(0);
  });

  it("ranks drinkers", () => {
    expect(rankFor(0).title).toBe("Thirsty Newcomer");
    expect(rankFor(10)).toMatchObject({ title: "Local Regular", next: { at: 25 } });
    expect(rankFor(853).next).toBeNull();
  });
});

describe("bundled pub data", () => {
  const data = JSON.parse(readFileSync(new URL("../server/data/pubs.json", import.meta.url), "utf8"));
  it("has 850+ pubs with valid coordinates and unique slugs", () => {
    expect(data.length).toBeGreaterThan(850);
    expect(new Set(data.map((p: { slug: string }) => p.slug)).size).toBe(data.length);
    for (const p of data) {
      expect(Number.isFinite(p.lat) && Number.isFinite(p.lng)).toBe(true);
      expect(p.name.length).toBeGreaterThan(1);
    }
  });
  it("includes the Alicante airport pub", () => {
    expect(data.find((p: { locality: string }) => p.locality === "Alicante")).toMatchObject({ country: "Spain", tags: ["airport", "abroad"] });
  });
});
