import { Bot, InlineKeyboard } from "grammy";
import { registerCommands } from "./commands/loader.js";
import { log, safeErr } from "./lib/log.js";
import { createBotProfile } from "./lib/botProfile.js";
import { createChallenge, getStats, listActiveGames, makeMove, upsertUser } from "./services/chessStore.js";

function appButton(cfg, label = "Open Chess App", path = "") {
  if (!cfg.MINI_APP_URL) return null;
  return new InlineKeyboard().webApp(label, `${cfg.MINI_APP_URL}${path}`);
}

function shouldHandleTextMove(ctx) {
  if (ctx.chat?.type === "private") return true;
  const text = ctx.message?.text || "";
  const username = ctx.me?.username || ctx.botInfo?.username || "";
  if (!username) return false;
  return text.toLowerCase().includes(`@${username.toLowerCase()}`) || Boolean(ctx.message?.reply_to_message?.from?.is_bot);
}

function parseMoveText(text, botUsername = "") {
  let raw = String(text || "").trim();
  if (botUsername) raw = raw.replace(new RegExp(`@${botUsername}\\b`, "ig"), "").trim();
  const match = raw.match(/^([a-h][1-8])\s*[-x ]?\s*([a-h][1-8])\s*([qrbnQRBN])?$/);
  if (!match) return null;
  return { from: match[1].toLowerCase(), to: match[2].toLowerCase(), promotion: (match[3] || "q").toLowerCase() };
}

async function registerCallbacks(bot, cfg) {
  bot.callbackQuery("challenge:create", async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!ctx.from) return;
    await upsertUser({ telegramUserId: ctx.from.id, username: ctx.from.username, first_name: ctx.from.first_name, last_name: ctx.from.last_name });
    const game = await createChallenge(ctx.from.id);
    const url = `${cfg.MINI_APP_URL}?challenge=${encodeURIComponent(game.gameId)}`;
    const kb = cfg.MINI_APP_URL ? new InlineKeyboard().webApp("Join Challenge", url) : undefined;
    await ctx.reply(`Challenge created. Game: ${game.gameId}`, { reply_markup: kb });
  });

  bot.callbackQuery("games:list", async (ctx) => {
    await ctx.answerCallbackQuery();
    const games = await listActiveGames(ctx.from.id);
    if (!games.length) return ctx.reply("You have no active games.");
    return ctx.reply(games.slice(0, 8).map((g, i) => `${i + 1}) ${g.gameId} - ${g.status}, turn: ${g.currentTurn}`).join("\n"));
  });

  bot.callbackQuery("stats:show", async (ctx) => {
    await ctx.answerCallbackQuery();
    const stats = await getStats(ctx.from.id);
    return ctx.reply(`Games: ${stats.gamesPlayed || 0}\nWins: ${stats.wins || 0}\nLosses: ${stats.losses || 0}\nDraws: ${stats.draws || 0}`);
  });
}

export async function createBot(cfg) {
  const bot = new Bot(cfg.TELEGRAM_BOT_TOKEN);
  const botProfile = createBotProfile(cfg);

  bot.use(async (ctx, next) => {
    try {
      await next();
    } catch (err) {
      log.error("telegram handler failed", { updateId: ctx.update?.update_id, err: safeErr(err) });
      try {
        await ctx.reply("Something went wrong. Please try again.");
      } catch {}
    }
  });

  await registerCommands(bot, { cfg, botProfile });
  await registerCallbacks(bot, cfg);

  bot.on("message:text", async (ctx, next) => {
    const text = ctx.message?.text || "";
    if (text.startsWith("/")) return next();
    if (!shouldHandleTextMove(ctx)) return next();

    const move = parseMoveText(text, ctx.me?.username || ctx.botInfo?.username || "");
    if (!move) return next();

    const games = await listActiveGames(ctx.from.id);
    const active = games.find((g) => g.status === "active" && g.viewerSide && g.currentTurn === g.viewerSide);
    if (!active) return ctx.reply("No active game is waiting for your move. Open /games to choose a board.");

    try {
      const game = await makeMove(active.gameId, ctx.from.id, move);
      const kb = appButton(cfg, "Open Board", `?game=${encodeURIComponent(game.gameId)}`);
      await ctx.reply(`Move accepted in ${game.gameId}. Status: ${game.boardStatus}. Turn: ${game.currentTurn}.`, { reply_markup: kb || undefined });
    } catch (err) {
      await ctx.reply(safeErr(err));
    }
  });

  bot.catch((err) => {
    log.error("telegram bot catch", { err: safeErr(err.error || err) });
  });

  bot.botProfile = botProfile;
  return bot;
}
