// Maze growing and charting: a recursive-backtracker reef, braided with a
// few loops so a wrong turn is a detour rather than a dead sentence, plus
// breadth-first distances used to place the gate, shells and pearls far
// enough apart to be worth finding.

import { makeRng, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, name: 'north' },
  { dx: 1, dy: 0, name: 'east' },
  { dx: 0, dy: 1, name: 'south' },
  { dx: -1, dy: 0, name: 'west' },
];

/**
 * Grow a maze of cols x rows cells and return it as a tile grid:
 * tiles[y][x] is 1 for coral wall, 0 for open water. Tile coordinates are
 * the game's world coordinates; cell (cx, cy) lives at tile (2cx+1, 2cy+1).
 */
export function growMaze(cols, rows, braid, rng) {
  const visited = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const walls = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => [true, true, true, true])); // N E S W
  const stack = [[0, 0]];
  visited[0][0] = true;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    DIRS.forEach((d, i) => {
      const nx = cx + d.dx;
      const ny = cy + d.dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny][nx]) options.push(i);
    });
    if (!options.length) { stack.pop(); continue; }
    const i = options[Math.floor(rng() * options.length)];
    const d = DIRS[i];
    const nx = cx + d.dx;
    const ny = cy + d.dy;
    walls[cy][cx][i] = false;
    walls[ny][nx][(i + 2) % 4] = false;
    visited[ny][nx] = true;
    stack.push([nx, ny]);
  }
  // Braid: knock through some remaining walls to make loops.
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      for (const i of [1, 2]) { // east, south — each shared wall once
        const d = DIRS[i];
        const nx = cx + d.dx;
        const ny = cy + d.dy;
        if (nx < cols && ny < rows && walls[cy][cx][i] && rng() < braid) {
          walls[cy][cx][i] = false;
          walls[ny][nx][(i + 2) % 4] = false;
        }
      }
    }
  }
  const tw = cols * 2 + 1;
  const th = rows * 2 + 1;
  const tiles = Array.from({ length: th }, () => new Array(tw).fill(1));
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      tiles[cy * 2 + 1][cx * 2 + 1] = 0;
      DIRS.forEach((d, i) => {
        if (!walls[cy][cx][i]) tiles[cy * 2 + 1 + d.dy][cx * 2 + 1 + d.dx] = 0;
      });
    }
  }
  return { tiles, tw, th, cols, rows, walls };
}

export const isWall = (maze, x, y) =>
  x < 0 || y < 0 || x >= maze.tw || y >= maze.th || maze.tiles[y][x] === 1;

/** Breadth-first distances (in tiles) from a tile; -1 where unreachable. */
export function distances(maze, sx, sy) {
  const dist = Array.from({ length: maze.th }, () => new Array(maze.tw).fill(-1));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const d of DIRS) {
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (!isWall(maze, nx, ny) && dist[ny][nx] === -1) {
        dist[ny][nx] = dist[y][x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

/** Shortest tile path from A to B (inclusive), or null when sealed off. */
export function findPath(maze, sx, sy, tx, ty) {
  if (isWall(maze, tx, ty)) return null;
  const prev = new Map();
  const seen = new Set([`${sx},${sy}`]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) {
      const path = [[x, y]];
      let key = `${x},${y}`;
      while (prev.has(key)) {
        const [px, py] = prev.get(key);
        path.push([px, py]);
        key = `${px},${py}`;
      }
      return path.reverse();
    }
    for (const d of DIRS) {
      const nx = x + d.dx;
      const ny = y + d.dy;
      const key = `${nx},${ny}`;
      if (!isWall(maze, nx, ny) && !seen.has(key)) {
        seen.add(key);
        prev.set(key, [x, y]);
        queue.push([nx, ny]);
      }
    }
  }
  return null;
}

/** Open tiles that are cell centres (odd, odd) — where things can sit. */
export function cellTiles(maze) {
  const out = [];
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) out.push([cx * 2 + 1, cy * 2 + 1]);
  }
  return out;
}

/** Dead-end cell tiles: exactly one open neighbour. Pearls love these. */
export function deadEnds(maze) {
  return cellTiles(maze).filter(([x, y]) =>
    DIRS.filter((d) => !isWall(maze, x + d.dx, y + d.dy)).length === 1);
}

/**
 * Choose spread-out cell tiles: greedily take the candidate whose distance
 * to everything already chosen (and to `avoid`) is largest, with a little
 * seeded jitter so charts differ. Returns up to `count` tiles.
 */
export function spreadTiles(maze, candidates, count, avoid, rng) {
  const chosen = [];
  const anchors = avoid.slice();
  const pool = shuffle(rng, candidates);
  while (chosen.length < count && pool.length) {
    let best = null;
    let bestScore = -Infinity;
    for (const [x, y] of pool) {
      let nearest = Infinity;
      for (const [ax, ay] of anchors) {
        const d = distances(maze, ax, ay)[y][x];
        if (d >= 0 && d < nearest) nearest = d;
      }
      const score = nearest + rng() * 6;
      if (score > bestScore) { bestScore = score; best = [x, y]; }
    }
    chosen.push(best);
    anchors.push(best);
    pool.splice(pool.findIndex(([x, y]) => x === best[0] && y === best[1]), 1);
  }
  return chosen;
}

export function seededMaze(level, seed) {
  return growMaze(level.cols, level.rows, level.braid, makeRng(seed));
}
