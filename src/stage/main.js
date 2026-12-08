// Draws any moment of the ceremony onto one canvas. The renderer asks for frames one by one.
import { W, H, prog, lerp, easeInOut, goldGradient } from './lib.js';
import { archPath } from './widgets.js';
import { opening } from './scenes/opening.js';
import { awardScene } from './scenes/award.js';
import { grandScene } from './scenes/grand.js';
import { finaleScene } from './scenes/finale.js';
import { buildTimeline, WIPE } from '../timeline.mjs';

const SCENES = { opening, award: awardScene, grand: grandScene, finale: finaleScene };
const root = new URL('../../', import.meta.url);
const canvas = document.getElementById('stage');
const g = canvas.getContext('2d');

const assets = {};
let data;
let timeline;

const url = (p) => new URL(p, root).href;

function image(path) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`cannot load ${path}`));
    img.src = url(path);
  });
}

// trophy frames are loaded when a scene asks for them and only the recent ones are kept
const cache = new Map();
const missing = new Set();
function sequence(name) {
  return (i) => {
    const path = `assets/trophy/${name}/${String(i).padStart(3, '0')}.webp`;
    const hit = cache.get(path);
    if (hit) {
      cache.delete(path);
      cache.set(path, hit);
      return hit;
    }
    missing.add(path);
    return null;
  };
}

async function loadMissing() {
  await Promise.all([...missing].map(async (path) => {
    const res = await fetch(url(path));
    if (!res.ok) throw new Error(`cannot load ${path}`);
    cache.set(path, await createImageBitmap(await res.blob()));
  }));
  missing.clear();
  while (cache.size > 60) {
    const [path, bitmap] = cache.entries().next().value;
    bitmap.close();
    cache.delete(path);
  }
}

async function boot() {
  const file = new URLSearchParams(location.search).get('data') || 'data/awards.json';
  const res = await fetch(url(file));
  if (!res.ok) throw new Error(`cannot load ${file}`);
  data = await res.json();
  timeline = buildTimeline(data);

  const fonts = [['Regular', 400], ['Medium', 500], ['SemiBold', 600], ['Bold', 700], ['ExtraBold', 800]];
  await Promise.all(fonts.map(async ([name, weight]) => {
    const face = new FontFace('Pretendard', `url(${url(`assets/fonts/Pretendard-${name}.woff2`)})`, { weight: String(weight) });
    document.fonts.add(await face.load());
  }));

  const paths = new Set([...data.awards, data.grand].flatMap((a) => a.winners.map((w) => w.photo)));
  const photos = new Map(await Promise.all([...paths].map(async (p) => [p, await image(p)])));
  assets.photo = (p) => photos.get(p);
  assets.logo = await image(data.logo);
  assets.emblem = await image(data.emblem);
  assets.turn = sequence('turn');
  assets.rise = sequence('rise');
  assets.macro = sequence('macro');
  return timeline.duration;
}

function drawScene(scene, t) {
  g.save();
  SCENES[scene.type](g, assets, data, t - scene.start, scene);
  g.restore();
}

// the next scene arrives through an arch of light that grows from the floor
function wipe(from, to, t) {
  const p = easeInOut(prog(t, to.start - WIPE, to.start + WIPE));
  drawScene(from, t);
  const w = lerp(0, 2700, p);
  const top = lerp(H + 20, -800, p);
  const arch = new Path2D();
  archPath(arch, W / 2, top, w, H - top + 40);
  g.save();
  g.clip(arch);
  drawScene(to, t);
  g.restore();
  g.save();
  g.strokeStyle = goldGradient(g, 0, 0, W, H);
  g.lineWidth = 12;
  g.shadowColor = 'rgba(255,214,130,0.9)';
  g.shadowBlur = 40;
  g.stroke(arch);
  g.restore();
}

function paint(t) {
  const { scenes } = timeline;
  const next = scenes.findIndex((s, i) => i > 0 && t >= s.start - WIPE && t < s.start + WIPE);
  if (next > 0) wipe(scenes[next - 1], scenes[next], t);
  else drawScene(scenes.findLast((s) => t >= s.start) || scenes[0], t);
}

async function render(t) {
  paint(t);
  if (missing.size) {
    await loadMissing();
    paint(t);
  }
}

window.ready = boot();
window.frame = async (t) => {
  await render(t);
  return canvas.toDataURL('image/jpeg', 0.95).slice('data:image/jpeg;base64,'.length);
};
