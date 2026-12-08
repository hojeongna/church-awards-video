// One award: big category title, suspense, one beat of silence, then the winner.
import { W, H, clamp, lerp, prog, easeOut, easeIn, easeInOut, easeOutBack, fit, layout, text, goldGradient, makeCanvas } from '../lib.js';
import { stage, dust, vignette, rays, glow, flash, shockwave, burst, snow, glint, twinkles } from '../fx.js';
import { archPath, icon, trophy, trophyGlints, eyebrow, winnerNames, revealPanel } from '../widgets.js';
import { suspenseEffect, gather } from './suspense.js';
import { AWARD } from '../../timeline.mjs';

const ORDINAL = ['첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const layer = makeCanvas(W, H);

function intro(g, award, index, t) {
  const out = prog(t, 3.35, 3.75);
  const alpha = 1 - out;
  const zoom = 1 + 0.012 * t;
  rays(g, W / 2, 390, t, 0.1 * prog(t, 0.3, 1.5) * alpha, 1.3, 0.12);
  twinkles(g, t, { x: 220, y: 240, w: 480, h: 520, n: 5, seed: 70 + index, size: 28, alpha: prog(t, 1.2, 2) * alpha });
  twinkles(g, t, { x: 1220, y: 240, w: 480, h: 520, n: 5, seed: 80 + index, size: 28, alpha: prog(t, 1.2, 2) * alpha });
  g.save();
  g.translate(W / 2, H / 2);
  g.scale(zoom, zoom);
  g.translate(-W / 2, -H / 2 - 40 * easeIn(out));
  eyebrow(g, `${ORDINAL[index] || index + 1} 번째 시상`, W / 2, 178, {
    alpha: alpha * prog(t, 0.15, 0.6), spread: easeOut(prog(t, 0.15, 1.1)),
  });
  const p = easeInOut(prog(t, 0.2, 1.4));
  glow(g, W / 2, 385, 250, 0.3 * p * alpha);
  g.save();
  g.globalAlpha = alpha;
  g.beginPath();
  archPath(g, W / 2, 232, 236, 290);
  g.strokeStyle = goldGradient(g, 840, 232, 1080, 520);
  g.lineWidth = 4;
  g.setLineDash([1100 * p, 4000]);
  g.stroke();
  g.restore();
  icon(g, award.icon, W / 2, 392, 150, prog(t, 0.5, 1.8), alpha);
  text(g, award.title, W / 2, 738, {
    size: fit(g, award.title, 188, 800, 1640), weight: 800, gold: true, alpha,
    reveal: prog(t, 0.6, 1.65), shine: prog(t, 1.9, 3.0),
  });
  text(g, award.tagline, W / 2, 852, { size: fit(g, award.tagline, 50, 500, 1500), reveal: prog(t, 1.3, 2.2), alpha });
  g.restore();
}

function suspense(g, A, award, t) {
  const s = t - AWARD.suspense;
  const k = easeInOut(prog(t, AWARD.silence, AWARD.silence + 0.4));
  if (k < 1) {
    const l = layer.getContext('2d');
    l.clearRect(0, 0, W, H);
    gather(l, s, 0.2 + 0.8 * prog(s, 0, 3.6));
    suspenseEffect(l, A, award, Math.min(s, AWARD.silence - AWARD.suspense));
    eyebrow(l, award.title, W / 2, 98, { alpha: prog(s, 0.15, 0.7) });
    const scale = (1 + 0.035 * prog(s, 0, 3.75)) * (1 - 0.92 * k);
    g.save();
    g.globalAlpha = prog(s, -0.05, 0.4) * (1 - k);
    g.translate(W / 2, H / 2);
    g.scale(scale, scale);
    g.translate(-W / 2, -H / 2);
    g.drawImage(layer, 0, 0);
    g.restore();
  }
  // the held breath: only one small light is left
  if (k > 0) {
    const beat = 1 + 0.14 * Math.sin((t - AWARD.silence) * 17);
    glow(g, W / 2, H / 2, 120 * beat, k);
    glint(g, W / 2, H / 2, 170 * beat, 0.9 * k);
  }
}

function reveal(g, A, award, index, r) {
  const left = index % 2 === 0;
  const cx = left ? 1450 : 470;
  const trophyX = left ? 915 : 1005;
  stage(g, r, { cx, cy: H * 0.47, arcs: 0.6 });
  vignette(g, 0.6);
  rays(g, cx, 520, r, 0.16 * prog(r, 0, 0.8), 1.25);
  glow(g, cx, 520, 560, 0.22);
  dust(g, r, 1);
  revealPanel(g, A, award.winners, r, { side: left ? 'left' : 'right' });
  // sparkle only above and below the words; lingering paper stays behind them
  twinkles(g, r, { x: cx - 400, y: 40, w: 800, h: 100, n: 3, seed: 40 + index, size: 30, alpha: prog(r, 1.2, 2.2) });
  twinkles(g, r, { x: cx - 400, y: 870, w: 800, h: 150, n: 4, seed: 50 + index, size: 30, alpha: prog(r, 1.2, 2.2) });
  snow(g, r, {
    n: 34, seed: 8 + index, size: 0.85, alpha: prog(r, 1.4, 3), x0: left ? 960 : 0, x1: left ? W : 960,
  });

  const out = prog(r, 8.65, 9.2);
  g.save();
  g.globalAlpha = 1 - out;
  g.translate(-50 * easeIn(out), 0);
  icon(g, award.icon, cx, 212, 112, prog(r, 0.35, 1.5));
  text(g, award.title, cx, 346, {
    size: fit(g, award.title, 62, 700, 740, 4), weight: 700, spacing: 4, gold: true, reveal: prog(r, 0.45, 1.1),
  });
  const rule = 240 * easeOut(prog(r, 0.7, 1.4));
  g.fillStyle = 'rgba(233,198,117,0.7)';
  g.fillRect(cx - rule / 2, 384, rule, 3);
  winnerNames(g, award.winners, cx, 562, { size: 176, maxWidth: 800, t: r - 0.5 });
  const msg = layout(g, award.message, 44, 500, 730, 2);
  const y = award.winners.length > 1 ? 742 : 694;
  msg.lines.forEach((line, i) => {
    text(g, line, cx, y + i * msg.size * 1.5, { size: msg.size, reveal: prog(r, 1.6 + i * 0.7, 2.7 + i * 0.7) });
  });
  g.restore();

  const bottom = lerp(1480, 1050, easeOutBack(prog(r, 0.15, 1.05)));
  // fast spin on entry, settling into one rendered step (3 degrees) per video frame
  const yaw = -10 + 90 * r + 270 * (1 - Math.exp(-2.2 * r));
  trophy(g, A, { x: trophyX, bottom, height: 420, yaw, halo: 0.28 });
  trophyGlints(g, r, trophyX, bottom, 420, prog(r, 1.5, 2.5));

  shockwave(g, cx, 520, r, 1200);
  burst(g, r, { x: 60, y: H + 30, angle: -1.13, spread: 0.42, n: 120, seed: 3 + index, speed: 2500, life: 3.2 });
  burst(g, r, { x: W - 60, y: H + 30, angle: -2.01, spread: 0.42, n: 120, seed: 13 + index, speed: 2500, life: 3.2 });
  burst(g, r - 0.35, { x: cx, y: 430, angle: -Math.PI / 2, spread: 1.5, n: 90, seed: 23 + index, speed: 1500, life: 4.5, size: 0.8 });
  flash(g, r, { x: cx, y: 520, dur: 0.6, peak: 0.95 });
}

export function awardScene(g, A, data, t, sc) {
  const { award, index } = sc;
  if (t >= AWARD.reveal) {
    reveal(g, A, award, index, t - AWARD.reveal);
    return;
  }
  const hush = clamp((t - AWARD.silence) / 0.4);
  stage(g, t, {
    cy: H * 0.45, glow: 1 - 0.55 * prog(t, 3.5, 5.5), arcs: 1 - prog(t, 3.4, 4.2), dim: 0.55 * hush,
  });
  dust(g, t, 0.8 * (1 - hush));
  if (t < AWARD.suspense) intro(g, award, index, t);
  else suspense(g, A, award, t);
  vignette(g, 0.75 + 0.25 * prog(t, 3.75, 5));
}
