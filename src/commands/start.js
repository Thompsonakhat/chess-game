import { InlineKeyboard } from "grammy";
import { upsertUser } from "../services/chessStore.js";

function mainKeyboard(cfg) {
  const kb = new InlineKeyboard();
  if (cfg.MINI_APP_URL) kb.webApp("Open Chess App", cfg.MINI_APP_URL).row();
  kb.text("Create Challenge", "challenge:create").row();
  kb.text("My Games", "games:list").text("Stats", "stats:show");
  return kb;
}

export function register(bot, { cfg }) {
  bot.command("start", async (ctx) => {
    if (ctx.from) {
      await upsertUser({
        telegramUserId: ctx.from.id,
        username: ctx.from.username,
        first_name: ctx.from.first_name,
        last_name: ctx.from.last_name,
        language_code: ctx.from.language_code
      });
    }

    const setupLine = cfg.MINI_APP_URL.includes("localhost")
      ? "Mini App URL is using a local fallback. Set WEBAPP_URL after deployment for Telegram launch buttons."
      : "Tap Open Chess App to play.";

    await ctx.reply(
      `Welcome to Chess Game Bot.\n\nPlay standard chess against another Telegram user or the in-process computer opponent.\n\nCommands: /play, /newgame, /challenge, /games, /history, /stats, /resign, /help\n\n${setupLine}`,
      { reply_markup: mainKeyboard(cfg) }
    );
  });
}
