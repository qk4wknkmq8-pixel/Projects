import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type DB = DatabaseSync;

export interface SeedPub {
  slug: string;
  name: string;
  street: string;
  locality: string;
  region: string;
  postcode: string;
  country: string;
  lat: number;
  lng: number;
  phone: string | null;
  url: string | null;
  tags: string[];
}

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  display_name  TEXT NOT NULL,
  home_town     TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pubs (
  id        INTEGER PRIMARY KEY,
  slug      TEXT NOT NULL UNIQUE,
  name      TEXT NOT NULL,
  street    TEXT NOT NULL DEFAULT '',
  locality  TEXT NOT NULL DEFAULT '',
  region    TEXT NOT NULL DEFAULT '',
  postcode  TEXT NOT NULL DEFAULT '',
  country   TEXT NOT NULL,
  lat       REAL NOT NULL,
  lng       REAL NOT NULL,
  phone     TEXT,
  url       TEXT,
  tags      TEXT NOT NULL DEFAULT '[]',
  community INTEGER NOT NULL DEFAULT 0,
  added_by  INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS visits (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pub_id     INTEGER NOT NULL REFERENCES pubs(id) ON DELETE CASCADE,
  visited_at TEXT NOT NULL,
  rating     INTEGER CHECK (rating BETWEEN 1 AND 5),
  notes      TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS visits_user ON visits(user_id, visited_at);

CREATE TABLE IF NOT EXISTS drinks (
  id          INTEGER PRIMARY KEY,
  visit_id    INTEGER NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  size        TEXT NOT NULL,
  quantity    INTEGER NOT NULL CHECK (quantity > 0),
  price_pence INTEGER
);
CREATE INDEX IF NOT EXISTS drinks_user ON drinks(user_id);

CREATE TABLE IF NOT EXISTS photos (
  id         INTEGER PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pub_id     INTEGER NOT NULL REFERENCES pubs(id) ON DELETE CASCADE,
  visit_id   INTEGER REFERENCES visits(id) ON DELETE SET NULL,
  filename   TEXT NOT NULL,
  caption    TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS photos_user ON photos(user_id, created_at);

CREATE TABLE IF NOT EXISTS wishlist (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pub_id     INTEGER NOT NULL REFERENCES pubs(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, pub_id)
);
`;

export function openDb(file: string): DB {
  if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  seedPubs(db);
  return db;
}

/** Inserts any bundled pubs that are missing and refreshes the details of existing ones. */
export function seedPubs(db: DB, pubs: SeedPub[] = loadBundledPubs()) {
  const upsert = db.prepare(`
    INSERT INTO pubs (slug, name, street, locality, region, postcode, country, lat, lng, phone, url, tags)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name, street = excluded.street, locality = excluded.locality,
      region = excluded.region, postcode = excluded.postcode, country = excluded.country,
      lat = excluded.lat, lng = excluded.lng, phone = excluded.phone, url = excluded.url,
      tags = excluded.tags
  `);
  db.exec("BEGIN");
  try {
    for (const p of pubs) {
      upsert.run(p.slug, p.name, p.street, p.locality, p.region, p.postcode, p.country,
        p.lat, p.lng, p.phone, p.url, JSON.stringify(p.tags));
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

function loadBundledPubs(): SeedPub[] {
  const file = new URL("./data/pubs.json", import.meta.url);
  return JSON.parse(readFileSync(file, "utf8"));
}
