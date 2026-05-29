import { InlineKeyboard } from "grammy";
import { createChallenge, upsertUser } from "../services/chessStore.js";

export function register(bot, { cfg }) {
  bot.command("challenge", async (ctx) => {
    if (!ctx.from) return ctx.reply("I could not identify your Telegram user.");

    await upsertUser({ telegramUserId: ctx.from.id, username: ctx.from.username, first_name: ctx.from.first_name, last_name: ctx.from.last_name });
    const game = await createChallenge(ctx.from.id);
    const inviteUrl = `${cfg.MINI_APP_URL}?challenge=${encodeURIComponent(game.gameId)}`;

    const kb = new InlineKeyboard();
    if (cfg.MINI_APP_URL) kb.webApp("Join Challenge", inviteUrl);

    await ctx.reply(
      `Challenge created. Share this message with an opponent.\n\nGame: ${game.gameId}\n${cfg.MINI_APP_URL ? "Tap Join Challenge to open the board." : "Set WEBAPP_URL after deployment so players can join from Telegram."}`,
      { reply_markup: kb }
    );
  });
}
