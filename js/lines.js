// The Lines tab's sums, kept apart from the page so node can check them against logs/line_judge.json's own summary
// (board/test_lines.mjs). Who found the line: the user's rule of 18 Oct 2026 (20.5 finds 20 or 21) on each forecaster's
// 50/50 line; close, within the stat's band; the miss (the count less the line) and its lean; ours against each
// bookmaker on the same counts. Then the stakes played other ways: as staked, level, and Kelly on our chance.

import { isNum, sum, mean, uniq, weekStart, capOn, capLasting } from './util.js';
import { agg } from './metrics.js';

export const OURS = 'Ours';

// the feed's part as one object a forecast (scripts/line_judge.py feed(): matches, stats and counts by index)
export function unpack(L) {
  if (!L || !L.rows || !L.rows.g) return [];
  const M = L.matches, C = L.counts, R = L.rows;
  const out = new Array(R.g.length);
  for (let i = 0; i < R.g.length; i++) {
    const g = R.g[i], m = C.m[g], s = L.stats[C.s[g]];
    const line = R.l[i] / 100, count = C.c[g], miss = count - line, low = Math.floor(line);
    out[i] = {
      g, mid: m, who: L.who[R.w[i]], line, count, miss, found: count === low || count === low + 1, close: Math.abs(miss) <= s.half,
      match: M.name[m], day: M.day[m], comp: M.comp[m], sport: M.sport[m], stat: s.stat, scope: s.scope, half: s.half,
      statKey: s.scope === 'match total' ? s.stat : `${s.stat}, ${s.scope}`,
    };
  }
  return out;
}

// the same, kept until the feed's part changes (Today and the Lines tab both read it)
let kept = { made: undefined, rows: [] };
export function rowsOf(L) {
  const made = L ? L.made : null;
  if (kept.made !== made) kept = { made, rows: unpack(L) };
  return kept.rows;
}

// one forecaster's numbers on its rows
export function score(rows) {
  const n = rows.length;
  return {
    n, matches: uniq(rows.map((r) => r.mid)).length,              // a match is its name and day (players meet again)
    found: n ? rows.filter((r) => r.found).length / n : null, close: n ? rows.filter((r) => r.close).length / n : null,
    miss: n ? mean(rows, (r) => Math.abs(r.miss)) : null, lean: n ? mean(rows, (r) => r.miss) : null,
  };
}

export function byWho(rows, order = []) {
  const m = new Map();
  for (const r of rows) { if (!m.has(r.who)) m.set(r.who, []); m.get(r.who).push(r); }
  const keys = [...order.filter((w) => m.has(w)), ...[...m.keys()].filter((w) => !order.includes(w)).sort()];
  return keys.map((who) => ({ who, rows: m.get(who), ...score(m.get(who)) }));
}

// like for like (the user's ask of 15 Nov 2026 on the GBL assists): only the counts that every forecaster with `least` counts or
// more in these rows priced, and only those forecasters; n the counts kept, who the forecasters. A forecaster under `least` is
// left out rather than shrinking everyone to its few counts; leaving a bookmaker out (the Lines tab's leave-out) widens the set.
export function sameCounts(rows, least = 10) {
  const by = new Map();
  for (const r of rows || []) { if (!by.has(r.who)) by.set(r.who, new Set()); by.get(r.who).add(r.g); }
  const sets = [...by.entries()].filter(([, s]) => s.size >= least);
  if (!sets.length) return { rows: [], who: [], n: 0 };
  const [first, ...rest] = sets.map(([, s]) => s);
  const g = new Set([...first].filter((x) => rest.every((s) => s.has(x))));
  const who = new Set(sets.map(([w]) => w));
  return { rows: rows.filter((r) => who.has(r.who) && g.has(r.g)), who: [...who], n: g.size };
}

// a mean and its standard error with the counts of one match taken together (they move together)
export function clusterMean(xs, groups) {
  const n = xs.length;
  if (!n) return { mean: null, se: null, n: 0 };
  const mu = xs.reduce((s, x) => s + x, 0) / n;
  const by = new Map();
  xs.forEach((x, i) => by.set(groups[i], (by.get(groups[i]) || 0) + (x - mu)));
  let v = 0;
  for (const s of by.values()) v += s * s;
  return { mean: mu, se: Math.sqrt(v) / n, n, clusters: by.size };
}

// one forecaster (ours, unless another is named) against each other on the counts both priced: found gap and nearer share,
// each with its standard error; the fields keep the name "ours" for the reference whoever it is. One count once a side, the
// last row kept, as scripts/line_judge.py's pairs (keep="last", 28 Oct 2026): a count a book has twice is one (H668)
export function headToHead(rows, ref = OURS) {
  const ours = new Map(rows.filter((r) => r.who === ref).map((r) => [r.g, r]));
  const books = new Map();
  for (const r of rows) {
    if (r.who === ref || !ours.has(r.g)) continue;
    if (!books.has(r.who)) books.set(r.who, new Map());
    books.get(r.who).set(r.g, r);
  }
  return [...books.entries()].map(([who, byCount]) => {
    const xs = [...byCount.values()];
    const o = xs.map((r) => ours.get(r.g));
    const m = xs.map((r) => r.mid);
    const gap = clusterMean(xs.map((r, i) => (o[i].found ? 1 : 0) - (r.found ? 1 : 0)), m);
    const near = clusterMean(xs.map((r, i) => { const a = Math.abs(o[i].miss), b = Math.abs(r.miss); return a < b ? 1 : a === b ? 0.5 : 0; }), m);
    return {
      who, ref, n: xs.length, matches: uniq(m).length, oursFound: mean(o, (r) => (r.found ? 1 : 0)), theirFound: mean(xs, (r) => (r.found ? 1 : 0)),
      gap: gap.mean, gapSe: gap.se, nearer: near.mean, nearerSe: near.se,
      oursMiss: mean(o, (r) => Math.abs(r.miss)), theirMiss: mean(xs, (r) => Math.abs(r.miss)),
    };
  }).sort((a, b) => b.n - a.n);
}

export const MEASURES = {
  found: { label: 'Found it', get: (s) => s.found, better: 'higher' },
  close: { label: 'Close', get: (s) => s.close, better: 'higher' },
  miss: { label: 'Average miss', get: (s) => s.miss, better: 'lower' },
  lean: { label: 'Lean', get: (s) => s.lean, better: 'zero' },
};

// stat by forecaster: each cell its score
export function grid(rows, order) {
  const stats = uniq(rows.map((r) => r.statKey));
  const who = byWho(rows, order).map((x) => x.who);
  const cells = [];
  for (const st of stats) for (const w of who) {
    const xs = rows.filter((r) => r.statKey === st && r.who === w);
    if (xs.length) cells.push({ stat: st, who: w, ...score(xs) });
  }
  const size = (st) => sum(cells.filter((c) => c.stat === st), (c) => c.n);
  return { stats: stats.sort((a, b) => size(b) - size(a)), who, cells };
}

// found it week by week, for each forecaster with `least` counts in the week
export function weekly(rows, order, least = 20) {
  return byWho(rows, order).map((x) => {
    const m = new Map();
    for (const r of x.rows) { if (!r.day) continue; const k = weekStart(r.day); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
    const pts = [...m.keys()].sort().filter((k) => m.get(k).length >= least).map((k) => ({ week: k, ...score(m.get(k)) }));
    return { who: x.who, pts };
  }).filter((s) => s.pts.length);
}

// how far off, in whole counts, for a forecaster's rows: {miss: number of counts}
export function missSpread(rows, width = 6) {
  const out = new Map();
  for (const r of rows) {
    const k = Math.max(-width, Math.min(width, Math.round(r.miss)));
    out.set(k, (out.get(k) || 0) + 1);
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]);
}

// each parlay once (18 Oct 2026: "the day's three" and "each bookmaker's best" often pick the very same parlay; each rule
// keeps its own record, but a total across them counted it twice): the same day, bookmaker, legs and price
export function distinctParlays(ps) {
  const seen = new Set();
  return ps.filter((p) => { const k = `${p.day}|${p.book}|${p.legs ?? p.id}|${p.price}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

// ------------------------------------------------------------------------------------------------ the stakes, other ways

// a bet's share of the bank by Kelly on our chance: (p x price - 1) / (price - 1), none where we see no edge
export function kelly(p, price) {
  if (!isNum(p) || !isNum(price) || price <= 1) return 0;
  return Math.max(0, (p * price - 1) / (price - 1));
}

export const STYLES = [
  { id: 'staked', label: 'As staked' },
  { id: 'level', label: 'Level £10' },
  { id: 'k8', label: 'Kelly ⅛', f: 0.125 },
  { id: 'k4', label: 'Kelly ¼', f: 0.25 },
  { id: 'k2', label: 'Kelly ½', f: 0.5 },
];

// the settled bets played from a bank of `bank`, a match day at a time: each day's stakes from the bank that morning, its
// results added that night; Kelly stakes capped at `cap` of the bank a bet and `matchCap` a match (the stakes' own rule:
// a tenth and a quarter, fm/value.py) and `dayCap` a day (the real-money day cap's share of the £1,000: a number, or each match day's own,
// capShare), nothing once the bank is gone; level is £10 a bet whatever the bank; as staked is the stakes the bets had.
// capShare: from the caps that lasted, as the card's words say them; a one-day amount (17 Nov 2026) is no rule to play a bank by
export const capShare = (steps) => { const s = capLasting(steps); return s.length ? (day) => capOn(s, day) / 1000 : 0.5; };
export function simulate(rows, { style = 'k4', bank = 1000, cap = 0.1, matchCap = 0.25, dayCap = 0.5, level = 10 } = {}) {
  const st = STYLES.find((s) => s.id === style) || STYLES[3];
  const done = rows.filter((r) => r.settled && isNum(r.price) && r.day).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  let b = bank, staked = 0, peak = bank, worst = 0, n = 0, won = 0, skipped = 0;
  const pts = [], days = uniq(done.map((r) => r.day));
  for (const day of days) {
    const today = done.filter((r) => r.day === day);
    let stakes = today.map((r) => {
      if (st.id === 'staked') return isNum(r.stake) ? r.stake : 0;
      if (st.id === 'level') return level;
      const k = kelly(r.ours, r.price);
      return k > 0 && b > 0 ? Math.min(cap * b, st.f * k * b) : 0;
    });
    if (st.f) {                                                    // a quarter of the bank a match and the day cap's share a day at most
      const byMatch = new Map();
      today.forEach((r, i) => byMatch.set(r.match, (byMatch.get(r.match) || 0) + stakes[i]));
      stakes = stakes.map((s, i) => { const t = byMatch.get(today[i].match); return t > matchCap * b ? (s * matchCap * b) / t : s; });
      const asked = stakes.reduce((s, x) => s + x, 0), top = typeof dayCap === 'function' ? dayCap(day) : dayCap;
      if (asked > top * b) stakes = stakes.map((s) => (s * top * b) / asked);
    }
    let pl = 0;
    today.forEach((r, i) => {
      const s = stakes[i];
      if (!(s > 0)) { skipped++; return; }
      n++; staked += s; if (r.w) won++;
      pl += s * (r.w ? r.price - 1 : -1);
    });
    b += pl;
    peak = Math.max(peak, b);
    worst = Math.min(worst, b - peak);
    pts.push({ day, bank: b });
  }
  const profit = b - bank;
  return { style: st.id, label: st.label, bets: n, won, skipped, staked, profit, ret: staked ? profit / staked : null, end: b, maxDD: worst, pts };
}

// every style side by side for a group of bets
export function styles(rows, opts = {}) {
  return Object.fromEntries(STYLES.map((s) => [s.id, simulate(rows, { ...opts, style: s.id })]));
}

// ------------------------------------------------------------------------------------------------ H541: the lines over time
// Our side at a bookmaker's 50/50 line, by stat and direction, period by period (the user's choices of 14:26 Fri 11 Dec 2026, DECISIONS
// 8d180554: a Lines tab card, Stoiximan by default, month by default with weeks on tap). Where our line sits above the book's we lean
// over, below it under; the count says which side was right. A count on the book's own line is a push and two equal lines give no side:
// both left out. The luck band takes a match's counts together. Beside it the picks of the same sport, stat, direction and period:
// their level return (£1 a pick) and their return as staked, from the record (metrics.agg).
export const LOT_MIN = 30;                       // a period under 30 lines is greyed: too thin to read (the user's choice)
export const LOT_PERIODS = [{ id: 'month', label: 'Month' }, { id: 'week', label: 'Week' }, { id: 'quarter', label: 'Quarter' }];

// one row a count the book priced where our line and its line differ: our side and whether it won
export function sidesAt(rows, book) {
  const ours = new Map(), theirs = [];
  for (const r of rows) { if (r.who === OURS) ours.set(r.g, r); else if (r.who === book) theirs.push(r); }
  const out = [];
  for (const b of theirs) {
    const o = ours.get(b.g);
    if (!o || !isNum(b.count) || o.line === b.line || b.count === b.line) continue;   // an open count (null) never scores (Overlay's note, 15:08)
    const dir = o.line > b.line ? 'over' : 'under';
    out.push({ g: b.g, mid: b.mid, day: b.day, sport: b.sport, comp: b.comp, stat: b.stat, scope: b.scope, statKey: b.statKey, dir,
      hit: dir === 'over' ? b.count > b.line : b.count < b.line, ours: o.line, line: b.line, count: b.count });
  }
  return out;
}

// a day's period: its month ("2026-11"), its week (that Monday) or its quarter ("2026 Q4")
export function periodOf(day, per = 'month') {
  const d = String(day || '').slice(0, 10);
  if (d.length < 10) return null;
  if (per === 'week') return weekStart(d);
  if (per === 'quarter') return `${d.slice(0, 4)} Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1}`;
  return d.slice(0, 7);
}

function hitRate(xs) {
  const c = clusterMean(xs.map((p) => (p.hit ? 1 : 0)), xs.map((p) => p.mid));
  return { n: xs.length, matches: c.clusters || 0, hit: c.mean, se: c.se };
}

// each stat and direction, largest first: its rate over the view and per period, oldest first. A period of LOT_MIN lines or more
// whose rate stands more than two combined bands from the same group's other periods (each LOT_MIN or more together) is a break
export function overTime(pairs, per = 'month') {
  const groups = new Map();
  for (const p of pairs) { const k = `${p.stat}|${p.dir}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  return [...groups.entries()].map(([key, xs]) => {
    const by = new Map();
    for (const p of xs) { const k = periodOf(p.day, per); if (!k) continue; if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
    const periods = [...by.keys()].sort().map((k) => {
      const cell = hitRate(by.get(k));
      const rest = [...by.entries()].filter(([q]) => q !== k).flatMap(([, v]) => v);
      const r = rest.length ? hitRate(rest) : null;
      const band = r && isNum(cell.se) && isNum(r.se) ? 2 * Math.sqrt(cell.se ** 2 + r.se ** 2) : null;
      const brk = cell.n >= LOT_MIN && r && r.n >= LOT_MIN && band > 0 && Math.abs(cell.hit - r.hit) > band ? (cell.hit > r.hit ? 'above' : 'below') : null;
      return { period: k, ...cell, rest: r ? r.hit : null, brk, thin: cell.n < LOT_MIN };
    });
    const [stat, dir] = key.split('|');
    return { key, stat, dir, ...hitRate(xs), periods };
  }).sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1));
}

// the lines' stat names as the record's (the line judge says "threes" and "games" where the record says "threes made" and "Total
// games"); compared in lower case
export const LOT_JOIN = { basketball: { threes: 'threes made', 'free throws': 'free throws made', twos: 'twos made' }, tennis: { games: 'total games' } };
export const lotStat = (sport, stat) => { const s = String(stat ?? '').trim().toLowerCase(); return (LOT_JOIN[sport] || {})[s] || s; };
// a line or a pick on one side (a team, a player: "one") or the match's total ("match")
export const lotScope = (scope) => (/^(match|match total|total)?$/i.test(String(scope ?? '').trim()) ? 'match' : 'one');

// the picks of one sport, stat and direction (and side of the match, unless 'all') by period: metrics.agg's record of each
export function picksOverTime(bets, { sport, stat, dir, per = 'month', scope = 'all' }) {
  const want = lotStat(sport, stat);
  const by = new Map();
  for (const r of bets || []) {
    if (r.sport !== sport || r.side !== dir || lotStat(sport, r.stat) !== want || (scope !== 'all' && lotScope(r.scope) !== scope)) continue;
    const k = periodOf(r.day, per);
    if (!k) continue;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(r);
  }
  return new Map([...by.entries()].map(([k, rs]) => [k, agg(rs)]));
}

// ------------------------------------------------------------------------------------------------- H541 v2: every book one line
// The user's feedback on 'Our lines over time' (typed 07:11 Sat 12 Dec 2026, through the Orchestrator 07:12; REGISTER 326 amended
// 6008f217; the plan agreed 07:38): every book its own line on one chart, ours highlighted; the figure picked (ours right %, Close,
// Found it, Avg miss, Lean, the picks' return); several stat and directions at once; colour against a meaningful bar, two shades,
// grey under LOT_MIN; the 30-line minimum kept.
export const LOT_FIGS = [{ id: 'right', label: 'Ours right %' }, { id: 'found', label: 'Found it' }, { id: 'close', label: 'Close' },
  { id: 'miss', label: 'Avg miss' }, { id: 'lean', label: 'Lean' }, { id: 'ret', label: 'Picks’ return' }];
export const LOT_EVEN = 1 / 1.91;                  // the break-even of a 1.91 price (52.4%): the bar where no pick gives its own
export const LOT_LEAN = 0.3;                       // a lean within ±0.3 of a count is no lean (the Lines tab's own words)
const byPeriod = (xs, per, dayOf) => {
  const m = new Map();
  for (const x of xs) { const k = periodOf(dayOf(x), per); if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return m;
};

// ours right against each book, period by period, for one stat and direction: [{who: book, pts: [{period, n, value, se}]}]
export function rightByBook(lineRows, books, { stat, dir, side = 'all', per = 'month' }) {
  return books.map((book) => {
    const pairs = sidesAt(lineRows, book).filter((x) => x.stat === stat && x.dir === dir && (side === 'all' || lotScope(x.scope) === side));
    const m = byPeriod(pairs, per, (x) => x.day);
    return { who: book, pts: [...m.keys()].sort().map((k) => { const h = hitRate(m.get(k)); return { period: k, n: h.n, value: h.hit, se: h.se }; }) };
  }).filter((s) => s.pts.length);
}

// each forecaster's own figure (found, close, miss, lean) on one stat, both directions, period by period; ours first
export function figureByWho(lineRows, order, { stat, side = 'all', per = 'month', fig = 'found' }) {
  const rows = lineRows.filter((r) => r.stat === stat && isNum(r.count) && (side === 'all' || lotScope(r.scope) === side));
  return byWho(rows, order).map((x) => {
    const m = byPeriod(x.rows, per, (r) => r.day);
    return { who: x.who, pts: [...m.keys()].sort().map((k) => { const s = score(m.get(k)); return { period: k, n: s.n, value: s[fig] }; }) };
  }).filter((s) => s.pts.length);
}

// the bar a point is coloured against: the picks' own break-even for ours right (their mean needed rate, else LOT_EVEN); the
// period's mean over every forecaster with LOT_MIN or more for found, close and miss; ±LOT_LEAN for lean; 0 for a return
export function lotBar(fig, { needed = null, others = [] } = {}) {
  if (fig === 'right') return isNum(needed) ? needed : LOT_EVEN;
  if (fig === 'lean') return LOT_LEAN;
  if (fig === 'ret') return 0;
  const xs = others.filter((p) => p && p.n >= LOT_MIN && isNum(p.value)).map((p) => p.value);
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
}
// two shades: 'good' or 'bad' against the bar; 'thin' under LOT_MIN (grey, not joined); null without a bar or a value
export function lotMark(fig, p, bar) {
  if (!p || !(p.n >= LOT_MIN)) return 'thin';
  if (!isNum(p.value) || (fig !== 'lean' && !isNum(bar))) return null;
  if (fig === 'lean') return Math.abs(p.value) <= LOT_LEAN ? 'good' : 'bad';
  if (fig === 'miss') return p.value <= bar ? 'good' : 'bad';
  if (fig === 'ret') return p.value > 0 ? 'good' : 'bad';
  return p.value >= bar ? 'good' : 'bad';
}
// the picks' mean needed rate (1 / price where `needs` is missing) for one stat and direction: ours right's own bar
export function neededOf(bets, { sport, stat, dir, scope = 'all' }) {
  const want = lotStat(sport, stat);
  const xs = (bets || []).filter((r) => r.sport === sport && r.side === dir && lotStat(sport, r.stat) === want && (scope === 'all' || lotScope(r.scope) === scope))
    .map((r) => (isNum(r.needs) ? r.needs : isNum(r.price) && r.price > 1 ? 1 / r.price : null)).filter(isNum);
  return xs.length ? mean(xs, (x) => x) : null;
}
