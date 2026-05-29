import { InlineKeyboard } from "grammy";

export function register(bot, { cfg }) {
  bot.command("newgame", async (ctx) => {
    const kb = new InlineKeyboard();
    if (cfg.MINI_APP_URL) kb.webApp("Choose Mode in Web App", `${cfg.MINI_APP_URL}?screen=new`).row();
    kb.text("Create PvP Challenge", "challenge:create");

    await ctx.reply("Choose a chess mode. You can play the computer on easy, medium, or hard, or create a PvP challenge invite.", { reply_markup: kb });
  });
}
