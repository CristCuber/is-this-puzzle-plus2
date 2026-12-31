// Catches the puzzle from the live camera: searches again and again, follows what it found, and keeps one sharp picture
// when the puzzle was held still. No DOM and no workers here, they are handed in. What it caught is only a proposal for a person to check.
import { canFind, waysToLook } from './find.js';
import { axisOptions } from './pose.js';
import { axisOf } from './puzzles.js';
import { BLURRED, LOST, room } from './track.js';
import { aimedPose } from './view.js';

export const HOLD = 700; // milliseconds: followed without a break (a whole second felt long on a phone)
const NEAR = 0.3, AGAIN = 2, VAIN = 2; // fit of lines that nearly lie on the edges: on a phone the next search was sure 8 times out of 10; searches in a row to keep a view for; searches that are not clear before saying so
export const STAY = 1500; // milliseconds a label stays at least, so that it can be read
const ALIKE = 0.45, LEVEL = 0.2, HOLLOW = 0.3; // fit of lines that begin to look like the puzzle; and of a puzzle that seems to have every layer straight, a real Skewb fits worse
const ASKS = ['none', 'flat']; // labels that ask for another view
const SWING = 2, ENOUGH = 4, MISSES = 3; // degrees an angle may swing meanwhile; pictures it takes at least; bad pictures in a row until it is lost
const LONG = 3000; // milliseconds to follow without keeping a picture, when there is the one from the search
const TURNED = 8; // degrees: nobody turns a layer meanwhile, so an angle this far from the one that was found belongs to a wrong place
const MEANWHILE = 400, KEEP = 8, THROUGH = 4; // milliseconds between pictures taken during a search; how many are kept, and how many are followed
const DULL = 500; // milliseconds without a sharp picture before saying so: often the very next one is
const PATIENT = 4, GRAIN = 0.32; // after so many blurred pictures the camera may just be grainy: a little worse will do
const BREATH = 250, TROUBLE = 1000, WAIT = 60; // milliseconds between two searches, after one without an answer, and until the camera has a picture

const SIZES = [1, 1.4, 0.8], ROUND = [1, 0.75, 0.9]; // ROUND: the circle around a Square-1 that is off along its slash
/** How large the outline is that the n-th search starts from, next to the one for the circle; first just that, like for a photo taken by hand. A puzzle is found when that is about 0.85 to 1.45 times its own size. */
export const startSize = (n) => SIZES[n % SIZES.length];

/** The tasks of the n-th search, side by side. m: { puzzle, option, pose, plan } of the outline; at, circle: where outline and circle lie on the picture, from fromGuide and fromAim. */
export function tasksFor({ puzzle, option, pose, plan = null }, n, { at, circle }) {
  const start = aimedPose(pose, { ...at, k: at.k * startSize(n) }), place = { ...circle, r: circle.r * ROUND[n % ROUND.length] };
  return waysToLook(puzzle, option, { known: !!plan }).map((way) => ({ puzzle, option, start, place, aimed: true, ...way }));
}

/** Whether the camera catches this puzzle by itself. */
export const canCatch = canFind;

const degrees = ({ pose, gaps }) => gaps.map((_, i) => ((pose.turns[i] - pose.turns[i + 1]) * 180) / Math.PI);
// A live picture is softer than a photo, so its lines fit a little worse. Then the reading has to be far ahead of any other.
// A straight puzzle can look like that too, turned by next to nothing: see PROJECT_LOG for the numbers.
const SOFT = 0.22, AHEAD = 0.1, MANY = 0.15, STRAIGHT = 7; // fit, lead, lead with four layers or more, degrees
const axisFor = (found, puzzle) => axisOf(puzzle, axisOptions(puzzle)[found.option].axis);
/** Degrees from the nearest straight place. */
const off = (a, step) => Math.abs(((((a + step / 2) % step) + step) % step) - step / 2);
/** Whether every gap that was read as off is off by more than next to nothing. */
const bent = (found, puzzle) => degrees(found).every((a) => off(a, axisFor(found, puzzle).step ?? 180) > STRAIGHT);
export function sureEnough(found, puzzle) {
  if (!found || found.sure) return !!found;
  if (!(found.cost < SOFT && found.lead >= AHEAD)) return false;
  const { kind, cuts } = axisFor(found, puzzle);
  if (cuts.length > 2 && found.lead < MANY) return false; // there one more layer that is off changes the fit less
  if (kind === 'slash' || puzzle === 'skewb') return false; // near 60 degrees both ways round look much the same; turned by about 90 degrees it looks much the same turned by 95
  return bent(found, puzzle);
}
// With four layers or more a right reading is seldom sure on a live picture: the lines fit by 0.18 to 0.23, and with two layers off another reading is close behind (PROJECT_LOG, why a 4x4 took long).
const TWICE = { cost: 0.24, lead: 0.05, angle: 6, back: 2 }; // fit and lead of both readings, degrees between them, and how many searches ago the first may be
/** Whether another photo was read the same: the same layers, off by the same. before: what the searches just before said, null for no answer. */
export function agrees(found, before, puzzle) {
  const good = (x) => !!x?.pose && x.cost < TWICE.cost && x.lead >= TWICE.lead && bent(x, puzzle);
  if (!good(found)) return false;
  const { cuts, step } = axisFor(found, puzzle), told = degrees(found);
  return cuts.length > 2 && before.some((x) => good(x) && x.option === found.option && `${x.gaps}` === `${found.gaps}` && degrees(x).every((a, i) => off(a - told[i], step) <= TWICE.angle));
}
/** Not sure, but the lines nearly fit a puzzle with a layer off, so the same view is worth another search. */
export const nearly = (found, puzzle) => !!found && found.cost < NEAR && bent(found, puzzle);
/** The lines fit, but not a layer that is off. A puzzle that is off can look like that from one side (PROJECT_LOG), so it is never said that it is straight. */
export const looksStraight = (found, puzzle) => !!found?.pose && found.cost < (puzzle === 'skewb' ? HOLLOW : LEVEL) && !bent(found, puzzle);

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
 * letGo(photo): that one is not needed; fits(found): whether it can be the puzzle that is meant, else the search goes on; search(picture, n): the n-th search, { done, stop } as in finder.js; follower(): { step(picture, { state, wide, close }), stop };
 * advise(found, picture): which way to move after a search that found nothing, or null; needs(way, picture): whether a later picture still asks for that, see hint.js;
 * sees(picture): whether there is anything in it that is not background;
 * otherView(before, now): whether the camera looks from somewhere else by now, and not only shook;
 * changed({ mode: 'look', 'near' (keep this view), 'none' (not clear, try another) or 'got', says, way (with 'none', or null), state, held: 0 to 1 }): show it. says: the label, a way or one of
 *   look (no picture yet), empty, something, like (begins to look like the puzzle), near, flat (no layer seen that is off), none, got, blurred; caught({ photo, state }): the end.
 * Returns { stop }. Nothing is called after it.
 */
export function watch({ puzzle, picture, still, letGo = () => {}, fits = () => true, advise = () => null, needs = () => true, sees = () => true, otherView = () => false, search, follower, changed, caught, now = () => performance.now(), later = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) }) {
  let over = false, job = null, line = null, tries = 0, taking = null, turn = null; // turn: how the outline of a slash lies, to go on by hand
  let spare = null; // the photo a search runs on, as good as one taken by hand
  const waits = new Set(), pause = (ms) => new Promise((ok) => { const id = later(() => { waits.delete(id); ok(); }, ms); waits.add(id); });
  const drop = () => { if (spare) letGo(spare); spare = null; };
  let shown = null, since = 0, due = null; // the label, since when, and the next one that waits for it
  /** Shows it, or once the label before was there long enough to be read. What was caught or lost, and a way to move, does not wait. */
  const tell = (live) => {
    if (due !== null) { cancel(due); waits.delete(due); due = null; }
    const wait = since + STAY - now(), quick = !shown || shown.says === 'look' || [live, shown].some((x) => x.mode === 'got' || x.way);
    if (live.says !== shown?.says) { if (!quick && wait > 0) { due = later(() => { waits.delete(due); due = null; tell(live); }, wait); waits.add(due); return; } since = now(); }
    shown = live; changed(live);
  };
  const end = (photo, state) => { if (spare === photo) spare = null; stop(); caught({ photo, state }); };
  const stop = () => { over = true; drop(); taking?.stop(); job?.stop(); line?.stop(); waits.forEach(cancel); waits.clear(); };

  /** Takes a picture now and then until it is stopped: the hand moves on during a search. each(picture) is told of every one. stop() gives a few of them, evenly, up to the last. */
  function meanwhile(each) {
    let list = [], first = null, every = MEANWHILE, id = null;
    const wait = () => { id = later(() => { if (over) return; const seen = picture(); if (seen) { first ??= seen; list.push(seen); each(seen); } if (list.length > KEEP) { list = list.filter((_, i) => i % 2); every *= 2; } wait(); }, every); };
    wait();
    return { first: () => first, stop: () => { cancel(id); const n = Math.min(THROUGH, list.length); return Array.from({ length: n }, (_, i) => list[Math.round(((i + 1) * list.length) / n) - 1]); } };
  }
  /** Searches until it is sure. lost: what the last search found when it could not be followed, { found, seen: the picture }. */
  async function look(lost) {
    let near = 0, like = 0, vain = 0, before = [], way = null, says = null, about = null; // about: a live picture of the view that the label is about; the photo of it can have other colours
    const say = (what) => { says = what; tell({ mode: way ? 'none' : { near: 'near', like: 'near', none: 'none' }[what] ?? 'look', says: way ?? what, way, state: null, held: 0 }); };
    const there = (seen) => (!seen ? 'look' : sees(seen) ? 'something' : 'empty');
    const ask = (found, seen, newest) => { const to = advise(found, seen); return to && (!newest || needs(to, newest)) ? to : null; }; // the hand may have moved on meanwhile
    const moved = (seen) => {
      if (way) { if (!needs(way, seen)) { way = null; vain = 0; say(there(seen)); } return; }
      const what = there(seen); // told by the colours alone, so what the lines said is not taken back for it
      if (what === 'empty' ? ['look', 'something', 'none'].includes(says) : ['look', 'empty'].includes(says)) { vain = 0; say(what); }
      else if (ASKS.includes(says) && otherView(about ??= seen, seen)) { near = like = vain = 0; say(what); } // it was done
    };
    const first = picture();
    if (lost) way = ask(lost.found, lost.seen, first);
    say(there(first));
    while (!over) {
      const kept = still();
      if (!kept) { await pause(WAIT); continue; }
      spare = kept.photo; job = search(kept.picture, tries++); taking = meanwhile(moved);
      const found = await job.done, past = taking.stop(); job = null;
      if (over) return null;
      const will = sureEnough(found, puzzle) || agrees(found, before, puzzle);
      const flat = looksStraight(found, puzzle) && before.some((x) => looksStraight(x, puzzle));
      before = [...before, found].slice(-TWICE.back);
      if (will && fits(found)) { turn = found.turn ?? null; if (!found.sure) drop(); return { state: { option: found.option, gaps: found.gaps, pose: found.pose, ...(found.hollow && { hollow: true }) }, past, found, seen: kept.picture }; }
      drop();
      const alike = !will && !!found && found.cost < ALIKE && fits(found), close = alike && nearly(found, puzzle); // what cannot be meant is no reason to keep the view
      if (close) near++; else if (alike) like++; else near = like = 0;
      const again = close && near <= AGAIN, begins = alike && !close && like <= AGAIN;
      const last = past.at(-1), left = !!last && otherView(taking.first(), last); // left: the answer is about a view that is gone
      if (!again && !begins && !flat && !left) vain++;
      way = will || again ? null : ask(found, kept.picture, past.at(-1));
      const newest = there(last ?? kept.picture), what = again ? 'near' : newest === 'empty' ? 'empty' : flat ? 'flat' : begins ? 'like' : alike || vain >= VAIN ? 'none' : newest; // lines that begin to fit are found on a chequered cloth as well
      about = taking.first(); say(ASKS.includes(what) && left ? newest : what);
      await pause(found ? BREATH : TROUBLE);
    }
    return null;
  }
  /** Follows it, first through the pictures from the search, until it is lost, or until a picture was kept: then true. */
  async function hold({ state, past }) {
    const told = degrees(state), more = room(state), right = (f) => f.fit < LOST + more && degrees(f.state).every((a, i) => Math.abs(a - told[i]) < TURNED);
    const began = now(); let list = [], missed = 0, blurred = 0, wide = true, dull = null; // dull: since when no picture was sharp
    line = follower();
    for (const seen of past) { const f = await line.step(seen, { state, wide }); if (over || !f) break; if (right(f)) state = f.state; }
    while (!over) {
      if (spare && now() - began > LONG) return false;
      const seen = picture();
      if (!seen) { await pause(WAIT); continue; }
      const f = await line.step(seen, { state, wide });
      if (over) return false;
      if (!f) { if (!spare) await pause(TROUBLE); return false; }
      if (!right(f)) { list = []; wide = true; if (++missed >= MISSES) return false; continue; }
      missed = 0; wide = false; state = f.state;
      list = calm([...list, { at: now(), twists: degrees(state) }]);
      const held = Math.min(1, (list.at(-1).at - list[0].at) / HOLD, list.length / ENOUGH);
      tell({ mode: 'got', says: dull !== null && now() - dull >= DULL ? 'blurred' : 'got', way: null, state, held });
      const kept = held === 1 ? still() : null;
      if (!kept) continue;
      const last = await line.step(kept.picture, { state, close: true });
      if (over) { letGo(kept.photo); return false; }
      if (last && last.fit < (blurred < PATIENT ? BLURRED : GRAIN) + more) { end(kept.photo, turn ? { ...last.state, turn: { ...turn, twist: Math.round(degrees(last.state)[0]) } } : last.state); return true; }
      letGo(kept.photo); blurred++; dull ??= now(); wide = true;
    }
    return false;
  }
  (async () => {
    let lost = null;
    while (!over) { const found = await look(lost); lost = found; if (found && !over) {
      if (await hold(found) || over) return;
      line?.stop(); line = null;
      if (spare) end(spare, turn ? { ...found.state, turn } : found.state); // the hand was too quick, or the phone too slow
    } }
  })();
  return { stop };
}
