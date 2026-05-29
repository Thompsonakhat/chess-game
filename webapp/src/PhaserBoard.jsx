import { useEffect, useRef } from "react";
import Phaser from "phaser";
import { parseFen, pieceGlyph, squareAt } from "./chessDisplay.js";

export function PhaserBoard({ game, selected, legalTargets, onSquare }) {
  const hostRef = useRef(null);
  const dataRef = useRef({ game, selected, legalTargets, onSquare });
  dataRef.current = { game, selected, legalTargets, onSquare };

  useEffect(() => {
    if (!hostRef.current) return undefined;

    class BoardScene extends Phaser.Scene {
      create() {
        this.draw();
        this.scale.on("resize", () => this.draw());
      }

      draw() {
        const { game: currentGame, selected: currentSelected, legalTargets: currentTargets } = dataRef.current;
        this.children.removeAll();

        const size = Math.min(this.scale.width, this.scale.height);
        const cell = size / 8;
        const board = parseFen(currentGame?.fen || "");
        const orientation = currentGame?.viewerSide === "black" ? "black" : "white";
        const legalSet = new Set(currentTargets || []);

        for (let row = 0; row < 8; row += 1) {
          for (let col = 0; col < 8; col += 1) {
            const square = squareAt(row, col, orientation);
            const file = "abcdefgh".indexOf(square[0]);
            const rank = Number(square[1]);
            const piece = board[8 - rank]?.[file] || null;
            const x = col * cell;
            const y = row * cell;
            const isLight = (row + col) % 2 === 0;
            const isSelected = currentSelected === square;
            const isHint = legalSet.has(square);

            const color = isSelected ? 0x22c55e : isHint ? 0x38bdf8 : isLight ? 0xf0d9b5 : 0xb58863;
            const rect = this.add.rectangle(x + cell / 2, y + cell / 2, cell, cell, color).setInteractive();
            rect.on("pointerdown", () => dataRef.current.onSquare?.(square));

            if (isHint) this.add.circle(x + cell / 2, y + cell / 2, Math.max(7, cell * 0.11), 0x0f172a, 0.45);
            if (piece) {
              this.add.text(x + cell / 2, y + cell / 2, pieceGlyph(piece), {
                fontFamily: "Georgia, serif",
                fontSize: `${Math.floor(cell * 0.58)}px`,
                color: piece === piece.toUpperCase() ? "#fff7ed" : "#111827",
                stroke: piece === piece.toUpperCase() ? "#111827" : "#f8fafc",
                strokeThickness: Math.max(1, Math.floor(cell * 0.02))
              }).setOrigin(0.5);
            }
          }
        }
      }
    }

    const gameInstance = new Phaser.Game({
      type: Phaser.AUTO,
      parent: hostRef.current,
      backgroundColor: "#111827",
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: hostRef.current.clientWidth,
        height: hostRef.current.clientWidth
      },
      scene: BoardScene
    });

    return () => gameInstance.destroy(true);
  }, []);

  useEffect(() => {
    const canvas = hostRef.current?.querySelector("canvas");
    if (canvas) canvas.dispatchEvent(new Event("resize"));
  }, [game?.fen, selected, legalTargets]);

  return <div ref={hostRef} className="phaser-board aspect-square w-full overflow-hidden rounded-[22px] border border-white/10 bg-slate-900 shadow-2xl" />;
}
