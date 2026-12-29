import express, { type Request, type Response } from "express";
import cookieParser from "cookie-parser";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { DB } from "./db.ts";
import {
  SESSION_COOKIE, createSession, destroySession, hashPassword, loadUser, rateLimit, requireUser,
  rowToUser, setSessionCookie, verifyPassword,
} from "./auth.ts";
import { computeAchievements, pintsOf, rankFor, type PubInfo } from "./achievements.ts";

export interface AppOptions {
  uploadDir: string;
  staticDir?: string; // built frontend, served in production
}

type Row = Record<string, any>;

const DRINK_CATEGORIES = ["lager", "ale", "stout", "cider", "craft", "wine", "spirit", "cocktail", "soft", "coffee", "other"] as const;
const DRINK_SIZES = ["pint", "half", "two-thirds", "bottle", "can", "glass", "jug", "cup", "other"] as const;

const registerSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers and _"),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  displayName: z.string().trim().min(1).max(60).optional(),
});

const loginSchema = z.object({ login: z.string().trim().min(1), password: z.string().min(1) });

const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  homeTown: z.string().trim().max(80).nullable().optional(),
});

const drinkSchema = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.enum(DRINK_CATEGORIES).default("other"),
  size: z.enum(DRINK_SIZES).default("pint"),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
  pricePence: z.coerce.number().int().min(0).max(100000).nullable().optional(),
});

const visitSchema = z.object({
  pubId: z.coerce.number().int().positive(),
  visitedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/, "Use a valid date"),
  rating: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(1).max(5).nullable()),
  notes: z.string().trim().max(2000).optional().default(""),
  drinks: z.preprocess((v) => (typeof v === "string" ? JSON.parse(v || "[]") : v ?? []), z.array(drinkSchema).max(50)),
  captions: z.preprocess((v) => (typeof v === "string" ? JSON.parse(v || "[]") : v ?? []), z.array(z.string().max(200)).optional()),
});

const newPubSchema = z.object({
  name: z.string().trim().min(2).max(100),
  street: z.string().trim().max(200).default(""),
  locality: z.string().trim().min(1).max(100),
  region: z.string().trim().max(100).default(""),
  postcode: z.string().trim().max(20).default(""),
  country: z.string().trim().min(2).max(60),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

function detectImage(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buf.toString("ascii", 0, 3) === "GIF") return "gif";
  return null;
}

function parse<T>(schema: z.ZodType<T>, data: unknown, res: Response): T | undefined {
  try {
    const r = schema.safeParse(data);
    if (r.success) return r.data;
    const issue = r.error.issues[0];
    res.status(400).json({ error: `${issue.path.join(".") || "input"}: ${issue.message}` });
  } catch {
    res.status(400).json({ error: "Malformed request." });
  }
  return undefined;
}

const pubRow = (r: Row) => ({
  id: r.id, slug: r.slug, name: r.name, street: r.street, locality: r.locality, region: r.region,
  postcode: r.postcode, country: r.country, lat: r.lat, lng: r.lng, phone: r.phone, url: r.url,
  tags: JSON.parse(r.tags), community: !!r.community,
});

const photoUrl = (filename: string) => `/uploads/${filename}`;

export function createApp(db: DB, opts: AppOptions) {
  mkdirSync(opts.uploadDir, { recursive: true });
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "200kb" }));
  app.use(cookieParser());
  app.use(loadUser(db));

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 6 } });
  const authLimiter = rateLimit(20, 10 * 60_000);

  const saveImages = (files: Express.Multer.File[] | undefined, res: Response) => {
    const saved: string[] = [];
    for (const f of files ?? []) {
      const ext = detectImage(f.buffer);
      if (!ext) {
        res.status(400).json({ error: `"${f.originalname}" isn't a JPEG, PNG, WebP or GIF image.` });
        return null;
      }
      const name = `${randomUUID()}.${ext}`;
      writeFileSync(path.join(opts.uploadDir, name), f.buffer);
      saved.push(name);
    }
    return saved;
  };

  const userDataForAchievements = (userId: number) => {
    const pubs = (db.prepare("SELECT id, name, country, region, lat, lng, tags FROM pubs").all() as Row[])
      .map((p): PubInfo => ({ id: p.id, name: p.name, country: p.country, region: p.region, lat: p.lat, lng: p.lng, tags: JSON.parse(p.tags) }));
    const visits = (db.prepare("SELECT pub_id, visited_at, rating FROM visits WHERE user_id = ?").all(userId) as Row[])
      .map((v) => ({ pubId: v.pub_id, visitedAt: v.visited_at, rating: v.rating }));
    const drinks = (db.prepare("SELECT name, size, quantity FROM drinks WHERE user_id = ?").all(userId) as Row[])
      .map((d) => ({ name: d.name, size: d.size, quantity: d.quantity }));
    const photoCount = Number((db.prepare("SELECT COUNT(*) n FROM photos WHERE user_id = ?").get(userId) as Row).n);
    return { pubs, visits, drinks, photoCount };
  };

  const summaryFor = (userId: number) => {
    const data = userDataForAchievements(userId);
    const achievements = computeAchievements(data);
    const pubsVisited = new Set(data.visits.map((v) => v.pubId)).size;
    const pints = data.drinks.reduce((s, d) => s + pintsOf(d), 0);
    return {
      pubsVisited,
      totalPubs: data.pubs.length,
      visits: data.visits.length,
      pints: Math.round(pints * 10) / 10,
      drinks: data.drinks.reduce((s, d) => s + d.quantity, 0),
      photos: data.photoCount,
      achievementsUnlocked: achievements.filter((a) => a.unlocked).length,
      achievementsTotal: achievements.length,
      rank: rankFor(pubsVisited),
      achievements,
      data,
    };
  };

  // ---------------------------------------------------------------- auth ---
  app.post("/api/auth/register", authLimiter, async (req, res) => {
    const body = parse(registerSchema, req.body, res);
    if (!body) return;
    const clash = db.prepare("SELECT username, email FROM users WHERE username = ? OR email = ?").get(body.username, body.email) as Row | undefined;
    if (clash) {
      return void res.status(409).json({
        error: clash.email.toLowerCase() === body.email ? "That email already has an account." : "That username is taken.",
      });
    }
    const hash = await hashPassword(body.password);
    const { lastInsertRowid } = db.prepare("INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)")
      .run(body.username, body.email, hash, body.displayName || body.username);
    const { token, expires } = createSession(db, Number(lastInsertRowid));
    setSessionCookie(res, token, expires);
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(lastInsertRowid) as Row;
    res.status(201).json({ user: rowToUser(row) });
  });

  app.post("/api/auth/login", authLimiter, async (req, res) => {
    const body = parse(loginSchema, req.body, res);
    if (!body) return;
    const row = db.prepare("SELECT * FROM users WHERE username = ? OR email = ?").get(body.login, body.login.toLowerCase()) as Row | undefined;
    if (!row || !(await verifyPassword(body.password, row.password_hash))) {
      return void res.status(401).json({ error: "Wrong username/email or password." });
    }
    const { token, expires } = createSession(db, row.id);
    setSessionCookie(res, token, expires);
    res.json({ user: rowToUser(row) });
  });

  app.post("/api/auth/logout", (req, res) => {
    destroySession(db, req.cookies?.[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, { path: "/" });
    res.json({ ok: true });
  });

  app.get("/api/auth/me", (req, res) => {
    res.json({ user: req.user ?? null });
  });

  app.patch("/api/me", requireUser, (req, res) => {
    const body = parse(profileSchema, req.body, res);
    if (!body) return;
    const u = req.user!;
    db.prepare("UPDATE users SET display_name = ?, home_town = ? WHERE id = ?")
      .run(body.displayName ?? u.displayName, body.homeTown === undefined ? u.homeTown : body.homeTown || null, u.id);
    res.json({ user: rowToUser(db.prepare("SELECT * FROM users WHERE id = ?").get(u.id) as Row) });
  });

  // ---------------------------------------------------------------- pubs ---
  app.get("/api/pubs", (req, res) => {
    const pubs = (db.prepare("SELECT * FROM pubs ORDER BY name").all() as Row[]).map(pubRow);
    const mine = new Map<number, { visits: number; lastVisit: string }>();
    const wish = new Set<number>();
    if (req.user) {
      for (const r of db.prepare("SELECT pub_id, COUNT(*) n, MAX(visited_at) last FROM visits WHERE user_id = ? GROUP BY pub_id").all(req.user.id) as Row[])
        mine.set(r.pub_id, { visits: r.n, lastVisit: r.last });
      for (const r of db.prepare("SELECT pub_id FROM wishlist WHERE user_id = ?").all(req.user.id) as Row[]) wish.add(r.pub_id);
    }
    res.json({
      pubs: pubs.map((p) => ({ ...p, visits: mine.get(p.id)?.visits ?? 0, lastVisit: mine.get(p.id)?.lastVisit ?? null, wishlisted: wish.has(p.id) })),
    });
  });

  app.get("/api/pubs/:slug", (req, res) => {
    const row = db.prepare("SELECT * FROM pubs WHERE slug = ?").get(req.params.slug) as Row | undefined;
    if (!row) return void res.status(404).json({ error: "Pub not found." });
    const pub = pubRow(row);
    const community = db.prepare(`
      SELECT COUNT(DISTINCT user_id) visitors, COUNT(*) checkins, ROUND(AVG(rating), 1) avg_rating, COUNT(rating) ratings
      FROM visits WHERE pub_id = ?`).get(pub.id) as Row;
    let visits: unknown[] = [];
    let photos: unknown[] = [];
    let wishlisted = false;
    if (req.user) {
      const drinkStmt = db.prepare("SELECT id, name, category, size, quantity, price_pence FROM drinks WHERE visit_id = ?");
      visits = (db.prepare("SELECT * FROM visits WHERE user_id = ? AND pub_id = ? ORDER BY visited_at DESC").all(req.user.id, pub.id) as Row[])
        .map((v) => ({
          id: v.id, visitedAt: v.visited_at, rating: v.rating, notes: v.notes,
          drinks: (drinkStmt.all(v.id) as Row[]).map((d) => ({ id: d.id, name: d.name, category: d.category, size: d.size, quantity: d.quantity, pricePence: d.price_pence })),
        }));
      photos = (db.prepare("SELECT * FROM photos WHERE user_id = ? AND pub_id = ? ORDER BY created_at DESC").all(req.user.id, pub.id) as Row[])
        .map((p) => ({ id: p.id, url: photoUrl(p.filename), caption: p.caption, visitId: p.visit_id, createdAt: p.created_at }));
      wishlisted = !!db.prepare("SELECT 1 FROM wishlist WHERE user_id = ? AND pub_id = ?").get(req.user.id, pub.id);
    }
    res.json({
      pub: { ...pub, wishlisted },
      community: { visitors: community.visitors, checkins: community.checkins, avgRating: community.avg_rating, ratings: community.ratings },
      visits,
      photos,
    });
  });

  app.post("/api/pubs", requireUser, (req, res) => {
    const body = parse(newPubSchema, req.body, res);
    if (!body) return;
    const base = `${body.name}-${body.locality}`.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    let slug = base, i = 2;
    while (db.prepare("SELECT 1 FROM pubs WHERE slug = ?").get(slug)) slug = `${base}-${i++}`;
    const tags = /airport/i.test(`${body.name} ${body.street}`) ? ["airport"] : [];
    db.prepare(`INSERT INTO pubs (slug, name, street, locality, region, postcode, country, lat, lng, tags, community, added_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`)
      .run(slug, body.name, body.street, body.locality, body.region, body.postcode, body.country, body.lat, body.lng, JSON.stringify(tags), req.user!.id);
    res.status(201).json({ pub: pubRow(db.prepare("SELECT * FROM pubs WHERE slug = ?").get(slug) as Row) });
  });

  app.put("/api/pubs/:id/wishlist", requireUser, (req, res) => {
    db.prepare("INSERT OR IGNORE INTO wishlist (user_id, pub_id) SELECT ?, id FROM pubs WHERE id = ?").run(req.user!.id, Number(req.params.id));
    res.json({ ok: true });
  });

  app.delete("/api/pubs/:id/wishlist", requireUser, (req, res) => {
    db.prepare("DELETE FROM wishlist WHERE user_id = ? AND pub_id = ?").run(req.user!.id, Number(req.params.id));
    res.json({ ok: true });
  });

  // -------------------------------------------------------------- visits ---
  app.post("/api/visits", requireUser, upload.array("photos", 6), (req, res) => {
    const body = parse(visitSchema, req.body, res);
    if (!body) return;
    if (!db.prepare("SELECT 1 FROM pubs WHERE id = ?").get(body.pubId)) return void res.status(404).json({ error: "Pub not found." });
    const userId = req.user!.id;
    const before = new Set(computeAchievements(userDataForAchievements(userId)).filter((a) => a.unlocked).map((a) => a.id));

    const files = saveImages(req.files as Express.Multer.File[] | undefined, res);
    if (!files) return;

    db.exec("BEGIN");
    let visitId: number;
    try {
      visitId = Number(db.prepare("INSERT INTO visits (user_id, pub_id, visited_at, rating, notes) VALUES (?, ?, ?, ?, ?)")
        .run(userId, body.pubId, body.visitedAt, body.rating, body.notes || null).lastInsertRowid);
      const addDrink = db.prepare("INSERT INTO drinks (visit_id, user_id, name, category, size, quantity, price_pence) VALUES (?, ?, ?, ?, ?, ?, ?)");
      for (const d of body.drinks) addDrink.run(visitId, userId, d.name, d.category, d.size, d.quantity, d.pricePence ?? null);
      const addPhoto = db.prepare("INSERT INTO photos (user_id, pub_id, visit_id, filename, caption) VALUES (?, ?, ?, ?, ?)");
      files.forEach((f, i) => addPhoto.run(userId, body.pubId, visitId, f, body.captions?.[i]?.trim() || null));
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      for (const f of files) unlinkSync(path.join(opts.uploadDir, f));
      throw e;
    }

    const newlyUnlocked = computeAchievements(userDataForAchievements(userId)).filter((a) => a.unlocked && !before.has(a.id));
    res.status(201).json({ visitId, newlyUnlocked });
  });

  app.delete("/api/visits/:id", requireUser, (req, res) => {
    const id = Number(req.params.id);
    const visit = db.prepare("SELECT id FROM visits WHERE id = ? AND user_id = ?").get(id, req.user!.id);
    if (!visit) return void res.status(404).json({ error: "Visit not found." });
    const files = db.prepare("SELECT filename FROM photos WHERE visit_id = ?").all(id) as Row[];
    db.prepare("DELETE FROM photos WHERE visit_id = ?").run(id);
    db.prepare("DELETE FROM visits WHERE id = ?").run(id);
    for (const f of files) removeUpload(opts.uploadDir, f.filename);
    res.json({ ok: true });
  });

  app.get("/api/visits", requireUser, (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 50, 500);
    const rows = db.prepare(`
      SELECT v.id, v.visited_at, v.rating, v.notes, p.slug, p.name, p.locality, p.country,
        (SELECT COALESCE(SUM(CASE size WHEN 'pint' THEN quantity WHEN 'half' THEN quantity / 2.0 WHEN 'two-thirds' THEN quantity * 2 / 3.0 ELSE 0 END), 0)
           FROM drinks d WHERE d.visit_id = v.id) pints,
        (SELECT GROUP_CONCAT(name, ', ') FROM drinks d WHERE d.visit_id = v.id) drink_names,
        (SELECT filename FROM photos ph WHERE ph.visit_id = v.id ORDER BY ph.id LIMIT 1) photo
      FROM visits v JOIN pubs p ON p.id = v.pub_id
      WHERE v.user_id = ? ORDER BY v.visited_at DESC, v.id DESC LIMIT ?`).all(req.user!.id, limit) as Row[];
    res.json({
      visits: rows.map((r) => ({
        id: r.id, visitedAt: r.visited_at, rating: r.rating, notes: r.notes, pints: r.pints, drinkNames: r.drink_names,
        photo: r.photo ? photoUrl(r.photo) : null, pub: { slug: r.slug, name: r.name, locality: r.locality, country: r.country },
      })),
    });
  });

  // -------------------------------------------------------------- photos ---
  app.get("/api/photos", requireUser, (req, res) => {
    const rows = db.prepare(`
      SELECT ph.*, p.slug, p.name, p.locality, p.country, v.visited_at
      FROM photos ph JOIN pubs p ON p.id = ph.pub_id LEFT JOIN visits v ON v.id = ph.visit_id
      WHERE ph.user_id = ? ORDER BY COALESCE(v.visited_at, ph.created_at) DESC, ph.id DESC`).all(req.user!.id) as Row[];
    res.json({
      photos: rows.map((r) => ({
        id: r.id, url: photoUrl(r.filename), caption: r.caption, createdAt: r.created_at, visitedAt: r.visited_at,
        pub: { slug: r.slug, name: r.name, locality: r.locality, country: r.country },
      })),
    });
  });

  app.post("/api/photos", requireUser, upload.array("photos", 6), (req, res) => {
    const pubId = Number(req.body.pubId);
    if (!db.prepare("SELECT 1 FROM pubs WHERE id = ?").get(pubId)) return void res.status(404).json({ error: "Pub not found." });
    const files = saveImages(req.files as Express.Multer.File[] | undefined, res);
    if (!files) return;
    if (!files.length) return void res.status(400).json({ error: "Choose at least one photo." });
    const caption = typeof req.body.caption === "string" ? req.body.caption.trim().slice(0, 200) || null : null;
    const add = db.prepare("INSERT INTO photos (user_id, pub_id, filename, caption) VALUES (?, ?, ?, ?)");
    for (const f of files) add.run(req.user!.id, pubId, f, caption);
    res.status(201).json({ ok: true, count: files.length });
  });

  app.delete("/api/photos/:id", requireUser, (req, res) => {
    const row = db.prepare("SELECT filename FROM photos WHERE id = ? AND user_id = ?").get(Number(req.params.id), req.user!.id) as Row | undefined;
    if (!row) return void res.status(404).json({ error: "Photo not found." });
    db.prepare("DELETE FROM photos WHERE id = ?").run(Number(req.params.id));
    removeUpload(opts.uploadDir, row.filename);
    res.json({ ok: true });
  });

  // ------------------------------------------------------ stats & social ---
  app.get("/api/stats", requireUser, (req, res) => {
    const userId = req.user!.id;
    const s = summaryFor(userId);
    const pubById = new Map(s.data.pubs.map((p) => [p.id, p]));
    const visited = new Set(s.data.visits.map((v) => v.pubId));

    const byCountry = new Map<string, { total: number; visited: number }>();
    const byRegion = new Map<string, { country: string; total: number; visited: number }>();
    for (const p of s.data.pubs) {
      const c = byCountry.get(p.country) ?? { total: 0, visited: 0 };
      c.total++; if (visited.has(p.id)) c.visited++;
      byCountry.set(p.country, c);
      const r = byRegion.get(p.region) ?? { country: p.country, total: 0, visited: 0 };
      r.total++; if (visited.has(p.id)) r.visited++;
      byRegion.set(p.region, r);
    }

    const monthly = db.prepare(`
      SELECT substr(v.visited_at, 1, 7) month, COUNT(DISTINCT v.id) visits,
        COALESCE(SUM(CASE d.size WHEN 'pint' THEN d.quantity WHEN 'half' THEN d.quantity / 2.0 WHEN 'two-thirds' THEN d.quantity * 2 / 3.0 ELSE 0 END), 0) pints
      FROM visits v LEFT JOIN drinks d ON d.visit_id = v.id
      WHERE v.user_id = ? GROUP BY month ORDER BY month DESC LIMIT 12`).all(userId) as Row[];

    const topDrinks = db.prepare(`
      SELECT name, category, SUM(quantity) quantity, SUM(price_pence * quantity) spent_pence, COUNT(price_pence) priced
      FROM drinks WHERE user_id = ? GROUP BY lower(name) ORDER BY quantity DESC LIMIT 8`).all(userId) as Row[];
    const categories = db.prepare("SELECT category, SUM(quantity) quantity FROM drinks WHERE user_id = ? GROUP BY category ORDER BY quantity DESC").all(userId) as Row[];
    const spent = db.prepare("SELECT COALESCE(SUM(price_pence * quantity), 0) pence FROM drinks WHERE user_id = ? AND price_pence IS NOT NULL").get(userId) as Row;

    const topPubs = db.prepare(`
      SELECT p.slug, p.name, p.locality, COUNT(*) visits FROM visits v JOIN pubs p ON p.id = v.pub_id
      WHERE v.user_id = ? GROUP BY p.id ORDER BY visits DESC, MAX(v.visited_at) DESC LIMIT 5`).all(userId) as Row[];

    const firstVisit = s.data.visits.reduce<string | null>((m, v) => (!m || v.visitedAt < m ? v.visitedAt : m), null);
    const lastVisitPub = [...s.data.visits].sort((a, b) => b.visitedAt.localeCompare(a.visitedAt))[0];

    res.json({
      summary: {
        pubsVisited: s.pubsVisited, totalPubs: s.totalPubs, visits: s.visits, pints: s.pints, drinks: s.drinks,
        photos: s.photos, achievementsUnlocked: s.achievementsUnlocked, achievementsTotal: s.achievementsTotal,
        rank: s.rank, spentPence: spent.pence, firstVisit,
        lastPub: lastVisitPub ? pubById.get(lastVisitPub.pubId)?.name ?? null : null,
      },
      countries: [...byCountry].map(([country, v]) => ({ country, ...v })).sort((a, b) => b.total - a.total),
      regions: [...byRegion].map(([region, v]) => ({ region, ...v })).filter((r) => r.visited > 0)
        .sort((a, b) => b.visited / b.total - a.visited / a.total || b.visited - a.visited),
      monthly: monthly.reverse().map((m) => ({ month: m.month, visits: m.visits, pints: Math.round(m.pints * 10) / 10 })),
      topDrinks: topDrinks.map((d) => ({ name: d.name, category: d.category, quantity: d.quantity })),
      categories: categories.map((c) => ({ category: c.category, quantity: c.quantity })),
      topPubs,
      recentUnlocks: s.achievements.filter((a) => a.unlocked && a.unlockedAt).sort((a, b) => b.unlockedAt!.localeCompare(a.unlockedAt!)).slice(0, 4),
    });
  });

  app.get("/api/achievements", requireUser, (req, res) => {
    const s = summaryFor(req.user!.id);
    res.json({ achievements: s.achievements, rank: s.rank, pubsVisited: s.pubsVisited });
  });

  app.get("/api/leaderboard", (req, res) => {
    const rows = db.prepare(`
      SELECT u.id, u.username, u.display_name, u.home_town,
        (SELECT COUNT(DISTINCT pub_id) FROM visits v WHERE v.user_id = u.id) pubs,
        (SELECT COUNT(*) FROM visits v WHERE v.user_id = u.id) visits,
        (SELECT COALESCE(SUM(CASE size WHEN 'pint' THEN quantity WHEN 'half' THEN quantity / 2.0 WHEN 'two-thirds' THEN quantity * 2 / 3.0 ELSE 0 END), 0)
           FROM drinks d WHERE d.user_id = u.id) pints
      FROM users u ORDER BY pubs DESC, pints DESC, u.created_at ASC LIMIT 100`).all() as Row[];
    const total = Number((db.prepare("SELECT COUNT(*) n FROM pubs").get() as Row).n);
    res.json({
      totalPubs: total,
      leaders: rows.map((r, i) => ({
        position: i + 1, username: r.username, displayName: r.display_name, homeTown: r.home_town,
        pubs: r.pubs, visits: r.visits, pints: Math.round(r.pints * 10) / 10, rank: rankFor(r.pubs).title,
        isMe: req.user?.id === r.id,
      })),
    });
  });

  app.get("/api/users/:username", (req, res) => {
    const row = db.prepare("SELECT * FROM users WHERE username = ?").get(req.params.username) as Row | undefined;
    if (!row) return void res.status(404).json({ error: "No drinker by that name." });
    const s = summaryFor(row.id);
    const visitedPubs = db.prepare(`
      SELECT p.slug, p.name, p.locality, p.country, p.lat, p.lng, MAX(v.visited_at) last FROM visits v JOIN pubs p ON p.id = v.pub_id
      WHERE v.user_id = ? GROUP BY p.id ORDER BY last DESC`).all(row.id) as Row[];
    res.json({
      user: { username: row.username, displayName: row.display_name, homeTown: row.home_town, joined: row.created_at },
      summary: {
        pubsVisited: s.pubsVisited, totalPubs: s.totalPubs, visits: s.visits, pints: s.pints, rank: s.rank,
        achievementsUnlocked: s.achievementsUnlocked, achievementsTotal: s.achievementsTotal,
      },
      achievements: s.achievements.filter((a) => a.unlocked),
      pubs: visitedPubs.map((p) => ({ slug: p.slug, name: p.name, locality: p.locality, country: p.country, lat: p.lat, lng: p.lng })),
    });
  });

  // ------------------------------------------------------------- statics ---
  app.use("/uploads", express.static(opts.uploadDir, { maxAge: "30d", immutable: true, index: false }));
  app.use("/api", (_req, res) => void res.status(404).json({ error: "Not found." }));

  if (opts.staticDir && existsSync(opts.staticDir)) {
    app.use(express.static(opts.staticDir, { index: false }));
    app.get(/.*/, (_req, res) => res.sendFile(path.join(opts.staticDir!, "index.html")));
  }

  app.use((err: any, _req: Request, res: Response, _next: unknown) => {
    if (err instanceof multer.MulterError) {
      return void res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "Photos must be under 10 MB each." : err.message });
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong behind the bar." });
  });

  return app;
}

function removeUpload(dir: string, filename: string) {
  try {
    unlinkSync(path.join(dir, path.basename(filename)));
  } catch {
    /* already gone */
  }
}
