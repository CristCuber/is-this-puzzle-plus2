// Catches the puzzle from the live camera: searches again and again, follows what it found, and keeps one sharp picture
// when the puzzle was held still. No DOM and no workers here, they are handed in. What it caught is only a proposal for a person to check.
import { canFind, waysToLook } from './find.js';
import { axisOptions } from './pose.js';
import { axisOf } from './puzzles.js';
import { BLURRED, LOST } from './track.js';
import { aimedPose } from './view.js';

export const HOLD = 1000, GIVE_UP = 10000; // milliseconds: followed without a break; searched in vain before saying so
const SWING = 2, ENOUGH = 4, MISSES = 3; // degrees an angle may swing meanwhile; pictures it takes at least; bad pictures in a row until it is lost
const PATIENT = 4, GRAIN = 0.32; // after so many blurred pictures the camera may just be grainy: a little worse will do
const BREATH = 250, TROUBLE = 1000, WAIT = 60; // milliseconds between two searches, after one without an answer, and until the camera has a picture

const SIZES = [1.2, 0.9, 1.6], ROUND = [0.9, 1.2, 0.75]; // ROUND: the circle around a Square-1 that is off along its slash
/** How large the outline is that the n-th search starts from, next to the one for the circle: a puzzle is found when that is about 0.85 to 1.45 times its own size. */
export const startSize = (n) => SIZES[n % SIZES.length];

/** The tasks of the n-th search, side by side. m: { puzzle, option, pose } of the outline; at, circle: where outline and circle lie on the picture, from fromGuide and fromAim. */
export function tasksFor({ puzzle, option, pose }, n, { at, circle }) {
  const start = aimedPose(pose, { ...at, k: at.k * startSize(n) }), place = { ...circle, r: circle.r * ROUND[n % ROUND.length] };
  return waysToLook(puzzle, option).map((way) => ({ puzzle, option, start, place, aimed: true, ...way }));
}

/** Whether the camera catches this puzzle by itself. For a Skewb, and for a photo added to a result, a person takes the photo. */
export const canCatch = canFind;

const degrees = ({ pose, gaps }) => gaps.map((_, i) => ((pose.turns[i] - pose.turns[i + 1]) * 180) / Math.PI);
// A live picture is softer than a photo, so its lines fit a little worse. Then the reading has to be far ahead of any other.
// A straight puzzle can look like that too, turned by next to nothing: see PROJECT_LOG for the numbers.
const SOFT = 0.22, AHEAD = 0.1, STRAIGHT = 7; // fit, lead, degrees
export function sureEnough(found, puzzle) {
  if (!found || found.sure) return !!found;
  if (!(found.cost < SOFT && found.lead >= AHEAD)) return false;
  const { kind, step } = axisOf(puzzle, axisOptions(puzzle)[found.option].axis);
  if (kind === 'slash') return false; // turned by about 90 degrees it looks much the same turned by 95
  const off = (a) => Math.abs(((((a + step / 2) % step) + step) % step) - step / 2);
  return degrees(found).every((a) => off(a) > STRAIGHT);
}

/** The end of the list during which no angle swings too much. */
function calm(list) {
  const last = list.length - 1; let from = last;
  const low = [...list[last].twists], high = [...list[last].twists];
  for (let i = last; i >= 0; i--) {
    list[i].twists.forEach((a, k) => { low[k] = Math.min(low[k], a); high[k] = Math.max(high[k], a); });
    if (low.some((a, k) => high[k] - a > SWING)) break;
    from = i;
  }
  return list.slice(from);
}

/**
 * puzzle: its name; picture(): what the camera sees now, small, or null; still(): the same with a full photo of that very moment, { picture, photo };
 * search(picture, n): the n-th search, { done, stop } as in finder.js; follower(): { step(picture, { state, wide, close }), stop };
 * changed({ mode: 'look', 'none' or 'got', state, held: 0 to 1 }): show it; caught({ photo, state }): the end.
 * Returns { stop }. Nothing is called after it.
 */
export function watch({ puzzle, picture, still, search, follower, changed, caught, now = () => performance.now(), later = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) }) {
  let over = false, job = null, line = null, clock = null, tries = 0, turn = null; // turn: how the outline of a slash lies, to go on by hand
  const waits = new Set(), pause = (ms) => new Promise((ok) => { const id = later(() => { waits.delete(id); ok(); }, ms); waits.add(id); });
  const stop = () => { over = true; job?.stop(); line?.stop(); cancel(clock); waits.forEach(cancel); waits.clear(); };

  /** Searches until it is sure. */
  async function look() {
    changed({ mode: 'look', state: null, held: 0 });
    clock = later(() => changed({ mode: 'none', state: null, held: 0 }), GIVE_UP);
    while (!over) {
      const seen = picture();
      if (!seen) { await pause(WAIT); continue; }
      job = search(seen, tries++);
      const found = await job.done; job = null;
      if (over) return null;
      if (sureEnough(found, puzzle)) { cancel(clock); turn = found.turn ?? null; return { option: found.option, gaps: found.gaps, pose: found.pose }; }
      await pause(found ? BREATH : TROUBLE);
    }
    return null;
  }
  /** Follows it until it is lost, or until a picture was kept: then true. */
  async function hold(state) {
    let list = [], missed = 0, blurred = 0, wide = true;
    line = follower();
    while (!over) {
      const seen = picture();
      if (!seen) { await pause(WAIT); continue; }
      const f = await line.step(seen, { state, wide });
      if (over) return false;
      if (!f) { await pause(TROUBLE); return false; }
      if (!(f.fit < LOST)) { list = []; wide = true; if (++missed >= MISSES) return false; continue; }
      missed = 0; wide = false; state = f.state;
      list = calm([...list, { at: now(), twists: degrees(state) }]);
      const held = Math.min(1, (list.at(-1).at - list[0].at) / HOLD, list.length / ENOUGH);
      changed({ mode: 'got', state, held });
      const kept = held === 1 ? still() : null;
      if (!kept) continue;
      const last = await line.step(kept.picture, { state, close: true });
      if (over) return false;
      if (last && last.fit < (blurred < PATIENT ? BLURRED : GRAIN)) { stop(); caught({ photo: kept.photo, state: turn ? { ...last.state, turn: { ...turn, twist: Math.round(degrees(last.state)[0]) } } : last.state }); return true; }
      blurred++; wide = true;
    }
    return false;
  }
  (async () => {
    while (!over) { const state = await look(); if (state && !over) { await hold(state); line?.stop(); line = null; } }
  })();
  return { stop };
}
