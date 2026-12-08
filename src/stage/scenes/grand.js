// The grand prize: a closer look at the trophy, three clues, a long hush, and the biggest reveal.
import { W, H, TAU, CREAM, clamp, lerp, prog, easeOut, easeIn, easeInOut, easeOutExpo, easeOutBack, rng, fit, layout, text, makeCanvas } from '../lib.js';
import { stage, dust, vignette, rays, glow, flash, shockwave, burst, snow, firework, glint, twinkles, glowSprite } from '../fx.js';
import { trophy, trophyGlints, eyebrow, winnerNames, revealPanel } from '../widgets.js';
import { GRAND, HEARTBEATS } from '../../timeline.mjs';

const layer = makeCanvas(W, H);

function titleCard(g, A, award, t) {
  const out = prog(t, 4.05, 4.5);
  // the light goes down before the clues start
  stage(g, t, { cy: H * 0.5, glow: 1 - 0.7 * out, arcs: 1 - out, dim: 0.3 * out });
  rays(g, W / 2, 560, t, 0.17 * (1 - out), 1.5, 0.09);
  dust(g, t, 1.2 - 0.5 * out);
  g.save();
  g.globalAlpha = 1 - out;
  const e = easeOut(prog(t, 2.2, 3.0));
  const s = 250 * (0.8 + 0.2 * e);
  g.globalAlpha *= e;
  g.drawImage(A.emblem, W / 2 - s / 2, 212 - s / 2, s, s);
  g.restore();
  const zoom = lerp(1.5, 1, easeOutExpo(prog(t, 2.2, 3.1))) + 0.015 * prog(t, 3, 4.5);
  text(g, award.title, W / 2, 668, {
    size: fit(g, award.title, 330, 800, 1500), weight: 800, gold: true, scale: zoom,
    alpha: prog(t, 2.2, 2.55) * (1 - out), shine: prog(t, 3.1, 4.1),
  });
  text(g, award.subtitle, W / 2, 826, {
    size: fit(g, award.subtitle, 80, 600, 1500, 10), weight: 600, spacing: 10,
    reveal: prog(t, 2.8, 3.6), alpha: 1 - out,
  });
  twinkles(g, t, { x: 520, y: 330, w: 880, h: 380, n: 9, seed: 61, alpha: prog(t, 2.8, 3.4) * (1 - out) });
}

function macro(g, A, t) {
  const img = A.macro(Math.round(prog(t, -0.5, 2.75) * 97));
  g.fillStyle = '#04071a';
  g.fillRect(0, 0, W, H);
  if (img) g.drawImage(img, 0, 0, W, H);
  dust(g, t, 0.9);
  vignette(g, 0.9);
  const shade = g.createLinearGradient(0, H - 330, 0, H);
  shade.addColorStop(0, 'rgba(4,7,26,0)');
  shade.addColorStop(0.75, 'rgba(4,7,26,0.85)');
  g.fillStyle = shade;
  g.fillRect(0, H - 330, W, 330);
  eyebrow(g, '마지막 시상', W / 2, 935, { size: 54, alpha: env2(t, 0.35, 2.3), spread: easeOut(prog(t, 0.35, 1.4)) });
}

const env2 = (t, a, b) => Math.min(prog(t, a, a + 0.5), 1 - prog(t, b - 0.4, b));

// clue 1: one pool of light for every place named
function places(g, clue, s) {
  const parts = clue.split(/,\s*/);
  const alpha = 1 - prog(s, 2.65, 3.0);
  parts.forEach((part, i) => {
    const x = parts.length === 1 ? W / 2 : 400 + (1120 * i) / (parts.length - 1);
    const at = 0.1 + i * 0.75;
    const p = easeOut(prog(s, at, at + 0.45)) * alpha;
    if (p <= 0) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = p;
    const beam = g.createLinearGradient(0, -60, 0, 830);
    beam.addColorStop(0, 'rgba(255,212,125,0.38)');
    beam.addColorStop(1, 'rgba(255,186,80,0.06)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(x - 20, -60);
    g.lineTo(x + 20, -60);
    g.lineTo(x + 200, 830);
    g.ellipse(x, 830, 200, 36, 0, 0, Math.PI);
    g.closePath();
    g.fill();
    g.restore();
    glow(g, x, 830, 270, 0.6 * p, 0.22);
    text(g, part, x, 590, {
      size: fit(g, part, 82, 700, 440), weight: 700, alpha: p, reveal: prog(s, at + 0.05, at + 0.75), rise: 30 * (1 - p),
    });
  });
}

// clue 2: quiet, a single candle
function quiet(g, clue, s) {
  const a = Math.min(prog(s, 3.0, 3.6), 1 - prog(s, 5.65, 6.0));
  if (a <= 0) return;
  const flick = Math.sin(s * 11) * 0.06 + Math.sin(s * 23) * 0.04;
  g.save();
  g.globalAlpha = a;
  const body = g.createLinearGradient(930, 0, 990, 0);
  body.addColorStop(0, '#b99a63');
  body.addColorStop(0.4, '#f6e6bd');
  body.addColorStop(1, '#a8884f');
  g.fillStyle = body;
  g.fillRect(932, 800, 56, 280);
  glow(g, 960, 738, 330 * (1 + flick), 0.5 * a);
  g.translate(960, 788);
  g.scale(1, 1 + flick);
  const flame = g.createRadialGradient(0, -34, 2, 0, -34, 62);
  flame.addColorStop(0, '#fffdf2');
  flame.addColorStop(0.55, '#ffd77a');
  flame.addColorStop(1, 'rgba(240,140,40,0.15)');
  g.fillStyle = flame;
  g.beginPath();
  g.moveTo(0, -108);
  g.bezierCurveTo(14, -70, 34, -46, 28, -22);
  g.bezierCurveTo(20, 8, -20, 8, -28, -22);
  g.bezierCurveTo(-34, -46, -14, -70, 0, -108);
  g.fill();
  g.restore();
  const l = layout(g, clue, 90, 700, 1500, 2);
  l.lines.forEach((line, i) => {
    text(g, line, W / 2, 470 + (i - (l.lines.length - 1) / 2) * l.size * 1.35, {
      size: l.size, weight: 700, reveal: prog(s, 3.25 + i * 0.7, 4.6 + i * 0.7), alpha: a,
    });
  });
}

let points = null;
function silhouettePoints(A) {
  if (points) return points;
  const img = A.turn(0);
  if (!img) return null;
  const c = makeCanvas(190, 275);
  const cg = c.getContext('2d', { willReadFrequently: true });
  cg.drawImage(img, 0, 0, 190, 275);
  const d = cg.getImageData(0, 0, 190, 275).data;
  const solid = [];
  for (let y = 0; y < 275; y++) {
    for (let x = 0; x < 190; x++) if (d[(y * 190 + x) * 4 + 3] > 160) solid.push([x / 190, y / 275]);
  }
  const rnd = rng(77);
  points = {
    aspect: img.width / img.height,
    list: Array.from({ length: 1300 }, () => solid[Math.floor(rnd() * solid.length)]),
  };
  return points;
}

const SHAPE = { x: W / 2, bottom: 1032, height: 690 };

// clue 3: light collects into the shape of the trophy
function assemble(g, A, clue, s) {
  const k = prog(s, 5.2, 6.1);
  if (k <= 0) return;
  const pts = silhouettePoints(A);
  trophy(g, A, { ...SHAPE, yaw: 0, alpha: prog(s, 7.4, 9.0), halo: 0.25, filter: 'brightness(0.16)' });
  if (pts) {
    const ih = SHAPE.height / 0.775;
    const iw = ih * pts.aspect;
    const left = SHAPE.x - iw / 2;
    const top = SHAPE.bottom - ih * 0.888;
    const rnd = rng(78);
    g.save();
    g.globalCompositeOperation = 'lighter';
    pts.list.forEach(([px, py]) => {
      const a = rnd() * TAU;
      const far = 260 + rnd() * 700;
      const delay = rnd() * 1.3;
      const size = 4 + rnd() * 7;
      const p = easeInOut(prog(s, 5.2 + delay, 7.45 + delay));
      const tx = left + px * iw;
      const ty = top + py * ih;
      const x = tx + Math.cos(a + (1 - p) * 2) * far * (1 - p);
      const y = ty + Math.sin(a + (1 - p) * 2) * far * 0.6 * (1 - p);
      g.globalAlpha = k * (0.45 + 0.45 * p) * (0.65 + 0.35 * Math.sin(s * 7 + a * 9));
      g.drawImage(glowSprite, x - size, y - size, size * 2, size * 2);
    });
    g.restore();
  }
  text(g, clue, W / 2, 212, { size: fit(g, clue, 76, 700, 1600), weight: 700, reveal: prog(s, 5.9, 7.1) });
}

function clues(g, A, award, t) {
  const s = t - GRAND.suspense;
  const hush = easeInOut(prog(t, GRAND.silence, GRAND.silence + 0.4));
  let pulse = 0;
  for (const hb of HEARTBEATS) if (s >= hb) pulse = Math.max(pulse, Math.exp(-(s - hb) * 6));
  stage(g, t, { cy: H * 0.55, glow: 0.3 + 0.5 * pulse * (1 - hush), arcs: 0.4 * pulse, dim: 0.3 + 0.4 * hush });
  dust(g, t, 0.7 * (1 - hush));
  const star = [SHAPE.x, SHAPE.bottom - SHAPE.height * 0.74];
  if (hush < 1) {
    const l = layer.getContext('2d');
    l.clearRect(0, 0, W, H);
    places(l, award.clues[0] || '', s);
    quiet(l, award.clues[1] || '', s);
    assemble(l, A, award.clues[2] || '', Math.min(s, 9));
    eyebrow(l, `${award.title}  ${award.subtitle}`, W / 2, 98, { alpha: prog(s, 0.1, 0.7) });
    const scale = 1 - 0.93 * hush;
    g.save();
    g.globalAlpha = 1 - hush;
    g.translate(star[0], star[1]);
    g.scale(scale, scale);
    g.translate(-star[0], -star[1]);
    g.drawImage(layer, 0, 0);
    g.restore();
  }
  if (hush > 0) {
    const beat = 1 + 0.18 * Math.sin((t - GRAND.silence) * 17);
    glow(g, star[0], star[1], 130 * beat, hush);
    glint(g, star[0], star[1], 200 * beat, 0.95 * hush);
  }
  vignette(g, 1);
}

const FIREWORKS = [
  [0, 1330, 250, 1.1], [0.75, 1750, 330, 0.9], [1.5, 1120, 210, 0.8], [2.25, 1560, 200, 1.0],
  [3.75, 1250, 330, 0.9], [5.25, 1700, 220, 1.0], [6.75, 1200, 190, 0.85], [8.25, 1620, 300, 0.9], [10.0, 1330, 200, 1.0],
];

function reveal(g, A, award, r) {
  const cx = 1500;
  stage(g, r, { cx, cy: H * 0.47, arcs: 0.8 });
  vignette(g, 0.55);
  rays(g, cx, 520, r, 0.27 * prog(r, 0, 0.8), 1.5, 0.08);
  glow(g, cx, 520, 660, 0.3);
  dust(g, r, 1.3);
  FIREWORKS.forEach(([at, x, y, size], i) => firework(g, r - at, x, y, 90 + i, size));
  // later shots of paper fly behind the photo so the face stays clear
  for (const [at, seed] of [[3.0, 91], [6.2, 101]]) {
    burst(g, r - at, { x: 700, y: H + 30, angle: -1.2, spread: 0.45, n: 130, seed, speed: 2600 });
    burst(g, r - at, { x: W - 60, y: H + 30, angle: -2.01, spread: 0.45, n: 130, seed: seed + 1, speed: 2600 });
  }
  revealPanel(g, A, award.winners, r, { side: 'left', edge: 955, width: 1010 });
  // sparkle only above and below the words; lingering paper stays behind them
  twinkles(g, r, { x: cx - 400, y: 30, w: 800, h: 60, n: 4, seed: 63, size: 36, alpha: prog(r, 1.2, 2.2) });
  twinkles(g, r, { x: cx - 400, y: 900, w: 800, h: 130, n: 6, seed: 64, size: 36, alpha: prog(r, 1.2, 2.2) });
  snow(g, r, { n: 46, seed: 33, size: 0.9, alpha: prog(r, 1.2, 2.6), x0: 960, x1: W });

  const e = easeOutBack(prog(r, 0.35, 1.2));
  if (e > 0) {
    const s = 200 * e;
    g.drawImage(A.emblem, cx - s / 2, 168 - s / 2, s, s);
  }
  const head = `${award.title} · ${award.subtitle}`;
  text(g, head, cx, 354, { size: fit(g, head, 58, 700, 740, 3), weight: 700, spacing: 3, gold: true, reveal: prog(r, 0.55, 1.3) });
  const rule = 320 * easeOut(prog(r, 0.8, 1.5));
  g.fillStyle = 'rgba(233,198,117,0.75)';
  g.fillRect(cx - rule / 2, 392, rule, 3);
  winnerNames(g, award.winners, cx, 594, { size: 212, maxWidth: 720, t: r - 0.6 });
  const msg = layout(g, award.message, 46, 500, 700, 2);
  const y = award.winners.length > 1 ? 786 : 732;
  msg.lines.forEach((line, i) => {
    text(g, line, cx, y + i * msg.size * 1.52, { size: msg.size, reveal: prog(r, 2.0 + i * 0.8, 3.2 + i * 0.8) });
  });

  const bottom = lerp(1620, 1056, easeOutBack(prog(r, 0.2, 1.2)));
  const yaw = -10 + 90 * r + 270 * (1 - Math.exp(-2.2 * r));
  trophy(g, A, { x: 975, bottom, height: 515, yaw, halo: 0.5 });
  trophyGlints(g, r, 975, bottom, 515, prog(r, 1.5, 2.5));

  shockwave(g, cx, 520, r, 1500);
  shockwave(g, cx, 520, r - 0.35, 1100);
  for (const [at, seed] of [[0, 51], [0.5, 71]]) {
    burst(g, r - at, { x: 60, y: H + 30, angle: -1.13, spread: 0.45, n: 130, seed, speed: 2600, life: 3.4 });
    burst(g, r - at, { x: W - 60, y: H + 30, angle: -2.01, spread: 0.45, n: 130, seed: seed + 1, speed: 2600, life: 3.4 });
  }
  flash(g, r, { x: cx, y: 520, dur: 0.85, peak: 1 });
}

export function grandScene(g, A, data, t, sc) {
  const { award } = sc;
  if (t < 2.1) macro(g, A, t);
  else if (t < 2.7) {
    macro(g, A, t);
    const l = layer.getContext('2d');
    l.clearRect(0, 0, W, H);
    titleCard(l, A, award, t);
    g.save();
    g.globalAlpha = prog(t, 2.1, 2.7);
    g.drawImage(layer, 0, 0);
    g.restore();
  } else if (t < GRAND.suspense) {
    titleCard(g, A, award, t);
    vignette(g, 0.8);
  } else if (t < GRAND.reveal) clues(g, A, award, t);
  else reveal(g, A, award, t - GRAND.reveal);
}
