# Chess Game Bot Documentation

## What it does

Chess Game Bot is a Telegram-only chess bot with a hosted Telegram Mini App. Users can play standard chess against another Telegram user or against an in-process computer opponent. The bot, HTTP server, Web App hosting, API routes, MongoDB access, and computer chess logic all run in one Node.js service.

## Public commands

### /start

Usage: `/start`

Shows the welcome message, main menu, and Web App button when the app URL is configured.

### /help

Usage: `/help`

Lists commands, gameplay rules, and participant-only move restrictions.

### /play

Usage: `/play`

Opens the chess Web App at `/app`.

### /newgame

Usage: `/newgame`

Opens game setup for computer games or PvP challenges.

### /challenge

Usage: `/challenge`

Creates a player-vs-player invite. Share the generated button or link with another Telegram user.

### /games

Usage: `/games`

Lists active and pending games for the current Telegram user.

### /history

Usage: `/history`

Shows recent completed games with result and move count.

### /stats

Usage: `/stats`

Shows player totals for games, wins, losses, and draws.

### /resign

Usage: `/resign`

Resigns the current active game when one is available.

## Web App screens

- Home/Dashboard: Continue games, start new games, open history, stats, or help.
- New Game: Select computer difficulty and color or create a PvP challenge.
- PvP Lobby/Invite: Copy or join a challenge link.
- Active Game Board: Phaser chessboard, legal move hints, turn status, material indicator, move list, promotion selector, draw, and resign controls.
- Game Over Summary: Result, reason, and play-again action.
- Recent Games: Completed game list.
- Stats: Win/loss/draw totals.
- Help: Basic gameplay guidance.

## Gameplay rules

The server validates every move with chess.js. It enforces legal movement, turn order, check validation, checkmate, stalemate, castling, en passant, pawn promotion, draw by insufficient material, draw by repetition where supported, fifty-move rule where supported, resignation, and draw offers.

Only participants can move, resign, offer draws, or accept draws. Spectators may view supported boards read-only.

## Environment variables

- `TELEGRAM_BOT_TOKEN`: Required for Telegram polling.
- `MONGODB_URI`: Required for production persistence.
- `WEBAPP_URL`: Optional public base URL for Telegram launch buttons.
- `PORT`: Optional server port. Defaults to `3000`.
- `RENDER_EXTERNAL_URL`: Optional public URL fallback.
- `PUBLIC_BASE_URL`: Optional public URL fallback.
- `NODE_ENV`: Optional runtime label.

No AI gateway, OpenAI, Discord, X, WhatsApp, or other platform configuration is required.

## Local development

1. Copy `.env.sample` to `.env`.
2. Set `TELEGRAM_BOT_TOKEN`.
3. Set `MONGODB_URI` if you want persistence locally.
4. Run `npm run build:webapp`.
5. Run `npm start`.

For Web App-only development, run `npm run dev:webapp`.

## Deployment notes

Use one web service. Build with `npm run build` and start with `npm start`. The HTTP server listens on `PORT` and serves the Mini App at `/app`.

The bot uses long polling with @grammyjs/runner. On startup it clears webhooks with `drop_pending_updates`. Polling conflicts are logged and retried with exponential backoff.

## Troubleshooting

If the bot exits on boot, check that `TELEGRAM_BOT_TOKEN` is set.

If the Web App button opens a local URL after deployment, set `WEBAPP_URL` to your public service URL.

If the Mini App reports Telegram verification failure, open the app from Telegram so initData is available.

If games are lost after restart, configure `MONGODB_URI`. The in-memory fallback is only for local development.

If a move is rejected, confirm it is your turn, you are one of the participants, and the move is legal in the current position.

## Debug logging

Startup logs print only safe booleans, such as whether token, MongoDB URI, Web App URL, and port are configured. MongoDB failures include collection and operation names. API route failures include route names and safe error messages. Secrets, tokens, authorization headers, and raw Telegram initData are never logged.
