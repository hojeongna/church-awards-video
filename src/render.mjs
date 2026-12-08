// Renders the ceremony video. Run "node src/render.mjs --help" for the options.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { openPage, serve } from './chrome.mjs';
import { writeSoundtrack } from './audio.mjs';
import { buildTimeline, FPS } from './timeline.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

const { values: opt } = parseArgs({
  options: {
    data: { type: 'string', default: 'data/awards.json' },
    out: { type: 'string', default: 'out/ceremony.mp4' },
    from: { type: 'string' },
    to: { type: 'string' },
    workers: { type: 'string', default: '3' },
    stills: { type: 'string' },
    'no-audio': { type: 'boolean', default: false },
    help: { type: 'boolean', default: false },
  },
});

if (opt.help) {
  console.log(`node src/render.mjs [options]
  --out FILE       output video (default out/ceremony.mp4)
  --data FILE      award list, relative to the project folder (default data/awards.json)
  --from S --to S  render only part of the video (seconds)
  --stills S,S,..  save single frames as JPEG next to --out instead of a video
  --workers N      parallel browser windows (default 3)
  --no-audio       picture only`);
  process.exit(0);
}

const dataFile = opt.data.split(path.sep).join('/');
const data = JSON.parse(readFileSync(path.join(root, dataFile), 'utf8'));
const timeline = buildTimeline(data);
const out = path.resolve(opt.out);
const tmp = path.join(root, '.render-tmp', String(process.pid));
mkdirSync(path.dirname(out), { recursive: true });
mkdirSync(tmp, { recursive: true });

const server = await serve(root);
const url = `${server.url}src/stage/index.html?data=${encodeURIComponent(dataFile)}`;

async function stage(name) {
  const page = await openPage(url, path.join(tmp, `browser-${name}`));
  await page.evaluate('window.ready');
  return page;
}

const frameJpeg = async (page, t) => Buffer.from(await page.evaluate(`window.frame(${t})`), 'base64');

function run(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error('ffmpeg failed');
}

let done = 0;
let total = 0;

async function segment(index, first, last) {
  const file = path.join(tmp, `part${index}.mp4`);
  const page = await stage(index);
  const encoder = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0',
    '-vf', 'scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-g', String(FPS * 2),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    file,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const finished = new Promise((resolve, reject) => {
    encoder.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg failed'))));
  });
  for (let n = first; n < last; n++) {
    const jpeg = await frameJpeg(page, n / FPS);
    if (!encoder.stdin.write(jpeg)) await new Promise((resolve) => encoder.stdin.once('drain', resolve));
    if (++done % 150 === 0 || done === total) process.stdout.write(`frames ${done}/${total}\n`);
  }
  encoder.stdin.end();
  await finished;
  await page.close();
  return file;
}

try {
  if (opt.stills) {
    const page = await stage('stills');
    for (const t of opt.stills.split(',').map(Number)) {
      const file = path.join(path.dirname(out), `still_${t.toFixed(2).padStart(6, '0')}.jpg`);
      writeFileSync(file, await frameJpeg(page, t));
      console.log(path.relative(process.cwd(), file));
    }
    await page.close();
  } else {
    const from = Number(opt.from ?? 0);
    const to = Math.min(Number(opt.to ?? timeline.duration), timeline.duration);
    const first = Math.round(from * FPS);
    const last = Math.round(to * FPS);
    total = last - first;
    if (total <= 0) throw new Error('nothing to render: check --from and --to');
    console.log(`video length ${timeline.duration.toFixed(1)} s, rendering ${from} s to ${to} s`);
    const workers = Math.max(1, Math.min(Number(opt.workers), Math.ceil(total / FPS)));
    const parts = await Promise.all(Array.from({ length: workers }, (_, i) => segment(
      i, first + Math.round((total * i) / workers), first + Math.round((total * (i + 1)) / workers),
    )));
    const list = path.join(tmp, 'parts.txt');
    writeFileSync(list, parts.map((p) => `file '${path.basename(p)}'`).join('\n'));
    const video = path.join(tmp, 'video.mp4');
    run(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', video]);

    if (opt['no-audio']) {
      run(['-i', video, '-c', 'copy', '-movflags', '+faststart', out]);
    } else {
      console.log('mixing sound');
      const wav = path.join(tmp, 'sound.wav');
      const { loudness } = writeSoundtrack(wav, timeline, data, path.join(root, 'assets', 'audio'));
      console.log(`loudness ${loudness} LUFS`);
      run(['-i', video, '-ss', String(from), '-t', String(to - from), '-i', wav, '-map', '0:v', '-map', '1:a',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out]);
    }
    console.log(`done: ${path.relative(process.cwd(), out)}`);
  }
} finally {
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
