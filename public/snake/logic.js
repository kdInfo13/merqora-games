// Pure Snake rules. Cells are numbered row by row; the head is snake[0].
import { isInt, pick } from "../js/random.js";

export const SIZE = 15;
const STEPS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const OPPOSITE = { left: "right", right: "left", up: "down", down: "up" };

export const canTurn = (from, to) => to !== from && to !== OPPOSITE[from];

function placeFood(snake, random) {
  const free = [...Array(SIZE * SIZE).keys()].filter((i) => !snake.includes(i));
  return free.length ? pick(free, random) : -1;
}

export function newGame(random = Math.random) {
  const middle = Math.floor(SIZE / 2) * SIZE + 4;
  const snake = [middle, middle - 1, middle - 2];
  return { snake, direction: "right", food: placeFood(snake, random), score: 0, over: false };
}

/** Moves one cell. Hitting a wall or the snake's own body ends the game. */
export function step(state, direction, random = Math.random) {
  const [dx, dy] = STEPS[direction];
  const x = (state.snake[0] % SIZE) + dx;
  const y = Math.floor(state.snake[0] / SIZE) + dy;
  const head = y * SIZE + x;
  const eats = head === state.food;
  // The tail moves away in the same step, unless the snake grows.
  const body = eats ? state.snake : state.snake.slice(0, -1);
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || body.includes(head)) return { ...state, direction, over: true };
  const snake = [head, ...body];
  if (!eats) return { ...state, snake, direction };
  const food = placeFood(snake, random);
  return { snake, direction, food, score: state.score + 1, over: food < 0 };
}

/** Milliseconds between steps; gets faster as the score grows. */
export const speed = (score) => Math.max(80, 170 - score * 3);

const touching = (a, b) =>
  Math.abs((a % SIZE) - (b % SIZE)) + Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) === 1;

export const isValidSave = (s) =>
  Boolean(s) && Object.hasOwn(STEPS, s.direction) && isInt(s.score) && typeof s.over === "boolean" &&
  Array.isArray(s.snake) && s.snake.length >= 3 && s.snake.every((i) => isInt(i, 0, SIZE * SIZE - 1)) &&
  new Set(s.snake).size === s.snake.length && s.snake.every((c, i) => !i || touching(c, s.snake[i - 1])) &&
  (isInt(s.food, 0, SIZE * SIZE - 1) ? !s.snake.includes(s.food) : s.over);
