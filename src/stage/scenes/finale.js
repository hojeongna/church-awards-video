// Congratulations, every winner together, then the church mark.
import { W, H, prog, lerp, easeOut, easeInOut, easeOutBack, fit, text, goldGradient } from '../lib.js';
import { stage, dust, vignette, rays, glow, burst, snow, firework, twinkles } from '../fx.js';
import { archPath, photos } from '../widgets.js';

function portrait(g, A, winners, cx, top, w, h, line) {
  const arch = new Path2D();
  archPath(arch, cx, top, w, h);
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.5)';
  g.shadowBlur = 30;
  g.fillStyle = '#1a2250';
  g.fill(arch);
  g.shadowBlur = 0;
  g.save();
  g.clip(arch);
  photos(g, A, winners, cx - w / 2, top, w, h, { zoom: 1.16, target: [0.5, 0.4] });
  g.restore();
  g.strokeStyle = goldGradient(g, cx - w / 2, top, cx + w / 2, top + h);
  g.lineWidth = line;
  g.stroke(arch);
  g.restore();
}

const who = (winners) => (winners.length === 1
  ? `${winners[0].name} ${winners[0].role || ''}`.trim()
  : winners.map((x) => x.name).join(' · '));

function gallery(g, A, data, t) {
  const rise = (at) => ({ p: easeOutBack(prog(t, at, at + 0.75)), a: prog(t, at, at + 0.35) });
  const grand = data.grand;
  const gr = rise(2.85);
  if (gr.a > 0) {
    g.save();
    g.globalAlpha *= gr.a;
    g.translate(0, 130 * (1 - gr.p));
    glow(g, 350, 600, 430, 0.35);
    portrait(g, A, grand.winners, 350, 296, 420, 582, 7);
    text(g, grand.title, 350, 944, { size: fit(g, grand.title, 42, 700, 420), weight: 700, gold: true });
    const name = who(grand.winners);
    text(g, name, 350, 1018, { size: fit(g, name, 62, 800, 440), weight: 800 });
    g.restore();
  }

  const n = data.awards.length;
  const cols = n <= 6 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const cellW = 1230 / cols;
  const cellH = 776 / Math.max(2, rows);
  const h = cellH - 112;
  const w = Math.min(h * 0.86, cellW - 50);
  data.awards.forEach((award, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const cx = 1255 + (i % cols - (inRow - 1) / 2) * cellW;
    const top = 296 + row * cellH + (rows === 1 ? cellH / 2 : 0);
    const r = rise(3.05 + i * 0.17);
    if (r.a <= 0) return;
    g.save();
    g.globalAlpha *= r.a;
    g.translate(0, 110 * (1 - r.p));
    portrait(g, A, award.winners, cx, top, w, h, 4);
    text(g, award.title, cx, top + h + 40, { size: fit(g, award.title, 31, 600, cellW - 24), weight: 600, gold: true });
    const name = who(award.winners);
    text(g, name, cx, top + h + 90, { size: fit(g, name, 42, 700, cellW - 24), weight: 700 });
    g.restore();
  });
}

function endCard(g, A, data, t) {
  const p = easeOut(prog(t, 9.45, 10.15));
  if (p <= 0) return;
  g.save();
  g.globalAlpha = p;
  const size = 320 * (0.9 + 0.1 * p) + (t - 9.45) * 5;
  const cy = data.logoIncludesName ? 470 : 390;
  glow(g, W / 2, cy, 420, 0.3);
  const img = A.logo;
  const k = Math.min(size / img.height, (size * 2.6) / img.width);
  g.drawImage(img, W / 2 - (img.width * k) / 2, cy - (img.height * k) / 2, img.width * k, img.height * k);
  g.restore();
  if (!data.logoIncludesName) {
    text(g, data.church, W / 2, 692, { size: fit(g, data.church, 84, 700, 1500, 12), weight: 700, spacing: 12, alpha: p });
  }
  text(g, data.title, W / 2, 806, { size: fit(g, data.title, 54, 600, 1600), weight: 600, gold: true, reveal: prog(t, 9.75, 10.45) });
}

export function finaleScene(g, A, data, t) {
  stage(g, t, { cy: H * 0.5, glow: 1 });
  const m = easeInOut(prog(t, 2.55, 3.35));
  rays(g, W / 2, lerp(580, 420, m), t, 0.18 - 0.08 * m, 1.6);
  dust(g, t, 1.2);
  const shots = [
    [0.5, 330, 280, 1], [1.25, 1600, 300, 1.1], [2.0, 300, 900, 0.8], [2.6, 1660, 880, 0.8],
    [5.3, 260, 170, 0.75], [6.1, 1690, 160, 0.8], [7.0, 520, 130, 0.65], [7.8, 1450, 190, 0.75],
  ];
  for (const [at, x, y, size] of shots) {
    firework(g, t - at, x, y, 7 + at * 10, size);
  }
  // paper flies behind the words and the portraits
  burst(g, t - 0.6, { x: 60, y: H + 30, angle: -1.13, spread: 0.45, n: 150, seed: 111, speed: 2600 });
  burst(g, t - 0.6, { x: W - 60, y: H + 30, angle: -2.01, spread: 0.45, n: 150, seed: 112, speed: 2600 });
  snow(g, t, { n: 46, seed: 44, alpha: prog(t, 1.2, 2.4) * (1 - 0.5 * prog(t, 9, 10)), size: 0.8 });

  const gone = prog(t, 9.2, 9.6);
  const e = easeOut(prog(t, 0.3, 1.1));
  const emblem = 240 * (0.8 + 0.2 * e);
  g.save();
  g.globalAlpha = e * (1 - prog(t, 2.45, 2.85));
  g.drawImage(A.emblem, W / 2 - emblem / 2, 220 - emblem / 2, emblem, emblem);
  g.restore();
  const { line1, line2 } = data.finale;
  text(g, line1, W / 2, lerp(488, 94, m), {
    size: fit(g, line1, 82, 600, 1600), weight: 600, scale: lerp(1, 0.62, m),
    reveal: prog(t, 0.45, 1.25), alpha: 1 - gone,
  });
  text(g, line2, W / 2, lerp(724, 232, m), {
    size: fit(g, line2, 216, 800, 1640), weight: 800, gold: true, scale: lerp(1, 0.56, m) + 0.02 * prog(t, 1.2, 3),
    reveal: prog(t, 0.95, 1.75), shine: t > 6 ? prog(t, 6.2, 7.4) : prog(t, 1.75, 2.55), alpha: 1 - gone,
  });

  g.save();
  g.globalAlpha = 1 - gone;
  gallery(g, A, data, t);
  g.restore();
  endCard(g, A, data, t);

  twinkles(g, t, { x: 160, y: 80, w: 1600, h: 600, n: 12, seed: 88, size: 34, alpha: prog(t, 1, 2) });
  vignette(g, 0.55);
  const black = prog(t, 11.4, 11.97);
  if (black > 0) {
    g.fillStyle = `rgba(0,0,0,${black})`;
    g.fillRect(0, 0, W, H);
  }
}
