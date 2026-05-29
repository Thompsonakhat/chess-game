export function register(bot) {
  bot.command("help", async (ctx) => {
    await ctx.reply([
      "Chess Game Bot commands:",
      "/start - Welcome and main menu.",
      "/play - Open the chess Web App.",
      "/newgame - Open mode selection for computer or PvP play.",
      "/challenge - Create a player-vs-player invite link.",
      "/games - List your active games.",
      "/history - Show recent completed games.",
      "/stats - Show your win/loss/draw stats.",
      "/resign - Resign your current active game.",
      "",
      "Rules are validated server-side with chess.js, including check, checkmate, stalemate, castling, en passant, promotion, repetition where supported, insufficient material, and fifty-move draw handling where supported.",
      "Only participants can move, resign, or accept draw offers. Spectators can view supported boards read-only."
    ].join("\n"));
  });
}
