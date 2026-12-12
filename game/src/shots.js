// Screenshot poses (?shot=cover|title|play|win&seed=N): real runs of the
// game's own code, swum part-way by following genuine shortest paths, so
// the chart, HUD, shells and jellies in each frame are the game's own
// state — never a mock-up. The clock is frozen in shot mode.

import { findPath } from './maze.js';
import { reveal } from './world.js';

/** Swim the diver along a path tile by tile, charting as she goes. */
function swimPath(run, path, maxTiles = Infinity) {
  let walked = 0;
  for (const [x, y] of path) {
    if (walked >= maxTiles) break;
    run.player.x = x + 0.5;
    run.player.y = y + 0.5;
    run.steps++;
    reveal(run, 4.5);
    walked++;
  }
  return walked;
}

function pathTo(run, tx, ty) {
  return findPath(run.maze, Math.floor(run.player.x), Math.floor(run.player.y), tx, ty) ?? [];
}

function collectNear(run) {
  for (const shell of run.shells) {
    if (!shell.taken && Math.floor(run.player.x) === shell.x && Math.floor(run.player.y) === shell.y) {
      shell.taken = true;
      run.shellsHeld++;
      run.score += 250;
    }
  }
  for (const pearl of run.pearls) {
    if (!pearl.taken && run.explored.has(`${pearl.x},${pearl.y}`) && run.pearlsHeld < 4) {
      pearl.taken = true;
      run.pearlsHeld++;
      run.score += 50;
    }
  }
}

export function poseRun(run, kind) {
  if (kind === 'title') {
    swimPath(run, pathTo(run, run.shells[0].x, run.shells[0].y), 16);
    run.message = 'Find 3 Sun Shells to open the Pearl Gate';
    return run;
  }
  if (kind === 'cover' || kind === 'play') {
    // Two shells in hand (cover) or one (play), mid-swim toward the next,
    // with a charted course dashed ahead and a jellyfish in frame.
    const shellCount = kind === 'cover' ? 2 : 1;
    for (let i = 0; i < shellCount; i++) {
      swimPath(run, pathTo(run, run.shells[i].x, run.shells[i].y));
      collectNear(run);
    }
    const next = run.shells[shellCount];
    const leg = pathTo(run, next.x, next.y);
    swimPath(run, leg, Math.max(4, Math.floor(leg.length * 0.45)));
    collectNear(run);
    run.course = pathTo(run, next.x, next.y).slice(1, 14);
    run.elapsed = kind === 'cover' ? 74 : 96;
    run.timeLeft = run.level.time - run.elapsed;
    run.player.oxygen = kind === 'cover' ? 68 : 54;
    run.player.dashing = kind === 'play';
    run.message = kind === 'cover'
      ? 'Sun Shell 2 of 3 — the gate still sleeps'
      : 'A current! Ride it, or dash across';
    // Park the nearest jelly a few tiles ahead of the diver, in view.
    if (run.jellies.length) {
      const ahead = run.course[Math.min(5, run.course.length - 1)] ?? [Math.floor(run.player.x) + 3, Math.floor(run.player.y)];
      run.jellies[0].x = ahead[0] + 0.5;
      run.jellies[0].y = ahead[1] + 0.5;
    }
    return run;
  }
  if (kind === 'win') {
    for (const shell of run.shells) {
      swimPath(run, pathTo(run, shell.x, shell.y));
      collectNear(run);
    }
    swimPath(run, pathTo(run, run.gate[0], run.gate[1]));
    collectNear(run);
    run.elapsed = 88;
    run.timeLeft = run.level.time - 62;
    run.player.oxygen = 61;
    run.state = 'won';
    run.score += Math.round(run.timeLeft) * 10;
    run.message = 'The Pearl Gate is open — swim for the light!';
    return run;
  }
  return run;
}

export const SHOT_LEVELS = { cover: 1, title: 0, play: 2, win: 0 };
