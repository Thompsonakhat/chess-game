import { resignCurrentGame } from "../services/chessStore.js";

export function register(bot) {
  bot.command("resign", async (ctx) => {
    if (!ctx.from) return ctx.reply("I could not identify your Telegram user.");

    try {
      const game = await resignCurrentGame(ctx.from.id);
      await ctx.reply(`You resigned game ${game.gameId}. Result: ${game.result}.`);
    } catch (err) {
      await ctx.reply(err?.message || "No active game found to resign.");
    }
  });
}
