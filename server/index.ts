import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDb } from "./db.ts";
import { createApp } from "./app.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.resolve(process.env.DATA_DIR ?? path.join(root, "data"));
const port = Number(process.env.PORT ?? 3001);

const db = openDb(path.join(dataDir, "spoons.db"));
const app = createApp(db, {
  uploadDir: path.join(dataDir, "uploads"),
  staticDir: process.env.NODE_ENV === "production" ? path.join(root, "dist") : undefined,
});

const server = app.listen(port, () => {
  const pubs = (db.prepare("SELECT COUNT(*) n FROM pubs").get() as { n: number }).n;
  console.log(`🍺 Spoons Passport API on http://localhost:${port} — ${pubs} pubs loaded`);
});
server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use by another program. Stop it, or run with PORT=3002 API_PORT=3002 npm run dev`);
    process.exit(1);
  }
  throw err;
});
