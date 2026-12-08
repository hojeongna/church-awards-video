import { W, H, CREAM, prog, lerp, clamp, easeOut, easeInOut, easeOutExpo, text, fit, goldGradient } from '../lib.js';
import { stage, dust, vignette, rays, glow, snow, twinkles } from '../fx.js';
import { archPath, trophy, trophyGlints } from '../widgets.js';

function logoCard(g, A, data, t) {
  stage(g, t, { cy: H * 0.42, glow: 0.85 });
  dust(g, t, 0.8);
  const p = easeOut(prog(t, 0.15, 1.5));
  const size = 330 * (0.9 + 0.1 * p) + t * 4;
  const cy = data.logoIncludesName ? 540 : 440;
  glow(g, W / 2, cy, 420, 0.3 * p);
  // a thin arch of light draws itself around the mark
  const frame = new Path2D();
  frame.moveTo(W / 2 - 440, 1100);
  frame.lineTo(W / 2 - 440, 550);
  frame.arc(W / 2, 550, 440, Math.PI, 0);
  frame.lineTo(W / 2 + 440, 1100);
  g.save();
  g.strokeStyle = goldGradient(g, 520, 110, 1400, 970);
  g.lineWidth = 3;
  g.globalAlpha = 0.65;
  g.setLineDash([3800 * easeInOut(prog(t, 0.2, 2.2)), 8000]);
  g.stroke(frame);
  g.restore();
  twinkles(g, t, { x: 600, y: 200, w: 720, h: 420, n: 6, seed: 12, size: 26, alpha: prog(t, 0.8, 1.6) });
  g.save();
  g.globalAlpha = prog(t, 0.15, 0.9);
  g.globalAlpha *= 1 - prog(t, 2.25, 2.5);
  const img = A.logo;
  const k = Math.min(size / img.height, (size * 2.6) / img.width);
  g.drawImage(img, W / 2 - (img.width * k) / 2, cy - (img.height * k) / 2, img.width * k, img.height * k);
  g.restore();
  if (!data.logoIncludesName) {
    text(g, data.church, W / 2, 760, {
      size: fit(g, data.church, 88, 700, 1500, 12), weight: 700, spacing: 12,
      reveal: prog(t, 0.8, 1.7), alpha: 1 - prog(t, 2.25, 2.5),
    });
  }
}

function thanks(g, A, data, t) {
  const lights = 1 - prog(t, 5.15, 5.75);
  stage(g, t, { cy: H * 0.5, glow: lights, arcs: lights });
  rays(g, W / 2, H * 0.52, t, 0.07 * lights, 1.4);
  dust(g, t, 1.1 * lights);
  const out = 1 - prog(t, 5.4, 5.75);
  const zoom = 1 + (t - 3) * 0.012;
  text(g, data.opening.line1, W / 2, 465, {
    size: fit(g, data.opening.line1, 78, 500, 1600), color: CREAM,
    reveal: prog(t, 2.95, 3.65), alpha: out, scale: zoom,
  });
  text(g, data.opening.line2, W / 2, 635, {
    size: fit(g, data.opening.line2, 116, 800, 1660), weight: 800, gold: true,
    reveal: prog(t, 3.4, 4.5), shine: prog(t, 4.45, 5.4), alpha: out, scale: zoom,
  });
}

function titleCard(g, A, data, t) {
  // the trophy steps down before the title arrives
  const move = easeInOut(prog(t, 6.7, 7.5));
  stage(g, t, { cy: lerp(H * 0.55, H * 0.7, move), glow: prog(t, 6.2, 7.6), arcs: prog(t, 7.0, 8.0) });
  rays(g, W / 2, lerp(560, 760, move), t, 0.2 * prog(t, 6.6, 8.2), 1.35);
  dust(g, t, prog(t, 6.0, 7.5));
  const height = lerp(800, 560, move) * (1 + 0.02 * prog(t, 8.2, 10.5));
  const bottom = lerp(1000, 1048, move);
  glow(g, W / 2, bottom, 520, 0.35 * prog(t, 6.4, 7.4), 0.16);
  // once lit, the trophy turns at one rendered step (3 degrees) per video frame
  const settled = t >= 7.36;
  const turning = Math.max(0, t - 7.36);
  const yaw = -14 + 90 * (turning - 0.35 * (1 - Math.exp(-turning / 0.35)));
  trophy(g, A, {
    x: W / 2, bottom, height, yaw, rise: settled ? null : prog(t, 5.75, 7.36),
    alpha: prog(t, 5.55, 6.0), halo: 0.35 * prog(t, 6.8, 7.8),
  });
  if (t > 7.4) trophyGlints(g, t, W / 2, bottom, height, prog(t, 7.4, 8.0));

  if (t > 7.4) {
    const p = easeOutExpo(prog(t, 7.45, 8.35));
    const size = fit(g, data.title, 150, 800, 1640);
    text(g, data.title, W / 2, 345, {
      size, weight: 800, gold: true, scale: lerp(1.9, 1, p) + 0.012 * prog(t, 8.3, 10.5),
      alpha: prog(t, 7.45, 7.75), shine: prog(t, 8.7, 9.9),
    });
    const e = easeOut(prog(t, 8.0, 8.7));
    g.save();
    g.globalAlpha = e;
    const s = 158 * (0.8 + 0.2 * e);
    g.drawImage(A.emblem, W / 2 - s / 2, 112 - s / 2, s, s);
    g.restore();
    twinkles(g, t, { x: 130, y: 90, w: 430, h: 150, n: 4, seed: 21, alpha: prog(t, 8.3, 9.0) });
    twinkles(g, t, { x: 1360, y: 90, w: 430, h: 150, n: 4, seed: 22, alpha: prog(t, 8.3, 9.0) });
    twinkles(g, t, { x: 330, y: 470, w: 1260, h: 420, n: 7, seed: 23, size: 26, alpha: prog(t, 8.6, 9.4) });
    snow(g, t, { n: 46, seed: 3, alpha: prog(t, 8.2, 9.4), size: 0.8 });
  }
}

export function opening(g, A, data, t) {
  if (t < 2.3) {
    logoCard(g, A, data, t);
  } else if (t < 3.4) {
    // the arch of the mark fills with light, opens and lets us through
    logoCard(g, A, data, t);
    const p = easeInOut(prog(t, 2.3, 3.4));
    const w = lerp(200, 2750, p);
    const top = lerp(data.logoIncludesName ? 400 : 300, -800, p);
    const bottom = lerp(data.logoIncludesName ? 690 : 590, H + 700, p);
    const arch = new Path2D();
    archPath(arch, W / 2, top, w, bottom - top);
    g.save();
    g.globalAlpha = prog(t, 2.3, 2.5);
    g.clip(arch);
    thanks(g, A, data, t);
    const light = Math.pow(1 - p, 5);
    const warm = g.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, 700);
    warm.addColorStop(0, `rgba(255,249,228,${light})`);
    warm.addColorStop(1, `rgba(236,196,108,${light})`);
    g.fillStyle = warm;
    g.fillRect(0, 0, W, H);
    g.restore();
    g.save();
    g.strokeStyle = goldGradient(g, 0, 0, W, H);
    g.lineWidth = 10;
    g.globalAlpha = prog(t, 2.3, 2.5);
    g.shadowColor = 'rgba(255,214,130,0.9)';
    g.shadowBlur = 36;
    g.stroke(arch);
    g.restore();
  } else if (t < 5.75) {
    thanks(g, A, data, t);
  } else {
    titleCard(g, A, data, t);
  }
  vignette(g, 0.8);
  const fade = 1 - prog(t, 0, 0.5);
  if (fade > 0) {
    g.fillStyle = `rgba(0,0,0,${clamp(fade)})`;
    g.fillRect(0, 0, W, H);
  }
}
