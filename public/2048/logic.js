// Pure 2048 rules. The board is a flat array of 16 numbers; 0 is empty.
const SIZE = 4;

function slide(line) {
  const tiles = line.filter(Boolean);
  const out = [];
  let gained = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === tiles[i + 1]) {
      out.push(tiles[i] * 2);
      gained += tiles[i] * 2;
      i++;
    } else {
      out.push(tiles[i]);
    }
  }
  while (out.length < SIZE) out.push(0);
  return { out, gained };
}

/** Board indexes of one line, starting from the edge tiles move towards. */
function lineIndexes(n, direction) {
  const steps = [0, 1, 2, 3];
  if (direction === "left") return steps.map((i) => n * SIZE + i);
  if (direction === "right") return steps.map((i) => n * SIZE + 3 - i);
  if (direction === "up") return steps.map((i) => i * SIZE + n);
  return steps.map((i) => (3 - i) * SIZE + n);
}

export function move(board, direction) {
  const next = [...board];
  let gained = 0;
  for (let n = 0; n < SIZE; n++) {
    const indexes = lineIndexes(n, direction);
    const result = slide(indexes.map((i) => board[i]));
    indexes.forEach((i, k) => (next[i] = result.out[k]));
    gained += result.gained;
  }
  return { board: next, gained, moved: next.some((v, i) => v !== board[i]) };
}

/** Adds a 2 (90%) or a 4 (10%) in a random empty cell. */
export function addTile(board, random = Math.random) {
  const empty = board.flatMap((v, i) => (v === 0 ? [i] : []));
  if (!empty.length) return { board, index: -1 };
  const index = empty[Math.floor(random() * empty.length)];
  const next = [...board];
  next[index] = random() < 0.9 ? 2 : 4;
  return { board: next, index };
}

export function newBoard(random = Math.random) {
  return addTile(addTile(Array(16).fill(0), random).board, random).board;
}

export const isGameOver = (board) =>
  ["left", "right", "up", "down"].every((d) => !move(board, d).moved);

const isTile = (v) => v === 0 || (Number.isInteger(v) && v >= 2 && v <= 131072 && Number.isInteger(Math.log2(v)));
const isScore = (v) => Number.isInteger(v) && v >= 0;

/** Guards against damaged or hand-edited saves. */
export const isValidSave = (s) =>
  Boolean(s) && Array.isArray(s.board) && s.board.length === 16 &&
  s.board.every(isTile) && s.board.some(Boolean) && isScore(s.score) && isScore(s.best);
