// Shared timing for picture and sound. Every number is in seconds.
// The music runs at 80 BPM (one beat = 0.75 s); scene lengths are whole beats.
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export const OPENING = 10.5;
export const AWARD = { len: 18, suspense: 3.75, silence: 7.5, reveal: 8.25, out: 16.5 };
export const GRAND = { len: 27, suspense: 4.5, clues: [4.5, 7.5, 10.5], silence: 13.5, reveal: 14.25 };
export const FINALE = 12;
export const WIPE = 0.5; // half length of the arch wipe between scenes

// moment (seconds after the suspense starts) at which the k-th calendar window lights up
export function tickTime(k, count) {
  return 0.3 + 2.85 * Math.pow((k + 1) / count, 1 / 1.7);
}

// heartbeat under the grand prize clues (seconds after its suspense starts)
export const HEARTBEATS = (() => {
  const out = [];
  for (let t = 0.6; t < 3; t += 1.2) out.push(t);
  for (let t = 3.2; t < 6; t += 0.92) out.push(t);
  for (let t = 6.1; t < 8.9; t += 0.66) out.push(t);
  return out;
})();

export function buildTimeline(data) {
  const scenes = [{ type: 'opening', start: 0, len: OPENING }];
  let t = OPENING;
  data.awards.forEach((award, index) => {
    scenes.push({ type: 'award', index, award, start: t, len: AWARD.len });
    t += AWARD.len;
  });
  scenes.push({ type: 'grand', award: data.grand, start: t, len: GRAND.len });
  t += GRAND.len;
  scenes.push({ type: 'finale', start: t, len: FINALE });
  t += FINALE;
  return { scenes, duration: t };
}
