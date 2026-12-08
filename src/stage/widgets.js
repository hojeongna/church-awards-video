// Shapes shared by several scenes: arches, award icons, photo panels, trophy.
import { W, H, TAU, clamp, lerp, prog, easeOut, easeOutExpo, goldGradient, text, fit, textWidth, GOLD } from './lib.js';
import { glow, glint } from './fx.js';

export function archPath(g, cx, top, w, h) {
  const r = w / 2;
  g.moveTo(cx - r, top + h);
  g.lineTo(cx - r, top + r);
  g.arc(cx, top + r, r, Math.PI, 0);
  g.lineTo(cx + r, top + h);
  g.closePath();
}

export const ICONS = {
  calendar: 'M34 50 H166 Q180 50 180 64 V166 Q180 180 166 180 H34 Q20 180 20 166 V64 Q20 50 34 50 Z M20 86 H180 M62 30 V66 M138 30 V66 M66 132 L90 156 L136 110',
  heart: 'M100 112 C68 90 52 72 52 52 C52 36 64 24 79 24 C89 24 97 30 100 40 C103 30 111 24 121 24 C136 24 148 36 148 52 C148 72 132 90 100 112 Z M18 132 H46 C62 132 74 142 92 142 H112 C124 142 124 158 112 158 H84 M122 154 L156 134 C170 126 184 144 170 154 L126 180 C116 186 104 186 94 183 L46 172 H18',
  door: 'M46 180 V82 C46 52 70 28 100 28 C130 28 154 52 154 82 V180 M22 180 H178 M46 82 L110 56 V196 L46 180 M92 122 V134 M126 96 L168 82 M130 130 H174 M126 160 L162 172',
  music: 'M46 150 a22 17 0 1 0 44 0 a22 17 0 1 0 -44 0 M90 150 V48 L170 30 V132 M126 132 a22 17 0 1 0 44 0 a22 17 0 1 0 -44 0 M90 78 L170 60',
  book: 'M100 70 C80 54 50 52 20 60 V170 C50 162 80 164 100 180 C120 164 150 162 180 170 V60 C150 52 120 54 100 70 Z M100 70 V180 M100 48 C100 30 112 18 132 16 C132 36 120 46 100 48 Z M100 48 C100 36 90 26 74 26 C74 42 84 48 100 48 Z',
  star: 'M100 14 L114 76 L148 52 L124 86 L186 100 L124 114 L148 148 L114 124 L100 186 L86 124 L52 148 L76 114 L14 100 L76 86 L52 52 L86 76 Z',
};

// gold line icon that draws itself; p = 0..1
export function icon(g, name, x, y, size, p = 1, alpha = 1) {
  if (p <= 0 || alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 200, size / 200);
  g.strokeStyle = goldGradient(g, 0, 0, 200, 200);
  g.lineWidth = 7;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (p < 1) g.setLineDash([900 * p, 4000]);
  g.stroke(new Path2D(ICONS[name] || ICONS.star));
  g.restore();
}

// draw img so that it covers the box and its focus point lands near the upper third
export function cover(g, img, x, y, w, h, focus = [0.5, 0.35], zoom = 1, target = [0.5, 0.36]) {
  const s = Math.max(w / img.width, h / img.height) * zoom;
  const iw = img.width * s;
  const ih = img.height * s;
  const dx = clamp(x + target[0] * w - focus[0] * iw, x + w - iw, x);
  const dy = clamp(y + target[1] * h - focus[1] * ih, y + h - ih, y);
  g.drawImage(img, dx, dy, iw, ih);
}

// photos side by side inside a box (one box per winner)
export function photos(g, assets, winners, x, y, w, h, { zoom = 1, target = [0.5, 0.36] } = {}) {
  const n = winners.length;
  winners.forEach((win, i) => {
    const sx = x + (w * i) / n;
    g.save();
    g.beginPath();
    g.rect(sx, y, w / n + 0.5, h);
    g.clip();
    cover(g, assets.photo(win.photo), sx, y, w / n, h, win.focus, zoom, target);
    g.restore();
    if (i > 0) {
      g.fillStyle = GOLD;
      g.fillRect(sx - 2, y, 4, h);
    }
  });
}

// x position of the curved panel edge at height y (panel on the left)
function edgeX(y, edge, cy, R) {
  const d = clamp(y - cy, -R * 0.98, R * 0.98);
  return edge - R + Math.sqrt(R * R - d * d);
}

function edgeCurve(g, side, edge, cy, R, move) {
  for (let i = 0; i <= 90; i++) {
    const y = -20 + ((H + 40) * i) / 90;
    let x = edgeX(y, edge, cy, R);
    if (side === 'right') x = W - x;
    if (i === 0 && move) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
}

// full-bleed photo panel with a curved inner edge and two gold arcs
export function curvedPanel(g, assets, winners, { side = 'left', edge, cy = 640, R = 1150, width = 1000, zoom = 1 }) {
  if (edge <= 0) return;
  g.save();
  g.beginPath();
  if (side === 'left') {
    g.moveTo(-10, -20);
    edgeCurve(g, side, edge, cy, R, false);
    g.lineTo(-10, H + 20);
  } else {
    g.moveTo(W + 10, -20);
    edgeCurve(g, side, edge, cy, R, false);
    g.lineTo(W + 10, H + 20);
  }
  g.closePath();
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = 40;
  g.fillStyle = '#1a2250';
  g.fill();
  g.shadowBlur = 0;
  g.clip();
  const x = side === 'left' ? Math.min(0, edge - width) : W - Math.max(width, edge);
  photos(g, assets, winners, x, 0, Math.max(width, edge), H, { zoom });
  const shade = g.createLinearGradient(0, H - 330, 0, H);
  shade.addColorStop(0, 'rgba(7,12,38,0)');
  shade.addColorStop(1, 'rgba(7,12,38,0.55)');
  g.fillStyle = shade;
  g.fillRect(0, H - 330, W, 330);
  g.restore();

  g.save();
  for (const [off, lw, a] of [[0, 7, 1], [24, 3, 0.85], [44, 1.5, 0.4]]) {
    g.beginPath();
    edgeCurve(g, side, edge + off, cy, R, true);
    g.strokeStyle = goldGradient(g, 0, 0, W * 0.3, H);
    g.globalAlpha = a;
    g.lineWidth = lw;
    g.stroke();
  }
  g.restore();
}

// "arch of light" trophy rendered with tools/trophy.py
export function trophy(g, assets, { x, bottom, height, yaw = 0, rise = null, alpha = 1, halo = 0.5, filter = 'none' }) {
  if (alpha <= 0) return;
  const img = rise === null
    ? assets.turn(Math.round(((yaw % 360) + 360) / 3) % 120)
    : assets.rise(Math.round(clamp(rise) * 47));
  if (!img) return;
  const ih = height / 0.775;
  const iw = (ih * img.width) / img.height;
  if (halo > 0) glow(g, x, bottom - height * 0.62, height * 0.78, halo * alpha);
  g.save();
  g.globalAlpha *= alpha;
  const sh = g.createRadialGradient(x, bottom, 0, x, bottom, height * 0.4);
  sh.addColorStop(0, 'rgba(0,0,0,0.6)');
  sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.save();
  g.translate(x, bottom);
  g.scale(1, 0.14);
  g.translate(-x, -bottom);
  g.fillStyle = sh;
  g.fillRect(x - height * 0.5, bottom - height * 0.5, height, height);
  g.restore();
  g.filter = filter;
  g.drawImage(img, x - iw / 2, bottom - ih * 0.888, iw, ih);
  g.restore();
}

// light catching the star of the trophy now and then
export function trophyGlints(g, t, x, bottom, height, alpha = 1) {
  const spots = [[0, -0.74], [-0.27, -0.86], [0.2, -0.47], [-0.1, -0.2]];
  spots.forEach(([dx, dy], i) => {
    const local = (t * 0.55 + i * 0.27) % 1;
    const a = local < 0.28 ? Math.sin((local / 0.28) * Math.PI) : 0;
    glint(g, x + dx * height * 0.62, bottom + dy * height, height * 0.1, a * alpha);
  });
}

// small heading with a short gold rule on each side
export function eyebrow(g, str, x, y, { size = 40, alpha = 1, spread = 1 } = {}) {
  if (alpha <= 0) return;
  const s = fit(g, str, size, 600, 1200, 6);
  const w = textWidth(g, str, s, 600, 6);
  text(g, str, x, y, { size: s, weight: 600, gold: true, spacing: 6, alpha });
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = 'rgba(233,198,117,0.75)';
  const len = 90 * spread;
  g.fillRect(x - w / 2 - 34 - len, y - s * 0.36, len, 2);
  g.fillRect(x + w / 2 + 34, y - s * 0.36, len, 2);
  g.restore();
}

// big name with a small role on the same baseline; co-winners stack. t = seconds since the reveal
export function winnerNames(g, winners, cx, y, { size, maxWidth, t }) {
  const n = winners.length;
  const base = n === 1 ? size : n === 2 ? size * 0.7 : size * 0.5;
  const step = base * 1.16;
  const shine = t > 5.6 ? t - 5.6 : t - 2.1;
  winners.forEach((w, i) => {
    const wide = (s) => textWidth(g, w.name, s, 800) + (w.role ? s * 0.16 + textWidth(g, w.role, s * 0.4, 600) : 0);
    const s = wide(base) > maxWidth ? (base * maxWidth) / wide(base) : base;
    const nameW = textWidth(g, w.name, s, 800);
    const left = cx - wide(s) / 2;
    const base_y = y + step * (i - (n - 1) / 2) + (n === 1 ? 0 : step * 0.1);
    const lt = t - i * 0.2;
    text(g, w.name, left, base_y, {
      size: s, weight: 800, align: 'left', alpha: prog(lt, 0, 0.18),
      scale: lerp(1.3, 1, easeOutExpo(prog(lt, 0, 0.7))), shine: shine >= 0 && shine <= 1 ? shine : -1,
    });
    if (w.role) {
      text(g, w.role, left + nameW + s * 0.16, base_y, {
        size: s * 0.4, weight: 600, gold: true, align: 'left', reveal: prog(lt, 0.3, 0.9),
      });
    }
  });
}

// photo panel that swings in on a reveal, then keeps drifting
export function revealPanel(g, assets, winners, t, { side = 'left', edge = 940, width = 1000 }) {
  const p = easeOutExpo(prog(t, 0, 1.0));
  curvedPanel(g, assets, winners, {
    side,
    edge: lerp(-220, edge, p) + Math.sin(t * 0.7) * 12 * p,
    cy: 640 + Math.sin(t * 0.38) * 90,
    R: lerp(620, 1120, p),
    width,
    zoom: lerp(1.14, 1.0, easeOut(prog(t, 0, 1.6))) + Math.max(0, t) * 0.004,
  });
}

export { lerp, TAU };
