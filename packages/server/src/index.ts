import { createServer } from "node:http";
import path from "node:path";
import express from "express";
import { Server } from "socket.io";
import { ClientToServerEvents, ServerToClientEvents } from "@adventure/shared";
import { World } from "./engine/world";
import { registerConnectionHandlers } from "./session/connection";
import { ensureDefaultAdmin } from "./session/auth";
import { loadWorldState, saveCharacter, saveWorldState } from "./persistence/db";

// .env lives at the repo root, not this package — resolve relative to this file rather than
// process.cwd() so it's found the same way whether run via `npm run dev` (cwd = repo root) or a
// per-workspace script (cwd = packages/server).
try {
  process.loadEnvFile(path.join(__dirname, "..", "..", "..", ".env"));
} catch (err) {
  if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
}

const PORT = Number(process.env.PORT ?? 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
const ADMIN_USERNAME = process.env.ADMIN_USERNAME ?? "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "changeme123";

ensureDefaultAdmin(ADMIN_USERNAME, ADMIN_PASSWORD);
if (!process.env.ADMIN_PASSWORD) {
  console.warn(
    `[admin] No ADMIN_PASSWORD set — using default admin credentials (${ADMIN_USERNAME}/${ADMIN_PASSWORD}). ` +
      `Set ADMIN_USERNAME/ADMIN_PASSWORD in .env (or the environment) to change this.`,
  );
}

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: CLIENT_ORIGIN },
});

const world = new World();
const persistedWorldState = loadWorldState();
if (persistedWorldState) world.restoreState(persistedWorldState);
registerConnectionHandlers(io, world);

app.get("/health", (_req, res) => {
  res.json({ ok: true, playersOnline: world.players.size });
});

const AUTOSAVE_INTERVAL_MS = 60_000;
setInterval(() => {
  for (const session of world.players.values()) {
    saveCharacter(session.sheet);
  }
  saveWorldState(world.getPersistableState());
}, AUTOSAVE_INTERVAL_MS);

httpServer.listen(PORT, () => {
  console.log(`Adventure server listening on http://localhost:${PORT}`);
});
