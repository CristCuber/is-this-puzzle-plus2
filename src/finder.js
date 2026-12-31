// Starts the search for the corners in the background. It never stands in the way: whatever goes wrong, a person can go on by hand.
const PATIENCE = 20000, SLOW = 10000; // milliseconds for a search, and for one picture of the live camera

const worker = () => new Worker(new URL('./find-worker.js', import.meta.url), { type: 'module' });

/** { done: the answer of findPuzzle, or null without one; stop: give up, done then stays open; loaded: its code is there, or it ended }. The options are only replaced in tests. */
export function findInBackground(picture, task, { patience = PATIENCE, make = worker, later = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) } = {}) {
  let job = null, clock = null, over = false, tell, ready;
  const done = new Promise((resolve) => { tell = resolve; }), loaded = new Promise((resolve) => { ready = resolve; });
  const stop = () => { if (over) return false; over = true; cancel(clock); job?.terminate(); ready(); return true; };
  const end = (found) => { if (stop()) tell(found); };
  try {
    job = make();
    job.onmessage = (e) => (e.data?.loaded ? ready() : end(e.data));
    job.onerror = (e) => { e.preventDefault(); end(null); };
    clock = later(() => end(null), patience);
    job.postMessage({ picture, task }, [picture.data.buffer]);
  } catch { end(null); }
  return { done, stop, loaded };
}

/** The same for several tasks side by side: the first sure answer; when none is, one that good(answer) says will do, or else the one whose lines are closest. Each starts when the one before has loaded: offline, WebKit cannot load two at the same moment. */
export function findFirst(picture, tasks, { good = () => false, ...options } = {}) {
  const jobs = []; let tell, kept = null, closest = null, left = tasks.length, over = false;
  const done = new Promise((resolve) => { tell = resolve; }), stop = () => { over = true; jobs.forEach((j) => j.stop()); };
  const start = (i) => {
    if (over || i === tasks.length) return;
    const job = findInBackground({ ...picture, data: picture.data.slice() }, tasks[i], options); jobs.push(job);
    job.done.then((found) => { left--; if (!kept && found && good(found)) kept = found; if (found && !(closest?.cost <= found.cost)) closest = found; if (!over && (found?.sure || !left)) { stop(); tell(found?.sure ? found : kept ?? closest); } });
    job.loaded.then(() => start(i + 1));
  };
  start(0);
  return { done, stop };
}

/** One worker for every picture of the live camera, one after the other. step(picture, task): the answer of follow in track.js, or null once something went wrong. */
export function followInBackground({ patience = SLOW, make = worker, later = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) } = {}) {
  let job = null, clock = null, over = false, tell = null, ready;
  const loaded = new Promise((resolve) => { ready = resolve; });
  const answer = (x) => { cancel(clock); const f = tell; tell = null; f?.(x); };
  const stop = () => { if (over) return; over = true; job?.terminate(); ready(); answer(null); };
  try {
    job = make();
    job.onmessage = (e) => (e.data?.loaded ? ready() : answer(e.data));
    job.onerror = (e) => { e.preventDefault(); stop(); };
  } catch { stop(); }
  const step = (picture, task) => new Promise((resolve) => {
    if (over) { resolve(null); return; }
    tell = resolve; clock = later(stop, patience);
    loaded.then(() => { if (!over) job.postMessage({ picture, task: { ...task, follow: true } }, [picture.data.buffer]); });
  });
  return { step, stop };
}
