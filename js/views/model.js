// Model: are our chances right (said against won), is our number nearer than the bookmakers' (every line read), where
// did the counts land against the line and our number, and did the price move our way after we took it.

import { esc, money, pct, spct, num, isNum, int, ukWhen, ukHM } from '../util.js';
import { section, table, goAttr, verdictPill, signClass, chips, tile } from '../ui.js';
import { agg, group, calibration, shownUp, afterPoints, verdict } from '../metrics.js';
import { compName } from '../data.js';
import * as C from '../charts.js';
import * as Health from './health.js';
import * as Funnel from './funnel2.js';

// corners and cards: our number beside Pinnacle's (board.pinnacle_tracker from Rest's logs/sharp_tracker.csv and the clubs' back-fill;
// the user's yes of 13 Nov 2026 14:34:59, "run our own model mostly to learn and adapt and see how to get closer to Pinnacle"):
// information only, folded. A line a group (a phone's width: never a wide table): how far ours sits from Pinnacle's on average, and
// once settled whose number was nearer the count with one band of luck by match; the national reads a match a line, a tap further.
const PIN_SIDE = { h: 'home', a: 'away', t: 'match', all: 'every side' };
const PIN_ORDER = { h: 0, a: 1, t: 2 };
export function pinnacleCard(P) {
  const G = (P && P.groups) || [];
  if (!G.length) return '';
  const nearerWords = (r) => {
    if (!r.settled || !isNum(r.nearer)) return '<span class="muted">not settled yet</span>';
    const who = Math.abs(r.nearer) < 0.005 ? 'level' : r.nearer < 0 ? 'ours' : 'Pinnacle';   // under 0.005: "level", never "by 0.00"
    const by = who === 'level' ? 'level' : `${who} by ${num(Math.abs(r.nearer), 2)}`;
    const band = isNum(r.band) ? ` ±${num(r.band, 2)}` : '';
    const clear = isNum(r.band) && Math.abs(r.nearer) > 2 * r.band;
    return `${by}${band} <span class="small ${clear ? '' : 'muted'}">${clear ? 'beyond luck' : 'within luck'}</span>`;
  };
  const name = (r) => `${r.group === 'National teams' ? 'National teams' : compName(r.group)} · ${r.stat}, ${PIN_SIDE[r.scope] || r.scope}${r.note ? ' *' : ''}`;
  const groupLine = (r) => `<li><b>${esc(name(r))}</b><br>ours ${isNum(r.gap) ? spct(r.gap) : '–'} against Pinnacle’s · ${int(r.views)} ${r.views === 1 ? 'view' : 'views'}${r.settled ? ` · ${int(r.settled)} settled, nearer: ${nearerWords(r)}` : ` · ${nearerWords(r)}`}</li>`;
  // the national reads, a match and stat a line: each side ours v Pinnacle's (home, away, match), the count once settled
  const M = [];
  const at = {};
  for (const v of P.views || []) {
    const k = `${v.match}|${v.stat}`;
    if (!(k in at)) { at[k] = M.length; M.push({ match: v.match, stat: v.stat, kick: v.kick, read: v.read, sides: [] }); }
    M[at[k]].sides.push(v);
  }
  const side = (v) => `${esc(PIN_SIDE[v.scope] || v.scope)}${isNum(v.line) ? ` ${num(v.line, 1)}` : ''}: ${num(v.ours, 2)} v ${num(v.pinnacle, 2)} (${isNum(v.gap) ? spct(v.gap) : '–'})${isNum(v.actual) ? `, came to ${int(v.actual)}` : ''}`;
  const matchLine = (m) => `<li><b>${esc(m.match)}</b> · ${esc(m.stat)} <span class="muted small">kick-off ${esc(ukWhen(m.kick))} · read ${esc(ukHM(m.read))} UK</span><br>${m.sides.sort((a, b) => (PIN_ORDER[a.scope] ?? 9) - (PIN_ORDER[b.scope] ?? 9)).map(side).join(' · ')}</li>`;
  const views = M.length ? `<details class="fold"><summary class="small">The national reads, a match at a time (${M.length}): ours v Pinnacle’s</summary><ul class="plain lines-text small">${M.map(matchLine).join('')}</ul></details>` : '';
  const note = G.some((r) => r.note) ? `<p class="muted small">* ${esc(G.find((r) => r.note).note)}.</p>` : '';
  return section('Corners and cards: our number against Pinnacle’s', `<ul class="plain lines-text">${G.map(groupLine).join('')}</ul>${note}${views}`,
    { fold: 'model.pinnacle', wide: true, sub: 'Information only: nothing is picked or staked from it. Pinnacle’s number is read through our own count shape, so the two sit on one scale. “Ours +x% against Pinnacle’s”: how far our expected count sits above (+) or below (−) Pinnacle’s, on average. “Nearer”: on the settled ones, whose number was closer to what happened, per count, with one band of luck by match. National teams: each at its newest read before kick-off; the clubs: 17 Oct to 8 Nov, every side.' });
}

// whose level the real counts sit nearer, ours or the book's (Rest's logs/level_who_right.json, the user's "relook all gaps" of
// 31 Oct 2026): a row a league and stat, folded; the cells clear of luck first, the rest one tap further
const LEVEL_STAT = { shots: 'shots', sot: 'on target', fouls: 'fouls', corners: 'corners', offsides: 'offsides', throwins: 'throw-ins', goalkicks: 'goal kicks', tackles: 'tackles' };
export function levelCard(L) {
  const cells = (L && L.cells) || [];
  if (!cells.length) return '';
  const clear = cells.filter((c) => c.clear).sort((a, b) => (a.nearer !== 'ours') - (b.nearer !== 'ours') || String(a.league).localeCompare(String(b.league)));
  const rest = cells.filter((c) => !c.clear);
  const ours = clear.filter((c) => c.nearer === 'ours').length, book = clear.length - ours;
  // the betting verdict first (the orchestrator, 31 Oct 2026: La Liga fouls is "ours nearer" on level, yet the lines it would add
  // lost 12 of 16): Rest's per-cell record on the level rule's settled lines, "sent (unders, unproven): +56% on 40 ..." or "paper: ..."
  const bet = (c) => { const v = String(c.verdict || ''), i = v.indexOf(':'); return { tag: (i < 0 ? v : v.slice(0, i)).trim(), rec: i < 0 ? '' : v.slice(i + 1).trim() }; };
  const sent = cells.filter((c) => bet(c).tag.startsWith('sent'));
  const sentName = (c) => `${compName(c.league)} ${LEVEL_STAT[c.stat] || c.stat}${(/^sent \((\w+)/.exec(bet(c).tag) || [])[1] ? ` ${/^sent \((\w+)/.exec(bet(c).tag)[1]}` : ''}`;
  const tagCell = (c) => { const b = bet(c); return `${b.tag.startsWith('sent') ? '<b class="pos">sent</b>' : b.tag === 'paper' ? 'paper' : b.tag === 'not in the level set' ? '<span class="muted">not in the set</span>' : esc(b.tag || '–')}${b.rec ? `<br><span class="muted small">${esc(b.rec)}</span>` : ''}`; };
  const head = '<thead><tr><th>League</th><th>Stat</th><th>Betting</th><th class="n">Counts / ours</th><th class="n">Book / ours</th><th class="n">Ours − books’, a side</th><th>Nearer</th></tr></thead>';
  const row = (c) => `<tr><td>${esc(compName(c.league))}</td><td>${esc(LEVEL_STAT[c.stat] || c.stat)}</td><td class="small">${tagCell(c)}</td>
    <td class="n">${num(c.actual_vs_ours, 2)} <span class="muted small">±${num(c.se2, 2)}</span></td><td class="n">${num(c.book_vs_ours, 2)}</td><td class="n">${isNum(c.usual_gap_side) ? `${c.usual_gap_side > 0 ? '+' : ''}${num(c.usual_gap_side, 1)} <span class="muted small">${esc(LEVEL_STAT[c.stat] || c.stat)}</span>` : '–'}</td>
    <td>${c.nearer === 'ours' ? 'ours' : 'the book’s'} ${c.clear ? `<b class="${c.nearer === 'ours' ? 'pos' : 'neg'}">clear</b>` : '<span class="muted small">inside luck</span>'}</td></tr>`;
  const tbl = (xs) => `<div class="tbl-wrap"><table class="tbl">${head}<tbody>${xs.map(row).join('')}</tbody></table></div>`;
  return section('Whose level is right', `<p class="small">Betting: the level rule’s own record in the cell (sent, paper, or not in the set). “Counts / ours”: the real counts against our level (1.00 = right on it, with its luck band); “Book / ours”: the bookmakers’ level against ours; “Ours − books’”: our expected count less the books’ for one side, the week’s median (below zero, the books expect more: the gap the relative test takes out). Nearer: whose level the counts sit nearer, and whether that is clear of luck. A nearer level alone is not a bet: a cell is sent only where its picks also won.</p>
    ${clear.length ? tbl(clear) : '<p class="empty">No cell is clear of luck yet.</p>'}
    ${rest.length ? `<details class="fold"><summary>The other ${rest.length} cells, inside luck</summary>${tbl(rest)}</details>` : ''}`,
  { fold: 'model.level', wide: true, sub: `Our level nearer in ${ours} cell${ours === 1 ? '' : 's'}, the book’s in ${book} · sent only where its picks also won: ${sent.length}${sent.length ? ` (${esc(sent.map(sentName).join(', '))})` : ''} <span class="muted">(clear of luck; ${cells.length} cells, a league and stat each${L.made ? `, made ${esc(String(L.made).slice(5, 16))}` : ''})</span>` });
}

// roadmap 13 (ENG-8's monthly report on the board): our chance on football's settled paper picks, each view once, against what
// landed and against the book's own chance, all, by month and by scope; every band clustered by match (scripts/forecast_quality.py)
const pts = (v) => `${v >= 0 ? '+' : '\u2212'}${Math.abs(v * 100).toFixed(1)}`;
export function fqCard(F) {
  if (!F || !F.all) return '';
  const SCOPE = { 'home team': 'Home team', 'away team': 'Away team', 'match total': 'Match total' };
  const line = (r, label) => {
    const z = isNum(r.gap_se) && r.gap_se > 0 ? r.gap / r.gap_se : null;
    const word = r.few ? 'too few' : !isNum(z) ? '' : z <= -2 ? 'we said too much' : z >= 2 ? 'we said too little' : Math.abs(z) >= 1 ? (z < 0 ? 'leaning high' : 'leaning low') : 'about right';
    const zl = isNum(r.dll_se) && r.dll_se > 0 ? r.dll / r.dll_se : null;
    return `<tr><td>${esc(label)}</td><td class="num">${int(r.n)}</td><td class="num">${int(r.matches)}</td><td class="num">${pct(r.ours)}</td><td class="num">${pct(r.landed)}</td>`
      + `<td class="num">${pts(r.gap)}${isNum(r.gap_se) ? ` \u00b1${(r.gap_se * 100).toFixed(1)}` : ''} <span class="muted small">${esc(word)}</span></td>`
      + `<td class="num">${pct(r.book)}</td><td class="num">${isNum(zl) ? `${zl < 0 ? 'ours' : 'the book'}${Math.abs(zl) >= 2 ? '' : ' (inside luck)'}` : '\u2013'}</td>`
      + `<td class="num">${r.calibrated ? int(r.calibrated) : '\u2013'}</td></tr>`;
  };
  const head = '<tr><th></th><th>Picks</th><th>Matches</th><th>We said</th><th>Landed</th><th>Landed \u2212 said (pts) \u00b1 band</th><th>Book said</th><th>Nearer</th><th>H621 picks</th></tr>';
  const rows = [line(F.all, 'All'), ...(F.months || []).map((r) => line(r, r.key)),
    ...(F.scopes || []).map((r) => line(r, SCOPE[r.key] || r.key))];
  return section('Forecast quality, month by month', `<div class="table-wrap"><table class="tbl"><thead>${head}</thead><tbody>${rows.join('')}</tbody></table></div>`,
    { fold: 'model.fq', wide: true, sub: `Football\u2019s settled paper picks, each once. "Landed \u2212 said": what came in less the chance we gave, in points, with its luck band by match; beyond two bands it says too much or too little. "Nearer": whose chance was closer on the log-loss score, ours or the book\u2019s fair one. These are picks chosen 20%+ over the price, which flatters ours against the book: landed v said is the cleaner reading. From ${esc(F.switch || '2026-12-21')} our chance is H621\u2019s calibrated one (last column). Rows under ${int(F.min || 20)} picks: too few.` });
}

// the tab's two views (the user's ask of 12:13 UK, 22 Dec 2026): the model as before, or its health (views/health.js), whole-record
const MODEL_VIEWS = [{ id: 'model', label: 'The model' }, { id: 'health', label: 'Health' },
  { id: 'funnel', label: 'Funnel' }];                                // H674, 25 Dec 2026: views/funnel2.js, a file a sport

export function render(ctx) {
  const { D, S, scope } = ctx;
  const viewChips = chips('modelView', MODEL_VIEWS, S.modelView === 'health' || S.modelView === 'funnel' ? S.modelView : 'model', { small: true });
  if (S.modelView === 'funnel') { const f = Funnel.render(); return { html: `<div class="controls">${viewChips}</div>${f.html}`, mount: f.mount }; }
  if (S.modelView === 'health') { const h = Health.render(ctx); return { html: `<div class="controls">${viewChips}</div>${h.html}`, mount: h.mount }; }
  const rows = scope();
  const g = agg(rows);
  const cal = calibration(rows);
  const share = shownUp(rows);
  const stats = group(rows, 'stat').filter((x) => x.n >= 3 && x.key !== '(not known)');
  const M = D.model || {};

  const controls = `<div class="controls">${viewChips}${chips('sport', [{ id: 'football', label: 'Football' }, { id: 'basketball', label: 'Basketball' }, { id: 'tennis', label: 'Tennis' }], S.sport, { small: true })}</div>`;
  if (!g.n) return { html: controls + '<p class="empty">No settled bets yet in this view: widen the range, take a filter off, or pick another sport.</p>' };
  const head = `${controls}
  <p class="record-line">In this view: ${g.n} settled. We said <b>${pct(g.said)}</b>, <b>${pct(g.wonPct)}</b> won, the prices needed <b>${pct(g.needed)}</b>.
  ${isNum(g.said) && isNum(g.wonPct) ? (g.wonPct >= g.needed ? 'They landed more often than the prices needed.' : 'They landed less often than the prices needed.') : ''}</p>`;

  const calCard = section('Did we say the right chances?', `<div class="chart" id="ch-cal2"></div>`, { sub: 'Bets grouped by the chance we gave them. On the grey line our chance was right; the diamonds are what the prices needed. A dot under the line: we said too much.' });
  const byStat = section('Said, needed and won, by stat', `<div class="chart" id="ch-said"></div>`, { fold: 'model.bystat', wide: true, sub: 'Tap a stat to open its slice.' });

  let shareCard = '';
  if (share.n >= 5) {
    shareCard = section('How much of our gap showed up', `<div class="big-line"><b>${pct(share.share)}</b> <span class="muted">± ${pct(share.se)} on ${share.n} settled stat picks</span></div>
      <p>Of the distance between the bookmaker's number and ours, this much showed up in the counts. 100% means our number was right on average, 0% the bookmaker's; the stakes assume 50%. ${share.share > 0.5 + share.se ? 'More than the stakes assume.' : share.share < 0.5 - share.se ? 'Less than the stakes assume: a reason to pull our chances toward the bookmakers’.' : 'Within reach of what the stakes assume.'}</p>`, { fold: 'model.share', wide: true });
  }

  const after = afterPoints(rows);
  const afterCard = after.length >= 5 ? section('Where the counts landed', `<div class="chart" id="ch-after"></div>
    <p class="muted small">Each settled stat pick. Across: how far past the line we put our number; up: how far past the line the count finished (both in the stat's usual swings). Above zero won. Far to the right and still below zero is where our number was wrong.</p>
    ${table({ id: 't-margin', cols: marginCols(), rows: group(rows.filter((r) => r.settled && r.margin && !['bet builder', 'void'].includes(r.margin)), 'margin'), rowGo: (r) => ({ tab: 'slices', rows: 'margin', cols: 'landed', f: {} }), sort: ctx.sortOf('t-margin') })}`, { fold: 'model.after', wide: true, sub: 'A very close result says little about who was right; far ones say whose number was nearer.' }) : '';

  // the price afterwards, on first showings: the nearest thing to beating the closing price
  const fs = ctx.scope({ set: S.sport === 'football' ? 'first' : S.set }).filter((r) => isNum(r.beat));
  let clvCard = '';
  if (fs.length >= 8) {
    const bandOf = (b) => (b > 0.03 ? 'shortened 3% or more' : b < -0.03 ? 'drifted 3% or more' : 'about the same');
    const gs = ['shortened 3% or more', 'about the same', 'drifted 3% or more'].map((k) => ({ key: k, ...agg(fs.filter((r) => bandOf(r.beat) === k)) }));
    clvCard = section('The price after we took it', `<div class="chart" id="ch-clv"></div>
      ${table({ id: 't-clv', cols: [{ key: 'key', label: 'Later price' }, { key: 'bets', label: 'Picks', num: true, fmt: int }, { key: 'n', label: 'Settled', num: true, fmt: int }, { key: 'wonPct', label: 'Won %', num: true, fmt: (v) => pct(v) }, { key: 'needed', label: 'Needed', num: true, fmt: (v) => pct(v) }, { key: 'ret', label: 'Return', num: true, fmt: (v) => `<span class="${signClass(v)}">${spct(v)}</span>` }], rows: gs })}`,
    { fold: 'model.clv', wide: true, sub: 'First showings against the last price read before kick-off at the same bookmaker. A price that shortens after we take it is the earliest sign a pick was right; it is the last price we happened to read, not a true closing price.' });
    ctx.clvRows = gs;
  }

  // our number against each bookmaker's on every line read (logs/who_forecasts.json)
  const brier = M.who_forecasts?.brier || {};
  // ours against each bookmaker's (the "X against Y" rows compare two bookmakers with each other: not this chart)
  const shortLabel = (k) => k.replace('Pamestoixima', 'Pame').replace('Stoiximan', 'Stoix').replace(' / ', ' · ');   // fits a phone's label column
  const who = Object.entries(brier).filter(([k, v]) => v && isNum(v.gap) && !k.includes(' against ')).map(([k, v]) => ({ label: shortLabel(k), value: v.gap, lo: v.low, hi: v.high, sub: `${esc(k)}: ${int(v.lines)} lines, ${int(v.matches)} matches · ours ${num(v.ours, 4)} against theirs ${num(v.theirs, 4)}` }));
  const whoCard = who.length ? section('Our number against the bookmakers’', `<div class="chart" id="ch-who"></div>`,
    { fold: 'model.who', wide: true, sub: `Every line read and settled (${int(M.who_forecasts?.lines)} lines, ${int(M.who_forecasts?.matches)} matches): our Brier score minus the bookmaker's. Left of zero (green) our chance was nearer what happened; the whisker is its 95% range.` }) : '';

  // the bookmakers' own lines backed blind (ledger/lines_summary.csv)
  const lines = (M.lines || []).filter((x) => x.by === 'bookmaker+stat');
  const linesCard = lines.length ? section('The bookmakers’ own lines, backed blind', table({ id: 't-lines', rows: lines.map((x) => ({ ...x, key: `${x.bookmaker} · ${x.stat}`, v: verdict(x.ret, x.luck, x.n) })), sort: ctx.sortOf('t-lines', { key: 'ret', desc: true }), cols: [
    { key: 'key', label: 'Bookmaker · stat' }, { key: 'n', label: 'Lines', num: true, fmt: int }, { key: 'landed', label: 'Landed', num: true, fmt: (v) => pct(v) },
    { key: 'said', label: 'They said', num: true, fmt: (v) => pct(v) }, { key: 'ours', label: 'We said', num: true, fmt: (v) => pct(v) },
    { key: 'ret', label: 'Return, level', num: true, fmt: (v) => `<span class="${signClass(v)}">${spct(v)}</span>` }, { key: 'luck', label: 'Luck ±', num: true, fmt: (v) => '±' + pct(v) },
    { key: 'v', label: 'Reading', fmt: (v) => verdictPill(v.word), sortVal: (r) => r.v.z ?? -99 }] }),
  { fold: 'model.lines', wide: true, sub: 'Every stat line read at 1.30 to 3.49, at its last price, backed at level stakes: where a bookmaker’s price runs long. The lines of one match win and lose together, so luck is wide.' }) : '';

  // live lines (logs/live_record.json)
  const lr = M.live_record;
  const liveCard = lr ? section('Live lines on paper', `<div class="tiles tiles-3">${['flagged', 'bar', 'tests'].filter((k) => lr[k]).map((k) => `<div class="tile"><div class="tile-label">${k === 'flagged' ? 'Every line flagged' : k === 'bar' ? 'Over the live bar' : 'Half-time tests'}</div><div class="tile-value"><span class="${signClass(lr[k].return)}">${spct(lr[k].return)}</span></div><div class="tile-sub">${int(lr[k].n)} lines · landed ${pct(lr[k].landed)} · we said ${pct(lr[k].said)}</div></div>`).join('')}</div>`,
    { fold: 'model.live', wide: true, sub: `As the night’s live review counted them (${esc(lr.made || '')}). Live suggestions are sent only at 50% and over, in calm games.` }) : '';

  // tennis's real-money gate (logs/tennis_record.json)
  const tr = M.tennis_record?.gate;
  const tennisCard = S.sport === 'tennis' && tr ? section('Tennis: the real-money gate', `<p>Our chance nearer than Superbet's on ${int(tr.ours_nearer)} of ${int(tr.matches)} matches; Brier gap ${num(tr.brier_gap, 4)} (±${num(2 * (tr.se || 0), 4)}). Gate: ${tr.passed ? '<b class="pos">passed</b>' : '<b>not yet</b>'} (the user's bar: 300 matches, beyond luck, picks in profit).</p>`, { fold: 'model.tennis', wide: true }) : '';

  // the top third (the user, 30 Oct 2026: "the top 1/3 of the screen must hold the best, visually scannable info"): won against what the
  // prices needed and what we said, how much of our gap showed up, against how many bookmakers our number is nearer beyond luck;
  // the calibration chart open, every other card folded on every screen, nothing removed
  const nearer = who.filter((x) => isNum(x.hi) && x.hi < 0).length, behind = who.filter((x) => isNum(x.lo) && x.lo > 0).length;
  const tiles = `<div class="tiles tiles-top">
    ${tile({ label: 'Won', value: `<span class="${isNum(g.wonPct) && isNum(g.needed) ? signClass(g.wonPct - g.needed) : ''}">${pct(g.wonPct)}</span>`, sub: `the prices needed ${pct(g.needed)} · we said ${pct(g.said)} · ${g.n} settled` })}
    ${share.n >= 5 ? tile({ label: 'Our gap that showed up', value: pct(share.share), sub: `± ${pct(share.se)} on ${share.n} · the stakes assume 50%` }) : ''}
    ${who.length ? tile({ label: 'Our number against the bookmakers', value: `${nearer} of ${who.length}`, sub: `nearer beyond luck${behind ? ` · ${behind} behind` : ''} (every line read)` }) : ''}
  </div>`;
  const levelWho = S.sport === 'football' ? levelCard((D.feed || {}).level_who) : '';
  const pinWho = S.sport === 'football' ? pinnacleCard((D.feed || {}).pinnacle) : '';   // corners and cards against Pinnacle's (13 Nov 2026)
  const html = head + tiles + calCard + fqCard(D.feed.fq) + byStat + shareCard + clvCard + afterCard + whoCard + levelWho + pinWho + linesCard + liveCard + tennisCard;
  const mount = () => {
    const t = C.tokens();
    const e1 = document.getElementById('ch-cal2');
    if (e1) C.calibrationChart(e1, cal);
    const e2 = document.getElementById('ch-said');
    if (e2 && stats.length) C.groupedBars(e2, stats.map((x) => x.key), [
      { name: 'We said', color: t.s1, data: stats.map((x) => x.said) },
      { name: 'Prices needed', color: t.muted, data: stats.map((x) => x.needed) },
      { name: 'Won', color: t.s3, data: stats.map((x) => x.wonPct) },
    ], { onClick: (p) => ctx.go({ tab: 'slices', f: { stat: [p.name] }, rows: 'side', cols: 'book' }) });
    const e3 = document.getElementById('ch-after');
    if (e3) C.scatter(e3, after.map((p) => ({ x: p.x, y: p.y, color: p.r.w ? t.good : t.bad, r: p.r,
      tip: `<b>${esc(p.r.bet)}</b><div style="color:${t.muted};font-size:11px">${esc(p.r.match)} · we expected ${num(p.r.expected, 1)}, they priced ${num(p.r.theirs, 1)}, it came to ${esc(p.r.actual)} · ${esc(p.r.status)}</div>` })),
    { xName: 'our number past the line (swings)', yName: 'the count past the line', onClick: (p) => ctx.bet(p.r.id) });
    const e4 = document.getElementById('ch-who');
    if (e4) C.dotWhisker(e4, who.sort((a, b) => a.value - b.value));
    const e5 = document.getElementById('ch-clv');
    if (e5 && ctx.clvRows) C.bars(e5, ctx.clvRows.map((x) => ({ label: x.key, value: x.bets, color: x.key.startsWith('short') ? t.good : x.key.startsWith('drift') ? t.bad : t.muted, sub: `${x.n} settled · return ${spct(x.ret)}` })), { fmt: C.FMT.n, signed: false, height: 150 });
  };
  return { html, mount };
}

function marginCols() {
  return [
    { key: 'key', label: 'How close' }, { key: 'n', label: 'Settled', num: true, fmt: int }, { key: 'wonPct', label: 'Won %', num: true, fmt: (v) => pct(v) },
    { key: 'needed', label: 'Needed', num: true, fmt: (v) => pct(v) }, { key: 'said', label: 'We said', num: true, fmt: (v) => pct(v) },
    { key: 'ret', label: 'Return', num: true, fmt: (v) => `<span class="${signClass(v)}">${spct(v)}</span>` },
  ];
}
