// Starts the search for the corners in the background. It never stands in the way: whatever goes wrong, a person can go on by hand.
const PATIENCE = 20000; // milliseconds

/** { done: the answer of findPuzzle, or null without one; stop: give up, done then stays open }. The options are only replaced in tests. */
export function findInBackground(picture, task, { patience = PATIENCE, make = () => new Worker(new URL('./find-worker.js', import.meta.url), { type: 'module' }), later = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) } = {}) {
  let worker = null, clock = null, over = false, tell;
  const done = new Promise((resolve) => { tell = resolve; });
  const stop = () => { if (over) return false; over = true; cancel(clock); worker?.terminate(); return true; };
  const end = (found) => { if (stop()) tell(found); };
  try {
    worker = make();
    worker.onmessage = (e) => end(e.data);
    worker.onerror = (e) => { e.preventDefault(); end(null); };
    clock = later(() => end(null), patience);
    worker.postMessage({ picture, task }, [picture.data.buffer]);
  } catch { end(null); }
  return { done, stop };
}
