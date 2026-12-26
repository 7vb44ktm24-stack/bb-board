// The Funnel view's page (H674 v2, 25 Dec 2026; the user's yes 11:54 UK), no fetching: the return and how it changes from stage to stage is
// the headline, its units beside it; counts and shares beneath. Every sport the same way. views/funnel2.js fetches, draws and listens.
import { ret, pick } from './funnel.js'; import { smallCard, leakCard } from './leakview.js';
export const STAGES = ['Priced', 'Judged', 'Flagged', 'Sent', 'Given money'], SIZES = [[1, 'Singles'], [2, 'Doubles'], [3, 'Trebles'], [4, 'Fours']], FEW = 30;
const E = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const P = (x, d = 1) => (x == null ? '–' : `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(100 * x).toFixed(d)}%`), N = (x) => Math.round(x).toLocaleString('en-GB'), pts = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(100 * x).toFixed(1)}`;
const D = (d) => `${+d.slice(8, 10)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1]}`;
const eu = (x) => `${x < 0 ? '−' : ''}€${N(Math.abs(x))}`;

// a stage's change over the one before it: the later stage's picks are part of the earlier's, so a match moves both at once
export function change(F, hi, lo, col) {
  const a = ret(F, hi, col), b = ret(F, lo, col); if (!a.n || !b.n) return null;
  let s = 0; for (const [k, [sum, n]] of b.by) { const h = a.by.get(k) || [0, 0]; s += ((h[0] - a.roi * h[1]) / a.n - (sum - b.roi * n) / b.n) ** 2; }
  return { diff: a.roi - b.roi, band: Math.sqrt(s), n: Math.min(a.n, b.n), m: Math.min(a.m, b.m) };
}
// the same for multis: rows [day, profit, tickets] of an average draw, the band by match day
export function mret(rows) { const n = rows.reduce((a, r) => a + r[2], 0); if (!n) return { n: 0, m: 0, roi: null, band: null, units: 0 }; const u = rows.reduce((a, r) => a + r[1], 0), roi = u / n; return { n, m: rows.length, roi, units: u, band: Math.sqrt(rows.reduce((a, r) => a + (r[1] - roi * r[2]) ** 2, 0)) / n }; }
export function mchange(hi, lo) {
  const a = mret(hi), b = mret(lo); if (!a.n || !b.n) return null; const h = new Map(hi.map((r) => [r[0], r])); let s = 0;
  for (const r of lo) { const x = h.get(r[0]) || [0, 0, 0]; s += ((x[1] - a.roi * x[2]) / a.n - (r[1] - b.roi * r[2]) / b.n) ** 2; }
  return { diff: a.roi - b.roi, band: Math.sqrt(s), n: Math.min(a.n, b.n), m: Math.min(a.m, b.m) };
}
// no change at all (a step that dropped nothing), up, down, or inside luck (one band); under 20 matches or days a side, no word
export const word = (c) => (!c ? 'none' : Math.abs(c.diff) < 1e-9 ? 'same' : c.m < 20 ? 'few' : Math.abs(c.diff) < c.band ? 'luck' : c.diff > 0 ? 'up' : 'down');
const SCOPED = ['league', 'split', 'type'];
export function model(F, sel, k) {
  const idx = pick(F, sel), at = [1, 2, 3, 4, 5].map((s) => idx.filter((i) => F.stage[i] >= s)), on = Object.entries(sel).filter(([, x]) => x);
  const key = on.length === 1 && SCOPED.includes(on[0][0]) ? `${on[0][0]}=${on[0][1]}` : 'all', M = k > 1 ? (F.multi[key] || F.multi.all)[k] : null, col = (s) => (s < 2 ? 'r' : 'f');
  const weeks = (s) => { const g = new Map(); if (M) for (const r of M[s][col(s)]) { const w = F.weekOf[r[0]]; (g.get(w) || g.set(w, []).get(w)).push(r); } else for (const i of at[s]) (g.get(F.week[i]) || g.set(F.week[i], []).get(F.week[i])).push(i);
    return [...g].sort((a, b) => a[0] - b[0]).map(([w, x]) => ({ w, x, ...(M ? mret(x) : ret(F, x, col(s))) })).filter((x) => x.n >= (M ? 3 : 5)); };
  const stages = at.map((a, s) => ({ name: STAGES[s], picks: a.length, share: s && at[s - 1].length ? a.length / at[s - 1].length : null, r: M ? mret(M[s][col(s)]) : ret(F, a, col(s)), weeks: weeks(s) }));
  const steps = [0, 1, 2, 3].map((s) => { const c = s + 1 <= 2 ? 'r' : 'f', ch = M ? mchange(M[s + 1][c], M[s][c]) : change(F, at[s + 1], at[s], c); return { ch, word: s === 0 && ch ? 'gate' : word(ch), price: c === 'r' ? 'the rule price' : 'the first price shown', drop: at[s].filter((i) => F.stage[i] === s + 1), col: c }; });
  return { stages, steps, k, scoped: k === 1 || !on.length || key !== 'all', idx };
}
function trend(st, k) {                                               // the last four weeks against the ones before
  const w = st.weeks; if (w.length < 6) return ''; const a = w.slice(-4), b = w.slice(0, -4), sum = (x) => { const n = x.reduce((s, y) => s + y.n, 0), u = x.reduce((s, y) => s + y.units, 0), r = u / n; return { r, v: x.reduce((s, y) => s + (y.band * y.n) ** 2, 0) / n ** 2 }; }, A = sum(a), B = sum(b), d = A.r - B.r, z = Math.sqrt(A.v + B.v);
  return `Last 4 weeks ${P(A.r)}, before ${P(B.r)}: ${Math.abs(d) < z ? 'no change beyond luck' : `${Math.abs(d) < 2 * z ? 'maybe ' : ''}<span class="${d > 0 ? 'up' : 'down'}">getting ${d > 0 ? 'better' : 'worse'}</span>${Math.abs(d) < 2 * z ? ', still early' : ''}`}.`;
}
function spark(st, F) {
  const w = st.weeks; if (w.length < 3) return ''; const v = w.map((x) => x.roi), hi = Math.max(0.05, ...v), lo = Math.min(-0.05, ...v), X = (i) => 4 + (i * 292) / (w.length - 1), Y = (x) => 5 + ((hi - x) * 34) / (hi - lo);
  return `<svg viewBox="0 0 300 44" preserveAspectRatio="none" role="img" aria-label="Return a week, ${w.length} weeks"><line x1="0" x2="300" y1="${Y(0)}" y2="${Y(0)}" class="zero"/><polyline points="${w.map((x, i) => `${X(i).toFixed(1)},${Y(x.roi).toFixed(1)}`).join(' ')}"/>${w.map((x, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(x.roi).toFixed(1)}" r="2.4" class="${x.roi >= 0 ? 'p' : 'n'}"/>`).join('')}</svg><div class="wk"><span>${D(F.dims.week[w[0].w])}</span><span>a week a dot, ${P(Math.min(...v), 0)} to ${P(Math.max(...v), 0)}</span><span>${D(F.dims.week[w[w.length - 1].w])}</span></div>`;
}
const ARROW = { same: '●', up: '▲', down: '▼', luck: '●', few: '●', gate: '●', none: '' };
function stepTag(s) { if (!s.ch) return ''; const w = s.word; if (w === 'same') return `<span class="chg luck">●</span><span class="sm">${s.drop.length ? 'no change' : 'nothing dropped here'}</span>`; return `<span class="chg ${w}">${ARROW[w]} ${pts(s.ch.diff)} pts</span><span class="sm">±${(100 * s.ch.band).toFixed(1)}${w === 'luck' ? ', inside luck' : w === 'few' ? ', too few' : w === 'gate' ? ', not a value step' : ''}</span>`; }
// no step falls: a rise is claimed only where every step after Judged is one beyond a band
export const noFall = (st) => (st.some((s) => ['none', 'few'].includes(s.word)) ? 'It does not fall, but there are too few picks to say it holds.' : st.every((s) => s.word === 'up') ? 'After Judged it rises at every stage, each time beyond one band of luck.' : 'It does not fall at any stage, but not every step is a rise beyond luck.');
export const state = { which: 'football', k: 1, sel: {}, cut: 'league' };
export function html(F, PL, S, LUCK, say = '') {
  const m = model(F, S.sel, S.k), top = Math.max(0.1, ...m.stages.map((s) => Math.abs(s.r.roi || 0))), unit = S.k === 1 ? 'picks' : SIZES[S.k - 1][1].toLowerCase(), grey = (r) => (r.n < FEW ? 'few' : r.roi >= 0 ? 'up' : 'down');
  const fall = m.steps.findIndex((s) => s.ch && s.word !== 'gate' && s.ch.diff < -1e-9), f = m.steps[fall];
  let h = `<div class="seg main">${[['football', 'Football'], ['basket_team', 'Basket teams'], ['basket_player', 'Basket players'], ['tennis', 'Tennis'], ['nhl', 'NHL']].map(([a, b]) => `<button data-w="${a}" class="${S.which === a ? 'on' : ''}">${b}</button>`).join('')}</div>
  <div class="seg">${SIZES.map(([a, b]) => `<button data-n="${a}" class="${S.k === a ? 'on' : ''}">${b}</button>`).join('')}</div>
  <section class="card path"><div class="route">${m.stages.map((s) => `<b class="${grey(s.r)}">${P(s.r.roi, 0)}</b>`).join('<i>›</i>')}</div><div class="lab">${STAGES.map((s) => `<span>${s}</span>`).join('')}</div>
  <p>${fall < 0 ? noFall(m.steps.slice(1)) : `It first falls at <b>${STAGES[fall + 1]}</b>, by ${Math.abs(100 * f.ch.diff).toFixed(1)} points${f.word === 'down' ? ', beyond one band of luck' : f.word === 'few' ? ', on too few to say' : ', inside luck'}.`}</p><p class="sm">Worked out ${D(F.made)}, ${F.made.slice(11, 16)} UK.${say ? ` ${E(say)}` : ''}</p></section>
  <div class="sel">${F.sel.map(([a, b]) => `<select data-k="${a}" aria-label="${E(b)}"><option value="">${E(b)}</option>${F.dims[a].map((x) => `<option${S.sel[a] === x ? ' selected' : ''}>${E(x)}</option>`).join('')}</select>`).join('')}</div>`;
  h += smallCard(F, S) + (LUCK ? leakCard(F, LUCK) : '');
  if (!m.scoped) h += `<p class="sm warn">${SIZES[S.k - 1][1]} are worked out for everything${F.sel.some(([a]) => SCOPED.includes(a)) ? ' and a league (or one side of a split) at a time' : ''}. The figures below are for everything; the counts follow your filters.</p>`;
  if (F.name === 'football' && S.k > 1) h += '<p class="sm note">The fall at Given money is not yet recounted by a second chat.</p>';
  for (const n of F.notes) h += `<p class="sm note">${E(n)}</p>`;
  m.stages.forEach((s, i) => { const st = i ? m.steps[i - 1] : null, r = s.r, w = Math.min(50, 50 * Math.abs(r.roi || 0) / top);
    h += `<section class="card stage"><div class="hd"><span class="nm">${s.name}</span>${st ? `<span class="ch">${stepTag(st)}</span>` : ''}</div><div class="big ${grey(r)}">${P(r.roi)} <span class="un">${(r.units || 0) >= 0 ? '+' : '−'}${N(Math.abs(r.units || 0))} units</span></div>
    <div class="bar"><i class="${(r.roi || 0) >= 0 ? 'p' : 'n'}${r.n < FEW ? ' g' : ''}" style="${(r.roi || 0) >= 0 ? 'left:50%' : `left:${50 - w}%`};width:${w}%"></i></div>
    <p class="sm">${S.k === 1 ? `${N(s.picks)} picks` : `${N(r.n)} ${unit} from ${N(s.picks)} picks`}${s.share == null ? '' : ` · ${(100 * s.share).toFixed(s.share < 0.1 ? 1 : 0)}% of the step before`} · ±${r.band == null ? '–' : (100 * r.band).toFixed(1)}${r.n < FEW ? ' · <b>too few to say</b>' : ''}</p>
    ${st ? `<p class="sm">The change is at ${st.price} for both stages.${i === 2 ? ' The rest of the rise is the better price we show.' : ''}</p>` : `<p class="sm">At the rule price; from Flagged on, at the first price shown.</p>`}
    ${i > 1 ? spark(s, F) + `<p class="sm">${trend(s, S.k)}</p>` : ''}
    ${i < 4 && m.steps[i].drop.length ? `<details data-s="${i}"><summary>${N(m.steps[i].drop.length)} picks stop here: why</summary><div></div></details>` : ''}</section>`; });
  h += placedCard(PL, F, S) + (F.builders ? buildersCard(F.builders) : '') + cutCard(F, S, m) + notes(F, S);
  return { h, m };
}
export function reasons(F, st) { const g = new Map(); for (const i of st.drop) (g.get(F.why[i]) || g.set(F.why[i], []).get(F.why[i])).push(i); return `<table>${[...g].sort((a, b) => b[1].length - a[1].length).map(([w, a]) => { const r = ret(F, a, st.col); return `<tr><td>${E(F.dims.why[w])}</td><td>${N(a.length)}</td><td class="${r.n < FEW ? 'few' : r.roi >= 0 ? 'up' : 'down'}">${P(r.roi)}</td></tr>`; }).join('')}</table><p class="sm">What the dropped picks came back, one unit each.</p>`; }
function rows(o, on) { return ['Singles', 'Doubles', 'Trebles', 'Fours', 'Five and more', 'Builder, one match', ...Object.keys(o)].filter((k, i, a) => o[k] && a.indexOf(k) === i).map((k) => { const r = o[k]; return `<tr class="${k === on ? 'on' : ''}"><td>${E(k)}</td><td>${r.n}</td><td>${r.won}</td><td class="${r.n < FEW ? 'few' : r.roi >= 0 ? 'up' : 'down'}"><b>${P(r.roi, 0)}</b> <span class="sm">±${(100 * r.band).toFixed(0)}</span></td><td>${eu(r.staked)}</td></tr>`; }).join(''); }
function placedCard(PL, F, S) { const sp = ['football', 'tennis', 'nhl'].includes(F.name) ? F.name : 'basketball', a = PL.history[sp], b = PL.shots[sp], head = '<tr><th></th><th>Slips</th><th>Paid</th><th>Return</th><th>Staked</th></tr>', on = SIZES[S.k - 1][1];
  return `<section class="card stage mine"><div class="hd"><span class="nm">What you placed</span></div><p class="sm"><b>Not part of the stages above:</b> your own slips, in euros, many on lines we never sent.${sp === 'basketball' ? ' Team counts and player lines together.' : ''}</p>
  ${a ? `<div class="big ${a.all.n < FEW ? 'few' : a.all.roi >= 0 ? 'up' : 'down'}">${P(a.all.roi)}</div><p class="sm">${a.all.n} slips, ${eu(a.all.staked)} staked, ${eu(a.all.profit)} profit, ±${(100 * a.all.band).toFixed(0)}. From the bookmakers’ own histories, ${D(a.from_)} to ${D(a.to)}, so mostly before the stages above begin (18 Oct). Free bets left out, bets for fun counted.${a.all.n < FEW ? ' <b>Too few to say.</b>' : ''}</p><table>${head}${rows(a.size, on)}</table>` : '<p class="sm">No slip of this sport in the bookmakers’ histories since 1 Oct.</p>'}
  ${b ? `<details><summary>${b.all.n} more from your screenshots, 15 Nov to 21 Dec</summary><table>${head}${rows(b.size, on)}</table><p class="sm"><b>Not a rate:</b> only the slips you photographed, so winners may be over-shown${sp === 'basketball' ? ' (every basketball one is a win)' : ''}. ${b.open} more have no result yet. Some may also be in the histories above.</p></details>` : ''}</section>`; }
function buildersCard(b) { const c = (r) => (!r || !r.n ? '<td colspan="2" class="few">none with a price</td>' : `<td>${r.n}</td><td class="${r.n < FEW ? 'few' : r.roi >= 0 ? 'up' : 'down'}"><b>${P(r.roi, 0)}</b> <span class="sm">±${(100 * r.band).toFixed(0)}</span></td>`);
  return `<section class="card stage"><div class="hd"><span class="nm">Same-match builders</span></div><div class="big ${b.all.roi >= 0 ? 'up' : 'down'}">${P(b.all.roi)}</div><p class="sm">${b.all.n} builders the BB machine made and logged at the bookmaker’s own price, ${D(b.from_)} to ${D(b.to)}, ±${(100 * b.all.band).toFixed(0)}. Without the boost.</p>
  <table><tr><th>All its legs reached</th><th>Builders</th><th>Return</th></tr>${STAGES.map((s, i) => `<tr><td>${s}</td>${c(b.stage[i])}</tr>`).join('')}<tr><td>At least one leg sent</td>${c(b.one_sent)}</tr></table><p class="sm">Any other builder of our picks has no logged price: “no price”, never the legs multiplied.</p></section>`; }
function cutCard(F, S, m) { const c = S.cut, dim = F.dims[c], cell = (r) => (r.n ? `<b class="${r.n < FEW ? 'few' : r.roi >= 0 ? 'up' : 'down'}">${P(r.roi, 0)}</b><br><span class="sm">${N(r.n)}</span>` : '<span class="few">–</span>');
  const rs = dim.map((x, j) => ({ x, r: [3, 4, 5].map((s) => ret(F, m.idx.filter((i) => F[c][i] === j && F.stage[i] >= s), 'f')) })).filter((y) => y.r[0].n && y.x !== 'not flagged').sort((a, b) => b.r[0].n - a.r[0].n);
  const NM = { league: 'League', stat: 'Stat', side: 'Over or under', type: 'Leagues or Europe', scope: 'Home, away, match', pband: 'Price', oband: 'Overlay', book: 'Bookmaker', split: 'Before and after 13 Dec' };
  return `<section class="card stage"><div class="hd"><span class="nm">By</span><select data-cut="1" aria-label="Cut">${F.cuts.map((x) => `<option value="${x}"${x === c ? ' selected' : ''}>${NM[x]}</option>`).join('')}</select></div><table class="cut"><tr><th></th><th>Flagged</th><th>Sent</th><th>Money</th></tr>${rs.map((y) => `<tr><td>${E(y.x)}</td>${y.r.map((r) => `<td>${cell(r)}</td>`).join('')}</tr>`).join('')}</table><p class="sm">Singles, at the first price shown. Grey: under ${FEW} picks, too few to say.</p></section>`; }
function notes(F, S) { return `<section class="card stage"><details><summary>What each number is</summary><p class="sm"><b>Return</b> is what one unit on each came back, not your stakes. <b>±</b> is one band of luck, by ${S.k > 1 ? 'match day' : 'match'}.</p><p class="sm"><b>Rule price:</b> the first hour’s prices, one bookmaker, the line nearest 50/50: the same for every stage. <b>First price shown:</b> the first time a run showed the pick.</p><p class="sm"><b>Doubles, trebles and fours</b> are drawn from the stage’s own picks: same match day, same bookmaker, different matches, each pick used about equally often, 200 draws (12 for Priced and Judged), and paid on what their legs did. You did not place these.</p><p class="sm">Worked out ${F.made} UK. Matches ${D(F.dims.day[0])} to ${D(F.dims.day[F.dims.day.length - 1])}.</p></details></section>`; }
