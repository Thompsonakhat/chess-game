import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cfg } from "./lib/config.js";
import { log, safeErr } from "./lib/log.js";
import { verifyTelegramInitData } from "./lib/telegramAuth.js";
import { acceptDraw, createChallenge, createComputerGame, getGame, getStats, joinChallenge, listActiveGames, makeMove, offerDraw, recentHistory, resignGame, upsertUser } from "./services/chessStore.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

function sanitizeId(value) {
  const v = String(value || "").trim();
  return /^[a-zA-Z0-9_-]{6,64}$/.test(v) ? v : "";
}

function requireTelegramUser(req, res, next) {
  const initData = String(req.get("x-telegram-init-data") || req.body?.initData || "");
  const user = verifyTelegramInitData(initData, cfg.TELEGRAM_BOT_TOKEN);

  if (!user?.id) {
    return res.status(401).json({ ok: false, error: "Telegram verification failed. Open this inside Telegram or refresh the Mini App." });
  }

  req.telegramUser = user;
  return next();
}

function asyncRoute(name, handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      log.error("api route failed", { route: name, err: safeErr(err) });
      res.status(400).json({ ok: false, error: safeErr(err) });
    }
  };
}

export async function startServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "telegram-chess", miniAppConfigured: Boolean(cfg.MINI_APP_URL) });
  });

  app.get("/api/config", (_req, res) => {
    res.json({ ok: true, miniAppUrlConfigured: Boolean(cfg.WEBAPP_URL || cfg.PUBLIC_BASE_URL), localFallback: cfg.MINI_APP_URL.includes("localhost") });
  });

  app.use("/api", requireTelegramUser);

  app.get("/api/me", asyncRoute("me", async (req, res) => {
    const u = req.telegramUser;
    await upsertUser({ telegramUserId: u.id, username: u.username, first_name: u.first_name, last_name: u.last_name, language_code: u.language_code });
    res.json({ ok: true, user: { id: String(u.id), username: u.username || "", firstName: u.first_name || "" } });
  }));

  app.get("/api/games", asyncRoute("games", async (req, res) => {
    res.json({ ok: true, games: await listActiveGames(req.telegramUser.id) });
  }));

  app.get("/api/history", asyncRoute("history", async (req, res) => {
    res.json({ ok: true, games: await recentHistory(req.telegramUser.id) });
  }));

  app.get("/api/stats", asyncRoute("stats", async (req, res) => {
    res.json({ ok: true, stats: await getStats(req.telegramUser.id) });
  }));

  app.post("/api/games/computer", asyncRoute("computer game", async (req, res) => {
    const game = await createComputerGame(req.telegramUser.id, {
      color: req.body?.color || "white",
      difficulty: req.body?.difficulty || "medium"
    });
    res.json({ ok: true, game });
  }));

  app.post("/api/challenges", asyncRoute("create challenge", async (req, res) => {
    const game = await createChallenge(req.telegramUser.id);
    res.json({ ok: true, game, inviteUrl: `${cfg.MINI_APP_URL}?challenge=${encodeURIComponent(game.gameId)}` });
  }));

  app.post("/api/challenges/:id/join", asyncRoute("join challenge", async (req, res) => {
    const gameId = sanitizeId(req.params.id);
    if (!gameId) throw new Error("Invalid challenge link.");
    res.json({ ok: true, game: await joinChallenge(gameId, req.telegramUser.id) });
  }));

  app.get("/api/games/:id", asyncRoute("get game", async (req, res) => {
    const gameId = sanitizeId(req.params.id);
    if (!gameId) throw new Error("Invalid game link.");
    const game = await getGame(gameId, req.telegramUser.id);
    if (!game) throw new Error("Game not found.");
    res.json({ ok: true, game });
  }));

  app.post("/api/games/:id/move", asyncRoute("move", async (req, res) => {
    const gameId = sanitizeId(req.params.id);
    if (!gameId) throw new Error("Invalid game id.");
    const game = await makeMove(gameId, req.telegramUser.id, {
      from: req.body?.from,
      to: req.body?.to,
      promotion: req.body?.promotion || "q"
    });
    res.json({ ok: true, game });
  }));

  app.post("/api/games/:id/resign", asyncRoute("resign", async (req, res) => {
    const gameId = sanitizeId(req.params.id);
    if (!gameId) throw new Error("Invalid game id.");
    res.json({ ok: true, game: await resignGame(gameId, req.telegramUser.id) });
  }));

  app.post("/api/games/:id/draw-offer", asyncRoute("draw offer", async (req, res) => {
    const gameId = sanitizeId(req.params.id);
    if (!gameId) throw new Error("Invalid game id.");
    res.json({ ok: true, game: await offerDraw(gameId, req.telegramUser.id) });
  }));

  app.post("/api/games/:id/draw-accept", asyncRoute("draw accept", async (req, res) => {
    const gameId = sanitizeId(req.params.id);
    if (!gameId) throw new Error("Invalid game id.");
    res.json({ ok: true, game: await acceptDraw(gameId, req.telegramUser.id) });
  }));

  const distDir = path.join(currentDir, "..", "webapp", "dist");
  const indexHtml = path.join(distDir, "index.html");

  function sendIndex(_req, res) {
    if (fs.existsSync(indexHtml)) return res.sendFile(indexHtml);
    return res.status(200).send("Chess Web App is not built yet. Run npm run build:webapp.");
  }

  if (fs.existsSync(distDir)) app.use("/app", express.static(distDir));
  app.get("/app", sendIndex);
  app.get("/app/*splat", sendIndex);
  app.get("/", (_req, res) => res.redirect("/app"));

  await new Promise((resolve) => app.listen(cfg.PORT, resolve));
  log.info("http server started", { port: cfg.PORT, appPath: "/app" });
}
