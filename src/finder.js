// Starts the search for the corners in the background. It never stands in the way: whatever goes wrong, a person can go on by hand.
const PATIENCE = 20000; // milliseconds

/** { done: the answer of findPuzzle, or null without one; stop: give up, done then stays open; loaded: its code is there, or it ended }. The options are only replaced in tests. */
export function findInBackground(picture, task, { patience = PATIENCE, make = () => new Worker(new URL('./find-worker.js', import.meta.url), { type: 'module' }), later = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) } = {}) {
  let worker = null, clock = null, over = false, tell, ready;
  const done = new Promise((resolve) => { tell = resolve; }), loaded = new Promise((resolve) => { ready = resolve; });
  const stop = () => { if (over) return false; over = true; cancel(clock); worker?.terminate(); ready(); return true; };
  const end = (found) => { if (stop()) tell(found); };
  try {
    worker = make();
    worker.onmessage = (e) => (e.data?.loaded ? ready() : end(e.data));
    worker.onerror = (e) => { e.preventDefault(); end(null); };
    clock = later(() => end(null), patience);
    worker.postMessage({ picture, task }, [picture.data.buffer]);
  } catch { end(null); }
  return { done, stop, loaded };
}

/** The same for several tasks side by side: the first sure answer, or the last one when none is. Each starts when the one before has loaded: offline, WebKit cannot load two at the same moment. */
export function findFirst(picture, tasks, options) {
  const jobs = []; let tell, left = tasks.length, over = false;
  const done = new Promise((resolve) => { tell = resolve; }), stop = () => { over = true; jobs.forEach((j) => j.stop()); };
  const start = (i) => {
    if (over || i === tasks.length) return;
    const job = findInBackground({ ...picture, data: picture.data.slice() }, tasks[i], options); jobs.push(job);
    job.done.then((found) => { left--; if (!over && (found?.sure || !left)) { stop(); tell(found); } });
    job.loaded.then(() => start(i + 1));
  };
  start(0);
  return { done, stop };
}
