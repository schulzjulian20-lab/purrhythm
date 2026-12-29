import { describe, expect, it } from "vitest";
import {
  BLOCK_SHAPES,
  BOARD_SIZE,
  canPlaceShape,
  canShapeFitAnywhere,
  createBlockGardenState,
  createEmptyBoard,
  generateSolvableDock,
  isGameOver,
  placePiece,
  previewPlacement,
  type BlockGardenState,
  type DockPiece,
} from "./block-garden";

const shapeById = (id: string) => {
  const s = BLOCK_SHAPES.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown shape ${id}`);
  return s;
};

const fixedRng = () => 0.25;

describe("block-garden engine", () => {
  it("erstellt ein leeres 8×8-Board mit 3 Dock-Teilen", () => {
    const state = createBlockGardenState(120, fixedRng);
    expect(state.board).toHaveLength(BOARD_SIZE);
    expect(state.board.every((r) => r.length === BOARD_SIZE && r.every((c) => c === null))).toBe(true);
    expect(state.dock).toHaveLength(3);
    expect(state.dock.every((p) => p !== null)).toBe(true);
    expect(state.bestScore).toBe(120);
    expect(state.gameOver).toBe(false);
  });

  it("verhindert Out-of-Bounds und Überlappungen", () => {
    const board = createEmptyBoard();
    const sq2 = shapeById("sq-2");
    expect(canPlaceShape(board, sq2, 0, 0)).toBe(true);
    expect(canPlaceShape(board, sq2, 7, 7)).toBe(false);
    expect(canPlaceShape(board, sq2, -1, 0)).toBe(false);

    board[1][1] = "lavender";
    expect(canPlaceShape(board, sq2, 0, 0)).toBe(false);
    expect(canPlaceShape(board, sq2, 0, 2)).toBe(true);
  });

  it("erkennt volle Reihen und Spalten gleichzeitig (Kreuzung) in Preview & Place", () => {
    const board = createEmptyBoard();
    // Fülle Reihe 3 außer Spalte 3, und Spalte 3 außer Reihe 3
    for (let i = 0; i < BOARD_SIZE; i++) {
      if (i !== 3) {
        board[3][i] = "lavender";
        board[i][3] = "rose";
      }
    }
    const dot: DockPiece = { uid: "p1", shape: shapeById("dot-1"), color: "teal" };
    const preview = previewPlacement(board, dot, 3, 3);
    expect(preview.valid).toBe(true);
    expect(preview.clearRows).toEqual([3]);
    expect(preview.clearCols).toEqual([3]);

    const state: BlockGardenState = {
      board,
      dock: [dot, { uid: "p2", shape: shapeById("dot-1"), color: "amber" }, null],
      score: 0,
      bestScore: 0,
      streak: 0,
      movesSinceClear: 0,
      gameOver: false,
    };

    const res = placePiece(state, 0, 3, 3, fixedRng);
    expect(res.placed).toBe(true);
    expect(res.clearedRows).toEqual([3]);
    expect(res.clearedCols).toEqual([3]);
    // 8 + 8 - 1 (Kreuzung nur einmal gezählt) = 15 Zellen
    expect(res.clearedCells).toHaveLength(15);
    expect(res.boardCleared).toBe(true);
    expect(res.state.board.every((r) => r.every((c) => c === null))).toBe(true);
    // 1 (Zelle) + 2*2*10*1 (2 Linien) + 150 (Full Clear Bonus) = 191
    expect(res.pointsEarned).toBe(191);
    expect(res.state.score).toBe(191);
    expect(res.state.bestScore).toBe(191);
  });

  it("erhöht den Combo-Streak bei aufeinanderfolgenden Clears", () => {
    const board = createEmptyBoard();
    for (let c = 0; c < BOARD_SIZE - 1; c++) {
      board[0][c] = "lavender";
      board[1][c] = "rose";
    }
    const dot1: DockPiece = { uid: "d1", shape: shapeById("dot-1"), color: "teal" };
    const dot2: DockPiece = { uid: "d2", shape: shapeById("dot-1"), color: "amber" };
    const state: BlockGardenState = {
      board,
      dock: [dot1, dot2, { uid: "d3", shape: shapeById("dot-1"), color: "plum" }],
      score: 0,
      bestScore: 0,
      streak: 0,
      movesSinceClear: 0,
      gameOver: false,
    };

    const r1 = placePiece(state, 0, 0, 7, fixedRng);
    expect(r1.comboCount).toBe(1);
    expect(r1.pointsEarned).toBe(11); // 1 + 10*1

    const r2 = placePiece(r1.state, 1, 1, 7, fixedRng);
    expect(r2.comboCount).toBe(2);
    expect(r2.pointsEarned).toBe(21 + 150); // 1 + 10*2 + 150 full clear
  });

  it("füllt das Dock nach dem 3. platzierten Teil automatisch wieder auf", () => {
    const d1: DockPiece = { uid: "d1", shape: shapeById("dot-1"), color: "lavender" };
    const state: BlockGardenState = {
      board: createEmptyBoard(),
      dock: [null, d1, null],
      score: 0,
      bestScore: 0,
      streak: 0,
      movesSinceClear: 0,
      gameOver: false,
    };
    const res = placePiece(state, 1, 0, 0, fixedRng);
    expect(res.placed).toBe(true);
    expect(res.state.dock.every((p) => p !== null)).toBe(true);
  });

  it("erkennt Game Over exakt, wenn kein verbleibendes Teil mehr passt", () => {
    const board = createEmptyBoard();
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        board[r][c] = "plum";
      }
    }
    // Nur eine einzelne Zelle frei → sq-2 passt nicht, dot-1 passt
    board[4][4] = null;
    const sq2: DockPiece = { uid: "s", shape: shapeById("sq-2"), color: "rose" };
    const dot: DockPiece = { uid: "d", shape: shapeById("dot-1"), color: "teal" };

    expect(canShapeFitAnywhere(board, sq2.shape)).toBe(false);
    expect(canShapeFitAnywhere(board, dot.shape)).toBe(true);
    expect(isGameOver(board, [sq2, null, null])).toBe(true);
    expect(isGameOver(board, [sq2, dot, null])).toBe(false);
  });

  it("generiert auf einem fast vollen Board mindestens ein platzierbares Teil", () => {
    const board = createEmptyBoard();
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE; c++) {
        board[r][c] = "lavender";
      }
    }
    board[2][2] = null;
    const dock = generateSolvableDock(board, fixedRng);
    expect(dock).toHaveLength(3);
    expect(dock.some((p) => canShapeFitAnywhere(board, p.shape))).toBe(true);
  });
});
