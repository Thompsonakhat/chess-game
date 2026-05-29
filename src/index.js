import "dotenv/config";
import { run } from "@grammyjs/runner";
import { cfg, logEnvSanity } from "./lib/config.js";
import { connectDb, closeDb } from "./lib/db.js";
import { log, safeErr } from "./lib/log.js";

process.on("unhandledRejection", (err) => {
  log.error("unhandled rejection", { err: safeErr(err) });
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  log.error("uncaught exception", { err: safeErr(err) });
  process.exit(1);
});

let runnerHandle = null;
let shuttingDown = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startPolling(bot) {
  let backoffMs = 2000;

  while (!shuttingDown) {
    try {
      log.info("telegram polling preparing", { dropPendingUpdates: true });
      await bot.api.deleteWebhook({ drop_pending_updates: true });
      log.info("telegram polling started", { concurrency: 1 });

      runnerHandle = run(bot, { runner: { concurrency: 1 } });
      backoffMs = 2000;
      await runnerHandle.task();
    } catch (err) {
      const message = safeErr(err);
      log.error("telegram polling failure", { err: message, backoffMs });
      if (!message.includes("409") && shuttingDown) break;
      await sleep(backoffMs);
      backoffMs = Math.min(backoffMs * 2, 20000);
    } finally {
      runnerHandle = null;
    }
  }
}

async function boot() {
  try {
    log.info("boot start", { service: "telegram-chess" });
    logEnvSanity(log);

    if (!cfg.TELEGRAM_BOT_TOKEN) {
      log.error("missing telegram token", { telegramTokenSet: false, guidance: "Set TELEGRAM_BOT_TOKEN in the environment." });
      process.exit(1);
    }

    const { startServer } = await import("./server.js");
    const { createBot } = await import("./bot.js");

    await connectDb(cfg.MONGODB_URI);
    await startServer();

    const bot = await createBot(cfg);
    await bot.init();

    await bot.api.setMyCommands([
      { command: "start", description: "Welcome and main menu" },
      { command: "help", description: "How to play" },
      { command: "play", description: "Open the chess Web App" },
      { command: "newgame", description: "Choose a game mode" },
      { command: "challenge", description: "Create a PvP invite" },
      { command: "games", description: "List active games" },
      { command: "history", description: "Recent completed games" },
      { command: "stats", description: "Player stats" },
      { command: "resign", description: "Resign current game" }
    ]);

    setInterval(() => {
      const m = process.memoryUsage();
      log.info("heartbeat", { rssMB: Math.round(m.rss / 1e6), heapUsedMB: Math.round(m.heapUsed / 1e6) });
    }, 60000).unref();

    await startPolling(bot);
  } catch (err) {
    log.error("boot failed", { err: safeErr(err), code: err?.code || null });
    process.exit(1);
  }
}

async function shutdown(signal) {
  shuttingDown = true;
  log.info("shutdown requested", { signal });
  try {
    if (runnerHandle) await runnerHandle.stop();
  } catch (err) {
    log.warn("runner stop failed", { err: safeErr(err) });
  }
  await closeDb();
  process.exit(0);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

boot();
