import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { NextFunction, Request, Response } from "express";
import type { DB } from "./db.ts";

export const SESSION_COOKIE = "spoons_session";
const SESSION_DAYS = 30;

export interface AuthedUser {
  id: number;
  username: string;
  email: string;
  displayName: string;
  homeTown: string | null;
  createdAt: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthedUser;
    }
  }
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export function createSession(db: DB, userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(sha256(token), userId, expires.toISOString());
  return { token, expires };
}

export function destroySession(db: DB, token: string | undefined) {
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
}

export function setSessionCookie(res: Response, token: string, expires: Date) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    expires,
    path: "/",
  });
}

export function rowToUser(row: Record<string, unknown>): AuthedUser {
  return {
    id: Number(row.id),
    username: String(row.username),
    email: String(row.email),
    displayName: String(row.display_name),
    homeTown: (row.home_town as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

/** Attaches req.user when a valid session cookie is present. */
export function loadUser(db: DB) {
  const stmt = db.prepare(`
    SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `);
  return (req: Request, _res: Response, next: NextFunction) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) {
      const row = stmt.get(sha256(token), new Date().toISOString());
      if (row) req.user = rowToUser(row as Record<string, unknown>);
    }
    next();
  };
}

export function requireUser(req: Request, res: Response, next: NextFunction) {
  if (!req.user) return void res.status(401).json({ error: "Please log in first." });
  next();
}

/** Very small fixed-window limiter for login/register brute-force protection. */
export function rateLimit(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? "unknown";
    const now = Date.now();
    const h = hits.get(key);
    if (!h || h.reset < now) hits.set(key, { count: 1, reset: now + windowMs });
    else if (++h.count > max) {
      return void res.status(429).json({ error: "Too many attempts. Have a glass of water and try again shortly." });
    }
    next();
  };
}
