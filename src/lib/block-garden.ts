/**
 * Reine Spiellogik für „Blockgarten“ (8×8-Grid, 3er-Dock, Reihen-/Spalten-Clears,
 * Combo-Streak-Scoring, fairer lösbarer Generator, exakte Game-Over-Erkennung).
 */

export const BOARD_SIZE = 8;

export type BlockColor = "lavender" | "rose" | "teal" | "amber" | "plum";

export interface BlockShape {
  id: string;
  /** Relative Koordinaten [row, col] ab (0,0). */
  cells: ReadonlyArray<readonly [number, number]>;
  rows: number;
  cols: number;
  weight: number;
}

export interface DockPiece {
  uid: string;
  shape: BlockShape;
  color: BlockColor;
}

export type BoardCell = BlockColor | null;
export type Board = BoardCell[][];

export interface PlacementPreview {
  valid: boolean;
  /** Zielzellen auf dem Board, falls valid. */
  cells: Array<[number, number]>;
  /** Indizes der Reihen, die durch dieses Ablegen voll würden. */
  clearRows: number[];
  /** Indizes der Spalten, die durch dieses Ablegen voll würden. */
  clearCols: number[];
}

export interface PlacementResult {
  placed: boolean;
  state: BlockGardenState;
  clearedRows: number[];
  clearedCols: number[];
  clearedCells: Array<[number, number]>;
  pointsEarned: number;
  comboCount: number;
  boardCleared: boolean;
}

export interface BlockGardenState {
  board: Board;
  dock: Array<DockPiece | null>;
  score: number;
  bestScore: number;
  streak: number;
  movesSinceClear: number;
  gameOver: boolean;
}

const COLORS: readonly BlockColor[] = ["lavender", "rose", "teal", "amber", "plum"];

function makeShape(id: string, cells: ReadonlyArray<readonly [number, number]>, weight = 1): BlockShape {
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of cells) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return { id, cells, rows: maxR + 1, cols: maxC + 1, weight };
}

export const BLOCK_SHAPES: readonly BlockShape[] = [
  makeShape("dot-1", [[0, 0]], 1.0),
  makeShape("bar-2h", [[0, 0], [0, 1]], 1.4),
  makeShape("bar-2v", [[0, 0], [1, 0]], 1.4),
  makeShape("bar-3h", [[0, 0], [0, 1], [0, 2]], 1.5),
  makeShape("bar-3v", [[0, 0], [1, 0], [2, 0]], 1.5),
  makeShape("bar-4h", [[0, 0], [0, 1], [0, 2], [0, 3]], 1.1),
  makeShape("bar-4v", [[0, 0], [1, 0], [2, 0], [3, 0]], 1.1),
  makeShape("bar-5h", [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], 0.7),
  makeShape("bar-5v", [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 0.7),
  makeShape("sq-2", [[0, 0], [0, 1], [1, 0], [1, 1]], 1.6),
  makeShape("sq-3", [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [1, 1], [1, 2],
    [2, 0], [2, 1], [2, 2],
  ], 0.55),
  makeShape("rect-2x3", [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [1, 1], [1, 2],
  ], 0.8),
  makeShape("rect-3x2", [
    [0, 0], [0, 1],
    [1, 0], [1, 1],
    [2, 0], [2, 1],
  ], 0.8),
  makeShape("corner-tl", [[0, 0], [0, 1], [1, 0]], 1.3),
  makeShape("corner-tr", [[0, 0], [0, 1], [1, 1]], 1.3),
  makeShape("corner-bl", [[0, 0], [1, 0], [1, 1]], 1.3),
  makeShape("corner-br", [[0, 1], [1, 0], [1, 1]], 1.3),
  makeShape("L-big", [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], 0.65),
  makeShape("J-big", [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]], 0.65),
  makeShape("T-up", [[0, 1], [1, 0], [1, 1], [1, 2]], 1.1),
  makeShape("T-down", [[0, 0], [0, 1], [0, 2], [1, 1]], 1.1),
  makeShape("Z-h", [[0, 0], [0, 1], [1, 1], [1, 2]], 0.85),
  makeShape("S-h", [[0, 1], [0, 2], [1, 0], [1, 1]], 0.85),
];

let uidSeq = 0;

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => Array<BoardCell>(BOARD_SIZE).fill(null));
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

export function canPlaceShape(board: Board, shape: BlockShape, row: number, col: number): boolean {
  for (const [dr, dc] of shape.cells) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return false;
    if (board[r][c] !== null) return false;
  }
  return true;
}

export function canShapeFitAnywhere(board: Board, shape: BlockShape): boolean {
  for (let r = 0; r <= BOARD_SIZE - shape.rows; r++) {
    for (let c = 0; c <= BOARD_SIZE - shape.cols; c++) {
      if (canPlaceShape(board, shape, r, c)) return true;
    }
  }
  return false;
}

export function findFullLines(board: Board): { rows: number[]; cols: number[] } {
  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    if (board[r].every((cell) => cell !== null)) rows.push(r);
  }
  for (let c = 0; c < BOARD_SIZE; c++) {
    let full = true;
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (board[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }
  return { rows, cols };
}

export function previewPlacement(board: Board, piece: DockPiece, row: number, col: number): PlacementPreview {
  if (!canPlaceShape(board, piece.shape, row, col)) {
    return { valid: false, cells: [], clearRows: [], clearCols: [] };
  }
  const sim = cloneBoard(board);
  const cells: Array<[number, number]> = [];
  for (const [dr, dc] of piece.shape.cells) {
    const r = row + dr;
    const c = col + dc;
    sim[r][c] = piece.color;
    cells.push([r, c]);
  }
  const { rows, cols } = findFullLines(sim);
  return { valid: true, cells, clearRows: rows, clearCols: cols };
}

export function isGameOver(board: Board, dock: ReadonlyArray<DockPiece | null>): boolean {
  const remaining = dock.filter((p): p is DockPiece => p !== null);
  if (remaining.length === 0) return false;
  return !remaining.some((p) => canShapeFitAnywhere(board, p.shape));
}

function pickWeighted(shapes: readonly BlockShape[], rng: () => number): BlockShape {
  const total = shapes.reduce((acc, s) => acc + s.weight, 0);
  let target = rng() * total;
  for (const s of shapes) {
    target -= s.weight;
    if (target <= 0) return s;
  }
  return shapes[shapes.length - 1];
}

function makeDockPiece(shape: BlockShape, rng: () => number): DockPiece {
  const color = COLORS[Math.floor(rng() * COLORS.length) % COLORS.length];
  uidSeq += 1;
  return { uid: `bb-${uidSeq}-${shape.id}`, shape, color };
}

/**
 * Erzeugt 3 faire Blöcke fürs Dock:
 * - Garantiert mindestens ein Teil, das auf dem aktuellen Board platzierbar ist (falls irgendein Teil passt).
 * - Verhindert mehr als einen riesigen 3×3 / 5er-Block pro 3er-Runde.
 */
export function generateSolvableDock(board: Board, rng: () => number = Math.random): DockPiece[] {
  const fitting = BLOCK_SHAPES.filter((s) => canShapeFitAnywhere(board, s));
  const chosen: BlockShape[] = [];
  let heavyCount = 0;

  for (let i = 0; i < 3; i++) {
    let candidates = BLOCK_SHAPES.filter((s) => (heavyCount >= 1 ? s.cells.length < 5 : true));
    // Mindestens das erste Teil muss auf das aktuelle Board passen, falls möglich.
    if (i === 0 && fitting.length > 0) {
      const fitFiltered = fitting.filter((s) => (heavyCount >= 1 ? s.cells.length < 5 : true));
      if (fitFiltered.length > 0) candidates = fitFiltered;
    }
    const shape = pickWeighted(candidates, rng);
    if (shape.cells.length >= 5) heavyCount += 1;
    chosen.push(shape);
  }

  // Reihenfolge leicht durchmischen, damit das garantiert passende Teil nicht immer links liegt.
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }

  return chosen.map((s) => makeDockPiece(s, rng));
}

export function createBlockGardenState(bestScore = 0, rng: () => number = Math.random): BlockGardenState {
  const board = createEmptyBoard();
  const dock = generateSolvableDock(board, rng);
  return {
    board,
    dock,
    score: 0,
    bestScore,
    streak: 0,
    movesSinceClear: 0,
    gameOver: false,
  };
}

export function placePiece(
  state: BlockGardenState,
  dockIndex: number,
  row: number,
  col: number,
  rng: () => number = Math.random,
): PlacementResult {
  const piece = state.dock[dockIndex];
  if (state.gameOver || !piece || !canPlaceShape(state.board, piece.shape, row, col)) {
    return {
      placed: false,
      state,
      clearedRows: [],
      clearedCols: [],
      clearedCells: [],
      pointsEarned: 0,
      comboCount: 0,
      boardCleared: false,
    };
  }

  const nextBoard = cloneBoard(state.board);
  for (const [dr, dc] of piece.shape.cells) {
    nextBoard[row + dr][col + dc] = piece.color;
  }

  const { rows: clearedRows, cols: clearedCols } = findFullLines(nextBoard);
  const linesCleared = clearedRows.length + clearedCols.length;
  const clearedSet = new Set<string>();
  const clearedCells: Array<[number, number]> = [];

  for (const r of clearedRows) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const key = `${r},${c}`;
      if (!clearedSet.has(key)) {
        clearedSet.add(key);
        clearedCells.push([r, c]);
      }
      nextBoard[r][c] = null;
    }
  }
  for (const c of clearedCols) {
    for (let r = 0; r < BOARD_SIZE; r++) {
      const key = `${r},${c}`;
      if (!clearedSet.has(key)) {
        clearedSet.add(key);
        clearedCells.push([r, c]);
      }
      nextBoard[r][c] = null;
    }
  }

  const boardCleared = linesCleared > 0 && nextBoard.every((r) => r.every((cell) => cell === null));

  let streak = state.streak;
  let movesSinceClear = state.movesSinceClear + 1;
  if (linesCleared > 0) {
    streak = movesSinceClear <= 3 ? streak + 1 : 1;
    movesSinceClear = 0;
  } else if (movesSinceClear >= 3) {
    streak = 0;
  }

  // Klassisches Blockgarten-Scoring: platzierte Zellen + Linien-Multiplikator + Streak + Full-Clear
  const basePlacementPoints = piece.shape.cells.length;
  const linePoints = linesCleared > 0 ? linesCleared * linesCleared * 10 * Math.max(1, streak) : 0;
  const boardBonus = boardCleared ? 150 : 0;
  const pointsEarned = basePlacementPoints + linePoints + boardBonus;
  const score = state.score + pointsEarned;
  const bestScore = Math.max(state.bestScore, score);

  const nextDock = state.dock.map((p, idx) => (idx === dockIndex ? null : p));
  const dockEmpty = nextDock.every((p) => p === null);
  const finalDock = dockEmpty ? generateSolvableDock(nextBoard, rng) : nextDock;
  const gameOver = isGameOver(nextBoard, finalDock);

  const nextState: BlockGardenState = {
    board: nextBoard,
    dock: finalDock,
    score,
    bestScore,
    streak,
    movesSinceClear,
    gameOver,
  };

  return {
    placed: true,
    state: nextState,
    clearedRows,
    clearedCols,
    clearedCells,
    pointsEarned,
    comboCount: linesCleared > 0 ? streak : 0,
    boardCleared,
  };
}
