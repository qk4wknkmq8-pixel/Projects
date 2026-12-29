// Builds server/data/pubs.json from the scraped Wetherspoon pub list
// (https://github.com/andraw/get_spoons, Oct 2022 snapshot) plus hand-added
// pubs that opened after that snapshot. Run with `npm run data:pubs`.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const CSV = new URL("./spoons_list_20221005.csv", import.meta.url);
const OUT = new URL("../server/data/pubs.json", import.meta.url);

const COUNTRY = {
  england: "England",
  scotland: "Scotland",
  wales: "Wales",
  "n-ireland": "Northern Ireland",
  "republic-of-ireland": "Republic of Ireland",
};

// Pubs opened after the snapshot was taken.
const EXTRA = [
  {
    slug: "castell-de-santa-barbera-alicante",
    name: "Castell de Santa Bàrbera",
    street: "Alicante-Elche Miguel Hernández Airport (departures, airside)",
    locality: "Alicante",
    region: "Alicante",
    postcode: "03195",
    country: "Spain",
    lat: 38.2822,
    lng: -0.5582,
    phone: null,
    url: "https://www.jdwetherspoon.com/pubs/castell-de-santa-barbera-alicante/",
    tags: ["airport", "abroad"],
  },
];

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();

const [header, ...lines] = parseCsv(readFileSync(CSV, "utf8"));
const col = Object.fromEntries(header.map((h, i) => [h, i]));
const seen = new Set();
const pubs = [];

for (const r of lines) {
  if (r.length < header.length) continue;
  const url = clean(r[col["Source URL"]]);
  const parts = url.split("/"); // .../all-pubs/<country>/<county>/<slug>
  let slug = parts.at(-1);
  while (seen.has(slug)) slug += "-2";
  seen.add(slug);
  const name = clean(r[col["Pub Name"]]);
  const street = clean(r[col["Street"]]);
  pubs.push({
    slug,
    name,
    street,
    locality: clean(r[col["Locality"]]),
    region: clean(r[col["Region"]]),
    postcode: clean(r[col["Postcode"]]),
    country: COUNTRY[parts[5]] ?? "Other",
    lat: Number(r[col["Latitude"]]),
    lng: Number(r[col["Longitude"]]),
    phone: clean(r[col["Telephone"]]) || null,
    url,
    tags: /airport/i.test(`${name} ${street}`) ? ["airport"] : [],
  });
}

pubs.push(...EXTRA);
pubs.sort((a, b) => a.name.localeCompare(b.name));
mkdirSync(new URL(".", OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(pubs, null, 0).replace(/},{/g, "},\n{") + "\n");
console.log(`Wrote ${pubs.length} pubs to ${OUT.pathname}`);
