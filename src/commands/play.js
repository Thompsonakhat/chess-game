import { InlineKeyboard } from "grammy";

export function register(bot, { cfg }) {
  bot.command("play", async (ctx) => {
    if (!cfg.MINI_APP_URL) return ctx.reply("The Web App URL is not configured yet. Set WEBAPP_URL after deployment.");
    return ctx.reply("Open the chess Web App:", {
      reply_markup: new InlineKeyboard().webApp("Open Chess App", cfg.MINI_APP_URL)
    });
  });
}
