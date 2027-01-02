// The model-health page's sums (Board, 22 Dec 2026; the user's ask of 12:13 UK through the Orchestrator): did what the overlay promised
// come back, layer by layer, sport by sport and band by band; which way the over and under miss; where each test stands. Read-only:
// nothing here picks, stakes or sends.
//
// A cell is the overlay files' own (Rest's D:/football_work/_diag/overlay_fine/cells.py and SPEC.md "A cell", 22 Dec 2026), at LEVEL
// stakes, so this page and those files say one thing:
//   our chance p = (overlay + 1) / price; a chance of 0.999+ or 0.001- is a fault of the line, left out;
//   promised = the mean overlay; came back = the mean level return (price - 1 won, -1 lost);
//   band = the larger of luck at our stated chance (the chance held to 5%-95%) and the matches' own spread (clustered by match).
// "As promised" inside one band of the promise, "leaning" from one, "above" / "below promise" beyond two (metrics.promiseOf's words).

import { isNum } from './util.js';
import { gap, ret } from './funnel.js';

// fm.value.whole in percent, half UP (the files' own rounding: a negative half goes up, where util.ovWhole goes away from zero)
export const wholePct = (e) => (isNum(e) ? Math.floor(e * 100 + 0.5 + 1e-9) : null);
export const BANDS = [
  { id: 'a', label: 'under 0%' }, { id: 'b', label: '0-9%' }, { id: 'c', label: '10-14%' },
  { id: 'd', label: '15-19%' }, { id: 'e', label: '20-29%' }, { id: 'f', label: '30%+' },
];
export function bandOf(edge) {
  const w = wholePct(edge);
  return w === null ? null : w < 0 ? 'a' : w < 10 ? 'b' : w < 15 ? 'c' : w < 20 ? 'd' : w < 30 ? 'e' : 'f';
}

export const MIN_MATCHES = 10;                                     // under this a cell is "too few" (cells.py MIN_MATCHES)
// one cell: rows of {p, price, edge, won (1/0), mid (the match), stake, profit}
export function cell(rows) {
  const d = (rows || []).filter((r) => isNum(r.p) && r.p < 0.999 && r.p > 0.001 && isNum(r.price) && isNum(r.edge));
  const n = d.length;
  if (!n) return { n: 0, matches: 0, promised: null, back: null, band: null, off: null, word: 'too few', staked: 0, promisedSt: null, backSt: null };
  let sE = 0, sR = 0, vm = 0, staked = 0, profit = 0, eSt = 0;
  for (const r of d) {
    const pc = Math.min(0.95, Math.max(0.05, r.p));
    sE += r.edge; sR += r.won ? r.price - 1 : -1; vm += pc * (1 - pc) * r.price * r.price;
    staked += r.stake || 0; profit += r.profit || 0; eSt += r.edge * (r.stake || 0);
  }
  const promised = sE / n, back = sR / n;
  const by = new Map();
  for (const r of d) by.set(r.mid, (by.get(r.mid) || 0) + ((r.won ? r.price - 1 : -1) - back));
  const K = by.size;
  let cl = 0;
  for (const s of by.values()) cl += s * s;
  const atChance = Math.sqrt(vm) / n;
  const band = K > 1 ? Math.max(atChance, Math.sqrt((K / (K - 1)) * cl) / n) : atChance;
  const off = band > 0 ? (back - promised) / band : null;
  return { n, matches: K, promised, back, band, off, word: wordOf(off, K), staked, promisedSt: staked > 0 ? eSt / staked : null, backSt: staked > 0 ? profit / staked : null };
}
export function wordOf(off, matches) {
  if (!isNum(off) || !(matches >= MIN_MATCHES)) return 'too few';
  const a = Math.abs(off);
  return a >= 2 ? (off > 0 ? 'above promise' : 'below promise') : a >= 1 ? (off > 0 ? 'leaning above promise' : 'leaning below promise') : 'as promised';
}
// a cell kept as numbers only (the snapshot's): its bands off the promise and its word
export function reading(c) {
  const off = c && c.band > 0 ? (c.back - c.promised) / c.band : null;
  return { ...c, off, word: wordOf(off, c ? c.matches : 0) };
}

// the board's settled rows of a sport's sets as cell rows (cells.py from_board): won or lost, a price over 1 and an overlay; football's
// singles only where asked (kind "stat pick": the builders out)
export function boardRows(bets, sport, sets, { singles = false } = {}) {
  const out = [];
  for (const r of bets || []) {
    if (r.sport !== sport || !sets.includes(r.set) || (r.status !== 'won' && r.status !== 'lost')) continue;
    if (singles && r.kind !== 'stat pick') continue;
    if (!isNum(r.price) || !isNum(r.edge) || !(r.price > 1)) continue;
    const day = String(r.day ?? '').slice(0, 10);
    out.push({ p: (r.edge + 1) / r.price, price: r.price, edge: r.edge, won: r.status === 'won' ? 1 : 0, stake: isNum(r.stake) ? r.stake : 0, profit: isNum(r.profit) ? r.profit : 0,
      mid: `${r.match}|${day}`, view: [day, r.match, r.stat, r.scope, r.side].join('|'), shown: String(r.shown ?? '') });
  }
  return out;
}
// each view (day, match, stat, scope, side) once, as first shown
export function onceByView(rows) {
  const seen = new Set(), out = [];
  for (const r of rows.map((x, i) => [x, i]).sort((a, b) => (a[0].shown < b[0].shown ? -1 : a[0].shown > b[0].shown ? 1 : a[1] - b[1])).map((x) => x[0])) {
    if (seen.has(r.view)) continue;
    seen.add(r.view); out.push(r);
  }
  return out;
}
// football's three layers on the funnel's one definition (Checks' CHECKS_health.md, 25 Dec 2026; the funnel's own file, fm H674): a view
// (match day, match, stat, scope, side) once, at its FIRST showing: that price and overlay in every layer, its band fixed there; each layer
// a part of the one before: flagged at 10%+ (sent or held), sent, told an amount above 0 before kick-off. Leagues and Europe in all three.
export const FLOW = [{ id: 'B', stage: 3, label: 'Flagged', what: '10% or more over the price, sent or held' }, { id: 'C', stage: 4, label: 'Sent', what: 'the part of them sent to you' },
  { id: 'P', stage: 5, label: 'Given money', what: 'the part of those with an amount above £0' }];
export function flow(F) {
  const idx = [], rows = new Map();
  for (let i = 0; i < (F?.n || 0); i++) {
    if (!(F.stage[i] >= 3) || !isNum(F.f[i]) || F.f[i] === 0 || !isNum(F.fp[i]) || !isNum(F.ov[i])) continue;   // no result yet, or void
    const edge = F.ov[i] / 100, p = (edge + 1) / F.fp[i];
    if (!(p < 0.999 && p > 0.001)) continue;                          // a fault of the line, out of a cell: out of the steps too
    idx.push(i); rows.set(i, { p, price: F.fp[i], edge, won: F.f[i] > 0 ? 1 : 0, mid: `${F.match[i]}|${F.day[i]}` });
  }
  const of = (ix) => ({ ...cell(ix.map((i) => rows.get(i))), idx: ix }), at = (s) => idx.filter((i) => F.stage[i] >= s);
  const step = (ix, s) => { const g = gap(F || {}, ix.filter((i) => F.stage[i] > s), ix.filter((i) => F.stage[i] === s), 'f'); return { ...g, name: s === 3 ? 'Flagged to sent' : 'Sent to given money' }; };
  const layers = FLOW.map((l) => ({ ...l, cell: of(at(l.stage)) }));
  const bands = BANDS.map((b) => ({ ...b, idx: idx.filter((i) => bandOf(F.ov[i] / 100) === b.id) })).filter((b) => b.idx.length)
    .map((b) => ({ ...b, layers: FLOW.map((l) => of(b.idx.filter((i) => F.stage[i] >= l.stage))), steps: [step(b.idx, 3), step(b.idx, 4)] }));
  return { layers, steps: [step(idx, 3), step(idx, 4)], bands };
}
// the picks given an amount that never came through the pick logs (the price-gap singles): a line of their own, level stakes
export function lanes(F) {
  return (F?.lanes || []).map((l) => { const k = l.rows.map((r) => `${r[0]}|${r[1]}`), u = [...new Set(k)]; return { name: l.name, told: l.n, ...ret({ match: k.map((x) => u.indexOf(x)), day: k.map(() => 0), p: l.rows.map((r) => r[2]) }, l.rows.map((_, i) => i), 'p') }; });
}
// kept less dropped in words
export function stepWord(g) {
  if (!isNum(g.diff)) return 'nothing to compare';
  return g.few ? 'too few matches to say' : g.z >= 2 ? 'the kept did better, beyond luck' : g.z <= -2 ? 'the kept did worse, beyond luck' : Math.abs(g.z) < 1 ? 'no clear difference' : g.z > 0 ? 'the kept did better, still inside luck' : 'the kept did worse, still inside luck';
}

export const SPORT_NAME = { football: 'Football', basketball: 'Basketball', tennis: 'Tennis', nhl: 'NHL', nfl: 'NFL', ncaaf: 'College football' };
export const REAL_SETS = [['basketball', 'sent', 'Basketball: sent'], ['basketball', 'unders', 'Basketball: unders'], ['tennis', 'aces', 'Tennis: aces'],
  ['tennis', 'dftest', 'Tennis: double faults'], ['nhl', 'unproven', 'NHL: shots']];
// every other layer the board's own rows hold: each sport's paper set; the other sports' real-money sets. Each its own record, never
// added together. {id, label, group: 'paper' | 'real', what, rows}
export function layers(bets) {
  const out = [];
  const sports = [...new Set((bets || []).filter((r) => r.set === 'paper').map((r) => r.sport))];
  const order = Object.keys(SPORT_NAME);
  sports.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99) || String(a).localeCompare(String(b)));
  for (const s of sports) out.push({ id: `D_${s}`, group: 'paper', sport: s, label: SPORT_NAME[s] || s, what: 'the paper set', rows: boardRows(bets, s, ['paper']) });
  for (const [s, set, label] of REAL_SETS) out.push({ id: `R_${s}_${set}`, group: 'real', sport: s, label, what: 'a real-money set', rows: boardRows(bets, s, [set]) });
  return out.map((l) => ({ ...l, cell: cell(l.rows) })).filter((l) => l.cell.n);
}

// a layer's rows band by band: [{id, label, ...cell}], the bands with rows only
export function byBand(rows) {
  const g = new Map();
  for (const r of rows || []) {
    const b = bandOf(r.edge);
    if (!b) continue;
    if (!g.has(b)) g.set(b, []);
    g.get(b).push(r);
  }
  return BANDS.filter((b) => g.has(b.id)).map((b) => ({ ...b, ...cell(g.get(b.id)) })).filter((c) => c.n);
}
// does more overlay bring more back? each step from a band to the next: {from, to, diff, se, word}; a fall under two bands of the
// difference is inside luck. Bands under MIN_MATCHES matches are left out of the steps.
export function orderSteps(cells) {
  const c = (cells || []).filter((x) => x.matches >= MIN_MATCHES && isNum(x.back) && isNum(x.band));
  const steps = [];
  for (let i = 1; i < c.length; i++) {
    const diff = c[i].back - c[i - 1].back, se = Math.hypot(c[i].band, c[i - 1].band);
    steps.push({ from: c[i - 1].label, to: c[i].label, diff, se, word: diff >= 0 ? 'rises' : Math.abs(diff) < 2 * se ? 'falls, inside luck' : 'falls beyond luck' });
  }
  return steps;
}
export function orderWords(steps) {
  if (!steps.length) return 'Too few bands to read an order.';
  const falls = steps.filter((s) => s.diff < 0), clear = falls.filter((s) => s.word === 'falls beyond luck');
  if (!falls.length) return `What came back rises at every step (${steps.length} of ${steps.length}).`;
  const name = (s) => `${s.from} to ${s.to}`;
  return `What came back rises in ${steps.length - falls.length} of ${steps.length} steps; it falls from ${falls.map(name).join(' and from ')}${clear.length ? ` (beyond luck: ${clear.map(name).join(', ')})` : ', inside luck'}.`;
}

// a matched-pair row (the snapshot's): how far the over side landed from our chance, in points of chance, with its band by day
export function pairRow(r) {
  const se = isNum(r.seDay) ? r.seDay : r.seMatch;
  const z = se > 0 ? r.gap / se : null;
  return { ...r, se, z, clear: isNum(z) && Math.abs(z) >= 2, word: !isNum(z) ? '' : Math.abs(z) < 2 ? 'inside luck' : r.gap > 0 ? 'overs land more than we say' : 'unders land more than we say' };
}

// where a test stands, from its status words (fm/tests_due.json, kept by the Orchestrator): a test can be several at once
// ("frozen, paper")
export function hStates(t) {
  const s = String((t && t.status) || '').toLowerCase();
  return { trial: /\btrials?\b/.test(s), paper: /\bpaper\b/.test(s), frozen: /\bfrozen\b/.test(s) };
}
// days between a "YYYY-MM-DD ..." stamp and a moment's UK day
export function daysOld(made, today) {
  const a = Date.parse(String(made || '').slice(0, 10) + 'T00:00:00Z'), b = Date.parse(String(today || '').slice(0, 10) + 'T00:00:00Z');
  return Number.isFinite(a) && Number.isFinite(b) ? Math.round((b - a) / 86400000) : null;
}
