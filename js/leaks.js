// The leak finder (H674, 25 Dec 2026), no DOM: for the Funnel view and the weekly and monthly text. A sent cell against picks of its own
// overlay band; a step's kept against its dropped; a reason's stopped against those let through. Shrunk, then Benjamini-Hochberg at 10%.
export const MIN_N = 30, MIN_M = 20, Q = 0.10, BANDS = [15, 20, 25, 30, Infinity];
const lgam = (x) => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -0.000005395239384953]; let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (const a of c) s += a / ++y; return -t + Math.log((2.5066282746310005 * s) / x); };
function betacf(a, b, x) { let c = 1, d = 1 - ((a + b) * x) / (a + 1); d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); let h = d; for (let m = 1; m < 200; m++) { const m2 = 2 * m; let aa = (m * (b - m) * x) / ((a - 1 + m2) * (a + m2)); d = 1 / (1 + aa * d || 1e-30); c = 1 + aa / c || 1e-30; h *= d * c; aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + 1 + m2)); d = 1 / (1 + aa * d || 1e-30); c = 1 + aa / c || 1e-30; const e = d * c; h *= e; if (Math.abs(e - 1) < 1e-9) break; } return h; }
const ibeta = (a, b, x) => { if (x <= 0) return 0; if (x >= 1) return 1; const f = Math.exp(lgam(a + b) - lgam(a) - lgam(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? (f * betacf(a, b, x)) / a : 1 - (f * betacf(b, a, 1 - x)) / b; };
export const pLow = (t, df) => { const p = 0.5 * ibeta(df / 2, 0.5, df / (df + t * t)); return t < 0 ? p : 1 - p; };   // the chance of a t this low or lower

const CELL = [['league'], ['stat'], ['side'], ['league', 'stat'], ['stat', 'side'], ['league', 'side'], ['league', 'stat', 'side'], ['ovb'], ['book']], STEP = [[], ['league'], ['stat'], ['side'], ['stat', 'side']], HELD = [['why'], ['why', 'stat'], ['why', 'side'], ['why', 'stat', 'side']];
// the settled picks from Flagged on, in match order, as plain arrays; codes for every cut once (they do not change with the results)
export function prepare(F) {
  const idx = []; for (let i = 0; i < F.n; i++) if (F.stage[i] >= 3 && F.f[i] != null && F.ov[i] != null) idx.push(i); idx.sort((a, b) => F.match[a] - F.match[b]);
  const g = (k) => Int32Array.from(idx, (i) => F[k][i]), D = { n: idx.length, F, idx, f: Float64Array.from(idx, (i) => F.f[i]), ov: Float64Array.from(idx, (i) => F.ov[i] / 100), price: Float64Array.from(idx, (i) => F.fp[i]), stage: g('stage'), match: g('match'), league: g('league'), stat: g('stat'), side: g('side'), book: g('book'), why: g('why') };
  D.ovb = Int32Array.from(idx, (i) => BANDS.findIndex((b) => F.ov[i] < b)); D.names = { ...F.dims, ovb: ['under 15%', '15 to 19%', '20 to 24%', '25 to 29%', '30% and over'] };
  const code = (cut) => { const m = new Map(), c = new Int32Array(D.n), keys = []; for (let i = 0; i < D.n; i++) { const k = cut.map((x) => D[x][i]).join('|'); let v = m.get(k); if (v === undefined) { v = keys.length; m.set(k, v); keys.push(cut.map((x) => D[x][i])); } c[i] = v; } return { cut, c, keys }; };
  D.cell = CELL.map(code); D.step = STEP.map(code); D.held = HELD.map(code); return D;
}
export function expectation(D, f) { const s = new Float64Array(5), n = new Float64Array(5); for (let i = 0; i < D.n; i++) { s[D.ovb[i]] += f[i]; n[D.ovb[i]]++; } return s.map((x, k) => (n[k] ? x / n[k] : 0)); }
// one mean a cell with its band by match: rows in match order, so a match's sum closes when the match changes
function means(D, G, val, use) {
  const K = G.keys.length, N = new Float64Array(K), S = new Float64Array(K), M = new Float64Array(K), ss = new Float64Array(K), sn = new Float64Array(K), nn = new Float64Array(K), cs = new Float64Array(K), cn = new Float64Array(K), last = new Int32Array(K).fill(-1);
  const close = (k) => { if (cn[k]) { ss[k] += cs[k] ** 2; sn[k] += cs[k] * cn[k]; nn[k] += cn[k] ** 2; M[k]++; } cs[k] = cn[k] = 0; };
  for (let i = 0; i < D.n; i++) { if (!use(i)) continue; const k = G.c[i]; if (last[k] !== D.match[i]) { close(k); last[k] = D.match[i]; } const v = val(i); cs[k] += v; cn[k]++; S[k] += v; N[k]++; }
  const out = []; for (let k = 0; k < K; k++) { close(k); if (N[k] >= MIN_N && M[k] >= MIN_M) { const a = S[k] / N[k]; out.push({ k, n: N[k], m: M[k], d: a, band: Math.sqrt(Math.max(1e-12, ss[k] - 2 * a * sn[k] + a * a * nn[k])) / N[k] }); } } return out;
}
// kept less dropped a cell, a match on both sides taken once; `kept(i)` 1 kept, 0 dropped, -1 out
function gaps(D, G, f, kept, both) {
  const K = G.keys.length, A = Array.from({ length: K }, () => [0, 0, 0, 0, 0, 0]), rows = Array.from({ length: K }, () => []), cur = new Int32Array(K).fill(-1);
  for (let i = 0; i < D.n; i++) { const w = kept(i, G); if (w < 0) continue; for (const k of both ? both(i) : [G.c[i]]) { if (cur[k] !== D.match[i]) { rows[k].push([0, 0, 0, 0]); cur[k] = D.match[i]; } const r = rows[k][rows[k].length - 1], a = A[k]; if (w) { r[0] += f[i]; r[1]++; a[0] += f[i]; a[1]++; } else { r[2] += f[i]; r[3]++; a[2] += f[i]; a[3]++; } } }
  const out = []; for (let k = 0; k < K; k++) { const [sk, nk, sd, nd] = A[k]; if (nk < MIN_N || nd < MIN_N) continue; let mk = 0, md = 0, v = 0; const a = sk / nk, b = sd / nd; for (const r of rows[k]) { mk += r[1] > 0; md += r[3] > 0; v += ((r[0] - a * r[1]) / nk - (r[2] - b * r[3]) / nd) ** 2; } if (Math.min(mk, md) >= MIN_M) out.push({ k, n: nk, nd, m: Math.min(mk, md), a, b, d: a - b, band: Math.sqrt(Math.max(1e-12, v)) }); } return out;
}
// each cell toward its parents' mean by its band against how far cells of the cut really differ
function shrink(rows, G, parents) {
  const mu = rows.map((r) => { const k = G.keys[r.k], p = []; if (parents && G.cut.length > 1) G.cut.forEach((c, j) => { const x = parents[c]?.get(k[j]); if (x !== undefined) p.push(x); }); return p.length ? p.reduce((a, x) => a + x, 0) / p.length : 0; });
  const w = rows.map((r) => 1 / r.band ** 2), W = w.reduce((a, x) => a + x, 0), q = rows.reduce((a, r, i) => a + w[i] * (r.d - mu[i]) ** 2, 0), c = W - w.reduce((a, x) => a + x * x, 0) / W, tau2 = rows.length > 1 && c > 0 ? Math.max(0, (q - (rows.length - 1)) / c) : 0;
  rows.forEach((r, i) => { r.shrunk = mu[i] + ((r.d - mu[i]) * tau2) / (tau2 + r.band ** 2); r.tau = Math.sqrt(tau2); });
}
function name(rows, sign) {                                         // Benjamini-Hochberg over every cell of the kind
  for (const r of rows) { r.z = r.d / r.band; r.p = pLow(sign * r.z, r.m - 1); } const o = [...rows].sort((a, b) => a.p - b.p); let cut = -1; o.forEach((r, i) => { if (r.p <= (Q * (i + 1)) / o.length) cut = i; });
  o.forEach((r, i) => { r.state = i <= cut && sign * r.shrunk < 0 ? 'named' : sign * r.z <= -1.5 ? 'watch' : ''; }); return rows;
}
export function find(D, f = D.f) {
  const e = expectation(D, f), sent = (i) => D.stage[i] >= 4, own = {}, cells = [], steps = [], held = [];
  D.cell.forEach((G) => { const r = means(D, G, (i) => f[i] - e[D.ovb[i]], sent); shrink(r, G, own); if (G.cut.length === 1) own[G.cut[0]] = new Map(r.map((x) => [G.keys[x.k][0], x.shrunk])); r.forEach((x) => cells.push({ ...x, cut: G.cut, key: G.keys[x.k], units: x.d * x.n })); });
  for (const s of [3, 4]) {
    D.step.forEach((G) => { const r = gaps(D, G, f, (i) => (D.stage[i] > s ? 1 : D.stage[i] === s ? 0 : -1)); shrink(r, G, null); r.forEach((x) => steps.push({ ...x, step: s, cut: G.cut, key: G.keys[x.k], units: x.d * x.n })); });
    // a reason's stopped picks against everything let through at that step with the same stat and side as the cell asks
    D.held.forEach((G) => { const rest = G.cut.slice(1), by = new Map(); G.keys.forEach((k, j) => { const t = k.slice(1).join('|'); (by.get(t) || by.set(t, []).get(t)).push(j); }); const none = [];
      const r = gaps(D, G, f, (i) => (D.stage[i] > s ? 1 : D.stage[i] === s ? 0 : -1), (i) => (D.stage[i] > s ? by.get(rest.map((c) => D[c][i]).join('|')) || none : [G.c[i]])).filter((x) => D.names.why[G.keys[x.k][0]] !== ''); shrink(r, G, null); r.forEach((x) => held.push({ ...x, step: s, cut: G.cut, key: G.keys[x.k], units: -x.d * x.nd })); });
  }
  name(cells, 1); name(steps, 1); name(held, 1); return { cells, steps, held, expect: e };
}
export const label = (D, r) => (r.cut.length ? r.cut.map((c, j) => D.names[c][r.key[j]]).join(', ') : 'all');
