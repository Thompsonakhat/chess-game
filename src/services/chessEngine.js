import { Chess } from "chess.js";

const pieceValue = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0
};

export function createChessFromGame(game) {
  const chess = new Chess();
  const sanMoves = Array.isArray(game?.sanMoves) ? game.sanMoves : [];

  try {
    for (const san of sanMoves) chess.move(san);
    return chess;
  } catch {
    return new Chess(game?.fen || undefined);
  }
}

export function currentTurnName(chess) {
  return chess.turn() === "w" ? "white" : "black";
}

export function legalMovesForSquare(game, square) {
  const chess = createChessFromGame(game);
  return chess.moves({ square, verbose: true }).map((move) => ({
    from: move.from,
    to: move.to,
    san: move.san,
    promotion: move.promotion || "",
    captured: move.captured || ""
  }));
}

export function legalMovesForGame(game) {
  const chess = createChessFromGame(game);
  return chess.moves({ verbose: true }).map((move) => ({
    from: move.from,
    to: move.to,
    san: move.san,
    promotion: move.promotion || "",
    captured: move.captured || ""
  }));
}

export function detectOutcome(chess) {
  if (!chess.isGameOver()) return null;

  if (chess.isCheckmate()) {
    const winner = chess.turn() === "w" ? "black" : "white";
    return { result: winner === "white" ? "1-0" : "0-1", winnerColor: winner, drawReason: "", terminationReason: "checkmate" };
  }

  if (chess.isStalemate()) {
    return { result: "1/2-1/2", winnerColor: "", drawReason: "stalemate", terminationReason: "stalemate" };
  }

  if (chess.isInsufficientMaterial()) {
    return { result: "1/2-1/2", winnerColor: "", drawReason: "insufficient_material", terminationReason: "draw" };
  }

  if (typeof chess.isThreefoldRepetition === "function" && chess.isThreefoldRepetition()) {
    return { result: "1/2-1/2", winnerColor: "", drawReason: "threefold_repetition", terminationReason: "draw" };
  }

  if (typeof chess.isDrawByFiftyMoves === "function" && chess.isDrawByFiftyMoves()) {
    return { result: "1/2-1/2", winnerColor: "", drawReason: "fifty_move_rule", terminationReason: "draw" };
  }

  if (chess.isDraw()) {
    return { result: "1/2-1/2", winnerColor: "", drawReason: "draw", terminationReason: "draw" };
  }

  return { result: "1/2-1/2", winnerColor: "", drawReason: "game_over", terminationReason: "draw" };
}

function evaluate(chess, aiColor) {
  const board = chess.board();
  let score = 0;

  for (const row of board) {
    for (const piece of row) {
      if (!piece) continue;
      const value = pieceValue[piece.type] || 0;
      score += piece.color === aiColor ? value : -value;
    }
  }

  if (chess.isCheckmate()) score += chess.turn() === aiColor ? -100000 : 100000;
  if (chess.isCheck()) score += chess.turn() === aiColor ? -35 : 35;

  return score;
}

function moveScore(chess, move, aiColor) {
  const clone = new Chess(chess.fen());
  const applied = clone.move(move);
  if (!applied) return -999999;

  let score = evaluate(clone, aiColor);
  if (applied.captured) score += (pieceValue[applied.captured] || 0) * 1.5;
  if (applied.san.includes("+")) score += 40;
  if (applied.san.includes("#")) score += 100000;
  if (applied.promotion) score += pieceValue[applied.promotion] || 0;
  return score;
}

function minimax(chess, depth, alpha, beta, maximizing, aiColor, deadline) {
  if (Date.now() > deadline || depth === 0 || chess.isGameOver()) return evaluate(chess, aiColor);

  const moves = chess.moves({ verbose: true });
  if (!moves.length) return evaluate(chess, aiColor);

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      const clone = new Chess(chess.fen());
      clone.move(move);
      best = Math.max(best, minimax(clone, depth - 1, alpha, beta, false, aiColor, deadline));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    const clone = new Chess(chess.fen());
    clone.move(move);
    best = Math.min(best, minimax(clone, depth - 1, alpha, beta, true, aiColor, deadline));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseComputerMove(chess, difficulty = "medium") {
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return null;

  const aiColor = chess.turn();
  const level = ["easy", "medium", "hard"].includes(difficulty) ? difficulty : "medium";

  if (level === "easy") {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (level === "medium") {
    return moves
      .map((move) => ({ move, score: moveScore(chess, move, aiColor) + Math.random() * 25 }))
      .sort((a, b) => b.score - a.score)[0].move;
  }

  const deadline = Date.now() + 700;
  let best = moves[0];
  let bestScore = -Infinity;

  for (const move of moves) {
    const clone = new Chess(chess.fen());
    clone.move(move);
    const score = minimax(clone, 2, -Infinity, Infinity, false, aiColor, deadline);
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
    if (Date.now() > deadline) break;
  }

  return best;
}

export function boardStatus(chess) {
  if (chess.isCheckmate()) return "Checkmate";
  if (chess.isCheck()) return "Check";
  if (chess.isStalemate()) return "Stalemate";
  if (chess.isInsufficientMaterial()) return "Draw by insufficient material";
  if (typeof chess.isThreefoldRepetition === "function" && chess.isThreefoldRepetition()) return "Draw by repetition";
  if (chess.isDraw()) return "Draw";
  return "Playing";
}
