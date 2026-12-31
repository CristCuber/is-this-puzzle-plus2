// Zooming and moving the photo on the screen. Screen positions are CSS pixels inside the stage.
const limit = (x, a, b) => Math.min(Math.max(x, a), b);

export function fitView(photo, stage) {
  const min = Math.min(stage.w / photo.w, stage.h / photo.h), scale = Math.max(stage.w / photo.w, stage.h / photo.h);
  return keep({ photo, stage, min, scale, x: (stage.w - photo.w * scale) / 2, y: (stage.h - photo.h * scale) / 2 });
}
function keep(v) {
  const place = (at, stage, size) => (size <= stage ? (stage - size) / 2 : limit(at, stage - size, 0));
  return { ...v, x: place(v.x, v.stage.w, v.photo.w * v.scale), y: place(v.y, v.stage.h, v.photo.h * v.scale) };
}
export const toScreen = (v, x, y) => [v.x + x * v.scale, v.y + y * v.scale];
export const toPhoto = (v, x, y) => [(x - v.x) / v.scale, (y - v.y) / v.scale];
export const pan = (v, dx, dy) => keep({ ...v, x: v.x + dx, y: v.y + dy });
export function zoomAt(v, x, y, by) {
  const scale = limit(v.scale * by, v.min, Math.max(1, v.min * 4)), k = scale / v.scale;
  return keep({ ...v, scale, x: x - (x - v.x) * k, y: y - (y - v.y) * k });
}
/** The same view on a stage of another size, such as when the panel below it changes. */
export function refitView(v, stage) {
  const [x, y] = toPhoto(v, v.stage.w / 2, v.stage.h / 2), now = fitView(v.photo, stage), by = v.scale / fitView(v.photo, v.stage).scale;
  if (Math.abs(by - 1) < 1e-9) return now;
  const z = zoomAt(now, 0, 0, by), [sx, sy] = toScreen(z, x, y);
  return pan(z, stage.w / 2 - sx, stage.h / 2 - sy);
}
/** The photo placed so that a box in it (l, t, r, b) fills a free part of the stage, without bars unless needed. */
export function frameView(photo, stage, box, free) {
  const fit = fitView(photo, stage), scale = Math.min((free.r - free.l) / (box.r - box.l), (free.b - free.t) / (box.b - box.t), fit.scale * 4);
  const place = (from, to, a, b) => (from + to) / 2 - ((a + b) / 2) * scale;
  return { ...fit, min: Math.min(fit.min, scale), scale, x: place(free.l, free.r, box.l, box.r), y: place(free.t, free.b, box.t, box.b) };
}
/** Where a free corner is shown: one that falls outside the screen waits at its edge to be taken. */
export function reachable(v, x, y, margin = 22) {
  if (v.scale > fitView(v.photo, v.stage).scale * 1.05) return [x, y];
  return [limit(x, margin, v.stage.w - margin), limit(y, margin, v.stage.h - margin)];
}
/** How far a corner moves, in photo pixels. A slow finger moves it more finely than the screen can show. */
export function dragStep(v, dx, dy, ms) {
  const speed = Math.hypot(dx, dy) / Math.max(ms, 1), gain = limit(0.25 + ((speed - 0.05) / 0.45) * 0.75, 0.25, 1);
  return [(dx * gain) / v.scale, (dy * gain) / v.scale];
}

const guideSize = (w, h, edge, foot) => Math.min(w * 0.86, h - 2 * edge - foot - 16) / 0.48; // an outline is at most 0.48 across
/** Where to draw the outline on the camera: point of the outline -> screen, clear of the slanted edges above and below, and of what stands at the foot. */
export function guideAt(w, h, edge, foot = 0) {
  const k = guideSize(w, h, edge, foot);
  return (q) => [w / 2 + q.u * k, (h - foot) / 2 + q.v * k];
}

/** Where that outline lands on the photo: k times as large and v lower. The camera picture covers its box. */
export function fromGuide(box, picture, edge, foot) {
  const px = Math.max(box.w / picture.w, box.h / picture.h) * Math.max(picture.w, picture.h);
  return { k: guideSize(box.w, box.h, edge, foot) / px, v: -foot / 2 / px };
}
/** The puzzle nearer or farther, so that its outline is where it was aimed. The lens stays the same. */
export function aimedPose(pose, { k, v }) {
  const z = pose.t[2] / k;
  return { ...pose, t: [pose.t[0], pose.t[1] + (v * z) / pose.f, z] };
}

// ---- an outline that stays put on the screen, with the photo moving under it. box: its circle there, { x, y, r }; place: that circle on the photo, { u, v, r }
/** The circle to hold the puzzle in, on the camera. */
export const circleIn = (w, h, edge) => ({ x: w / 2, y: h / 2, r: Math.min(w * 0.42, (h - 2 * edge) / 2 - 4) });
/** Where a circle on the camera lands on the photo; the camera picture covers its box. */
export function fromAim(circle, box, picture) {
  const px = Math.max(box.w / picture.w, box.h / picture.h) * Math.max(picture.w, picture.h);
  return { u: (circle.x - box.w / 2) / px, v: (circle.y - box.h / 2) / px, r: circle.r / px };
}
/** The photo laid so that place is under box. It may leave a part of the stage bare. */
export function aim(photo, stage, place, box) {
  const scale = box.r / (place.r * photo.long);
  return { ...fitView(photo, stage), scale, x: box.x - (place.u * photo.long + photo.w / 2) * scale, y: box.y - (place.v * photo.long + photo.h / 2) * scale };
}
/** The place after the photo moved by dx, dy and grew `by` times around x, y. */
export function moveAim(v, place, box, { x, y, dx, dy, by }) {
  const { photo } = v, r = limit(place.r / by, 0.05, 0.6), k = place.r / r, scale = v.scale * k, left = x - (x - v.x) * k + dx, top = y - (y - v.y) * k + dy;
  const at = (to, from, side) => limit(((to - from) / scale - side / 2) / photo.long, -side / photo.long / 2, side / photo.long / 2);
  return { u: at(box.x, left, photo.w), v: at(box.y, top, photo.h), r };
}
