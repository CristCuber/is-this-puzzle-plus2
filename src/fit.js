// Least squares for small problems: Levenberg-Marquardt with numeric derivatives.
const squares = (r) => r.reduce((n, x) => n + x * x, 0);

/** residuals(p) returns an array, or null where p is impossible. */
export function minimise(residuals, start) {
  let p = start, r = residuals(p), cost = r ? squares(r) : Infinity, damp = 1e-3;
  for (let i = 0; i < 60 && r && damp < 1e9; i++) {
    const { A, g } = normalEquations(residuals, p, r);
    const step = solveLinear(A.map((row, k) => row.map((x, j) => (j === k ? x * (1 + damp) + 1e-15 : x))), g);
    const q = p.map((x, k) => x - step[k]), next = residuals(q), c = next ? squares(next) : Infinity;
    if (c < cost) { const gain = cost - c; p = q; r = next; cost = c; damp /= 6; if (gain < 1e-12 * c || c < 1e-22) break; } else damp *= 5;
  }
  return { p, r: r ?? [], cost };
}

export function normalEquations(residuals, p, r) {
  const h = 1e-6, J = p.map((_, k) => {
    const plus = [...p], minus = [...p]; plus[k] += h; minus[k] -= h;
    const a = residuals(plus), b = residuals(minus);
    return a && b ? a.map((x, i) => (x - b[i]) / (2 * h)) : r.map(() => 0);
  });
  const by = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);
  return { A: J.map((a) => J.map((b) => by(a, b))), g: J.map((a) => by(a, r)) };
}

export function solveLinear(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let top = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[top][c])) top = i;
    [M[c], M[top]] = [M[top], M[c]];
    const lead = M[c][c] || 1e-300;
    for (let i = c + 1; i < n; i++) { const k = M[i][c] / lead; if (k) for (let j = c; j <= n; j++) M[i][j] -= k * M[c][j]; }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / (M[i][i] || 1e-300); }
  return x;
}
