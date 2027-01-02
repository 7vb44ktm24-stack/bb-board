// The funnel's sums (H674, 25 Dec 2026), no DOM: the Model tab's Funnel view (views/funnel.js) and the file's own check (scripts/checks/funnel_check.mjs).
// Return = level stakes; one band = the spread of the matches' own results.
export const STAGES = ['Priced', 'Judged', 'Flagged', 'Sent', 'Given money'];
// each step: its kind, and the one price both sides of it are settled at
export const STEPS = [
  { from: 1, to: 2, kind: 'not value', col: 'r', name: 'Priced to judged', rule: 'new teams held apart' },
  { from: 2, to: 3, kind: 'value', col: 'r', name: 'Judged to flagged', rule: '10% or more over the price' },
  { from: 3, to: 4, kind: 'value', col: 'f', name: 'Flagged to sent', rule: '20%+, two a match' },
  { from: 4, to: 5, kind: 'not value', col: 'f', name: 'Sent to given money', rule: 'the day’s cap and the book caps' }];
export const MIN_M = 20;
export function ret(F, idx, col) {
  let n = 0, sum = 0; const m = new Map(), v = F[col];
  for (const i of idx) { const x = v[i]; if (x == null) continue; n++; sum += x; const k = F.match[i] * 1000 + F.day[i]; const g = m.get(k) || [0, 0]; g[0] += x; g[1]++; m.set(k, g); }
  if (!n) return { n: 0, m: 0, roi: null, band: null, units: 0, by: m };
  const roi = sum / n; let s = 0; for (const [a, c] of m.values()) s += (a - roi * c) ** 2;
  return { n, m: m.size, roi, band: Math.sqrt(s) / n, units: sum, by: m };
}
export function gap(F, kept, drop, col) {
  const k = ret(F, kept, col), d = ret(F, drop, col), o = { kept: k, dropped: d, diff: null, band: null, z: null, word: 'nothing to compare', flag: '' };
  if (!k.n || !d.n) return o;
  let s = 0; for (const key of new Set([...k.by.keys(), ...d.by.keys()])) { const a = k.by.get(key), b = d.by.get(key); s += ((a ? (a[0] - k.roi * a[1]) / k.n : 0) - (b ? (b[0] - d.roi * b[1]) / d.n : 0)) ** 2; }
  o.diff = k.roi - d.roi; o.band = Math.sqrt(s); o.z = o.band ? o.diff / o.band : 0;
  const few = Math.min(k.m, d.m) < MIN_M;
  o.few = few; o.word = few ? 'too few matches' : o.z >= 2 ? 'holds' : o.z <= -2 ? 'BREAKS' : o.z >= 1 ? 'right way, too early' : o.z > -1 ? 'no clear difference' : 'falls, not beyond luck';
  o.flag = few || o.z > -1 ? '' : o.z <= -2 ? 'red' : 'amber'; return o;
}
export function pick(F, sel) {
  const out = [], ks = Object.entries(sel).filter(([, x]) => x !== '' && x != null).map(([k, x]) => [F[k], F.dims[k].indexOf(x)]);
  for (let i = 0; i < F.n; i++) { let ok = true; for (const [c, x] of ks) if (c[i] !== x) { ok = false; break; } if (ok) out.push(i); } return out;
}
// new teams out is no value gate (Football's read, 25 Dec): its falls are named and counted, never coloured
const calm = (s, g) => (s.from === 1 && g.flag ? { ...g, flag: '', word: 'lower, but not a value gate', quiet: true } : g);
export function funnel(F, idx) {
  const at = [1, 2, 3, 4, 5].map((s) => idx.filter((i) => F.stage[i] >= s));
  const stages = at.map((a, k) => ({ name: STAGES[k], views: a.length, matches: new Set(a.map((i) => F.match[i] * 1000 + F.day[i])).size, prev: k ? (at[k - 1].length ? a.length / at[k - 1].length : null) : null,
    same: ret(F, a, 'r'), shown: k >= 2 ? ret(F, a, 'f') : null, open: a.filter((i) => F[k >= 2 ? 'f' : 'r'][i] == null).length }));
  const steps = STEPS.map((s) => { const kept = at[s.to - 1], drop = at[s.from - 1].filter((i) => F.stage[i] === s.from); const by = new Map(); for (const i of drop) { const w = F.dims.why[F.why[i]]; (by.get(w) || by.set(w, []).get(w)).push(i); }
    return { ...s, ...calm(s, gap(F, kept, drop, s.col)), dropIdx: drop, keptIdx: kept, reasons: [...by].map(([w, a]) => ({ why: w, idx: a, ...ret(F, a, s.col), views: a.length, gap: gap(F, kept, a, s.col) })).sort((a, b) => b.views - a.views) }; });
  const pl = at[4]; let st = 0, pr = 0; for (const i of pl) if (F.p[i] != null) { st += F.stake[i] || 0; pr += F.profit[i] || 0; }
  return { stages, steps, plan: { ...ret(F, pl, 'p'), staked: st, profit: pr }, head: ret(F, at[3], 'b'), settled: pl.filter((i) => F.f[i] != null).length, open: pl.filter((i) => F.f[i] == null).length };
}
// the cells of one cut, and how many breaks luck alone would give among them
export function cut(F, idx, dims) {
  const g = new Map(); for (const i of idx) { const k = dims.map((d) => F.dims[d][F[d][i]]).join(' · '); (g.get(k) || g.set(k, []).get(k)).push(i); }
  const cells = [...g].map(([k, a]) => ({ key: k, idx: a, ...funnel(F, a) })); let tested = 0, breaks = 0, holds = 0;
  for (const c of cells) for (const s of c.steps) if (s.diff != null && !s.few) { tested++; if (s.z <= -2) breaks++; if (s.word === 'holds') holds++; }
  return { cells, tested, breaks, holds, luck: tested * 0.0228 };
}
// why a step falls: volume, one match, or a cell that carries it
export function dive(F, s) {
  const trim = (r) => { const a = [...r.by.entries()].sort((x, y) => x[1][0] - y[1][0]); return a.length > 2 ? new Set([a[0][0], a[a.length - 1][0]]) : new Set(); };
  const out = new Set([...trim(s.kept), ...trim(s.dropped)]), ok = (i) => !out.has(F.match[i] * 1000 + F.day[i]);
  const without = gap(F, s.keptIdx.filter(ok), s.dropIdx.filter(ok), s.col), parts = [];
  for (const d of ['league', 'stat', 'side', 'scope']) for (let x = 0; x < F.dims[d].length; x++) {
    const inn = (i) => F[d][i] === x, no = (i) => !inn(i), here = gap(F, s.keptIdx.filter(inn), s.dropIdx.filter(inn), s.col); if (!here.kept.n || !here.dropped.n) continue;
    const rest = gap(F, s.keptIdx.filter(no), s.dropIdx.filter(no), s.col); if (rest.diff != null && here.diff < 0) parts.push({ cut: d, key: F.dims[d][x], here, rest, moves: rest.diff - s.diff }); }
  parts.sort((a, b) => b.moves - a.moves); return { without, parts: parts.slice(0, 5) };
}
