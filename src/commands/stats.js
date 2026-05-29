import { InlineKeyboard } from "grammy";
import { getStats } from "../services/chessStore.js";

export function register(bot, { cfg }) {
  bot.command("stats", async (ctx) => {
    if (!ctx.from) return ctx.reply("I could not identify your Telegram user.");
    const stats = await getStats(ctx.from.id);
    const kb = new InlineKeyboard();
    if (cfg.MINI_APP_URL) kb.webApp("Open Stats", `${cfg.MINI_APP_URL}?screen=stats`);

    await ctx.reply([
      "Your chess stats:",
      `Games: ${stats.gamesPlayed || 0}`,
      `Wins: ${stats.wins || 0}`,
      `Losses: ${stats.losses || 0}`,
      `Draws: ${stats.draws || 0}`
    ].join("\n"), { reply_markup: kb });
  });
}
