import crypto from "node:crypto";
import { Chess } from "chess.js";
import { getDb, mutableCopy } from "../lib/db.js";
import { log, safeErr } from "../lib/log.js";
import { boardStatus, chooseComputerMove, createChessFromGame, currentTurnName, detectOutcome, legalMovesForGame } from "./chessEngine.js";

const mem = {
  users: new Map(),
  games: new Map(),
  moves: [],
  stats: new Map()
};

function id(prefix) {
  return `${prefix}_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
}

function now() {
  return new Date();
}

function userId(value) {
  return String(value || "");
}

function sanitizeGameId(value) {
  const v = String(value || "").trim();
  return /^[a-zA-Z0-9_-]{6,64}$/.test(v) ? v : "";
}

function resultWinnerUser(game) {
  if (game.winnerColor === "white") return game.whiteUserId;
  if (game.winnerColor === "black") return game.blackUserId;
  return "";
}

function isHuman(value) {
  return value && value !== "computer";
}

async function insertMove(move) {
  const db = getDb();
  const doc = { ...move, createdAt: now() };

  if (!db) {
    mem.moves.push(doc);
    return;
  }

  try {
    await db.collection("moves").insertOne(doc);
  } catch (err) {
    log.error("mongodb write failed", { collection: "moves", operation: "insertOne", err: safeErr(err) });
  }
}

async function saveGame(game) {
  const db = getDb();
  const clean = mutableCopy(game);

  if (!db) {
    const existing = mem.games.get(game.gameId);
    mem.games.set(game.gameId, {
      ...(existing || {}),
      ...clean,
      createdAt: existing?.createdAt || game.createdAt || now(),
      updatedAt: now()
    });
    return mem.games.get(game.gameId);
  }

  try {
    await db.collection("games").updateOne(
      { gameId: game.gameId },
      {
        $setOnInsert: { createdAt: game.createdAt || now() },
        $set: { ...clean, updatedAt: now() }
      },
      { upsert: true }
    );
    return await db.collection("games").findOne({ gameId: game.gameId });
  } catch (err) {
    log.error("mongodb write failed", { collection: "games", operation: "updateOne", err: safeErr(err) });
    throw err;
  }
}

async function getGameRaw(gameId) {
  const safeId = sanitizeGameId(gameId);
  if (!safeId) return null;

  const db = getDb();
  if (!db) return mem.games.get(safeId) || null;

  try {
    return await db.collection("games").findOne({ gameId: safeId });
  } catch (err) {
    log.error("mongodb read failed", { collection: "games", operation: "findOne", err: safeErr(err) });
    return null;
  }
}

async function updateStatsForCompletion(game) {
  const players = [game.whiteUserId, game.blackUserId].filter(isHuman);
  const winner = resultWinnerUser(game);
  const db = getDb();

  for (const player of players) {
    const inc = {
      gamesPlayed: 1,
      wins: winner === player ? 1 : 0,
      losses: winner && winner !== player ? 1 : 0,
      draws: !winner ? 1 : 0
    };

    if (!db) {
      const current = mem.stats.get(player) || { telegramUserId: player, gamesPlayed: 0, wins: 0, losses: 0, draws: 0, };
      mem.stats.set(player, { ...current, ...Object.fromEntries(Object.entries(inc).map(([k, v]) => [k, (current[k] || 0) + v])), updatedAt: now() });
      continue;
    }

    try {
      await db.collection("stats").updateOne(
        { telegramUserId: player },
        {
          $setOnInsert: { createdAt: now() },
          $set: { telegramUserId: player, updatedAt: now() },
          $inc: inc
        },
        { upsert: true }
      );
    } catch (err) {
      log.error("mongodb write failed", { collection: "stats", operation: "updateOne", err: safeErr(err) });
    }
  }
}

function applyOutcome(game, chess, explicitOutcome = null) {
  const outcome = explicitOutcome || detectOutcome(chess);
  game.fen = chess.fen();
  game.currentTurn = currentTurnName(chess);
  game.pgn = formatPgn(game.sanMoves || []);
  game.boardStatus = boardStatus(chess);

  if (!outcome) return game;

  game.status = "completed";
  game.endedAt = now();
  game.result = outcome.result;
  game.winnerColor = outcome.winnerColor || "";
  game.winnerUserId = resultWinnerUser(game);
  game.drawReason = outcome.drawReason || "";
  game.terminationReason = outcome.terminationReason || "game_over";
  return game;
}

function appendMoveDoc(game, move, actorUserId, source, fenBefore, fenAfter) {
  const ply = (game.sanMoves || []).length;
  return insertMove({
    gameId: game.gameId,
    ply,
    moveNumber: Math.ceil(ply / 2),
    userId: actorUserId,
    source,
    from: move.from,
    to: move.to,
    promotion: move.promotion || "",
    san: move.san,
    lan: `${move.from}${move.to}${move.promotion || ""}`,
    fenBefore,
    fenAfter,
    capturedPiece: move.captured || "",
    isCheck: move.san.includes("+"),
    isCheckmate: move.san.includes("#")
  });
}

function formatPgn(sanMoves) {
  const out = [];
  for (let i = 0; i < sanMoves.length; i += 2) {
    out.push(`${Math.floor(i / 2) + 1}. ${sanMoves[i]}${sanMoves[i + 1] ? ` ${sanMoves[i + 1]}` : ""}`);
  }
  return out.join(" ");
}

function sideForUser(game, telegramUserId) {
  const id = userId(telegramUserId);
  if (game.whiteUserId === id) return "white";
  if (game.blackUserId === id) return "black";
  return "";
}

function publicGame(game, viewerId = "") {
  if (!game) return null;
  const viewerSide = sideForUser(game, viewerId);
  const legalMoves = viewerSide && game.status === "active" && game.currentTurn === viewerSide ? legalMovesForGame(game) : [];

  return {
    gameId: game.gameId,
    mode: game.mode,
    status: game.status,
    whiteUserId: game.whiteUserId,
    blackUserId: game.blackUserId,
    viewerSide,
    currentTurn: game.currentTurn,
    fen: game.fen,
    pgn: game.pgn || "",
    sanMoves: game.sanMoves || [],
    result: game.result || "",
    winnerUserId: game.winnerUserId || "",
    winnerColor: game.winnerColor || "",
    drawReason: game.drawReason || "",
    terminationReason: game.terminationReason || "",
    difficulty: game.difficulty || "",
    boardStatus: game.boardStatus || "Playing",
    legalMoves,
    drawOfferByUserId: game.drawOfferByUserId || "",
    updatedAt: game.updatedAt,
    endedAt: game.endedAt
  };
}

export async function upsertUser(profile) {
  const db = getDb();
  const telegramUserId = userId(profile.telegramUserId || profile.id);
  if (!telegramUserId) return null;

  const doc = mutableCopy({
    telegramUserId,
    username: profile.username || "",
    displayName: profile.displayName || [profile.first_name, profile.last_name].filter(Boolean).join(" ") || "Player",
    languageCode: profile.languageCode || profile.language_code || "",
    lastSeenAt: now()
  });

  if (!db) {
    const existing = mem.users.get(telegramUserId);
    mem.users.set(telegramUserId, { ...(existing || {}), ...doc, createdAt: existing?.createdAt || now(), updatedAt: now() });
    return mem.users.get(telegramUserId);
  }

  try {
    await db.collection("users").updateOne(
      { telegramUserId },
      {
        $setOnInsert: { createdAt: now() },
        $set: { ...doc, updatedAt: now() }
      },
      { upsert: true }
    );
    return await db.collection("users").findOne({ telegramUserId });
  } catch (err) {
    log.error("mongodb write failed", { collection: "users", operation: "updateOne", err: safeErr(err) });
    return null;
  }
}

export async function createComputerGame(telegramUserId, { color = "white", difficulty = "medium" } = {}) {
  const playerId = userId(telegramUserId);
  const chess = new Chess();
  const userColor = color === "black" ? "black" : color === "random" ? (Math.random() > 0.5 ? "white" : "black") : "white";

  const game = {
    gameId: id("game"),
    mode: "computer",
    status: "active",
    whiteUserId: userColor === "white" ? playerId : "computer",
    blackUserId: userColor === "black" ? playerId : "computer",
    createdByUserId: playerId,
    initialFen: chess.fen(),
    fen: chess.fen(),
    sanMoves: [],
    pgn: "",
    currentTurn: "white",
    difficulty: ["easy", "medium", "hard"].includes(difficulty) ? difficulty : "medium",
    timeControl: { type: "none" },
    boardStatus: "Playing",
    version: 1,
    updatedAt: now()
  };

  if (userColor === "black") {
    const move = chooseComputerMove(chess, game.difficulty);
    if (move) {
      const before = chess.fen();
      const applied = chess.move(move);
      game.sanMoves.push(applied.san);
      applyOutcome(game, chess);
      await appendMoveDoc(game, applied, "computer", "computer", before, chess.fen());
    }
  }

  return publicGame(await saveGame(game), playerId);
}

export async function createChallenge(telegramUserId) {
  const playerId = userId(telegramUserId);
  const chess = new Chess();

  const game = {
    gameId: id("game"),
    mode: "pvp",
    status: "pending",
    whiteUserId: playerId,
    blackUserId: "",
    createdByUserId: playerId,
    initialFen: chess.fen(),
    fen: chess.fen(),
    sanMoves: [],
    pgn: "",
    currentTurn: "white",
    timeControl: { type: "none" },
    boardStatus: "Waiting for opponent",
    version: 1,
    updatedAt: now()
  };

  return publicGame(await saveGame(game), playerId);
}

export async function joinChallenge(gameId, telegramUserId) {
  const playerId = userId(telegramUserId);
  const game = await getGameRaw(gameId);
  if (!game) throw new Error("Challenge not found.");
  if (game.status !== "pending") throw new Error("This challenge is no longer open.");
  if (game.createdByUserId === playerId) throw new Error("You cannot join your own challenge.");

  game.blackUserId = playerId;
  game.status = "active";
  game.boardStatus = "Playing";
  game.updatedAt = now();
  game.version = (game.version || 1) + 1;

  return publicGame(await saveGame(game), playerId);
}

export async function getGame(gameId, viewerId = "") {
  return publicGame(await getGameRaw(gameId), viewerId);
}

export async function listActiveGames(telegramUserId) {
  const idValue = userId(telegramUserId);
  const db = getDb();

  if (!db) {
    return [...mem.games.values()]
      .filter((g) => ["active", "pending"].includes(g.status) && (g.whiteUserId === idValue || g.blackUserId === idValue || g.createdByUserId === idValue))
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map((g) => publicGame(g, idValue));
  }

  try {
    const rows = await db.collection("games").find({
      status: { $in: ["active", "pending"] },
      $or: [{ whiteUserId: idValue }, { blackUserId: idValue }, { createdByUserId: idValue }]
    }).sort({ updatedAt: -1 }).limit(20).toArray();
    return rows.map((g) => publicGame(g, idValue));
  } catch (err) {
    log.error("mongodb read failed", { collection: "games", operation: "find active", err: safeErr(err) });
    return [];
  }
}

export async function recentHistory(telegramUserId) {
  const idValue = userId(telegramUserId);
  const db = getDb();

  if (!db) {
    return [...mem.games.values()]
      .filter((g) => g.status === "completed" && (g.whiteUserId === idValue || g.blackUserId === idValue))
      .sort((a, b) => new Date(b.endedAt || b.updatedAt) - new Date(a.endedAt || a.updatedAt))
      .slice(0, 20)
      .map((g) => publicGame(g, idValue));
  }

  try {
    const rows = await db.collection("games").find({
      status: "completed",
      $or: [{ whiteUserId: idValue }, { blackUserId: idValue }]
    }).sort({ endedAt: -1, updatedAt: -1 }).limit(20).toArray();
    return rows.map((g) => publicGame(g, idValue));
  } catch (err) {
    log.error("mongodb read failed", { collection: "games", operation: "find history", err: safeErr(err) });
    return [];
  }
}

export async function getStats(telegramUserId) {
  const idValue = userId(telegramUserId);
  const db = getDb();

  if (!db) {
    return mem.stats.get(idValue) || { telegramUserId: idValue, gamesPlayed: 0, wins: 0, losses: 0, draws: 0 };
  }

  try {
    return await db.collection("stats").findOne({ telegramUserId: idValue }) || { telegramUserId: idValue, gamesPlayed: 0, wins: 0, losses: 0, draws: 0 };
  } catch (err) {
    log.error("mongodb read failed", { collection: "stats", operation: "findOne", err: safeErr(err) });
    return { telegramUserId: idValue, gamesPlayed: 0, wins: 0, losses: 0, draws: 0 };
  }
}

export async function makeMove(gameId, telegramUserId, { from, to, promotion = "q" } = {}) {
  const playerId = userId(telegramUserId);
  const game = await getGameRaw(gameId);
  if (!game) throw new Error("Game not found.");
  if (game.status !== "active") throw new Error("This game is not active.");

  const side = sideForUser(game, playerId);
  if (!side) throw new Error("Only participants can move in this game.");
  if (game.currentTurn !== side) throw new Error("It is not your turn.");

  const chess = createChessFromGame(game);
  const before = chess.fen();
  const move = chess.move({ from: String(from || "").toLowerCase(), to: String(to || "").toLowerCase(), promotion: String(promotion || "q").toLowerCase() });
  if (!move) throw new Error("Illegal move.");

  game.sanMoves = [...(game.sanMoves || []), move.san];
  game.drawOfferByUserId = "";
  await appendMoveDoc(game, move, playerId, "webapp", before, chess.fen());
  applyOutcome(game, chess);

  if (game.status === "active" && game.mode === "computer") {
    const computerMove = chooseComputerMove(chess, game.difficulty);
    if (computerMove) {
      const computerBefore = chess.fen();
      const applied = chess.move(computerMove);
      game.sanMoves.push(applied.san);
      await appendMoveDoc(game, applied, "computer", "computer", computerBefore, chess.fen());
      applyOutcome(game, chess);
    }
  }

  game.version = (game.version || 1) + 1;
  const saved = await saveGame(game);
  if (saved.status === "completed") await updateStatsForCompletion(saved);
  return publicGame(saved, playerId);
}

export async function resignGame(gameId, telegramUserId) {
  const playerId = userId(telegramUserId);
  const game = await getGameRaw(gameId);
  if (!game) throw new Error("Game not found.");
  if (game.status !== "active") throw new Error("This game is not active.");

  const side = sideForUser(game, playerId);
  if (!side) throw new Error("Only participants can resign.");

  game.status = "completed";
  game.endedAt = now();
  game.terminationReason = "resignation";
  game.winnerColor = side === "white" ? "black" : "white";
  game.result = game.winnerColor === "white" ? "1-0" : "0-1";
  game.winnerUserId = resultWinnerUser(game);
  game.boardStatus = "Resigned";
  game.version = (game.version || 1) + 1;

  const saved = await saveGame(game);
  await updateStatsForCompletion(saved);
  return publicGame(saved, playerId);
}

export async function resignCurrentGame(telegramUserId) {
  const games = await listActiveGames(telegramUserId);
  const active = games.find((game) => game.status === "active" && game.viewerSide);
  if (!active) throw new Error("No active game found to resign.");
  return resignGame(active.gameId, telegramUserId);
}

export async function offerDraw(gameId, telegramUserId) {
  const playerId = userId(telegramUserId);
  const game = await getGameRaw(gameId);
  if (!game) throw new Error("Game not found.");
  if (game.status !== "active") throw new Error("This game is not active.");
  if (!sideForUser(game, playerId)) throw new Error("Only participants can offer a draw.");

  game.drawOfferByUserId = playerId;
  game.version = (game.version || 1) + 1;
  return publicGame(await saveGame(game), playerId);
}

export async function acceptDraw(gameId, telegramUserId) {
  const playerId = userId(telegramUserId);
  const game = await getGameRaw(gameId);
  if (!game) throw new Error("Game not found.");
  if (game.status !== "active") throw new Error("This game is not active.");
  if (!sideForUser(game, playerId)) throw new Error("Only participants can accept a draw.");
  if (!game.drawOfferByUserId || game.drawOfferByUserId === playerId) throw new Error("There is no opponent draw offer to accept.");

  game.status = "completed";
  game.endedAt = now();
  game.result = "1/2-1/2";
  game.winnerColor = "";
  game.winnerUserId = "";
  game.drawReason = "agreement";
  game.terminationReason = "draw_agreement";
  game.boardStatus = "Draw agreed";
  game.version = (game.version || 1) + 1;

  const saved = await saveGame(game);
  await updateStatsForCompletion(saved);
  return publicGame(saved, playerId);
}
