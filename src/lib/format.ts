export function formatDate(s: string | null | undefined, withTime = false) {
  if (!s) return "";
  const d = new Date(s.length <= 10 ? `${s}T12:00` : s);
  return d.toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric",
    ...(withTime && s.length > 10 ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function nowLocalInput() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(toRad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(toRad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const COUNTRY_FLAGS: Record<string, string> = {
  England: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", Scotland: "🏴󠁧󠁢󠁳󠁣󠁴󠁿", Wales: "🏴󠁧󠁢󠁷󠁬󠁳󠁿", "Northern Ireland": "🇬🇧", "Republic of Ireland": "🇮🇪", Spain: "🇪🇸",
};

export const DRINK_CATEGORIES = [
  ["lager", "Lager"], ["ale", "Real ale"], ["stout", "Stout"], ["cider", "Cider"], ["craft", "Craft beer"],
  ["wine", "Wine"], ["spirit", "Spirit"], ["cocktail", "Cocktail"], ["soft", "Soft drink"], ["coffee", "Coffee / tea"], ["other", "Other"],
] as const;

export const DRINK_SIZES = [
  ["pint", "Pint"], ["half", "Half"], ["two-thirds", "⅔ pint"], ["bottle", "Bottle"], ["can", "Can"],
  ["glass", "Glass"], ["jug", "Jug"], ["cup", "Cup"], ["other", "Other"],
] as const;

/** Quick-pick drinks commonly found behind the bar. */
export const POPULAR_DRINKS: { name: string; category: string }[] = [
  { name: "Carling", category: "lager" }, { name: "Stella Artois", category: "lager" }, { name: "Coors", category: "lager" },
  { name: "Moretti", category: "lager" }, { name: "Punk IPA", category: "craft" }, { name: "Ruddles Best", category: "ale" },
  { name: "Abbot Ale", category: "ale" }, { name: "Doom Bar", category: "ale" }, { name: "Guinness", category: "stout" },
  { name: "Strongbow", category: "cider" }, { name: "Thatchers Gold", category: "cider" }, { name: "Pepsi Max", category: "soft" },
  { name: "Coffee (free refills)", category: "coffee" },
];
