// Pulls the drawing onto the edges in a photo by least squares: every short stroke is pinned to the puzzle and
// moves with it. Much closer in the end than trying small steps, where turning, moving and the lens act together.
import { distance, strokes } from './edges.js';
import { solveLinear } from './fit.js';
import { inside } from './pose.js';
import { add, dot, rotate, scale } from './vec.js';

const EVERY = 0.012, ALONG = 0.004, STEPS = 9, TRIES = 4, H = 1e-4;
const USUAL_LENS = 0.3, FREE_LENS = 0.45; // logarithms; further away it pulls back
const squares = (r) => { let n = 0; for (const x of r) n += x * x; return n; };

/** The strokes of the drawing as places on the puzzle: [here, a little further along the line, block, weight]. */
function pinned(faces, pose, dir, normals, every) {
  const order = [...new Set(faces.map((f) => f.block))], out = [];
  const eye = scale(add(add(scale(pose.right, pose.t[0]), scale(pose.down, pose.t[1])), scale(pose.fwd, pose.t[2])), -1);
  for (const f of faces) {
    if (f.face === null) continue;
    const nearer = faces.filter((g) => order.indexOf(g.block) > order.indexOf(f.block)), turn = pose.turns[f.block], n = rotate(normals[f.face], dir, turn), above = 1 - dot(n, eye); // every face is 1 from the middle
    const back = (u, v) => { const ray = add(add(scale(pose.right, u / pose.f), scale(pose.down, v / pose.f)), pose.fwd); return rotate(add(eye, scale(ray, above / dot(n, ray))), dir, -turn); };
    for (const [u, v, across, weight] of strokes([f], every)) if (!nearer.some((g) => inside(g.points, u, v))) out.push([back(u, v), back(u + ALONG * Math.sin(across), v - ALONG * Math.cos(across)), f.block, weight]);
  }
  return out;
}

/**
 * p: the numbers to change; posed(p): the pose they stand for; drawn(p): the faces with their seams; lens: which number is the lens.
 * reaches: how far an edge may be, part of the long side, one after the other. Returns the new p.
 */
export function pull(map, { p, posed, drawn, lens, dir, normals, big, reaches }) {
  const at = distance(map);
  for (const reach of reaches) {
    const most = reach * big, pose = posed(p), pins = pinned(drawn(p), pose, dir, normals, EVERY * big), all = Math.sqrt(pins.reduce((n, q) => n + q[3], 0));
    const off = (q) => {
      const now = posed(q), out = [];
      for (const [a, b, block, weight] of pins) {
        const turn = now.turns[block], flat = (c) => { const w = turn ? rotate(c, dir, turn) : c, z = dot(now.fwd, w) + now.t[2]; return [(now.f * (dot(now.right, w) + now.t[0])) / z, (now.f * (dot(now.down, w) + now.t[1])) / z]; };
        const [u, v] = flat(a), [u2, v2] = flat(b);
        out.push(Math.sqrt(weight) * at(u, v, Math.atan2(u2 - u, v - v2), most));
      }
      const l = q[lens] - USUAL_LENS;
      out.push(all * l * 0.0003, all * Math.max(0, Math.abs(l) - FREE_LENS) * 0.006);
      return out;
    };
    let r = off(p), cost = squares(r), damp = 0.01;
    for (let n = 0, failed = 0; n < STEPS && failed < TRIES; n++) {
      const J = p.map((_, j) => { const q = p.slice(); q[j] += H; return off(q).map((x, i) => (x - r[i]) / H); }), by = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
      const A = J.map((a) => J.map((b) => by(a, b))), g = J.map((a) => by(a, r));
      let gain = 0;
      for (; failed < TRIES; failed++) {
        const step = solveLinear(A.map((row, j) => row.map((x, k) => (k === j ? x * (1 + damp) + 1e-18 : x))), g), q = p.map((x, j) => x - step[j]), next = off(q), c = squares(next);
        if (c < cost) { gain = (cost - c) / cost; p = q; r = next; cost = c; damp /= 5; break; }
        damp *= 8;
      }
      if (gain < 0.002) break;
    }
  }
  return p;
}
