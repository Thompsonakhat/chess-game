export function createBotProfile(cfg) {
  const urlStatus = cfg.MINI_APP_URL ? "Mini App launch buttons are available." : "Mini App URL is not configured yet.";

  return [
    "Chess Game Bot is a Telegram-only chess Mini App for standard chess games, player-vs-player challenges, and player-vs-computer matches.",
    "Public commands: /start welcomes users, /help explains usage, /play opens the Web App, /newgame opens game setup, /challenge creates a PvP invite, /games lists active games, /history shows recent completed games, /stats shows player stats, and /resign resigns the current active game when applicable.",
    "Key rules: only game participants can submit moves, resign, or handle draw offers; spectators may view supported boards read-only; all moves are validated server-side with chess.js; computer moves run in this Node process; group chats should use explicit commands or shared challenge buttons.",
    urlStatus
  ].join(" ");
}
