// The waiting time before each winner is shown. Every award can use a different effect.
// s = seconds since the suspense started.
import { W, H, TAU, CREAM, GOLD, clamp, lerp, prog, easeOut, easeIn, easeInOut, easeOutBack, rng, noise, goldGradient, layout, text } from '../lib.js';
import { glow, rays, dust, glowSprite } from '../fx.js';
import { archPath, icon } from '../widgets.js';
import { tickTime } from '../../timeline.mjs';

function clueText(g, clue, y, s, { maxWidth = 1500, size = 64 } = {}) {
  const l = layout(g, clue, size, 600, maxWidth, 2);
  const step = l.size * 1.38;
  l.lines.forEach((line, i) => {
    text(g, line, W / 2, y + step * (i - (l.lines.length - 1) / 2), {
      size: l.size, weight: 600, color: CREAM, reveal: prog(s, 0.45 + i * 0.85, 1.55 + i * 0.85),
    });
  });
}

// one lit window for every Sunday of the year
function calendar(g, A, award, s) {
  const count = award.count || 52;
  const rnd = rng(31);
  let lit = 0;
  for (let k = 0; k < count; k++) {
    const x = 388 + (k % 13) * 90 + 32;
    const top = 330 + Math.floor(k / 13) * 122;
    const at = tickTime(k, count);
    const on = s >= at;
    if (on) lit++;
    const pop = on ? easeOutBack(prog(s, at, at + 0.3)) : 0;
    const flicker = 0.85 + 0.15 * Math.sin(s * 3 + rnd() * TAU);
    g.save();
    g.beginPath();
    archPath(g, x, top, 64, 92);
    g.fillStyle = 'rgba(120,140,220,0.07)';
    g.fill();
    g.strokeStyle = 'rgba(233,198,117,0.35)';
    g.lineWidth = 2;
    g.stroke();
    if (on) {
      const w = 64 * lerp(1.25, 1, pop);
      const h = 92 * lerp(1.2, 1, pop);
      glow(g, x, top + 48, 78, 0.5 * flicker);
      g.beginPath();
      archPath(g, x, top - (h - 92) / 2, w, h);
      g.fillStyle = goldGradient(g, x - 40, top, x + 30, top + 100);
      g.globalAlpha = flicker;
      g.fill();
    }
    g.restore();
  }
  text(g, `${lit}${award.countUnit || ''}`, W / 2, 940, { size: 76, weight: 800, gold: true, alpha: lit ? prog(s, 0.3, 0.55) : 0 });
}

// two follow spots searching the stage, then meeting in one place
function spotlight(g, A, award, s) {
  const meet = easeInOut(prog(s, 2.0, 3.45));
  const floor = 880;
  g.fillStyle = 'rgba(233,198,117,0.22)';
  g.fillRect(260, floor, W - 520, 2);
  for (const side of [-1, 1]) {
    const sx = W / 2 + side * 700;
    const tx = W / 2 + Math.sin(s * 1.55 + side * 1.9) * 640 * (1 - meet);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const beam = g.createLinearGradient(sx, -80, tx, floor);
    beam.addColorStop(0, 'rgba(255,214,130,0.44)');
    beam.addColorStop(1, 'rgba(255,188,80,0.13)');
    g.fillStyle = beam;
    for (const [spread, a] of [[210, 0.7], [150, 0.8]]) {
      g.globalAlpha = a * prog(s, 0, 0.5);
      g.beginPath();
      g.moveTo(sx - 12, -80);
      g.lineTo(sx + 12, -80);
      g.lineTo(tx + spread, floor);
      g.ellipse(tx, floor, spread, spread * 0.2, 0, 0, Math.PI);
      g.closePath();
      g.fill();
    }
    g.restore();
    glow(g, tx, floor, 300, 0.55 + 0.35 * meet, 0.25);
    glow(g, sx, -20, 130, 0.8);
  }
  glow(g, W / 2, floor - 10, 150, meet * (0.5 + 0.3 * Math.sin(s * 9)), 0.6);
}

// doors that slowly open and let the light out
function door(g, A, award, s) {
  const cx = W / 2;
  const top = 370;
  const bottom = 970;
  const half = 215;
  const cy = (top + bottom) / 2;
  const angle = ((14 * easeInOut(prog(s, 0.5, 1.5)) + 52 * easeInOut(prog(s, 2.0, 3.75))) * Math.PI) / 180;
  const open = angle / ((66 * Math.PI) / 180);

  rays(g, cx, cy + 40, s, 0.3 * open, 1.1, 0.12);
  g.save();
  g.beginPath();
  archPath(g, cx, top, half * 2, bottom - top);
  const light = g.createRadialGradient(cx, cy + 60, 0, cx, cy + 60, 430);
  light.addColorStop(0, '#fffaf0');
  light.addColorStop(0.55, '#ffe2a0');
  light.addColorStop(1, '#c8923c');
  g.fillStyle = light;
  g.fill();
  g.restore();

  const spill = g.createLinearGradient(0, bottom, 0, H);
  spill.addColorStop(0, `rgba(255,222,150,${0.65 * open})`);
  spill.addColorStop(1, 'rgba(255,222,150,0)');
  g.fillStyle = spill;
  g.beginPath();
  g.moveTo(cx - half * open, bottom);
  g.lineTo(cx + half * open, bottom);
  g.lineTo(cx + half * (0.6 + 2.2 * open), H);
  g.lineTo(cx - half * (0.6 + 2.2 * open), H);
  g.closePath();
  g.fill();

  for (const side of [-1, 1]) {
    const hinge = cx + side * half;
    const warp = (x, y) => {
      const far = Math.abs(x - hinge) / half;
      return [hinge + (x - hinge) * Math.cos(angle), cy + (y - cy) * (1 - 0.13 * Math.sin(angle) * far)];
    };
    const path = (inset) => {
      const pts = [[hinge - side * inset, bottom - inset]];
      const r = half - inset;
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * (Math.PI / 2);
        pts.push([cx + side * Math.max(inset, Math.cos(a) * r), top + half - Math.sin(a) * r]);
      }
      pts.push([cx + side * inset, bottom - inset]);
      g.beginPath();
      pts.forEach(([x, y], i) => {
        const [px, py] = warp(x, y);
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      });
      g.closePath();
    };
    path(0);
    const wood = g.createLinearGradient(hinge, 0, cx, 0);
    wood.addColorStop(0, '#0f1843');
    wood.addColorStop(1, '#26367c');
    g.fillStyle = wood;
    g.fill();
    g.strokeStyle = GOLD;
    g.lineWidth = 4;
    g.stroke();
    path(30);
    g.lineWidth = 2;
    g.stroke();
    const [kx, ky] = warp(cx + side * 24, cy + 70);
    g.fillStyle = '#ffe7ae';
    g.beginPath();
    g.arc(kx, ky, 9, 0, TAU);
    g.fill();
  }
  g.beginPath();
  archPath(g, cx, top - 18, half * 2 + 36, bottom - top + 18);
  g.strokeStyle = goldGradient(g, cx - half, top, cx + half, bottom);
  g.lineWidth = 8;
  g.stroke();
}

// a ring of sound that swells
function sound(g, A, award, s) {
  const cx = W / 2;
  const cy = 575;
  const r = 335;
  const grow = 0.16 + 0.84 * easeIn(prog(s, 0, 3.7));
  glow(g, cx, cy, 560, 0.14 + 0.25 * grow);
  g.save();
  g.lineCap = 'round';
  g.lineWidth = 9;
  g.strokeStyle = goldGradient(g, cx - r, cy - r, cx + r, cy + r);
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * TAU - Math.PI / 2;
    const mirrored = i < 45 ? i : 89 - i;
    const level = (0.2 + 0.8 * noise(mirrored * 1.7, s * 6 + mirrored * 0.37)) * grow;
    const len = 6 + 108 * level;
    g.globalAlpha = 0.45 + 0.55 * level;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.lineTo(cx + Math.cos(a) * (r + len), cy + Math.sin(a) * (r + len));
    g.stroke();
  }
  g.restore();
  const rnd = rng(17);
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    const x = cx + side * (500 + rnd() * 380);
    const speed = 90 + rnd() * 90;
    const y = H + 60 - ((s * speed + rnd() * 900) % 1000);
    icon(g, 'music', x + Math.sin(s * 1.6 + i) * 22, y, 50 + rnd() * 50, 1, (0.35 + 0.5 * rnd()) * prog(s, 0.2, 1));
  }
}

function plane(g, x, y, angle, size, alpha) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.globalAlpha = alpha;
  g.shadowColor = 'rgba(255,230,170,0.6)';
  g.shadowBlur = 14;
  g.fillStyle = '#fbf6e8';
  g.beginPath();
  g.moveTo(size, 0);
  g.lineTo(-size, -size * 0.62);
  g.lineTo(-size * 0.45, 0);
  g.closePath();
  g.fill();
  g.fillStyle = '#d9cfb6';
  g.beginPath();
  g.moveTo(size, 0);
  g.lineTo(-size * 0.45, 0);
  g.lineTo(-size, size * 0.5);
  g.closePath();
  g.fill();
  g.restore();
}

const DOODLES = [
  { x: 235, y: 250, color: '#ffd36b', d: 'M0 -42 a42 42 0 1 0 0.1 0 M0 -62 V-92 M44 -44 L66 -66 M62 0 H92 M44 44 L66 66 M0 62 V92 M-44 44 L-66 66 M-62 0 H-92 M-44 -44 L-66 -66' },
  { x: 1690, y: 235, color: '#ff9d94', d: 'M0 62 C-90 4 -76 -66 -34 -66 C-12 -66 0 -46 0 -30 C0 -46 12 -66 34 -66 C76 -66 90 4 0 62' },
  { x: 250, y: 880, color: '#9fd0ff', d: 'M0 -80 L22 -24 L82 -24 L34 14 L52 72 L0 38 L-52 72 L-34 14 L-82 -24 L-22 -24 Z' },
  { x: 1680, y: 870, color: '#b6e59a', d: 'M0 90 V10 M0 10 C-34 14 -48 -18 -20 -28 C-34 -56 4 -72 14 -44 C32 -68 62 -40 36 -22 C62 -6 36 24 0 10 M0 60 C-18 38 -40 44 -46 50 C-30 68 -12 66 0 60' },
];

// letters from the children flying in
function letters(g, A, award, s) {
  DOODLES.forEach((d, i) => {
    const p = prog(s, 0.3 + i * 0.45, 1.3 + i * 0.45);
    if (p <= 0) return;
    g.save();
    g.translate(d.x, d.y);
    g.rotate(Math.sin(s * 1.2 + i * 2) * 0.07);
    g.strokeStyle = d.color;
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.globalAlpha = 0.85;
    g.setLineDash([1000 * p, 4000]);
    g.stroke(new Path2D(d.d));
    g.restore();
  });
  const at = (i, time) => {
    const rnd = rng(100 + i);
    const p = easeOut(prog(time - rnd() * 0.6, -0.6, 3.6));
    const a = (i / 14) * TAU + rnd() * 0.3 + time * 0.5;
    const rho = lerp(1.7, 0.96 + rnd() * 0.18, p);
    return [W / 2 + Math.cos(a) * 690 * rho, 560 + Math.sin(a) * 345 * rho];
  };
  for (let i = 0; i < 14; i++) {
    const [x, y] = at(i, s);
    const [px, py] = at(i, s - 0.03);
    g.save();
    g.strokeStyle = 'rgba(255,232,180,0.4)';
    g.lineWidth = 3;
    g.setLineDash([10, 14]);
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 1; k <= 12; k++) g.lineTo(...at(i, s - k * 0.045));
    g.stroke();
    g.restore();
    plane(g, x, y, Math.atan2(y - py, x - px), 24 + (i % 3) * 7, prog(s, 0, 0.5));
  }
}

const EFFECTS = {
  calendar: { draw: calendar, clueY: 232, maxWidth: 1500 },
  spotlight: { draw: spotlight, clueY: 480, maxWidth: 1400 },
  door: { draw: door, clueY: 238, maxWidth: 1500 },
  sound: { draw: sound, clueY: 575, maxWidth: 590 },
  letters: { draw: letters, clueY: 560, maxWidth: 840 },
};

// points of light streaming toward the middle, faster and brighter as time passes
export function gather(g, s, strength) {
  const rnd = rng(47);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  for (let i = 0; i < 80; i++) {
    const a = rnd() * TAU;
    const phase = (rnd() + s * (0.14 + 0.1 * rnd()) + s * s * 0.025) % 1;
    const r = lerp(1150, 220, phase);
    const len = 14 + 70 * strength * phase;
    const alpha = strength * Math.sin(phase * Math.PI) * 0.65;
    if (alpha <= 0.01) continue;
    g.strokeStyle = `rgba(255,220,140,${clamp(alpha)})`;
    g.lineWidth = 1.5 + 2.5 * rnd();
    g.beginPath();
    g.moveTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r * 0.62);
    g.lineTo(W / 2 + Math.cos(a) * (r + len), H / 2 + Math.sin(a) * (r + len) * 0.62);
    g.stroke();
    const head = 5 + 9 * strength * phase;
    g.globalAlpha = clamp(alpha * 1.2);
    g.drawImage(glowSprite, W / 2 + Math.cos(a) * r - head, H / 2 + Math.sin(a) * r * 0.62 - head, head * 2, head * 2);
    g.globalAlpha = 1;
  }
  g.restore();
}

export function suspenseEffect(g, A, award, s) {
  const e = EFFECTS[award.effect] || EFFECTS.spotlight;
  dust(g, s + 7, 0.6);
  e.draw(g, A, award, s);
  clueText(g, award.clue, e.clueY, s, { maxWidth: e.maxWidth, size: 64 });
}
