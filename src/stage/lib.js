export const W = 1920;
export const H = 1080;
export const TAU = Math.PI * 2;

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (x) => x * x * (3 - 2 * x);
export const easeOut = (x) => 1 - Math.pow(1 - x, 3);
export const easeIn = (x) => x * x * x;
export const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
export const easeOutBack = (x) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);
// 0 -> 1 -> 0 envelope: fades in over [a, a+fi], out over [b-fo, b]
export const env = (t, a, b, fi = 0.4, fo = 0.4) => Math.min(prog(t, a, a + fi), 1 - prog(t, b - fo, b));

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// smooth 1-D value noise in 0..1
export function noise(i, x) {
  const h = (n) => {
    const v = Math.sin(n * 127.1 + i * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const k = Math.floor(x);
  return lerp(h(k), h(k + 1), smooth(x - k));
}

export const makeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

export const CREAM = '#f8f2e4';
export const GOLD = '#e9c675';
export const NAVY = '#070c26';

export function goldGradient(g, x0, y0, x1, y1) {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, '#fff3cb');
  grad.addColorStop(0.34, '#efd07d');
  grad.addColorStop(0.6, '#cb9a43');
  grad.addColorStop(0.82, '#e9c773');
  grad.addColorStop(1, '#fbe7ae');
  return grad;
}

export function setFont(g, size, weight = 500, spacing = 0) {
  g.font = `${weight} ${size}px Pretendard`;
  g.letterSpacing = `${spacing}px`;
}

export function textWidth(g, text, size, weight, spacing = 0) {
  setFont(g, size, weight, spacing);
  return g.measureText(text).width - spacing;
}

// largest size <= size at which text fits maxWidth
export function fit(g, text, size, weight, maxWidth, spacing = 0) {
  const w = textWidth(g, text, size, weight, spacing);
  return w > maxWidth ? Math.floor((size * maxWidth) / w) : size;
}

// split on explicit line breaks, then wrap by words
export function wrap(g, text, size, weight, maxWidth) {
  setFont(g, size, weight);
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > maxWidth) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

// lines that always fit: wrap first, shrink if there are too many or a word is too wide
export function layout(g, text, size, weight, maxWidth, maxLines = 2) {
  let s = size;
  for (;;) {
    const lines = wrap(g, text, s, weight, maxWidth);
    const widest = Math.max(...lines.map((l) => textWidth(g, l, s, weight)));
    if ((lines.length <= maxLines && widest <= maxWidth) || s <= 18) return { size: s, lines };
    s -= 2;
  }
}

// plain text with optional soft left-to-right reveal and a rise-in offset
const scratch = makeCanvas(W, 400);
export function text(g, str, x, y, {
  size = 48, weight = 500, color = CREAM, gold = false, align = 'center', alpha = 1,
  reveal = 1, shine = -1, spacing = 0, rise = 0, scale = 1, shadow = true,
} = {}) {
  if (alpha <= 0.002 || reveal <= 0 || !str) return 0;
  const w = textWidth(g, str, size, weight, spacing);
  const pad = Math.ceil(size * 0.6);
  const cw = Math.ceil(w + pad * 2);
  const ch = Math.ceil(size * 1.5 + pad);
  if (scratch.width < cw) scratch.width = cw;
  if (scratch.height < ch) scratch.height = ch;
  const s = scratch.getContext('2d');
  s.save();
  s.globalCompositeOperation = 'source-over';
  s.clearRect(0, 0, scratch.width, scratch.height);
  setFont(s, size, weight, spacing);
  s.textBaseline = 'alphabetic';
  const base = Math.ceil(size * 1.08 + pad / 2);
  s.fillStyle = gold ? goldGradient(s, pad, base - size, pad + w * 0.35, base + size * 0.25) : color;
  s.fillText(str, pad, base);
  s.globalCompositeOperation = 'source-atop';
  if (shine >= 0 && shine <= 1) {
    const cx = lerp(pad - 220, pad + w + 220, shine);
    const sg = s.createLinearGradient(cx - 120, base - size, cx + 120, base);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,255,255,0.85)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    s.fillStyle = sg;
    s.fillRect(0, 0, cw, ch);
  }
  if (reveal < 1) {
    const feather = Math.min(220, w * 0.45 + 40);
    const edge = lerp(pad - 4, pad + w + feather, reveal);
    const mg = s.createLinearGradient(edge - feather, 0, edge, 0);
    mg.addColorStop(0, 'rgba(0,0,0,1)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    s.globalCompositeOperation = 'destination-in';
    s.fillStyle = mg;
    s.fillRect(0, 0, scratch.width, scratch.height);
  }
  s.restore();

  g.save();
  g.globalAlpha *= alpha;
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const mid = left + w / 2;
  g.translate(mid, y + rise);
  g.scale(scale, scale);
  if (shadow) {
    g.shadowColor = 'rgba(2,4,18,0.75)';
    g.shadowBlur = Math.min(28, size * 0.22) * scale;
    g.shadowOffsetY = Math.min(8, size * 0.05) * scale;
  }
  g.drawImage(scratch, 0, 0, cw, ch, -w / 2 - pad, -base, cw, ch);
  g.restore();
  return w;
}
