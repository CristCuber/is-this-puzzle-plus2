// Where to write the layer numbers on a photo with points: in view on their layer, clear of the points and of each other.
const APART = 30, STEP = 4, NEARER = 8; // screen pixels

const within = (p, x, y) => p.reduce((c, a, i) => { const b = p[(i + p.length - 1) % p.length]; return (a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
const toEdge = (p, x, y) => Math.min(...p.map((a, i) => { const b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }));

/** faces: back to front, [{ layer, points: [[x, y]] }]; dots: [[x, y]]. [{ layer, x, y }], without the layers that are not in view. */
export function labelSpots(faces, dots) {
  const out = [];
  for (const layer of [...new Set(faces.map((f) => f.layer))].sort((a, b) => a - b)) {
    let best = null;
    faces.forEach(({ layer: mine, points: p }, i) => {
      if (mine !== layer) return;
      const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), mid = [xs, ys].map((l) => l.reduce((s, v) => s + v, 0) / l.length), front = faces.slice(i + 1).filter((f) => f.layer !== layer);
      for (let x = Math.min(...xs); x < Math.max(...xs); x += STEP) for (let y = Math.min(...ys); y < Math.max(...ys); y += STEP) {
        if (!within(p, x, y) || front.some((f) => within(f.points, x, y) || toEdge(f.points, x, y) < NEARER)) continue;
        const clear = Math.min(APART, ...[...dots, ...out.map((l) => [l.x, l.y])].map((d) => Math.hypot(d[0] - x, d[1] - y))), room = Math.min(16, toEdge(p, x, y));
        const worth = 2 * clear + 2 * room - 0.08 * Math.hypot(x - mid[0], y - mid[1]);
        if (!best || worth > best.worth) best = { worth, layer, x, y };
      }
    });
    if (best) out.push({ layer, x: best.x, y: best.y });
  }
  return out;
}
