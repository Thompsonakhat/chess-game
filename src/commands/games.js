import { InlineKeyboard } from "grammy";
import { listActiveGames } from "../services/chessStore.js";

export function register(bot, { cfg }) {
  bot.command("games", async (ctx) => {
    if (!ctx.from) return ctx.reply("I could not identify your Telegram user.");
    const games = await listActiveGames(ctx.from.id);

    if (!games.length) {
      const kb = new InlineKeyboard();
      if (cfg.MINI_APP_URL) kb.webApp("Start a Game", `${cfg.MINI_APP_URL}?screen=new`);
      return ctx.reply("You have no active games yet.", { reply_markup: kb });
    }

    const lines = games.slice(0, 10).map((game, index) => {
      const opponent = game.mode === "computer" ? `Computer ${game.difficulty}` : "Telegram player";
      return `${index + 1}) ${game.gameId} - ${game.status}, ${game.viewerSide || "spectator"}, turn: ${game.currentTurn}, vs ${opponent}`;
    });

    const kb = new InlineKeyboard();
    if (cfg.MINI_APP_URL) kb.webApp("Open Games", `${cfg.MINI_APP_URL}?screen=games`);
    return ctx.reply(`Your active games:\n\n${lines.join("\n")}`, { reply_markup: kb });
  });
}
