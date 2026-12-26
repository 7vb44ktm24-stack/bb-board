// Football's flagged, sent and given-money layers come from the funnel's own file since 25 Dec 2026 (Checks' one definition: a view once, at its
// first showing), fetched when this view opens. Model health (Board, 22 Dec 2026; the user's ask of 12:13 UK through the Orchestrator: "a model health page on the board"), the Model
// tab's second view: (1) what the overlay promised against what came back, with one band of luck, for each layer (the judged lines, the
// picks, the sent picks, the real-money plan) and each sport; (2) the same, a band of overlay a row, so the order shows; (3) which way
// the over and the under miss, stat by stat (Checks' matched pairs); (4) the plan's leg exposure (H653); (5) where each test stands:
// trial, paper, frozen, due. Read-only and whole-record: the filters do not cut it, so it says what the overlay files say (health.js).
// The judged lines, the pairs and the exposure are a dated copy (health_snapshot.js), each marked "not live".

import { esc, pct, spct, int, isNum, plainMoney, ukDay, dayLabel } from '../util.js';
import { section, tile, promisePill } from '../ui.js';
import * as H from '../health.js';
import { SNAPSHOT } from '../health_snapshot.js';
import { testsDueRows, readPoint } from './ideas.js';
import * as C from '../charts.js';
import { fetchFunnel } from '../data.js';
import { staleNote } from './funnel.js';

const signCls = (v) => (!isNum(v) ? '' : v > 0 ? 'pos' : v < 0 ? 'neg' : '');
const pts = (v) => { const a = (Math.abs(v) * 100).toFixed(1); return `${+a === 0 ? '' : v > 0 ? '+' : '−'}${a} pts`; };   // never "−0.0"
const pill = (c) => (c.word === 'too few' ? '<span class="muted">too few to read</span>'
  : promisePill({ word: c.word, n: c.n, z: c.off, ret: c.back, promised: c.promised, band: c.band }));
const bar = (label, c) => ({ label, value: c.back, luck: c.band, promised: c.promised, n: c.n, verdict: c.word });
// a cell in words, a line a cell (a phone's width: never a wide table)
export function numLine(label, c, { what = '', unit = 'picks', stakes = false } = {}) {
  return `<li><b>${esc(label)}</b>${what ? ` <span class="muted">${esc(what)}</span>` : ''}<br>`
    + `${int(c.n)} ${unit} in ${int(c.matches)} ${c.matches === 1 ? 'match' : 'matches'} · promised <b>${spct(c.promised)}</b> · came back <b class="${signCls(c.back)}">${spct(c.back)}</b> ±${pct(c.band)} ${pill(c)}`
    + `${stakes && isNum(c.backSt) ? `<br><span class="muted">at the stakes: promised ${spct(c.promisedSt)}, came back ${spct(c.backSt)} on ${plainMoney(c.staked)}</span>` : ''}</li>`;
}
const fold = (title, items) => (items.length ? `<details class="fold"><summary class="small">${esc(title)}</summary><ul class="plain lines-text small">${items.join('')}</ul></details>` : '');
const notLive = (what, s) => `<p class="muted small">${esc(what)} not live: a copy of ${esc(s.source)}, written ${esc(s.read)} UK.</p>`;
const count = (xs, f) => xs.filter(f).length;

// where each test stands (feed.tests_due, fm/tests_due.json): a mark a column, the due ones first
export function testRows(D, now = Date.now()) {
  return testsDueRows(D, now).map((t) => ({ ...t, ...H.hStates(t), due: t.overdue || t.ready }))
    .sort((a, b) => (b.due - a.due) || (b.trial - a.trial) || (b.paper - a.paper) || (b.frozen - a.frozen) || String(a.h).localeCompare(String(b.h), 'en', { numeric: true }));
}
export function testsCard(D, now = Date.now()) {
  const rows = testRows(D, now);
  if (!rows.length) return '';
  const T = (D.feed || {}).tests_due || {};
  const old = H.daysOld(T.made, ukDay(new Date(now)));
  const mark = (on) => (on ? '<span class="on" aria-label="yes">●</span>' : '<span class="off" aria-hidden="true">·</span>');
  const due = (t) => (t.overdue ? '<span title="Past its read date" aria-label="past its read date">⏰</span>' : t.ready ? '<span title="Ready to read" aria-label="ready to read">✅</span>' : '<span class="off" aria-hidden="true">·</span>');
  const prog = (t) => (isNum(t.have) ? ` · ${int(t.have)}${isNum(t.read_n) ? ` / ${int(t.read_n)}` : ''} so far` : '');
  const tr = (t) => `<tr><td><b>${esc(t.h)}</b> ${esc(t.what || '')}<br><span class="muted small">${esc(t.status || 'no status written')} · ${isNum(t.read_n) || t.unit || t.read_by ? `read at ${readPoint(t)}` : 'no read point yet'}${prog(t)}</span></td>`
    + `<td>${mark(t.trial)}</td><td>${mark(t.paper)}</td><td>${mark(t.frozen)}</td><td>${due(t)}</td></tr>`;
  const n = { trial: count(rows, (t) => t.trial), paper: count(rows, (t) => t.paper), frozen: count(rows, (t) => t.frozen), due: count(rows, (t) => t.due) };
  const stale = isNum(old) && old > 7 ? ` <b>This list is ${old} days old: tests opened since are not in it yet.</b>` : '';
  return section('Tests: trial, paper, frozen, due', `<div class="tbl-wrap"><table class="hm"><thead><tr><th>Test</th><th>Trial</th><th>Paper</th><th>Frozen</th><th>Due</th></tr></thead><tbody>${rows.map(tr).join('')}</tbody></table></div>
    <p class="muted small">● the word is in the test’s status · ⏰ past its read date · ✅ enough counted to read. From fm/tests_due.json${T.kept_by ? `, kept by the ${esc(T.kept_by)}` : ''}${T.made ? ` (made ${esc(T.made)})` : ''}.${stale}</p>`,
  { id: 'health-tests', wide: true, fold: 'health.tests', sub: `${rows.length} tests: ${n.trial} on trial, ${n.paper} on paper, ${n.frozen} frozen · ${n.due} due.` });
}

// football, from the funnel's file: the three layers, what each step keeps against what it drops, and the same by overlay band
export function footballHtml(F, now = Date.now()) {
  const X = H.flow(F), stepLine = (label, g) => `<li><b>${esc(label)}</b><br>kept <b class="${signCls(g.kept.roi)}">${spct(g.kept.roi)}</b> (${int(g.kept.n)}) · dropped <b class="${signCls(g.dropped.roi)}">${spct(g.dropped.roi)}</b> (${int(g.dropped.n)})${isNum(g.diff) ? ` · gap <b>${pts(g.diff)}</b> ±${(g.band * 100).toFixed(1)}` : ''}<br><span class="muted">${esc(H.stepWord(g))}</span></li>`;
  if (!X.layers[0].cell.n) return section('Did the overlay come back? Football', '<p class="empty">No settled pick in the funnel’s file.</p>', { id: 'health-layers' });
  const tiles = `<div class="tiles tiles-top">${X.layers.map((l) => tile({ label: `Football, ${l.label.toLowerCase()}`, value: `<span class="${signCls(l.cell.back)}">${spct(l.cell.back)}</span>`,
    sub: `promised ${spct(l.cell.promised)} · ±${pct(l.cell.band)} · ${esc(l.cell.word)} · ${int(l.cell.n)} picks` })).join('')}</div>`;
  const cellTd = (c) => (c.n ? `<td><b class="${c.matches < H.MIN_MATCHES ? 'muted' : signCls(c.back)}">${spct(c.back)}</b><br><span class="muted small">±${pct(c.band)}<br>${int(c.n)} picks</span></td>` : '<td class="muted">–</td>');
  const old = staleNote(F.made, now), day = (d) => dayLabel(d, false), extra = H.lanes(F);
  const layersCard = section('Did the overlay come back? Football, step by step', `<div class="chart" id="ch-h-layers"></div>
    <h3 class="sub-h">What each step keeps, against what it drops</h3><ul class="plain lines-text small">${X.steps.map((g) => stepLine(g.name, g)).join('')}</ul>
    ${extra.length ? `<h3 class="sub-h">Given money outside these steps</h3><ul class="plain lines-text small">${extra.map((l) => `<li><b>${esc(l.name.charAt(0).toUpperCase() + l.name.slice(1))}</b>: ${int(l.told)} told an amount${l.n ? `, ${int(l.n)} settled, came back <b class="${signCls(l.roi)}">${spct(l.roi)}</b> ±${pct(l.band)}` : ''}</li>`).join('')}</ul>` : ''}
    ${fold('The numbers', X.layers.map((l) => numLine(l.label, l.cell, { what: l.what })))}
    <p class="muted small">Leagues and Europe, matches of ${esc(day(F.dims.day[0]))} to ${esc(day(F.todo?.after || F.dims.day[F.dims.day.length - 1]))}, worked out ${esc(day(F.made.slice(0, 10)))}, ${esc(F.made.slice(11, 16))} UK. The same picks as the Funnel view.${old ? ` <b>${esc(old)}</b>` : ''}</p>`,
  { id: 'health-layers', sub: 'Each pick once, at its first showing: that price and that overlay in every row. Each row is a part of the one above. The bar: what came back at level stakes. The diamond: what the overlay promised. The whisker: one band of luck.' });
  const bandsCard = section('Football, by overlay band', `<div class="tbl-wrap"><table class="hm hb"><thead><tr><th>Overlay</th>${X.layers.map((l) => `<th>${esc(l.label)}</th>`).join('')}</tr></thead><tbody>${X.bands.map((b) => `<tr><td><b>${esc(b.label)}</b></td>${b.layers.map(cellTd).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="muted small">What came back, one band of luck and the picks. Grey: under ${H.MIN_MATCHES} matches.</p>
    ${X.layers.map((l, k) => `<p class="small"><b>${esc(l.label)}:</b> ${esc(H.orderWords(H.orderSteps(X.bands.map((b) => ({ ...b.layers[k], label: b.label })))))}</p>`).join('')}
    ${[0, 1].map((k) => fold(`${X.steps[k].name}: kept against dropped, band by band`, X.bands.map((b) => stepLine(b.label, b.steps[k])))).join('')}
    ${(() => { const g = X.bands.flatMap((b) => b.steps).filter((x) => isNum(x.diff) && !x.few); return `<p class="muted small">${g.length} band steps had enough matches to look at. Luck alone would put about ${(g.length * 0.0455).toFixed(1)} of them beyond two bands, either way; ${g.filter((x) => Math.abs(x.z) >= 2).length} are.</p>`; })()}
    ${fold('Promised against came back, band by band', X.layers.flatMap((l, k) => X.bands.filter((b) => b.layers[k].n).map((b) => numLine(`${l.label}, ${b.label}`, b.layers[k]))))}`,
  { id: 'health-bands', sub: 'A pick’s band is fixed at its first showing, so it stands in the same row in every column. More overlay should bring more back, down each column.' });
  return tiles + layersCard + bandsCard;
}
let turn = 0;
export async function openFootball(el, now = Date.now()) {
  if (!el) return;
  const mine = ++turn, say = (t) => { el.innerHTML = section('Did the overlay come back? Football', `<p class="empty">${t}</p>`, { id: 'health-layers' }); };
  let F;
  try { F = await fetchFunnel(); } catch (e) { console.error(e); if (mine === turn) say('Football’s layers did not load: no connection? Open this view again to retry.'); return; }
  if (mine !== turn) return;
  if (!F) { say('Football’s layers have not been worked out yet. They are made once a day, after the morning run.'); return; }
  el.innerHTML = footballHtml(F, now);
  const ch = document.getElementById('ch-h-layers');
  if (ch) C.promiseBars(ch, H.flow(F).layers.map((l) => bar(l.label, l.cell)), { careful: false });
}

export function render(ctx, now = Date.now()) {
  const D = ctx.D || {};
  const SN = SNAPSHOT;
  const L = H.layers(D.bets || []);
  const paper = L.filter((l) => l.group === 'paper'), real = L.filter((l) => l.group === 'real');
  const cand = H.reading(SN.lines.candidates), lineBands = SN.lines.bands.map(H.reading);
  const bandLine = (b, unit) => numLine(b.label, b, { unit });
  const tests = testRows(D, now);
  const testTile = tests.length ? `<div class="tiles">${tile({ label: 'Tests due', value: String(count(tests, (t) => t.due)),
    sub: `${tests.length} tests · ${count(tests, (t) => t.trial)} on trial · ${count(tests, (t) => t.paper)} on paper · ${count(tests, (t) => t.frozen)} frozen` })}</div>` : '';

  // every judged line, picked or not, at its LAST reading: another set than the picks (they are taken at their first showing), so never a step
  const linesCard = section('Every judged line, at its last reading', `<div class="chart" id="ch-h-bands-lines"></div><p class="small">${esc(H.orderWords(H.orderSteps(lineBands)))}</p>
    ${fold('The numbers', [numLine('At 10% and over', cand, { unit: 'lines' }), ...lineBands.map((b) => bandLine(b, 'lines'))])}
    <p class="muted small">Not to be set beside the picks above: a pick whose overlay had shrunk under 10% by the last reading is missing here, and some lines here were never picks.</p>${notLive('The judged lines are', SN.lines)}`,
  { id: 'health-lines', wide: true, fold: 'health.lines', sub: `The promise check: does a line at a given overlay bring that much back? ${int(SN.lines.all.n)} lines in ${int(SN.lines.all.matches)} matches, six leagues, ${esc(dayLabel(SN.lines.from, false))} to ${esc(dayLabel(SN.lines.to, false))}. At 10% and over: promised ${spct(cand.promised)}, came back ${spct(cand.back)} ±${pct(cand.band)}.` });

  const beyond = [...paper, ...real].filter((l) => /^(above|below) promise$/.test(l.cell.word));
  const sportsCard = paper.length || real.length ? section('Every sport: the paper sets and the real-money sets', `${paper.length ? '<h3 class="sub-h">The paper sets</h3><div class="chart" id="ch-h-paper"></div>' : ''}
    ${real.length ? '<h3 class="sub-h">The other sports’ real-money sets</h3><div class="chart" id="ch-h-real"></div>' : ''}
    ${fold('The numbers', [...paper, ...real].map((l) => numLine(l.label, l.cell, { what: l.what })))}
    ${fold('Band by band, a sport at a time', paper.flatMap((l) => H.byBand(l.rows).map((b) => bandLine({ ...b, label: `${l.label}, ${b.label}` }, 'picks'))))}`,
  { id: 'health-sports', wide: true, fold: 'health.sports', sub: `${paper.length} paper sets and ${real.length} real-money sets, read the same way. Beyond two bands: ${beyond.length ? esc(beyond.map((l) => `${l.label} (${l.cell.word})`).join(', ')) : 'none'}.` }) : '';

  const pairs = SN.pairs.stats.map(H.pairRow).sort((a, b) => b.gap - a.gap);
  const pairAll = H.pairRow(SN.pairs.all);
  const clear = pairs.filter((r) => r.clear);
  const pairLine = (r) => `<li><b>${esc(r.label)}</b>: the over landed <b>${pts(r.gap)}</b> against our chance, one band ±${(r.se * 100).toFixed(1)} · ${esc(r.word)}<br><span class="muted">${int(r.n)} pairs in ${int(r.matches)} matches</span></li>`;
  const pairsCard = section('Overs against unders: which way do we miss?', `<div class="chart" id="ch-h-pairs"></div>
    <p class="small">Every stat together: ${pts(pairAll.gap)}, one band ±${(pairAll.se * 100).toFixed(1)} (${esc(pairAll.word)}), on ${int(pairAll.n)} pairs in ${int(pairAll.matches)} matches.</p>
    ${fold('The numbers', pairs.map(pairLine))}${notLive('This is', SN.pairs)}`,
  { id: 'health-pairs', wide: true, fold: 'health.pairs', sub: `Checks’ matched pairs: ${esc(SN.pairs.what)}. Right of zero the over landed more often than our chance said (our number runs low); left of zero the under did. The whisker is two bands, by match day; a filled dot is beyond luck: ${clear.length ? esc(clear.map((r) => `${r.label.toLowerCase()} (${pts(r.gap)})`).join(', ')) : 'none'}.` });

  const X = SN.exposure;
  const legsCard = section('Leg exposure in the plan (H653)', `<div class="tiles tiles-2">
    ${tile({ label: 'On one leg, on average', value: plainMoney(X.mean), sub: `single ${plainMoney(X.single)} + multis ${plainMoney(X.multis)} · ${int(X.legs)} legs in a multi` })}
    ${tile({ label: 'The largest on one leg', value: plainMoney(X.largest), sub: `at a capped book ${plainMoney(X.cappedLargestNow)}; ${plainMoney(X.cappedLargestH650)} after H650` })}
    ${tile({ label: 'Legs in 2+ multis at one book', value: `${int(X.twoMulti)} of ${int(X.legs)}`, sub: `3 or more: ${int(X.threeMulti)}` })}
    ${tile({ label: 'Over a capped book’s cap', value: `${int(X.overCap)} of ${int(X.capLegs)}`, sub: `over a tenth of the bank on one leg: ${int(X.overTenthNow)} (${int(X.overTenthH650)} after H650)` })}</div>
    <ul class="plain lines-text small" style="margin-top:10px">${X.books.slice().sort((a, b) => b.legs - a.legs).map((b) => `<li><b>${esc(b.book)}</b>: ${int(b.legs)} legs in a multi · ${plainMoney(b.mean)} on a leg on average · the largest ${plainMoney(b.largest)}</li>`).join('')}</ul>
    <p class="muted small">${esc(X.what.charAt(0).toUpperCase() + X.what.slice(1))}; ${int(X.multiRuns)} of ${int(X.runs)} runs held a double, parlay or combo (${esc(dayLabel(X.from, false))} to ${esc(dayLabel(X.to, false))}). A report only: whether a plan row was placed is not in it, and a live view is planned (H653).</p>${notLive('This is', X)}`,
  { id: 'health-legs', wide: true, fold: 'health.legs', sub: `Once a ticket’s whole amount is counted on each of its legs, the plan put ${plainMoney(X.mean)} on a leg on average and ${plainMoney(X.largest)} at the most. Not live.` });

  const html = `<p class="record-line">The whole record, whatever the filters: what the overlay promised against what came back, at level stakes.</p>`
    + `<div id="health-football"><p class="empty">Loading football’s layers…</p></div>` + testTile + linesCard + sportsCard + pairsCard + legsCard + testsCard(D, now);
  const mount = () => {
    openFootball(document.getElementById('health-football'), now);
    const draw = (id, rows) => { const e = document.getElementById(id); if (e && rows.length) C.promiseBars(e, rows, { careful: false }); };
    draw('ch-h-bands-lines', lineBands.map((b) => bar(b.label, b)));
    draw('ch-h-paper', paper.map((l) => bar(l.label, l.cell)));
    draw('ch-h-real', real.map((l) => bar(l.label, l.cell)));
    const pe = document.getElementById('ch-h-pairs');
    if (pe) C.dotWhisker(pe, pairs.map((r) => ({ label: r.label, value: r.gap, lo: r.gap - 2 * r.se, hi: r.gap + 2 * r.se, clear: r.clear,
      sub: `${int(r.n)} pairs in ${int(r.matches)} matches · one band ±${(r.se * 100).toFixed(1)} by match day, ±${(r.seMatch * 100).toFixed(1)} by match · ${r.word}` })),
    { better: 'none', fmt: pts, unit: ' on the over side', axisFmt: (v) => (v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}`) });
  };
  return { html, mount };
}
