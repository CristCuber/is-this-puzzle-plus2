// The only place with limits and Regulation numbers. Check against
// https://www.worldcubeassociation.org/regulations/ whenever the WCA releases a new version.
const cube = { limit: 45, rule: '10f1' };
const turn120 = { limit: 60, rule: '10f3' };

export const RULES = {
  date: '2027-01-02',
  outcomes: { ok: '10e2', plus2: '10e3', dnf: '10e4' },
  limits: {
    222: cube, 333: cube, 444: cube, 555: cube, 666: cube, 777: cube,
    minx: { limit: 36, rule: '10f2' },
    fto: turn120, pyram: turn120, skewb: turn120,
    sq1: { ud: { limit: 45, rule: '10f4' }, slash: { limit: 90, rule: '10f4' } },
  },
};

/** Limit in degrees and its Regulation. Square-1 also needs the kind of axis: 'ud' or 'slash'. */
export function limitFor(puzzle, axisKind) {
  const entry = RULES.limits[puzzle];
  const found = entry && 'limit' in entry ? entry : entry?.[axisKind];
  if (!found) throw new RangeError(`No misalignment limit for ${puzzle} ${axisKind ?? ''}`.trim());
  return { limit: found.limit, rule: found.rule };
}
