import { InlineKeyboard } from "grammy";
import { recentHistory } from "../services/chessStore.js";

export function register(bot, { cfg }) {
  bot.command("history", async (ctx) => {
    if (!ctx.from) return ctx.reply("I could not identify your Telegram user.");
    const games = await recentHistory(ctx.from.id);

    if (!games.length) return ctx.reply("No completed games yet. Start one with /newgame.");

    const lines = games.slice(0, 10).map((game, index) => `${index + 1}) ${game.gameId} - ${game.result || "completed"}, ${game.terminationReason || "game over"}, ${game.sanMoves.length} plies`);
    const kb = new InlineKeyboard();
    if (cfg.MINI_APP_URL) kb.webApp("Open History", `${cfg.MINI_APP_URL}?screen=history`);
    return ctx.reply(`Recent completed games:\n\n${lines.join("\n")}`, { reply_markup: kb });
  });
}
