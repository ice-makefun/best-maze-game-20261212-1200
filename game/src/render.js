// Painting the reef: water, coral walls, sand, the diver, jellies, the
// Pearl Gate beacon, HUD and the chart panel whose map fills as you swim.
// Unexplored water is dimmed but never black — the maze stays readable,
// and the bright charted part is the record of the run so far.

import { BOARD, FONT, HUD_H, PALETTE, PANEL, SHELLS_TO_OPEN, VIEW_H, VIEW_W } from './config.js';
import { exploredFraction, formatClock, starsFor } from './world.js';
import { hashSeed, makeRng } from './random.js';

/** Pixel transform for a maze: tile size and board origin, centred. */
export function boardTransform(maze) {
  const tile = Math.floor(Math.min(BOARD.w / maze.tw, BOARD.h / maze.th));
  const w = tile * maze.tw;
  const h = tile * maze.th;
  return { tile, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
}

export const tileToPx = (t, x, y) => [t.x + x * t.tile, t.y + y * t.tile];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, colour, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, PALETTE.waterTop);
  grad.addColorStop(0.55, PALETTE.waterMid);
  grad.addColorStop(1, PALETTE.waterLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // God-rays slanting through the water.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = 140 + i * 260 + Math.sin(time * 0.14 + i * 1.7) * 26;
    const ray = ctx.createLinearGradient(x, 0, x + 150, VIEW_H);
    ray.addColorStop(0, 'rgba(160, 230, 220, 0.10)');
    ray.addColorStop(1, 'rgba(160, 230, 220, 0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 74, 0);
    ctx.lineTo(x + 230, VIEW_H);
    ctx.lineTo(x + 60, VIEW_H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Distant fish silhouettes drifting past.
  ctx.fillStyle = 'rgba(4, 26, 38, 0.5)';
  for (let i = 0; i < 7; i++) {
    const speed = 9 + i * 2.4;
    const x = ((i * 317 + time * speed) % (VIEW_W + 160)) - 80;
    const y = 96 + ((i * 83) % 540) + Math.sin(time * 0.9 + i) * 7;
    const s = 0.7 + (i % 3) * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 6, 0, 0, Math.PI * 2);
    ctx.moveTo(-15, 0);
    ctx.lineTo(-26, -8);
    ctx.lineTo(-26, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawFloorAndWalls(ctx, run, t, time) {
  const { maze } = run;
  // Sand bed under the whole board.
  const [bx, by] = [t.x - 6, t.y - 6];
  ctx.fillStyle = PALETTE.sandDark;
  roundRect(ctx, bx, by, t.w + 12, t.h + 12, 14);
  ctx.fill();
  const rng = makeRng(hashSeed(`reef-${run.seed}-${run.levelIndex}`));
  const decor = [];
  for (let y = 0; y < maze.th; y++) {
    for (let x = 0; x < maze.tw; x++) {
      decor.push({ hue: rng(), knob: rng(), weed: rng(), speck: rng() });
    }
  }
  for (let y = 0; y < maze.th; y++) {
    for (let x = 0; x < maze.tw; x++) {
      const [px, py] = tileToPx(t, x, y);
      const d = decor[y * maze.tw + x];
      if (maze.tiles[y][x] === 0) {
        ctx.fillStyle = d.hue > 0.5 ? PALETTE.sand : '#cdb27e';
        ctx.fillRect(px, py, t.tile, t.tile);
        if (d.speck > 0.72) {
          ctx.fillStyle = 'rgba(120, 92, 52, 0.5)';
          ctx.beginPath();
          ctx.arc(px + t.tile * (0.25 + d.knob * 0.5), py + t.tile * (0.3 + d.weed * 0.4), 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        if (d.weed > 0.9) drawKelp(ctx, px + t.tile / 2, py + t.tile, t.tile * 0.8, time + x);
      } else {
        // Coral wall block: dark base, coloured crown, knobs on top.
        ctx.fillStyle = PALETTE.coralDark;
        ctx.fillRect(px, py, t.tile, t.tile);
        const colour = PALETTE.coral[Math.floor(d.hue * PALETTE.coral.length)];
        ctx.fillStyle = colour;
        const inset = Math.max(1.5, t.tile * 0.07);
        roundRect(ctx, px + inset, py + inset, t.tile - inset * 2, t.tile - inset * 2, t.tile * 0.24);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.20)';
        ctx.beginPath();
        ctx.arc(px + t.tile * (0.3 + d.knob * 0.35), py + t.tile * 0.32, t.tile * 0.13, 0, Math.PI * 2);
        ctx.fill();
        if (d.weed > 0.86) drawKelp(ctx, px + t.tile * 0.78, py + t.tile * 0.9, t.tile * 0.55, time + y * 2);
      }
    }
  }
  // Caustic shimmer over the sand.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(190, 245, 235, 0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    const yy = t.y + ((i * 71 + time * 13) % t.h);
    for (let xx = 0; xx <= t.w; xx += 34) {
      const y2 = yy + Math.sin(xx * 0.045 + time * 1.7 + i) * 5;
      if (xx === 0) ctx.moveTo(t.x + xx, y2); else ctx.lineTo(t.x + xx, y2);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawKelp(ctx, x, y, h, time) {
  ctx.strokeStyle = PALETTE.kelp;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 4, y);
    ctx.quadraticCurveTo(
      x + i * 6 + Math.sin(time * 1.6 + i) * 4, y - h * 0.55,
      x + i * 8 + Math.sin(time * 1.6 + i + 0.8) * 6, y - h);
    ctx.stroke();
  }
}

function drawDimUnexplored(ctx, run, t) {
  const { maze } = run;
  for (let y = 0; y < maze.th; y++) {
    for (let x = 0; x < maze.tw; x++) {
      if (run.explored.has(`${x},${y}`)) continue;
      const [px, py] = tileToPx(t, x, y);
      ctx.fillStyle = 'rgba(4, 30, 46, 0.58)';
      ctx.fillRect(px, py, t.tile, t.tile);
    }
  }
}

function drawShell(ctx, x, y, r, time, phase, dimmed) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 2 + phase) * 2);
  ctx.globalAlpha = dimmed ? 0.45 : 1;
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 2.1);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.55)');
  glow.addColorStop(1, 'rgba(255, 209, 102, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  // Fan shell: ridged half-disc with a hinge.
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.72);
  ctx.arc(0, r * 0.72, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.goldDeep;
  ctx.lineWidth = 1.6;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.72);
    ctx.lineTo(Math.sin(i * 0.42) * r, r * 0.72 - Math.cos(i * 0.42) * r);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath();
  ctx.arc(0, r * 0.72, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGate(ctx, run, t, time) {
  const [gx, gy] = tileToPx(t, run.gate[0] + 0.5, run.gate[1] + 0.5);
  const open = run.shellsHeld >= SHELLS_TO_OPEN;
  const r = t.tile * 0.62;
  // Beacon of light so the way out is always worth swimming toward.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(gx, gy - 190, gx, gy);
  beam.addColorStop(0, 'rgba(255, 243, 200, 0)');
  beam.addColorStop(1, open ? 'rgba(255, 224, 138, 0.5)' : 'rgba(180, 220, 230, 0.28)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(gx - r * 0.5, gy);
  ctx.lineTo(gx - r * 0.16, gy - 190);
  ctx.lineTo(gx + r * 0.16, gy - 190);
  ctx.lineTo(gx + r * 0.5, gy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Pearl arch.
  ctx.strokeStyle = open ? PALETTE.gold : '#8fb8bd';
  ctx.lineWidth = Math.max(3, t.tile * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(gx, gy + r * 0.55, r, Math.PI, 0);
  ctx.stroke();
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    ctx.fillStyle = PALETTE.pearl;
    ctx.beginPath();
    ctx.arc(gx + Math.cos(a) * r, gy + r * 0.55 + Math.sin(a) * r, Math.max(2.4, t.tile * 0.11), 0, Math.PI * 2);
    ctx.fill();
  }
  // The great pearl, lit when open, asleep when locked.
  const pulse = 1 + Math.sin(time * 2.6) * 0.08;
  const pearlGrad = ctx.createRadialGradient(gx - r * 0.12, gy - r * 0.1, 1, gx, gy, r * 0.52 * pulse);
  pearlGrad.addColorStop(0, '#ffffff');
  pearlGrad.addColorStop(0.55, open ? '#ffe9b0' : '#cfe4e6');
  pearlGrad.addColorStop(1, open ? PALETTE.goldDeep : '#6d9299');
  ctx.fillStyle = pearlGrad;
  ctx.beginPath();
  ctx.arc(gx, gy + r * 0.1, r * 0.46 * pulse, 0, Math.PI * 2);
  ctx.fill();
  const labelX = Math.max(t.x + 86, Math.min(t.x + t.w - 86, gx));
  const labelY = Math.max(t.y + 13, gy - r - 14);
  text(ctx, open ? 'PEARL GATE — OPEN' : `PEARL GATE · ${run.shellsHeld}/${SHELLS_TO_OPEN} SHELLS`,
    labelX, labelY, FONT.tiny, open ? PALETTE.gold : PALETTE.ink, 'center');
}

function drawDiver(ctx, run, t, time) {
  const p = run.player;
  const [x, y] = tileToPx(t, p.x, p.y);
  const s = t.tile / 21;
  ctx.save();
  ctx.translate(x, y);
  if (p.invuln > 0 && Math.floor(time * 9) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.scale(p.facing * s, s);
  const kick = Math.sin(p.swimPhase * 3.2);
  // Fins.
  ctx.fillStyle = PALETTE.gold;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(-11, side * 3.4);
    ctx.rotate(side * 0.35 + kick * side * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-11, side * 4.5);
    ctx.lineTo(-12, side * -1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Legs and suit.
  ctx.strokeStyle = '#123c4c';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-2, side * 2.6);
    ctx.lineTo(-11, side * 3.4 + kick * side * 2.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.ellipse(1, 0, 9.5, 5.6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Air tank.
  ctx.fillStyle = '#cfd8dc';
  roundRect(ctx, -6, -3.4, 11, 4.4, 2.2);
  ctx.fill();
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(-2, -3.4, 3, 4.4);
  // Arm reaching ahead, lamp in hand.
  ctx.strokeStyle = '#e4572e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(6, 3);
  ctx.lineTo(13, 5.5 + Math.sin(p.swimPhase * 3.2 + 1) * 1.6);
  ctx.stroke();
  // Head, mask, snorkel.
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath();
  ctx.arc(11.5, -0.5, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b3b4d';
  roundRect(ctx, 12.5, -3.4, 5.4, 4.6, 2);
  ctx.fill();
  ctx.fillStyle = '#aee9ff';
  roundRect(ctx, 13.4, -2.8, 3.8, 3.2, 1.4);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(9, -4.6);
  ctx.lineTo(7.6, -10);
  ctx.stroke();
  ctx.restore();
  // Lamp glow.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(x, y, 2, x, y, t.tile * 2.6);
  glow.addColorStop(0, 'rgba(255, 238, 180, 0.20)');
  glow.addColorStop(1, 'rgba(255, 238, 180, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, t.tile * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawJelly(ctx, j, t, time) {
  const [x, y] = tileToPx(t, j.x, j.y);
  const r = t.tile * 0.42 * (1 + Math.sin(j.phase * 2.2) * 0.1);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = j.stun > 0 ? 0.55 : 0.92;
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.4, 1, 0, 0, r * 1.25);
  grad.addColorStop(0, '#ffd6e8');
  grad.addColorStop(0.6, PALETTE.danger);
  grad.addColorStop(1, '#b23a6d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.quadraticCurveTo(r * 0.5, r * 0.34, 0, r * 0.2);
  ctx.quadraticCurveTo(-r * 0.5, r * 0.34, -r, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 93, 143, 0.85)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * r * 0.36, r * 0.22);
    ctx.quadraticCurveTo(
      i * r * 0.36 + Math.sin(time * 4 + i * 1.4) * 3.4, r * 0.75,
      i * r * 0.3 + Math.sin(time * 4 + i * 1.4 + 1) * 4.6, r * 1.3);
    ctx.stroke();
  }
  ctx.fillStyle = '#5c1030';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.28, 1.9, 0, Math.PI * 2);
  ctx.arc(r * 0.3, -r * 0.28, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawRun(ctx, run, time, particles) {
  const t = boardTransform(run.maze);
  drawFloorAndWalls(ctx, run, t, time);

  // Currents: chevrons drifting the way the water pushes.
  for (const c of run.currents) {
    const [x, y] = tileToPx(t, c.x + 0.5, c.y + 0.5);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(c.dy, c.dx));
    ctx.strokeStyle = 'rgba(20, 110, 130, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const off = -t.tile * 0.22 + i * t.tile * 0.3 + ((time * 14) % (t.tile * 0.3));
      ctx.beginPath();
      ctx.moveTo(off - 4, -t.tile * 0.2);
      ctx.lineTo(off + 3, 0);
      ctx.lineTo(off - 4, t.tile * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Bubble vents.
  for (const vent of run.vents) {
    const [x, y] = tileToPx(t, vent.x + 0.5, vent.y + 0.5);
    ctx.fillStyle = '#5d4a2f';
    ctx.beginPath();
    ctx.ellipse(x, y + t.tile * 0.18, t.tile * 0.34, t.tile * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200, 245, 255, 0.9)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const rise = ((time * 0.55 + i * 0.27 + vent.x * 0.13) % 1);
      ctx.globalAlpha = (vent.cooldown > 0 ? 0.25 : 0.9) * (1 - rise);
      ctx.beginPath();
      ctx.arc(x + Math.sin(time * 3 + i * 2) * 3, y - rise * t.tile * 0.9, 2 + rise * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Pearls in the dead ends.
  for (const pearl of run.pearls) {
    if (pearl.taken) continue;
    const [x, y] = tileToPx(t, pearl.x + 0.5, pearl.y + 0.5);
    const dimmed = !run.explored.has(`${pearl.x},${pearl.y}`);
    ctx.save();
    ctx.globalAlpha = dimmed ? 0.4 : 1;
    const r = Math.max(3, t.tile * 0.17) * (1 + Math.sin(time * 3 + pearl.phase) * 0.12);
    const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0.5, x, y, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#d9b8c4');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawDimUnexplored(ctx, run, t);

  // Charted course line.
  if (run.course && run.course.length) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -time * 26;
    ctx.beginPath();
    const [sx, sy] = tileToPx(t, run.player.x, run.player.y);
    ctx.moveTo(sx, sy);
    for (const [cx, cy] of run.course) {
      const [px, py] = tileToPx(t, cx + 0.5, cy + 0.5);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  for (const shell of run.shells) {
    if (shell.taken) continue;
    const [x, y] = tileToPx(t, shell.x + 0.5, shell.y + 0.5);
    drawShell(ctx, x, y, t.tile * 0.4, time, shell.phase, !run.explored.has(`${shell.x},${shell.y}`));
  }

  drawGate(ctx, run, t, time);
  for (const j of run.jellies) drawJelly(ctx, j, t, time);
  drawDiver(ctx, run, t, time);

  // Particles (bubbles, sparkles) in tile space.
  for (const particle of particles) {
    const [x, y] = tileToPx(t, particle.x, particle.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(x, y, particle.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return t;
}

export function drawHud(ctx, run, totalScore, muted) {
  ctx.fillStyle = 'rgba(4, 26, 38, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, HUD_H, VIEW_W, 2);
  text(ctx, 'REEFCHART', 26, 26, '700 24px Georgia, serif', PALETTE.gold);
  text(ctx, `Depth ${run.levelIndex + 1} · ${run.level.name}`, 26, 52, FONT.small, PALETTE.inkDim);

  const stat = (x, label, value, colour = PALETTE.ink) => {
    text(ctx, label, x, 20, FONT.tiny, PALETTE.inkDim, 'center');
    text(ctx, value, x, 46, FONT.hud, colour, 'center');
  };
  const urgent = run.timeLeft <= 30 && run.state === 'playing';
  stat(430, 'TIME LEFT', formatClock(run.timeLeft), urgent ? PALETTE.danger : PALETTE.ink);
  stat(540, 'STEPS', String(run.steps));
  stat(650, 'CHARTED', `${Math.round(exploredFraction(run) * 100)}%`);
  stat(765, 'SCORE', String(totalScore + run.score), PALETTE.gold);

  // Shell pips.
  text(ctx, 'SUN SHELLS', 880, 20, FONT.tiny, PALETTE.inkDim, 'center');
  for (let i = 0; i < SHELLS_TO_OPEN; i++) {
    const x = 845 + i * 36;
    ctx.save();
    ctx.globalAlpha = i < run.shellsHeld ? 1 : 0.16;
    drawShell(ctx, x, 46, 13, 0, i, i >= run.shellsHeld);
    ctx.restore();
  }
  text(ctx, muted ? 'M · SOUND OFF' : 'M · SOUND ON', 1254, 20, FONT.tiny, PALETTE.inkDim, 'right');
  text(ctx, 'P pause · R restart', 1254, 46, FONT.small, PALETTE.inkDim, 'right');
}

export function drawPanel(ctx, run, time) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  text(ctx, 'THE CHART', PANEL.x + 20, PANEL.y + 28, '700 19px Georgia, serif', PALETTE.gold);
  text(ctx, 'fills as you swim', PANEL.x + PANEL.w - 20, PANEL.y + 28, FONT.small, PALETTE.inkDim, 'right');

  // Minimap: only charted tiles are inked in.
  const mapX = PANEL.x + 20;
  const mapY = PANEL.y + 48;
  const mapW = PANEL.w - 40;
  const tile = Math.min(mapW / run.maze.tw, 252 / run.maze.th);
  const mw = tile * run.maze.tw;
  const mh = tile * run.maze.th;
  const ox = mapX + (mapW - mw) / 2;
  ctx.fillStyle = '#07293c';
  roundRect(ctx, ox - 5, mapY - 5, mw + 10, mh + 10, 8);
  ctx.fill();
  for (let y = 0; y < run.maze.th; y++) {
    for (let x = 0; x < run.maze.tw; x++) {
      if (!run.explored.has(`${x},${y}`)) continue;
      ctx.fillStyle = run.maze.tiles[y][x] === 1 ? '#b6543f' : PALETTE.sand;
      ctx.fillRect(ox + x * tile, mapY + y * tile, Math.ceil(tile), Math.ceil(tile));
    }
  }
  const dot = (tx, ty, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + tx * tile, mapY + ty * tile, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const shell of run.shells) {
    if (!shell.taken && run.explored.has(`${shell.x},${shell.y}`)) dot(shell.x + 0.5, shell.y + 0.5, PALETTE.gold, 3.4);
  }
  // The gate beacon shows on the chart even before you reach it.
  dot(run.gate[0] + 0.5, run.gate[1] + 0.5, run.shellsHeld >= SHELLS_TO_OPEN ? PALETTE.gold : '#ffffff', 4);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ox + (run.gate[0] + 0.5) * tile, mapY + (run.gate[1] + 0.5) * tile,
    6 + Math.sin(time * 3) * 1.6, 0, Math.PI * 2);
  ctx.stroke();
  dot(run.player.x, run.player.y, '#ff6b35', 4.2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + run.player.x * tile, mapY + run.player.y * tile, 4.2, 0, Math.PI * 2);
  ctx.stroke();

  let y = mapY + mh + 34;
  const row = (label, value, colour = PALETTE.ink) => {
    text(ctx, label, PANEL.x + 20, y, FONT.small, PALETTE.inkDim);
    text(ctx, value, PANEL.x + PANEL.w - 20, y, '700 15px "Segoe UI", system-ui, sans-serif', colour, 'right');
    y += 25;
  };
  row('Pearls gathered', `${run.pearlsHeld} / ${run.pearls.length}`);
  row('Jellyfish stings', String(run.stings), run.stings ? PALETTE.danger : PALETTE.ink);
  row('Par for this depth', `${run.parSteps} steps`);
  row('Run clock', formatClock(run.elapsed));

  // Oxygen bar.
  y += 6;
  text(ctx, 'OXYGEN', PANEL.x + 20, y, FONT.tiny, PALETTE.inkDim);
  text(ctx, `${Math.ceil(run.player.oxygen)}%`, PANEL.x + PANEL.w - 20, y, FONT.small, PALETTE.ink, 'right');
  y += 14;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, PANEL.x + 20, y, PANEL.w - 40, 13, 6);
  ctx.fill();
  const oxy = Math.max(0, run.player.oxygen) / 100;
  ctx.fillStyle = oxy < 0.25 ? PALETTE.danger : PALETTE.teal;
  if (oxy > 0) {
    roundRect(ctx, PANEL.x + 20, y, (PANEL.w - 40) * oxy, 13, 6);
    ctx.fill();
  }
  y += 36;

  // Objective / latest message.
  ctx.fillStyle = 'rgba(255, 209, 102, 0.10)';
  roundRect(ctx, PANEL.x + 16, y - 6, PANEL.w - 32, 54, 10);
  ctx.fill();
  wrapText(ctx, run.message, PANEL.x + 28, y + 8, PANEL.w - 56, 19, FONT.small, PALETTE.gold);
  y += 66;

  const legend = [
    ['WASD / arrows', 'swim'],
    ['Click a tile', 'chart a course'],
    ['Shift (hold)', 'dash — burns air'],
    ['Bubble vent', 'refills oxygen'],
    ['Jellyfish', 'sting: −5 seconds'],
  ];
  for (const [key, what] of legend) {
    if (y > PANEL.y + PANEL.h - 16) break;
    text(ctx, key, PANEL.x + 20, y, '700 13px "Segoe UI", system-ui, sans-serif', PALETTE.ink);
    text(ctx, what, PANEL.x + PANEL.w - 20, y, FONT.small, PALETTE.inkDim, 'right');
    y += 22;
  }
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, font, colour) {
  ctx.font = font;
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, yy, font, colour);
      line = word;
      yy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, font, colour);
}

export function drawOverlayPanel(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(3, 18, 28, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 620;
  const h = 150 + lines.length * 30;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, title, VIEW_W / 2, y + 52, FONT.heading, PALETTE.gold, 'center');
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, y + 102 + i * 30, FONT.body, PALETTE.ink, 'center');
  });
  if (footer) text(ctx, footer, VIEW_W / 2, y + h - 30, FONT.small, PALETTE.inkDim, 'center');
  return { x, y, w, h };
}

export function drawStars(ctx, cx, y, earned) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 56;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = i < earned ? PALETTE.gold : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 === 0 ? 20 : 8.6;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function winLines(run, totalScore) {
  return [
    `${run.level.name} charted in ${formatClock(run.elapsed)} · ${run.steps} steps (par ${run.parSteps})`,
    `Chart ${Math.round(exploredFraction(run) * 100)}% filled · ${run.pearlsHeld} pearls · ${run.stings} stings`,
    `Time bonus ${Math.round(run.timeLeft) * 10} · depth score ${run.score} · total ${totalScore + run.score}`,
  ];
}

export { starsFor };
