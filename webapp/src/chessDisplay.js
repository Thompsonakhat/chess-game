const unicode = {
  p: "♟", r: "♜", n: "♞", b: "♝", q: "♛", k: "♚",
  P: "♙", R: "♖", N: "♘", B: "♗", Q: "♕", K: "♔"
};

const values = { p: 1, n: 3, b: 3, r: 5, q: 9 };

export function parseFen(fen) {
  const boardPart = String(fen || "").split(" ")[0] || "8/8/8/8/8/8/8/8";
  const rows = boardPart.split("/");
  return rows.map((row) => {
    const cells = [];
    for (const ch of row) {
      if (/\d/.test(ch)) {
        for (let i = 0; i < Number(ch); i += 1) cells.push(null);
      } else {
        cells.push(ch);
      }
    }
    return cells;
  });
}

export function pieceGlyph(piece) {
  return unicode[piece] || "";
}

export function squareAt(row, col, orientation = "white") {
  const fileIndex = orientation === "white" ? col : 7 - col;
  const rankIndex = orientation === "white" ? 7 - row : row;
  return `${"abcdefgh"[fileIndex]}${rankIndex + 1}`;
}

export function pieceAt(fen, square) {
  const board = parseFen(fen);
  const file = "abcdefgh".indexOf(square[0]);
  const rank = Number(square[1]);
  if (file < 0 || !rank) return null;
  return board[8 - rank]?.[file] || null;
}

export function materialText(fen) {
  let white = 0;
  let black = 0;
  for (const row of parseFen(fen)) {
    for (const p of row) {
      if (!p) continue;
      const value = values[p.toLowerCase()] || 0;
      if (p === p.toUpperCase()) white += value;
      else black += value;
    }
  }
  if (white === black) return "Material even";
  return white > black ? `White +${white - black}` : `Black +${black - white}`;
}
