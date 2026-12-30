// Slips of the thumb. The main button is in the same place on every screen, so a second tap lands on the next one.

export const REST = 700; // milliseconds the lower buttons rest after a screen change

/** changed(on): show it. later and cancel are only replaced in tests. */
export function restAfter({ changed, later = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) }) {
  let job = null;
  return {
    get on() { return job !== null; },
    start() { cancel(job); job = later(() => { job = null; changed(false); }, REST); changed(true); },
  };
}

/** Holds the result that was on the screen when a new puzzle was started. drop(photo) frees a photo for good. */
export function lastResult(drop) {
  let held = null;
  const forget = () => { held?.shots.forEach((s) => drop(s.photo)); held = null; };
  return {
    get kept() { return held !== null; },
    keep(result) { forget(); held = result.shots.length ? result : null; },
    take() { const r = held; held = null; return r; },
    forget,
  };
}
