// In-browser self-test (?selftest=1): grows every depth, checks the reef
// is fully connected, the gate and shells are reachable and spread out,
// pathfinding and collision behave, and a scripted swim charts the map,
// counts steps and can win. Results land on window.__selftest.

import { LEVELS, SHELLS_TO_OPEN } from './config.js';
import { distances, findPath } from './maze.js';
import { collide, createRun, exploredFraction, starsFor, updateRun } from './world.js';

export function runSelfTests() {
  const results = [];
  const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

  for (let i = 0; i < LEVELS.length; i++) {
    const run = createRun(i, 1234 + i * 77);
    const dist = distances(run.maze, run.start[0], run.start[1]);
    let unreachable = 0;
    for (let y = 0; y < run.maze.th; y++) {
      for (let x = 0; x < run.maze.tw; x++) {
        if (run.maze.tiles[y][x] === 0 && dist[y][x] === -1) unreachable++;
      }
    }
    check(`depth ${i + 1} fully connected`, unreachable === 0, `${unreachable} sealed tiles`);
    check(`depth ${i + 1} has ${SHELLS_TO_OPEN} shells`, run.shells.length === SHELLS_TO_OPEN);
    check(`depth ${i + 1} gate reachable`, dist[run.gate[1]][run.gate[0]] > 20,
      `gate distance ${dist[run.gate[1]][run.gate[0]]}`);
    const shellDists = run.shells.map((s) => dist[s.y][s.x]);
    check(`depth ${i + 1} shells are a swim away`, shellDists.every((d) => d >= 10), shellDists.join(','));
    check(`depth ${i + 1} pearls placed`, run.pearls.length >= 5, `${run.pearls.length} pearls`);
    check(`depth ${i + 1} jellies placed`, run.jellies.length === LEVELS[i].jellies);
  }

  // Determinism: same seed, same reef.
  const a = createRun(2, 4242);
  const b = createRun(2, 4242);
  check('same seed grows same maze',
    JSON.stringify(a.maze.tiles) === JSON.stringify(b.maze.tiles) &&
    a.gate.join() === b.gate.join());

  // Pathfinding finds the gate and refuses walls.
  const run = createRun(0, 99);
  const path = findPath(run.maze, run.start[0], run.start[1], run.gate[0], run.gate[1]);
  check('path to gate exists', path && path.length > 10, path ? `${path.length} tiles` : 'none');
  check('path into wall refused', findPath(run.maze, 1, 1, 0, 0) === null);

  // Collision keeps the diver out of coral.
  const probe = { x: 1.1, y: 1.5 };
  collide(run.maze, probe, 0.34);
  check('collision pushes out of wall', probe.x >= 1.33, `${probe.x},${probe.y}`);

  // A scripted swim: chart a course to each shell, then the gate, by
  // stepping the real update loop with course targets.
  const swim = createRun(0, 7);
  const before = exploredFraction(swim);
  let guard = 0;
  const targets = [...swim.shells.map((s) => [s.x, s.y]), swim.gate];
  for (const [tx, ty] of targets) {
    updateRun(swim, { x: 0, y: 0, dash: false, courseTarget: [tx, ty] }, 1 / 60);
    while (swim.course && guard++ < 20000 && swim.state === 'playing') {
      updateRun(swim, { x: 0, y: 0, dash: true, courseTarget: null }, 1 / 60);
      swim.player.oxygen = Math.max(swim.player.oxygen, 60); // vents would do this
      swim.timeLeft = Math.max(swim.timeLeft, 60);
      for (const j of swim.jellies) { j.x = 1.5; j.y = swim.maze.th - 1.5; j.stun = 99; }
    }
  }
  check('scripted swim wins depth 1', swim.state === 'won', `state ${swim.state}`);
  check('all shells collected on swim', swim.shellsHeld === SHELLS_TO_OPEN, `${swim.shellsHeld}`);
  check('steps counted', swim.steps > 30, `${swim.steps} steps`);
  check('chart filled while swimming', exploredFraction(swim) > before + 0.25,
    `${Math.round(before * 100)}% -> ${Math.round(exploredFraction(swim) * 100)}%`);
  check('score awarded', swim.score > 750, `${swim.score}`);
  check('stars awarded', starsFor(swim) >= 1, `${starsFor(swim)} stars`);

  // Locked gate refuses entry without shells; clock and oxygen can lose.
  const locked = createRun(0, 7);
  locked.player.x = locked.gate[0] + 0.5;
  locked.player.y = locked.gate[1] + 0.5;
  updateRun(locked, { x: 0, y: 0, dash: false, courseTarget: null }, 1 / 60);
  check('gate locked without shells', locked.state === 'playing');
  const dry = createRun(0, 7);
  dry.player.oxygen = 0.01;
  updateRun(dry, { x: 0, y: 0, dash: false, courseTarget: null }, 1);
  check('empty oxygen loses', dry.state === 'lost');
  const late = createRun(0, 7);
  late.timeLeft = 0.01;
  updateRun(late, { x: 0, y: 0, dash: false, courseTarget: null }, 1);
  check('expired clock loses', late.state === 'lost');

  const passed = results.filter((r) => r.ok).length;
  return { passed, failed: results.length - passed, total: results.length, results };
}
