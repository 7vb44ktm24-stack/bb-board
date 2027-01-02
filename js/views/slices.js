// Slices: any cut against any other. A heatmap of the two (tap a square for its bets), the rows ranked with their luck
// bands, and the table behind them. Presets for the questions asked most.

import { esc, money, pct, spct, isNum, recHtml } from '../util.js';
import { section, table, cutCols, STAKED_HEAD, EVEN_NOTE, goAttr, select, chips, betLine, verdictPill, signClass, tile } from '../ui.js';
import { group, cross, metricOf, agg, floorFlag, cutLabel, eraNotes, onePerMatch, valuesOf, sameName, headFigure, headWords, isSingle, sameBetOnce, atLevel } from '../metrics.js';
import { h534For, DIMS, DIM, METRICS, SETS, VIEW, setRows, recordView, notOneSource, isHomeId, HOME_LABEL, isLiveSet, NEVER_SUMMED, mainSetOf, sentSetOf } from '../state.js';
import { compName } from '../data.js';
import * as C from '../charts.js';
import { outletsBrief } from './lines.js';
import { sportChips, allSportsView } from './allsports.js';

const PRESETS = [
  { label: 'Stat × direction', rows: 'stat', cols: 'side' },
  { label: 'Stat × bookmaker', rows: 'stat', cols: 'book' },
  { label: 'Bookmaker × league', rows: 'book', cols: 'comp' },
  { label: 'League × stat', rows: 'comp', cols: 'stat' },
  { label: 'Overlay × price', rows: 'eband', cols: 'pband' },
  { label: 'Home, away, total × overlay', rows: 'scope', cols: 'eband' },   // H621's cut (18 Dec 2026): pair it with "Return minus promise"
  { label: 'Score × stat', rows: 'score', cols: 'stat' },
  { label: 'Shown before kick-off', rows: 'lead', cols: 'book' },
  // the player lines of every sport with them (the user, 17 Nov 2026), the same as Results' cuts (18 Nov 2026); tennis's player is
  // its Team cut, labelled Player (cutLabel), so no second, empty Player preset there
  { label: 'Player', rows: 'player', cols: 'stat', sports: ['football', 'basketball', 'nhl', 'nfl', 'amfootball'] },
  { label: 'Player’s team', rows: 'pteam', cols: 'stat', sports: ['football', 'basketball', 'nhl', 'nfl', 'amfootball'] },
  { label: 'Team', rows: 'teams', cols: 'stat' },                    // team and match picks by team (17 Nov 2026)
  { label: 'Pick type × stat', rows: 'ptype', cols: 'stat', sports: ['football', 'basketball', 'nhl', 'nfl', 'amfootball'] },   // team v player picks (18 Nov 2026)
  // tennis's own (the user, 18 Nov 2026 21:28: "can't find the tennis surface")
  { label: 'Surface × stat', rows: 'venue', cols: 'stat', sports: ['tennis'] },
  { label: 'Level × stat', rows: 'tourney', cols: 'stat', sports: ['tennis'] },
  { label: 'Round × stat', rows: 'round', cols: 'stat', sports: ['tennis'] },
  { label: 'Kick-off time × day', rows: 'hour', cols: 'dow' },
  { label: 'Where it landed', rows: 'margin', cols: 'landed' },
];

const ALL = 'All';               // the totals' row and column (the user's ask of 19 Oct 2026)
const fmtFor = (m, units = false) => (m === 'profit' ? (units ? C.FMT.u : C.FMT.gbp) : m === 'n' ? C.FMT.n : m === 'z' ? C.FMT.x : m === 'edge' || m === 'calib' || m === 'promise' ? C.FMT.pp : C.FMT.pct);
const nameOf = (dim, k) => (dim === 'comp' ? compName(k) : k);

// cuts a bet builder has no part in (it has no one stat, side or margin): builders left out of them, and said so
const STAT_DIMS = new Set(['stat', 'side', 'statSide', 'scope', 'margin', 'landed', 'nearer', 'player', 'pteam', 'ptype', 'scopeSide', 'compStat']);
const isBuilder = (r) => /builder/.test(r.kind || '') || r.stat === 'bet builder';

// the ONE number (the user, 15 Dec 2026 11:41-11:42, DECISIONS 9755fafa; it was H481's paper set with the sent and real-money records
// and their gaps, 4 Dec 2026): this cut's headline, the same number as the cards' (fm/track_record.py One) and the One view's: the sport's
// main set (football's paper account, every other sport's All Paper, counted as Results counts a group: each set's one pick per stat and
// match, then the same bet once), settled, level stakes, the band by match; beside it only the picks sent to you (none for football),
// under the same filters and range (a league's code and our stat key made one name: metrics.sameName); a view that is another cut says so
export function headLine(ctx, metric) {
  const { S, D } = ctx;
  const H = D && D.feed && D.feed.heads;
  if (!H || S.allSports) return '';
  const sport = S.sport;
  const norm = (k, v) => sameName(H, sport, k, v);
  const hit = (r, k, v) => valuesOf(r, k).some((x) => v.some((y) => norm(k, y) === norm(k, x)));
  const keep = (r) => Object.entries(S.f).every(([k, v]) => !v.length || hit(r, k, v)) && Object.entries(S.x || {}).every(([k, v]) => !v.length || !hit(r, k, v));
  const rowsOf = (id) => {
    const rs = onePerMatch(D.bets.filter((r) => setRows(r, sport, id) && ctx.inRange(r.day) && isSingle(r)), { live: isLiveSet, skip: (s) => NEVER_SUMMED.has(s), by: 'stat' });
    return (isHomeId(id) ? sameBetOnce(rs, { live: isLiveSet }) : rs).filter(keep);
  };
  const head = mainSetOf(sport), sent = sentSetOf(sport);
  // a group (Real / Paper / Kept back) by its chip's name on Results, "All Paper 📄", never its id "g-paper" (the user, 13 Dec 2026)
  const label = (id) => (isHomeId(id) ? `All ${HOME_LABEL[id.slice(2)]}` : ((SETS[sport] || []).find((x) => x.id === id) || {}).label || id);
  const h = headFigure(rowsOf(head));
  const parts = [`<b>Headline</b>, ${esc(label(head))} (one pick per stat and match, each bet once, settled, level stakes; the cards’ and the One view’s number): ${recHtml(headWords(h))}`];
  if (sent) {
    const b = headFigure(rowsOf(sent));
    if (b.n) parts.push(`Sent to you ${recHtml(headWords(b))}`);
  }
  const vw = recordView(S.one, S.tab);
  const off = [S.set !== head ? label(S.set) : '', vw !== 'stat' ? VIEW[vw].word : '',
    metric !== 'level' ? String((METRICS.find((m) => m.id === metric) || {}).label || metric).toLowerCase() : ''].filter(Boolean);
  if (off.length) parts.push(`this view (${esc(off.join(', '))}) is another cut, not the headline`);
  return `<p class="record-line small head-line">${parts.join(' · ')}</p>`;
}

export function render(ctx) {
  const { S, scope } = ctx;
  const units = isHomeId(S.set);                                // a group's record is in units at the three sizes, never pounds
  const ucol = units ? { cur: '', unit: ' u' } : {};
  const rowsDim = DIM[S.rows] ? S.rows : 'stat';
  const colsDim = S.cols === 'none' || !DIM[S.cols] ? 'none' : S.cols;
  const every = scope();
  const statCut = STAT_DIMS.has(rowsDim) || STAT_DIMS.has(colsDim);
  const rows = statCut ? every.filter((r) => !isBuilder(r)) : every;
  const builders = statCut ? every.filter((r) => isBuilder(r) && r.settled).length : 0;
  const metric = METRICS.some((m) => m.id === S.metric) ? S.metric : 'level';   // level by default (the user, 23 Nov 2026 11:40)
  const min = S.min || 5;
  const dimOpts = DIMS.map((d) => ({ id: d.id, label: d.label }));

  if (S.allSports) {                                             // every sport side by side, never added together (29 Oct 2026)
    return { html: `<div class="controls">${sportChips(S)}</div><div class="controls controls-grid">${select('rows', dimOpts, rowsDim, 'Rows')}</div>`
      + allSportsView(ctx, { dim: rowsDim, title: `Each sport by ${DIM[rowsDim].label.toLowerCase()}`,
        sub: 'Each sport’s headline set in this range, cut the same way: each with its own total row, never added to another sport. Pick one sport for the cross table; the filters are off here, since each sport cuts its own way.' }) };
  }
  const presets = `<div class="presets">${PRESETS.filter((p) => !p.sports || p.sports.includes(S.sport)).map((p) => `<button type="button" class="chip${p.rows === rowsDim && p.cols === colsDim ? ' on' : ''}" ${goAttr({ rows: p.rows, cols: p.cols, keep: true })}>${esc(cutLabel(p.rows, S.sport, p.label))}</button>`).join('')}</div>`;
  const controls = `<div class="controls">${sportChips(S)}</div><div class="controls controls-grid">
    ${select('rows', dimOpts, rowsDim, 'Rows')}
    ${select('cols', [{ id: 'none', label: 'Nothing (one cut)' }, ...dimOpts], colsDim, 'Across')}
    ${select('metric', METRICS.map((m) => ({ id: m.id, label: m.label })), metric, 'Show')}
    <div class="sel"><span>At least</span>${chips('min', [1, 5, 10, 20].map((n) => ({ id: n, label: `${n} bet${n > 1 ? 's' : ''}` })), min, { small: true })}</div>
  </div>`;

  const g = agg(rows);
  const groups = floorFlag(group(rows, rowsDim), rowsDim);           // a player's cut: "too few" under 30 settled (17 Nov 2026)
  if (rowsDim === 'method') eraNotes(groups, ctx.D?.feed?.change_effects, S.sport);   // each era's change and end (3 Dec 2026)
  // the tiles, the reading and the luck bars follow the Show choice (the user, 15 Dec 2026 14:19, "Follow the Show choice"): at level stakes
  // each slice's level return and its band by match (metrics.headFigure: the cards' and the headline's number, one measure everywhere);
  // any other choice the return as staked, as before (a group's ½, 1 and 2 units). The heatmap keeps its own
  const lvl = metric === 'level';
  const shown = (x) => (lvl ? atLevel(x) : x);
  const seen = lvl ? floorFlag(groups.map(shown), rowsDim) : groups;   // a player's cut: "too few" under 30 still
  const gv = shown({ ...g, rows });
  const ranked = seen.filter((x) => x.n >= min && isNum(x.ret));
  // the highest and lowest in luck bands among the slices that have one: a player's or club's cut under 30 settled reads "too few" and has
  // none, and with all of them so the first row stood there as the highest (28 Dec 2026: Olympiacos +18% beside Besiktas +52%)
  const banded = ranked.filter((x) => isNum(x.z));
  const top = [...banded].sort((a, b) => b.z - a.z)[0];
  const bottom = [...banded].sort((a, b) => a.z - b.z)[0];
  const too = (x) => (lvl ? ` (${spct(x.retStaked)} as staked)` : '');            // the return as staked beside the same-size one (the Orchestrator, 28 Dec 2026)
  const reading = banded.length >= 2 ? `<p class="reading">Highest in luck bands${lvl ? ', every bet the same size' : ''}: <button class="link" ${goAttr({ f: { [rowsDim]: [top.key] }, keep: true })}>${esc(nameOf(rowsDim, top.key))}</button> ${spct(top.ret)} on ${top.n}${too(top)} ${verdictPill(top.verdict, top.more)};
    lowest: <button class="link" ${goAttr({ f: { [rowsDim]: [bottom.key] }, keep: true })}>${esc(nameOf(rowsDim, bottom.key))}</button> ${spct(bottom.ret)} on ${bottom.n}${too(bottom)} ${verdictPill(bottom.verdict, bottom.more)}. A slice inside its luck band is not a result yet.</p>` : '';

  const heat = colsDim !== 'none' ? section(`${DIM[rowsDim].label} × ${DIM[colsDim].label}`, `<div class="chart" id="ch-heat"></div>
    <p class="muted small">Each square: ${esc(METRICS.find((m) => m.id === metric).label.toLowerCase())}, the number of settled bets under it. Squares with fewer than ${min} settled are left pale. Tap one for its bets.</p>`, { fold: 'slices.heat', wide: true }) : '';
  const bars = section(`${DIM[rowsDim].label}: return with its luck band`, `${h534For(S.set) ? `<p class="small muted h534">⚠️ ${esc(h534For(S.set))}.</p>` : ''}${reading}<div class="chart" id="ch-luck"></div>
    <p class="muted small">The bar is the return ${lvl ? 'with every bet the same size (the cards’ number), the whisker its band by match; the return as staked stands beside it in the table below' : 'as staked; the whisker one band of what luck alone would do'}. Pale bars are still inside their band. Tap a bar to filter to it.</p>`);
  // the table's Return, Luck and Reading at equal stakes, as the headline above it (the user, 27 Dec 2026 11:48: "switch the Return column
  // to equal stakes": Real Madrid stood +25% at the top and +27% here), the return as staked beside it; that one alone where Show asks
  // for it. Staked and Profit stay the money put on
  const asStaked = metric === 'ret';
  const tRows = asStaked ? groups : floorFlag(groups.map(atLevel), rowsDim), tFoot = asStaked ? g : atLevel({ ...g, rows });
  const tbl = section(`${DIM[rowsDim].label}: the numbers`, table({ id: 't-cut', cols: cutCols(DIM[rowsDim].label, { ...ucol, dim: rowsDim, even: !asStaked, ret: STAKED_HEAD }), rows: tRows, rowGo: (r) => ({ f: { [rowsDim]: [r.key] }, keep: true }), sort: ctx.sortOf('t-cut'),
    foot: groups.length > 1 ? { ...tFoot, key: ALL } : null }) + (asStaked ? '' : EVEN_NOTE), { fold: 'slices.table', wide: true });

  // the top third (the user, 30 Oct 2026: "the top 1/3 of the screen must hold the best, visually scannable info"): the slice highest
  // and lowest in luck bands and the whole view; the cut's controls under them, the luck chart open, the tables folded
  const same = (x) => (lvl && isNum(x.ret) ? `<br>every bet the same size · ${spct(x.retStaked)} as staked` : '');
  const tiles = `<div class="tiles tiles-top">
    ${top ? tile({ label: `Highest: ${nameOf(rowsDim, top.key)}`, value: `<span class="${signClass(top.ret)}">${spct(top.ret)}</span>`, sub: `${top.n} settled · ±${pct(top.luck)} ${verdictPill(top.verdict, top.more)}${same(top)}`, go: { f: { [rowsDim]: [top.key] }, keep: true } }) : ''}
    ${bottom && bottom !== top ? tile({ label: `Lowest: ${nameOf(rowsDim, bottom.key)}`, value: `<span class="${signClass(bottom.ret)}">${spct(bottom.ret)}</span>`, sub: `${bottom.n} settled · ±${pct(bottom.luck)} ${verdictPill(bottom.verdict, bottom.more)}${same(bottom)}`, go: { f: { [rowsDim]: [bottom.key] }, keep: true } }) : ''}
    ${tile({ label: 'This view', value: `<span class="${signClass(gv.ret)}">${g.n ? spct(gv.ret) : '–'}</span>`, sub: `${gv.n} settled · ±${pct(gv.luck)} · ${groups.length} ${esc(DIM[rowsDim].label.toLowerCase())} slices${same(gv)}` })}
  </div>`;
  const html = notOneSource(recordView(S.one, S.tab)) + headLine(ctx, metric) + tiles + `<p class="record-line small">${g.n} settled in this view. ${S.sport === 'football' ? '' : `<b>${esc(S.sport)}</b>. `}Filters and range apply to every slice.${builders ? ` ${builders} settled bet builder${builders > 1 ? 's' : ''} left out of this cut (no one stat or side): <button class="link" ${goAttr({ rows: 'kind', cols: 'none', keep: true })}>see Kind of bet</button>.` : ''}</p>` + presets + controls + heat + bars + tbl
    + (S.sport === 'football' ? outletsBrief(ctx.D.feed.lines?.outlets) : '');      // the bookmakers we do not place at (26 Oct 2026)
  const mount = () => {
    const el = document.getElementById('ch-heat');
    if (el) {
      const x = cross(rows, rowsDim, colsDim);
      const cell = (c, more) => ({ value: metricOf(c, metric), n: c.n, ret: c.ret, luck: c.luck, verdict: c.verdict, rows: c.rows, ...more });
      const cells = x.cells.map((c) => cell(c, { x: nameOf(colsDim, String(c.b)), y: nameOf(rowsDim, String(c.a)), rawX: c.b, rawY: c.a }));
      // the totals: each row's whole in a last column, each column's in a last row, everything in the corner
      cells.push(...x.rowTotals.map((r) => cell(r, { x: ALL, y: nameOf(rowsDim, String(r.key)), rawX: null, rawY: r.key, total: 'row' })),
        ...group(rows, colsDim).map((c) => cell(c, { x: nameOf(colsDim, String(c.key)), y: ALL, rawX: c.key, rawY: null, total: 'col' })),
        cell({ ...g, rows }, { x: ALL, y: ALL, rawX: null, rawY: null, total: 'all' }));
      C.heatmap(el, [...x.colsKeys.map((k) => nameOf(colsDim, String(k))), ALL], [...x.rowsKeys.map((k) => nameOf(rowsDim, String(k))), ALL], cells,
        { fmt: fmtFor(metric, units), metric, min, onClick: (c) => openCell(ctx, rowsDim, colsDim, c) });
    }
    const lb = document.getElementById('ch-luck');
    if (lb) C.luckBars(lb, ranked.map((x) => ({ label: nameOf(rowsDim, x.key), value: x.ret, luck: x.luck, n: x.n, verdict: x.verdict, key: x.key })),
      { onClick: (r) => ctx.go({ f: { [rowsDim]: [r.key] }, keep: true }) });
  };
  return { html, mount };
}

function openCell(ctx, a, b, c) {
  const units = isHomeId(ctx.S.set);                            // a group's record is in units at the three sizes, never pounds
  const cash = (v, dp = 0, sign = true) => (units ? `${money(v, '', dp, sign)} u` : money(v, '£', dp, sign));
  const list = (c.rows || []).slice().sort((x, y) => (y.kickAt || 0) - (x.kickAt || 0));
  const g = agg(list);
  const ya = c.rawY == null ? ALL : nameOf(a, c.rawY), xb = c.rawX == null ? ALL : nameOf(b, c.rawX);     // a total: one cut, or none
  const f = { ...(c.rawY == null ? {} : { [a]: [c.rawY] }), ...(c.rawX == null ? {} : { [b]: [c.rawX] }) };
  const body = `<p>${esc(DIM[a].label)} <b>${esc(ya)}</b> · ${esc(DIM[b].label)} <b>${esc(xb)}</b></p>
    <p class="record-line">${g.n ? `<b class="${signClass(g.profit)}">${cash(g.profit)}</b> on ${cash(g.staked, 0, false)} (${spct(g.ret)}, luck ±${pct(g.luck)}) ${verdictPill(g.verdict, g.more)} · ${g.won} of ${g.n} won` : 'Nothing settled.'}${g.open ? ` · ${g.open} open` : ''}</p>
    ${Object.keys(f).length ? `<div class="sheet-actions"><button type="button" class="btn" ${goAttr({ f, keep: true })}>Filter the board to this</button></div>` : ''}
    <div class="lines">${list.map((r) => betLine(r)).join('')}</div>`;
  ctx.sheet(`${ya} · ${xb}`, body);
}
