// Background and light effects. Everything is a pure function of time.
import { W, H, TAU, clamp, lerp, prog, rng, makeCanvas, easeOut } from './lib.js';

const dot = makeCanvas(128, 128);
{
  const g = dot.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,231,170,1)');
  r.addColorStop(0.35, 'rgba(255,214,130,0.45)');
  r.addColorStop(1, 'rgba(255,200,110,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
}
export const glowSprite = dot;

const vignetteCanvas = makeCanvas(W, H);
{
  const g = vignetteCanvas.getContext('2d');
  const r = g.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1250);
  r.addColorStop(0, 'rgba(2,4,16,0)');
  r.addColorStop(1, 'rgba(2,4,16,0.82)');
  g.fillStyle = r;
  g.fillRect(0, 0, W, H);
}

const raysCanvas = makeCanvas(1600, 1600);
{
  const g = raysCanvas.getContext('2d');
  const rnd = rng(7);
  g.translate(800, 800);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + rnd() * 0.12;
    const half = 0.025 + rnd() * 0.05;
    const grad = g.createRadialGradient(0, 0, 60, 0, 0, 800);
    grad.addColorStop(0, `rgba(255,222,150,${0.5 + rnd() * 0.4})`);
    grad.addColorStop(1, 'rgba(255,210,130,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 800, a - half, a + half);
    g.closePath();
    g.fill();
  }
}

const motes = (() => {
  const rnd = rng(11);
  return Array.from({ length: 90 }, () => ({
    x: rnd() * W, y: rnd() * H, r: 3 + Math.pow(rnd(), 3) * 26, v: 8 + rnd() * 22,
    a: 0.08 + rnd() * 0.3, p: rnd() * TAU, w: 0.4 + rnd() * 1.4,
  }));
})();

export function dust(g, t, amount = 1) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const m of motes) {
    const y = ((m.y - t * m.v) % (H + 80) + H + 80) % (H + 80) - 40;
    const x = m.x + Math.sin(t * 0.3 + m.p) * 18;
    g.globalAlpha = clamp(m.a * (0.65 + 0.35 * Math.sin(t * m.w + m.p)) * amount);
    g.drawImage(dot, x - m.r, y - m.r, m.r * 2, m.r * 2);
  }
  g.restore();
}

// navy stage with a soft pool of light and faint chapel-window arcs
export function stage(g, t, { cx = W / 2, cy = H * 0.36, glow = 1, arcs = 1, dim = 0 } = {}) {
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d1540');
  bg.addColorStop(0.6, '#090f2e');
  bg.addColorStop(1, '#050918');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  if (glow > 0) {
    const r = g.createRadialGradient(cx, cy, 0, cx, cy, 980);
    r.addColorStop(0, `rgba(55,76,176,${0.55 * glow})`);
    r.addColorStop(0.5, `rgba(35,50,126,${0.22 * glow})`);
    r.addColorStop(1, 'rgba(20,30,80,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, W, H);
  }
  if (arcs > 0) {
    g.save();
    g.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const rad = 380 + i * 170 + Math.sin(t * 0.25 + i) * 10;
      g.strokeStyle = `rgba(233,198,117,${(0.085 - i * 0.01) * arcs})`;
      g.beginPath();
      g.moveTo(W / 2 - rad, H + 40);
      g.lineTo(W / 2 - rad, H * 0.92);
      g.arc(W / 2, H * 0.92, rad, Math.PI, 0);
      g.lineTo(W / 2 + rad, H + 40);
      g.stroke();
    }
    g.restore();
  }
  if (dim > 0) {
    g.fillStyle = `rgba(2,3,12,${dim})`;
    g.fillRect(0, 0, W, H);
  }
}

export function vignette(g, alpha = 1) {
  g.save();
  g.globalAlpha = clamp(alpha);
  g.drawImage(vignetteCanvas, 0, 0);
  g.restore();
}

export function rays(g, x, y, t, alpha = 0.2, scale = 1, speed = 0.05) {
  if (alpha <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = clamp(alpha);
  g.translate(x, y);
  g.rotate(t * speed);
  g.drawImage(raysCanvas, -800 * scale, -800 * scale, 1600 * scale, 1600 * scale);
  g.restore();
}

export function glow(g, x, y, r, alpha = 1, sy = 1) {
  if (alpha <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha *= clamp(alpha);
  g.drawImage(dot, x - r, y - r * sy, r * 2, r * 2 * sy);
  g.restore();
}

export function flash(g, dt, { dur = 0.55, peak = 0.9, x = W / 2, y = H / 2 } = {}) {
  if (dt < 0 || dt > dur) return;
  const k = Math.pow(1 - dt / dur, 2);
  g.save();
  const r = g.createRadialGradient(x, y, 0, x, y, 1500);
  r.addColorStop(0, `rgba(255,250,232,${peak * k})`);
  r.addColorStop(1, `rgba(255,226,160,${peak * k * 0.65})`);
  g.fillStyle = r;
  g.fillRect(0, 0, W, H);
  g.restore();
}

// expanding ring on impact
export function shockwave(g, x, y, dt, size = 1100) {
  if (dt < 0 || dt > 1.1) return;
  const k = easeOut(dt / 1.1);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = `rgba(255,224,150,${0.7 * (1 - k)})`;
  g.lineWidth = 2 + 26 * (1 - k);
  g.beginPath();
  g.arc(x, y, 60 + size * k, 0, TAU);
  g.stroke();
  g.restore();
}

const PAPER = ['#f6d77e', '#d9a441', '#fff2c9', '#f6d77e', '#9fbaff', '#ffffff', '#f2a7a0'];

function piece(g, x, y, w, h, rot, flip, color, alpha) {
  if (alpha <= 0 || y < -40 || y > H + 40 || x < -40 || x > W + 40) return;
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(rot);
  g.scale(1, Math.max(0.08, Math.abs(Math.cos(flip))));
  g.fillStyle = color;
  g.fillRect(-w / 2, -h / 2, w, h);
  if (Math.cos(flip) < 0) {
    g.fillStyle = 'rgba(40,20,0,0.35)';
    g.fillRect(-w / 2, -h / 2, w, h);
  }
  g.restore();
}

// cannon burst of paper; dt = seconds since the shot
export function burst(g, dt, { x, y, angle, spread = 0.75, speed = 2100, n = 120, seed = 1, life = 5.5, size = 1 }) {
  if (dt < 0 || dt > life) return;
  const rnd = rng(seed);
  const k = 1.9;
  const grav = 520;
  for (let i = 0; i < n; i++) {
    const a = angle + (rnd() - 0.5) * spread * 2;
    const v = speed * (0.35 + 0.65 * rnd());
    const w = (11 + rnd() * 12) * size;
    const h = (7 + rnd() * 7) * size;
    const r0 = rnd() * TAU;
    const spin = (rnd() - 0.5) * 9;
    const f0 = rnd() * TAU;
    const fs = 4 + rnd() * 9;
    const color = PAPER[Math.floor(rnd() * PAPER.length)];
    const fade = 1 - prog(dt, life * (0.55 + 0.35 * rnd()), life);
    const e = (1 - Math.exp(-k * dt)) / k;
    const px = x + Math.cos(a) * v * e + Math.sin(dt * 2.4 + f0) * 22 * prog(dt, 0.6, 1.6);
    const py = y + Math.sin(a) * v * e + (grav / k) * (dt - e);
    piece(g, px, py, w, h, r0 + spin * dt, f0 + fs * dt, color, fade);
  }
}

// gentle paper snow
export function snow(g, t, { n = 60, seed = 5, alpha = 1, x0 = 0, x1 = W, size = 1 } = {}) {
  if (alpha <= 0) return;
  const rnd = rng(seed);
  for (let i = 0; i < n; i++) {
    const v = 70 + rnd() * 110;
    const off = rnd() * (H + 80);
    const bx = x0 + rnd() * (x1 - x0);
    const w = (9 + rnd() * 9) * size;
    const f0 = rnd() * TAU;
    const color = PAPER[Math.floor(rnd() * PAPER.length)];
    const y = ((off + t * v) % (H + 80)) - 40;
    piece(g, bx + Math.sin(t * 1.1 + f0) * 30, y, w, w * 0.62, f0 + t * (rnd() - 0.5) * 3, f0 + t * (2 + rnd() * 4), color, alpha * 0.9);
  }
}

// firework of golden streaks
export function firework(g, dt, x, y, seed = 3, radius = 1) {
  if (dt < 0 || dt > 1.8) return;
  const rnd = rng(seed);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  const k = 2.6;
  const pos = (a, v, d) => {
    const e = (1 - Math.exp(-k * d)) / k;
    return [x + Math.cos(a) * v * e, y + Math.sin(a) * v * e + 60 * d * d];
  };
  for (let i = 0; i < 74; i++) {
    const a = rnd() * TAU;
    const v = (260 + rnd() * 640) * radius;
    const [x1, y1] = pos(a, v, dt);
    const [x0, y0] = pos(a, v, Math.max(0, dt - 0.09));
    const alpha = Math.pow(1 - dt / 1.8, 1.4);
    g.strokeStyle = rnd() < 0.8 ? `rgba(255,214,125,${alpha})` : `rgba(190,208,255,${alpha})`;
    g.lineWidth = 2 + rnd() * 2.4;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  g.restore();
  glow(g, x, y, 200 * radius, 0.6 * (1 - dt / 0.6));
}

// four-point glint
export function glint(g, x, y, r, alpha) {
  if (alpha <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = clamp(alpha);
  g.translate(x, y);
  for (let i = 0; i < 2; i++) {
    const grad = g.createLinearGradient(-r, 0, r, 0);
    grad.addColorStop(0, 'rgba(255,230,170,0)');
    grad.addColorStop(0.5, 'rgba(255,248,225,1)');
    grad.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(0, 0, r, r * 0.06, 0, 0, TAU);
    g.fill();
    g.rotate(Math.PI / 2);
  }
  g.drawImage(dot, -r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
  g.restore();
}

// repeating twinkles inside a box
export function twinkles(g, t, { x, y, w, h, n = 8, seed = 9, size = 34, alpha = 1 }) {
  const rnd = rng(seed);
  for (let i = 0; i < n; i++) {
    const period = 1.6 + rnd() * 2.2;
    const phase = rnd() * period;
    const px = x + rnd() * w;
    const py = y + rnd() * h;
    const local = ((t + phase) % period) / period;
    const a = Math.max(0, Math.sin(clamp(local / 0.4) * Math.PI));
    glint(g, px, py, size * (0.6 + 0.4 * lerp(0.5, 1, a)), a * alpha);
  }
}
