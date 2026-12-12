// The living reef: one run's state and rules. Rendering and input live
// elsewhere; this module owns the maze, the diver, the jellies, the clock,
// the step counter and the chart that fills in as you swim.

import { LEVELS, PLAYER, SCORE, SHELLS_TO_OPEN } from './config.js';
import { makeRng } from './random.js';
import { DIRS, deadEnds, distances, findPath, growMaze, isWall, spreadTiles } from './maze.js';

export function createRun(levelIndex, seed) {
  const level = LEVELS[levelIndex];
  const rng = makeRng(seed);
  const maze = growMaze(level.cols, level.rows, level.braid, rng);
  const start = [1, 1];
  const fromStart = distances(maze, start[0], start[1]);

  // The Pearl Gate sits at (near) the farthest cell from the start.
  let gate = [maze.tw - 2, maze.th - 2];
  let gateDist = -1;
  for (let y = 1; y < maze.th; y += 2) {
    for (let x = 1; x < maze.tw; x += 2) {
      const d = fromStart[y][x] + rng() * 4;
      if (d > gateDist) { gateDist = d; gate = [x, y]; }
    }
  }

  const cells = [];
  for (let y = 1; y < maze.th; y += 2) for (let x = 1; x < maze.tw; x += 2) cells.push([x, y]);
  const far = cells.filter(([x, y]) => fromStart[y][x] >= 10 && !(x === gate[0] && y === gate[1]));
  const shells = spreadTiles(maze, far, SHELLS_TO_OPEN, [start, gate], rng)
    .map(([x, y], i) => ({ x, y, taken: false, phase: i * 2.1 }));
  const shellTiles = shells.map((s) => [s.x, s.y]);

  const ends = deadEnds(maze).filter(([x, y]) =>
    !(x === start[0] && y === start[1]) && !(x === gate[0] && y === gate[1]) &&
    !shellTiles.some(([sx, sy]) => sx === x && sy === y));
  const pearlSpots = ends.length >= level.pearls ? ends : [...ends, ...far];
  const pearls = spreadTiles(maze, pearlSpots, level.pearls, [start, gate, ...shellTiles], rng)
    .map(([x, y], i) => ({ x, y, taken: false, phase: i * 1.37 }));

  const vents = spreadTiles(maze, far, 3, [start, gate, ...shellTiles], rng)
    .map(([x, y]) => ({ x, y, cooldown: 0 }));

  // Currents: straight corridor tiles that push the swimmer along.
  const currents = [];
  const corridor = cells.filter(([x, y]) => {
    const open = DIRS.filter((d) => !isWall(maze, x + d.dx, y + d.dy));
    return open.length === 2 && open[0].dx === -open[1].dx && open[0].dy === -open[1].dy &&
      fromStart[y][x] >= 8;
  });
  for (const [x, y] of spreadTiles(maze, corridor, level.currents, [start, gate], rng)) {
    const open = DIRS.filter((d) => !isWall(maze, x + d.dx, y + d.dy));
    const dir = open[Math.floor(rng() * open.length)];
    currents.push({ x, y, dx: dir.dx, dy: dir.dy });
  }

  const jellies = spreadTiles(maze, far, level.jellies, [start], rng).map(([x, y], i) => ({
    x: x + 0.5, y: y + 0.5, home: [x, y], path: null, pathAt: 0,
    speed: 1.5 + levelIndex * 0.22 + i * 0.08, phase: rng() * 6.28, stun: 0,
  }));

  const run = {
    levelIndex, level, seed, maze, rng,
    start, gate, shells, pearls, vents, currents, jellies,
    player: {
      x: start[0] + 0.5, y: start[1] + 0.5, vx: 0, vy: 0, facing: 1,
      oxygen: 100, stun: 0, invuln: 0, dashing: false, swimPhase: 0,
    },
    course: null, // clicked path being followed
    explored: new Set(),
    floorTiles: 0,
    timeLeft: level.time,
    elapsed: 0,
    steps: 0,
    lastTile: `${start[0]},${start[1]}`,
    score: 0,
    shellsHeld: 0,
    pearlsHeld: 0,
    stings: 0,
    state: 'playing', // playing | won | lost
    loseReason: '',
    message: 'Find 3 Sun Shells to open the Pearl Gate',
    messageAt: 0,
    events: [], // {kind, x, y} for sound + particles, drained by main
    parSteps: Math.round(fromStart[gate[1]][gate[0]] * 2.6),
  };
  for (let y = 0; y < maze.th; y++) {
    for (let x = 0; x < maze.tw; x++) if (maze.tiles[y][x] === 0) run.floorTiles++;
  }
  reveal(run, 4.5);
  return run;
}

/** Mark tiles around the diver as charted; the map fills as you go. */
export function reveal(run, radius) {
  const px = Math.floor(run.player.x);
  const py = Math.floor(run.player.y);
  const r = Math.ceil(radius);
  for (let y = py - r; y <= py + r; y++) {
    for (let x = px - r; x <= px + r; x++) {
      if (x < 0 || y < 0 || x >= run.maze.tw || y >= run.maze.th) continue;
      const dx = x + 0.5 - run.player.x;
      const dy = y + 0.5 - run.player.y;
      if (dx * dx + dy * dy <= radius * radius) run.explored.add(`${x},${y}`);
    }
  }
}

export const exploredFraction = (run) => {
  let floor = 0;
  for (const key of run.explored) {
    const [x, y] = key.split(',').map(Number);
    if (run.maze.tiles[y][x] === 0) floor++;
  }
  return run.floorTiles ? floor / run.floorTiles : 0;
};

/** Circle-vs-coral collision: push the diver out of any wall tile touched. */
export function collide(maze, p, radius) {
  for (let iter = 0; iter < 3; iter++) {
    const minX = Math.floor(p.x - radius);
    const maxX = Math.floor(p.x + radius);
    const minY = Math.floor(p.y - radius);
    const maxY = Math.floor(p.y + radius);
    let moved = false;
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        if (!isWall(maze, tx, ty)) continue;
        const cx = Math.max(tx, Math.min(p.x, tx + 1));
        const cy = Math.max(ty, Math.min(p.y, ty + 1));
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= radius * radius) continue;
        if (d2 > 1e-9) {
          const d = Math.sqrt(d2);
          p.x = cx + (dx / d) * radius;
          p.y = cy + (dy / d) * radius;
        } else {
          // Centre inside the wall tile: leave by the shallowest side.
          const left = p.x - tx, right = tx + 1 - p.x, top = p.y - ty, bottom = ty + 1 - p.y;
          const m = Math.min(left, right, top, bottom);
          if (m === left) p.x = tx - radius;
          else if (m === right) p.x = tx + 1 + radius;
          else if (m === top) p.y = ty - radius;
          else p.y = ty + 1 + radius;
        }
        moved = true;
      }
    }
    if (!moved) break;
  }
}

function say(run, text) {
  run.message = text;
  run.messageAt = run.elapsed;
}

function chartCourse(run, tx, ty) {
  const sx = Math.floor(run.player.x);
  const sy = Math.floor(run.player.y);
  const path = findPath(run.maze, sx, sy, tx, ty);
  if (path && path.length > 1) {
    run.course = path.slice(1);
    run.events.push({ kind: 'course', x: tx + 0.5, y: ty + 0.5 });
    return true;
  }
  return false;
}

/**
 * Advance the run. input: {x, y} desired swim direction (-1..1),
 * dash boolean, courseTarget [tx, ty] | null (a click this frame).
 */
export function updateRun(run, input, dt) {
  if (run.state !== 'playing') return;
  const p = run.player;
  run.elapsed += dt;
  run.timeLeft -= dt;
  if (run.timeLeft <= 0) {
    run.timeLeft = 0;
    run.state = 'lost';
    run.loseReason = 'The tide turned and the light went out.';
    run.events.push({ kind: 'lose', x: p.x, y: p.y });
    return;
  }

  if (input.courseTarget) chartCourse(run, input.courseTarget[0], input.courseTarget[1]);

  let wantX = input.x;
  let wantY = input.y;
  if (wantX !== 0 || wantY !== 0) run.course = null; // hands on the tiller
  if (run.course && run.course.length) {
    const [tx, ty] = run.course[0];
    const dx = tx + 0.5 - p.x;
    const dy = ty + 0.5 - p.y;
    if (Math.hypot(dx, dy) < 0.12) run.course.shift();
    else { wantX = dx; wantY = dy; }
    if (!run.course.length) run.course = null;
  }

  const len = Math.hypot(wantX, wantY);
  p.dashing = Boolean(input.dash && len > 0 && p.oxygen > 4 && p.stun <= 0);
  const speed = p.stun > 0 ? 0 : (p.dashing ? PLAYER.dashSpeed : PLAYER.speed);
  const targetVx = len > 0 ? (wantX / len) * speed : 0;
  const targetVy = len > 0 ? (wantY / len) * speed : 0;
  const ease = 1 - Math.exp(-dt * 9);
  p.vx += (targetVx - p.vx) * ease;
  p.vy += (targetVy - p.vy) * ease;

  // Currents shove whoever drifts over them.
  const tileX = Math.floor(p.x);
  const tileY = Math.floor(p.y);
  for (const c of run.currents) {
    if (c.x === tileX && c.y === tileY && p.stun <= 0) {
      p.vx += c.dx * dt * 7;
      p.vy += c.dy * dt * 7;
    }
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  collide(run.maze, p, PLAYER.radius);
  if (Math.abs(p.vx) > 0.25) p.facing = p.vx > 0 ? 1 : -1;
  p.swimPhase += dt * (2 + Math.hypot(p.vx, p.vy) * 1.6);
  p.stun = Math.max(0, p.stun - dt);
  p.invuln = Math.max(0, p.invuln - dt);

  const nowTile = `${Math.floor(p.x)},${Math.floor(p.y)}`;
  if (nowTile !== run.lastTile) {
    run.lastTile = nowTile;
    run.steps++;
    reveal(run, 4.5);
  }

  // Oxygen: a slow leak, faster on the dash; vents and shells refill it.
  p.oxygen -= dt * (PLAYER.oxygenDrain + (p.dashing ? PLAYER.dashDrain : 0));
  for (const vent of run.vents) {
    vent.cooldown = Math.max(0, vent.cooldown - dt);
    if (vent.x === Math.floor(p.x) && vent.y === Math.floor(p.y) && vent.cooldown <= 0 && p.oxygen < 96) {
      p.oxygen = Math.min(100, p.oxygen + 45);
      vent.cooldown = 12;
      run.score += SCORE.vent;
      say(run, 'Bubble vent — oxygen topped up');
      run.events.push({ kind: 'vent', x: vent.x + 0.5, y: vent.y + 0.5 });
    }
  }
  if (p.oxygen <= 0) {
    p.oxygen = 0;
    run.state = 'lost';
    run.loseReason = 'Out of air in the dark water.';
    run.events.push({ kind: 'lose', x: p.x, y: p.y });
    return;
  }

  for (const shell of run.shells) {
    if (!shell.taken && Math.hypot(shell.x + 0.5 - p.x, shell.y + 0.5 - p.y) < 0.62) {
      shell.taken = true;
      run.shellsHeld++;
      run.score += SCORE.shell;
      p.oxygen = Math.min(100, p.oxygen + 30);
      run.events.push({ kind: 'shell', x: shell.x + 0.5, y: shell.y + 0.5 });
      say(run, run.shellsHeld >= SHELLS_TO_OPEN
        ? 'The Pearl Gate is open — swim for the light!'
        : `Sun Shell ${run.shellsHeld} of ${SHELLS_TO_OPEN} — the gate still sleeps`);
    }
  }
  for (const pearl of run.pearls) {
    if (!pearl.taken && Math.hypot(pearl.x + 0.5 - p.x, pearl.y + 0.5 - p.y) < 0.55) {
      pearl.taken = true;
      run.pearlsHeld++;
      run.score += SCORE.pearl;
      run.events.push({ kind: 'pearl', x: pearl.x + 0.5, y: pearl.y + 0.5 });
    }
  }

  updateJellies(run, dt);

  // The gate itself.
  if (Math.floor(p.x) === run.gate[0] && Math.floor(p.y) === run.gate[1]) {
    if (run.shellsHeld >= SHELLS_TO_OPEN) {
      run.state = 'won';
      run.score += Math.round(run.timeLeft) * SCORE.secondLeft;
      run.events.push({ kind: 'win', x: p.x, y: p.y });
    } else if (run.elapsed - run.messageAt > 2.5) {
      say(run, `The Pearl Gate needs ${SHELLS_TO_OPEN - run.shellsHeld} more Sun Shell${SHELLS_TO_OPEN - run.shellsHeld === 1 ? '' : 's'}`);
      run.events.push({ kind: 'locked', x: run.gate[0] + 0.5, y: run.gate[1] + 0.5 });
    }
  }
}

function updateJellies(run, dt) {
  const p = run.player;
  for (const j of run.jellies) {
    j.phase += dt * 3;
    if (j.stun > 0) { j.stun -= dt; continue; }
    if (!j.path || j.pathAt >= j.path.length) {
      // Drift to a new haunt a good swim away, by the shortest water.
      const cells = [];
      for (let y = 1; y < run.maze.th; y += 2) {
        for (let x = 1; x < run.maze.tw; x += 2) cells.push([x, y]);
      }
      for (let tries = 0; tries < 12; tries++) {
        const [tx, ty] = cells[Math.floor(run.rng() * cells.length)];
        const path = findPath(run.maze, Math.floor(j.x), Math.floor(j.y), tx, ty);
        if (path && path.length > 8) { j.path = path.slice(1); j.pathAt = 0; break; }
      }
      if (!j.path) continue;
    }
    const [tx, ty] = j.path[j.pathAt];
    const dx = tx + 0.5 - j.x;
    const dy = ty + 0.5 - j.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.1) { j.pathAt++; continue; }
    j.x += (dx / d) * j.speed * dt;
    j.y += (dy / d) * j.speed * dt;

    if (p.invuln <= 0 && Math.hypot(j.x - p.x, j.y - p.y) < 0.62) {
      p.stun = 1.1;
      p.invuln = 2.4;
      p.vx = (p.x - j.x) * 5;
      p.vy = (p.y - j.y) * 5;
      run.course = null;
      run.stings++;
      run.timeLeft = Math.max(1, run.timeLeft - 5);
      j.stun = 1.6;
      say(run, 'Stung! Five seconds lost to the jellyfish');
      run.events.push({ kind: 'sting', x: p.x, y: p.y });
    }
  }
}

/** Stars for a finished run: finishing, beating par steps, time to spare. */
export function starsFor(run) {
  if (run.state !== 'won') return 0;
  let stars = 1;
  if (run.steps <= run.parSteps) stars++;
  if (run.timeLeft >= run.level.time * 0.3) stars++;
  return stars;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
