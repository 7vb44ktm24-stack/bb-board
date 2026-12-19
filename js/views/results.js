// Results: one set of bets at a time (the paper account first, with first and last shown beside it), its running profit
// and fall from the top, a calendar of days, profit by day / week / month, the sets and the sports side by side, and
// every bet behind the figures.

import { esc, money, pct, spct, pp, odds, int, isNum, num, dayLabel, md, ukDay, ukHM, ukStamp, heldWords } from '../util.js';
import { calGap } from '../undertest.js';
import { tile, recordLine, verdictPill, signClass, section, goAttr, chips, table, cutCols, bookChip, statusTag } from '../ui.js';
import { agg, group, byPeriod, running, byDay, streak, floorFlag } from '../metrics.js';
import * as M from '../metrics.js';
import { h534For, SETS, SPORTS, NEVER_SUMMED, isLiveSet, VIEW, viewOf, recordView, notOneSource, HOMES, HOME_IDS, HOME_LABEL, homeOf, isViewSet, isHomeId, homeDef, sized } from '../state.js';
import { compName } from '../data.js';
import * as C from '../charts.js';
import { outlookCard } from './lab.js';
import { outletsBrief } from './lines.js';
import { sportChips, sportsTiles, allSportsView } from './allsports.js';
import { nhlView } from './viewscore.js';
import { bestRows, verdictWord } from '../best.js';
import { provenCard } from '../proven.js';

// method changes and their effect (the user, 30 Oct 2026: "need to see effects of overlay rescoring; if better ok, just need to
// be sure"): Rest's logs/change_effects.csv through fm/change_effects.py (the feed's `change_effects`), folded behind its count;
// each change at its newest checkpoint, old against new on the same settled lines, better or worse only beyond two luck bands
const CE_CLASS = { better: 'v-bet', worse: 'v-stop' };
function ceFig(measure, x) {
  if (!isNum(x)) return '–';
  return measure === 'return' ? spct(x) : measure === 'picks' ? String(Math.round(x)) : num(x, 3);
}
function ceMeasure(c) {
  if (c.measure !== 'overall') return c.measure;
  return !c.metric || /profit|return|staked/i.test(c.metric) ? 'return' : 'accuracy';
}
export function changesCard(CE) {
  const ce = CE || {};
  const list = ce.changes || [];
  const body = list.length ? `<div class="lines">${list.map((c) => {
    const m = ceMeasure(c);
    const rows = (c.rows || []).filter((r) => r.band || r.measure);
    return `<details class="early-line"><summary class="bet-line"><span class="bl-main"><span class="bl-bet"><span class="vchip ${CE_CLASS[c.verdict] || 'v-paper'}">${esc(c.verdict)}</span>${esc(c.change)}</span>
        <span class="bl-match muted">${esc(c.changed_on)} · ${esc([c.sport, c.scope, c.side && c.side !== 'all' ? c.side : ''].filter(Boolean).join(', '))} · ${esc(c.checkpoint)}${c.held ? `, ${esc(c.held)}` : ''}</span></span>
        <span class="bl-side small">${ceFig(m, c.old)} → <b>${ceFig(m, c.new)}</b>${isNum(c.luck) ? ` <span class="muted">±${ceFig(m, c.luck).replace('+', '')}</span>` : ''}</span></summary>
      <p class="small">${esc(c.metric || m)}: ${ceFig(m, c.old)} before, ${ceFig(m, c.new)} after${isNum(c.luck) ? ` (luck ±${ceFig(m, c.luck).replace('+', '')} on the difference)` : ''}${isNum(c.n_new) ? `, ${int(c.n_new)} settled` : ''}${c.lines_from ? `; lines ${esc(c.lines_from)} to ${esc(c.lines_to)}` : ''}.${c.note ? ` ${esc(c.note)}` : ''}</p>
      ${rows.length ? `<ul class="plain small">${rows.map((r) => `<li><b>${esc(r.measure)}</b>${r.band && r.band !== 'all' ? ` ${esc(r.band)}` : ''}${r.side && r.side !== 'all' ? ` (${esc(r.side)})` : ''}: ${ceFig(r.measure, r.old)} → ${ceFig(r.measure, r.new)}${isNum(r.luck) ? ` ±${ceFig(r.measure, r.luck).replace('+', '')}` : ''}${isNum(r.n_new) ? `, ${int(r.n_new)}` : ''}${r.verdict ? ` · ${esc(r.verdict)}` : ''}</li>`).join('')}</ul>` : ''}
    </details>`;
  }).join('')}</div>` : `<p class="empty">Nothing measured yet: ${esc(ce.line || 'first results from Rest on Sat 31 Oct')}.</p>`;
  return section(`Method changes: their effect (${ce.line || 'first results from Rest on Sat 31 Oct'})`, body, {
    fold: 'results.changes', wide: true, id: 'changes',
    sub: 'Every method change since 16 Oct that moved overlays, old against new on the same settled lines, at its newest check (first, 2 weeks, 4 weeks). Better or worse only beyond two luck bands of the difference; under 30 settled is too early.' });
}

// the review tables' cuts, the same in every sport (eband2: the finer overlay bands, worked out from each bet's own overlay)
export const REVIEW_CUTS = [
  { id: 'eband2', label: 'Overlay', head: 'Overlay band' },
  { id: 'pband', label: 'Price', head: 'Price band' },
  // the 1-3 tier (REGISTER row 30, the user's pick 11 Dec 2026 08:29: the full suite of cuts): data.js's score from each row's tier;
  // offered where a row carries one (reviewCuts)
  { id: 'score', label: 'Tier', head: 'Tier (●●● = 1)' },
  { id: 'side', label: 'Over/under', head: 'Over or under' },
  { id: 'stat', label: 'Stat', head: 'Stat or market' },
  { id: 'book', label: 'Book', head: 'Bookmaker' },        // short: the chips fit a phone's width
  { id: 'comp', label: 'League', head: 'League' },         // the extra leagues side by side (30 Oct 2026)
  { id: 'ctype', label: 'Type', head: 'Competition type' },   // H464: a record per type (league, domestic cup, european cup, internationals)
  { id: 'country', label: 'Country', head: 'Country' },      // H464: a record per country
  // the user's "cut by" of 4 Nov 2026: a stat and its side together, whose count, the kick-off slot (UK) and tennis's round group
  { id: 'statSide', label: 'Stat + side', head: 'Stat and side' },
  { id: 'scope', label: 'Whose count', head: 'Home, away or the match' },
  { id: 'hour', label: 'Kick-off', head: 'Kick-off (UK)' },
  // the time cuts (H472, the user, 3 Dec 2026, through the Orchestrator), each pick under its match day, in time order
  { id: 'month', label: 'Month', head: 'Month (each pick under its match day)' },
  { id: 'quarter', label: 'Quarter', head: 'Quarter (each pick under its match day)' },
  { id: 'year', label: 'Year', head: 'Year (each pick under its match day)' },
  { id: 'round', label: 'Round', head: 'Round (Qualifying, Early: rounds 1-2, Middle: 3 to the quarter-finals, Late)', sports: ['tennis'], when: true },
  // where we do best (the user, 18 Nov 2026 07:28; H332): the court, indoor or out ("Surface": the user's word, 21:28)
  { id: 'venue', label: 'Surface', head: 'Surface (hard, hard indoor, clay, grass)', sports: ['tennis'], when: true },
  { id: 'tourney', label: 'Level', head: 'Tournament level (the men’s 500 and 250 are one level)', sports: ['tennis'], when: true },
  // each player, and each player's team, of the player lines (the user, 17 Nov 2026: "cut for players names and their teams"); the
  // same in every sport with player lines (18 Nov 2026), offered where the view holds player lines (M.offered)
  { id: 'player', label: 'Player', head: 'Player (a verdict from 30 settled)', sports: ['football', 'basketball', 'nhl', 'nfl', 'amfootball'], when: true },
  { id: 'pteam', label: 'Player’s team', head: 'The player’s team (a verdict from 30 settled)', sports: ['football', 'basketball', 'nhl', 'nfl', 'amfootball'], when: true },
  // which teams we do better on (the user, 17 Nov 2026): a team line under its team, a match total under both its teams; tennis's
  // is its Player cut (a player line under its player, a match total under both players: M.cutLabel)
  { id: 'teams', label: 'Team', head: 'Team: its own lines and its matches’ totals, so a total shows under both (a verdict from 30 settled)' },
  // team or match picks v player picks (the user, 18 Nov 2026 21:31), where the view holds both
  { id: 'ptype', label: 'Pick type', head: 'Team or match picks v player picks', sports: ['football', 'basketball', 'nhl', 'nfl', 'amfootball'], when: true },
];
// the review tables' cuts for this sport and these rows: M.offered's, and the tier only where a row carries one (a sport whose record
// has no tier yet shows no Tier chip: every row 'not scored')
export const reviewCuts = (sport, rows) => M.offered(REVIEW_CUTS, sport, rows).filter((c) => c.id !== 'score' || rows.some((r) => r.score && r.score !== 'not scored'));
const SPORT_FIRST = { tennis: ['round', 'venue', 'tourney', 'teams'] };   // a sport's own cuts at the front of its chips (phone width)
const TENNIS_TEAMS_HEAD = 'Player: his own lines and his matches’ totals, so a total shows under both players (a verdict from 30 settled)';
const PLAYER_SPORTS = new Set(['football', 'basketball', 'nhl', 'nfl', 'amfootball']);

// the NHL pilot before its first pick (feed.nhl_status, board.nhl_status): what has settled, and each bookmaker's Brier score,
// ours against its own (lower is better), so the forecast can be judged before any pick is
// Real v paper (the Orchestrator's panel 1, Mon 14 Dec 2026, the user's "make plan for all chats and execute"): football's real-money
// plan (the set placeable, every part, as this tab counts it) against paper (the set paper) from match day 1 Nov, a row a Monday-to-
// Sunday week and the total, each the staked return ± luck alone (metrics.agg); beside, the plan's picks shown under 2 h before
// kick-off v 2 h+ (the row's lead band, data.js leadBand: the Lead cut's own line; H580) and its gap singles v the rest (board.py plan_sources, H580's source; H583). No
// verdict: H580 and H583 are read forward on their own. Display only.
export const RP_FROM = '2026-11-01';
export const RP_LATE = 'under 2 hours';                             // data.js leadBand's first band: H580's late line (under 120 minutes)
export function realPaperRows(bets) {
  const fb = (bets || []).filter((r) => r.sport === 'football' && r.day && r.day >= RP_FROM);
  const plan = fb.filter((r) => r.set === 'placeable'), paper = fb.filter((r) => r.set === 'paper');
  const cut = (P, Q, week) => {
    const late = P.filter((r) => r.lead === RP_LATE), early = P.filter((r) => r.lead && r.lead !== RP_LATE);
    const p = agg(P), q = agg(Q);
    return { week, plan: p, paper: q, gap: isNum(p.ret) && isNum(q.ret) ? p.ret - q.ret : null, late: agg(late), early: agg(early),
      gapSingles: agg(P.filter((r) => r.src === 'gap single')), rest: agg(P.filter((r) => r.src && r.src !== 'gap single')) };
  };
  const weeks = [...new Set([...plan, ...paper].map((r) => r.week).filter(Boolean))].sort();
  const rows = weeks.map((w) => cut(plan.filter((r) => r.week === w), paper.filter((r) => r.week === w), w)).filter((x) => x.plan.n || x.paper.n);
  return { rows, total: cut(plan, paper, null) };
}
const rpCell = (g) => (g && g.n ? `<span class="${signClass(g.ret)}">${spct(g.ret)}</span> <span class="muted small">±${pct(g.luck)} · ${int(g.n)}</span>` : '<span class="muted">–</span>');
export function realPaperCard(bets, sport) {
  if (sport !== 'football') return '';
  const { rows, total } = realPaperRows(bets);
  if (!total.plan.n && !total.paper.n) return '';
  const col = (key, label, f) => ({ key, label, fmt: (v, r) => f(r) });
  const cols = [
    col('week', 'Week from', (r) => (r.week ? esc(dayLabel(r.week < RP_FROM ? RP_FROM : r.week, false)) : '<b>Since 1 Nov</b>')),
    col('plan', 'Plan', (r) => rpCell(r.plan)), col('paper', 'Paper', (r) => rpCell(r.paper)),
    col('gap', 'Plan − paper', (r) => (isNum(r.gap) ? `<b class="${signClass(r.gap)}">${spct(r.gap)}</b>` : '<span class="muted">–</span>')),
    col('late', 'Plan, under 2 h', (r) => rpCell(r.late)), col('early', 'Plan, 2 h+', (r) => rpCell(r.early)),
    col('gs', 'Plan, gap singles', (r) => rpCell(r.gapSingles)), col('rest', 'Plan, the rest', (r) => rpCell(r.rest)),
  ];
  const body = table({ id: 't-realpaper', cols, rows: [...rows].reverse().concat([total]), max: 60, dense: true })
    + '<p class="muted small">Each cell: the staked return, ± what luck alone would do at that size, · settled picks. The plan is the real-money plan as placed after the day’s and the books’ caps (“As placeable”), every part; paper is the paper account. Most plan picks are paper picks too, so plan − paper carries no band. Under 2 h: shown less than 2 hours before kick-off (H580’s line). Gap singles: the plan’s picks that were line-gap singles (H580’s source; H583 tests a new rule for them). No verdict here: H580 and H583 are read forward on their own.</p>';
  return section('Real v paper, week by week', body, { wide: true, fold: 'results.realpaper', id: 'realpaper',
    sub: 'Football’s real-money plan against paper from 1 Nov, the newest week first: does the gap close or grow? Display only.' });
}

// Calibration (the Orchestrator's panel 2, Mon 14 Dec 2026, DECISIONS 0e0aa07f; the method of D:/football_work/_diag/calib_audit/
// calib.py): the sport's paper set(s), each pick once (the match and day, stat, scope, team, side; the first shown), no builders,
// settled with our chance; a row a stat x who (a player, or a team or the match: calWho, calib.py's two) x side with CAL_MIN+ picks: we said (our chance as shown), won, the book
// (1/price), won - said ± band and z, the band and the flag undertest.calGap's (the wider of the spread by match and luck alone
// at our chances; off = 10+ matches, 5+ points and 2 bands). Over-promising first. Computed from each build's feed; display only.
export const CAL_SETS = { football: ['paper'], basketball: ['paper', 'leaguepaper'], nhl: ['paper'], tennis: ['paper'] };
export const CAL_MIN = 20;
export const calWho = (scope) => (/player/i.test(String(scope || '')) ? 'player' : 'team or match');
export function calibRows(bets, sport) {
  const sets = CAL_SETS[sport];
  if (!sets) return [];
  const x = (bets || []).filter((r) => r.sport === sport && sets.includes(r.set) && r.settled && isNum(r.ours) && isNum(r.price) && r.price > 1
    && !/builder/i.test(`${r.stat || ''} ${r.kind || ''}`))
    .sort((a, b) => String(a.shown || a.day || '').localeCompare(String(b.shown || b.day || '')) || String(a.id).localeCompare(String(b.id)));
  const seen = new Set(), once = [];
  for (const r of x) {
    const k = [r.match, r.day, r.stat, r.scope, r.team, r.side].join('|');
    if (!seen.has(k)) { seen.add(k); once.push(r); }
  }
  const cells = new Map();
  for (const r of once) {
    const who = calWho(r.scope);
    const k = `${r.stat}|${who}|${r.side}`;
    if (!cells.has(k)) cells.set(k, { stat: r.stat, who, side: r.side, rows: [] });
    cells.get(k).rows.push(r);
  }
  return [...cells.values()].filter((c) => c.rows.length >= CAL_MIN).map((c) => {
    const g = calGap(c.rows);
    return { stat: c.stat, who: c.who, side: c.side, n: g.n, games: g.matches, said: g.said, won: g.won, gap: g.gap, band: g.band,
      z: g.band > 0 ? g.gap / g.band : null, off: g.off, book: c.rows.reduce((s, r) => s + 1 / r.price, 0) / c.rows.length };
  }).sort((a, b) => (a.z ?? 0) - (b.z ?? 0) || b.n - a.n);
}
export function calibCard(bets, sport) {
  const rows = calibRows(bets, sport);
  if (!rows.length) return '';
  const col = (key, label, f, n = true) => ({ key, label, num: n, fmt: (v, r) => f(r) });
  const cols = [
    col('stat', 'Stat · who · side', (r) => `${r.off ? '⚠️ ' : ''}${esc(r.stat)} <span class="muted small">· ${esc(r.who)} · ${esc(r.side)}</span>`, false),
    col('n', 'Picks', (r) => `${int(r.n)} <span class="muted small">on ${int(r.games)}</span>`),
    col('said', 'We said', (r) => pct(r.said)), col('won', 'Won', (r) => pct(r.won)), col('book', 'The book (margin in)', (r) => pct(r.book)),   // 1/price: its margin in (Football's N3 on package 27)
    col('gap', 'Won − said', (r) => `<b class="${signClass(r.gap)}">${pp(r.gap)}</b> <span class="muted small">±${pp(r.band).replace(/^[+−]/, '')}</span>`),
    col('z', 'Bands', (r) => (isNum(r.z) ? `${r.z < 0 ? '−' : '+'}${Math.abs(r.z).toFixed(1)}` : '–')),
  ];
  const off = rows.filter((r) => r.off).length;
  const body = table({ id: 't-calib', cols, rows, max: 80, dense: true })
    + `<p class="muted small">Each pick once, settled, with our chance as shown on the card (basketball’s paper after its shrink). Won − said ± the band: the wider of the spread by match and luck alone at our chances. ⚠️ beyond two bands, 5+ points and 10+ matches (${off} now). Below nought we said too much; the book’s column is 1/price, its margin left in, so it reads a few points above the book’s own fair chance. A cell needs ${CAL_MIN}+ picks. No verdict and no change to any chance here: a miss becomes a test (as H582).</p>`;
  return section('Calibration: what we said against what landed', body, { wide: true, fold: 'results.calib', id: 'calib',
    sub: `The ${esc(CAL_SETS[sport].join(' and '))} picks, by stat, who (a player, or a team or the match) and side; the furthest below first. Display only.` });
}

export function nhlCard(st) {
  if (!st || !st.lines) return '<p class="empty">The NHL pilot: nothing settled yet. Its games settle each morning in the 09:00 run; paper picks from Tue 3 Nov.</p>';
  const rows = (st.books || []).map((b) => `<tr><td>${esc(b.book)}${b.margin_in ? '<div class="muted small">its margin left in</div>' : ''}</td><td class="n">${int(b.lines)}</td>
    <td class="n">${num(b.ours, 3)}</td><td class="n">${num(b.theirs, 3)}</td><td class="n ${b.ours < b.theirs ? 'pos' : 'neg'}">${b.ours < b.theirs ? 'ours' : 'theirs'}</td></tr>`).join('');
  return section('NHL: lines settled, no picks yet', `<p>${int(st.lines)} shots lines settled on ${int(st.games)} games (to ${esc(dayLabel(st.to || '', false))}),
    ${st.final ? `${int(st.final)} final` : 'all provisional: the scorers can still correct a count for 27 hours'}. Paper picks: ${st.picks ? int(st.picks) : `none yet, from ${esc(st.picks_from)}`}.</p>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Bookmaker</th><th class="n">Lines</th><th class="n">Ours</th><th class="n">Theirs</th><th class="n">Nearer</th></tr></thead><tbody>${rows}</tbody></table></div>`,
  { sub: 'Each bookmaker’s lines, our Brier score against its own: how far each chance of the over sat from what happened, lower is better. One night is far too few to judge.' });
}

// the set's own record (basket.md, tennis.md, kept_back.md, placements.json), checked by the feed: shown on the whole set only
const RECORD_OF = { 'basketball|paper': 'Basketball, shown picks', 'tennis|paper': 'Tennis', 'football|kept': 'Kept back', 'football|placeable': 'As placeable' };
function otherCheck(D, S) {
  const name = RECORD_OF[`${S.sport}|${S.set}`];
  if (!name || S.range !== 'all' || Object.keys(S.f).length || Object.keys(S.x || {}).length) return '';
  const c = (D.feed.reconcile || []).find((x) => x.set === name);
  if (!c) return '';
  return `<p class="check ${c.agree ? 'ok' : 'warn'}">${c.agree ? '✓ Matches its record' : '⚠ Differs from its record'}: ${esc(c.record)} says ${int(c.headline.settled)} settled, ${int(c.headline.won)} won${isNum(c.headline.profit) ? `, ${money(c.headline.profit, '£', 0)}` : ''} on ${money(c.headline.staked, '£', 0, false)}.</p>`;
}

// won against said (H110; the user, 1 Nov 2026 about 20:35 UK: "we win more than we are saying"): by overlay band, the share won
// beside our chance (said), the careful chance the stake was set on and what the price needs, with one band of luck on the won
// share (from our own chances); the set and sport in view, its settled bets
const BAND_ORDER = ['up to 19%', '20% to 29%', '30% and over'];      // data.coarseBand: under 20% one band since 9 Nov 2026
export function saidCard(rows) {
  const done = rows.filter((r) => r.settled && isNum(r.ours) && r.ours > 0 && r.ours < 1);
  if (done.length < 10) return '';
  const mean = (xs, f) => (xs.length ? xs.reduce((s, r) => s + f(r), 0) / xs.length : null);
  const line = (key, xs) => {
    const care = xs.filter((r) => isNum(r.ps) && r.ps > 0 && r.ps < 1);
    const won = mean(xs, (r) => r.w), said = mean(xs, (r) => r.ours);
    const luck = Math.sqrt(xs.reduce((s, r) => s + r.ours * (1 - r.ours), 0)) / xs.length;
    return { key, n: xs.length, won, said, careful: care.length >= xs.length / 2 ? mean(care, (r) => r.ps) : null,
      needs: mean(xs.filter((r) => isNum(r.needs)), (r) => r.needs), gap: won - said, luck };
  };
  const bands = [...new Set(done.map((r) => r.eband).filter(Boolean))].sort((a, b) => (BAND_ORDER.indexOf(a) + 99 * (BAND_ORDER.indexOf(a) < 0)) - (BAND_ORDER.indexOf(b) + 99 * (BAND_ORDER.indexOf(b) < 0)));
  const list = [line('all', done), ...bands.map((b) => line(b, done.filter((r) => r.eband === b))).filter((x) => x.n >= 5)];
  const gapFmt = (v, r) => `<span class="${Math.abs(v) > 2 * r.luck ? (v > 0 ? 'pos' : 'neg') : 'muted'}">${spct(v)}</span>`;
  const cols = [{ key: 'key', label: 'Overlay' }, { key: 'n', label: 'Bets', num: true, fmt: (v) => int(v) },
    { key: 'won', label: 'Won', num: true, fmt: (v) => pct(v) }, { key: 'said', label: 'Said', num: true, fmt: (v) => pct(v) },
    { key: 'careful', label: 'Careful', num: true, fmt: (v) => (isNum(v) ? pct(v) : '–') },
    { key: 'needs', label: 'Needed', num: true, fmt: (v) => pct(v) },
    { key: 'gap', label: 'Gap', num: true, fmt: gapFmt }, { key: 'luck', label: '±', num: true, fmt: (v) => pct(v) }];
  const all = list[0];
  const words = Math.abs(all.gap) > 2 * all.luck ? (all.gap > 0 ? 'more than we said, beyond two bands of luck' : 'less than we said, beyond two bands of luck')
    : 'within luck of what we said';
  return section('Won against said', `<p class="small">${int(all.n)} settled: won ${pct(all.won)}, we said ${pct(all.said)}${isNum(all.careful) ? `, staked on ${pct(all.careful)}` : ''}, the prices needed ${pct(all.needs)}: ${words} (one band ±${pct(all.luck)}).</p>
    ${table({ id: 't-said', cols, rows: list, dense: true })}`,
  { fold: 'results.said', wide: true, sub: 'Do we win what we say (H110)? Won, beside our chance (said), the careful chance the stake was set on and what the price needs, by overlay band; the gap is won less said, ± one band of luck, in the set and range in view. Coloured where the gap is beyond two bands of luck; the careful chance only where most bets carry it. Information for the monthly refit, never a stake signal by itself.' });
}

// the early winners (fm/early_winners.py, the Monday review's own rows; the user, 1 Nov 2026: "track all but invest more time and
// energy on early winners"): every lane's, each with its record so far; early means unproven, so the luck band leads the reading
// "How our best bets are doing" (3 Nov 2026), first on Results: best.js's rows, a line each, the verdict in plain words
export function bestCard(EW) {
  const rows = bestRows(EW);
  if (!rows.some((b) => b.row)) return '';
  const tone = (w) => (w.startsWith('ahead, beyond') ? 'pos' : w.startsWith('behind') ? 'neg' : 'muted');
  const item = (b) => {
    const r = b.row, w = verdictWord(r);
    return `<li><b>${esc(b.label)}</b> <span class="${tone(w)}">${esc(w)}</span><br>${r && r.n ? `<span class="small">${spct(r.return)} <span class="muted">±${pct(r.luck)}</span> · won ${pct(r.won)}, we said ${pct(r.said)} · ${int(r.n)} bets${isNum(r.matches) && r.matches !== r.n ? `, ${int(r.matches)} matches` : ''}</span>` : '<span class="muted small">nothing settled yet</span>'}</li>`;
  };
  return section('How our best bets are doing', `<ul class="plain">${rows.map(item).join('')}</ul>`,
    { id: 'best', wide: true, fold: 'results.best', sub: 'Each its own record: the return, its luck band (±), how often it won against what we said. "Beyond luck" means more than twice the band; under 20 bets is too early to say.' });
}
export function earlyCard(EW) {
  const rows = (EW && EW.rows) || [];
  if (!rows.length) return '';
  const beyond = (r) => isNum(r.return) && isNum(r.luck) && r.return > 2 * r.luck;
  // a stacked list, not a table: the names are long and a phone (390 px) showed no numbers beside them
  const item = (r) => `<li><b>${esc(r.name)}</b><br><span class="${beyond(r) ? 'pos' : isNum(r.return) && r.return < 0 ? 'neg' : 'muted'}">${spct(r.return)}</span>
    <span class="muted">±${pct(r.luck)}</span> · won ${pct(r.won)}, said ${pct(r.said)} · ${int(r.n)} bets${isNum(r.matches) && r.matches !== r.n ? ` (${int(r.matches)} matches)` : ''}
    <br><span class="muted small">${esc(r.status || '')}${r.since ? ` · since ${esc(dayLabel(r.since, false))}` : ''}</span></li>`;
  const missing = (EW.missing || []).length ? `<p class="muted small">No rows yet from: ${esc(EW.missing.join(', '))}.</p>` : '';
  return section('Early winners', `<ul class="plain">${rows.map(item).join('')}</ul>${missing}`,
    { fold: 'results.early', wide: true, sub: 'Every lane’s early winners with their record so far, as the Monday review lists them. Early means unproven: a return inside two bands of luck (±) is not an edge yet, and is shown grey; green only beyond two bands. Each its own record, never added together.' });
}
// the record tabs' set picker: the sport's three groups first, then the tags of the chosen group (its sets; a view or filter marked 👁);
// a sport the groups do not cover (American football's leagues) keeps its sets as they were
export function setPicker(S) {
  const sp = S.sport;
  if (!HOMES[sp]) return chips('set', (SETS[sp] || []).map((x) => ({ id: x.id, label: x.label })), S.set, { small: true });
  const home = isHomeId(S.set) ? S.set.slice(2) : homeOf(sp, S.set);
  const tags = (SETS[sp] || []).filter((x) => homeOf(sp, x.id) === home);
  return chips('set', HOME_IDS.map((h) => ({ id: `g-${h}`, label: HOME_LABEL[h] })), isHomeId(S.set) ? S.set : `g-${home}`)
    + chips('set', [{ id: `g-${home}`, label: `All ${HOME_LABEL[home]}` }, ...tags.map((x) => ({ id: x.id, label: `${isViewSet(sp, x.id) ? '👁 ' : ''}${x.label}` }))], S.set, { small: true });
}
export function render(ctx) {
  const { D, S, scope } = ctx;
  const units = isHomeId(S.set);                                // a group's record is in units at the three sizes, never pounds
  const cash = (v, dp = 0, sign = true) => (units ? `${money(v, '', dp, sign)} u` : money(v, '£', dp, sign));
  const ucol = units ? { cur: '', unit: ' u' } : {};               // the cut tables' Staked and Profit in units for a group
  const rows = scope();
  const never = NEVER_SUMMED.has(S.set);       // "every" and "liveall" repeat a selection; no total of any kind for these (29 Oct 2026)
  const setDef = homeDef(S.sport, S.set) || {};
  if (S.allSports) {                                             // every sport side by side, never added together (29 Oct 2026)
    return { html: `<div class="controls">${sportChips(S)}</div>` + sportsTiles(ctx) + allSportsView(ctx, { bySet: true, title: 'Each sport, set by set',
      sub: 'Each sport’s own sets in this range, each its own record: none is added to another, and no sport to another. The filters are off here, since each sport cuts its own way.' }) };
  }
  const controls = `<div class="controls">
    ${sportChips(S)}
    ${setPicker(S)}
  </div>`;
  const setNote = `<p class="set-note muted small">${esc(setDef.note || '')}${h534For(S.set) ? ` <b class="h534">⚠️ ${esc(h534For(S.set))}.</b>` : ''}${never ? ' <b>Never added up:</b> one selection counts as often as it was shown or logged, so no total of any kind is shown here; every bet in this view, below, as itself.' : ''}</p>`;
  if (!rows.length) {
    const none = !ctx.scope({ ignoreFilters: true, ignoreRange: true }).length;   // a set with nothing logged at all (the NHL's first days)
    if (none && S.sport === 'nhl') return { html: controls + setNote + nhlCard(D.feed.nhl_status) + nhlView(D.feed.nhl_view) };
    return { html: controls + oneViewCard(D.feed.oneview, S.sport) + setNote + (none ? '<p class="empty">Nothing in this set yet: it fills as its picks are logged and their games settled.</p>'
      : '<p class="empty">Nothing in this set, sport and range: widen the range, take a filter off, or try another set.</p>') + (S.sport === 'nhl' ? nhlView(D.feed.nhl_view) : '') };
  }
  const g = agg(rows);
  const days = byDay(rows);
  const run = running(rows);
  const best = days.filter((d) => d.n).sort((a, b) => b.profit - a.profit)[0];
  const worst = days.filter((d) => d.n).sort((a, b) => a.profit - b.profit)[0];
  const st = streak(days);
  const head = D.feed.headline || {};
  const vw = recordView(S.one, S.tab), one = vw !== 'all' && !never;      // the view: one pick per stat and match by default (the user, 9 Nov 2026)
  const viewWord = one ? VIEW[vw].word : 'all picks';
  const isHeadline = S.sport === 'football' && S.set === 'paper' && S.range === 'all' && !Object.keys(S.f).length && !Object.keys(S.x || {}).length;
  const hs = head.sets?.['paper account'];
  const allRec = isHeadline && hs ? agg(ctx.scope({ all: true })) : null;   // every pick: what the paper account counts (the check only)
  const agrees = allRec ? Math.abs((hs.profit || 0) - allRec.profit) < 0.02 && hs.settled === allRec.n : null;
  // the 300 review's headline, record by overlay band (reports/review_300_20261029.md §2, 29 Oct 2026): the paper
  // account's own view, where the finding was made
  const review300 = isHeadline ? `<p class="small muted">From the 300 review: picks 25%+ above their price returned +52% on 86 (±11%, ahead in both halves); the 20-25% band +8% on 80 (±12%, weak in the first half, strong in the second).</p>` : '';
  // judged against the sharp close, not the soft one (season plan 4.1, 29 Oct 2026): board.py's sharp_close.summary()
  const sharpClose = isHeadline && D.feed.sharp_close ? `<p class="small muted">Against the sharp close: ${esc(D.feed.sharp_close)}</p>` : '';

  // the top third (the user, 30 Oct 2026: "the top 1/3 of the screen must hold the best, visually scannable info; more info can
  // sit lower"): the four numbers that say how the set stands; the rest of the record in words folded under the chart. 'Return, level'
  // carries the cards' band by match (metrics.headFigure; the ONE number, the user's 15 Dec 2026 14:19 "Follow the Show choice")
  const tiles = never ? '' : `<div class="tiles tiles-top">
    ${tile({ label: 'Profit', value: `<span class="${signClass(g.profit)}">${cash(g.profit)}</span>`, sub: `on ${cash(g.staked, 0, false)} staked · ${viewWord}`, spark: 'sp-profit' })}
    ${(() => { const h = M.headFigure(rows), lv = M.verdict(h.ret, h.luck, h.n); return tile({ label: 'Return, level', value: `<span class="${signClass(h.ret)}">${spct(h.ret, 1)}</span>`, sub: `level stakes · luck alone ±${pct(h.luck, 1)} by match ${verdictPill(lv.word, lv.more)}` }); })()}
    ${tile({ label: 'Won', value: `${int(g.won)}<span class="muted"> of ${int(g.n)}${g.selections !== g.n ? ' parts' : ''}</span>`, sub: `${pct(g.wonPct)} · needed ${pct(g.needed)} · we said ${pct(g.said)}` })}
    ${tile({ label: 'Open', value: int(g.open), sub: `${cash(g.openStake, 0, false)} staked` })}
  </div>`;
  // in one pick a match, every pick's figure beside it, one muted line (the orchestrator's spec: every figure names its view)

  const allLine = '';                                               // no second figure beside the one view (the user, 23 Nov 2026 11:37)
  // the national teams' real tier as staked, £1-£10 by the real overlay, beside the level £1 record that stays the default (the clean
  // measure of the overlay; Next 9, the orchestrator's call 9 Nov 22:3x): board.py's `real` on each row
  const realRows = S.set === 'intl' ? rows.filter((r) => isNum(r.real) && r.real > 0) : [];
  const realG = realRows.length ? agg(realRows.map((r) => ({ ...r, stake: r.real,
    profit: r.status === 'won' ? r.real * (r.price - 1) : r.status === 'lost' ? -r.real : r.status === 'void' ? 0 : r.profit }))) : null;
  const stakedLine = realG ? `<p class="small view-alt">As staked, £ (the real money: £1-£10 by the real overlay to 12 Nov, the leagues' rules and caps since): ${realG.n ? `<b class="${signClass(realG.profit)}">${money(realG.profit)}</b> on ${money(realG.staked, '£', 0, false)} staked (${spct(realG.ret, 1)}), ${int(realG.n)} settled` : 'nothing settled yet'}${realG.open ? ` · ${int(realG.open)} open, ${money(realG.openStake, '£', 0, false)} staked` : ''}. <span class="muted">The record above is level, £1 a bet.</span></p>` : '';
  const viewNote = never ? '' : !one ? ' <b>All picks:</b> every pick of a match counts; the switch above shows one pick per stat and match.'
    : vw === 'stat' ? ` <b>One pick per stat and match:</b> ${isLiveSet(S.set) ? 'in each match, each stat’s first line sent' : 'in each match, each stat’s pre-game pick with the highest overlay (ties: the first shown); a match’s different stats all count'}.`
    : ` <b>One pick a match:</b> ${isLiveSet(S.set) ? 'each match’s first line sent' : 'each match’s pre-game pick with the highest overlay (ties: the first shown)'}, how well we choose; the switch above shows all picks.`;
  // the paper account (headline.json, every pick at its stake) against the board's own every-pick record: a ✓ or a ⚠ and no second figure
  // beside the one view (PA's 12:10, 23 Nov 2026: the check stays, so an account-against-record mismatch still surfaces)
  const check = allRec ? `<p class="check ${agrees ? 'ok' : 'warn'}">${agrees ? '✓ Matches the paper account (headline.json)' : '⚠ Differs from the paper account (headline.json): its figures are on the Money tab'} (built ${esc((head.built_utc || '').replace('T', ' ').slice(0, 16))} UTC, results to ${esc(head.results_to || '')}).</p>` : '';
  const words = never ? '' : section('The record in words', `${setNote.replace('</p>', `${viewNote}</p>`)}${review300}${sharpClose}<p class="record-line">${recordLine(g, units ? '' : '£', units ? ' u' : '')}</p>
    ${g.provisional ? `<p class="small muted">${g.provisional} settled on ESPN's counts until SofaScore is read.</p>` : ''}
    ${g.selections !== g.n ? `<p class="small muted">${g.selections} distinct selections: a split placed at two bookmakers, or in a double, counts once.</p>` : ''}
    <div class="tiles">
    ${tile({ label: 'Fall from the top', value: `<span class="${run.ddNow < 0 ? 'neg' : ''}">${cash(run.ddNow, 0, true)}</span>`, sub: `worst ${cash(run.maxDD)} · top ${cash(run.peak)}` })}
    ${tile({ label: 'Days', value: `${days.filter((d) => d.n).length}`, sub: best ? `best ${dayLabel(best.day, false)} ${cash(best.profit)} · worst ${dayLabel(worst.day, false)} ${cash(worst.profit)}${st.current > 1 ? ` · ${st.current} ${st.sign > 0 ? 'up' : 'down'} days running` : ''}` : 'none settled', go: best ? { tab: 'results', range: 'custom', from: best.day, to: best.day } : null })}
    </div>${agrees ? check : ''}${otherCheck(D, S)}`,
  { fold: 'results.words', wide: true, sub: 'What this set is, the record in one line, the fall from its top and its best and worst days, and the checks against the record.' });

  const cmp = S.sport === 'football' && S.set === 'paper';
  const chart = never ? '' : section('Running profit', `<div class="chart chart-lg" id="ch-run"></div><div class="chart chart-xs" id="ch-dd"></div>`,
    { wide: true, fold: 'results.run', sub: cmp ? 'The paper account, with the same selections as first shown and as last shown beside it. Below: how far it stands under its own top.' : 'Settled bets in kick-off order. Below: how far it stands under its top.' });

  // where the bank could go from here: a record's own set only (a set that repeats a selection would overstate it)
  const ol = !never && S.set !== 'live' ? outlookCard(ctx, ctx.scope({ ignoreRange: true }), { fold: 'results.outlook' }) : { html: '' };

  const cal = never ? '' : section('Day by day', `<div class="chart" id="ch-cal"></div>`, { fold: 'results.cal', wide: true, sub: 'Profit a match day (Greek dates). Tap a day to open it.' });

  const per = never ? '' : section('By period', `${chips('period', [{ id: 'day', label: 'Day' }, { id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }], S.period, { small: true })}<div class="chart" id="ch-period"></div>`, { fold: 'results.period', wide: true });
  // a group: no exposure chart (units against a pounds cap mean nothing)
  const expo = never || units ? '' : section('Exposure by match day', `<div class="chart" id="ch-expo"></div>`,
    { fold: 'results.expo', wide: true, sub: S.set === 'placeable' ? 'The real-money plan’s amounts a match day, against the 500 day cap.' : 'Stakes a match day in this set, settled and still open. The line is the real-money day cap, for scale: paper stakes are not capped by it.' });

  // the sets side by side, never added together: every sport's own (30 Oct 2026, the user's "all sports the same")
  const base = units ? ctx.scope({ set: null }).map(sized) : ctx.scope({ set: null });   // a group's page: its own sets, each at the three sizes
  const mine = (id) => !units || (!isViewSet(S.sport, id) && homeOf(S.sport, id) === S.set.slice(2));
  const setList = (SETS[S.sport] || []).filter((x) => !NEVER_SUMMED.has(x.id) && mine(x.id)).map((x) => ({ key: x.label, id: x.id, ...agg(base.filter((r) => r.set === x.id)) }));
  const sets = setList.length > 1 ? section('The sets side by side', table({ id: 't-sets', cols: cutCols('Set', ucol), rows: setList, rowGo: (r) => ({ set: r.id }), sort: ctx.sortOf('t-sets') }),
    { fold: 'results.sets', wide: true, sub: (one ? `${VIEW[vw].word.charAt(0).toUpperCase()}${VIEW[vw].word.slice(1)} in each set. ` : 'All picks. ') + (S.sport === 'football' ? 'Each its own record, the same range and filters. As placeable is the real-money plan’s amounts; kept back and live are on paper and never in the headline.'
      : 'Each its own record, the same range and filters, never added together. Tap a set to open it.') }) : '';
  const sports = sportsTiles(ctx, { fold: 'results.sports', home: units ? S.set : null });

  const kinds = group(rows, 'kind');
  const kind = !never && kinds.length > 1 ? section('By kind of bet', table({ id: 't-kind', cols: cutCols('Kind', ucol), rows: kinds, rowGo: (r) => ({ tab: 'slices', f: { kind: [r.key] }, rows: 'stat', cols: 'book' }), sort: ctx.sortOf('t-kind') }), { fold: 'results.kind', wide: true }) : '';

  // the same review tables in every sport and set: one cut at a time, each row with its bets and its luck band, and the set's
  // own total beneath (30 Oct 2026, the user's "the same easy analysis for me to review and come up with questions")
  const offeredCuts = reviewCuts(S.sport, rows);
  const first = SPORT_FIRST[S.sport] || [];
  const cuts = [...first.map((id) => offeredCuts.find((c) => c.id === id)).filter(Boolean), ...offeredCuts.filter((c) => !first.includes(c.id))]
    .map((c) => ({ ...c, label: M.cutLabel(c.id, S.sport, c.label), head: c.id === 'teams' && S.sport === 'tennis' ? TENNIS_TEAMS_HEAD : c.head }));
  const cut = cuts.find((c) => c.id === S.resCut) || cuts[0];
  const reviewCols = cutCols(cut.head, { ...ucol, dim: cut.id });
  // a set of team lines offers no Player cut: say where the sport's player lines are (18 Nov 2026, the user: "the Player cut does
  // not work for basketball")
  const pSets = PLAYER_SPORTS.has(S.sport) && !rows.some((r) => r.ptype === 'Player')
    ? setList.filter((x) => base.some((r) => r.set === x.id && r.ptype === 'Player')).map((x) => x.key) : [];
  const playerNote = pSets.length ? `<p class="small muted">This set has no player lines, so no Player cut. The player lines are in: ${pSets.map(esc).join(', ')}.</p>` : '';
  reviewCols.splice(2, 0, { key: 'matches', label: 'Matches', num: true, fmt: (v) => int(v) });   // bets and matches both (the user, 4 Nov 2026)
  const review = never ? '' : section('Review tables', `${chips('resCut', cuts.map((c) => ({ id: c.id, label: c.label })), cut.id, { small: true })}
    ${playerNote}
    ${table({ id: 't-review', cols: reviewCols, rows: floorFlag(group(rows, cut.id), cut.id), foot: { key: 'All', ...agg(rows) },
      rowGo: (r) => ({ f: { [cut.id]: [r.key] }, keep: true }), sort: ctx.sortOf('t-review') })}`,
    { fold: 'results.review', wide: true, sub: 'This set, range and filters, cut one way at a time. A return inside its luck band shows nothing yet. Tap a row to filter to it.' });
  // H481's gap split (DECISIONS f607fe45): football's paper against its real-money plan, on paper's and the plan's own pages
  const gap = S.sport === 'football' && !units && (S.set === 'paper' || S.set === 'placeable') ? gapCard((set) => scope({ set }))
    : GAP_LANE_SPORTS.has(S.sport) && !units && (S.set === 'paper' || realLanes(D.feed.lanes, S.sport).some((L) => L.set === S.set))
      ? laneGapCard((set) => scope({ set }), S.sport, D.feed.lanes) : '';   // H481 for the other sports (f607fe45)
  // team picks v player picks, a stat at a time across the sport's sets (the user, 18 Nov 2026 21:31: "basketball rebounds: team
  // counts v player unders"): each set its own row, never added together; tap a row to open its set
  const tRows = PLAYER_SPORTS.has(S.sport) && !never ? M.typeRows(base, (SETS[S.sport] || []).filter((x) => !NEVER_SUMMED.has(x.id))) : [];
  const types = tRows.length ? section('Team v player picks, by stat', table({ id: 't-types', cols: cutCols('Stat · pick type · set', { ...ucol, dim: 'types' }), rows: tRows,
    rowGo: (r) => ({ set: r.set, f: { ptype: [r.ptype] } }), sort: ctx.sortOf('t-types') }),
    { fold: 'results.types', wide: true, sub: 'The same stat as team or match picks and as player picks, each set its own record (never added together), this range and filters. Tap a row to open that set.' }) : '';

  const betCols = [
    { key: 'day', label: 'Day', fmt: (v, r) => `${esc(r.kick ? ukDay(r.kick).slice(5) : (v ? v.slice(5) : '–'))}<span class="muted small"> ${esc(ukHM(r.kick))}</span>` },
    { key: 'bet', label: 'Bet', fmt: (v, r) => `<b>${esc(v)}</b><div class="muted small">${esc(r.match)} · ${esc(compName(r.comp))}</div>` },
    { key: 'book', label: 'At', fmt: (v) => bookChip(v) },
    { key: 'price', label: 'Price', num: true, fmt: (v) => odds(v) },
    { key: 'edge', label: 'Overlay', num: true, fmt: (v, r) => (r && r.ov_held ? `<span class="muted small" title="${esc(r.ov_held)}">${esc(heldWords(r, 'held back'))}</span>`   // H408, H582
      : `<span class="${signClass(v)}">${spct(v)}</span>`) },
    { key: 'stake', label: 'Stake', num: true, fmt: (v, r) => `${cash(v, 2, false)}${isNum(r.factor) && r.factor < 1 ? ` <span class="muted small" title="already at this share of the rule's stake">×${num(r.factor, 2)}</span>` : ''}` },
    { key: 'actual', label: 'Came to', num: true, fmt: (v) => esc(v ?? '–') },
    { key: 'status', label: 'Result', fmt: (v) => statusTag(v) },
    { key: 'profit', label: 'Profit', num: true, fmt: (v) => `<span class="${signClass(v)}">${isNum(v) ? cash(v, 2) : '–'}</span>` },
  ];
  const list = section(`Every bet in this view (${rows.length})`, `<details class="fold" ${rows.length <= 25 ? 'open' : ''}><summary>Show the bets</summary>${table({ id: 't-bets', cols: betCols, rows, rowBet: (r) => r.id, sort: ctx.sortOf('t-bets', { key: 'day', desc: true }) })}</details>`, { fold: 'results.bets', wide: true });

  // the evenings' evaluations (reports/evaluation_<day>.md, written by a Claude chat each evening; the bot's /eval reads the same)
  const evals = D.feed.evaluations || [];
  const evaluations = evals.length ? section('Evening evaluations', evals.map((e, i) => {
    const first = (/^\s*#\s+(.+)$/m.exec(e.md) || [])[1] || dayLabel(e.day);
    return `<details class="fold eval"${i === 0 && evals.length === 1 ? ' open' : ''}><summary>${esc(first)} <span class="muted small">written ${esc(ukStamp(e.made).slice(5))}</span></summary>
      <div class="md">${md(e.md.replace(/^\s*#\s+.+$/m, ''))}</div></details>`;
  }).join(''), { fold: 'results.evals', wide: true, sub: 'How the day went, pick by pick, with the reason each won or lost; basketball, live, the builders and the choices put to you. The newest three.' }) : '';

  const outlets = S.sport === 'football' ? outletsBrief(D.feed.lines?.outlets) : '';   // the bookmakers we do not place at (26 Oct 2026)
  const changes = changesCard(D.feed.change_effects);
  // the top: the set's four numbers (a check that differs from the record stays up there; a never-added set keeps its note), the
  // running profit open; every other card folded below on every screen, nothing removed (30 Oct 2026)
  const nhlTable = S.sport === 'nhl' ? nhlView(D.feed.nhl_view) : '';   // how the NHL view did, folded (1 Nov 2026)
  const html = (never ? '' : notOneSource(vw)) + provenCard(D, section) + bestCard(D.feed.early_winners) + realPaperCard(D.bets, S.sport) + calibCard(D.bets, S.sport) + controls + oneViewCard(D.feed.oneview, S.sport) + (never ? setNote : '') + tiles + stakedLine + allLine + (agrees === false ? check : '') + chart + words + (never ? '' : saidCard(rows)) + earlyCard(D.feed.early_winners) + nhlTable + sports + changes + evaluations
    + ol.html + cal + per + expo + sets + kind + review + gap + types + outlets + list;
  const mount = () => {
    const series = [{ name: setDef.label || 'This set', pts: run.pts.map((p) => [p.t, Math.round(p.total * 100) / 100, `${p.r.bet} (${p.r.status}, ${cash(p.r.profit, 2)})`]) }];
    if (cmp) {
      const t = C.tokens();
      series[0].color = t.s1;
      for (const [id, label, color] of [['first', 'First shown', t.s3], ['last', 'Last shown', t.muted]]) {
        const rr = running(ctx.scope({ set: id }));
        series.push({ name: label, color, pts: rr.pts.map((p) => [p.t, Math.round(p.total * 100) / 100, `${p.r.bet} (${p.r.status})`]) });
      }
    }
    const el = document.getElementById('ch-run');
    if (el) { el.style.height = '260px'; C.runningChart(el, series.filter((s) => s.pts.length), { area: !cmp, fmt: units ? C.FMT.u : C.FMT.gbp }); }
    const dd = document.getElementById('ch-dd');
    if (dd && run.pts.length) { dd.style.height = '90px'; C.drawdownChart(dd, run.pts.map((p) => [p.t, Math.round(p.dd * 100) / 100]), { fmt: units ? C.FMT.u : C.FMT.gbp }); }
    const cal = document.getElementById('ch-cal');
    if (cal) C.calendar(cal, days.filter((d) => d.n).map((d) => [d.day, Math.round(d.profit * 100) / 100, d.n]), { fmt: units ? C.FMT.u : C.FMT.gbp, onClick: (day) => ctx.go({ tab: 'results', range: 'custom', from: day, to: day }) });
    const pe = document.getElementById('ch-period');
    if (pe) C.bars(pe, byPeriod(rows, S.period).filter((x) => x.n).map((x) => ({ label: S.period === 'day' ? dayLabel(x.key) : S.period === 'week' ? 'w/c ' + dayLabel(x.key, false) : x.key, value: x.profit,
      sub: `${x.won} of ${x.n} won · ${spct(x.ret)} · luck ±${pct(x.luck)}`, key: x.key })), { fmt: units ? C.FMT.u : C.FMT.gbp, horizontal: false, height: 220,
      onClick: (r) => S.period === 'day' ? ctx.go({ range: 'custom', from: r.key, to: r.key }) : null });
    const ex = document.getElementById('ch-expo');
    if (ex) {
      const m = new Map();
      for (const r of rows) {
        if (!r.day || !isNum(r.stake)) continue;
        const d = m.get(r.day) || { settled: 0, open: 0 };
        if (r.settled) d.settled += r.stake; else if (r.status === 'open' || r.status === 'in play') d.open += r.stake;
        m.set(r.day, d);
      }
      const days = [...m.keys()].sort().slice(-21).map((k) => ({ label: dayLabel(k), day: k, settled: Math.round(m.get(k).settled), open: Math.round(m.get(k).open) }));
      if (days.length) C.exposure(ex, days, { cap: S.sport === 'football' ? 500 : 0, onClick: (p) => { const d = days[p.dataIndex]; if (d) ctx.go({ range: 'custom', from: d.day, to: d.day }); } });
    }
    const sp = document.getElementById('sp-profit');
    if (sp && run.pts.length > 2) { sp.style.height = '34px'; C.spark(sp, run.pts.slice(-40).map((p) => p.total)); }
    if (ol.mount) ol.mount();
  };
  return { html, mount };
}

// ===== the one-view board (the user's ask 19 Nov 2026 05:55; display only), kept in this view's own file: a new app module would
// need the publish list and the offline shell (board_publish.APP_FILES, sw.js SHELL) =====
// The one-view board (the user's ask, 19 Nov 2026 05:55; display only): every pick of the sport once, team and player picks together,
// by stat, side and competition, one row a team with its players folded under it (a player pick sits under his own team), so the
// key read ("assists unders: team picks v player picks") needs no switching between sets or tabs. The NBA apart from Europe, as in
// every basketball view. From the feed's `oneview` (fm/oneview.py: settled, 20%+ judged whole, each view once); the record at any
// sample, "+21% on 12 (8-4)", "too few" only as a label beside it.

export const OV_MIN = 30;
export const ovState = { region: '', stat: 'all', side: 'all', comp: 'all' };
let last = { OV: null, sport: '' };

const SIDES = { all: 'over and under', over: 'overs', under: 'unders' };

export function ovRec(n, won, profit) {
  if (!n) return '<span class="muted">none</span>';
  const r = Math.round((100 * profit) / n);
  const sign = r > 0 ? '+' : r < 0 ? '−' : '';
  return `<b class="${r > 0 ? 'pos' : r < 0 ? 'neg' : ''}">${sign}${Math.abs(r)}% on ${int(n)}</b> <span class="muted">(${int(won)}-${int(n - won)})${n < OV_MIN ? ' · too few' : ''}</span>`;
}

export function ovRows(OV, sport) {
  const cols = (OV && OV.cols) || [];
  const at = Object.fromEntries(cols.map((c, i) => [c, i]));
  return ((OV && OV.rows) || []).map((r) => Object.fromEntries(cols.map((c) => [c, r[at[c]]]))).filter((r) => r.sport === sport);
}

const add = (a, r) => { a.n += r.n; a.won += r.won; a.profit += r.profit; return a; };
const zero = () => ({ n: 0, won: 0, profit: 0 });

// one row a team: its team picks, its players' picks, both; and its players, each with his own picks (biggest first)
export function ovTeams(rows) {
  const by = new Map();
  for (const r of rows) {
    const t = by.get(r.team) || { team: r.team, teamPicks: zero(), playerPicks: zero(), all: zero(), players: new Map() };
    add(t.all, r);
    if (r.kind === 'player') {
      add(t.playerPicks, r);
      t.players.set(r.player, add(t.players.get(r.player) || zero(), r));
    } else {
      add(t.teamPicks, r);
    }
    by.set(r.team, t);
  }
  return [...by.values()].sort((a, b) => b.all.n - a.all.n || String(a.team).localeCompare(String(b.team)));
}

export function ovPick(rows, st) {
  return rows.filter((r) => (!st.region || r.region === st.region) && (st.stat === 'all' || r.stat === st.stat)
    && (st.side === 'all' || r.side === st.side) && (st.comp === 'all' || r.comp === st.comp));
}

const select = (key, options, value) => `<label class="small">${esc(key)} <select data-ov="${esc(key)}">${options.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;

// H481 (the user's choice through the Orchestrator 08:27 4 Dec 2026, DECISIONS d04ee8f9): a row of the headline (a paper set's, or the player
// record's own "players") or of a set beside paper (fm/oneview.py: `head`, `beside`); a feed from before it has no `set`: every row as before
export const ovHead = (OV, r) => !r.set || ((OV && OV.head) || []).includes(r.set);
const sgn = (g) => `${g < 0 ? '-' : '+'}${Math.abs(g)}`;
const lvWhole = (a) => Math.floor((100 * a.profit) / a.n + 0.5 + 1e-9);   // fm.track_record.points, as ovRec rounds it
// each set beside paper on the same picks' cut (team and match picks), its record and its gap to the headline's team picks
export function ovBeside(OV, rows, tp) {
  const words = (OV && OV.beside) || {};
  const by = new Map();
  for (const r of rows) {
    if (r.kind === 'player' || !words[r.set]) continue;
    by.set(words[r.set], add(by.get(words[r.set]) || zero(), r));
  }
  return [...by.entries()].map(([w, a]) => `${esc(w)} ${ovRec(a.n, a.won, a.profit)}`);   // the number alone, no gap to the headline (the ONE number, 15 Dec 2026)
}

export function ovBody(OV, sport, st = ovState) {
  const every = ovRows(OV, sport);
  const all = every.filter((r) => ovHead(OV, r));
  if (!every.length) return '<p class="empty">Nothing settled in this sport yet.</p>';
  const regions = [...new Set(every.map((r) => r.region))].sort();
  const region = sport === 'basketball' ? (regions.includes(st.region) ? st.region : (regions.includes('Europe') ? 'Europe' : regions[0])) : '';
  const scope = every.filter((r) => !region || r.region === region);
  const stats = [...new Set(scope.map((r) => r.stat))].sort();
  const comps = [...new Set(scope.map((r) => r.comp))].sort();
  const s = { ...st, region, stat: stats.includes(st.stat) ? st.stat : 'all', comp: comps.includes(st.comp) ? st.comp : 'all' };
  const rows = ovPick(all, s);
  const teams = ovTeams(rows);
  const total = rows.reduce(add, zero());
  const tp = rows.filter((r) => r.kind !== 'player').reduce(add, zero()), pp = rows.filter((r) => r.kind === 'player').reduce(add, zero());
  const beside = ovBeside(OV, ovPick(every.filter((r) => !ovHead(OV, r)), s), tp);
  const controls = `<div class="controls small">
    ${sport === 'basketball' ? select('region', regions.map((x) => [x, x === 'NBA' ? 'the NBA' : x]), region) : ''}
    ${select('stat', [['all', 'every stat'], ...stats.map((x) => [x, x])], s.stat)}
    ${select('side', Object.entries(SIDES), s.side)}
    ${select('comp', [['all', 'every competition'], ...comps.map((x) => [x, compName(x)])], s.comp)}
  </div>`;   // the competitions by name, never their codes ("ita.coppa_italia": the record audit's A1, 19 Dec 2026)
  const head = `<p class="small">${esc(s.stat === 'all' ? 'Every stat' : s.stat)}, ${esc(SIDES[s.side])}${region ? `, ${esc(region === 'NBA' ? 'the NBA' : region)}` : ''}${s.comp !== 'all' ? `, ${esc(compName(s.comp))}` : ''}: team picks ${ovRec(tp.n, tp.won, tp.profit)} · player picks ${ovRec(pp.n, pp.won, pp.profit)} · both ${ovRec(total.n, total.won, total.profit)}</p>`
    + (beside.length ? `<p class="small">Beside the team picks: ${beside.join(' · ')}</p>` : '');
  const line = (t) => {
    const players = [...t.players.entries()].sort((a, b) => b[1].n - a[1].n || String(a[0]).localeCompare(String(b[0])));
    const inner = players.length ? `<ul class="plain small">${players.map(([p, a]) => `<li>${esc(p)}: ${ovRec(a.n, a.won, a.profit)}</li>`).join('')}</ul>` : '<p class="muted small">No player picks.</p>';
    return `<details class="ov-team"><summary><b>${esc(t.team)}</b> · team picks ${ovRec(t.teamPicks.n, t.teamPicks.won, t.teamPicks.profit)} · player picks ${ovRec(t.playerPicks.n, t.playerPicks.won, t.playerPicks.profit)}</summary>${inner}</details>`;
  };
  return `${controls}${head}<div class="ov-teams">${teams.map(line).join('')}</div>`;
}

export function oneViewCard(OV, sport) {
  last = { OV, sport };
  return section('One view: every pick, team and player together', `<div id="oneview-body">${ovBody(OV, sport)}</div>`, {
    id: 'oneview', sub: 'The headline, the cards’ and Slices’ number: football’s paper account, every other sport’s All Paper, one pick per stat and match, each bet once, settled, level stakes. A team’s own picks and its players’ picks side by side, its players under it; player lines no paper set holds as the player record counts them (settled, 20%+, each view once). Beside the team picks, the picks sent to you. The NBA apart from Europe.' });
}

// a choice in the card re-draws the card alone
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('change', (e) => {
    const el = e.target;
    const key = el && el.dataset ? el.dataset.ov : null;
    if (!key) return;
    ovState[key] = el.value;
    const body = document.getElementById('oneview-body');
    if (body && last.OV) body.innerHTML = ovBody(last.OV, last.sport);
  });
}

// ------------------------------------------------------------------------------------------- H481: the gap split
// H481's gap split (REGISTER row 266; the user's choice in the board chat's dialog at 06:25 UK Sat 12 Dec 2026, DECISIONS f607fe45):
// football's real-money plan ("placeable") against paper, at level stakes (1 a pick), settled picks only, the luck band as
// metrics.agg gives it. Paper is the board's paper set (each selection once), its singles. A plan pick is the plan's main part of a
// selection (its largest stake where a selection was split), matched to paper's pick by match day, match, stat, scope and side:
// its line and price may differ.
//   selection       paper on the picks the plan kept, against paper on all its picks
//   price and line  the plan on those same picks (its own line, price and result), against paper on them
//   its own picks   the plan on every pick it placed, against the plan on paper's picks only (the lines paper does not hold)
// The three add up to the plan's return less paper's. Beside them, timing: paper's picks as last shown against as first shown (the
// sets "last" and "first", matched the same way). The two paired gaps carry their own band (the spread of the pick-by-pick gaps).
// Display only: nothing sent, staked or recorded changes. Basketball and NHL after Monday's deploys (a shared pick key first).
export const gapKey = (r) => [r.day, r.match, r.stat, r.scope, r.side].join('|');
const gapSingle = (r) => !/builder|double|treble/i.test(`${r.kind || ''} ${r.stat || ''}`);
const gapLevel = (r) => r.w * r.price - 1;
const gapDone = (r) => r.settled && isNum(r.price) && isNum(r.w);
export const gapLevelRows = (rows) => rows.filter(gapDone).map((r) => ({ ...r, stake: 1, profit: gapLevel(r) }));

// the other sports' shared pick key (H481's split for basketball, NHL and tennis; the Orchestrator 19:48 Mon 14 Dec 2026, under
// f607fe45): the kick's own date (NHL's paper dates a game by its US day, its sent set by the Greek: the same kick), the match, stat,
// scope, team and side (an NHL team line's scope is "team" for both sides: the team tells them apart)
export const laneGapKey = (r) => [String(r.kick || r.day || '').slice(0, 10), r.match, r.stat, r.scope, r.team, r.side].join('|');

// one pick a key: the first seen, or the one `better` prefers (the plan's main part of the largest stake)
function gapByKey(rows, better = null, key = gapKey) {
  const m = new Map();
  for (const r of rows) {
    const k = key(r), o = m.get(k);
    if (!o || (better && better(r, o))) m.set(k, r);
  }
  return m;
}

// pairs [a, b], both settled: the mean of b's level result less a's and its band (the gaps' spread over the root of their count)
export function gapPaired(pairs) {
  const d = pairs.filter(([a, b]) => gapDone(a) && gapDone(b)).map(([a, b]) => gapLevel(b) - gapLevel(a));
  const n = d.length;
  if (!n) return { n: 0, gap: null, band: null };
  const m = d.reduce((s, x) => s + x, 0) / n;
  const band = n > 1 ? Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) / Math.sqrt(n) : null;
  return { n, gap: m, band };
}

export function gapSplit({ paper = [], plan = [], first = [], last = [] } = {}, key = gapKey) {
  const P = gapByKey(paper.filter(gapSingle), null, key);
  // football's plan: its main part only, as before (placeable splits a selection into parts); another sport's lane, which has no
  // parts, keeps every row (Football's N1 on package 33: a football row written without a part never joins the plan side unseen)
  const part = key === gapKey ? (r) => r.part === 'main' : (r) => r.part == null || r.part === 'main';
  const K = gapByKey(plan.filter((r) => part(r) && gapSingle(r)), (r, o) => (Number(r.stake) || 0) > (Number(o.stake) || 0), key);
  const kept = [...K.keys()].filter((k) => P.has(k));
  const own = [...K.keys()].filter((k) => !P.has(k));
  const line = (rows) => agg(gapLevelRows(rows));
  const L = {
    paper: line([...P.values()]),
    kept: line(kept.map((k) => P.get(k))),
    plan: line(kept.map((k) => K.get(k))),
    all: line([...K.values()]),
    own: line(own.map((k) => K.get(k))),
  };
  const Fi = gapByKey(first.filter(gapSingle), null, key), La = gapByKey(last.filter(gapSingle), null, key);
  const timing = gapPaired([...Fi.keys()].filter((k) => La.has(k)).map((k) => [Fi.get(k), La.get(k)]));
  const price = gapPaired(kept.map((k) => [P.get(k), K.get(k)]));
  const less = (a, b) => (isNum(a) && isNum(b) ? a - b : null);
  return {
    lines: L,
    selection: less(L.kept.ret, L.paper.ret),
    price: less(L.plan.ret, L.kept.ret), priceBand: price.band, priceN: price.n,
    ownPicks: less(L.all.ret, L.plan.ret),
    total: less(L.all.ret, L.paper.ret),
    timing: timing.gap, timingBand: timing.band, timingN: timing.n,
  };
}

// a gap in whole points, its band beside it where it has one; one point is "pt" (Overlay's nit on package 9, 07:05 12 Dec 2026)
export const gapPts = (x, band = null) => (isNum(x)
  ? `${Math.round(x * 100) < 0 ? '−' : Math.round(x * 100) > 0 ? '+' : ''}${Math.abs(Math.round(x * 100))} ${Math.abs(Math.round(x * 100)) === 1 ? 'pt' : 'pts'}${isNum(band) ? ` <span class="muted small">±${Math.round(band * 100)}</span>` : ''}`
  : '–');
const gapRec = (g) => (g && g.n ? `${spct(g.ret)} <span class="muted small">on ${int(g.n)} ±${pct(g.luck)}</span>` : '<span class="muted small">none settled</span>');

// H481's split for the other sports: each real-money lane of fm/lanes.json (`lanes`, D.feed.lanes with `real`) against the sport's
// paper set, football's lines at level stakes, settled singles, one pick a laneGapKey; each lane its own block, never added together;
// no timing line (only football has the first and last sets). Display only.
export const GAP_LANE_SPORTS = new Set(['basketball', 'nhl', 'tennis']);
export const realLanes = (lanes, sport) => (lanes || []).filter((L) => L && L.sport === sport && L.real === true && L.set && L.set !== 'paper');
export function laneGapCard(rowsOf, sport, lanes) {
  if (!GAP_LANE_SPORTS.has(sport)) return '';
  const paper = rowsOf('paper');
  const blocks = realLanes(lanes, sport).map((L) => ({ L, g: gapSplit({ paper, plan: rowsOf(L.set) }, laneGapKey) })).filter((x) => x.g.lines.all.n);
  if (!blocks.length || !gapSplit({ paper }, laneGapKey).lines.paper.n) return '';
  const tr = (label, g, what, gap, band) => `<tr><td>${esc(label)}${what ? `<div class="small">${esc(what)} <b>${gapPts(gap, band)}</b></div>` : ''}</td><td class="n">${gapRec(g)}</td></tr>`;
  const block = ({ L, g }) => `<h3 class="sub-h">${esc(L.label || L.set)}</h3><div class="tbl-wrap"><table class="tbl dense t-lanegap" data-set="${esc(L.set)}"><thead><tr><th>Level stakes, settled</th><th class="n">Return</th></tr></thead><tbody>
    ${tr('Paper, all its picks', g.lines.paper)}
    ${g.lines.kept.n ? tr('Paper, the picks the lane holds too', g.lines.kept, 'selection', g.selection) : ''}
    ${g.lines.kept.n ? tr('The lane on those picks', g.lines.plan, 'price and line', g.price, g.priceBand) : ''}
    ${tr('The lane, every pick it sent', g.lines.all, g.lines.kept.n ? 'its own picks' : '', g.ownPicks)}
    </tbody><tfoot><tr class="total"><td>The lane less paper</td><td class="n">${gapPts(g.total)}</td></tr></tfoot></table></div>
    <p class="small muted">${g.lines.kept.n ? `${int(g.lines.kept.n)} of its picks are paper picks too; ` : 'None of its picks is a paper pick, so it splits no further; '}${g.lines.own.n ? `${int(g.lines.own.n)} settled picks paper does not hold: ${gapRec(g.lines.own)}.` : 'paper holds every one.'}</p>`;
  return section('Paper v each real-money lane: where the gap comes from', blocks.map(block).join(''), {
    fold: `results.lanegap.${sport}`, wide: true, id: 'lanegap',
    sub: 'H481. Paper is the standard; each real-money lane on its own (never added together). Level stakes, one pick a selection, settled singles, each return with its bets and luck band. A lane pick matched to paper by the kick’s date, match, stat, team or match, and side: its line and price may differ. Display only.',
  });
}

// the card: the totals, then each stat and side folded; `rowsOf` gives each set's rows in the page's range and filters
export function gapCard(rowsOf) {
  const sets = { paper: rowsOf('paper'), plan: rowsOf('placeable'), first: rowsOf('first'), last: rowsOf('last') };
  const G = gapSplit(sets);
  if (!G.lines.paper.n || !G.lines.all.n) return '';
  // two columns at 390 px: each line's name with its gap under it, then its return (the 06:39 shot: a third column sat off screen)
  const tr = (label, g, what, gap, band) => `<tr><td>${esc(label)}${what ? `<div class="small">${esc(what)} <b>${gapPts(gap, band)}</b></div>` : ''}</td><td class="n">${gapRec(g)}</td></tr>`;
  const totals = `<div class="tbl-wrap"><table class="tbl dense" id="t-gap"><thead><tr><th>Level stakes, settled</th><th class="n">Return</th></tr></thead><tbody>
    ${tr('Paper, all its picks', G.lines.paper)}
    ${tr('Paper, the picks the plan kept', G.lines.kept, 'selection', G.selection)}
    ${tr('The plan on those picks', G.lines.plan, 'price and line', G.price, G.priceBand)}
    ${tr('The plan, every pick it placed', G.lines.all, 'its own picks', G.ownPicks)}
    </tbody><tfoot><tr class="total"><td>The plan less paper</td><td class="n">${gapPts(G.total)}</td></tr></tfoot></table></div>
    <p class="small">Timing, paper's picks as last shown against as first shown: <b>${gapPts(G.timing, G.timingBand)}</b> <span class="muted">on ${int(G.timingN)}</span>.
    ${G.lines.own.n ? `The plan's ${int(G.lines.own.n)} settled picks paper does not hold: ${gapRec(G.lines.own)}.` : ''}</p>`;
  const keys = [...new Set([...sets.paper, ...sets.plan].filter((r) => r.sport === 'football' && gapSingle(r) && r.statSide).map((r) => r.statSide))];
  const by = keys.map((k) => {
    const pick = (rows) => rows.filter((r) => r.statSide === k);
    return { k, g: gapSplit({ paper: pick(sets.paper), plan: pick(sets.plan), first: pick(sets.first), last: pick(sets.last) }) };
  }).filter((x) => x.g.lines.paper.n || x.g.lines.all.n)
    .sort((a, b) => (b.g.lines.paper.n + b.g.lines.all.n) - (a.g.lines.paper.n + a.g.lines.all.n) || (a.k < b.k ? -1 : 1));   // the most settled first
  const cut = by.length ? `<details class="fold"><summary>Each stat and side (${by.length}), the most settled first</summary><ul class="plain small lines-text" id="t-gap-cut">
    ${by.map(({ k, g }) => `<li><b>${esc(k)}</b>: paper ${gapRec(g.lines.paper)}, the plan ${gapRec(g.lines.all)}<br>selection ${gapPts(g.selection)}, price and line ${gapPts(g.price, g.priceBand)}, its own picks ${gapPts(g.ownPicks)}, timing ${gapPts(g.timing, g.timingBand)}</li>`).join('')}
    </ul></details>` : '';
  return section('Paper v the real-money plan: where the gap comes from', totals + cut, {
    fold: 'results.gapsplit', wide: true, id: 'gapsplit',
    sub: 'Football (H481). Paper is the standard; the plan is what the real-money plan placed. Level stakes, one pick a selection, settled only, each return with its bets and luck band. The plan matched to paper by match day, match, stat, team or match, and side; its line and price may differ. Selection, price and line, and its own picks add up to the plan less paper; timing is beside them. A gap inside its band is luck-sized. Display only.',
  });
}
