// Reefchart — The Sunken Maze. You are the reef's cartographer: swim each
// coral maze, gather three Sun Shells to wake the Pearl Gate, and chart
// the water as you go — the map on the right fills in with every tile you
// pass. Five depths, jellyfish, currents, bubble vents, a ticking tide
// clock and a step counter that judges every run.
//
// Controls: WASD / arrows swim · click or tap a tile to chart a course ·
// Shift or Space dash (burns oxygen) · P pause · R restart · M mute.

import { FONT, LEVELS, PALETTE, VIEW_H, VIEW_W } from './config.js';
import { ReefAudio } from './audio.js';
import { Input } from './input.js';
import {
  boardTransform, drawBackdrop, drawHud, drawOverlayPanel, drawPanel,
  drawRun, drawStars, starsFor, winLines,
} from './render.js';
import { SHOT_LEVELS, poseRun } from './shots.js';
import { runSelfTests } from './selftest.js';
import { createRun, updateRun } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotKind = params.get('shot');
const seedParam = Number(params.get('seed')) || 0;

const audio = new ReefAudio();
const input = new Input(canvas);

const game = {
  screen: 'title', // title | playing | paused | won | lost | campaign
  levelIndex: 0,
  seedBase: seedParam || (Date.now() % 100000000),
  run: null,
  totalScore: 0,
  banked: false,
  particles: [],
  time: 0,
  buttons: [],
  best: loadBest(),
};

function loadBest() {
  try { return JSON.parse(localStorage.getItem('reefchart-best') || '{}'); } catch { return {}; }
}
function saveBest() {
  try { localStorage.setItem('reefchart-best', JSON.stringify(game.best)); } catch { /* private mode */ }
}

function newRun(levelIndex, freshSeed = false) {
  game.levelIndex = levelIndex;
  if (freshSeed) game.seedBase = (game.seedBase * 1103515245 + 12345) % 100000000;
  game.run = createRun(levelIndex, game.seedBase + levelIndex * 1009);
  game.banked = false;
  game.particles = [];
  statusEl.textContent = `${LEVELS[levelIndex].name}. Find three Sun Shells to open the Pearl Gate.`;
}

function startCampaign(levelIndex = 0) {
  game.totalScore = 0;
  newRun(levelIndex);
  game.screen = 'playing';
}

function spawnParticles(x, y, colour, count, speed = 1.6) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7,
      r: 1.6 + Math.random() * 2.6, life: 0.9 + Math.random() * 0.7,
      maxLife: 1.6, colour,
    });
  }
}

function drainEvents() {
  const colours = {
    shell: '#ffd166', pearl: '#ffffff', vent: '#bdefff', sting: '#ff5d8f',
    win: '#ffe9b0', lose: '#9fc6c9', locked: '#8fb8bd', course: '#ffd166',
  };
  for (const event of game.run.events.splice(0)) {
    audio.play(event.kind);
    spawnParticles(event.x, event.y, colours[event.kind] ?? '#ffffff',
      event.kind === 'win' ? 60 : event.kind === 'shell' ? 26 : 12);
    if (event.kind === 'shell') statusEl.textContent = game.run.message;
    if (event.kind === 'win') statusEl.textContent = 'The Pearl Gate opens. Depth charted.';
  }
}

function button(x, y, w, h, label, action, primary = false) {
  game.buttons.push({ x, y, w, h, label, action, primary });
}

function drawButtons() {
  for (const b of game.buttons) {
    ctx.fillStyle = b.primary ? PALETTE.gold : 'rgba(10, 58, 80, 0.95)';
    ctx.strokeStyle = b.primary ? PALETTE.goldDeep : PALETTE.panelEdge;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = b.primary ? '#4a2f05' : PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

function drawTitle() {
  drawRun(ctx, game.run, game.time, game.particles);
  drawHud(ctx, game.run, 0, audio.muted);
  drawPanel(ctx, game.run, game.time);
  ctx.fillStyle = 'rgba(3, 18, 28, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = FONT.title;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('REEFCHART', VIEW_W / 2, 148);
  ctx.font = 'italic 600 24px Georgia, serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('— The Sunken Maze —', VIEW_W / 2, 196);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.ink;
  const lines = [
    'Five coral mazes sleep under the tide. Swim each one, gather its three',
    'Sun Shells to wake the Pearl Gate, and chart the water as you go —',
    'your map fills in tile by tile. Mind the jellyfish, ride the currents,',
    'breathe at the bubble vents, and beat the turning tide.',
    '',
    'WASD / arrows swim · click a tile to chart a course · Shift dashes',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 248 + i * 27));

  game.buttons = [];
  button(VIEW_W / 2 - 205, 452, 410, 56, `▶  Dive — Depth ${game.levelIndex + 1}: ${LEVELS[game.levelIndex].name}`, () => {
    audio.ensure();
    startCampaign(game.levelIndex);
  }, true);
  LEVELS.forEach((level, i) => {
    const x = VIEW_W / 2 - 260 + i * 108;
    button(x, 532, 96, 44, `Depth ${i + 1}`, () => {
      game.levelIndex = i;
      newRun(i);
      audio.ensure();
      audio.play('click');
    }, i === game.levelIndex);
  });
  if (game.best.score) {
    ctx.font = FONT.small;
    ctx.fillStyle = PALETTE.inkDim;
    ctx.fillText(`Best campaign score: ${game.best.score}`, VIEW_W / 2, 612);
  }
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('Enter to dive · M sound · an original maze, grown fresh from its chart seed', VIEW_W / 2, 648);
  drawButtons();
}

function drawEndScreens() {
  const run = game.run;
  if (game.screen === 'paused') {
    drawOverlayPanel(ctx, 'Slack water — paused', [
      `${run.level.name} · ${run.steps} steps so far`,
      'The tide waits for no cartographer. Well, just this once.',
    ], 'P or Enter to swim on · R restart depth');
    game.buttons = [];
    button(VIEW_W / 2 - 110, 430, 220, 50, 'Swim on', () => { game.screen = 'playing'; }, true);
    drawButtons();
  } else if (game.screen === 'won') {
    const last = game.levelIndex >= LEVELS.length - 1;
    drawOverlayPanel(ctx, last ? 'The reef is charted!' : 'Depth charted!', winLines(run, game.totalScore - run.score), '');
    drawStars(ctx, VIEW_W / 2, 452, starsFor(run));
    game.buttons = [];
    if (last) {
      button(VIEW_W / 2 - 240, 500, 220, 52, 'Chart it again', () => startCampaign(0), true);
      button(VIEW_W / 2 + 20, 500, 220, 52, 'Title', () => { game.screen = 'title'; newRun(0); });
    } else {
      button(VIEW_W / 2 - 240, 500, 220, 52, `Next: Depth ${game.levelIndex + 2}`, () => {
        newRun(game.levelIndex + 1);
        game.screen = 'playing';
      }, true);
      button(VIEW_W / 2 + 20, 500, 220, 52, 'Replay depth', () => {
        game.totalScore -= run.score;
        newRun(game.levelIndex);
        game.screen = 'playing';
      });
    }
    drawButtons();
  } else if (game.screen === 'lost') {
    drawOverlayPanel(ctx, 'The chart ends here', [
      run.loseReason,
      `${run.level.name} · ${run.steps} steps · ${run.shellsHeld} of 3 Sun Shells`,
      `Score this depth ${run.score} · total ${game.totalScore + run.score}`,
    ], 'R to retry this chart · N for a fresh chart');
    game.buttons = [];
    button(VIEW_W / 2 - 240, 470, 220, 52, 'Retry depth', () => {
      newRun(game.levelIndex);
      game.screen = 'playing';
    }, true);
    button(VIEW_W / 2 + 20, 470, 220, 52, 'Title', () => { game.screen = 'title'; newRun(game.levelIndex); });
    drawButtons();
  }
}

function handleClicks() {
  for (const click of input.drainClicks()) {
    audio.ensure();
    const hit = game.buttons.find((b) =>
      click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
    if (hit) { hit.action(); continue; }
    if (game.screen === 'playing') {
      const t = boardTransform(game.run.maze);
      const tx = Math.floor((click.x - t.x) / t.tile);
      const ty = Math.floor((click.y - t.y) / t.tile);
      if (tx >= 0 && ty >= 0 && tx < game.run.maze.tw && ty < game.run.maze.th) {
        game.pendingCourse = [tx, ty];
      }
    }
  }
}

function handleKeys() {
  const pressed = input.drainPressed();
  if (pressed.size) audio.ensure();
  if (pressed.has('KeyM')) audio.setMuted(!audio.muted);
  if (game.screen === 'title') {
    if (pressed.has('Enter')) startCampaign(game.levelIndex);
    for (let i = 0; i < LEVELS.length; i++) {
      if (pressed.has(`Digit${i + 1}`)) { game.levelIndex = i; newRun(i); }
    }
  } else if (game.screen === 'playing') {
    if (pressed.has('KeyP') || pressed.has('Escape')) game.screen = 'paused';
    if (pressed.has('KeyR')) newRun(game.levelIndex);
    if (pressed.has('KeyN')) newRun(game.levelIndex, true);
  } else if (game.screen === 'paused') {
    if (pressed.has('KeyP') || pressed.has('Enter') || pressed.has('Escape')) game.screen = 'playing';
    if (pressed.has('KeyR')) { newRun(game.levelIndex); game.screen = 'playing'; }
  } else if (game.screen === 'won') {
    if (pressed.has('Enter')) {
      if (game.levelIndex >= LEVELS.length - 1) startCampaign(0);
      else { newRun(game.levelIndex + 1); game.screen = 'playing'; }
    }
    if (pressed.has('KeyR')) {
      game.totalScore -= game.run.score;
      newRun(game.levelIndex);
      game.screen = 'playing';
    }
  } else if (game.screen === 'lost') {
    if (pressed.has('KeyR') || pressed.has('Enter')) { newRun(game.levelIndex); game.screen = 'playing'; }
    if (pressed.has('KeyN')) { newRun(game.levelIndex, true); game.screen = 'playing'; }
  }
}

function update(dt) {
  game.time += dt;
  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy -= dt * 0.9; // bubbles rise
    particle.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  if (game.screen !== 'playing') return;
  const dir = input.direction();
  updateRun(game.run, {
    x: dir.x, y: dir.y, dash: input.dash,
    courseTarget: game.pendingCourse ?? null,
  }, dt);
  game.pendingCourse = null;
  drainEvents();
  // A lazy trail of breath bubbles.
  if (Math.random() < dt * 6) {
    spawnParticles(game.run.player.x, game.run.player.y - 0.2, 'rgba(200,245,255,0.8)', 1, 0.25);
  }
  if (game.run.state === 'won' && !game.banked) {
    game.banked = true;
    game.totalScore += game.run.score;
    if (game.levelIndex >= LEVELS.length - 1 && game.totalScore > (game.best.score ?? 0)) {
      game.best = { score: game.totalScore };
      saveBest();
    }
    game.screen = 'won';
  } else if (game.run.state === 'lost') {
    game.screen = 'lost';
  }
}

function draw() {
  drawBackdrop(ctx, game.time);
  if (game.screen === 'title') {
    drawTitle();
    return;
  }
  drawRun(ctx, game.run, game.time, game.particles);
  drawHud(ctx, game.run, game.banked ? game.totalScore - game.run.score : game.totalScore, audio.muted);
  drawPanel(ctx, game.run, game.time);
  game.buttons = [];
  if (game.screen !== 'playing') drawEndScreens();
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000);
  frame.last = now;
  // Letterbox the 1280x720 view into the window.
  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#04141d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
  handleKeys();
  handleClicks();
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// Boot: shot poses and the self-test are deterministic; normal play opens
// on the title screen over a living reef.
if (params.has('selftest')) {
  const report = runSelfTests();
  window.__selftest = report;
  newRun(0);
  game.screen = 'playing';
  const drawReport = () => {
    drawBackdrop(ctx, 4);
    ctx.fillStyle = 'rgba(4, 26, 38, 0.94)';
    ctx.fillRect(60, 40, VIEW_W - 120, VIEW_H - 80);
    ctx.font = '700 30px Georgia, serif';
    ctx.fillStyle = report.failed ? '#ff5d8f' : '#2ec4b6';
    ctx.textAlign = 'left';
    ctx.fillText(`Reefchart self-test: ${report.passed}/${report.total} PASS`, 96, 92);
    ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
    report.results.forEach((r, i) => {
      const col = Math.floor(i / 24);
      const row = i % 24;
      ctx.fillStyle = r.ok ? '#cfe8e4' : '#ff8fab';
      ctx.fillText(`${r.ok ? '✓' : '✗'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`,
        96 + col * 560, 132 + row * 23);
    });
  };
  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
  drawReport();
} else if (shotKind && SHOT_LEVELS[shotKind] !== undefined) {
  game.seedBase = seedParam || 20261212;
  newRun(SHOT_LEVELS[shotKind]);
  poseRun(game.run, shotKind);
  game.time = 12.5;
  if (shotKind === 'title') {
    game.screen = 'title';
  } else if (shotKind === 'win') {
    game.banked = true;
    game.totalScore = game.run.score + 1450;
    game.screen = 'won';
  } else {
    game.screen = 'playing';
    spawnParticles(game.run.player.x + 1, game.run.player.y, '#ffd166', 14, 1.2);
    spawnParticles(game.run.player.x - 0.6, game.run.player.y + 0.4, 'rgba(200,245,255,0.9)', 10, 0.5);
  }
  // Frozen frame: draw the same instant every rAF so captures are stable.
  const frozen = () => {
    const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04141d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale,
      (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
    draw();
    window.__shotReady = true;
    requestAnimationFrame(frozen);
  };
  requestAnimationFrame(frozen);
} else {
  newRun(0);
  // Let the title reef look lived-in: chart a little of it.
  poseRun(game.run, 'title');
  game.screen = 'title';
  requestAnimationFrame(frame);
}

window.__reefchart = game;
