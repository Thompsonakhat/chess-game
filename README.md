# Chess Game Bot

A Telegram-only chess bot and Mini App built with Node.js ES modules, grammY, Express, MongoDB, chess.js, React, TailwindCSS, and Phaser 3.

## Features

- Telegram bot commands for onboarding, help, play, challenges, active games, history, stats, and resignation.
- Hosted Telegram Mini App at `/app` from the same Node service.
- Player-vs-computer games with easy, medium, and hard in-process engine levels.
- Player-vs-player challenge lobbies and join links.
- Server-side legal move validation with chess.js.
- Standard chess mechanics supported by chess.js, including legal movement, turn order, check, checkmate, stalemate, castling, en passant, promotion, insufficient material, repetition support, and draw handling.
- MongoDB persistence for users, games, moves, stats, and completed history.
- Telegram Web App initData verification for user-specific API routes.
- Mobile-first React UI with a Phaser-powered chessboard.

## Architecture

The project runs as one Node.js process.

- `src/index.js` boots the service, connects MongoDB, starts Express, and starts grammY long polling.
- `src/bot.js` wires grammY middleware, command modules, callbacks, and typed move handling.
- `src/commands/*.js` contains public Telegram commands.
- `src/server.js` serves `/app` and exposes secure chess API routes.
- `src/services/chessStore.js` owns game persistence and lifecycle operations.
- `src/services/chessEngine.js` wraps chess.js and the in-process computer opponent.
- `webapp/` contains the React, TailwindCSS, and Phaser Mini App.

## Setup

Prerequisites:

1. Node.js 18 or newer.
2. A Telegram bot token from BotFather.
3. MongoDB for production persistence.

Install and build:

bash
npm run build


Run locally:

bash
cp .env.sample .env
npm run build:webapp
npm start


Development:

bash
npm run dev
npm run dev:webapp


## Environment variables

- `TELEGRAM_BOT_TOKEN`: Required. Telegram bot token used by grammY.
- `MONGODB_URI`: Required for production persistence. If missing locally, the bot logs a warning and uses an in-memory fallback.
- `WEBAPP_URL`: Optional but recommended after deployment. Base public URL used for Telegram Web App buttons.
- `PORT`: Optional. Defaults to `3000`.
- `RENDER_EXTERNAL_URL`: Optional Render-provided public URL fallback.
- `PUBLIC_BASE_URL`: Optional CookMyBots-synced public URL fallback.

No OpenAI, AI gateway, Discord, X, WhatsApp, or other platform environment variables are used.

## Commands

- `/start`: Welcome message and main menu.
- `/help`: Lists commands and rules.
- `/play`: Opens the chess Web App.
- `/newgame`: Opens game mode selection.
- `/challenge`: Creates a PvP invite.
- `/games`: Lists active games.
- `/history`: Shows recent completed games.
- `/stats`: Shows player stats.
- `/resign`: Resigns the current active game when one is available.

Typed coordinate moves such as `e2e4` or `e7 e8 q` are accepted when a single active game is waiting for the user.

## Gameplay flows

Computer game:

1. Open `/play` or `/newgame`.
2. Choose difficulty and color.
3. Submit moves on the board.
4. The server validates the move and computes the computer reply in-process.

PvP challenge:

1. Use `/challenge` or the New Game screen.
2. Share the invite link or Telegram message.
3. Another Telegram user joins.
4. Only the two participants can mutate the game.

Draws and resignation:

- Draw offers and acceptance are available from the board screen.
- Resignation is available in the Web App and through `/resign`.

## Database

Collections:

- `users`: Telegram profile and last seen metadata.
- `games`: Active, pending, and completed game state.
- `moves`: Per-ply move records with SAN, LAN, FEN before/after, actor, and source.
- `stats`: Win/loss/draw totals per Telegram user.

Indexes are created for application fields only. The code never creates or modifies an `_id` index.

MongoDB update safety:

- `createdAt` is only written through `$setOnInsert` for upserts.
- `updatedAt` is written through `$set`.
- `_id` and `createdAt` are removed before mutable `$set` updates.

## API security

All `/api/*` user routes verify Telegram Web App initData using the bot token. Raw initData is never logged. Participant-only mutations are enforced for moves, resignations, and draw actions.

## Deployment

On Render or a similar host:

1. Set `TELEGRAM_BOT_TOKEN`.
2. Set `MONGODB_URI`.
3. Set `WEBAPP_URL` to the deployed public service URL if your platform does not provide `RENDER_EXTERNAL_URL`.
4. Use `npm run build` as the build command.
5. Use `npm start` as the start command.

The service listens on `process.env.PORT` and serves the Mini App at `/app`.

## Troubleshooting

- Missing token: startup exits with a clear `TELEGRAM_BOT_TOKEN` message.
- Web App button opens localhost in production: set `WEBAPP_URL` or confirm `RENDER_EXTERNAL_URL` is present.
- Mini App says Telegram verification failed: open it from Telegram, not a normal browser tab.
- Games disappear after restart: configure `MONGODB_URI`; in-memory fallback is local-only.
- Polling conflict 409: the runner logs the conflict and retries with backoff.

## Extending

Add new bot commands under `src/commands/`. The loader imports command files automatically. Add new gameplay services under `src/services/` and keep Telegram/UI code separate from chess rule logic.
