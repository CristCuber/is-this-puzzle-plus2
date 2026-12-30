// Moves an open app to a new version. sw.js saves the new files; the page that is open still runs the old ones
// until it is loaded again, and a phone can keep a page open for days.

/**
 * idle(back): whether loading again loses nothing; back: the person has just come back to the app.
 * Returns a function to call whenever that may have changed.
 */
export function keepNew({ sw, page, idle, reload }) {
  let old = false, app = null, had = sw?.controller;
  const changed = (back = false) => { if (old && idle(back)) { old = false; reload(); } };
  if (!sw) return changed;
  // The first version ever saved is the one already on the screen.
  sw.addEventListener('controllerchange', () => { old ||= !!had; had = sw.controller; changed(); });
  page.addEventListener('visibilitychange', () => { if (page.hidden) return; changed(true); app?.update().catch(() => {}); });
  sw.register('sw.js').then((r) => { app = r; }, () => {}); // needs https or localhost
  return changed;
}
