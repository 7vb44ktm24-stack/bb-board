// Ideas: what to ask next. Questions the record raises, every insight with the test it suggests, a menu of jobs for
// Claude filled with your own numbers, and a box to ask about the view you are looking at. Each request copies ready
// to paste into the Claude chat (the "Football model" session); nothing is sent from here.

import { esc, md, ukStamp, ukDay, dayLabel, pct, spct, int, isNum } from '../util.js';
import { underTestRows, orderCheck, orderLabel, orderStrip, ORDER_MARK } from '../undertest.js';
import { section, goAttr, tile } from '../ui.js';
import { agg } from '../metrics.js';
import { VIEW, viewOf, inSport } from '../state.js';
import { insights, ideaMenu, questions, describeView, realInsights, ASK_TAIL } from '../insights.js';
import { insightCard } from './today.js';
import { whatIfCard } from './lab.js';

// left on the table (the user's no. 1 priority of 31 Oct 2026: "no money or picks left on the table by a wrong rule"): every
// gate's cut lines against its passed lines, Rest's and Live's audit; a gate costs money where its cut lines won beyond two luck
// bands (Rest's own "test a loosening", which then goes old against new before the user's call)
const LEFT_ORDER = { 'test a loosening': 0, keep: 1, 'too few': 2 };
const retBand = (r, b) => (r === null || r === undefined ? '–' : `${r > 0 ? '+' : ''}${(100 * r).toFixed(1)}%${b ? ` <span class="muted small">±${(100 * b).toFixed(1)}%</span>` : ''}`);
export function leftCard(L) {
  const rows = ((L && L.rows) || []).slice().sort((a, b) => (LEFT_ORDER[a.verdict] ?? 3) - (LEFT_ORDER[b.verdict] ?? 3) || (b.cut_ret ?? -9) - (a.cut_ret ?? -9));
  if (!rows.length) return '';
  const costly = rows.filter((r) => r.verdict === 'test a loosening').length;
  const inside = rows.filter((r) => r.verdict === 'keep' && (r.cut_ret ?? 0) > 0).length;
  const few = rows.filter((r) => r.verdict === 'too few').length;
  const cells = (L && L.cells) || {};
  const where = (r) => [r.league, r.stat].filter((x) => x && x !== 'all').join(' ');
  const row = (r) => `<tr><td>${esc(r.lane || '')}<br><span class="muted small">${esc(r.by || '')}</span></td>
    <td>${esc(r.gate || '')}${where(r) ? ` <span class="muted small">· ${esc(where(r))}</span>` : ''}${r.note ? `<br><span class="muted small">${esc(r.note)}</span>` : ''}</td>
    <td class="n">${r.cut_n ?? '–'}</td><td class="n ${(r.cut_ret ?? 0) > 0 ? 'pos' : (r.cut_ret ?? 0) < 0 ? 'neg' : ''}">${retBand(r.cut_ret, r.cut_band)}</td>
    <td class="n">${retBand(r.passed_ret, r.passed_band)} <span class="muted small">on ${r.passed_n ?? 0}</span></td>
    <td>${r.verdict === 'test a loosening' ? '<b class="pos">testing a loosening</b>' : r.verdict === 'keep' ? 'keep' : '<span class="muted">too few</span>'}</td></tr>`;
  const marks = Object.entries(cells).filter(([k]) => k).map(([k, n]) => `${n} ${esc(k)}`).join(', ');
  return section('Left on the table', `<p class="small">Each gate’s cut lines (what the rule kept out) against the lines it let through, settled as logged, at one unit. A gate costs money where its cut lines won beyond two luck bands: that loosening is then tested old against new before it reaches you. Return ± one luck band.</p>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Lane</th><th>Gate</th><th class="n">Cut lines</th><th class="n">Their return</th><th class="n">Passed lines</th><th>Verdict</th></tr></thead>
    <tbody>${rows.map(row).join('')}</tbody></table></div>
    ${marks ? `<p class="muted small">The overlay, cell by cell (does the return rise with it?): ${marks}.</p>` : ''}`,
  { fold: 'ideas.left', wide: true, sub: `${costly} gate${costly === 1 ? '' : 's'} cost us money, ${costly} under test <span class="muted">(cut lines won beyond luck; ${inside} more ahead inside luck, ${few} too few to say${L.made ? `; audited ${esc(String(L.made).slice(5, 16))}` : ''})</span>` });
}

// the hypotheses' text keeps the file's **bold** and `code`: shown as such, everything else escaped
export function mdLite(s) {
  return esc(s || '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
}
const plain = (s, n = 400) => { const t = String(s || '').replace(/\*\*|`/g, ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

export function hypAsk(h) {
  return `Bring ${h.id} up to date ("${h.title}", planning/HYPOTHESES.md): run what decides it${h.decides ? ` (${plain(h.decides)})` : ''} on the record so far, old against new where it would change a rule, with luck bands, and tell me in plain words whether it holds and what to do about it.${ASK_TAIL}`;
}
function hypCard(h) {
  const latest = h.latest ? `${h.latest.label ? `<b>${esc(h.latest.label)}</b> ` : ''}${mdLite(h.latest.text)}` : '';
  return `<article class="job hyp">
    <button type="button" class="hyp-main" data-hyp="${esc(h.id)}"><span class="hyp-id">${esc(h.id)}${h.note ? ` · ${esc(h.note)}` : ''}</span><h3>${esc(h.title)}</h3></button>
    ${latest ? `<p class="muted small hyp-latest">${latest}</p>` : ''}
    <button type="button" class="btn-copy" data-copy="${esc(hypAsk(h))}">Copy request</button>
  </article>`;
}

// where every part stands, its score and what is next (planning/CAPABILITIES.md, the feed's `scorecard`, 19 Oct 2026): the short
// verdict and the questions waiting for the user open, each other part folded
export function standCard(sc) {
  if (!sc || !sc.md) return '';
  const parts = sc.md.split(/\n(?=## )/);
  const head = parts[0].replace(/^\s*#\s+.*\n/, '');
  const secs = parts.slice(1).map((p) => { const [first, ...rest] = p.split('\n'); return { title: first.replace(/^##\s*/, ''), body: rest.join('\n') }; });
  const waiting = (s) => /^waiting/i.test(s.title);
  // now first (23 Oct 2026: the tab opened on the 19 Oct preface): the "In short" verdict, the three newest lines under "Changes",
  // the questions waiting; the whole file folded under them
  const short = (head.match(/\*\*In short[\s\S]*?(?=\n\s*\n|$)/) || [''])[0];
  const changes = secs.find((s) => /^changes/i.test(s.title));
  const newest = changes ? changes.body.split(/\n(?=- )/).filter((x) => x.startsWith('- ')).slice(-3).reverse() : [];
  // the setup scored again (30 Oct 2026: "## The whole setup scored again, <date>: 6.1 out of 10" sat folded under the 19 Oct
  // verdict): the first such part open above it
  const scored = secs.find((s) => /scored again/i.test(s.title));
  return section('Where we stand now', `${scored ? `<div class="md stand-score"><h3 class="md-h">${esc(scored.title)}</h3>${md(scored.body)}</div>` : ''}
    ${short ? `<div class="md">${md(short)}</div>` : ''}
    ${newest.length ? `<h3 class="sub-h">What moved last</h3><div class="md">${md(newest.join('\n'))}</div>` : ''}
    ${secs.filter(waiting).map((s) => `<div class="md stand-wait"><h3 class="md-h">${esc(s.title)}</h3>${md(s.body)}</div>`).join('')}
    <details class="fold"><summary>The whole file: every part with its score (${secs.length} parts)</summary>
      <div class="md">${md(head.replace(short, ''))}</div>
      ${secs.filter((s) => !waiting(s) && s !== scored).map((s) => `<details class="fold"><summary>${esc(s.title)}</summary><div class="md">${md(s.body)}</div></details>`).join('')}
    </details>`,
  { fold: 'ideas.stand', wide: true, sub: `Every part with its score and what is next (planning/CAPABILITIES.md, kept by the chats${sc.made ? `; updated ${esc(ukStamp(sc.made).slice(5))}` : ''}).` });
}

const QUICK = [
  'What should I change first, and why?',
  'Which of today’s picks would you place, and how much at each bookmaker?',
  'Explain this view to me in plain words.',
  'What is luck here and what is skill?',
  'Suggest three tests to run next week.',
];

// Under test (the user, 7 Nov 2026: "explore wider ... all on the board, so they can review in their own time and decide"): every lane
// not in real money, one folded row each (undertest.js, the bot's "under test" reads the same); a new lane by its fm/lanes.json row alone
const WORD = { ahead: '🟢 ahead', behind: '🔴 behind', collecting: '⏳ collecting', 'checklist done': '✅ checklist done' };
export function underTestCard(D, now = Date.now()) {
  const rows = underTestRows(D);
  if (!rows.length) return '';
  const today = new Date(now).toISOString().slice(0, 10);
  const one = (x) => {
    const { L, a, cal } = x;
    const rec = a.n ? `${a.n} settled in ${a.matches} match${a.matches === 1 ? '' : 'es'}${a.open ? `, ${a.open} open` : ''} · ${spct(a.ret)} ±${pct(a.luck)} by match`
      : `${a.open ? `${a.open} open, ` : ''}nothing settled yet`;
    const calLine = cal ? `our ${pct(cal.said)} said, ${pct(cal.won)} landed (${cal.gap >= 0 ? '+' : ''}${(cal.gap * 100).toFixed(1)} points ±${(cal.band * 100).toFixed(1)}, ${cal.n} picks)${cal.off ? ' ⚠️ off beyond two bands: a fix test proposed' : ''}`
      : 'no chance said on its settled picks';
    const late = x.nextDate && x.nextDate < today;
    const next = x.next ? `${esc(x.next)}${x.nextDate ? ` <span class="muted">(${esc(dayLabel(x.nextDate))}${late ? ', <b>past</b>' : ''})</span>` : ''}`
      : `<span class="muted">not written yet${L.owner ? ` (${esc(L.owner)}: "next" and "next_date" in fm/lanes.json)` : ''}</span>`;
    return `<details class="fold ut-lane"><summary><b>${esc(L.label || L.set)}</b> <span class="muted small">${esc(L.sport)} · ${esc(WORD[x.word] || x.word)} · ${rec}</span></summary>
      ${L.note ? `<p class="small">${esc(L.note)}</p>` : ''}
      <p class="small"><b>Calibration:</b> ${esc(calLine)}</p>
      <p class="small"><b>Status:</b> ${esc(WORD[x.word] || x.word)}${x.verdict && x.word !== x.verdict ? ` <span class="muted">(the record: ${esc(x.verdict)})</span>` : ''}</p>
      <p class="small"><b>Next:</b> ${next}</p>
      <p class="small muted">${L.owner ? `${esc(L.owner)}’s · ` : ''}set ${esc(L.set)} <button class="link" ${goAttr({ tab: 'results', sport: L.sport, set: L.set })}>Record →</button></p></details>`;
  };
  const n = (w) => rows.filter((x) => x.word === w).length;
  // a lane kept on paper and re-read monthly (fm/lanes.json `fold`: "monthly"; the orchestrator, 10 Nov 2026: the NHL middles, bdfa8aca)
  // folded together at the end, out of the way of the lanes being decided
  const kept = rows.filter((x) => x.L.fold === 'monthly');
  const live = rows.filter((x) => x.L.fold !== 'monthly');
  const keptFold = kept.length ? `<details class="fold ut-kept"><summary class="small muted">Kept on paper, re-read monthly · ${kept.length}</summary>${kept.map(one).join('')}</details>` : '';
  return section(`🧪 Under test (${rows.length} lane${rows.length === 1 ? '' : 's'})`, live.map(one).join('') + keptFold,
    { id: 'under-test', wide: true,
      sub: `Every lane not in real money, each its own record at its own stakes (± one luck band by match): ${n('ahead')} ahead, ${n('behind')} behind, ${n('collecting')} collecting. Ahead or behind means beyond two bands; nothing changes until you decide. A new lane shows here by its row in fm/lanes.json.` });
}

// The latest weekly review (the Orchestrator 19:07 Mon 14 Dec 2026): board.py review_part's title and the five findings of the
// newest D:/football_work/_diag/reviews/weekly_*.md, as written; the review itself stays in that file
export function reviewCard(D) {
  const R = (D && D.feed && D.feed.review) || null;
  if (!R || !(R.top || []).length) return '';
  const items = R.top.map((t) => `<li>${esc(String(t).replace(/^\d+\.\s*/, ''))}</li>`).join('');
  return section('📋 Latest review', `<ol class="small lines-text">${items}</ol>
    <p class="muted small">The five findings ranked by money effect, as the review heads them. The whole review: D:/football_work/_diag/reviews/${esc(R.file || '')}.</p>`,
  { id: 'latest-review', wide: true, fold: 'ideas.review', sub: esc(R.title || R.file || 'The weekly review') });
}

// Tests due (the Orchestrator's panel 3, Mon 14 Dec 2026, DECISIONS 0e0aa07f): every test waiting on a read, from fm/tests_due.json
// (the Orchestrator keeps it; board.py tests_due_part puts it in feed.tests_due): its read point and, where the feed holds its pool,
// the board's own count of it (TEST_COUNTS, each pick once); overdue first, then ready, then the nearest. A count here is the
// board's, never the test's read: the owner's frozen script reads it.
const pickKey = (r) => [r.match, r.day, r.stat, r.scope, r.team, r.side].join('|');
const onceOf = (rows) => { const s = new Set(); return rows.filter((r) => (s.has(pickKey(r)) ? false : (s.add(pickKey(r)), true))); };
const betsOf = (D, f) => (D.bets || []).filter((r) => r.settled && f(r));
export const TEST_COUNTS = {
  h578: { words: 'its card’s record on Today', n: (D) => ((((D.feed || {}).today || {}).h578 || {}).record || {}).picks },
  h580: { words: 'plan picks shown under 2 h, settled, from 14 Dec', n: (D) => onceOf(betsOf(D, (r) => r.sport === 'football' && r.set === 'placeable' && r.part === 'main' && r.lead === 'under 2 hours' && r.day >= '2026-12-14')).length },
  h583: { words: 'gap singles at Stoiximan shown 2-6 h before, settled, from 15 Dec', n: (D) => onceOf(betsOf(D, (r) => r.set === 'gapsingles' && r.book === 'Stoiximan' && r.lead === '2 to 6 hours' && r.day >= '2026-12-15')).length },
  h586: { words: 'settled matches of the promotion watch from 15 Dec', n: (D) => new Set(betsOf(D, (r) => r.set === 'promote' && r.day >= '2026-12-15').map((r) => `${r.day}|${r.match}`)).size },
  h589: { words: 'NHL team and match picks sent unproven, settled', n: (D) => onceOf(betsOf(D, (r) => r.sport === 'nhl' && r.set === 'unproven' && r.scope !== 'player')).length },
};
export function testsDueRows(D, now = Date.now()) {
  const T = (((D || {}).feed || {}).tests_due || {}).tests || [];
  const today = ukDay(new Date(now));                               // the UK day (Football's N1 on package 28; the user's UK clock rule)
  return T.map((t) => {
    const c = t.count ? TEST_COUNTS[t.count] : null;
    const n = c ? c.n(D) : null;
    const have = isNum(n) ? n : null;
    const ready = isNum(have) && isNum(t.read_n) && have >= t.read_n;
    const overdue = !!t.read_by && t.read_by < today;
    const share = isNum(have) && isNum(t.read_n) && t.read_n > 0 ? Math.min(1, have / t.read_n) : null;
    return { ...t, have, words: c ? c.words : null, ready, overdue, share, rank: overdue ? 0 : ready ? 1 : 2 };
  }).sort((a, b) => a.rank - b.rank || (b.share ?? -1) - (a.share ?? -1) || String(a.read_by || '9999').localeCompare(String(b.read_by || '9999')) || String(a.h).localeCompare(String(b.h)));
}
export function readPoint(t) {
  const date = t.read_by ? dayLabel(t.read_by) : '';
  if (isNum(t.read_n)) return `${int(t.read_n)} ${esc(t.unit || '')}${date ? ` or ${esc(date)}` : ''}`;
  if (t.unit || date) return esc([t.unit, date].filter(Boolean).join(', '));
  return '<span class="muted">no read point yet</span>';
}
export function testsDueCard(D, now = Date.now()) {
  const rows = testsDueRows(D, now);
  if (!rows.length) return '';
  const T = D.feed.tests_due || {};
  const prog = (t) => (isNum(t.have) ? `<b>${int(t.have)}</b>${isNum(t.read_n) ? ` / ${int(t.read_n)}` : ''} <span class="muted small">(${esc(t.words)})</span>`
    : `<span class="muted">counted by ${esc(t.owner || 'its owner')}</span>`);
  const flag = (t) => (t.overdue ? '⏰ past its date · ' : t.ready ? '✅ ready to read · ' : '');
  const li = (t) => `<li><b>${esc(t.h)}</b> ${esc(t.what || '')} <span class="muted small">· ${esc(t.owner || 'no owner named')}</span><br>
    <span class="small">${flag(t)}read at ${readPoint(t)} · ${prog(t)}</span>${t.status ? ` <span class="muted small">· ${esc(t.status)}</span>` : ''}</li>`;
  const n = (k) => rows.filter((t) => t[k]).length;
  return section(`⏳ Tests due (${rows.length})`, `<ul class="plain lines-text">${rows.map(li).join('')}</ul>
    <p class="muted small">From fm/tests_due.json${T.kept_by ? `, kept by the ${esc(T.kept_by)}` : ''}${T.made ? ` (${esc(T.made)})` : ''}. A count is the board’s own, each pick once, where the feed holds the test’s pool; the read itself is its owner’s frozen script.</p>`,
  { id: 'tests-due', wide: true, fold: 'ideas.testsdue', sub: `Every test waiting on a read, its read point and how far it has come: ${n('overdue')} past their date, ${n('ready')} ready to read.` });
}

// Does the score earn it? (the user, 8 Nov 2026; scripts/order_check.py through board.py's feed.order): folded, a fold a sport; in
// each the rows out of order first (❌ beyond luck, ⚠️ inside luck), each with its overlay bands and score tiers, the rows in order
// named on one line. Monday's review proposes the ❌ and the ⚠️ that hold and grow; the bot's "order" reads the same rows.
export function orderCard(D) {
  const o = orderCheck(D);
  if (!o) return '';
  const SPORTS = ['football', 'basketball', 'tennis', 'nhl', 'nfl'];
  const sports = [...new Set(o.rows.map((r) => r.sport))].sort((a, b) => (SPORTS.indexOf(a) + 1 || 9) - (SPORTS.indexOf(b) + 1 || 9));
  const one = (r) => {
    const ov = orderStrip(r.bands, r.slope, 'a +10 points'), sc = orderStrip(r.tiers, r.tslope, 'a step to tier 1');
    return `<details class="fold"><summary>${ORDER_MARK[r.level]} <b>${esc(orderLabel(r))}</b> <span class="muted small">${r.n} settled · ${spct(r.ret)} ±${pct(r.band)}</span></summary>
      ${(r.why || []).map((w) => `<p class="small">${esc(w)}</p>`).join('')}
      ${ov ? `<p class="small muted"><b>Overlay:</b> ${esc(ov)}</p>` : ''}${sc ? `<p class="small muted"><b>Score:</b> ${esc(sc)}</p>` : ''}</details>`;
  };
  const body = sports.map((sp) => {
    const rs = o.rows.filter((r) => r.sport === sp);
    const flagged = rs.filter((r) => r.level).sort((a, b) => (b.level - a.level) || (b.z - a.z));
    const fine = rs.filter((r) => !r.level);
    const c = (lv) => rs.filter((r) => r.level === lv).length;
    return `<details class="fold"><summary><b>${esc(sp === 'nhl' || sp === 'nfl' ? sp.toUpperCase() : sp[0].toUpperCase() + sp.slice(1))}</b> <span class="muted small">❌ ${c(2)} · ⚠️ ${c(1)} · ✓ ${c(0)}</span></summary>
      ${flagged.map(one).join('')}${fine.length ? `<p class="small muted">✓ In order: ${fine.map((r) => esc(orderLabel(r).replace(`${sp} · `, ''))).join(', ')}.</p>` : ''}</details>`;
  }).join('');
  return section(`⚖️ Does the score earn it? (❌ ${o.bad} · ⚠️ ${o.watch} · ✓ ${o.ok})`, `<p class="small">${esc(o.luckLine)}</p>${body}`,
    { id: 'order', wide: true, fold: 'ideas.order',
      sub: `A bigger overlay and a better score (●●● over ●○○) should pay more. Every set and stat with ${o.min}+ settled, level stakes, ± one luck band by match. ❌ the wrong way beyond luck: a fix test proposed; ⚠️ inside luck: watched, proposed on Monday if it holds and grows.` });
}

// the week's improvement (scripts/weekly_improvement.py, Friday's 17:00 run, through board.py's feed.improvement; the user's weekly
// improvement cycle, 7 Nov 2026: "everything on the BB Board"): one folded card, the report whole; the bot's "improvement" reads the same
export function improvementCard(imp) {
  if (!imp || !imp.md) return '';
  const body = imp.md.replace(/^\s*#\s+.*\n/, '');
  const n = (/## Judged this week \((\d+)\)/.exec(imp.md) || [])[1];
  return section(`🔧 The week’s improvement${imp.day ? ` (${dayLabel(imp.day)})` : ''}`, `<div class="md">${md(body)}</div>`,
    { id: 'improvement', wide: true, fold: 'ideas.improvement',
      sub: `Every Friday from what was written${n ? `: ${n} idea${n === '1' ? '' : 's'} judged` : ''}, the ideas waiting, each lane’s week with its luck band, the notes. ${esc(imp.file || '')}` });
}

export function render(ctx) {
  const { D, S } = ctx;
  const paper = ctx.scope({ sport: 'football', set: 'paper' });
  const all = ctx.scope({ sport: 'football', set: null });
  const view = ctx.scope();
  const g = agg(view);
  const ins = [...insights(D, paper, all, { view: VIEW[viewOf(S.one)].word }), ...realInsights(D.tickets)];
  const qs = questions(D, paper, all);
  const menu = ideaMenu(D, paper, all);

  const wi = whatIfCard(ctx);
  const ask = section('Ask about this view', `<p class="muted small">The board answers questions itself in its chat (the button at the bottom right, on every tab). For anything it cannot answer, write the question here and copy it with a summary of what the board is showing (the sport, set, range, filters and their numbers), then paste it into a Claude chat.</p>
    <textarea id="ask-q" rows="3" placeholder="For example: should I raise the stake on fouls unders at Stoiximan?"></textarea>
    <div class="quick">${QUICK.map((q) => `<button type="button" class="chip" data-quick="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <div class="sheet-actions"><button type="button" class="btn" data-ask-copy="1">Copy question with the view</button>
    <button type="button" class="btn btn-ghost" data-copy="${esc(describeView(S, g))}">Copy the view only</button></div>`, { id: 'ask', fold: 'ideas.ask', wide: true });

  const qCard = qs.length ? section('Questions worth asking', `<div class="qs">${qs.map((q) => `<div class="q"><button type="button" class="q-main" ${goAttr(q.go)}>${esc(q.q)}</button><button type="button" class="btn-copy" data-copy="${esc(q.ask)}">Copy request</button></div>`).join('')}</div>`,
    { fold: 'ideas.questions', wide: true, sub: 'From what the record shows today.' }) : '';
  const INS_FIRST = 6;                                              // the rest folded: the card ran about 3,000 px on a phone
  const insCard = ins.length ? section('Insights and the test each suggests', `<div class="insights">${ins.slice(0, INS_FIRST).map(insightCard).join('')}</div>
    ${ins.length > INS_FIRST ? `<details class="fold"><summary>${ins.length - INS_FIRST} more</summary><div class="insights">${ins.slice(INS_FIRST).map(insightCard).join('')}</div></details>` : ''}`,
  { fold: 'ideas.insights', wide: true, sub: 'Football’s paper account (all of it), the other sets beside it, and the real tickets. Each opens the view behind it.' }) : '';
  const jobs = section('Jobs to ask Claude', `<div class="jobs">${menu.map((m) => `<article class="job"><h3>${esc(m.title)}</h3><p class="muted small">${esc(m.why)}</p><button type="button" class="btn-copy" data-copy="${esc(m.ask)}">Copy request</button></article>`).join('')}</div>`,
    { fold: 'ideas.jobs', wide: true, sub: 'Each worded as your rule wants it: tested old against new on the record before anything changes, the paper account as the headline, luck bands beside every figure.' });

  const bq = (D.feed.bot_questions || []).slice().reverse();
  const botCard = bq.length ? section('Your questions to the BB Picks bot', `<div class="qs">${bq.slice(0, 12).map((q) => `<div class="q"><div class="q-main" style="cursor:default">${esc(q.text || '')}
      <div class="muted small">${esc(String(q.asked || '').slice(0, 16))} · ${q.status === 'answered' ? 'answered' : 'waiting for a Claude chat'}${q.why ? ' · ' + esc(q.why) : ''}</div>
      ${q.answer ? `<p class="small" style="margin:6px 0 0">${esc(q.answer)}</p>` : ''}</div>
      ${q.status !== 'answered' ? `<button type="button" class="btn-copy" data-copy="${esc(`The BB Picks bot could not answer this, asked ${String(q.asked || '').slice(0, 16)}: "${q.text}". Answer it with the numbers from the record.${ASK_TAIL}`)}">Copy request</button>` : ''}</div>`).join('')}</div>`,
  { fold: 'ideas.bot', wide: true, sub: 'Questions the bot could not answer itself wait here for a Claude chat (logs/bot_questions.csv).' }) : '';
  const hyps = (D.feed.hypotheses || []).filter((h) => inSport(h.sport, S.sport));   // American football: the NFL's and NCAAF's (29 Nov 2026)
  const FIRST = 6;
  const hypSection = hyps.length ? section(`What is being tested (${hyps.length})`, `<div class="jobs">${hyps.slice(0, FIRST).map(hypCard).join('')}</div>${hyps.length > FIRST
    ? `<details class="fold"><summary>The other ${hyps.length - FIRST}, newest first</summary><div class="jobs">${hyps.slice(FIRST).map(hypCard).join('')}</div></details>` : ''}`,
  { fold: 'ideas.tests', wide: true, sub: `The project’s own claims about where the value is (planning/HYPOTHESES.md), ${esc(S.sport)}, newest first: each one’s latest reading. Tap one for the whole entry and what decides it.` }) : '';
  const notes = botCard + qCard + jobs + hypSection + insCard;
  const search = notes ? `<input type="search" class="search" data-search="ideas-notes" data-search-items=".job,.q,article.insight"
    placeholder="Search ideas, jobs, hypotheses and questions" aria-label="Search ideas, jobs, hypotheses and questions">` : '';
  // the top third (the user, 30 Oct 2026: "the top 1/3 of the screen must hold the best, visually scannable info"): the setup's latest
  // score, what is being tested, the bot's questions waiting, the insights; every card below folded on every screen, nothing removed
  const scoreM = /## The whole setup scored again.*?([0-9]+(?:\.[0-9]+)?) out of 10/.exec((D.feed.scorecard || {}).md || '');
  const waiting = bq.filter((q) => q.status !== 'answered').length;
  const tiles = `<div class="tiles tiles-top">
    ${scoreM ? tile({ label: 'The whole setup now', value: `${esc(scoreM[1])}<span class="muted"> / 10</span>`, sub: 'planning/CAPABILITIES.md: open “Where we stand now” for each part' }) : ''}
    ${tile({ label: `Being tested (${esc(S.sport)})`, value: String(hyps.length), sub: 'claims about where the value is, each with its latest reading' })}
    ${tile({ label: 'Bot questions waiting', value: String(waiting), sub: waiting ? 'for a Claude chat to answer' : 'none: the bot answered them all' })}
    ${tile({ label: 'Insights', value: String(ins.length), sub: `${qs.length} questions worth asking · ${menu.length} jobs to ask Claude` })}
  </div>`;
  const html = tiles + reviewCard(D) + underTestCard(D) + testsDueCard(D) + orderCard(D) + improvementCard(D.feed.improvement) + leftCard(D.feed.left_table) + standCard(D.feed.scorecard) + wi.html + ask + search + `<div id="ideas-notes">${notes}</div>`;
  const mount = () => {
    if (wi.mount) wi.mount();
    const box = document.getElementById('ask-q');
    document.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => { box.value = b.dataset.quick; box.focus(); }));
    const copy = document.querySelector('[data-ask-copy]');
    copy.addEventListener('click', () => {
      const q = box.value.trim() || 'Explain this view to me in plain words.';
      ctx.copy(`${q}\n\n${describeView(S, g)}${ASK_TAIL}`);
    });
  };
  return { html, mount };
}
