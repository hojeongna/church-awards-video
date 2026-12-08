// Mixes the whole soundtrack from the recordings in assets/audio. Timing comes from timeline.mjs,
// so picture and sound stay together even when awards are added or removed.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { AWARD, GRAND, WIPE, tickTime, HEARTBEATS } from './timeline.mjs';

const SR = 48000;
const MUSIC_OFFSET = 0.75; // one beat in, so that the reveals land on a D chord
const db = (x) => Math.pow(10, x / 20);

function ffmpeg(args, input) {
  const r = spawnSync('ffmpeg', args, { input, maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr}`);
  return r;
}

// recording as interleaved stereo floats, with its onset, peak and typical loudness
function load(file) {
  const raw = ffmpeg(['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-']).stdout;
  const x = new Float32Array(new Uint8Array(raw).buffer);
  const frames = x.length / 2;
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  let onset = 0;
  while (onset < frames && Math.abs(x[onset * 2]) + Math.abs(x[onset * 2 + 1]) < peak * 0.08) onset++;
  const win = Math.round(0.05 * SR);
  const levels = [];
  for (let i = 0; i + win <= frames; i += win) {
    let sum = 0;
    for (let k = i * 2; k < (i + win) * 2; k++) sum += x[k] * x[k];
    levels.push(Math.sqrt(sum / (win * 2)));
  }
  levels.sort((a, b) => a - b);
  return { x, frames, peak, onset: Math.max(0, onset / SR - 0.004), loud: levels[Math.floor(levels.length * 0.95)] || peak };
}

// which recorded notes exist for each instrument (MIDI number: file name)
const NOTES = {
  harp: { 38: 'd2', 45: 'a2', 62: 'd4', 65: 'f4', 69: 'a4', 72: 'c5', 76: 'e5', 79: 'g5', 86: 'd6' },
  horn: { 50: 'd3', 53: 'f3', 57: 'a3', 60: 'c4' },
  trumpet: { 70: 'as4', 74: 'd5', 77: 'f5', 81: 'a5', 84: 'c6' },
  trumpet_stac: { 74: 'd5', 81: 'a5' },
  trombone: { 46: 'as2', 50: 'd3', 53: 'f3' },
  glock: { 91: 'g6', 96: 'c7' },
};

// stops: moments where everything already playing is cut, for the held breath before a winner
function createMixer(duration, dir, stops) {
  const out = new Float32Array(Math.ceil(duration * SR) * 2);
  const cache = new Map();
  const sample = (name) => {
    if (!cache.has(name)) cache.set(name, load(path.join(dir, name.includes('.') ? name : `${name}.flac`)));
    return cache.get(name);
  };

  // peak / rms: wanted level in dBFS. shape(t) returns extra gain in dB, t seconds after `at`.
  function play(name, at, { peak, rms, rate = 1, from, dur, fadeIn = 0.004, fadeOut = 0.25, pan = 0, shape } = {}) {
    const s = sample(name);
    const gain = peak !== undefined ? db(peak) / s.peak : db(rms) / s.loud;
    const start = (from ?? s.onset) * SR;
    const available = (s.frames - start) / rate / SR;
    let length = Math.min(dur ?? available, available);
    const stop = stops.find((x) => at < x && at + length > x);
    if (stop !== undefined) {
      length = stop - at;
      fadeOut = Math.min(fadeOut, 0.05);
    }
    const left = gain * Math.min(1, 1 - pan);
    const right = gain * Math.min(1, 1 + pan);
    const n = Math.floor(length * SR);
    const first = Math.round(at * SR);
    let extra = 1;
    for (let i = 0; i < n; i++) {
      const o = first + i;
      if (o < 0) continue;
      if (o * 2 >= out.length) break;
      const t = i / SR;
      if (shape && i % 64 === 0) extra = db(shape(t));
      const fade = Math.min(1, t / fadeIn, (length - t) / fadeOut);
      const p = start + i * rate;
      const k = Math.floor(p);
      if (k + 1 >= s.frames) break;
      const f = p - k;
      out[o * 2] += (s.x[k * 2] * (1 - f) + s.x[k * 2 + 2] * f) * left * fade * extra;
      out[o * 2 + 1] += (s.x[k * 2 + 1] * (1 - f) + s.x[k * 2 + 3] * f) * right * fade * extra;
    }
  }

  // play a pitched note from the nearest recording
  function note(instrument, midi, at, options) {
    const table = NOTES[instrument];
    const near = Object.keys(table).map(Number).sort((a, b) => Math.abs(a - midi) - Math.abs(b - midi))[0];
    play(`${instrument}_${table[near]}`, at, { ...options, rate: Math.pow(2, (midi - near) / 12) });
  }

  return { out, play, note, sample };
}

// straight lines between [time, dB] points
function envelope(points) {
  let i = 0;
  return (t) => {
    while (i < points.length - 2 && t >= points[i + 1][0]) i++;
    const [a, x] = points[i];
    const [b, y] = points[i + 1];
    return t <= a ? x : t >= b ? y : x + ((y - x) * (t - a)) / (b - a);
  };
}

const ramp = (from, seconds, to = 0) => (t) => from + (to - from) * Math.min(1, t / seconds);

function music(mix, timeline) {
  const points = [[0, -4]];
  for (const s of timeline.scenes) {
    const a = s.start;
    if (s.type === 'award') {
      points.push(
        [a + AWARD.suspense - 0.2, -4], [a + AWARD.suspense + 0.6, -16], [a + AWARD.silence - 0.05, -16],
        [a + AWARD.silence + 0.05, -34], [a + AWARD.reveal - 0.05, -34], [a + AWARD.reveal + 0.02, -20],
        [a + AWARD.reveal + 2.2, -9], [a + AWARD.reveal + 6, -4],
      );
    } else if (s.type === 'grand') {
      points.push(
        [a + GRAND.suspense - 0.2, -4], [a + GRAND.suspense + 0.7, -17], [a + GRAND.silence - 0.05, -17],
        [a + GRAND.silence + 0.05, -36], [a + GRAND.reveal - 0.05, -36], [a + GRAND.reveal + 0.02, -20],
        [a + GRAND.reveal + 5, -10], [a + GRAND.reveal + 10, -6],
      );
    } else if (s.type === 'finale') points.push([a + 1, -5], [a + 9, -3]);
  }
  points.push([timeline.duration, -3]);
  const level = envelope(points);

  const track = mix.sample('canon.mp3');
  const gain = db(-17) / track.loud;
  const total = mix.out.length / 2;
  const offset = Math.round(MUSIC_OFFSET * SR);
  let extra = 1;
  for (let i = 0; i < total; i++) {
    const t = i / SR;
    if (i % 64 === 0) extra = db(level(t));
    const fade = Math.min(1, t / 0.6, (timeline.duration - t) / 2.5);
    const k = ((i + offset) % track.frames) * 2;
    mix.out[i * 2] += track.x[k] * gain * extra * fade;
    mix.out[i * 2 + 1] += track.x[k + 1] * gain * extra * fade;
  }
}

function chime({ note }, at) {
  [62, 69, 74].forEach((m, i) => note('harp', m, at + i * 0.045, { peak: -13 }));
  note('glock', 93, at + 0.14, { peak: -21 });
}

// harp sweep that carries one scene into the next
function sweep({ note }, boundary) {
  [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => {
    note('harp', m, boundary - WIPE + 0.05 + i * 0.075, { peak: -19 + i * 0.5, pan: -0.45 + i * 0.15, dur: 2 });
  });
}

function opening(mix, a) {
  const { play, note } = mix;
  [50, 57, 62, 66, 69].forEach((m, i) => note('harp', m, a + 0.35 + i * 0.13, { peak: -14 }));
  note('glock', 93, a + 1.0, { peak: -22 });
  sweep(mix, a + 2.8);
  chime(mix, a + 3.4);
  play('timpani_roll_soft', a + 5.75, { from: 1, dur: 1.7, rms: -19, shape: ramp(-14, 1.6), fadeOut: 0.12 });
  play('cymbal_swell', a + 7.45 - 3.84, { from: 0, dur: 3.9, peak: -14, fadeOut: 0.1 });
  play('bass_drum', a + 7.45, { peak: -7 });
  play('crash_soft', a + 7.45, { peak: -10, dur: 3 });
  [74, 78, 81].forEach((m) => note('trumpet', m, a + 7.5, { peak: -17, dur: 1.6, fadeOut: 0.8 }));
  [50, 57].forEach((m) => note('horn', m, a + 7.5, { rms: -24, dur: 2, fadeOut: 1 }));
  chime(mix, a + 8.2);
}

// sounds that belong to each suspense effect (a = scene start)
const EXTRAS = {
  calendar({ note }, a, award) {
    const count = award.count || 52;
    const scale = [86, 88, 90, 93, 95, 98, 100, 102];
    for (let k = 0; k < count; k++) {
      note('glock', scale[Math.floor((k / count) * scale.length)], a + AWARD.suspense + tickTime(k, count), {
        peak: -23, dur: 0.5, fadeOut: 0.2, pan: ((k % 13) - 6) / 12,
      });
    }
  },
  spotlight({ note }, a) {
    [50, 57].forEach((m) => note('horn', m, a + 4.0, { rms: -22, from: 0.05, dur: 3.5, fadeIn: 1.4, shape: ramp(-8, 3.4), fadeOut: 0.1 }));
  },
  door({ note }, a) {
    [50, 57, 62].forEach((m, i) => note('harp', m, a + 4.25 + i * 0.16, { peak: -13, dur: 2.2 }));
    [62, 66, 69, 74, 78, 81].forEach((m, i) => note('harp', m, a + 5.75 + i * 0.19, { peak: -14 + i * 0.7, dur: 1.8 }));
  },
  sound({ note }, a) {
    const arpeggio = [50, 57, 62, 66, 69, 66, 62, 57];
    for (let i = 0; i < 18; i++) {
      note('harp', arpeggio[i % 8] + (i >= 8 ? 12 : 0), a + 3.95 + i * 0.1875, { peak: -19 + i * 0.5, dur: 1.2 });
    }
  },
  letters({ note }, a) {
    [86, 90, 93, 88, 91, 95, 90, 93, 98, 95, 98, 102].forEach((m, i) => {
      note('glock', m, a + 4.2 + i * 0.26, { peak: -22, dur: 0.9, pan: i % 2 ? 0.5 : -0.5 });
    });
  },
};

function award(mix, a, entry) {
  const { play, note } = mix;
  const silence = a + AWARD.silence;
  const h = a + AWARD.reveal;
  chime(mix, a + 0.65);
  play('triangle', a + AWARD.suspense + 0.45, { peak: -20 });
  (EXTRAS[entry.effect] || EXTRAS.spotlight)(mix, a, entry);
  // the roll grows and then stops dead for one beat
  play('drumroll', a + 3.95, { from: 0.3, dur: silence - a - 3.95, rms: -13, shape: ramp(-19, 3.5), fadeIn: 0.15, fadeOut: 0.035 });
  play('timpani_roll', a + 4.9, { from: 1, dur: silence - a - 4.9, rms: -17, shape: ramp(-14, 2.5), fadeIn: 0.2, fadeOut: 0.035 });
  play('cymbal_swell', silence - 0.04 - 3.84, { from: 0, dur: 3.88, peak: -10, fadeOut: 0.04 });

  play('bass_drum', h, { peak: -3 });
  play('crash', h, { peak: -5 });
  play('timpani_hit', h, { peak: -6, rate: Math.pow(2, 0.55 / 12) });
  note('trumpet_stac', 74, h, { peak: -10 });
  note('trumpet_stac', 81, h + 0.1875, { peak: -10 });
  for (const m of [74, 78, 81]) note('trumpet', m, h + 0.375, { peak: -11, dur: 1.75, fadeOut: 0.55 });
  for (const m of [50, 54, 57]) note('horn', m, h + 0.375, { rms: -23, dur: 2.0, fadeOut: 0.8 });
  for (const m of [45, 50]) note('trombone', m, h + 0.375, { rms: -23, dur: 1.9, fadeOut: 0.7 });
  note('harp', 38, h, { peak: -9 });
  play('applause_burst', h + 0.05, { rms: -20 });
  play('applause_hall', h + 0.15, {
    from: 0.3, dur: 8.6, rms: -17, fadeIn: 0.12, fadeOut: 1.6, shape: (t) => (t < 3 ? 0 : -Math.min(11, (t - 3) * 3)),
  });
  chime(mix, h + 2.1);
}

const BRASS = [
  // [start, length, trumpets, horns, trombones]
  [0.375, 1.15, [74, 78, 81], [50, 54, 57], [45, 50]],
  [1.5, 0.78, [74, 79, 83], [50, 55, 59], [43, 50]],
  [2.25, 0.78, [76, 81, 85], [52, 57, 61], [45, 52]],
  [3.0, 2.6, [78, 81, 86], [50, 54, 57], [45, 50]],
];

function grand(mix, a, entry) {
  const { play, note } = mix;
  const s = a + GRAND.suspense;
  const h = a + GRAND.reveal;
  play('timpani_hit', a + 0.1, { peak: -11, rate: Math.pow(2, 0.55 / 12) });
  note('harp', 38, a + 0.1, { peak: -12 });
  [50, 57].forEach((m) => note('horn', m, a + 0.1, { rms: -25, dur: 2.4, fadeIn: 0.8, fadeOut: 0.8 }));
  play('bass_drum', a + 2.2, { peak: -8 });
  play('crash_soft', a + 2.2, { peak: -12, dur: 3.5 });
  chime(mix, a + 2.8);

  for (const beat of HEARTBEATS) {
    play('bass_drum_muted', s + beat, { peak: -9 });
    play('bass_drum_muted', s + beat + 0.18, { peak: -14 });
  }
  const parts = (entry.clues[0] || '').split(/,\s*/);
  parts.forEach((_, i) => note('glock', 86 + i * 4, s + 0.12 + i * 0.75, { peak: -18 }));
  [50, 57, 66, 69].forEach((m, i) => note('harp', m, s + 3.25 + i * 0.28, { peak: -15 }));
  [50, 57].forEach((m) => note('horn', m, s + 3.1, { rms: -27, dur: 3, fadeIn: 1, fadeOut: 1 }));
  [74, 78, 81, 86, 90].forEach((m, i) => note('harp', m, s + 6.2 + i * 0.3, { peak: -18 }));
  const silence = a + GRAND.silence;
  play('timpani_roll_soft', s + 6.0, { from: 1, dur: silence - s - 6.0, rms: -16, shape: ramp(-14, 3), fadeIn: 0.3, fadeOut: 0.035 });
  play('drumroll', s + 6.6, { from: 0.3, dur: silence - s - 6.6, rms: -13, shape: ramp(-18, 2.4), fadeIn: 0.2, fadeOut: 0.035 });
  play('cymbal_swell', silence - 0.04 - 3.84, { from: 0, dur: 3.88, peak: -8, fadeOut: 0.04 });
  play('bass_drum_muted', silence + 0.35, { peak: -14 });

  play('gong', h, { peak: -5, dur: 10, fadeOut: 3 });
  play('crash', h, { peak: -3 });
  play('bass_drum', h, { peak: -2 });
  play('timpani_hit', h, { peak: -4, rate: Math.pow(2, 0.55 / 12) });
  note('harp', 38, h, { peak: -8 });
  note('trumpet_stac', 74, h, { peak: -9 });
  note('trumpet_stac', 81, h + 0.1875, { peak: -9 });
  for (const [at, length, trumpets, horns, trombones] of BRASS) {
    const last = length > 2;
    for (const m of trumpets) note('trumpet', m, h + at, { peak: -11, dur: length + 0.1, fadeOut: last ? 1 : 0.1 });
    for (const m of horns) note('horn', m, h + at, { rms: -22, dur: length + 0.2, fadeOut: last ? 1.2 : 0.15 });
    for (const m of trombones) note('trombone', m, h + at, { rms: -22, dur: length + 0.15, fadeOut: last ? 1 : 0.15 });
  }
  play('crash', h + 3.0, { peak: -6 });
  play('bass_drum', h + 3.0, { peak: -5 });
  play('timpani_roll', h + 3.0, { from: 1, dur: 2.6, rms: -19, fadeOut: 0.8 });
  play('applause_burst', h + 0.05, { rms: -19 });
  play('applause_hall', h + 0.15, { from: 0.3, dur: 12.4, rms: -16, fadeIn: 0.12, fadeOut: 2, shape: (t) => (t < 6 ? 0 : -Math.min(8, (t - 6) * 1.6)) });
  play('applause_burst', h + 5.5, { rms: -23 });
  chime(mix, h + 2.1);
  chime(mix, h + 5.6);
}

function finale(mix, a) {
  const { play, note } = mix;
  play('crash_soft', a + 0.5, { peak: -9 });
  play('bass_drum', a + 0.5, { peak: -7 });
  for (const m of [74, 78, 81]) note('trumpet', m, a + 0.55, { peak: -15, dur: 1.8, fadeOut: 0.9 });
  play('applause_burst', a + 0.55, { rms: -20 });
  play('applause_hall', a + 0.6, { from: 0.3, dur: 9.4, rms: -18, fadeIn: 0.3, fadeOut: 3 });
  [62, 64, 66, 69, 71, 74, 78].forEach((m, i) => note('harp', m, a + 2.9 + i * 0.17, { peak: -15 }));
  note('glock', 93, a + 5.2, { peak: -21 });
  [38, 50, 57, 62, 66, 69, 74].forEach((m, i) => note('harp', m, a + 9.45 + i * 0.07, { peak: -12 }));
  [50, 57].forEach((m) => note('horn', m, a + 9.45, { rms: -22, dur: 2.5, fadeIn: 0.2, fadeOut: 1.7 }));
  note('glock', 98, a + 10.0, { peak: -20 });
}

// brings peaks under the ceiling without clicks (looks 6 ms ahead)
function limit(x, ceiling) {
  const n = x.length / 2;
  const look = Math.round(0.006 * SR);
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(x[i * 2]), Math.abs(x[i * 2 + 1]));
    need[i] = p > ceiling ? ceiling / p : 1;
  }
  const low = new Float32Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (tail > head && need[queue[tail - 1]] >= need[i]) tail--;
    queue[tail++] = i;
    while (queue[head] > i + look) head++;
    low[i] = need[queue[head]];
  }
  const release = 1 - Math.exp(-1 / (0.15 * SR));
  let r = low[0];
  for (let i = 0; i < n; i++) {
    r = Math.min(low[i], r + (1 - r) * release);
    low[i] = r;
  }
  let sum = low[0] * look;
  for (let i = 0; i < n; i++) {
    sum += low[i] - (i >= look ? low[i - look] : low[0]);
    const g = sum / look;
    x[i * 2] *= g;
    x[i * 2 + 1] *= g;
  }
}

function loudness(x) {
  const input = Buffer.from(x.buffer, x.byteOffset, x.byteLength);
  const log = ffmpeg(['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', 'pipe:0',
    '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], input).stderr.toString();
  return Number(log.match(/I:\s+(-?[\d.]+) LUFS/g).pop().match(/-?[\d.]+/)[0]);
}

function writeWav(file, x) {
  const header = Buffer.alloc(44);
  const bytes = x.length * 2;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + bytes, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(bytes, 40);
  const pcm = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) pcm[i] = Math.round(Math.max(-1, Math.min(1, x[i])) * 32767);
  writeFileSync(file, Buffer.concat([header, Buffer.from(pcm.buffer)]));
}

export function writeSoundtrack(file, timeline, data, audioDir, { target = -14, ceiling = -1.5 } = {}) {
  const silences = { award: AWARD.silence, grand: GRAND.silence };
  const stops = timeline.scenes.filter((s) => s.type in silences).map((s) => s.start + silences[s.type]);
  const mix = createMixer(timeline.duration, audioDir, stops);
  music(mix, timeline);
  for (const scene of timeline.scenes) {
    if (scene.start > 0) sweep(mix, scene.start);
    if (scene.type === 'opening') opening(mix, scene.start);
    else if (scene.type === 'award') award(mix, scene.start, scene.award);
    else if (scene.type === 'grand') grand(mix, scene.start, scene.award);
    else finale(mix, scene.start);
  }
  // raise to the target loudness, limiting the peaks; limiting costs a little level, so repeat
  let gain = target - loudness(mix.out);
  let out;
  let measured;
  for (let pass = 0; pass < 4; pass++) {
    out = mix.out.map((v) => v * db(gain));
    limit(out, db(ceiling));
    measured = loudness(out);
    if (Math.abs(target - measured) < 0.15) break;
    gain += target - measured;
  }
  writeWav(file, out);
  return { loudness: measured };
}
