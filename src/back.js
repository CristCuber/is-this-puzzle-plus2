// The phone's own Back button: one screen back inside the app, and out of it only from the start.

const on = (s, screen, more = {}) => ({ ...s, ...more, screen });
/**
 * The screen before this one, or null at the start. s: { screen,
 *   page, direct, from: the page of the guide, whether it was opened by itself, and the screen the guide was opened from;
 *   plan: a photo is being added to a result; editing: the points of a result are open again;
 *   auto: the app placed the points; spins: the outline is turned by hand; sides: how many there are to choose from }
 */
export function above(s) {
  switch (s.screen) {
    case 'start': return null;
    case 'read': return s.page !== 'list' && !s.direct ? on(s, 'read', { page: 'list' }) : on(s, s.from);
    case 'shoot': return s.plan ? on(s, 'result', { plan: false }) : on(s, 'start');
    case 'result': return on(s, 'shoot', { plan: false }); // where it can be brought back
    case 'points': return on(s, 'result');
    case 'colour': case 'other': return on(s, 'mark');
    case 'pick': case 'find': return on(s, 'shoot');
    default: // layer, turn and mark
      if (s.editing) return on(s, 'result', { editing: false, plan: false });
      if (s.screen === 'mark' && !s.auto) return on(s, s.spins ? 'turn' : 'layer');
      return on(s, s.screen === 'turn' && s.sides > 1 ? 'layer' : 'shoot');
  }
}
/** How many screens it is to the start. */
export const level = (s) => { let n = 0; for (let x = above(s); x; x = above(x)) n++; return n; };

/**
 * Keeps one entry in the browser's history for every screen up to the start. Returns a function to call with the level after each screen change.
 * up: go one screen back; listen(f): hear about every move in the history.
 */
export function keepBack({ history, listen, up }) {
  let n = history.state?.n ?? 0, now = 0; // the page can be loaded again in the middle
  const sync = (to) => {
    now = to;
    while (n < to) history.pushState({ n: ++n }, '');
    if (n > to) { const by = to - n; n = to; history.go(by); }
  };
  listen((e) => {
    const at = e.state?.n ?? 0;
    if (at === n) return; // its own way back
    const back = at < n;
    n = at;
    if (back) up(); else sync(now); // there is nothing to go forward to
  });
  return sync;
}
