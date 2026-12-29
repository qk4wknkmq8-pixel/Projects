import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { openDb } from "../server/db.ts";
import { createApp } from "../server/app.ts";

// Smallest valid JPEG header is enough for the magic-byte check.
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);

let app: ReturnType<typeof createApp>;
let uploadDir: string;

beforeEach(() => {
  uploadDir = mkdtempSync(path.join(tmpdir(), "spoons-"));
  app = createApp(openDb(":memory:"), { uploadDir });
});

async function signUp(username = "ollie") {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send({ username, email: `${username}@example.com`, password: "hunter22!" });
  expect(res.status).toBe(201);
  return agent;
}

describe("auth", () => {
  it("registers, reads the session, logs out and back in", async () => {
    const agent = await signUp();
    expect((await agent.get("/api/auth/me")).body.user.username).toBe("ollie");
    await agent.post("/api/auth/logout");
    expect((await agent.get("/api/auth/me")).body.user).toBeNull();
    expect((await agent.post("/api/auth/login").send({ login: "ollie@example.com", password: "nope" })).status).toBe(401);
    const ok = await agent.post("/api/auth/login").send({ login: "OLLIE", password: "hunter22!" });
    expect(ok.status).toBe(200);
    expect((await agent.get("/api/auth/me")).body.user.username).toBe("ollie");
  });

  it("rejects duplicate usernames and weak passwords", async () => {
    await signUp();
    const dup = await request(app).post("/api/auth/register").send({ username: "Ollie", email: "x@example.com", password: "hunter22!" });
    expect(dup.status).toBe(409);
    const weak = await request(app).post("/api/auth/register").send({ username: "bob", email: "b@example.com", password: "123" });
    expect(weak.status).toBe(400);
  });

  it("protects private endpoints", async () => {
    expect((await request(app).get("/api/stats")).status).toBe(401);
    expect((await request(app).post("/api/visits")).status).toBe(401);
  });
});

describe("pubs and check-ins", () => {
  it("lists every bundled pub, including Alicante", async () => {
    const res = await request(app).get("/api/pubs");
    expect(res.body.pubs.length).toBeGreaterThan(850);
    expect(res.body.pubs.some((p: { country: string }) => p.country === "Spain")).toBe(true);
  });

  it("checks in with drinks and photos, then reports stats and achievements", async () => {
    const agent = await signUp();
    const pub = (await agent.get("/api/pubs/castell-de-santa-barbera-alicante")).body.pub;

    const res = await agent.post("/api/visits")
      .field("pubId", pub.id)
      .field("visitedAt", "2026-07-04T07:30")
      .field("rating", "5")
      .field("drinks", JSON.stringify([{ name: "San Miguel", category: "lager", size: "pint", quantity: 2, pricePence: 450 }]))
      .attach("photos", JPEG, { filename: "pint.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(201);
    const ids = res.body.newlyUnlocked.map((a: { id: string }) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["pubs-1", "abroad", "airport-1", "early-bird", "photos-1", "pints-1"]));

    const detail = (await agent.get(`/api/pubs/${pub.slug}`)).body;
    expect(detail.visits).toHaveLength(1);
    expect(detail.visits[0].drinks[0]).toMatchObject({ name: "San Miguel", quantity: 2 });
    expect(detail.photos).toHaveLength(1);
    expect((await agent.get(detail.photos[0].url)).status).toBe(200);

    const stats = (await agent.get("/api/stats")).body;
    expect(stats.summary).toMatchObject({ pubsVisited: 1, visits: 1, pints: 2, spentPence: 900, photos: 1 });

    const board = (await agent.get("/api/leaderboard")).body;
    expect(board.leaders[0]).toMatchObject({ username: "ollie", pubs: 1, isMe: true });

    // Deleting the visit removes its photos from disk too.
    expect((await agent.delete(`/api/visits/${detail.visits[0].id}`)).status).toBe(200);
    expect(readdirSync(uploadDir)).toHaveLength(0);
  });

  it("rejects non-image uploads", async () => {
    const agent = await signUp();
    const res = await agent.post("/api/visits").field("pubId", 1).field("visitedAt", "2026-07-04")
      .attach("photos", Buffer.from("<script>alert(1)</script>"), { filename: "evil.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(400);
    expect(readdirSync(uploadDir)).toHaveLength(0);
  });

  it("does not let users delete each other's visits", async () => {
    const a = await signUp("alice");
    const b = await signUp("bob");
    const { body } = await a.post("/api/visits").field("pubId", 1).field("visitedAt", "2026-07-04");
    expect((await b.delete(`/api/visits/${body.visitId}`)).status).toBe(404);
  });

  it("supports wishlists and community-added pubs", async () => {
    const agent = await signUp();
    await agent.put("/api/pubs/1/wishlist");
    expect((await agent.get("/api/pubs")).body.pubs.find((p: { id: number }) => p.id === 1).wishlisted).toBe(true);
    const added = await agent.post("/api/pubs").send({ name: "The New One", locality: "Leeds", country: "England", lat: 53.8, lng: -1.55 });
    expect(added.status).toBe(201);
    expect(added.body.pub).toMatchObject({ slug: "the-new-one-leeds", community: true });
  });
});
