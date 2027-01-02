// Today: what to place now (best first, every column the picks table carries), what is in play with its count so far,
// the day's doubles and fun parlays, then this week in one glance and the three things worth knowing.

import { recordParts, recHtml, esc, money, pct, spct, ovWhole, ovIn, odds, num, int, isNum, capSteps, capOn, until, greekDay, dayLabel, addDays, weekStart, fromGreek, load, ukHM, ukDay, ukStamp, stakeDayNote, middlesShown, kickUK, tierWord, heldWords } from '../util.js';
import { bookChip, statusTag, signClass, section, goAttr, chips, recordLine, tierBadge } from '../ui.js';
import { agg, byDay, onePerMatch, verdict } from '../metrics.js';
import { compName } from '../data.js';
import { inSport, LEAGUE_TAG } from '../state.js';   // American football: the NFL and the NCAAF as one sport in the view (29 Nov 2026)
import * as C from '../charts.js';
import { state as liveState, standing } from '../live.js';
import { insights, stackingCard } from '../insights.js';   // stackingCard: fix 9's red lines (10 Dec 2026)
import { rowsOf, byWho } from '../lines.js';
import { guideCard } from './guide.js';
import { nbaCard, splitCard } from './nba.js';
import { nbaPropsCard } from './nba.js';                             // each NBA game's props, sent and held (13 Dec 2026)
import { h578Card } from './nba.js';                                 // H578's daily paper list (13 Dec 2026)
import { acesCard } from './aces.js';
import { moreCard, parityCard } from './more.js';
import { moreView, eventsCard } from './viewscore.js';
import { justifyHtml, partsFor } from '../justify.js';
import { bestRows, verdictWord } from '../best.js';
import { playerCard } from '../players.js';
import { keyPicksCard } from '../keypicks.js';
import { shortlist, shortlistCard } from '../shortlist.js';
import { exposure, exposureCard, noRoom } from '../exposure.js';   // H480: the leg-exposure guard (display only)   // H479: the daily parlay shortlist per book (display only)
import { INTL_GROUPS, INTL_RANK, intlFocus, intlGroup, intlOf, intlPickGroup, intlByTier, intlGames, intlItems, intlCounts, intlCareful, isCareful } from '../intl.js';

const SORTS = [{ id: 'best', label: 'Best first' }, { id: 'kick', label: 'By kick-off' }];
export const NATIONAL_SENT = new Set(['intl', 'intllearn']);   // the Nations League's sent picks (board.py intl_picks), level £1 a pick
// the Nations League's screen (the user, 15 Nov 2026 11:27, 11:30: "don't want to see in my screen % that are very low ... delete"):
// a national row the sender said not to bet (⛔ Don't bet, 📄 paper) leaves every Today list; ✅ Bet, 🧪 your call and a pick sent on an
// earlier day (📌) stay. Display only: the logs, the record and the sends are unchanged
export const natHidden = (p) => !!p && p.comp === 'Nations League' && p.verdict !== 'BET' && p.verdict !== 'UNPROVEN' && !p.key_sent && !p.on_slip;
const betKey = (s) => String(s || '').toLowerCase().replace(/shots on target/g, 'sot').replace(/[^a-z0-9.]/g, '');   // "throw-ins" = "throwins"
const toBet = (p) => /^bet\b/i.test(String((p && p.advice) || ''));                 // a full-rules row's advice: "Bet £20 at …"

// the BB Picks bot's name (the feed's), for the Placed button's link: none, no button
let BOT = null;
export function setBot(name) { BOT = name || null; }
let BTIERS = null;                                                                     // H540 run 1's reading per tier (the feed's today.btiers; 13 Dec 2026)
let TIER_ON = false, TIER_STATUS = null;                                               // the feed's tier_on and tier_status (fm/tier_badge.py): live since the user's yes of 31 Oct, labelled unproven
let BOARD = null;                                                                       // the board's data, for "Why this pick?" (justify.js partsFor, 5 Nov 2026)
// placed or not: the record's taps (the slip's buttons and the board's), and a tap from this phone the feed has not caught up with
function placedControl(p) {
  if (!BOT || !p.tap || p.wait) return '';
  if (p.mine) return `<div class="pick-placed"><span class="tag tag-placed">✓ placed${p.mine_at ? ` ${esc(ukHM(p.mine_at))}` : ''}</span>${p.mine_as ? `<span class="small">as ${esc(p.mine_as)}: the same bet, don't place it again</span>` : `<button type="button" class="link small" data-unplace="${esc(p.tap)}">undo</button>`}</div>`;
  const local = (load('placedLocal', {}) || {})[p.tap];
  if (local && Date.now() - local < 30 * 60e3) return `<div class="pick-placed"><span class="tag">✓ sent to the bot: shows here at the next update</span></div>`;
  if (p.logged === 'skipped') return `<div class="pick-placed"><span class="tag">✗ skipped${p.skip_why ? `: ${esc(p.skip_why)}` : ''}</span><span class="muted small">/undo in the bot takes it back</span></div>`;
  return `<div class="pick-placed"><button type="button" class="btn-soft" data-place="${esc(p.tap)}">Mark placed</button><button type="button" class="link small" data-ticket="${esc(p.tap)}">+ ticket</button><span class="muted small">logs it through the BB Picks bot, as the slip’s ▢ does</span></div><div class="pick-skip small"><span class="muted">Skip:</span>${SKIPS.map(([c, w]) => `<button type="button" class="link small" data-skip="${esc(p.tap)}_${c}">${w}</button>`).join(' ')}</div>`;
}
// the skip log's reason chips (scripts/slip_log.py REASONS; the user's yes of 21 Dec 2026 09:49 through the Orchestrator)
const SKIPS = [['pm', 'price moved'], ['nl', 'no line'], ['nw', 'news'], ['gut', 'gut'], ['cap', 'day cap'], ['oth', 'other']];
// Today's "logged today" line: the day's real-money picks (verdict BET with a tap code) placed, skipped or not logged yet
export function loggedLine(picks) {
  const real = picks.filter((p) => p.verdict === 'BET' && p.tap);
  const placed = real.filter((p) => p.mine || p.logged === 'placed').length;
  const skipped = real.filter((p) => !(p.mine || p.logged === 'placed') && p.logged === 'skipped').length;
  return real.length ? `logged today: placed ${placed} / skipped ${skipped} / unlogged ${real.length - placed - skipped}` : '';
}

function overlayAt(ours, price) { return isNum(ours) && isNum(price) ? ours * price - 1 : null; }

// the same view's safer line (fm.page.safer_line, the user's choice of 19 Oct 2026, T7): the nearest line on the safe side at
// its best price, 3%+ over it; shown only, never staked or counted (one view, one pick)
export function saferLine(p) {
  const s = p.safer;
  if (!s || !isNum(s.price)) return '';
  const ov = isNum(s.ov) ? s.ov / 100 : overlayAt(chanceOf(p), s.price);
  return `<div class="rivals"><span class="rival">⤵ safer: ${esc(s.pick || '')} ${bookChip(s.at)} ${odds(s.price)} <span class="${signClass(ov)}">${spct(ov)}</span></span><span class="muted small">shown only, not staked</span></div>`;
}

// H462 (REGISTER 247; the plan of 3 Dec 2026, Checks item 1): on a football pick of the six leagues, Stoiximan's own price and
// overlay beside the best price (the user, 30 Nov: comparisons start from Stoiximan), and a flag where Infra's H460 matrix found its
// cell at Stoiximan apart (D:/football_work/_diag/h460/MATRIX.md, matrix_cells.csv: 2,191 settled bets at Stoiximan, the six
// leagues, to 30 Nov 2026; return at level stakes, the band one SE by match). 🟢 made money; 🟡 lost, inside luck; 🔴 SOT overs where
// Betsson's own chance for our side sat 3+ points under ours lost. Each says "lead, not proven" with its bets and band: judged
// with H461. Only where Stoiximan prices the pick's line. Display only: no stake, send or verdict changes
// H550 (REGISTER 335; the user's decision 06:57 Sat 12 Dec 2026, DECISIONS 30016182: the "lead, not proven" line stays only if refreshed
// on a cycle and widened to every sport; 14 Dec 2026, PA): the flags come from the newest weekly stance file (Rest's
// scripts/stance_matrix.py in the Monday review, reports/stance/stance_<to>.json; the feed's today.stance, its flagged cells as written);
// H460's fixed cells to 30 Nov are retired. A cell is A, league x stat x scope x side at the betting book, or B, stat x scope x side when
// another book's own chance for our side stands with us, level or against (±3 points; on the card its chance at the pick's line, where
// the matrix reads that book at its line nearest even money). Football at Stoiximan on the six leagues (cup ties left out, as before);
// basketball's team counts at their betting book, Stoiximan or Superbet. A B cell draws only where the card carries that book's own chance
// (football's rival rows; basketball's cards carry none); the pick's own book is never its own rival. Red first, then amber, then green
// (a warning outranks), the strongest first within a tone; one flag a pick. None once the file was made over 9 days ago.
export const H462_LEAGUES = new Set(['SERIEA', 'LALIGA', 'EPL', 'GREEK', 'BUNDESLIGA', 'LIGUE1']);
export const STANCE_COMPS = { football: H462_LEAGUES, basketball: new Set(['EL', 'GBL', 'ACB', 'NBA']) };   // the matrix's own data
export const STANCE_DAYS = 9;
const TONE_ORDER = { red: 0, amber: 1, green: 2 };
export const stanceOf = () => ((((BOARD || {}).feed || {}).today || {}).stance) || null;
// a stamp "2026-12-14 07:53" (UK; read as UTC, at most an hour out in summer) or a day, as ms; NaN when not one
export const stanceAt = (s) => { const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(String(s || '')); return m ? Date.parse(`${m[1]}T${m[2] || '00:00'}:00Z`) : NaN; };
export function h462Cells(st = stanceOf(), now = Date.now()) {
  const made = stanceAt(st && (st.made || st.to));
  if (!st || !Array.isArray(st.flags) || !Number.isFinite(made) || now - made > STANCE_DAYS * 864e5) return [];
  return st.flags.filter((c) => c && Object.prototype.hasOwnProperty.call(TONE_ORDER, c.tone))
    .sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone] || Math.abs(isNum(b.z) ? b.z : 0) - Math.abs(isNum(a.z) ? a.z : 0));
}
const BASKET_KEY = { rebounds: 'reb', offensiverebounds: 'oreb', defensiverebounds: 'dreb', assists: 'ast', threesmade: 'fg3', fg3m: 'fg3',
  twosmade: 'fg2m', freethrowsmade: 'ftm', points: 'pts', turnovers: 'tov' };   // board.py BASKET_STAT's names back to the matrix's keys
export const h462Stat = (s, sport = 'football') => {
  if (sport === 'basketball') { const k = String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); return BASKET_KEY[k] || k; }
  const k = String(s || '').toLowerCase().replace(/[^a-z]/g, ''); return k === 'shotsontarget' ? 'sot' : k;
};
export const h462Scope = (s) => (/team/i.test(String(s || '')) ? 'team' : /match/i.test(String(s || '')) ? 'match' : '');
// basketball's picks-log cards (board.py LEAGUE_NAME: "EuroLeague", "Greek league"; scope empty) by the matrix's names; their scope
// from the key ("<match>|basketball|ast|away|over": home or away is a team's count, match the match's)
const BASKET_COMP = { EuroLeague: 'EL', 'Greek league': 'GBL' };
export const stanceComp = (p) => (p && p.sport === 'basketball' && BASKET_COMP[p.comp]) || (p ? p.comp : undefined);
export function stanceScope(p) {
  const s = h462Scope(p && p.scope);
  if (s || !p || p.sport !== 'basketball') return s;
  const m = /\|basketball\|[^|]+\|(home|away|match)\|/.exec(String(p.key || ''));
  return m ? (m[1] === 'match' ? 'match' : 'team') : '';
}
const sameLine = (o, p) => !isNum(o.line) || o.line === p.line;
const sameBook = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
// a book's price on the pick's own line and its overlay on the card's chance: the pick itself, else its rival row
export function bookAt(p, book, chance = p ? chanceOf(p) : null) {
  if (!p || !book) return null;
  if (sameBook(p.book, book)) return isNum(p.price) ? { price: p.price, ov: isNum(p.edge) ? p.edge : overlayAt(chance, p.price), pick: true } : null;
  const r = (p.rivals || []).find((o) => o && sameBook(o.book, book) && isNum(o.price) && sameLine(o, p));
  return r ? { price: r.price, ov: overlayAt(chance, r.price), pick: false } : null;
}
export const stoixAt = (p, chance) => bookAt(p, 'Stoiximan', chance);
// another book's own chance for our side at the same line against ours: 'against' 3+ points under, 'with' 3+ over, else 'level'
export function bookStance(p, book, chance = p ? chanceOf(p) : null) {
  const b = ((p && p.rivals) || []).find((o) => o && sameBook(o.book, book) && isNum(o.chance) && sameLine(o, p));
  if (!b || !isNum(chance) || sameBook(p.book, book)) return null;
  const d = Math.round((chance - b.chance) * 1e6) / 1e6;             // exactly 3 points is level (H460: within ±3 pp), never a float's edge
  return d > 0.03 ? 'against' : d < -0.03 ? 'with' : 'level';
}
export const betssonStance = (p, chance) => bookStance(p, 'Betsson', chance);
// a cup tie (3 Dec 2026, PA): the board's today rows name a cup pick by its league (Juventus v Sassuolo, Coppa Italia, came as SERIEA
// and drew the league's green Serie A flag at 17:21); the feed's cups card (today.cups.ties) names the day's ties. A pick with either
// team of a tie, within a day of it, is that tie (one team is enough: the cups' and the books' names differ, Asteras Aktor = Asteras
// Tripolis, and a team never plays twice in a day; a wrong match only hides a flag). H460's cells are league matches only: no flag
export const cupTies = () => ((((BOARD || {}).feed || {}).today || {}).cups || {}).ties || [];
const sideKey = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const sameSide = (a, b) => { const x = sideKey(a), y = sideKey(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x)))); };
export function isCupTie(p, ties = cupTies()) {
  const [h, a] = String((p && p.match) || '').split(' v ');
  const day = Date.parse(String((p && p.kick) || '').slice(0, 10));
  return (ties || []).some((t) => {
    const td = Date.parse(String((t && t.day) || '').slice(0, 10));
    return !!t && (!isNum(day) || !isNum(td) || Math.abs(day - td) <= 864e5) && [h, a].some((x) => sameSide(x, t.home) || sameSide(x, t.away));
  });
}
export function h462Flag(p, ties = cupTies(), cells = h462Cells()) {
  const comps = p && STANCE_COMPS[p.sport], comp = stanceComp(p);
  if (!comps || !comps.has(comp) || !cells.length || (p.sport === 'football' && isCupTie(p, ties))) return null;
  const stat = h462Stat(p.stat, p.sport), scope = stanceScope(p);
  return cells.find((c) => c.sport === p.sport && c.stat === stat && c.way === p.side && c.scope === scope && (c.comp === 'all' || c.comp === comp)
    && (!c.other || bookStance(p, c.other) === c.stance) && !!bookAt(p, c.book)) || null;
}
const H462_DOT = { green: '🟢', amber: '🟡', red: '🔴' };
const STAT_WORDS = { sot: 'SOT', throwins: 'throw-ins', goalkicks: 'goal kicks', ast: 'assists', pts: 'points', reb: 'rebounds',
  oreb: 'offensive rebounds', dreb: 'defensive rebounds', fg3: 'threes', fg2m: 'twos', ftm: 'free throws made', tov: 'turnovers' };
const STANCE_WORDS = { against: 'against us', with: 'with us', level: 'level with us' };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayMon = (s) => { const t = stanceAt(s); if (!Number.isFinite(t)) return String(s || '?'); const d = new Date(t); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
// a cell in words: "Serie A shots team unders", "SOT match overs with Betsson against us"
export const stanceWords = (c) => [c.comp && c.comp !== 'all' ? (c.comp === 'EL' ? 'EuroLeague' : compName(c.comp)) : '', STAT_WORDS[c.stat] || c.stat,
  c.scope, `${c.way}s`].filter(Boolean).join(' ') + (c.other ? ` with ${c.other} ${STANCE_WORDS[c.stance] || c.stance}` : '');
export const h462Words = (c, to = (stanceOf() || {}).to) => `${H462_DOT[c.tone]} lead, not proven: ${stanceWords(c)} at ${c.book} ${spct(c.ret)} ± ${pct(c.band)} on ${c.n} bets (H550, to ${dayMon(to)})`;
export function h462Line(p, ties = cupTies(), st = stanceOf(), now = Date.now()) {
  const s = p && p.sport === 'football' && H462_LEAGUES.has(p.comp) ? stoixAt(p) : null;
  const f = h462Flag(p, ties, h462Cells(st, now));
  if (!f && (!s || s.pick)) return '';
  return `<div class="rivals h462">${s && !s.pick ? `<span class="rival">${bookChip('Stoiximan')} ${odds(s.price)} <span class="${signClass(s.ov)}">${spct(s.ov)}</span></span>` : ''}`
    + `${f ? `<span class="small ${f.tone === 'green' ? 'pos' : f.tone === 'red' ? 'neg' : 'muted'}">${esc(h462Words(f, st && st.to))}</span>` : ''}</div>`;
}

// a builder's price at the other bookmaker for the same legs, its overlay on the same careful chance
function bbRivals(x) {
  const r = (x.rivals || []).filter((o) => o.book && o.book !== x.book && isNum(o.price));
  return r.length ? `<div class="rivals">${r.map((o) => `<span class="rival">${bookChip(o.book)} ${odds(o.price)} <span class="${signClass(overlayAt(x.chance, o.price))}">${spct(overlayAt(x.chance, o.price))}</span></span>`).join('')}<span class="muted small">same legs</span></div>` : '';
}

// a pick at a hot account (data.heatOf, 19 Oct 2026): what that bookmaker can read already, and any rival priced as well (best
// value first: a rival is named, the pick is never moved)
function heatNote(p) {
  const h = p.heat;
  const same = (p.rivals || []).filter((r) => r.book && r.book !== p.book && isNum(r.price) && isNum(p.price) && r.price >= p.price * 0.97);
  const kind = h.kind && isNum(h.cut) && h.bets >= 3 ? `; its ${esc(h.kind)} was cut after ${pct(h.cut)} of ${h.bets} bets` : '';
  return `<div class="pick-heat"><button type="button" class="tag tag-warn" ${goAttr({ tab: 'money', moneyPart: 'accounts' })}>hot account</button><span class="small">${esc(h.book)} can be ${esc(h.sure || 'fairly sure')} (${h.t.toFixed(2)}) that you beat its prices${kind}.${same.length
    ? ` Priced as well at ${same.map((r) => `${esc(r.book)} ${odds(r.price)}`).join(', ')}.` : ''}</span></div>`;
}

// one verdict a pick (fm.verdict, the user's ask of 27 Oct 2026: "Should I bet or not? Need to be clear in each pick I see"): at the
// top of every card, a chip on every line; ✅ BET, 📄 PAPER (don't bet) or ⛔ DON'T BET, with its reason
const V_CLASS = { BET: 'v-bet', PAPER: 'v-paper', "DON'T BET": 'v-stop', UNPROVEN: 'v-unproven' };   // 🧪 unproven: your call (31 Oct 2026)
// the amount on top of a pick (31 Oct 2026, DECISIONS 77d8a88): the plan's real money; about the match day's while it waits;
// a pick outside the plan (another sport, a lane on paper) its stake
// the plan's own stake beside the paper one (31 Oct 2026, Rest's changes from the 13:00 run): ●●● at 100 a pick, the level
// picks at half the plan's stake (their own record), any other plan stake that differs from the pick log's
export function planNote(p) {
  return p.plan_set === 'top' && isNum(p.plan_stake) ? ` · ●●● plan ${money(p.plan_stake, '£', 0, false)}`
    : p.plan_set === 'level' ? ' · level, half stake'
      : p.plan_set === 'plan' && isNum(p.plan_stake) ? ` · plan ${money(p.plan_stake, '£', 0, false)}` : '';
}
// N2 (the Orchestrator's 12:26, 23 Nov 2026): a waiting card names the plan's figure once: when the match day's preview is the same amount,
// the plan keeps its key-pick dots and its words but not the figure ("~£50 to place on the match day · ●●● plan", not "... plan £50")
export function planOnce(p) {
  if (!(isNum(p.would_place) && isNum(p.plan_stake) && p.plan_stake === p.would_place)) return planNote(p);
  return p.plan_set === 'top' ? ' · ●●● plan' : p.plan_set === 'level' ? planNote(p) : '';
}
export function amountOf(p) {
  // only a ✅ BET card shows a bare money amount (the orchestrator, 1 Nov 2026, on the user's "Amount £88" under a test pick): a
  // 📄 PAPER card says "paper £25", a ⛔ DON'T BET one "not to bet", in every sport; a unit record (stake 1) says no £
  const paper = isNum(p.stake) && p.stake > 1 ? `paper ${money(p.stake, '£', 0, false)}` : 'its own record';
  if (p.verdict === "DON'T BET") return { v: 'not to bet', sub: paper };
  if (p.verdict === 'PAPER') return { v: isNum(p.stake) && p.stake > 1 ? paper : 'paper', sub: isNum(p.stake) && p.stake > 1 ? 'no real money' : 'its own record' };
  // a later day's pick the preview gives nothing (31 Oct 2026: eight of Sunday's read "~£0" under ✅): none as things stand,
  // the match day's run decides; the verdict stays the system's
  // the paper record's own stake named beside the match day's preview (the user, 23 Nov 2026 11:37 "the same number everywhere": AEK showed
  // ~£50 here and £57 in the record; the plan's 30%+ key pick stake is TOP_STAKE at its half, the record keeps the pick's own stake)
  const rec = isNum(p.stake) && p.stake > 1 && p.stake !== p.would_place ? ` · paper record ${money(p.stake, '£', 0, false)}` : '';
  if (p.wait && isNum(p.would_place) && p.would_place <= 0) return { v: 'none yet', sub: `${isNum(p.capped_at) ? 'its cap' : 'day cap: better picks first'}${rec}${planNote(p)}` };
  if (p.wait) return { v: isNum(p.would_place) ? `~${money(p.would_place, '£', 0, false)}` : '⏳', sub: `to place on the match day${isNum(p.would_place) && isNum(p.capped_at) ? ' (its cap)' : ''}${rec}${planOnce(p)}` };
  // one view, one pick across the day's runs (fm/one_view.py, 31 Oct 2026): an earlier instruction at another line or bookmaker
  // makes this the same bet, "in all", never a second amount on top
  // a view placed early by an earlier day's run (board.early_shown_map; plan_thu26 item 4a, 26 Nov 2026): its early amount, as the slip says
  if (p.early_shown && isNum(p.early_shown.place) && !(isNum(p.place) && p.place > 0)) return { v: `${money(p.early_shown.place, '£', 0, false)} placed early`, sub: `shown ${esc(p.early_shown.day || '')} at ${esc(p.early_shown.at || '')} ${odds(p.early_shown.price)} · nothing more today` };
  if (isNum(p.place) && p.place > 0 && p.moved_from) return { v: `${money(p.place, '£', 0, false)} in all`, sub: p.moved_from.kind === 'level' ? `a level pick went out ${esc(p.moved_from.at || '')}` : `moved since our ${esc(p.moved_from.at || '')} pick` };
  if (isNum(p.place)) return { v: money(p.place, '£', 0, false), sub: (p.place > 0 ? 'real money' : 'no real money') + planNote(p) };
  // a tennis real-money test's pick: the test's own logged stake is the amount, the paper stake only beside it (1 Nov 2026: "BET
  // 20 at Superbet (the double-faults test)" sat above "Amount £88", the paper stake; the user places the amount)
  if (isNum(p.real) && p.real > 0) return { v: money(p.real, '£', 0, false), sub: `real money, ${esc(p.real_test || 'the aces test')}${isNum(p.stake) ? ` · paper ${money(p.stake, '£', 0, false)}` : ''}` };
  // sent unproven: the amount is the user's call; a record kept in units (basketball's counts, 1 a pick) shows no "£1" (31 Oct 2026)
  if (p.verdict === 'UNPROVEN') return { v: 'your call', sub: isNum(p.stake) && p.stake > 1 ? `paper ${money(p.stake, '£', 0, false)}` : 'its own record' };
  if (extraLeague(p)) return { v: '–', sub: 'paper: its own record' };   // under its bar now: one unit a pick in its record, no "£1"
  return { v: money(p.stake, '£', 0, false), sub: 'stake' };
}
// H395 part 2 (DECISIONS 26 Nov (6)): the pick's strength, its stake before the day's cap, the book's cap and the reserve on the £1,000
// bank, beside the amount: " · strength £28 (2.8%)" (the % half up, as fm/strength.py); nothing where the pick has none
export function strengthNote(p) {
  return isNum(p && p.strength) && p.strength > 0 ? ` · strength ${money(p.strength, '£', 0, false)} (${(Math.floor(p.strength + 0.5) / 10).toFixed(1)}%)` : '';
}
// the extra leagues' picks sent unproven (board.today_more, the user's "start including them ... as leagues ready", 31 Oct 2026)
export const extraLeague = (p) => String(p.kind || '').startsWith('extra leagues');
// the 1-3 score as Today shows it, for the game page (the feed's own switch, so it shows before Today was opened)
export function scoreBadge(p, feedToday) {
  const t = feedToday || {};
  return tierBadge(p, !!t.tier_on, t.tier_status || null);
}

// a sent basketball under's own team line on the same stat (the sender's H319 group at its send): "agrees" and "neutral"
// highlighted on the card's top (the user, 11:18 17 Nov 2026, DECISIONS 341bab48), "mildly against" plain; none (a sum, no team
// line, a row sent before 17 Nov) shows nothing. A strong contradiction is never sent.
// re-read at each board build (team_group_now; the Orchestrator 11:57 17 Nov 2026): the group now when known, "now" when it moved
// from the send's; strongly against now in the warning colour; the send's group in the tag's title
const TEAM_WORD = { AGREE: 'agrees', NEUTRAL: 'neutral', MILD: 'mildly against', STRONG: 'strongly against', 'VERY STRONG': 'very strongly against' };
export function teamTag(p) {
  if (!p) return '';
  const now = TEAM_WORD[p.team_group_now] ? p.team_group_now : null;
  const sent = TEAM_WORD[p.team_group] ? p.team_group : null;
  const g = now || sent;
  if (!g) return '';
  const cls = g === 'AGREE' || g === 'NEUTRAL' ? ' tag-fast' : g === 'STRONG' || g === 'VERY STRONG' ? ' tag-warn' : '';
  const moved = now && sent && now !== sent;
  const title = `Our own team line on this stat (H319): at the send ${sent ? TEAM_WORD[sent] : 'not logged'}; now ${now ? TEAM_WORD[now] : 'not read'}`;
  return `<span class="tag${cls}" title="${esc(title)}">🏀 team line ${moved ? 'now ' : ''}${esc(TEAM_WORD[g])}</span>`;
}

export function verdictBar(p) {
  if (!p.verdict_label) return '';
  return `<div class="verdict ${p.on_slip ? 'v-paper' : V_CLASS[p.verdict] || 'v-paper'}"><b>${esc(p.verdict_label)}</b>${p.verdict_why ? `<span>${esc(p.verdict_why)}</span>` : ''}</div>`;
}
// a line's chip, short (the user's words of 12 Nov 2026: "Bet £X at <book> <price>" or "Don't bet: <reason>" on the card itself)
const V_CHIP = { BET: '✅ Bet', UNPROVEN: '🧪 Your call', PAPER: '📄 Paper', "DON'T BET": "⛔ Don't bet" };   // one wording, one apostrophe (the standard)
export function verdictChip(p) {
  if (p && p.on_slip) return '<span class="vchip v-paper">📌 Sent earlier</span>';   // sent on an earlier day, today's game (board.today_intl_old, 13 Nov 2026)
  return p.verdict_label ? `<span class="vchip ${V_CLASS[p.verdict] || 'v-paper'}">${esc(V_CHIP[p.verdict] || String(p.verdict_label).split(',')[0])}</span>` : '';
}
// the hard stats beside a pick (the user, 12 Nov 2026 ~08:50: "the overlay, ours against the line, the median o·h/a, the 7/10 ·
// 3/5 hits"): what its row carries, nothing estimated; the overlay is on the line already
// what changed since a pick's first send (board.intl_updates, the user 12 Nov 2026 ~11:4x): "updated HH:MM UK: <what>"
export const updatedLine = (p) => (p && p.updated ? `<span class="bl-stats upd">🔄 updated ${esc(p.updated)}</span>` : '');
// the pick's stat proven or not (fm/proven.py, the user 12 Nov 2026: an unproven stat is staked at half): why a stake is half
export const proofLine = (p) => (p && p.proof ? `<span class="bl-stats${/^proven/.test(p.proof) ? '' : ' muted'}">${/^proven/.test(p.proof) ? '✓' : '◐'} ${esc(p.proof)}</span>` : '');
// a line-gap single's chance is the one the other bookmaker's line makes it (daily.gap_singles, the user's rule of 13 Oct 2026): its overlay,
// fair and stake are worked from it (the feed's `ps`), so the card shows that chance, labelled, with our number beside it (PA's audit C,
// 23 Nov 2026: Slovan offsides over 1.5 read "ours 65%" beside +31% and fair 2.04, which are 49%'s); every other card: ours
export const isGap = (p) => !!p && p.kind === 'line-gap single' && isNum(p.ps);
export const chanceOf = (p) => (isGap(p) ? p.ps : p.ours);
// the pick's own send bar as the code holds it (board.py send_bars): a fouls over's is 25%, not the 20% of the rest (Football, 25 Dec 2026)
let BARS = null;
export const setBars = (b) => { BARS = b || null; };
export const sendBar = (p) => (BARS && BARS.fouls_over_on && isNum(BARS.fouls_over_edge) && p.sport === 'football' && /foul/i.test(p.stat || '') && p.side === 'over' ? BARS.fouls_over_edge : 0.2);
export function hardStats(p) {
  const bits = [];
  if (isNum(p.expected) && isNum(p.line)) bits.push(`we expect ${num(p.expected, 1)} v ${num(p.line, 1)}`);
  else if (isNum(chanceOf(p)) && isNum(p.needs)) bits.push(`${isGap(p) ? 'their line' : isCareful(p) ? 'careful' : 'ours'} ${pct(chanceOf(p))} v needs ${pct(p.needs)}${isGap(p) && isNum(p.ours) ? ` (our number ${pct(p.ours)})` : ''}`);   // a careful card's chance is the careful one
  if (isNum(p.med_o) || isNum(p.med_v)) bits.push(`median ${isNum(p.med_o) ? num(p.med_o, 1) : '–'} o · ${isNum(p.med_v) ? num(p.med_v, 1) : '–'} ${p.l10rel ? '≈h/a' : 'h/a'}`);
  if (p.hits10 || p.hits5) bits.push(`hits ${p.hits10 || '–'} · ${p.hits5 || '–'}${p.l10rel ? ' vs similar opponents' : ''}`);
  return bits.length ? `<span class="bl-stats muted">${esc(bits.join(' · '))}</span>` : '';
}
// a club pick's hard stats from the pre-game view's last-10 cell (fm/last10.py): the two medians and its line's hits at this venue,
// as the national teams' rows carry them (Rest's med_o, med_v, hits10, hits5); `pgm` {match: the view's match}. Nothing estimated:
// no cell, no stats
const SCOPE_ROW = { 'home team': 'h', 'away team': 'a', 'match total': 't' };
export function clubStats(p, pgm) {
  if (!p || p.sport !== 'football' || isNum(p.med_o) || isNum(p.med_v) || p.hits10) return p;
  const m = (pgm || {})[p.match];
  const row = SCOPE_ROW[String(p.scope || '').toLowerCase()];
  const r = m && row ? (m.rows || []).find((x) => x.row === row) : null;
  const c = r ? (r.cells || {})[p.stat] : null;
  if (!c || !c.last10) return p;
  const P = l10Pair(c.last10);
  const j = l10Judge(l10Vals(c), p.line, p.side);
  return { ...p, med_o: P && P.o ? P.o.med : null, med_v: P && P.v ? P.v.med : null,
    hits10: j ? `${j.k}/${j.n}` : null, hits5: j && isNum(j.k5) ? `${j.k5}/${j.n5}` : null, l10rel: !!(P && P.v && P.v.rel) };
}

// H331's honest overlay, PAPER (fm/honest.py; the user's yes 18 Nov 2026 07:27, DECISIONS 8569b5d0): a second number under the shown
// overlay, the shown overlay shrunk toward the book's line by what this kind of pick has delivered of our gap (its L); judged
// forward from 18 Nov. Display only: nothing reads it.
export function honestLine(p) {
  return p && isNum(p.honest)
    ? `<span class="small muted" title="H331 on paper: the share of our gap over the book's line that came back on this kind of pick, L ${esc(isNum(p.honest_L) ? p.honest_L.toFixed(2) : '?')}">honest ${spct(p.honest)} · paper</span>`
    : '';
}

// the pick's ONE record (the user's ask 15 Dec 2026 11:41, the board chat's dialog 11:42, "Drop both" 12:11): board.track_part's `track`
// (fm/track_record.py One): football's paper account, every other sport's All Paper group (each bet once), one pick per stat and match,
// settled, level stakes, and the picks sent to you beside it; nothing else. The tracked player-line record (`prec`, item 7a,
// fm/player_record.py) shows only on a card with no track; the record at the pick's own overlay band (24 Nov 2026) is gone.
const TRACK_TITLE = "Track record, level stakes: football's paper account, every other sport's All Paper (each bet once, one pick per stat "
  + 'and match, settled), and the picks sent to you beside it. The same number as Results. Then each team\'s own record (H610): our settled '
  + 'picks on that team (a player line: that player), same stat and side, won/settled, in this league and in all.';
const PREC_TITLE = "The record of this league, stat and side on player lines (settled, 20%+, each view once), then the sport's other leagues";
export const precLine = (p) => {
  const [one] = recordParts(p);                                    // the one wording (util.js recordParts)
  return one ? ` <span class="small muted prec" title="${p.track ? TRACK_TITLE : PREC_TITLE}">${recHtml(one)}</span>` : '';
};
// the same record on Today's list rows, one short line at 390 px (the Orchestrator's 12:26, 23 Nov 2026: "the list rows get a compact
// track, e.g. UCL +26%/23 · all +32%/103 · AEK –"; the full words on the opened card and in this line's title): board.track_part's `track_s`
export const trackLine = (p) => (p && p.track_s
  ? `<span class="bl-stats muted track-s" title="${esc(recordParts(p).join(' · '))}">${recHtml(p.track_s)}</span>`
  : '');
// an experimental cell (fm/experimental.py through board.exp_part; the user's Option 1 of 23 Nov 2026, DECISIONS 6b069d4e: lowest rank and
// the label everywhere): the tag on its rows and its card, the label's words in its title; every list here ranks it last (the sorts below)
export const expTag = (p) => (p && p.experimental ? `<span class="tier" title="${esc(p.experimental)}">🧪 experimental</span>` : '');
// the standard's one simple card (the user's choices of 26 Nov 2026, DECISIONS dc0cdece; the Orchestrator's 12:58 guide): on top the pick,
// its overlay, its tier and its stake (whether to bet reads from the stake); ⭐ a key pick (30%+ over the price, never an experimental
// cell's); the verdict's words, the record, the books, the 1-3 score and the run's tags folded below
// basketball's 1-3 tier (H540; the user's "Build it, deploy today", ~16:57 13 Dec 2026, DECISIONS a63d8d95): the card's overlay among
// basketball's settled picks of earlier days, in thirds (fm/basket_tier.py); its own field, never the football `tier`. Display only.
const BT_GLYPH = { 1: '●●●', 2: '●●○', 3: '●○○' };
const pc1 = (x) => `${x < 0 ? '−' : '+'}${Math.abs(x * 100).toFixed(1)}%`;
const btierOf = (t) => ((BTIERS && BTIERS.tiers) || []).find((x) => x.tier === t);
const btierSaid = (x) => `promised ${pc1(x.promised)}, came back ${pc1(x.back)} ±${(x.band * 100).toFixed(1)} on ${x.n}`;
export const btierChip = (p) => (p && p.sport === 'basketball' && BT_GLYPH[p.btier]
  ? `<span class="tier btier" title="${esc(`Basketball tier ${p.btier} of 3: this overlay among basketball's earlier picks, in thirds (H540)${btierOf(p.btier) ? `; ${BTIERS.label}: ${btierSaid(btierOf(p.btier))}` : ''}`)}">${BT_GLYPH[p.btier]} tier ${p.btier}</span> ` : '');
// the tiers' reading under basketball's picks: each tier's promised overlay beside the level return that came back, so the gap shows
export const btiersNote = (B) => (B && Array.isArray(B.tiers) && B.tiers.length
  ? `<p class="small btiers"><b>Basketball tiers</b> <span class="muted">(each pick's overlay among the earlier picks, in thirds; ${esc(B.label || '')}${B.verdict ? `: ${esc(B.verdict)}` : ''})</span><br>${B.tiers.map((x) => `${BT_GLYPH[x.tier] || ''} tier ${x.tier}: ${btierSaid(x)} <span class="muted">(${((x.promised - x.back) * 100).toFixed(1)} points short)</span>`).join('<br>')}</p>` : '');
export const tierChip = (p) => (tierWord(p) ? `<span class="tier" title="${esc(p.experimental || 'The stake test: 20%+ picks of this sport, stat and side')}">${esc(tierWord(p))}</span>` : '');
// H398's score (fm/score.py through board.score_part; the user's yes 14:10 26 Nov 2026): the decision overlay's percentile among the
// earlier picks of its sport's group, 0-100; none under 30 earlier picks
const SCORE_TITLE = 'Score 0-100: this pick\'s overlay against the earlier picks of its sport (100 = as high as any seen); none under 30 earlier picks';
export const scoreChip = (p) => (p && isNum(p.score) ? `<span class="tier score" title="${SCORE_TITLE}">score ${p.score}</span>` : '');
export const keyStar = (p) => (p && !p.experimental && keyPick(p) ? '<span class="key-star" title="A key pick: 30%+ over the price">⭐</span> ' : '');
// a line-gap single's first showing beside its newest (board.gap_first_part; the user's yes 14:18 of 23 Nov 2026, DECISIONS 8b89e13f):
// the gap singles' record keeps each view once, at its first showing, so a card whose bookmaker, price or stake moved since names it
const GAP_FIRST_TITLE = 'The gap singles\' record keeps each view once, at its first showing (logs/gap_singles_sent.csv)';
export const gapFirst = (p) => (p && p.gap_first ? `<span class="bl-stats muted" title="${GAP_FIRST_TITLE}">record: ${esc(p.gap_first)} (its first showing)</span>` : '');

// the card's one line (the user's of 26 Nov 2026 14:29 through the Orchestrator): "Thu 20:00 UK · (92) Hajduk Split v Sint-Truidense · ⭐
// Match fouls under 32.5 · UECL fouls Under: +16%/11 · +34%/116 · Stoiximan 1.85 · Overlay +47% · 🏅 proven · Stake £11 (plan £50)": the
// score in brackets before the match, the record inline (board.track_part's track_i), ONE overlay (the decision's; "honest" and the careful
// words in the details), the stake with the plan's figure in brackets where it differs; everything else folded below
const planOf = (p) => (isNum(p.plan_stake) && !(isNum(p.place) && p.place === p.plan_stake) ? ` (plan ${money(p.plan_stake, '£', 0, false)})` : '');
// the derby history line (the user's choice "Short + our line", 11:04 13 Dec 2026; board.derby_hist_part's today.derby_hist, put on
// the card by data.js): its own small row under the match on the compact lines, beside the derby label on the full card's line
const derbyHistRow = (p) => (p.derbyHist ? `<span class="bl-stats muted derby-hist">${esc(p.derbyHist)}</span>` : '');
export function pickLine(p, chip, gone = '') {
  return [`<span class="kick">${p.kick ? esc(kickUK(p.kick)) : '–'}</span>`,
    `<b class="${signClass(p.edge)}" title="Overlay: how far the price stands above our fair price${isCareful(p) ? ', on the careful chance' : ''}">${spct(p.edge)}</b>${isCareful(p) ? ' careful' : ''}`,
    `<button type="button" class="link pick-title" data-match="${esc(p.match)}">${esc(p.match)}</button>`,
    `${keyStar(p)}<b>${esc(p.bet)}</b>`,
    p.track_i ? `<span class="prec" title="${TRACK_TITLE}">${recHtml(p.track_i)}</span>` : '',   // coloured as the app (27 Nov 2026)
    `${chip} <b class="pick-price">${odds(p.price)}</b>`,
    p.experimental || ['PROVEN', 'behind'].includes(p.ptier) ? esc(tierWord(p)) : '',   // an experimental cell keeps its label (6b069d4e); the
    // stake test's 🏅 proven or ⚠️ behind its promise as the Parlay picks mark them (keypicks.js KP_MARK): the 20%+ figure that carried the
    // medal is off the record line since the ONE number (15 Dec 2026)
    p.derby ? `<span class="small">${esc(p.derby)}</span>` : '',   // H448: a derby's fouls or cards card (data.js, from today.derbies)
    p.derbyHist ? `<span class="small derby-hist">${esc(p.derbyHist)}</span>` : '',   // the fixture's own record (the user's 11:04 13 Dec 2026; today.derby_hist)
    ].filter(Boolean).join(' · ')
    + (gone || teamTag(p) ? ` <span class="pick-tags">${gone}${teamTag(p)}</span>` : '');   // a gone price and a basketball under's team line stay on top (341bab48)
}

// BB of the day, a PAPER test (H402's forward test; the user's yes of 26 Nov 2026; board.bb_day_part reads logs/bb_day.csv, which the daily
// run writes): the day's one or two Stoiximan builders by the frozen rule, each with a leg already sent as a pick; no stake, no verdict
// Winmasters v Stoiximan v ours (the user's ask, DECISIONS 47ebe114, 12 Dec 2026; board.py winmasters_view): each Winmasters team line of
// its latest read on the Greek SIM beside Stoiximan's latest and our forecast's mean; our side and the better book for it. Paper.
const WM_STAT = { ast: 'assists', reb: 'rebounds' };
export function wmCard(W, sport) {
  const rows = (W && W.rows) || [];
  if (!rows.length || !(sport === 'all' || sport === 'basketball')) return '';
  const at = (x, side) => (x && isNum(x[0]) ? `${num(x[0], 1)} @ ${odds(side === 'under' ? x[2] : x[1])}` : '–');
  const line = (r) => `<p class="small"><b>${esc(r.match)}</b> · ${esc(WM_STAT[r.stat] || r.stat)} ${esc(r.side)}: ours ${isNum(r.mu) ? num(r.mu, 1) : '–'}${r.our_side ? ` (${esc(r.our_side)})` : ''}
    · Stoiximan ${at(r.st, r.our_side)} · Winmasters ${at(r.wm, r.our_side)}${r.better ? ` → <b>${esc(r.better === 'same' ? 'the same' : r.better)}</b>` : ''}</p>`;
  const better = rows.filter((r) => r.better === 'Winmasters').length;
  return section(`Winmasters v Stoiximan v ours (${rows.length} lines, paper)`, `<p class="record-line">Winmasters the better book for our side on ${better} of ${rows.filter((r) => r.better).length}.</p>
    <div class="lines">${rows.map(line).join('')}</div>`, {
    wide: true, fold: 'today.winmasters', id: 'winmasters',
    sub: `Winmasters’ lines as read on the Greek SIM (${esc(ukHM(W.read_at) || '')} UK), Stoiximan’s latest and our forecast’s mean (the GBL for now). Our side is the over where our mean is above the line; the better book gives it the better line (lower for an over, higher for an under), at the same line the better price. Paper: nothing sent.`,
  });
}

// Pamestoixima's boosted builders, a daily list on paper (H615, REGISTER row 400; the user's dialog choice 16:39 17 Dec 2026; the card the
// Orchestrator's ask of 18:41): board.pame_boosts_part, logs/pame_boosts.json (scripts/pame_boosts.py). Pamestoixima's own boosted combos
// (goals or overs with corners) where our corners model gives +10% or more over the boosted price, by match, each with its own overlay
// band's record (each builder once, settled; the reading against luck, no ± on the board: H610); the no-view ones counted, not listed;
// stale when the newest read is over stale_hours old (Pamestoixima reads on the Greek SIM only). No stake, never a pick.
const BOOST_RD = { ahead: '▲ ahead', 'leaning ahead': '↗ leaning ahead', 'too early': '· too early', 'too few': '· too few', 'leaning behind': '↘ leaning behind', behind: '▼ behind' };
export const boostRecord = (r) => (!r || !isNum(r.back) ? null : `${spct(r.back)} (${r.combos}) ${BOOST_RD[verdict(r.back, r.band_se, r.combos).word]}`);
export function boostsCard(B, sport, now) {
  if (!B || !B.read_at || !(sport === 'all' || sport === 'football')) return '';
  const t = isNum(now) ? now : Date.now();
  const rows = (B.list || []).filter((r) => Date.parse(r.kick) > t);
  const age = (t - Date.parse(B.read_at)) / 3600e3;
  const stale = !(age <= (B.stale_hours || 12));
  const bar = isNum(B.bar) ? spct(B.bar) : '+10%';
  const by = new Map();
  for (const r of rows) { const k = `${r.match}|${r.kick}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const leg = (r) => `<li><span>${esc(r.label)}<span class="muted small"> · fair ${odds(r.fair)} · our chance ${pct(r.chance)} · ${recHtml(`our ${r.band || ''} builders ${boostRecord(r.record) || 'none settled'}`)}</span></span>
    <span class="pos small">${spct(r.overlay)}</span><b>${odds(r.price)}</b></li>`;
  const mini = (rs) => `<article class="mini">
    <div class="mini-top">${bookChip('Pamestoixima')}<span class="vchip v-paper">📄 PAPER</span><span class="muted small">${esc(kickUK(rs[0].kick))}</span></div>
    <p class="small" style="margin:0"><b>${esc(rs[0].match)}</b>${rs[0].league ? ` <span class="muted">(${esc(compName(rs[0].league))})</span>` : ''}</p>
    <ul class="legs">${rs.map(leg).join('')}</ul>
    ${rs.length > 1 ? `<div class="mini-foot"><span class="muted small">${rs.length} builders on one match: they win and lose together.</span></div>` : ''}
  </article>`;
  const recLine = (r) => `<li>${esc(r.band)}: ${recHtml(boostRecord(r) || '–')} <span class="muted small">· ${r.matches} match${r.matches === 1 ? '' : 'es'} · promised ${spct(r.promised)}</span></li>`;
  const ours = (B.record || []).filter((r) => r.view === 'our view'), book = (B.record || []).filter((r) => r.view === 'no view');
  return section(`Pamestoixima boosted builders (${rows.length}, paper)${stale ? ' · stale' : ''}`, `${stale ? `<p class="neg small">⚠ Stale: the newest Pamestoixima read was ${esc(kickUK(B.read_at))}${Number.isFinite(age) ? `, ${Math.round(age)} h ago` : ''} (it reads on the Greek SIM only): the prices may have moved.</p>` : ''}
    ${rows.length ? `<div class="minis">${[...by.values()].map(mini).join('')}</div>` : `<p class="muted">None at ${bar} or more on our corners still to play.</p>`}
    ${B.no_view ? `<p class="muted small">${B.no_view} more at the read with no view of ours (priced on the book’s own singles: the European cups, or no corners leg): not listed.</p>` : ''}
    ${ours.length ? `<p class="small"><b>Our view’s record by overlay band</b> <span class="muted">(each builder once, settled, level stakes)</span></p><ul class="plain small">${ours.map(recLine).join('')}</ul>` : ''}
    ${book.length ? `<details class="fold"><summary class="small">No view’s record (the book’s own prices)</summary><ul class="plain small">${book.map(recLine).join('')}</ul></details>` : ''}`,
  { wide: true, fold: 'today.boosts', id: 'boosts', sub: `Pamestoixima’s own boosted combos (goals and corners) where our corners model gives ${bar} or more over the boosted price, best first. Paper: no stake, never a pick; check the price on your screen. Read ${esc(kickUK(B.read_at))}.` });
}

export function bbDayCard(B) {
  if (!B || !Array.isArray(B.rows) || !B.rows.length) return '';
  const pc = (x) => (Number.isFinite(+x) && x !== '' ? `${Math.round(100 * +x)}%` : '–');
  const ln = (r) => `<div class="bet-line"><span class="bl-main"><span class="bl-bet">${esc(r.names || '')}</span>
      <span class="bl-match muted">${r.kickoff_utc ? esc(kickUK(r.kickoff_utc)) : ''} · ${esc(r.match || '')}</span>
      <span class="small muted">sent as picks: ${esc(r.sent_legs || '–')}</span></span>
      <span class="bl-side">${bookChip('Stoiximan')}<span class="bl-price">${odds(+r.price)}</span><span class="small">pays ${odds(+r.eff)} · ours ${pc(r.chance)}</span></span></div>`;
  return section(`BB of the day (paper test) · ${B.rows.length}`, `<p class="muted small">Paper only: no stake. Stoiximan builders with a leg already sent as a pick, the boost counted, best by Kelly; judged at 30 settled days (H402). Days logged: ${B.days || 0}.</p><div class="lines">${B.rows.map(ln).join('')}</div>`,
    { id: 'bbday', fold: 'bbday' });
}

// a trial's pick, named by its own reason (stat_case.reason: "Trial: new team (Hull), half stake."; 28 Dec 2026)
export const trialOf = (p) => (/Trial: (.+?), half stake/.exec(p?.why || '') || [])[1] || '';

export function pickCard(p, now) {
  const J = partsFor(p, BOARD);                                     // "Why this pick?" (football's from the feed, basketball's built here)
  const kick = p.kickAt ? p.kickAt.getTime() : null;
  const started = kick !== null && kick <= now;
  const live = liveState.get(p.key);
  const stand = live ? standing(p, live) : null;
  // the other bookmakers, and (basketball and tennis, 22 Oct 2026) the same view at another line: one card a view, never two
  const rivals = (p.rivals || []).filter((r) => r.book && (r.book !== p.book || (isNum(r.line) && r.line !== p.line)))
    .concat((p.big || []).filter((r) => r && r.book && isNum(r.price) && !(p.rivals || []).some((o) => o.book === r.book)));   // H425: a Novibet pick's big books, their own line (kept out of p.rivals)
  const moved = (p.moved || []).filter((m) => m && m.at);
  const sentTag = (p.keyval && !p.experimental ? '<span class="tag tag-key" title="Marked as the key value of the run">key value</span>' : '')
    + (p.fast ? '<span class="tag tag-fast" title="Found by the half-hourly fast lane">fast lane</span>' : p.sent ? '<span class="tag">sent</span>' : '');
  const gone = p.gone ? `<span class="tag tag-warn" title="${esc(goneWords(p))}">${esc(goneTag(p))}</span>` : '';
  // one score on top (the user, 31 Oct 2026, DECISIONS 77d8a88): signals, the run's tags and the top check in the card's
  // details, still shown; the top keeps the verdict, the 1-3 score, the price, overlay and amount. Confidence (High, Medium, Low)
  // retired for the 1-3 score the same morning (the user, about 07:40 UK): never shown
  const measures = `${isNum(p.signals) ? `<span class="tag">${p.signals} signal${p.signals === 1 ? '' : 's'}</span>` : ''}${sentTag}`
    // 🎯 the stat's sharp book, 📏 the books' games length (tennis aces and double faults): in the details, never in the score
    // (Rest's columns, the user's choices of 31 Oct 2026; each its own record on Results)
    + (p.sharp ? `<span class="tag${p.sharp === 'agrees' ? ' tag-fast' : ''}"${p.sharp_why ? ` title="${esc(p.sharp_why)}"` : ''}>🎯 sharp book: ${esc(p.sharp)}</span>` : '')
    + (p.length ? `<span class="tag${p.length === 'agrees' ? ' tag-fast' : ''}">📏 the books’ length ${esc(p.length)}</span>` : '');
  const changed = isNum(p.first_price) && isNum(p.price) && Math.abs(p.first_price - p.price) >= 0.01 ? `<span class="muted small">first ${odds(p.first_price)}</span>` : '';
  const liveBlock = live && live.state !== 'pre' ? `
    <div class="live-row">
      <span class="live-dot${live.state === 'in' ? ' on' : ''}" aria-hidden="true"></span>
      <b>${esc(live.score)}</b><span class="muted">${esc(live.clock)}</span>
      ${live.so !== null ? `<span class="live-count"><b>${num(live.so, 0)}</b> so far${isNum(live.heading) && live.state === 'in' ? `, heading for <b>${num(live.heading, 1)}</b>` : ''} · line ${num(p.line)}</span>` : '<span class="muted small">count not on the live feed</span>'}
      ${stand ? `<span class="pill pill-${stand.tone}">${esc(stand.word)}</span>` : ''}
    </div>
    ${live.so !== null ? progress(p, live) : ''}` : '';
  return `<article class="pick" data-key="${esc(p.key)}">
    <p class="pick-line">${pickLine(p, `${bookChip(p.book, { go: { tab: 'slices', f: { book: [p.book] }, rows: 'stat', cols: 'side' } })}`, gone)}</p>
    ${saferLine(p)}
    ${h462Line(p)}
    ${p.place_at ? `<div class="moved"><span>${esc(p.place_at)}</span></div>` : ''}
    ${moved.length ? `<div class="moved">${moved.map((m) => `<span>↪ ${money(m.place, '£', 0, false)} at ${bookChip(m.at)} ${esc(m.bet || '')} ${odds(m.price)}</span>`).join('')}</div>` : ''}
    ${liveBlock}
    ${placedControl(p)}
    <details class="why"><summary>${J ? 'Why this pick?' : 'Why, the checks and the rest'}</summary>
      ${verdictBar(p)}
      <p class="small muted pick-more">Stake <b>${amountOf(p).v}</b>${planOf(p)} · ${started ? (live && live.state === 'in' ? 'in play' : 'started') : until(kick - now)}${stakeDayNote(p.kick) ? ` · ${esc(stakeDayNote(p.kick))}` : ''} · ${esc(compName(p.comp))} · ${esc(amountOf(p).sub)}${strengthNote(p)}${changed}${p.stale ? `<span class="small muted">${esc(p.stale)}</span>` : ''}${isNum(p.over_price) ? `<span class="small muted">the over ${odds(p.over_price)}</span>` : ''}${isCareful(p) ? ` · ${esc(carefulWords(p))}` : ''}${honestLine(p)} ${p.url && /^https:\/\/(www\.stoiximan\.gr|superbet\.gr)\//.test(p.url) ? `<a class="link small" href="${esc(p.url)}" target="_blank" rel="noopener">open at ${esc(p.book)} ↗</a>` : ''}</p>
      <div class="pick-record"><span class="pick-tags">${tierBadge(p, TIER_ON, TIER_STATUS)}${btierChip(p)}${p.plan_set === 'level' ? '<span class="tier" title="A level pick: in the real-money plan at half stake, its own record (unproven)">🧪 level</span>' : ''}${extraLeague(p) ? '<span class="tier" title="The extra leagues: a lane still proving itself, its own record (Extra leagues on Results), never in the real-money plan">🧪 extra leagues</span>' : ''}${p.kind === 'line-gap single' && !isNum(p.tier) ? '<span class="tier t3" title="Not scored: a line-gap single (rule D on them is on Monday’s list)">—</span>' : ''}</span>${precLine(p)}</div>
      ${rivals.length ? `<div class="rivals">${rivals.map((r) => {
    const other = isNum(r.line) && isNum(p.line) && r.line !== p.line;          // another line of the same view: its own overlay
    const ov = isNum(r.edge) ? r.edge : overlayAt(chanceOf(p), r.price);
    return isNum(r.price)
      ? `<span class="rival">${bookChip(r.book)}${other ? ` <span class="muted">${esc(r.way || p.side || '')} ${num(r.line, 1)}</span>` : ''} ${odds(r.price)} <span class="${signClass(ov)}">${spct(ov)}</span>${r.stale ? ` <span class="muted small">${esc(r.stale)}</span>` : ''}${r.earlier ? ` <span class="muted small">earlier, ${esc(String(r.earlier).slice(5))}</span>` : ''}</span>`
      : `<span class="rival">${bookChip(r.book)} <span class="muted">line ${num(r.line, 1)}</span></span>`;
  }).join('')}</div>` : ''}
      ${J ? `${justifyHtml(p, J, now)}<h4 class="jrest">The checks and the rest</h4>` : ''}
      ${measures ? `<div class="pick-measures">${measures}</div>` : ''}
      ${p.top_check ? `<p class="small ${p.top_check.startsWith('Top pick: checked') ? 'pos' : 'neg'}" style="margin:0">${esc(p.top_check)}</p>` : ''}
      ${p.side_conf ? `<p class="small muted" style="margin:0">${esc(p.side_conf)}</p>` : ''}
      ${p.sharp_why ? `<p class="small muted" style="margin:0">${esc(p.sharp_why)}</p>` : ''}
      ${isNum(p.edge2) ? `<p class="small muted" style="margin:0">The second test, the overlay on the Poisson count: <b class="${signClass(p.edge2)}">${spct(p.edge2)}</b></p>` : ''}
      <div class="pick-chance">
        ${chanceBar(chanceOf(p), p.needs, p.bookp, p.one_sided)}${p.gap_first ? `<p class="small muted" title="${GAP_FIRST_TITLE}">record: ${esc(p.gap_first)} (its first showing)</p>` : ''}
        <div class="pick-levels">${isNum(p.expected) ? `We expect <b>${num(p.expected, 1)}</b>, they price <b>${num(p.theirs, 1)}</b> · ` : ''}fair ${odds(p.fair)} · ${extraLeague(p) ? 'one unit a pick (its own record)' : p.plan_set === 'level' ? `level stake ${money(p.stake, '£', 2, false)} (half the usual stake; its own record)` : `paper stake ${money(p.stake, '£', 2, false)}${isNum(p.plan_stake) ? ` · the plan’s ${money(p.plan_stake, '£', 0, false)}${p.plan_set === 'top' ? ' (●●●)' : ''}` : ''}`}</div>
      </div>
      ${trialOf(p) ? `<p class="small">🧪 <b>Trial</b>: ${esc(trialOf(p))}, half stake</p>` : ''}
      ${p.ref_line ? `<p class="muted small">👤 ${esc(p.ref_line)}</p>` : ''}
      ${p.b365 ? `<p class="muted small">${bookChip('bet365')} ${esc(p.b365)}</p>` : ''}
      ${p.pame ? `<p class="muted small">${bookChip('Pamestoixima')} ${esc(p.pame)}</p>` : ''}
      ${p.heat && !started ? heatNote(p) : ''}
      ${p.counted ? `<p class="muted small">Counted once in the record, as first shown: ${esc(p.counted.bet || '')} at ${esc(p.counted.book || '')} ${odds(p.counted.price)} (${spct(p.counted.edge)}), ${esc(String(p.counted.shown || '').slice(5))}.</p>` : ''}
      <p>${esc(p.why || 'No reason saved.')}</p>
      ${isNum(chanceOf(p)) && p.sport === 'football' && !extraLeague(p) && !isCareful(p) ? `<p class="small">Still over ${sendBar(p) > 0.2 ? `the ${pct(sendBar(p))} bar of fouls overs` : 'the 20% send bar'} down to <b>${odds((1 + sendBar(p)) / chanceOf(p))}</b>; break-even on ${isGap(p) ? 'its line\'s chance' : 'our chance'} at ${odds(1 / chanceOf(p))}.</p>` : ''}
      <p class="muted small">Shown ${p.runs > 1 ? `${p.runs} times, first at ${esc(p.first_at || '')} at ${odds(p.first_price)}` : `at ${esc(p.shown || '')}`}${p.read ? `; price read ${esc(ukStamp(p.read))}` : ''}. The bookmaker's own chance ${pct(p.bookp)}.</p>
      <div class="why-links">
        <button type="button" class="link" ${goAttr({ tab: 'slices', f: { stat: [p.stat], side: [p.side] }, rows: 'book', cols: 'comp' })}>How ${esc(p.stat)} ${esc(p.side)} has done</button>
        <button type="button" class="link" data-match="${esc(p.match)}">Everything on this match</button>
      </div>
    </details>
  </article>`;
}

// the pre-game view (scripts/pregame_view.py, lane L, the user's of 21-22 Oct 2026): each match a row a team and a match total,
// every stat ours / the bookmaker's level, the gap judged on the count's spread (🟢 0.6 and over, 🟡 0.4), ▼ we expect fewer,
// ▲ more, ⚠️ untested (the conversions always: H68), 🔀 the total agrees but the teams' shares do not
// gone from the book (12 Nov 2026): football's from the fast lane (true), basketball's from fm/gone.py ("gone from Superbet (read
// 19:40 UK)" or "moved: Superbet now 21.5 ..."); a short tag on every line it appears on, its words in the title
export const goneWords = (p) => (typeof p.gone === 'string' ? p.gone : 'The fast lane found this price gone');
export const goneTag = (p) => (typeof p.gone === 'string' && /^moved/.test(p.gone) ? 'line moved' : '⛔ gone from the book');
export const KEY_EDGE = 0.30;                                    // a key pick: 30%+ over the price (the user, 11 Nov 2026)
// H245's go-live (14 Nov 2026): a key pick is the card's own flag where the board set one (a national row judged on the careful
// overlay: fm.verdict.intl_is_key, 15% on it), else 30%+ on the whole percent as before; the words beside a careful overlay, as the slip
// says them: "on the careful chance 58% (ours 66%) · provisional"; the careful key line in words, from the feed (board.intl_view)
export const keyPick = (p) => (typeof p.is_key === 'boolean' ? p.is_key : isNum(p.edge) && ovWhole(p.edge) >= Math.round(KEY_EDGE * 100));
export const carefulWords = (p, chance = p.real_chance) => `on the careful chance${isNum(chance) ? ` ${pct(chance)}` : ''}${isNum(p.ours_raw) ? ` (ours ${pct(p.ours_raw)})` : isNum(p.ours) && !isCareful(p) ? ` (ours ${pct(p.ours)})` : ''} · provisional`;   // a card's `ours` is the careful chance: our own is ours_raw
export const carefulKeyAt = (careful) => `${careful && isNum(careful.key) ? `${Math.round(careful.key * 100)}%+ ` : ''}on the careful chance`;
const PG_EMOJI = { big: '🟢', some: '🟡' };
// a gap on a thin history (tennis, 31 Dec 2026; the user: the green dot on Cabrera v Liutova read as a bet while we held nine matches of
// each): the dot grey and "thin history: 9 matches" beside it. c.thin: the lesser of the two players' counted matches, written by
// scripts/tennis_pregame.py only where the pick rules' own limit is not met
const pgDot = (c) => (isNum(c.thin) ? `<span class="pg-thin">${PG_EMOJI[c.mark]}</span>` : PG_EMOJI[c.mark]);
const thinWords = (n) => `thin history: ${n} match${n === 1 ? '' : 'es'}`;
// a match's name as a tap to its sheet (the pre-game table, the picks, the record): every card that names a match opens it (23 Oct
// 2026: the gap slip's legs, the gap builders, the ideas and the angles named one and opened nothing)
const mLink = (match) => `<button type="button" class="link" data-match="${esc(match)}">${esc(match)}</button>`;
const PG_ARROW = { down: '▼', up: '▲' };
// each side's last 10 (fm/last10.py, the user's ask of 10 Nov 2026 through the orchestrator: England fouls "9.1 / 10.5 / 9" = ours /
// the line / the median of the side's own count in its last 10 matches; the match row the pooled totals of both sides' last 10;
// widened 07:3x: "add some visual too if something interesting or contradicting or agreeing with us in this view"): the median third,
// the count of matches behind it in brackets under 10; under the numbers k/n, how many of them landed on our side of the line (our
// pick's line and way on that cell, else our number against the book's line), ✓ agrees at 6+ of 10, ⚠ contradicts at 4 or fewer
// (no verdict under 5 matches); a fold a match draws them (built when opened). Display only: no send or stake changes (Rest tests
// whether "contradicts" is a real warning, part C of its test; the user decides after). The kind (overall, or home/away where
// Rest's table says so) in the title
const L10_KIND = { overall: 'overall', venue: 'home/away' };
// H232 (Rest's b1a0bd6d; PA's method check 12 Nov 2026 23:06; the user's "not relevant ... if level of opponent too different"): on
// the European cups' cells only, `last10.rel` is the venue list against similar opponents (a past match left out when its opponent's
// Elo then was over `band` from today's opponent's). Where it is, the hits, the venue median and the chart read it, marked ≈; the plain
// list (all games) stays a tap away in the fold. The six leagues and the national teams did not pass: no rel there
const l10Rel = (c) => (c && c.last10 && c.last10.rel && typeof c.last10.rel === 'object' ? c.last10.rel : null);
const l10Plain = (c) => (c && c.last10 && Array.isArray(c.last10.vals) ? c.last10.vals : []);
const l10Vals = (c) => { const r = l10Rel(c); return r && Array.isArray(r.vals) ? r.vals : l10Plain(c); };
const l10OppOf = (c) => { const r = l10Rel(c); return String((r && Array.isArray(r.vals) ? r.opp : c && c.last10 && c.last10.opp) || ''); };
export const relWords = (r) => (r ? `vs similar opponents (${isNum(r.band) ? `Elo within ${num(r.band, 0)}${r.widened ? ', widened' : ''}` : 'no cut: too few'}, rough across leagues)${r.out_elo ? `: ${r.out_elo} far opponent${r.out_elo === 1 ? '' : 's'} left out` : ''}` : '');
// a pick's way and line from its words ("Spain fouls over 10.5")
function wayLine(text) {
  const x = /\b(over|under)\s+(\d+(?:\.\d+)?)/i.exec(String(text || ''));
  return x ? { way: x[1].toLowerCase(), line: Number(x[2]) } : null;
}
// k of n on our side; the same for the newest 5 beside it (the user, 10 Nov 08:1x via the orchestrator: "3/5 hits"; recent form
// matters most for national teams, their own point of 7 Nov), shown only where there are more than 5; the one rule for both:
// ✓ at 60%+ (6+ of 10, 3+ of 5), ⚠ at 40% or less, none between and none under 5 matches
const l10Verdict = (k, n) => (n < 5 ? '' : k / n >= 0.6 ? 'agree' : k / n <= 0.4 ? 'contra' : '');
function l10Judge(vals, line, way) {
  if (!vals.length || !isNum(line) || !way) return null;
  const on = (v) => (way === 'over' ? v > line : v < line);
  const k = vals.filter(on).length, n = vals.length;
  const k5 = vals.slice(0, 5).filter(on).length, n5 = Math.min(5, n);
  return { k, n, way, line, v: l10Verdict(k, n), ...(n > 5 ? { k5, n5, v5: l10Verdict(k5, n5) } : {}) };
}
// a cell's: our side the pick's on that cell (`pk`: {way, line}), else our number against the line (a lean); none when level
// the book's line a cell is judged at: its main line where the view gives the book's level instead (the clubs': `last10.line`, the
// two-sided line nearest even, as stat_case.py reads the level from), else the book's own number when it is a line (x.5: the
// national teams'); none otherwise
const l10Line = (c) => (c && c.last10 && isNum(c.last10.line) ? c.last10.line : c && isNum(c.theirs) && Math.abs((c.theirs % 1) - 0.5) < 1e-6 ? c.theirs : null);
function l10Cell(c, pk) {
  if (!c) return null;
  const r = l10Rel(c);
  const tag = (j) => (j && r && Array.isArray(r.vals) ? { ...j, rel: r } : j);
  if (pk) return tag(l10Judge(l10Vals(c), pk.line, pk.way));
  const L = l10Line(c);
  if (!isNum(L) || !isNum(c.ours) || c.ours === L) return null;
  return tag(l10Judge(l10Vals(c), L, c.ours > L ? 'over' : 'under'));
}
const L10_MARK = { agree: ' ✓', contra: ' ⚠' };
const l10One = (k, n, v) => `<span class="l10-hit${v ? ` l10-${v}` : ''}">${k}/${n}${L10_MARK[v] || ''}</span>`;
// the newest 5 smaller and grey, its own ✓/⚠ dimmer, so one match can't outshout ten (the user via the orchestrator, 10 Nov 09:0x)
const l10Hit = (j) => (j ? `${l10One(j.k, j.n, j.v)}${isNum(j.k5) ? ` <span class="l10-5">· ${j.k5}/${j.n5}${j.v5 ? `<span class="l10-${j.v5}">${L10_MARK[j.v5]}</span>` : ''}</span>` : ''}` : '');
const L10_SAYS = { agree: 'agrees with us', contra: 'contradicts us' };
const l10Words = (j) => (j ? `${j.k} of their last ${j.n} at this venue${j.rel ? ` ${relWords(j.rel)},` : ''} ${j.way} ${num(j.line, 1)}${j.v ? `: ${L10_SAYS[j.v]}` : ''}${isNum(j.k5) ? `; ${j.k5} of the last ${j.n5}${j.v5 ? `: ${L10_SAYS[j.v5]}` : ''}` : ''}` : '');
// each cell's pick on the match (the national teams' view carries them): `${side}|${stat}` → {way, line}, the first one
function l10Picks(m) {
  const out = {};
  for (const p of m.picks || []) {
    const w = p.side && p.stat ? wayLine(p.pick) : null;
    if (w && !out[`${p.side}|${p.stat}`]) out[`${p.side}|${p.stat}`] = w;
  }
  return out;
}
// both medians (the orchestrator, 10 Nov 07:5x: "both side by side, winner bold"): overall and this venue's, the bold one the nearer in
// Rest's H206 test (fm/last10_choice.json; fm/last10.py's `kind` "venue" when it won there, `other` the one beside it)
function l10Pair(x) {
  if (!x || !isNum(x.med)) return null;
  const venue = x.kind === 'venue', oth = Array.isArray(x.other) && isNum(x.other[0]) ? { med: x.other[0], n: x.other[1] } : null;
  const shown = { med: x.med, n: x.n };
  const r = x.rel && typeof x.rel === 'object' && isNum(x.rel.med) ? { med: x.rel.med, n: x.rel.n, rel: x.rel } : null;   // H232: ≈
  return { venue, win: !!x.win, o: venue ? oth : shown, v: r || (venue ? shown : oth) };
}
// bold only where H206 found one median the nearer beyond luck (fm/last10.py's `win`; the orchestrator, 10 Nov 07:5x: clubs' side
// shots, goal kicks, corners and yellows at the venue, side throw-ins and match shots overall; nothing else, no national team)
function l10Title(c, d) {
  const P = l10Pair(c.last10);
  if (!P) return '';
  const one = (w, m) => (m ? `${w} ${num(m.med, d)} of ${m.n}` : '');
  return `median, last 10: ${[one('overall', P.o), one(P.v && P.v.rel ? `≈ home/away ${relWords(P.v.rel)}` : 'home/away', P.v)].filter(Boolean).join('; ')}${c.last10.since ? ` (since ${c.last10.since})` : ''}; ${P.win ? `the nearer beyond luck in our test (H206): ${P.venue ? 'home/away' : 'overall'}` : 'neither the nearer beyond luck in our test (H206)'}`;
}
function l10Meds(c, row, d) {
  const P = l10Pair(c.last10);
  if (!P) return '';
  const one = (lab, m, win) => (m ? `${lab} ${win ? `<b>${num(m.med, d)}</b>` : num(m.med, d)}${m.n < 10 ? `<span class="pg-n">(${m.n})</span>` : ''}` : '');
  return ` <span class="pg-med">${[one('o', P.o, P.win && !P.venue), one(`${P.v && P.v.rel ? '≈' : ''}${row === 'h' ? 'h' : row === 'a' ? 'a' : 'h/a'}`, P.v, P.win && P.venue)].filter(Boolean).join(' · ')}</span>`;
}
// H209's far mark (Next 11; fm/last10.py `far` from Rest's block, under test): ours far from the side's OVERALL last 10; its direction
// by our side (the pick's way, else our lean), Rest's rule (intl_send.badges far_dir): the median beyond ours on our side backs the
// pick, else it argues against it (the orchestrator, 15:4x: "far, against the pick" in the softer warning colour, "far, backs the
// pick" calm)
function l10Far(c, j) {
  const x = c && c.last10;
  if (!x || !x.far || !j) return null;
  const med = x.kind === 'venue' && Array.isArray(x.other) ? x.other[0] : x.med;
  if (!isNum(med) || !isNum(c.ours)) return null;
  return (j.way === 'under' ? med < c.ours : med > c.ours) ? 'backs' : 'against';
}
const L10_FAR = { backs: 'far, backs the pick', against: 'far, against the pick' };
function pgCell(c, split, d = 1, pk = null, row = '') {
  if (!c) return '<td class="muted">–</td>';
  const others = Object.entries(c.books || {}).filter(([b]) => b !== c.book).map(([b, v]) => `${b} ${num(v, d)}`).join(' · ');
  const j = l10Cell(c, pk);
  const mark = c.mark ? `${pgDot(c)}${PG_ARROW[c.arrow]}${num(Math.abs(c.diff), d)}` : '';
  const gap = (mark || j ? ` <span class="pg-gap">${mark}${mark && j ? ' ' : ''}${j && j.rel ? '≈' : ''}${l10Hit(j)}</span>` : '')
    + (mark && isNum(c.thin) ? `<span class="pg-gap muted">${thinWords(c.thin).replace(': ', ':<br>')}</span>` : '');   // two lines: the column no wider than it must be
  const fd = l10Far(c, j);
  const med = l10Meds(c, row, d) + (fd ? ` <span class="l10-far l10-far-${fd}">far</span>` : '');
  // a cell held on paper (the national teams' big Elo gaps, Rest's 1d72ea32, 8 Nov 2026): 📄, its reason in the title
  const held = c.held ? ' <span class="pg-held">📄</span>' : '';
  const title = [`${c.book || ''}${others ? `${c.book ? '; ' : ''}also ${others}` : ''}`, c.held || '', l10Title(c, d), l10Words(j),
    fd ? `${L10_FAR[fd]}: ours far from their own last 10 (under test)` : ''].filter(Boolean).join(' · ');
  return `<td title="${esc(title)}"${c.held ? ' class="muted"' : ''}><b>${num(c.ours, d)}</b> / ${isNum(c.theirs) ? num(c.theirs, d) : '–'}${med}${gap}${held}${split ? ' 🔀' : ''}</td>`;
}
export const l10Any = (games) => (games || []).some((m) => (m.rows || []).some((r) => Object.values(r.cells || {}).some((c) => c && c.last10)));
// under the table: what the numbers are, the H2H median of the match total where the sides met 3+ times, and the fold of charts
function l10Notes(m, cols, label, digits) {
  const has = m.rows.some((r) => cols.some((id) => r.cells[id] && r.cells[id].last10));
  if (!has) return '';
  const pk = l10Picks(m);
  const js = m.rows.flatMap((r) => cols.map((id) => l10Cell(r.cells[id], pk[`${r.row}|${id}`]))).filter(Boolean);
  const H = m.h2h || {};
  const h2h = cols.filter((id) => H[id] && isNum(H[id].med));
  const most = Math.max(0, ...h2h.map((id) => H[id].n));
  const met = h2h.length ? `<li>H2H median (${most} meetings): ${h2h.map((id) => `${esc((label[id] || id).toLowerCase())} <b>${num(H[id].med, digits[id])}</b>${H[id].n < most ? ` (${H[id].n})` : ''}`).join(' · ')}</li>` : '';
  const ag = js.filter((j) => j.v === 'agree').length, co = js.filter((j) => j.v === 'contra').length;
  const fold = js.length ? `<li><details class="fold l10-fold" data-l10="${esc(m.match)}" data-cols="${esc(cols.join(','))}"><summary class="small">Their last 10 against the line · <span class="l10-agree">✓ ${ag} agree</span>, <span class="l10-contra">⚠ ${co} contradict</span></summary><div class="l10-body"></div></details></li>` : '';
  const far = m.l10_far && m.rows.some((r) => cols.some((id) => r.cells[id] && r.cells[id].last10 && r.cells[id].last10.far))
    ? ` <b>far</b> (under test): ${esc(m.l10_far)}; in amber the record argues against our side, in green it backs it.` : '';
  const rel = m.rows.some((r) => cols.some((id) => l10Rel(r.cells[id])))
    ? ' ≈ (the European cups, H232 tested): the venue median and the hits count only opponents within 300 Elo of today’s, the last 10 reaching back; rough across leagues; all games under each chart.' : '';
  // the reading folded (390 px shots, 10 Nov 08:5x: eight lines pushed H2H and the bars down), H2H and the bars in sight
  return `<li><details class="fold"><summary class="small muted">Reading the medians and hits${js.length ? ` (✓ ⚠${far ? ' far' : ''}: information, not a tested warning)` : ''}</summary><p class="small muted">Under ours / the book’s: the median of their own last 10 matches, o overall and h or a at this venue (the match: both sides’ together), fewer matches in brackets; bold where one was the nearer beyond luck in our test (H206: our own number was nearer than both on every stat).${js.length ? ' Then how many of their last 10 at this venue (the home side at home, the away side away) landed on our side of the line, and of the newest 5: ✓ 6+ of 10 or 3+ of 5, ⚠ 4 or fewer or 2 or fewer: information, not a tested warning (H206, re-read monthly).' : ''}${far}${rel}</p></details></li>${met}${fold}`;
}
// a small bar chart of the last 10 (newest on the left), a bar over the line in one colour and under in the other; the line drawn
// across, ours dashed, the median a tick at the right edge; 390 px: three to a row
// each bar shaded by its opponent then against today's (Next 11; fm/last10.py `opp`, H154's Elo, similar within 150): darker
// stronger, between similar, lighter weaker
const L10_OPP = { s: 'a stronger opponent than today’s', e: 'an opponent like today’s', w: 'a weaker opponent than today’s' };
function l10Chart(vals, line, ours, med, what, opp = '') {
  const W = 100, H = 44, BW = 92;
  const top = Math.max(1, ...vals, isNum(line) ? line : 0, isNum(ours) ? ours : 0, isNum(med) ? med : 0) * 1.15;
  const y = (v) => H - (v / top) * H;
  const step = BW / vals.length, w = Math.max(0.8, step * 0.72);
  const bars = vals.map((v, i) => `<rect x="${(i * step + (step - w) / 2).toFixed(2)}" y="${y(v).toFixed(2)}" width="${w.toFixed(2)}" height="${(H - y(v)).toFixed(2)}" class="${v > line ? 'l10-o' : v < line ? 'l10-u' : 'l10-p'}${L10_OPP[opp[i]] ? ` l10-op-${opp[i]}` : ''}"><title>${esc(String(v))}${L10_OPP[opp[i]] ? ` v ${L10_OPP[opp[i]]}` : ''}${i === 0 ? ' (the newest)' : ''}</title></rect>`).join('');
  const across = (v, cls) => (isNum(v) ? `<line x1="0" x2="${BW}" y1="${y(v).toFixed(2)}" y2="${y(v).toFixed(2)}" class="${cls}" vector-effect="non-scaling-stroke"/>` : '');
  const tick = isNum(med) ? `<line x1="${BW + 2}" x2="${W}" y1="${y(med).toFixed(2)}" y2="${y(med).toFixed(2)}" class="l10-m" vector-effect="non-scaling-stroke"/>` : '';
  return `<svg class="l10-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(what)}"><line x1="0" x2="${BW}" y1="${H}" y2="${H}" class="l10-base" vector-effect="non-scaling-stroke"/>${bars}${across(line, 'l10-line')}${across(ours, 'l10-ours')}${tick}</svg>`;
}
// the fold's body (main.js fills it when it opens): a block a stat in the table's order, a chart a side and the match
export function l10Detail(m, stats, cols) {
  const label = Object.fromEntries((stats || []).map((s) => [s.id, s.label]));
  const digits = Object.fromEntries((stats || []).map((s) => [s.id, s.digits || 1]));
  const pk = l10Picks(m);
  const order = (cols || []).length ? cols : (stats || []).map((s) => s.id);
  const blocks = order.map((id) => {
    const d = digits[id] || 1;
    const parts = (m.rows || []).map((r) => {
      const c = r.cells && r.cells[id];
      const p = pk[`${r.row}|${id}`];
      const line = p ? p.line : l10Line(c);
      if (!c || !isNum(line) || !l10Vals(c).length) return '';
      const j = l10Cell(c, p);
      const who = r.row === 't' ? 'Match' : r.team;
      const rel = l10Rel(c), relOn = !!(rel && Array.isArray(rel.vals));
      const med = relOn && isNum(rel.med) ? rel.med : c.last10.med;
      // H232: the plain list (all games) a tap under the similar-opponents chart, its own hits
      const plain = relOn && l10Plain(c).length ? (() => {
        const jp = p ? l10Judge(l10Plain(c), p.line, p.way) : j ? l10Judge(l10Plain(c), line, j.way) : null;
        return `<details class="l10-all"><summary class="small muted">All games (${l10Plain(c).length})${jp ? ` · ${jp.k}/${jp.n}` : ''}</summary>${l10Chart(l10Plain(c), line, c.ours, c.last10.med, `${who} ${label[id] || id}: all games`, String(c.last10.opp || ''))}<p class="l10-sub muted">median ${num(c.last10.med, d)}</p></details>`;
      })() : '';
      return `<div class="l10-one"><p class="l10-cap"><b>${esc(who)}</b> ${relOn ? '<span class="l10-rel" title="vs similar opponents">≈</span> ' : ''}${l10Hit(j)}</p>${l10Chart(l10Vals(c), line, c.ours, med, `${who} ${label[id] || id}: ${l10Words(j) || `line ${line}`}`, l10OppOf(c))}
        <p class="l10-sub muted">${j ? `${esc(j.way)} ${num(line, 1)}${p ? ' (our pick)' : ''}` : `line ${num(line, 1)}`} · ours ${num(c.ours, d)} · median ${num(med, d)}${relOn && rel.out_elo ? ` · ${rel.out_elo} far left out` : ''}</p>${plain}</div>`;
    }).filter(Boolean);
    return parts.length ? `<p class="small l10-h"><b>${esc(label[id] || id)}</b></p><div class="l10-grid">${parts.join('')}</div>` : '';
  }).join('');
  const shaded = (m.rows || []).some((r) => Object.values(r.cells || {}).some((c) => c && c.last10 && l10OppOf(c)));
  const relAny = (m.rows || []).some((r) => Object.values(r.cells || {}).some((c) => l10Rel(c)));
  const key = `<p class="small muted l10-key">Their last 10 at this venue (the home side at home, the away side away; the match both), newest on the left: <i class="l10-sw l10-o"></i> over the line, <i class="l10-sw l10-u"></i> under. The line solid, ours dashed, the median the tick on the right.${shaded ? ' Each bar by its opponent against today’s (Elo): <i class="l10-sw l10-o l10-op-s"></i> stronger, <i class="l10-sw l10-o l10-op-e"></i> similar (within 150), <i class="l10-sw l10-o l10-op-w"></i> weaker.' : ''}${relAny ? ' ≈ vs similar opponents: a past match left out when its opponent was over 300 Elo from today’s (H232, tested on the European cups; rough across leagues); all games a tap under each chart.' : ''}</p>`;
  return blocks ? key + blocks : '<p class="muted small">No line to hold them against yet.</p>';
}
function pgConv(c) {
  if (!c) return '<td class="muted">–</td>';
  return `<td>${pct(c.ours)} / ${pct(c.theirs)}${c.mark ? ` <span class="pg-gap">${PG_EMOJI[c.mark]}${PG_ARROW[c.arrow]}${Math.round(Math.abs(c.diff) * 100)}</span>` : ''}</td>`;
}
// basketball's and tennis's views (the R14 task, 23 Oct 2026) share the table: no goals column, a stat's own digits (tennis's sets
// and tie-breaks two), the builder idea of two or more marked gaps at one bookmaker under it (paper)
export function pregameTable(m, stats) {
  const label = Object.fromEntries((stats || []).map((s) => [s.id, s.label]));
  const digits = Object.fromEntries((stats || []).map((s) => [s.id, s.digits || 1]));
  const cols = (stats || []).map((s) => s.id).filter((id) => m.rows.some((r) => r.cells[id]));
  const convs = ['accuracy', 'finishing'].filter((k) => m.rows.some((r) => r.conv && r.conv[k]));
  const split = new Set((m.splits || []).map((s) => s.stat));
  const goals = m.rows.some((r) => 'goals' in r && r.goals !== null);
  const untested = (id) => m.rows.some((r) => r.cells[id] && !r.cells[id].tested);
  const head = `<tr><th></th>${goals ? '<th>Goals</th>' : ''}${cols.map((id) => `<th>${esc(label[id] || id)}${untested(id) ? ' ⚠️' : ''}</th>`).join('')}${convs.map((k) => `<th>${k === 'accuracy' ? 'On target per shot' : 'Goals per on target'} ⚠️</th>`).join('')}</tr>`;
  const pk = l10Picks(m);
  const body = m.rows.map((r) => `<tr${r.row === 't' ? ' class="pg-total"' : ''}><th>${esc(r.team)}</th>${goals ? `<td>${isNum(r.goals) ? num(r.goals, 2) : '–'}</td>` : ''}${cols.map((id) => pgCell(r.cells[id], r.row === 't' && split.has(id), digits[id], pk[`${r.row}|${id}`], r.row)).join('')}${convs.map((k) => pgConv(r.conv && r.conv[k])).join('')}</tr>`).join('');
  const notes = (m.splits || []).map((s) => `<li>🔀 ${esc((label[s.stat] || s.stat).toLowerCase())}: the match total agrees; ${esc(s.down)} under, ${esc(s.up)} over <span class="muted">(paper)</span></li>`).join('');
  const combo = m.combo ? `<li>🧩 at ${esc(m.combo.book)}: ${esc(m.combo.legs.map((l) => `${l.row === 't' ? 'match' : l.team} ${(label[l.stat] || l.stat).toLowerCase()} ${l.way} (ours ${num(l.ours, 1)}, theirs ${num(l.theirs, 1)})`).join(' + '))} <span class="muted">(builder idea: paper)</span></li>` : '';
  // e.g. basketball's "no Pamestoixima counts yet" (27 Oct 2026); a long one (the national teams' 13 lines at 390 px) folded, the
  // counts the most room (10 Nov 2026)
  const note = !m.note ? '' : String(m.note).length <= 160 ? `<li class="muted">${esc(m.note)}</li>`
    : `<li><details class="fold"><summary class="small muted">About these numbers</summary><p class="small muted">${esc(m.note)}</p></details></li>`;
  const l10 = l10Notes(m, cols, label, digits);
  const thin = m.thin ? `<li>${esc(m.thin)}</li>` : '';             // whose matches are few, and what the pick rules need (tennis)
  return `<div class="pg-wrap"><table class="pg">${head}${body}</table></div>${notes || combo || note || l10 || thin ? `<ul class="plain small">${thin}${notes}${combo}${note}${l10}</ul>` : ''}`;
}
export function pgLine(m, stats) {
  const label = Object.fromEntries((stats || []).map((s) => [s.id, s.label]));
  const gaps = [];
  for (const r of m.rows) for (const [id, c] of Object.entries(r.cells)) if (c.mark) gaps.push({ r, id, c });
  gaps.sort((a, b) => isNum(a.c.thin) - isNum(b.c.thin) || Math.abs(b.c.sd) - Math.abs(a.c.sd));     // a thin history's after the others
  const top = gaps.slice(0, 3), thin = top.filter((g) => isNum(g.c.thin)).map((g) => g.c.thin);
  const said = top.map((g) => `${pgDot(g.c)} ${esc(g.r.row === 't' ? 'match' : g.r.team)} ${esc((label[g.id] || g.id).toLowerCase())} ${PG_ARROW[g.c.arrow]}${num(Math.abs(g.c.diff), 1)}`);
  if (thin.length) said[said.length - 1] += ` (${thinWords(Math.min(...thin))})`;
  return `<button type="button" class="bet-line" data-match="${esc(m.match)}"><span class="bl-main"><span class="bl-bet">${esc(m.match)}</span><span class="bl-match muted">${esc(dayLabel(ukDay(m.kick) || '').slice(0, 3))} ${esc(ukHM(m.kick))} · ${esc(compName(m.comp))} · ${said.length ? said.join(' · ') : 'no big gap'}${(m.splits || []).length ? ' · 🔀' : ''}</span></span></button>`;
}

// NHL and basketball, each its own folded section (the user, 4 Nov 2026 about 06:00 UK: "start flowing picks and stats for the NHL in
// the dashboard, and the NBA, and expand picks"): the sport's picks still to start, a line each with its verdict (the filters above
// cover them); a gap table a game, ours against each book's own number per team and the match (basketball's pre-game view, the NBA's
// games in it; the NHL's from its lane's judged pass, the players with the biggest gaps under them), 🟢🟡 on the count's spread as
// football's, ▲ we expect more, ▼ fewer; and the sport's rows of "How our best bets are doing"
const SPORT_DAY = {
  basketball: { title: 'Basketball', none: 'No basketball pick open right now.',
    sub: 'The team counts sent 🧪 unproven, your call (their own record); the player lines on paper. Each game: our number against each book’s own, per team and the match. Tap a game for its table.' },
  nhl: { title: 'NHL', none: 'No NHL pick open right now.', toBet: 'No NHL pick to bet', paperSet: 'held',
    sub: 'Shots on goal sent 🧪 unproven, your call (their own record). Each game: our shots against each book’s own number (its main line’s chance as a count), per team, the match and the players with the biggest gaps. The lane judges at 16:15 and 22:30 UK.' },
  nfl: { title: 'NFL', none: 'No NFL pick open right now.', toBet: 'No NFL pick to bet', paperSet: 'paper',
    sub: '📄 Paper only (H433, from 28 Nov 2026): passing, rushing and receiving yards and receptions at Kambi and bet365, our v0 against the books’ de-margined chance, picks at 20%+ at half Kelly, settled from nflverse. Never sent or placed. The lane judges at about 16:15 and 22:30 UK.' },
  amfootball: { title: 'American football 🏈', none: 'No NFL or NCAAF pick open right now.', toBet: 'No American football pick to bet', paperSet: 'paper',
    sub: '📄 Paper only: the NFL (H433) and the NCAAF (H437) together, each pick tagged with its league. Passing, rushing and receiving yards and receptions at Kambi and bet365, our v0 against the books’ de-margined chance, picks at 20%+ at half Kelly. Never sent or placed; each league its own record (Results: NFL paper picks, NCAAF paper picks).' },
  ncaaf: { title: 'NCAAF', none: 'No college football pick open right now.', toBet: 'No NCAAF pick to bet', paperSet: 'paper',
    sub: '📄 Paper only (H437, from 28 Nov 2026): college player yards and receptions at Kambi and bet365, H433’s v0 on ESPN’s box scores, picks at 20%+ at half Kelly, settled from the game’s own box score. Never sent or placed.' },
};
function gapsSaid(m, label) {
  const gaps = [];
  for (const r of m.rows || []) for (const [id, c] of Object.entries(r.cells || {})) if (c && c.mark) gaps.push({ r, id, c });
  gaps.sort((a, b) => Math.abs(b.c.sd) - Math.abs(a.c.sd));
  return gaps.slice(0, 3).map((g) => `${PG_EMOJI[g.c.mark]} ${esc(g.r.row === 't' ? 'match' : g.r.team)} ${esc((label[g.id] || g.id).toLowerCase())} ${PG_ARROW[g.c.arrow]}${num(Math.abs(g.c.diff), 1)}${g.c.held ? ' 📄' : ''}`).join(' · ') || 'no big gap';
}
function bestLines(EW, sp) {
  return bestRows(EW).filter((b) => inSport(b.sport, sp)).map((b) => {
    const r = b.row;
    return `<li><b>${esc(b.label)}</b>: ${r && r.n ? `${r.n} bet${r.n === 1 ? '' : 's'}, won ${pct(r.won)} (we said ${pct(r.said)}), return ${spct(r.return)}${isNum(r.luck) ? ` ±${pct(r.luck)}` : ''}: ` : ''}${esc(verdictWord(r))}</li>`;
  }).join('');
}
// 🔎 Today's gaps, a deep look (Rest's gap verdicts, scripts/gap_verdicts.py, the user's "approach this programmatically" of 5 Nov
// 2026; the orchestrator's ask, the Telegram message's own source): every 🟢/🟡 gap on the pre-game view through the senders' own
// rules, a block a match with a BET or a MIDDLE (its stake by rule), the rest one line with why each was skipped
const GAP_WHY = { bias: 'a known bias in our number', range: 'the price outside 1.50-3.50', untested: 'our number untested here', bar: 'under the bar',
  price: 'no price worth it at the line', 'test-rule': 'outside the test’s rules', kept: 'kept back', 'same-view': 'the same view as a pick', test: 'the European test',
  picked: 'a pick', old: 'an old read (over an hour): re-read it before a stake' };
const GAP_STAT = { fouls: 'fouls', offsides: 'offsides', shots: 'shots', sot: 'shots on target', corners: 'corners', throwins: 'throw-ins', goalkicks: 'goal kicks', tackles: 'tackles' };
function gapAmount(r) {
  const rule = String(r.stake_rule || '');
  if (rule.startsWith('unproven')) return { mark: '🧪', words: 'unproven: your call, no stake set' };
  if (!isNum(r.stake) || r.stake <= 0) return { mark: '📄', words: 'paper only today (the plan places nothing)' };
  return { mark: '✅', words: `${money(r.stake, '£', 2, false)} (${rule.startsWith('a tested pick') ? 'a sent pick, the plan’s amount' : rule === 'the European test' ? 'the European test' : esc(rule)})` };
}
export function gapsCard(G, now) {
  const rows = ((G && G.rows) || []).filter((r) => { const t = Date.parse(r.kickoff_utc); return !Number.isFinite(t) || t > now - 2 * 3600e3; });
  if (!rows.length) return '';
  const by = new Map();
  for (const r of [...rows].sort((a, b) => String(a.kickoff_utc).localeCompare(String(b.kickoff_utc)) || String(a.match).localeCompare(String(b.match)))) {
    if (!by.has(r.match)) by.set(r.match, []);
    by.get(r.match).push(r);
  }
  const who = (r) => (r.row === 't' ? 'the match' : r.team);
  const nums = (r) => `ours ${num(r.ours_adj, 1)}, ${esc(r.theirs_book || 'the book')} ${num(r.theirs, 1)}${isNum(r.real) ? `, the books’ real line about ${num(r.real, 1)}` : ''}`;
  const old = (r) => (r.fresh === false && isNum(r.bet_age_h) ? ` <span class="neg small">read ${num(r.bet_age_h, 1)} h ago</span>` : '');
  // an earlier run's pick the latest run dropped (its line or price moved): Rest's DROPPED verdict (from 5 Nov's 17:00 run), or before it
  // a tested pick "not on today's page"; never a bet now (one view, one pick)
  const dropped = (r) => r.verdict === 'DROPPED' || (r.verdict === 'BET' && /not on today/.test(String(r.stake_rule || '')));
  const blocks = [], skipped = [];
  for (const [match, rs] of by) {
    const plays = rs.filter((r) => r.verdict === 'BET' || r.verdict === 'MIDDLE' || r.verdict === 'DROPPED');
    if (!plays.length) { skipped.push({ match, rs }); continue; }
    const lines = plays.map((r) => {
      const a = gapAmount(r);
      // (Rest's DROPPED bet text ends with its book's line now: "... as picked; Stoiximan now: over 11.5 at 1.95")
      if (dropped(r)) return `<li>📄 <b>Not today</b>, an earlier pick the latest run dropped (its line or price has moved). Don’t bet it: ${esc(r.bet)}.<br><span class="muted small">${nums(r)}</span></li>`;
      if (r.verdict === 'BET') return `<li>${a.mark} <b>BET</b> ${esc(r.bet)}: ${a.words}${old(r)}<br><span class="muted small">${nums(r)}</span>${trackLine(r)}</li>`;
      const win = `${Math.round(r.mid_low + 0.5)}${r.mid_high - r.mid_low > 1 ? `-${Math.round(r.mid_high - 0.5)}` : ''}`;
      return `<li>↔️ <b>MIDDLE</b> ${esc(who(r))} ${esc(GAP_STAT[r.stat] || r.stat)}: over ${num(r.mid_low, 1)} at ${esc(r.mid_over_book)} ${odds(r.mid_over_price)} (${money(r.mid_stake_over, '£', 2, false)})
        + under ${num(r.mid_high, 1)} at ${esc(r.mid_under_book)} ${odds(r.mid_under_price)} (${money(r.mid_stake_under, '£', 2, false)}): both win on ${win} (our chance ${pct(r.mid_in_ours)}),
        worth ${spct(r.mid_ev_ours)}; ${a.words}${old(r)}<br><span class="muted small">${nums(r)}</span></li>`;
    });
    const skips = rs.filter((r) => r.verdict === 'SKIP').map((r) => `${esc(who(r))} ${esc(GAP_STAT[r.stat] || r.stat)} ${r.lean === 'under' ? '▼' : '▲'} (${esc(GAP_WHY[r.funnel] || r.funnel)})`);
    blocks.push(`<div class="gap-match"><p><b>${esc(match)}</b> <span class="muted small">${esc(compName(rs[0].comp))} · ${esc(ukHM(rs[0].kickoff_utc))} UK</span></p>
      <ul class="plain small lines-text">${lines.join('')}${skips.length ? `<li class="muted">SKIP ${skips.join('; ')}</li>` : ''}</ul></div>`);
  }
  const why = {};
  for (const s of skipped) for (const r of s.rs) why[r.funnel] = (why[r.funnel] || 0) + 1;
  const n = (v) => rows.filter((r) => r.verdict === v && !dropped(r)).length;
  const nDropped = rows.filter(dropped).length;
  const rest = skipped.length ? `<p class="muted small"><b>Skipped</b> (${skipped.length} match${skipped.length === 1 ? '' : 'es'}): ${skipped.map((s) => `${esc(s.match)} ${esc(ukHM(s.rs[0].kickoff_utc))}`).join(', ')}.
    Why: ${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${esc(GAP_WHY[k] || k)} ${c}`).join('; ')}.</p>` : '';
  return section(`🔎 Today’s gaps, a deep look (${n('BET')} bet · ${n('MIDDLE')} middle · ${n('SKIP')} skipped${nDropped ? ` · ${nDropped} not today` : ''})`, `${blocks.join('')}${rest}`,
    { sub: `Every 🟢/🟡 gap on the pre-game view put through the senders’ own rules${G.made ? ` (made ${esc(ukHM(G.made))} UK)` : ''}: ✅ a sent pick or the European test at its stake, 🧪 unproven: your call, 📄 paper, ↔️ a middle (both sides at two books). The same as the Telegram message.`,
      id: 'gaps', wide: true, fold: 'today.gaps' });
}

// Live's sends of 5 Nov 2026 on the board the same day (the user's rule: every send shows on the board; the orchestrator's ask):
// the in-play unders (scripts/inplay_unders.py, H123 fouls and H127 throw-ins at Superbet's main line) and the sure middles in
// real money (scripts/sure_middles.py). Each its own record; the record over time is in "How our best bets are doing" (best.js).
const INPLAY_TEST = { H123: 'the in-play fouls test, H123', H127: 'the in-play throw-ins test, H127' };
export function inplayCard(rows, now) {
  // sent, "held: <why>" (game changed; the second half on, 30 Dec 2026; no live count) or "not sent: Telegram refused"; any other status is no send and never shown as one
  const held = (r) => String(r.status || '').startsWith('held');
  const isRefused = (r) => String(r.status || '').startsWith('not sent');
  const day = (rows || []).filter((r) => { const t = Date.parse(r.at); return Number.isFinite(t) && t > now - 24 * 3600e3 && (r.status === 'sent' || held(r) || isRefused(r)); });
  if (!day.length) return '';
  const sent = day.filter((r) => r.status === 'sent');
  const kept = day.filter(held);
  const refused = day.filter(isRefused);
  const why = (r) => { const w = String(r.status).replace(/^held:?\s*/, ''); return w === 'the second half on' ? 'the second half had begun' : w || 'no reason logged'; };
  const what = (r) => `${r.team ? `${esc(r.team)} ${esc(r.stat)}` : `the match’s ${esc(r.stat)}`} under ${num(r.line, 1)}`;
  const state = (r) => `${num(r.minute, 0)}’ ${esc(r.score || '')}`;
  const result = (r) => (r.won === true ? `<span class="pos">✅ won</span>: ${num(r.final, 0)}` : r.won === false ? `<span class="neg">❌ lost</span>: ${num(r.final, 0)}`
    : '<span class="muted">open: settles on the full-time count</span>');
  // the marks the Telegram message uses: 💷 real money (the log's own stake), 📄 paper (30 Dec 2026: the card said "no stake suggested" on real ones)
  const isReal = (r) => isNum(r.stake) && r.stake > 0;
  const staked = (r) => (isReal(r) ? `<b>stake ${num(r.stake, Number.isInteger(r.stake) ? 0 : 2)}</b>, real money` : r.stake === 0 ? 'paper, no stake' : 'no stake logged');
  const line = (r) => `<li>${isReal(r) ? '💷' : r.stake === 0 ? '📄' : '🧪'} <b>${what(r)}</b> @ ${odds(r.price)} at Superbet · ${esc(r.match)} <span class="muted">(${esc(compName(r.comp))}, ${state(r)}, sent ${esc(ukHM(r.at))} UK)</span><br>
    ${isNum(r.ours) ? `our chance ${pct(r.ours)} (${spct(r.edge)}) · ` : ''}${esc(INPLAY_TEST[r.rule] || r.rule || '')} · ${staked(r)} · ${result(r)}${trackLine(r)}</li>`;
  const done = sent.filter((r) => r.won === true || r.won === false);
  const level = done.reduce((s, r) => s + (r.won ? r.price - 1 : -1), 0);
  const tally = done.length ? ` In the last day: ${done.filter((r) => r.won).length} of ${done.length} settled won, ${money(level, '', 0)} at a unit a line.` : '';
  const paid = done.filter(isReal), paidOn = paid.reduce((s, r) => s + r.stake, 0), back = paid.reduce((s, r) => s + r.stake * (r.won ? r.price - 1 : -1), 0);
  const realTally = paid.length ? ` Real money at the sent prices: ${paid.filter((r) => r.won).length} of ${paid.length} won, ${money(back, '', 0)} on ${num(paidOn, 0)}.` : '';
  return section(`🧪 In-play unders sent (${sent.length}${kept.length ? ` · ${kept.length} held` : ''})`,
    `${sent.length ? `<ul class="plain small lines-text">${sent.map(line).join('')}</ul>` : '<p class="empty">None sent in the last day: each line that qualified is below, with why.</p>'}
    ${[...new Set(kept.map(why))].map((w) => `<p class="muted small"><b>Held, ${esc(w)}</b> (never sent): ${kept.filter((r) => why(r) === w).map((r) => `${esc(r.match)}, ${what(r)} (${state(r)})`).join('; ')}.</p>`).join('')}
    ${refused.length ? `<p class="neg small">Not sent (Telegram refused): ${refused.map((r) => `${esc(r.match)}, ${what(r)}`).join('; ')}.</p>` : ''}`,
    { sub: `The Telegram message’s lines, the last 24 hours: unders at Superbet’s main line, sent at half time in calm games only (the six leagues and the European cups). 💷 Real money at the stake shown, 📄 paper; their own record.${tally}${realTally}`,
      id: 'inplay', wide: true, fold: 'today.inplay' });   // folded always, at the bottom (the user, 7 Nov 2026: "no need on top")
}

// live tennis tracked, not sent (6 Nov 2026, the user's answer in DECISIONS 9590d17: the sends stopped, tracking kept; Live's
// logs/tennis_live_tracked.csv): the last day's suggestions that would have gone out, a line each, 📄, each its result once settled
export function liveTrackedCard(bets, now) {
  const day = (bets || []).filter((r) => r.set === 'livetracked' && r.sport === 'tennis' && r.kickAt && now - r.kickAt <= 864e5)
    .sort((a, b) => b.kickAt - a.kickAt);
  if (!day.length) return '';
  const res = (r) => (r.status === 'won' ? '<span class="pos">✅ won</span>' : r.status === 'lost' ? '<span class="neg">❌ lost</span>' : r.status === 'void' ? 'void' : '<span class="muted">open</span>');
  return section(`📄 Live tennis, tracked not sent (${day.length})`, `<ul class="plain small lines-text">${day.map((r) => `<li><b>${esc(r.bet)}</b> @ ${odds(r.price)} at Superbet · ${esc(r.match)}
    <span class="muted">(${esc(r.comp)}, ${esc(ukHM(r.kickAt))} UK)</span> · ${spct(r.edge)} · ${res(r)}</li>`).join('')}</ul>`,
  { sub: 'What live tennis would have sent under the old rule, tracked to learn: nothing goes to Telegram (your answer of 6 Nov). Its record is Results’ “Live tracked, not sent”.', id: 'livetracked', wide: true, fold: 'today.livetracked' });
}

export function middlesCard(rows, now, sport = 'all') {
  // today's only (the user, 7 Nov 2026: "today is another day"): still to start, or started on today's staking day (Greek), waiting or
  // settled; an earlier day's, and the settled total, are Results' (the set "middles", its record with the luck band)
  const { shown: keep, earlierWaiting } = middlesShown(rows, now, sport);
  if (!keep.length) return '';
  const when = (t) => (ukDay(t) === ukDay(new Date(now)) ? ukHM(t) : `${dayLabel(ukDay(t) || '').slice(0, 3)} ${ukHM(t)}`);
  const win = (lo, hi) => { const a = Math.round(lo + 0.5), b = Math.round(hi - 0.5); return a === b ? `${a}` : `${a}-${b}`; };
  const stake = (r) => (r.over_stake || 0) + (r.under_stake || 0);
  const toPlace = (r) => !r.settled && Date.parse(r.start) > now;
  const result = (r) => {
    if (r.void) return `↩️ Void (${esc(r.void)}): both stakes back.`;
    if (r.settled && isNum(r.profit)) return `${r.profit > 0.5 * stake(r) ? '✅✅ Both won' : '✅ One leg won'} on ${num(r.actual, 0)}: <b class="${signClass(r.profit)}">${money(r.profit, '£', 0)}</b>.`;
    return `<span class="muted">${toPlace(r) ? 'Not started yet' : 'Started, waiting for its count'}: settles on ${esc(r.source || 'the count')}.</span>`;
  };
  const card = (r) => `<div class="gap-match"><p><b>${esc(r.match)}</b> <span class="muted small">${r.sport === 'tennis' ? 'Tennis' : 'Football'} · ${esc(when(r.start))} UK · ${esc(r.count || '')}</span></p>
    <ul class="plain small"><li>Over ${num(r.over_line, 1)} at ${esc(r.over_book)} @ ${odds(r.over_price)}: <b>${money(r.over_stake, '£', 2, false)}</b></li>
      <li>Under ${num(r.under_line, 1)} at ${esc(r.under_book)} @ ${odds(r.under_price)}: <b>${money(r.under_stake, '£', 2, false)}</b></li>
      <li>At worst ${money(r.worst, '£', 2)}; on ${win(r.over_line, r.under_line)} both win: ${money(r.inside, '£', 2)}. <span class="muted">Sent ${esc(ukHM(r.sent))} UK, prices read ${esc(r.read || '–')} UK.</span></li>
      <li>${result(r)}</li></ul></div>`;
  const open = keep.filter(toPlace);
  const later = earlierWaiting.length ? ` ${earlierWaiting.length} from an earlier day still waiting for its count.` : '';
  return section(`💶 Sure middles, real money (${keep.length}${open.length ? ` · ${open.length} still to start` : ''})`, keep.map(card).join(''),
    { sub: `A middle that can’t lose at the prices posted: an over at one book and an under at a higher line at another, about £20 split so either miss is break-even or better, at most £100 a match day. Place the legs in the Telegram message’s order, each price still there. Today’s only: earlier days and the record are on Results.${later}`,
      actions: `<button class="link" ${goAttr({ tab: 'results', sport: sport === 'tennis' ? 'tennis' : 'football', set: 'middles' })}>Record →</button>`,
      id: 'middles', wide: true, fold: open.length ? null : 'today.middles' });
}

// the parlay suggestions (fm/pf.py suggest, the feed's today.parlay_style; PA, the user's ~12:3x of 9 Nov 2026: "maximum profit, with
// overlay, and where saturation starts per data", "mixing our top performers ... never on target or corners"): each book the user holds,
// its legs from the strong cells numbered best first, and each size 2-6 taking legs 1 to n, with its price, our chance, the overlay and
// the word from its record (where more legs stop paying). On paper, your call: their own record on Results.
const PS_MARK = { "the record's sweet spot": '🎯 ', 'lottery, too few wins to judge': '🎲 ' };
export function parlayStyleCard(PS) {
  if (!PS || !PS.day || (!(PS.books || []).length && !PS.passed && !PS.out)) return '';   // a day without football: no card
  const cells = PS.cells || {};
  const cellWords = (cells.list || []).map((c) => `${c.stat}${c.side ? ` ${c.side}` : ''}`).join(', ');
  const sizeRow = (z) => `<li><span><b>${z.n} legs</b> <span class="muted small">(legs 1-${z.n})</span> · ${PS_MARK[z.word] || ''}${esc(z.word || '')}</span>
    <span class="muted small">our chance ${Math.round(100 * z.chance)}% · ${spct(z.ov)}</span><b>${odds(z.price)}</b></li>`;
  const legRow = (x, i) => `<li><span>${i + 1}. ${esc(x.bet)}${x.cup ? ` <span class="tag">${esc(x.cup)}</span>` : ''}</span>
    <span class="muted small">${esc(x.match)} · ${esc(x.kick)} UK · ours ${Math.round(100 * x.ours)}% · ${spct(x.ov)}</span><b>${odds(x.price)}</b></li>`;
  const why = Object.entries(PS.why_out || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(k)} ${n}`).join(', ');
  const body = (PS.books || []).length ? `<div class="minis">${PS.books.map((b) => `<article class="mini">
    <div class="mini-top">${bookChip(b.book)}<span class="vchip v-paper">📄 your call</span></div>
    <ul class="legs">${b.sizes.map(sizeRow).join('')}</ul>
    <details class="fold"><summary class="small">The ${b.legs.length} legs, best overlay first</summary><ul class="legs">${b.legs.map(legRow).join('')}</ul></details>
  </article>`).join('')}</div>`
    : `<p class="muted">No bookmaker has two legs today that pass${PS.passed || PS.out ? ` (${PS.passed || 0} picks passed, ${PS.out || 0} out${why ? `: ${why}` : ''})` : ''}.</p>`;
  const how = `<details class="fold"><summary class="small">How the legs are chosen</summary><p class="muted small">Legs from the strong cells (${esc(cellWords || 'none')}; ${esc(cells.source || '')}) and your filter: no ●○○, priced 1.60+, a stake of 10+, never on target, goal kicks, corners, tackles or builders, the cups named. The strongest leg a match, best overlay first, at each book’s own price. Our chance multiplies the legs’ (different matches). Each size’s word is its record on these cells (seen data, refitted on the first Monday of each month). Each size, day and book is logged at its last showing before the first kick-off, £10 a ticket: Results’ “Parlay suggestions”.${why ? ` Left out today: ${why}.` : ''}</p></details>`;
  return section(`Parlay suggestions: 2-6 legs a bookmaker${(PS.books || []).length ? ` (${PS.books.length})` : ''}`, body + how, {
    wide: true, fold: 'today.pstyle', id: 'pstyle',
    sub: `On paper, your call: never a pick. A size of n takes legs 1 to n. Made ${esc(PS.made || '')} UK.` });
}

// the sport's picks held on paper, never sent (the NHL's set "held": every player pick from 6 Nov 2026, DECISIONS 9590d17), a 📄 line
// each in the section's fold (the orchestrator, 6 Nov 2026 23:30 UK: every pick carries its verdict on the board); still to start only
export function paperOf(bets, sp, now) {
  const set = (SPORT_DAY[sp] || {}).paperSet;
  return !set ? [] : (bets || []).filter((r) => r.set === set && inSport(r.sport, sp) && r.status === 'open' && (!r.kickAt || r.kickAt > now - 2 * 3600e3))
    .sort((a, b) => (a.kickAt || 0) - (b.kickAt || 0));
}
function paperLine(r) {
  const why = (String(r.kind || '').match(/\((.+)\)\s*$/) || [])[1];
  return `<li>📄 ${LEAGUE_TAG[r.sport] ? `<span class="tag">${esc(LEAGUE_TAG[r.sport])}</span> ` : ''}<b>${esc(r.bet)}</b> @ ${odds(r.price)} at ${esc(r.book)} · ${esc(r.match)} <span class="muted">(${esc(r.kickAt ? ukHM(r.kickAt) : '')} UK)</span> · ${r.ov_held ? `<span class="muted" title="${esc(r.ov_held)}">${esc(heldWords(r))}</span>` : spct(r.edge)}${why ? ` <span class="muted">· ${esc(why)}</span>` : ''}</li>`;
}
export function sportDay(sp, picks, view, EW, now, line, extra = '', paper = []) {
  const C = SPORT_DAY[sp];
  const stats = (view && view.stats) || [];
  const label = Object.fromEntries(stats.map((s) => [s.id, s.label]));
  const games = ((view && (view.games || view.matches)) || []).filter((m) => { const t = Date.parse(m.kick_utc); return !Number.isFinite(t) || t > now - 2 * 3600e3; });
  if (!picks.length && !games.length && !paper.length) return '';
  const list = (picks.length ? `<div class="lines">${picks.map(line).join('')}</div>`
    : `<p class="empty">${esc(paper.length && C.toBet ? `${C.toBet} · ${paper.length} on paper` : C.none)}</p>`)
    + (paper.length ? `<details class="fold"><summary class="small">📄 On paper, not sent (${paper.length})</summary><ul class="plain small lines-text">${paper.map(paperLine).join('')}</ul>
      <p class="muted small">Held by rule, never sent: one unit each, their own record (Results, “Held on paper 📄”).</p></details>` : '');
  const tables = games.map((m) => `<details class="fold pg-game"><summary><b>${esc(m.match)}</b> <span class="muted small">${esc(ukHM(m.kick_utc))} UK · ${esc(compName(m.comp))} · ${gapsSaid(m, label)}</span></summary>
      ${pregameTable(m, stats)}${isNum(m.players) && m.players > 0 ? `<p class="muted small">The ${Math.min(m.players, 6)} players with the biggest gaps of ${m.players} judged${m.judged ? `, judged ${esc(ukHM(m.judged))} UK` : ''}.</p>` : ''}</details>`).join('');
  const best = bestLines(EW, sp);
  return section(`${C.title} (${picks.length} pick${picks.length === 1 ? '' : 's'}, ${games.length} game${games.length === 1 ? '' : 's'})`,
    `${list}${tables ? `<h3 class="sub-h">The games: ours / the book’s</h3>${tables}` : '<p class="muted small">No game judged yet.</p>'}${extra}${best ? `<h3 class="sub-h">How our best bets are doing</h3><ul class="plain small lines-text">${best}</ul>` : ''}`,
    { sub: C.sub, id: `sport-${sp}`, wide: true, fold: `today.${sp}` });
}
function gapSlipCard(s) {
  return `<article class="mini"><div class="mini-top"><span class="tag">gap slip · paper</span><span class="muted small">${esc(s.day || '')}</span><b class="mini-price">${odds(s.price)}</b></div>
    <ul class="legs">${(s.legs || []).map((l) => `<li><span>${esc(l.pick)}</span><b>${odds(l.price)}</b><span class="muted">${mLink(l.match)} · ${esc(ukHM(l.kick))} · ours ${pct(l.ours)}, Stoiximan's ${pct(l.theirs)}</span></li>`).join('')}</ul>
    <div class="mini-foot"><span>our chance ${pct(s.ours)}</span><span>Stoiximan's ${pct(s.theirs)}</span><span>stake ${money(s.stake, '£', 0, false)}</span></div>
    <p class="muted small" style="margin:0">The day's biggest tested gaps at Stoiximan, one leg a match. For fun: never a pick, never the paper account (ledger/gap_slips.md).</p></article>`;
}
// the gap builders (scripts/gap_builders.py, the user's 78 slip of 21 Oct 2026, asked for every run on 22 Oct): two legs of one
// stat in one match where our numbers lean from Stoiximan's, the day's best matches, their slip; paper, never a pick
function gapBuilderCard(b) {
  return `<article class="mini"><div class="mini-top"><span class="tag">builder · paper</span><span class="muted small">${esc(ukHM(b.kick))} · ${esc(compName(b.comp))}</span><b class="mini-price">≈ ${odds(b.price)}</b></div>
    <p class="small" style="margin:0"><b>${mLink(b.match)}</b></p>
    <ul class="legs">${(b.legs || []).map((l, i) => `<li><span>${esc(l)}</span><b>${odds((b.prices || [])[i])}</b></li>`).join('')}</ul>
    <div class="mini-foot"><span>ours ${pct(b.ours)}</span><span>Stoiximan's ${pct(b.theirs)}</span>${b.tested ? '' : '<span>⚠️ untested numbers</span>'}</div>
    <p class="muted small" style="margin:0">${esc(b.why || '')}. The price is predicted: check Stoiximan's builder.</p></article>`;
}
function gapBuilders(days) {
  return (days || []).map((d) => `<h3 class="sub-h">Gap builders, ${esc(d.day)}${d.slip ? ` · the best ${(d.slip.matches || []).length} together ≈ ${odds(d.slip.price)}, ours ${pct(d.slip.ours)}, Stoiximan's ${pct(d.slip.theirs)}` : ''}</h3>
    <div class="minis">${(d.builders || []).map(gapBuilderCard).join('')}</div>`).join('');
}

// the pre-game view's scorecard and builder ideas (scripts/pregame_score.py, the R14 task of 23 Oct 2026): ours against each bookmaker
// the feed names (basketball's Pamestoixima too from 27 Oct 2026) against the count, 7 days (28 where 7 is empty); the ideas and
// grade-A legs on paper, never picks
const PG_LABEL = { fouls: 'Fouls', shots: 'Shots', sot: 'On target', corners: 'Corners', offsides: 'Offsides', throwins: 'Throw-ins', goalkicks: 'Goal kicks', tackles: 'Tackles', cards: 'Cards' };
function pgScore(sc, label = PG_LABEL, who = '') {
  if (!sc || !(sc.rows || []).length) return '';
  const win = sc.rows.some((r) => r.window === '7') ? '7' : '28';
  const rows = sc.rows.filter((r) => r.window === win && r.book !== 'main')
    .sort((a, b) => (a.stat + a.kind + a.book).localeCompare(b.stat + b.kind + b.book));
  const body = rows.map((r) => `<tr><td>${esc(label[r.stat] || r.stat)} ${r.kind === 'side' ? 'side' : 'match'}</td><td>${esc(r.book)}</td><td>${r.n}</td>
    <td>${num(r.our_mae, 2)} / ${num(r.book_mae, 2)}</td><td>${num(r.our_bias, 2)} / ${num(r.book_bias, 2)}</td><td class="${r.nearer >= 0.5 ? 'pos' : 'neg'}">${pct(r.nearer)}</td>
    <td>${isNum(r.showed) ? pct(r.showed) : '–'}</td></tr>`).join('');
  return `<details class="fold"><summary>How the ${who ? `${esc(who)} ` : ''}view did: ${win} days to ${esc(sc.until || '')}</summary>
    <div class="tbl-wrap"><table class="small"><thead><tr><th>Count</th><th>Against</th><th>n</th><th>Miss ours / theirs</th><th>Bias ours / theirs</th><th>Ours nearer</th><th>Our gap showed</th></tr></thead><tbody>${body}</tbody></table></div>
    ${(sc.slipping || []).length ? `<p class="small">Slipping: ${esc(sc.slipping.join('; '))}.</p>` : ''}
    <p class="muted small">Miss = how far from the count; bias + = expected too many; our gap showed: 100% = ours right where the two differed, 0% = theirs.</p></details>`;
}
function pgIdeas(g) {
  if (!g) return '';
  const ideas = Object.entries(g.days || {}).flatMap(([, bs]) => bs);
  const legs = (g.legs || []).filter((x) => x.grade === 'A').slice(0, 8);
  if (!ideas.length && !legs.length) return '';
  return `<h3 class="sub-h">Builder ideas from the gaps (paper)</h3>
    ${ideas.length ? `<ul class="legs">${ideas.map((b) => `<li><span>${mLink(b.match)} ${esc(ukHM(b.kick))}: ${esc(b.legs.join(' + '))}</span> <b>≈${odds(b.price)}</b> <span class="muted">ours ${pct(b.ours)}, Stoiximan ${pct(b.theirs)} · ${esc(b.grades)}</span></li>`).join('')}</ul>` : ''}
    ${legs.length ? `<p class="small">Grade A legs (a big gap, a stat whose gap has shown up, a second signal): ${esc(legs.map((x) => `${x.match}: ${x.text} @${num(x.price, 2)}`).join('; '))}.</p>` : ''}`;
}

// a slip pasted to the BB Picks bot and judged there (scripts/slip_check.py, the user's ask of 19 Oct 2026, T7): each part with
// its value, the whole bet on the careful chances, the better swap, the bot's answer in full; the user's own wagering
function slipCard(s) {
  const parts = (s.parts || []).map((p) => {
    const v = isNum(p.chance) && isNum(p.price) ? p.chance * p.price - 1 : null;
    return `<li><span>${esc(p.builder ? `Builder: ${(p.legs || []).join(' + ')}` : (p.legs || []).join(''))}</span>${isNum(p.price) ? ` <b>${odds(p.price)}</b>` : ''}${p.error
      ? ' <span class="muted">not judged</span>' : v !== null ? ` <span class="${signClass(v)}">${spct(v)}</span>` : ''}</li>`;
  }).join('');
  return `<article class="mini">
    <div class="mini-top">${bookChip(s.book)}<span class="muted small">${esc(ukHM(s.greek))} · ${esc(s.kind || 'bet')}</span><b class="mini-price">${odds(s.price)}</b></div>
    <ul class="legs">${parts}</ul>
    <div class="mini-foot">${isNum(s.edge) ? `<span class="${signClass(s.edge)}">${spct(s.edge)} careful</span>` : ''}<span>${esc(s.verdict || '')}</span>${isNum(s.stake) ? `<span>stake ${num(s.stake, 2)}</span>` : ''}</div>
    ${s.swap ? `<p class="small" style="margin:0">Better: ${esc(s.swap.pick)} at ${esc(s.swap.at)}: ${odds(s.swap.price)}, <span class="${signClass(s.swap.edge)}">${spct(s.swap.edge)}</span></p>` : ''}
    <details class="fold"><summary>The bot's answer</summary><p class="small" style="white-space:pre-wrap;margin:0">${esc(s.text || '')}</p></details>
  </article>`;
}

// oneSided (Live's column, 30 Oct 2026): only this side of the line was read, so the bookmaker's own chance is not known: "—"
function chanceBar(ours, needs, bookp, oneSided = false) {
  if (!isNum(ours) || !isNum(needs)) return '';
  if (oneSided) bookp = null;
  const w = (v) => Math.max(0, Math.min(100, v * 100)).toFixed(1);
  return `<div class="chance" role="img" aria-label="Our chance ${pct(ours)} against ${pct(needs)} the price needs">
    <div class="chance-track"><span class="chance-fill" style="width:${w(ours)}%"></span><span class="chance-need" style="left:${w(needs)}%" title="the price needs ${pct(needs)}"></span>${isNum(bookp) ? `<span class="chance-book" style="left:${w(bookp)}%" title="the bookmaker's own chance ${pct(bookp)}"></span>` : ''}</div>
    <div class="chance-legend"><span>Our chance <b>${pct(ours)}</b></span><span>needs <b>${pct(needs)}</b></span>${isNum(bookp) ? `<span class="muted">theirs ${pct(bookp)}</span>` : oneSided ? '<span class="muted" title="Only this side of the line was read: the bookmaker’s own chance is not known">theirs —</span>' : ''}</div>
  </div>`;
}

function progress(p, live) {
  const top = Math.max(p.line * 1.5, (live.so || 0) + 1, isNum(live.heading) ? live.heading : 0);
  const at = (v) => Math.max(0, Math.min(100, (v / top) * 100)).toFixed(1);
  return `<div class="prog" aria-hidden="true"><span class="prog-fill" style="width:${at(live.so)}%"></span>${isNum(live.heading) && live.state === 'in' ? `<span class="prog-head" style="left:${at(live.heading)}%"></span>` : ''}<span class="prog-line" style="left:${at(p.line)}%"></span></div>`;
}

function doubleCard(d) {
  return `<article class="mini">
    <div class="mini-top">${bookChip(d.book)}<span class="muted small">${esc(d.kind || 'double')}${d.rank ? ' · #' + d.rank : ''}</span><b class="mini-price">${odds(d.price)}</b></div>
    <ul class="legs">${(d.legs || []).map((l) => `<li><span>${esc(l.bet)}</span><span class="muted small">${esc(l.match)}${l.kick ? ' · ' + esc(ukHM(l.kick)) : ''}</span><b>${odds(l.price)}</b></li>`).join('')}</ul>
    <div class="mini-foot"><span>chance ${pct(d.chance)}</span><span class="${signClass(d.edge)}">overlay ${spct(d.edge)}</span><span>stake ${money(d.stake, '£', 2, false)}</span></div>
  </article>`;
}

function funCard(f, kind) {
  return `<article class="mini mini-fun">
    <div class="mini-top">${bookChip(f.book)}<span class="muted small">${esc(f.theme || f.kind || kind)}${f.band ? ' · ' + esc(f.band) : ''}</span><b class="mini-price">${odds(f.price)}</b></div>
    <ul class="legs">${(f.legs || []).map((l) => `<li><span>${esc(l.bet)}</span><span class="muted small">${esc(l.match || '')}</span><b>${odds(l.price)}</b></li>`).join('')}</ul>
    <div class="mini-foot"><span>chance ${pct(f.chance)}</span>${isNum(f.edge) ? `<span class="${signClass(f.edge)}">edge ${spct(f.edge, 1)}</span>` : ''}<span>stake ${money(f.stake, '£', 0, false)}</span></div>
  </article>`;
}

// the domestic cups (scripts/cups_view.py, the user's ask of 26 Oct 2026: the Greek Cup this week, the DFB-Pokal and Coppa
// Italia beside it): a new competition, so each tie shows our paper forecast and the lines 20%+ over the price, never a pick
const CUP_STAT = { ...PG_LABEL, yellows: 'Yellows' };
const utc = (s) => (/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(String(s)) ? String(s) : `${String(s).replace(' ', 'T')}Z`);   // a cup's kick-off is kickoff_utc
// 🌍 Internationals (the user's key workstream of 7 Nov 2026, the orchestrator's ask; the Nations League's last group games and the
// friendlies, 12-17 Nov): the national teams' picks still to start on top, each with its verdict (🧪 sent unproven, your call; 📄
// paper), then a fold a match: what each side plays for (Rest's motive, H155) and the stats gap table, ours / the book's, as the
// pre-game view's (Rest's deep forecasts, logs/intl_view.json through board.py intl_view); its own record on Results (the sets "intl"
// and "intlpaper", the band by match)
// The tiers (Rest's intl_send, the user's steer of 9 Nov 20:4x UK; the orchestrator's ask of 22:14): real (£1-£10 by the real
// overlay: fouls, shots and offsides at 20%+), then the focus stats' £1 learning picks (fouls, shots, throw-ins, tackles, offsides),
// then the lower-confidence ones (on target, corners, goal kicks), then paper (the user's holds, "held: <their reason>", and the rest
// under the bar); the best overlay first in each. Real and the focus picks on top, the other two folded: everywhere in this order
// the tiers themselves live in ../intl.js, shared with the bot's reader (ask.js) so both say the same (10 Nov 2026)
export { intlOf };
function intlLine(r) {
  const when = r.kickAt ? `${dayLabel(ukDay(r.kickAt) || '').slice(0, 3)} ${ukHM(r.kickAt)} UK` : '';
  const why = r.set !== 'intl' && r.why ? ` · <span class="${/^held:/i.test(r.why) ? '' : 'muted'}">${esc(r.why)}</span>` : '';
  return `<li>${r.set === 'intlpaper' ? '📄' : '🧪'} <b>${esc(r.bet)}</b> @ ${odds(r.price)} at ${esc(r.book)} · ${esc(r.match)}${when ? ` <span class="muted">(${esc(when)})</span>` : ''} · ${spct(r.edge)}${why}</li>`;
}
// the groups in the order above, a count each: real and the focus picks open, lower confidence and paper folded
function intlGroups(items) {
  return INTL_GROUPS.map((G) => {
    const xs = items.filter((x) => x.g === G.id);
    if (!xs.length) return '';
    const list = `<ul class="plain small lines-text">${xs.map((x) => x.html).join('')}</ul>`;
    return G.open ? `<p class="small intl-g"><b>${esc(G.title)}</b> · ${xs.length}</p>${list}`
      : `<details class="fold intl-g"><summary class="small"><b>${esc(G.title)}</b> · ${xs.length}</summary>${list}</details>`;
  }).join('');
}
// a pick from the view (Rest's intl_view.py, CONTRACT section 4; DECISIONS 8cfa21fc): both overlays, ours and the real one (our chance
// halfway to the book's no-margin one), and the stake in pounds, £1-£10 (the user, 9 Nov 2026 ~11:15 UK: a unit is £1); a paper
// pick says why and what it would have staked
const intlWhen = (m) => (Number.isFinite(Date.parse(m.kick_utc)) ? `${dayLabel(ukDay(m.kick_utc) || '').slice(0, 3)} ${ukHM(m.kick_utc)} UK` : '');
// our number plain → corrected and which correction moved it (H201): the pick's own keys, else its cell in the match's table
function intlCorr(p, m) {
  const row = p.side && p.stat ? (m.rows || []).find((r) => r.row === p.side) : null;
  const c = (row && row.cells && row.cells[p.stat]) || {};
  const plain = isNum(p.plain) ? p.plain : c.plain, ours = isNum(p.corrected) ? p.corrected : c.ours, corr = p.correction || c.correction;
  if (!isNum(plain) && !corr) return '';
  return `<br><span class="small muted">our number ${isNum(plain) ? `plain ${num(plain, 1)}` : ''}${isNum(plain) && isNum(ours) ? ` → <b>${num(ours, 1)}</b>` : ''}${corr ? ` · ${esc(corr)}` : ''}</span>`;
}
function intlPick(p, m, withMatch = true) {
  const g = intlPickGroup(p);
  const real = isNum(p.real_overlay) ? `real ${pct(p.real_chance)} (${spct(p.real_overlay)})` : 'real: not known';
  const said = intlCareful(p) ? `${spct(p.shown)} ${esc(carefulWords(p))}` : `ours ${pct(p.ours)} (${spct(p.overlay)}) · ${real}`;   // H245: one overlay
  const stake = g !== 'paper' && isNum(p.stake) && p.stake > 0 ? ` · <b>£${num(p.stake, 0)}</b>` : '';
  const w = p.why || p.stake_rule || (g === 'paper' ? 'paper' : '');
  const why = g === 'real' || !w ? '' : ` · <span class="${/^held:/i.test(w) ? '' : 'muted'}">${esc(w)}</span>`;
  // their last 10 against the pick's own line (fm/last10.py, 10 Nov 2026): k/n on our side, ✓ agrees, ⚠ contradicts
  const row = p.side && p.stat ? (m.rows || []).find((r) => r.row === p.side) : null;
  const j = row ? l10Cell(row.cells && row.cells[p.stat], wayLine(p.pick)) : null;
  const l10 = j ? ` · last 10 / 5 ${l10Hit(j)}` : '';
  return `<li>${g === 'paper' ? '📄' : '🧪'} <b>${esc(p.pick)}</b> @ ${odds(p.price)} at ${esc(p.book)}${withMatch ? ` · ${esc(m.match)}${intlWhen(m) ? ` <span class="muted">(${esc(intlWhen(m))})</span>` : ''}` : ''}<br>
    <span class="small">${said}${stake}${l10}${why}</span>${intlCorr(p, m)}</li>`;
}
// a stat's place in the order: real, the focus stats' learning, lower confidence, then the counts not judged (yellows); from its cells
function intlStatRank(V) {
  const rank = {};
  for (const m of V.matches || []) for (const r of m.rows || []) for (const [id, c] of Object.entries(r.cells || {})) {
    if (id in rank || !c || !c.tier) continue;
    rank[id] = INTL_RANK[intlGroup(c.tier, typeof c.focus === 'boolean' ? c.focus : intlFocus(id))];
  }
  return rank;
}
const INTL_TIER_TAG = ['<span class="tag tag-fast">real</span>', '<span class="tag">£1 focus</span>', '<span class="tag">£1 lower confidence</span>'];
// each count's plain number → corrected (its correction's factor and source) and our fair prices at the .5 line nearest our number and
// one either side (H201's sheet, "ready before the odds"), in the order above; folded
function intlNumbers(m, stats, rank) {
  const ids = stats.map((s) => s.id).filter((id) => (m.rows || []).some((r) => r.cells && r.cells[id] && (isNum(r.cells[id].plain) || (r.cells[id].fair || []).length)));
  if (!ids.length) return '';
  const label = Object.fromEntries(stats.map((s) => [s.id, s.label]));
  const fairOf = (c) => (c.fair || []).map((f) => `${num(f.line, 1)}: ${isNum(f.over) ? odds(f.over) : '–'} / ${isNum(f.under) ? odds(f.under) : '–'}`).join('<br>') || '–';
  const body = ids.map((id) => `<tr class="pg-total"><th colspan="3">${esc(label[id] || id)} ${INTL_TIER_TAG[rank[id]] || ''}</th></tr>${(m.rows || []).map((r) => {
    const c = r.cells && r.cells[id];
    return c ? `<tr><th>${esc(r.row === 't' ? 'Match' : r.team)}</th><td>${isNum(c.plain) ? num(c.plain, 1) : '–'} → <b>${num(c.ours, 1)}</b>${c.correction ? `<br><span class="muted">${esc(c.correction)}</span>` : ''}</td><td>${fairOf(c)}</td></tr>` : '';
  }).join('')}`).join('');
  return `<details class="fold intl-num"><summary class="small">Our number plain → corrected, and our fair prices</summary>
    <div class="pg-wrap"><table class="pg small"><tr><th></th><th>Plain → corrected</th><th>Fair: line, over / under</th></tr>${body}</table></div></details>`;
}
// Rest's card (CONTRACT section 3): the label of each side, coloured by what is at stake, and its one line on top; the rest folded
const INTL_TAG = { 'MUST WIN': 'tag tag-warn', LIVE: 'tag tag-fast' };
const intlTag = (l) => `<span class="${INTL_TAG[l] || 'tag'}">${esc(l || '')}</span>`;
const INTL_NEWS = { out: '❌', doubt: '❓', suspended: '🟥', back: '✅', coach: '🧢' };
function intlCardTop(card) {
  const sides = (card && card.sides) || [];
  if (!sides.length) return '';
  return `<ul class="plain small lines-text">${sides.map((s) => `<li><b>${esc(s.team)}</b> ${intlTag(s.label)} ${esc(s.short || s.why || '')}</li>`).join('')}</ul>`;
}
// one view a match (the user, 10 Nov 08:1x via the orchestrator: "a lot of the news is relevant for key games ... for me to not go
// back and forth and have all in one view ... the key effort is predicting correctly ... add hard stats mostly"): the motive, the
// picks, the news kept brief, then the counts (the most room), H2H, the bars, past meetings and our fair prices, in one scroll; the
// match sheet shows the same (intlMatchView). The news: bans first, then one yellow from a ban, then key absences (injured,
// withdrawn), each in Rest's words ("unconfirmed: …" its own); the rest (squad changes, who is back, the coach's words, what was not
// found) folded
const NEWS_RANK = (x) => (x.kind === 'suspended' ? 0 : x.kind_full === 'one-yellow-from-ban' ? 1 : x.kind === 'out' && x.kind_full !== 'squad-out' ? 2 : x.kind === 'doubt' ? 3 : 9);
const NEWS_TOP = 6;
function intlNewsItem(x) {
  const icon = x.kind_full === 'one-yellow-from-ban' ? '🟨' : INTL_NEWS[x.kind] || '•';
  return `<li>${icon} <b>${esc(x.team || '')}</b>: ${esc(x.what || '')}${x.source && /^https?:/i.test(x.source) ? ` <a href="${esc(x.source)}" target="_blank" rel="noopener">source</a>` : ''}</li>`;
}
function intlNews(card, label) {
  const all = card.news || [];
  const found = (x) => !/^not found\b/i.test(String(x.what || '').trim());
  const key = all.map((x, i) => ({ x, i })).filter(({ x }) => found(x) && NEWS_RANK(x) < 9).sort((a, b) => NEWS_RANK(a.x) - NEWS_RANK(b.x) || a.i - b.i).map(({ x }) => x).slice(0, NEWS_TOP);
  const rest = all.filter((x) => !key.includes(x));
  const adj = (card.adjusted || []).map((x) => `<li>${esc({ h: 'home', a: 'away', t: 'match' }[x.row] || x.row || '')} ${esc(label[x.stat] || x.stat || '')}: ours ${num(x.ours, 1)} → <b>${num(x.adjusted, 1)}</b> <span class="muted">(${esc(x.why || '')})</span></li>`).join('');
  const after = adj ? `<p class="small"><b>Our numbers after the news</b></p><ul class="plain small lines-text">${adj}</ul>` : '';
  if (!all.length) return `<p class="muted small">The news: none read yet.</p>${after}`;
  return `<p class="small intl-h"><b>The news</b> <span class="muted">· bans, one yellow from a ban, key absences</span></p>${key.length ? `<ul class="plain small lines-text">${key.map(intlNewsItem).join('')}</ul>` : '<p class="muted small">No ban or key absence read.</p>'}${rest.length ? `<details class="fold"><summary class="small">The rest of the news · ${rest.length}</summary><ul class="plain small lines-text">${rest.map(intlNewsItem).join('')}</ul></details>` : ''}${after}`;
}
// the group table (the clubs' tab's order, the user 12 Nov 2026 ~11:35: open, not folded)
function intlTable(card) {
  const teams = new Set((card.sides || []).map((s) => s.team));
  const where = [card.league ? `League ${card.league}` : '', card.group ? `group ${card.group}` : '', card.round || ''].filter(Boolean).join(' · ');
  return (card.table || []).length ? `<p class="small"><b>The group</b>${where ? ` <span class="muted">(${esc(where)}${card.provisional ? ', provisional: re-made Sat 14' : ''})</span>` : ''}</p>
    <div class="pg-wrap"><table class="small"><thead><tr><th>#</th><th>Team</th><th class="n">P</th><th class="n">Pts</th><th class="n">GD</th><th class="n">Left</th></tr></thead><tbody>${card.table.map((t) => `<tr${teams.has(t.team) ? ' class="hl"' : ''}><td>${esc(String(t.place ?? ''))}</td><td>${teams.has(t.team) ? `<b>${esc(t.team)}</b>` : esc(t.team)}</td><td class="n">${esc(String(t.played ?? ''))}</td><td class="n">${esc(String(t.pts ?? ''))}</td><td class="n">${isNum(t.gd) && t.gd > 0 ? '+' : ''}${esc(String(t.gd ?? ''))}</td><td class="n">${esc(String(t.left ?? ''))}</td></tr>`).join('')}</tbody></table></div>` : '';
}
// the motive: each side's label and one line on top, then the group table, what each needs folded under it
function intlMotive(card) {
  const needs = (card.sides || []).filter((s) => (s.needs || []).length || s.coach).map((s) => `<li><b>${esc(s.team)}</b>: ${esc((s.needs || []).join('; '))}${s.coach ? ` <span class="muted">· ${esc(s.coach)}</span>` : ''}</li>`).join('');
  return `${intlCardTop(card)}${intlTable(card)}${needs ? `<details class="fold"><summary class="small">What each side needs</summary><ul class="plain small lines-text">${needs}</ul></details>` : ''}`;
}
// form (their last 5, and at this venue), the coach and the referee: "not available" where they cannot be had, never a guess
function intlSides(m, card) {
  const [home, away] = String(m.match || '').split(' v ');
  const team = { h: home || 'Home', a: away || 'Away' };
  const F = (m.club || {}).form;
  const form = F ? `<ul class="plain small lines-text">${['h', 'a'].map((s) => `<li><b>${esc(team[s])}</b> ${formHtml(F[s]?.all)} <span class="muted">${s === 'h' ? 'at home' : 'away'}</span> ${formHtml(F[s]?.venue)}</li>`).join('')}</ul>`
    : '<p class="muted small">Form: not available.</p>';
  const coach = ((card && card.sides) || []).map((x) => (x.coach ? `${esc(x.team)}: ${esc(x.coach)}` : '')).filter(Boolean);
  const ref = card && card.referee ? (typeof card.referee === 'string' ? card.referee : card.referee.name) : '';
  return `<p class="small intl-h"><b>Form</b> <span class="muted">· their last 5, newest first</span></p>${form}
    <p class="small">🧢 Coach: ${coach.length ? coach.join(' · ') : '<span class="muted">not available</span>'}</p>
    <p class="small">🟨 Referee: ${ref ? `<b>${esc(ref)}</b>` : '<span class="muted">not available</span>'}</p>`;
}
// each match's picks on the leagues' rules (board.intl_view's full_picks, 12 Nov 2026): the verdict in the user's words, key picks first
function intlFullPicks(m, careful) {
  const fp = [...(m.full_picks || [])].sort((a, b) => (b.edge || 0) - (a.edge || 0));
  if (!fp.length) return '';
  const isKey = (p) => keyPick(p) && (p.place || 0) > 0;          // the board's flag on a careful row, else 30%+ on the whole percent
  const keyAt = fp.some(isCareful) ? carefulKeyAt(careful) : '30%+';
  const keyN = fp.filter(isKey).length;
  const bet = fp.filter(toBet);                                    // the Bet rows only (the user, 15 Nov 2026 11:30): no "Don't bet" row here
  if (!bet.length) return '';                                      // intlMatchBody says "none to bet in this match"
  const line = (p) => `<li>${isKey(p) ? '⭐ ' : ''}<b>${esc(p.bet)}</b> @ ${odds(p.price)} at ${esc(p.book)} <span class="${signClass(p.edge)}">${spct(p.edge)}</span>${isCareful(p) ? ` <span class="muted">${esc(carefulWords(p))}</span>` : ''}
    <br><span class="small"><b>${String(p.advice || '').toLowerCase().startsWith('bet') ? '✅' : '⛔'} ${esc(p.advice || '')}</b></span>${hardStats(p)}${proofLine(p)}${updatedLine(p)}</li>`;
  return `<p class="small intl-h"><b>The picks</b> <span class="muted">· ${keyN ? `${keyN} key (${keyAt}) first` : `no key pick (${keyAt})`}</span></p><ul class="plain small lines-text">${[...bet.filter(isKey), ...bet.filter((p) => !isKey(p))].map(line).join('')}</ul>`;
}
// every book's line for the match, under the counts (the user, 15 Nov 2026 11:27: "with lines of books below"): a row a stat and side,
// a column a book, each book's main line (the table cell's `books`); the last column the best price read at our side's line (today's
// row for that stat and side: way, line, price, book; the others the sender read in its title). No overlay, no verdict here
function intlBooks(m, X) {
  const rows = m.rows || [];
  const priced = {};
  for (const p of ((BOARD || {}).today || [])) {
    if (p && p.comp === 'Nations League' && p.match === m.match && p.scope && p.stat) (priced[`${p.scope}|${p.stat}`] = priced[`${p.scope}|${p.stat}`] || []).push(p);
  }
  const lines = X.stats.map((s) => s.id).flatMap((id) => rows.filter((r) => r.cells && r.cells[id]
    && (Object.keys(r.cells[id].books || {}).length || priced[`${r.row}|${id}`])).map((r) => ({ id, r, c: r.cells[id], pr: priced[`${r.row}|${id}`] || [] })));
  if (!lines.length) return '';
  const seen = {};
  for (const x of lines) for (const b of Object.keys(x.c.books || {})) seen[b] = (seen[b] || 0) + 1;
  const books = Object.keys(seen).sort((a, b) => seen[b] - seen[a] || a.localeCompare(b));
  const price = (pr) => pr.map((p) => {
    const also = (String(p.why || '').match(/(?:^|; )also (.+)$/) || [])[1];
    return `<span${also ? ` title="${esc(`also ${also}`)}"` : ''}>${esc(p.side === 'under' ? 'u' : p.side === 'over' ? 'o' : p.side || '')}${num(p.line, 1)} <b>${odds(p.price)}</b> ${bookChip(p.book)}</span>`;
  }).join('<br>');
  const body = lines.map((x) => `<tr${x.r.row === 't' ? ' class="pg-total"' : ''}><th>${esc(X.label[x.id] || x.id)} · ${esc(x.r.row === 't' ? 'match' : x.r.team)}</th>${books.map((b) => `<td>${isNum((x.c.books || {})[b]) ? num(x.c.books[b], 1) : '<span class="muted">–</span>'}</td>`).join('')}<td>${x.pr.length ? price(x.pr) : '<span class="muted">–</span>'}</td></tr>`).join('');
  return `<p class="small intl-h"><b>The books’ lines</b> <span class="muted">· each book’s main line; the last column the best price read at our side</span></p>
    <div class="pg-wrap"><table class="pg intl-books"><tr><th></th>${books.map((b) => `<th>${bookChip(b)}</th>`).join('')}<th>Our side</th></tr>${body}</table></div>`;
}
// the match's own changes since its first send (line-ups, news, coach, referee: rows without a stat), the newest on top, the rest folded
function intlUpdates(m) {
  const ups = (m.updates || []).filter((u) => !u.stat);
  if (!ups.length) return '';
  const li = (u) => `<li>🔄 updated ${esc(u.words || u.what || '')}</li>`;
  return `<ul class="plain small lines-text upd">${li(ups[0])}</ul>${ups.length > 1 ? `<details class="fold"><summary class="small">Earlier updates · ${ups.length - 1}</summary><ul class="plain small lines-text">${ups.slice(1).map(li).join('')}</ul></details>` : ''}`;
}
// the last meetings, as the clubs' tab: each stat's match totals newest first and the median, the scores folded
function h2hBlock(H, stats, label) {
  return H && Object.keys(H.stats || {}).length ? `<p class="small intl-h"><b>The last ${H.n} meeting${H.n === 1 ? '' : 's'}</b> <span class="muted">· match totals, newest first</span></p>
    <ul class="plain small lines-text">${(stats || []).map((x) => x.id).filter((id) => (H.stats[id] || []).length).map((id) => { const v = H.stats[id]; return `<li>${esc(label[id] || id)} ${v.join(' · ')}${v.length < H.n ? ` (${v.length})` : ''} · median <b>${num(median(v), 1)}</b></li>`; }).join('')}</ul>
    <details class="fold"><summary class="small">The scores</summary><ul class="plain small lines-text">${(H.scores || []).map((x, i) => `<li>${esc(x)} <span class="muted">(${esc((H.dates || [])[i] || '')})</span></li>`).join('')}</ul></details>` : '';
}
// past meetings, their counts with ours in brackets; the notes; folded after the counts
function intlPast(card, label, shown) {
  const keep = new Set(Object.keys(label).filter((k) => !(k in CUP_STAT) || shown.has(k)));      // the board's own stats only
  const past = (card.past || []).slice(0, 4).map((x) => {
    const cs = Object.entries(x.counts || {}).filter(([st]) => keep.has(st)).map(([st, c]) => `${esc(label[st] || st)} ${esc(String(c.h ?? '–'))}${isNum(c.ours_h) ? ` (${num(c.ours_h, 1)})` : ''}–${esc(String(c.a ?? '–'))}${isNum(c.ours_a) ? ` (${num(c.ours_a, 1)})` : ''}`).join(' · ');
    return `<li><b>${esc(x.why || '')}</b>: ${esc(x.match || '')} <span class="muted">(${esc([x.date, x.comp].filter(Boolean).join(', '))})</span>${cs ? `<br><span class="small">${cs}</span>` : ''}</li>`;
  }).join('');
  const notes = (card.notes || []).map((x) => `<li>${esc(x)}</li>`).join('');
  return `${past ? `<details class="fold"><summary class="small">Past meetings · ${Math.min(4, card.past.length)} <span class="muted">(their counts, ours in brackets)</span></summary><ul class="plain small lines-text">${past}</ul></details>` : ''}${notes ? `<p class="small"><b>Notes</b></p><ul class="plain small lines-text">${notes}</ul>` : ''}`;
}
// the stats in the tiers' order (real, focus, lower confidence, then the counts not judged), as Today's card and the match sheet show them
function intlCtx(V) {
  const rank = intlStatRank(V);
  const rk = (id) => (id in rank ? rank[id] : INTL_GROUPS.length);
  const stats = (V.stats || []).map((s, i) => ({ s, i })).sort((a, b) => rk(a.s.id) - rk(b.s.id) || a.i - b.i).map((x) => x.s);
  const label = { ...CUP_STAT, ...Object.fromEntries(stats.map((s) => [s.id, s.label])) };
  const byTier = intlByTier;
  return { rank, stats, label, shown: new Set(stats.map((s) => s.id)), byTier, careful: (V || {}).careful };
}
function intlMatchBody(m, X) {
  const card = m.card && (m.card.sides || []).length ? m.card : null;
  const mot = (m.motive || []).filter((x) => x && x.says);
  const motive = card ? intlMotive(card) : mot.length ? `<ul class="plain small lines-text">${mot.map((x) => `<li>🎯 <b>${esc(x.team)}</b>: ${esc(x.says)}</li>`).join('')}</ul>` : '<p class="muted small">What each side plays for: not written yet.</p>';
  const mine = (m.full_picks || []).length ? intlFullPicks(m, X.careful)
    : (m.picks || []).some((p) => intlPickGroup(p) !== 'paper') ? `<ul class="plain small lines-text">${m.picks.filter((p) => intlPickGroup(p) !== 'paper').sort(X.byTier).map((p) => intlPick(p, m, false)).join('')}</ul>` : '';
  const H = (m.club || {}).h2h;
  const h2h = H ? h2hBlock(H, X.stats, X.label) : '<p class="muted small">The last meetings: not available (none in their history).</p>';
  const counts = (m.rows || []).length ? `<p class="small intl-h"><b>The counts</b> <span class="muted">· ours / the book’s${l10Any([m]) ? ', their last-10 medians and hits at the line' : ''}</span></p>${pregameTable({ ...m, h2h: H ? undefined : m.h2h }, X.stats)}`
    : '<p class="muted small">Our counts: not forecast yet.</p>';
  const more = `${intlUpdates(m)}${motive}${intlSides(m, card)}${card ? intlNews(card, X.label) : ''}${h2h}${card ? intlPast(card, X.label, X.shown) : ''}${(m.rows || []).length ? intlNumbers(m, X.stats, X.rank) : ''}`;
  // the user's order (15 Nov 2026 11:27, 11:30): the picks to bet, the key pick on top; the counts table; every book's line below; the
  // rest of the match (what each side plays for, form, coach, referee, the news, the last meetings, our plain numbers) a tap away
  return `${mine || '<p class="small intl-h"><b>The picks</b> <span class="muted">· none to bet in this match</span></p>'}${counts}${intlBooks(m, X)}<details class="fold intl-more"><summary class="small">More on this match <span class="muted">· what each side plays for, form, the news, the last meetings</span></summary>${more}</details>`;
}
// the match sheet's view of a national-team match (main.js pregameBlock): the same one scroll as Today's fold
export function intlMatchView(view, m) {
  return intlMatchBody(m, intlCtx(view || {}));
}

// the clubs' match view (Next 10, DECISIONS 4da44d8e; fm/match_card.py's `club` on each match): one scroll as the national teams':
// the table (place, points, the gaps that matter, a label), form, a new coach, the referee, the news kept brief (SofaScore's missing
// players, Live's 07:30 read; the news check's notes), then the counts with the most room, the last 6 meetings and the bars
const ORD = (n) => `${n}${[11, 12, 13].includes(n % 100) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')}`;
const CLUB_TAG = { 'title race': 'tag tag-fast', 'relegation fight': 'tag tag-warn' };
const formHtml = (s) => [...String(s || '')].map((c) => `<span class="fm fm-${c}">${c}</span>`).join('') || '<span class="muted">–</span>';
function clubSide(t, team) {
  if (!t) return '';
  const gaps = [t.top > 0 ? `${t.top} off the top` : 'top of the table',
    isNum(t.cl && t.cl.gap) ? (t.cl.in ? `${t.cl.gap} clear of ${ORD(t.cl.places + 1)}` : `${t.cl.gap} off ${ORD(t.cl.places)}`) : '',
    isNum(t.drop && t.drop.gap) ? (t.drop.in ? `${t.drop.gap} from safety` : `${t.drop.gap} above the drop`) : '', `${t.left} left`].filter(Boolean);
  return `<li><b>${esc(team)}</b> ${ORD(t.place)} of ${t.of}, ${t.pts} pts from ${t.p}${t.league ? ` <span class="muted">(${esc(compName(t.league))})</span>` : ''} <span class="${CLUB_TAG[t.label] || 'tag'}">${esc(t.label)}</span>
    <br><span class="small muted">${esc(gaps.join(' · '))}</span></li>`;
}
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
export function clubMatchView(view, m, notesHtml = '') {
  const C = m.club || {};
  const label = Object.fromEntries((view.stats || []).map((s) => [s.id, s.label]));
  const team = { h: (m.rows || []).find((r) => r.row === 'h')?.team || 'Home', a: (m.rows || []).find((r) => r.row === 'a')?.team || 'Away' };
  const tab = C.table ? `<ul class="plain small lines-text">${['h', 'a'].map((s) => clubSide(C.table[s], team[s])).join('')}</ul>` : '';
  const form = C.form ? `<ul class="plain small lines-text">${['h', 'a'].map((s) => `<li><b>${esc(team[s])}</b> ${formHtml(C.form[s]?.all)} <span class="muted">${s === 'h' ? 'at home' : 'away'}</span> ${formHtml(C.form[s]?.venue)}</li>`).join('')}</ul>` : '';
  const coach = C.coach ? Object.entries(C.coach).map(([s, c]) => `<p class="small">🧢 <b>${esc(team[s])}</b>: a new coach, ${esc(c.coach)}, since ${esc(dayLabel(c.since))} (${c.matches} match${c.matches === 1 ? '' : 'es'})</p>`).join('') : '';
  const lean = (x, w) => (Array.isArray(x) ? `${w} ${x[1] >= 0 ? '+' : '−'}${Math.abs(x[1])}% (${x[0]} matches)` : `${w}: not in our data yet`);
  const ref = C.ref ? `<p class="small">🟨 Referee <b>${esc(C.ref.name)}</b>: ${esc(lean(C.ref.fouls, 'fouls'))} · ${esc(lean(C.ref.yellows, 'yellows'))} <span class="muted">against our forecasts for the sides he had</span></p>` : '';
  const M = C.missing || {};
  const miss = ['h', 'a'].flatMap((s) => (M[s] || []).map((x) => ({ ...x, s })));
  const item = (x) => `<li>${/missing/i.test(x.type) ? '❌' : '❓'} <b>${esc(team[x.s])}</b>: ${esc(x.player)}${x.reason ? ` <span class="muted">(${esc(x.reason)}${x.back ? `, back ${esc(x.back)}` : ''})</span>` : ''}</li>`;
  const news = miss.length || notesHtml ? `<p class="small intl-h"><b>The news</b> <span class="muted">· who is out or doubtful${M.read ? `, read ${esc(ukHM(M.read))} UK` : ''}</span></p>
    ${miss.length ? `<ul class="plain small lines-text">${miss.slice(0, 6).map(item).join('')}</ul>` : ''}${miss.length > 6 ? `<details class="fold"><summary class="small">The rest · ${miss.length - 6}</summary><ul class="plain small lines-text">${miss.slice(6).map(item).join('')}</ul></details>` : ''}${notesHtml}` : '';
  const H = C.h2h;
  const h2h = h2hBlock(H, view.stats, label);
  const counts = (m.rows || []).length ? `<p class="small intl-h"><b>The counts</b> <span class="muted">· ours / the book’s${l10Any([m]) ? ', their last-10 medians and hits at the line' : ''}</span></p>${pregameTable({ ...m, h2h: H ? undefined : m.h2h }, view.stats)}` : '';
  return `${tab}${form}${coach}${ref}${news}${counts}${h2h}`;
}
export function intlCard(view, bets, now) {
  const V = view || {};
  const X = intlCtx(V);                                             // the counts in the tiers' order: real, focus, lower confidence
  const { label } = X;
  const at = (m) => Date.parse(m.kick_utc);
  const games = intlGames(V, now);
  // the picks (../intl.js intlItems, the bot's reader the same): the view's own (both overlays and the £ stake) once Rest's sender
  // writes them; until then the record's rows; in the tiers' order, the best overlay first in each
  // the user, 15 Nov 2026 11:30: no "Don't bet" row on the national screen. Out: the 📄 paper rows, and a sent pick whose match's
  // full-rules row at the same bet now says "Don't bet" (the sent price is history; the logs keep both)
  const nowRow = (x) => (x.p && x.m ? (x.m.full_picks || []).find((f) => betKey(f.bet) === betKey(x.p.pick) && !toBet(f)) : null);
  const sent = intlItems(V, bets, now).filter((x) => x.g !== 'paper');
  const items = sent.filter((x) => !nowRow(x));
  // those sent picks, one folded line each (the user, 15 Nov 2026 13:07, "do that item": the "sent earlier, now don't bet" lines):
  // what was sent and where, then its full-rules row's own words with every % taken out (the user, 11:27: no low % on the screen):
  // ⛔ "Don't bet: … (under the bar) … if already placed, keep it", or ⏳ "Don't bet yet: place on the match day (£… then)"
  const flipped = sent.filter(nowRow);
  const noPct = (s) => String(s || '').replace(/[+−-]?[0-9]+(?:[.][0-9]+)?%[^,;)]*,?[ ]*/g, '').replace(/[(][ ]*[)]/g, '').replace(/[(][ ]+/g, '(').replace(/[ ]+[)]/g, ')').trim();
  const flippedHtml = flipped.length ? `<details class="fold intl-flipped"><summary class="small"><b>📌 Sent earlier, now don’t bet or not yet</b> · ${flipped.length}</summary><ul class="plain small lines-text">${flipped.map((x) => {
    const f = nowRow(x);
    const yet = /^don.t bet yet/i.test(String(f.advice || ''));
    return `<li><b>${esc(x.p.pick)}</b> <span class="muted">· ${esc(x.m.match)}</span><br><span class="small">sent at ${esc(x.p.book)} ${odds(x.p.price)} · ${yet ? '⏳' : '⛔'} ${esc(noPct(f.advice) || 'Don’t bet')}</span></li>`;
  }).join('')}</ul></details>` : '';
  if (!items.length && !flipped.length && !games.length) return '';
  const counts = intlCounts(items);
  const top = (items.length ? intlGroups(items.map((x) => ({ g: x.g, html: x.p ? intlPick(x.p, x.m) : intlLine(x.r) })))
    : `<p class="empty">No national-team pick yet${games.length ? ': the forecasts are below' : ''}.</p>`) + flippedHtml;
  let lastDay = null;                                       // the matches by date: a heading a UK day (the Orchestrator's ask, 7 Nov 2026)
  const tables = games.map((m) => {
    const when = Number.isFinite(at(m)) ? `${dayLabel(ukDay(m.kick_utc) || '').slice(0, 3)} ${ukHM(m.kick_utc)} UK` : 'time to come';
    const day = Number.isFinite(at(m)) ? ukDay(m.kick_utc) : '';
    const head = day !== lastDay ? `<p class="small day-h"><b>${esc(day ? dayLabel(day) : 'Time to come')}</b> · ${games.filter((g) => (Number.isFinite(at(g)) ? ukDay(g.kick_utc) : '') === day).length}</p>` : '';
    lastDay = day;
    const card = m.card && (m.card.sides || []).length ? m.card : null;
    const labels = card ? `<br><span class="small">${card.sides.map((s) => `${esc(s.team)} ${intlTag(s.label)}`).join(' ')}</span>` : '';
    return `${head}<details class="fold pg-game"><summary><b>${esc(m.match)}</b> <span class="muted small">${esc(when)}${m.comp ? ` · ${esc(compName(m.comp))}` : ''} · ${gapsSaid(m, label)}</span>${labels}</summary>
      ${intlMatchBody(m, X)}</details>`;
  }).join('');
  return section(`🌍 Internationals (${counts || 'no pick yet'}; ${games.length} match${games.length === 1 ? '' : 'es'})`,
    `${top}${tables ? `<h3 class="sub-h">The matches: the picks to bet, ours / the book’s${l10Any(games) ? ', their last-10 medians' : ''}, the books’ lines</h3>${tables}` : ''}`,
    { sub: `Only the picks to bet (✅ and 🧪 your call): the don’t-bet rows stay in the logs and the record, off this screen. Each match: its picks, the key one on top; ours (corrected) / the book’s${l10Any(games) ? '; under it their last-10 medians (o overall, h/a at the venue) and how many of their last 10 and last 5 at this venue landed on our side of the line (✓ or ⚠: information, not a tested warning)' : ''}; then every book’s line; the rest of the match a tap away. Their own records on Results.`,
      id: 'intl', wide: true, fold: 'today.intl', actions: `<button class="link" ${goAttr({ tab: 'results', sport: 'football', set: 'intl' })}>Record →</button>` });
}
function cupLine(x, t) {
  const who = x.row === 't' ? 'match' : x.row === 'h' ? t.home : t.away;
  return `<li>${bookChip(x.book)} ${esc(who)} ${esc((CUP_STAT[x.stat] || x.stat).toLowerCase())} ${esc(x.way)} ${num(x.line, 1)} at <b>${odds(x.price)}</b>:
    ours ${pct(x.ours)}, <span class="${signClass(x.overlay)}">${spct(x.overlay)}</span>${x.flag ? ' <span class="tag tag-fast">20%+</span>' : ''}${x.track_s ? `<br>${trackLine(x)}` : ''}</li>`;
}
function cupTie(t) {
  const F = t.forecast || {}, avgOf = t.avg_label || 'the cup’s average';
  const when = t.kick ? `${dayLabel(ukDay(utc(t.kick))).slice(0, 3)} ${ukHM(utc(t.kick))}` : esc(dayLabel(t.day).slice(0, 3));
  const tiers = t.tiers ? ` · tiers ${t.tiers[0]} v ${t.tiers[1]}` : '';
  const rows = Object.entries(F).map(([s, f]) => `<tr${f.real ? '' : ' class="muted"'}><td>${esc(CUP_STAT[s] || s)}${f.real ? '' : '*'}</td>
    <td class="n">${num(f.h, 1)}</td><td class="n">${num(f.a, 1)}</td><td class="n">${num(f.h + f.a, 1)}</td></tr>`).join('');
  const ours = (t.lines || []).filter((x) => x.real), avg = (t.lines || []).filter((x) => !x.real);
  const side = t.flagged ? `<span class="tag tag-fast">${t.flagged} at 20%+</span>` : `<span class="muted small">${ours.length ? `${ours.length} lines` : 'no lines of ours yet'}</span>`;
  return `<details class="early-line"><summary class="bet-line">
      <span class="bl-main"><span class="bl-bet">${esc(t.home)} v ${esc(t.away)}</span><span class="bl-match muted">${when} · ${esc(t.name)}${t.stage ? ` · ${esc(t.stage.replace(/-/g, ' '))}` : ''}${tiers}</span></span>
      <span class="bl-side"><span class="tag tag-warn">new competition</span>${side}</span></summary>
    <div class="tbl-wrap"><table class="tbl cup-fc"><thead><tr><th>Our forecast</th><th class="n">${esc(t.home)}</th><th class="n">${esc(t.away)}</th><th class="n">Match</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted small">${Object.values(F).some((f) => !f.real) ? `* ${esc(avgOf)}: not our forecast, never flagged. ` : ''}${esc(t.note || '')}</p>
    ${(t.sides || []).some((x) => x.incentive || x.lineup) ? `<ul class="plain small">${t.sides.map((x) => `<li><b>${esc(x.team)}</b>: ${esc([x.incentive, x.lineup].filter(Boolean).join('; '))}</li>`).join('')}</ul>` : ''}
    ${ours.length ? `<ul class="book-lines">${ours.slice(0, 8).map((x) => cupLine(x, t)).join('')}</ul>${ours.length > 8 ? `<details><summary class="small">${ours.length - 8} more of our lines</summary><ul class="book-lines">${ours.slice(8).map((x) => cupLine(x, t)).join('')}</ul></details>` : ''}`
    : '<p class="muted small">No line read yet for the stats that are ours: shots lines usually appear near kick-off.</p>'}
    ${avg.length ? `<details><summary class="small">${t.avg_lines || avg.length} lines priced on ${esc(avgOf)} (${esc([...new Set(avg.map((x) => (CUP_STAT[x.stat] || x.stat).toLowerCase()))].join(', '))}; the best ${avg.length} here): not our forecast, never flagged</summary><ul class="book-lines">${avg.map((x) => cupLine(x, t)).join('')}</ul></details>` : ''}
  </details>`;
}

// H464 (the user's ask of 2 Dec 2026 through the Orchestrator, 12:48 UK): the Greek Cup's ties in the league games' match panel
// (scripts/cups_card.py, through board.py cups_card into today.cups.view): the pick and why, then the one scroll a league game gets
// (clubMatchView: the table, form, the news, the counts ours / the book's with their last-10 medians and hits at the line, the last
// meetings), then the lines with both overlays and Stoiximan's price beside; a tie with a lower-league side listed, no forecast. Every
// number "league model, cup-adjusted where tested", the country and the type as tags; display only: nothing picked, sent or staked
function cupViewLine(x, m) {
  const who = x.row === 't' ? 'match' : ((m.rows || []).find((r) => r.row === x.row) || {}).team || x.row;
  const sx = isNum(x.stoix) ? ` · Stoiximan <b>${odds(x.stoix)}</b> <span class="${signClass(x.stoix_overlay)}">${spct(x.stoix_overlay)}</span> / <span class="${signClass(x.stoix_overlay_h458)}">${spct(x.stoix_overlay_h458)}</span>`
    : ' · <span class="muted">Stoiximan: not at this line</span>';
  return `<li>${bookChip(x.book)} ${esc(who)} ${esc((CUP_STAT[x.stat] || x.stat).toLowerCase())} ${esc(x.way)} ${num(x.line, 1)} at <b>${odds(x.price)}</b>:
    ours ${pct(x.chance)} <span class="${signClass(x.overlay)}">${spct(x.overlay)}</span> · with H458 ${pct(x.chance_h458)} <span class="${signClass(x.overlay_h458)}">${spct(x.overlay_h458)}</span>${sx}${isNum(x.both) && x.both >= 0.2 ? ' <span class="tag tag-fast">20%+ both ways</span>' : ''}</li>`;
}
function cupViewPick(p) {
  return `<li>📄 <b>${esc(p.pick)}</b> @ ${odds(p.price)} at ${esc(p.book)} · <span class="${signClass(p.overlay)}">${spct(p.overlay)}</span> / <span class="${signClass(p.overlay_h458)}">${spct(p.overlay_h458)}</span> with H458 <span class="tag tag-warn">not proven</span>
    <details class="fold"><summary class="small">Why this pick?</summary><ul class="plain small lines-text">${(p.why || []).map((w) => `<li>${esc(w)}</li>`).join('')}</ul></details></li>`;
}
export function cupViewCard(CV, games, listed) {
  const V = CV || {};
  const label = Object.fromEntries((V.stats || []).map((s) => [s.id, s.label]));
  const tag = `<span class="tag">${esc([V.country, V.type].filter(Boolean).join(' · '))}</span>`;
  // H458's cup check beside ours, never in it (H465: no cup level beat the plain league model walking forward; Football's check 13:19)
  const cupCheck = (m) => Object.entries(V.levels || {}).map(([s, f]) => {
    const xs = (m.rows || []).map((r) => { const c = (r.cells || {})[s]; return c && isNum(c.cup) ? `${r.row === 't' ? 'match' : esc(r.team)} ${num(c.cup, 1)}` : ''; }).filter(Boolean);
    return xs.length ? `${esc((label[s] || s).toLowerCase())} ×${f}: ${xs.join(' · ')}` : '';
  }).filter(Boolean).join('; ');
  const when = (k) => `${dayLabel(ukDay(k) || '').slice(0, 3)} ${ukHM(k)} UK`;
  const body = (games || []).map((m) => {
    const ls = m.lines || [], ps = m.picks || [];
    const lines = ls.length ? `<p class="small intl-h"><b>The lines</b> <span class="muted">· our chance as the model says, then with H458’s cup level; Stoiximan’s price beside at our same chances</span></p>
      <ul class="book-lines">${ls.slice(0, 8).map((x) => cupViewLine(x, m)).join('')}</ul>${ls.length > 8 ? `<details><summary class="small">${ls.length - 8} more lines</summary><ul class="book-lines">${ls.slice(8).map((x) => cupViewLine(x, m)).join('')}</ul></details>` : ''}`
      : '<p class="muted small">No line priced yet.</p>';
    const picks = ps.length ? `<p class="small intl-h"><b>The pick</b> <span class="muted">· 20%+ both ways; 📄 paper, a new competition: real money only with your yes and PA’s PASS</span></p><ul class="plain small lines-text">${ps.map(cupViewPick).join('')}</ul>`
      : '<p class="muted small">No pick at 20%+ both ways on the lines held.</p>';
    return `<details class="fold pg-game"><summary><b>${esc(m.match)}</b> <span class="muted small">${esc(when(m.kick_utc))} · ${esc(m.comp || V.name || '')}${m.stage ? ` · ${esc(m.stage)}` : ''} · ${gapsSaid(m, label)}</span>
      ${tag}${m.derby ? ' <span class="tag tag-warn">derby</span>' : ''}${ps.length ? ` <span class="tag tag-fast">${ps.length} pick${ps.length === 1 ? '' : 's'}</span>` : ''}</summary>
      <p class="small muted">Every number: ${esc(m.model || V.model || '')}.${cupCheck(m) ? ` H458’s cup check, a second column, not ours: ${cupCheck(m)}.` : ''}</p>
      ${picks}${clubMatchView(V, m)}${lines}</details>`;
  }).join('');
  const rest = (listed || []).length ? `<p class="small intl-h"><b>Not forecast</b> <span class="muted">· a lower-league side: listed, no forecast</span></p>
    <ul class="plain small lines-text">${listed.map((x) => `<li>${esc(x.match)} <span class="muted">(${esc(when(x.kick_utc))})</span></li>`).join('')}</ul>` : '';
  return body || rest ? `<h3 class="sub-h">${esc(V.name || 'The cup')}: the league games’ match panel ${tag}</h3>${body}${rest}` : '';
}

// Today's filter chips (the user, 2 Nov 2026): my PF filter, a bookmaker, kick-off hours (UK), a stat, on top of the sport chips;
// they combine (AND), one tap clears them, and the phone keeps them (state.js saves S in localStorage, try/catch)
const STAT_NAMES = { throwins: 'throw-ins', sot: 'shots on target', goalkicks: 'goal kicks', fk365: 'free kicks', df: 'double faults',
  // basketball's and tennis's keys as their picks carry them (5 Nov 2026: the stat and side chip names them)
  pts: 'points', reb: 'rebounds', oreb: 'offensive rebounds', dreb: 'defensive rebounds', ast: 'assists', fg3: 'threes', fg2m: 'twos made',
  ftm: 'free throws made', tov: 'turnovers', stl: 'steals', blk: 'blocks', total: 'total games' };
export const HOURS = [{ id: 'all', label: 'Any time' }, { id: 'h2', label: 'Next 2 h' }, { id: 'h6', label: '2-6 h' },
  { id: 'today', label: 'Later today' }, { id: 'tomorrow', label: 'Tomorrow' }];
export function todayFilter(D, S, now) {
  const pfKeys = new Set((((D.feed.today || {}).pf || {}).books || []).flatMap((b) => (b.legs || []).map((l) => l.key)));
  const day = ukDay(new Date(now)), next = ukDay(new Date(now + 864e5));
  const inHours = (p) => {
    if (S.tHours === 'all' || !S.tHours) return true;
    if (!p.kickAt) return false;
    const h = (p.kickAt.getTime() - now) / 3600e3, d = ukDay(p.kickAt);
    return S.tHours === 'h2' ? h < 2 : S.tHours === 'h6' ? h >= 2 && h < 6 : S.tHours === 'today' ? h >= 6 && d === day : d === next;
  };
  // a stat and its side as one chip (the user, 4 Nov 2026: "throw-ins under", "aces over", "fouls under"); a stat alone, as saved
  // before, still cuts by the stat
  const statOk = (p) => {
    if (!S.tStat || S.tStat === 'all') return true;
    const [st, sd] = String(S.tStat).split('|');
    return p.stat === st && (!sd || p.side === sd);
  };
  const pass = (p) => (S.tPf !== 'on' || pfKeys.has(p.key)) && (!S.tBook || S.tBook === 'all' || p.book === S.tBook) && statOk(p) && inHours(p);
  const on = [S.tPf === 'on', S.tBook && S.tBook !== 'all', S.tHours && S.tHours !== 'all', S.tStat && S.tStat !== 'all',
    S.todaySport && S.todaySport !== 'all'].filter(Boolean).length;
  const tally = (key) => Object.entries(D.today.filter((p) => !natHidden(p)).reduce((o, p) => { const k = key(p); if (k) o[k] = (o[k] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]);
  return { pass, on, pfKeys, books: tally((p) => p.book).map(([b]) => b),
    stats: tally((p) => (p.stat && (p.side === 'over' || p.side === 'under') ? `${p.stat}|${p.side}` : null)).map(([id, n]) => ({ id, n })) };
}
export const statSideLabel = (id, n) => {
  const [st, sd] = String(id).split('|');
  const name = statName(st);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}${sd ? ` ${sd}` : ''}${isNum(n) ? ` (${n})` : ''}`;
};
export const statName = (s) => STAT_NAMES[s] || s;

// the hero's real-money plan, each Greek match day apart (the day ledger's day: fm/day_ledger.py, one cap a Greek match day, its own: H753).
// 3 Dec 2026: the tile added every upcoming pick's amount over Thu and Fri and read "£607 of the 500 day cap" while each day was inside
// it (Thu £412, Fri £259 in the ledger; PA's check for the Orchestrator 11:46). A pick a call turned to paper or don't-bet places nothing.
export function planByDay(upcoming) {
  const by = new Map();
  for (const p of upcoming || []) {
    if (!p || !p.kickAt || !isNum(p.place) || (p.verdict && p.verdict !== 'BET')) continue;
    const d = greekDay(p.kickAt);
    by.set(d, (by.get(d) || 0) + p.place);
  }
  return [...by.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}
export function planTile(days, steps, today) {                       // steps: util.capSteps; today: the Greek day, for a plan with nothing in it
  const wd = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
  if (!days || days.length <= 1) {
    const [day, v] = days && days.length ? days[0] : [today, 0], cap = capOn(steps, day);
    return `<small>Real-money plan</small><b>${money(v, '£', 0, false)}</b><span class="muted small">of the ${isNum(cap) ? `${int(cap)} ` : ''}day cap</span>`;
  }
  const caps = days.map(([d]) => capOn(steps, d)), known = caps.every(isNum), one = known && caps.every((c) => c === caps[0]);
  return `<small>Real-money plan</small><b>${days.map(([d, v]) => `${money(v, '£', 0, false)} ${wd(d)}`).join(' · ')}</b>`
    + `<span class="muted small">each Greek match day against its own ${one ? `${int(caps[0])} cap` : `cap${known ? `: ${days.map(([d], i) => `${int(caps[i])} ${wd(d)}`).join(', ')}` : ''}`}</span>`;
}

// H467 "Checked picks" (the user's choice 12:10-12:41 Thu 3 Dec 2026, DECISIONS b19a97c5; PA's walk-forward D:/football_work/_diag/h467/
// PROPOSAL.md): a pick is checked when it is still a BET (no call, no "now don't bet"), its overlay is 20%+ now, and its cell (its lane's
// record set x stat x over/under, every competition) is AHEAD beyond luck on 20+ bets settled before today, at level stakes (the board's
// verdict: level return / level luck >= 2). On 54 days of history: 258 bets +27.9% ±6.2% v the rest +11.6% ±3.2%. Display only.
export const CHECK = { edge: 0.20, n: 20, z: 2 };
export const laneSetOf = (p) => p.rset || 'paper';               // a card's lane record set (board.tier_part's rset; a stat pick's is the paper set)
const cellKey = (sport, set, stat, side) => `${sport}|${set}|${stat}|${side}`;
export function cellIndex(bets) {
  const m = new Map();
  for (const r of bets || []) {
    if (!r || !r.settled || !isNum(r.price) || !r.stat || !r.side) continue;
    const k = cellKey(r.sport, r.set, r.stat, r.side);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
}
export function cellRecord(p, index, beforeDay) {
  const rows = (index.get(cellKey(p.sport, laneSetOf(p), p.stat, p.side)) || []).filter((r) => r.day && r.day < beforeDay);
  const g = agg(rows);
  const z = g.n && g.levelLuck > 0 ? g.level / g.levelLuck : null;
  return { n: g.n, level: g.level, luck: g.levelLuck, z, set: laneSetOf(p) };
}
// H482 (fm/h482.py, frozen; the user's yes 11:32 4 Dec 2026): a basketball paper pick that fits the user's bars by stat and side, judged
// forward from 4 Dec (scripts/experiments/h482/judge.py). Display only: it changes no stake, bar or send
// the basis named per card (chck 16:25): a lane-6 card (H250's player unders) is judged on H250's raw overlay while it shows the capped one;
// a team card on the overlay of the showing its record counts (board.py: the counted showing's ours x price - 1)
export const FITS_TITLE = {
  lane6: 'H482: fits your basketball bars by stat and side, judged on the raw H250 overlay (this card shows the capped one, so a +15% card can carry it); judged forward from 4 Dec',
  team: 'H482: fits your basketball bars by stat and side, judged on the overlay of the showing the record counts (it can differ from the one shown); judged forward from 4 Dec',
};
export const fitsChip = (p) => (p && p.sport === 'basketball' && p.fits === true ? `<span class="tag" title="${laneNo(p) === 6 ? FITS_TITLE.lane6 : FITS_TITLE.team}">🎯 fits your model</span> ` : '');
export const overlayNow = (p) => (isNum(p.now_edge) ? p.now_edge : p.edge);
export function checkedPicks(picks, bets, today, index = cellIndex(bets)) {
  const out = [];
  for (const p of picks || []) {
    if (!p || p.verdict !== 'BET' || !ovIn(overlayNow(p), CHECK.edge)) continue;
    const cell = cellRecord(p, index, today);
    if (cell.n >= CHECK.n && isNum(cell.z) && cell.z >= CHECK.z) out.push({ ...p, cell });
  }
  return out.sort((a, b) => b.cell.z - a.cell.z || overlayNow(b) - overlayNow(a));
}
export const cellWords = (p) => `${p.stat} ${p.side} (${p.cell.set}): ${spct(p.cell.level)} on ${p.cell.n} ±${pct(p.cell.luck)}, ahead (${p.cell.z.toFixed(1)} bands)`;

// The paper lanes on Today (the user's "add asap", 4 Dec 2026; the Orchestrator's 13:24 ruling): each lane's cards in one collapsed group,
// its top 5 by overlay, then "show all"; never among the other cards. A lane card's verdict line starts "📋 Paper lane N · " (board.lane_card,
// lanes 2 and 3's alike), then its lane and record. Display only.
export const LANE_TOP = 5;
export const laneNo = (p) => { const m = /^📋 Paper lane (\d+) · /.exec(String((p && p.verdict_why) || '')); return m ? Number(m[1]) : null; };
export const laneTitle = (p) => String((p && p.verdict_why) || '').split(/ · (?:also at \d+ other books?|the same view as )/)[0];
export function laneGroups(cards) {
  const by = new Map();
  for (const p of cards || []) {
    const n = laneNo(p);
    if (n === null) continue;
    if (!by.has(n)) by.set(n, []);
    by.get(n).push(p);
  }
  const ov = (p) => (isNum(p.edge) ? p.edge : -Infinity);
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([n, ps]) => ({ n, title: laneTitle(ps[0]), cards: [...ps].sort((a, b) => ov(b) - ov(a)) }));
}
export function laneFold(g, line, cls = 'lines') {
  const top = g.cards.slice(0, LANE_TOP), more = g.cards.slice(LANE_TOP);
  return `<details class="fold lane-fold"><summary>${esc(g.title)} <span class="muted small">(${g.cards.length})</span></summary>
    <div class="${cls}">${top.map(line).join('')}</div>${more.length ? `<details class="fold lane-all"><summary class="small">show all ${g.cards.length}</summary><div class="${cls}">${more.map(line).join('')}</div></details>` : ''}</details>`;
}

// REGISTER row 31, the user's two choices (DECISIONS d7aaf7ce, the board chat's dialog at 00:04 UK Sat 12 Dec 2026): an empty card is
// one grey line (its name and why, its id kept for links); under the hero one row of chips, each opening its section's fold and
// jumping to it. A chip shows only when its section is on the page. Display only.
export function emptyLine(id, name, why) {
  return `<p class="muted small empty-line" id="${esc(id)}">${esc(name)}: ${esc(why)}</p>`;
}
export function jumpStrip(body, list) {
  const on = list.filter(([id]) => body.includes(` id="${id}"`));
  if (on.length < 2) return '';
  return `<nav class="jump" aria-label="Jump to a section"><div class="seg seg-sm" role="group">${on.map(([id, name, n]) => `<button type="button" data-jump="${esc(id)}">${esc(name)}${n ? ` <b>${n}</b>` : ''}</button>`).join('')}</div></nav>`;
}
export function jumpTo(id) {
  const el = typeof document === 'undefined' ? null : document.getElementById(id);
  if (!el) return false;
  const d = el.querySelector('details[data-fold]');
  if (d && !d.open) d.open = true;                                  // a folded section opens, as a tap on its heading would
  el.scrollIntoView({ block: 'start' });
  return true;
}

export function render(ctx) {
  const { D, S } = ctx;
  setBars(((D.feed.today || {}).guide || {}).bars);
  BTIERS = (D.feed.today || {}).btiers || null;
  TIER_ON = !!(D.feed.today || {}).tier_on;
  BOARD = D;
  TIER_STATUS = (D.feed.today || {}).tier_status || null;
  const now = Date.now();
  const today = greekDay();
  const sport = S.todaySport;
  const F = todayFilter(D, S, now);
  const shownAll = D.today.filter((p) => inSport(p.sport, sport) && F.pass(p) && !natHidden(p));   // natHidden: 15 Nov 2026
  // Today's fold (the user's yes, 16 Nov 2026 15:11): a Don't bet under 10% the build marked `fold` is logged, not drawn, until tapped
  const folded = shownAll.filter((p) => p.fold);
  const picks = S.tFold === 'show' ? shownAll : shownAll.filter((p) => !p.fold);
  const upcoming = picks.filter((p) => p.kickAt && p.kickAt.getTime() > now && p.status !== 'won' && p.status !== 'lost');
  const inPlay = picks.filter((p) => p.kickAt && p.kickAt.getTime() <= now && p.status !== 'won' && p.status !== 'lost' && now - p.kickAt.getTime() < 2.7 * 3600e3);
  const sorted = [...upcoming].sort(S.todaySort === 'kick'
    ? (a, b) => a.kickAt - b.kickAt || (!!a.experimental - !!b.experimental) || (b.stake || 0) - (a.stake || 0)
    : (a, b) => (!!a.experimental - !!b.experimental) || (b.stake || 0) - (a.stake || 0) || (b.edge || 0) - (a.edge || 0));   // an experimental cell last (23 Nov 2026)
  const plain = sorted.filter((p) => laneNo(p) === null);           // the paper lanes' cards go to their own folds (laneGroups)
  const laneCards = sorted.filter((p) => laneNo(p) !== null);
  const next = upcoming.length ? Math.min(...upcoming.map((p) => p.kickAt.getTime())) : null;
  // the plan's real money still to place: a pick a chat's call turned to paper or don't-bet places nothing (31 Oct 2026: Vallecano's
  // throw-ins, called PAPER, still added its 25)
  const planDays = planByDay(upcoming);   // each Greek match day against its own cap (3 Dec 2026: Thu and Fri added up read £607 "of the 500")
  const paperToday = D.bets.filter((r) => r.set === 'paper' && r.sport === 'football' && r.day === today);
  const gToday = agg(paperToday);
  const byBook = {};
  for (const p of upcoming) byBook[p.book] = (byBook[p.book] || 0) + 1;

  const hero = `<section class="hero card">
    <div class="hero-date"><h1>${esc(dayLabel(ukDay(new Date(now))))}</h1><span class="muted">All times UK</span></div>
    <div class="hero-stats">
      <div title="${esc(Object.entries(byBook).map(([b, n]) => `${b} ${n}`).join(' · ') || 'nothing open')}"><small>To bet</small><b>${upcoming.filter((p) => p.verdict === 'BET').length}</b><span class="muted small">${upcoming.filter((p) => p.verdict === 'UNPROVEN').length} 🧪 · ${upcoming.filter((p) => p.verdict === 'PAPER').length} paper<span class="hero-more"> · ${upcoming.filter((p) => p.verdict === "DON'T BET").length} don't bet · ${Object.entries(byBook).map(([b, n]) => `${esc(b)} ${n}`).join(' · ') || 'nothing open'}</span></span></div>
      <div><small>Next kick-off</small><b>${next ? esc(ukHM(next)) : '–'}</b><span class="muted small">${next ? until(next - now) : 'no more today'}</span></div>
      <div>${planTile(planDays, capSteps(D.feed), today)}</div>
      <div><small>Paper today</small><b class="${signClass(gToday.profit)}">${gToday.n ? money(gToday.profit) : '–'}</b><span class="muted small">${gToday.n ? `${gToday.won} of ${gToday.n} won` : 'none settled yet'}${gToday.open ? ` · ${gToday.open} open` : ''}</span></div>
    </div>
    ${(() => { const l = loggedLine(D.today.filter((p) => inSport(p.sport, sport))); return l ? `<div class="small muted hero-logged">${esc(l)}</div>` : ''; })()}
    <div class="hero-controls">${chips('todaySport', [{ id: 'all', label: 'All sports' }, { id: 'football', label: 'Football' }, { id: 'basketball', label: 'Basketball' }, { id: 'tennis', label: 'Tennis' }, { id: 'nhl', label: 'NHL' }, { id: 'amfootball', label: 'NFL 🏈' }], sport, { small: true })}
      ${chips('todaySort', SORTS, S.todaySort || 'best', { small: true })}</div>
  </section>`;

  const shown = upcoming.length + inPlay.length;
  const filterBar = `<section class="card tfilter">
    <div class="tf-row"><div class="seg seg-sm" role="group"><button type="button" class="${S.tPf === 'on' ? 'on' : ''}" data-set="tPf" data-value="${S.tPf === 'on' ? 'off' : 'on'}" aria-pressed="${S.tPf === 'on'}">My filter</button></div>
      <span class="small"><b>${shown}</b> <span class="muted">pick${shown === 1 ? '' : 's'} shown${F.on ? ` · ${F.on} filter${F.on === 1 ? '' : 's'} on` : ''}</span></span>
      ${F.on ? '<button type="button" class="link small" data-set="todayClear" data-value="1">Clear</button>' : ''}</div>
    <details class="tf-more"${S.tBook !== 'all' || S.tHours !== 'all' || S.tStat !== 'all' ? ' open' : ''}><summary class="small muted">Bookmaker, hours, stat and side</summary>
      ${chips('tBook', [{ id: 'all', label: 'Every book' }, ...F.books.map((b) => ({ id: b, label: b }))], S.tBook || 'all', { small: true })}
      ${chips('tHours', HOURS, S.tHours || 'all', { small: true })}
      ${chips('tStat', [{ id: 'all', label: 'Every stat' }, ...F.stats.map((s) => ({ id: s.id, label: statSideLabel(s.id, s.n) }))], S.tStat || 'all', { small: true })}
    </details></section>`;

  // today's open decisions, waiting for the user's yes (the orchestrator's ask of 29 Oct 2026: the user is out, reads
  // the board on the phone); logs/pending_decisions.json, any chat appends to it (board.py's pending_decisions()). Only the
  // unanswered sit at the top (the user, 29 Oct evening: "since the questions are answered, move them from the top of my
  // board"): the answered go to a folded "Answered" card lower down with their choice and date, and a to-do (kind "todo",
  // e.g. pasting the bookmakers' histories) is a small reminder near the bottom until a chat marks it done, never a decision
  const PD = D.feed.pending || [];
  const isTodo = (x) => x.kind === 'todo';
  const onDay = (t) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? String(t).slice(0, 10) : dayLabel(ukDay(d), false); };
  // only live questions wait (the user, 2 Nov 2026: "remove jargon junk"): one withdrawn, or 3 days with no answer, folds into a
  // "dropped" line; never answered, so nothing reads a yes from it
  const stale = (x) => !!x.withdrawn_at || (x.added && now - Date.parse(x.added) > 3 * 864e5);
  const screen = (x) => x.kind === 'screen check';                  // asked by Telegram only, never on the board (the user, 2 Nov 2026)
  const pdDropped = PD.filter((x) => !isTodo(x) && !screen(x) && !x.answered_at && stale(x));
  const pdWaiting = PD.filter((x) => !isTodo(x) && !screen(x) && !x.answered_at && !stale(x));
  const pdAnswered = PD.filter((x) => !isTodo(x) && x.answered_at)
    .sort((a, b) => String(b.answered_at).localeCompare(String(a.answered_at)) || (Number(a.number) || 0) - (Number(b.number) || 0));
  const pdTodo = PD.filter((x) => isTodo(x) && !x.done_at);
  const pendingCard = pdWaiting.length ? section(`Waiting for your yes (${pdWaiting.length})`,
    `<div class="lines">${pdWaiting.map((x) => `<details class="early-line">
      <summary class="bet-line"><span class="bl-main"><span class="bl-bet">${esc(x.title)}</span><span class="bl-match muted">${esc(x.group)}</span></span>
      <span class="bl-side small">${esc(x.label)}</span></summary>
      <p class="small">${esc(x.why)}</p>${(x.alt || []).length ? `<p class="muted small">Or: ${x.alt.map(esc).join('; ')}.</p>` : ''}</details>`).join('')}</div>`,
  { sub: 'The recommended option shown first, with why; paper until you answer - nothing here changes real money by itself. Reply in the BB Picks chat (e.g. "1a 2a 3a 4a") and it is recorded here, not applied.', id: 'pending' }) : '';
  const answeredCard = pdAnswered.length ? section(`Answered (${pdAnswered.length})`,
    `<ul class="plain">${pdAnswered.map((x) => `<li class="small"><b>${esc(x.title)}</b>: ${esc(x.choice)} <span class="muted">(${esc(onDay(x.answered_at))})</span></li>`).join('')}</ul>`,
  { sub: 'Your replies, newest first: recorded from the BB Picks chat; the chats apply them, the bot never does.', id: 'answered', wide: true, fold: 'today.answered' }) : '';
  const droppedLine = pdDropped.length ? `<details class="since" style="border-left-color:var(--muted)"><summary class="small muted">Dropped: ${pdDropped.length} old question${pdDropped.length === 1 ? '' : 's'} with no answer</summary>
    <ul class="plain">${pdDropped.map((x) => `<li class="small muted">${esc(x.title)}${x.withdrawn_at ? ' (withdrawn as stale)' : ''}</li>`).join('')}</ul></details>` : '';
  const todoLine = pdTodo.map((x) => `<div class="since" style="cursor:default;border-left-color:var(--muted)"><span class="since-label">To do</span>
    <span class="since-facts small">${esc(x.label)}${x.why ? ` <span class="muted">(${esc(x.why)})</span>` : ''}${x.answered_at
      ? ` <span class="muted">· you said: ${esc(x.choice)}, ${esc(onDay(x.answered_at))}</span>` : ''}</span></div>`).join('');

  const liveToggle = `<button type="button" class="link small" data-set="liveOn" data-value="${S.liveOn ? 'false' : 'true'}">${S.liveOn ? 'Pause live' : 'Resume live'}</button>`;
  // Live's in-play finding (29 Oct 2026, the orchestrator's ask): in play, our number is less sharp than Superbet's
  // outside fouls; nothing sent changes (the live alerts stay paper, half-time only)
  const liveCard = inPlay.length ? section(`In play (${inPlay.length})`, `<div class="picks">${inPlay.filter((p) => laneNo(p) === null).map((p) => pickCard(p, now)).join('')}</div>${laneGroups(inPlay).map((g) => laneFold(g, (p) => pickCard(p, now), 'picks')).join('')}`,
    { sub: (S.liveOn ? 'Live from ESPN every 75 seconds while this page is open; a count ESPN lacks comes from the laptop.' : 'Live updates are paused to save data.')
        + ' In play, Superbet\'s live price is sharper outside fouls; the live alerts stay paper.', id: 'live', actions: liveToggle, wide: true, fold: 'today.live' }) : '';

  // the day's bets first, a line each (the user, 30 Oct 2026: "make Today more slick and collapse most parts on top"): the ✅ BET
  // picks still to start, best first, a tap opens the pick; every card below folded behind its title until opened
  const bets = sorted.filter((p) => p.verdict === 'BET');
  const yours = sorted.filter((p) => p.verdict === 'UNPROVEN');      // 🧪 unproven: your call (the user's rule of 31 Oct 2026), after the bets
  const PGM = Object.fromEntries(((D.feed.pregame || {}).matches || []).map((m) => [m.match, m]));   // the clubs' last 10 (clubStats)
  const kickOf = (p) => kickUK(p.kick);                           // the standard: always the day and UK (DECISIONS dc0cdece, 26 Nov 2026)
  const betLine = (p) => `<button type="button" class="bet-line" data-pick="${esc(p.key)}">
      <span class="bl-main"><span class="bl-bet">${p.verdict === 'UNPROVEN' ? verdictChip(p) : ''}${keyStar(p)}${btierChip(p)}${tierChip(p)}${fitsChip(p)}${esc(p.bet)}${p.gone ? ` <span class="tag tag-warn" title="${esc(goneWords(p))}">${esc(goneTag(p))}</span>` : ''}</span><span class="bl-match muted">${esc(kickOf(p))} · ${esc(p.match)}${p.derby ? ` · ${esc(p.derby)}` : ''}</span>${derbyHistRow(p)}${hardStats(clubStats(p, PGM))}${trackLine(p)}${gapFirst(p)}${updatedLine(p)}${isCareful(p) ? `<span class="bl-stats">${esc(carefulWords(p))}</span>` : ''}</span>
      <span class="bl-side">${bookChip(p.book)}<span class="bl-price">${odds(p.price)}</span><span class="${signClass(p.edge)} small">${spct(p.edge)}</span><span class="bl-profit" title="${esc(amountOf(p).sub)}">${amountOf(p).v}</span></span></button>`;
  // the key picks first (the user, 11 Nov 2026 08:2x via the orchestrator: "highlight big opps and minimise marginal picks ... 3-4 key
  // picks ... 30%+ overlay"): 30%+ on top, best first, the top-pick check beside each; the rest folded with their count, still sent
  // and recorded. Display only: nothing sent, staked or recorded changes
  // the board's flag on a careful national row, else the whole percent (12 Nov 2026); never an experimental cell's pick (the Orchestrator's
  // 14:44 of 23 Nov 2026: a 30%+ UCL offsides sat in the key list above its game's 20-30% fouls pick in the others): it goes to the
  // others' end, as the £100 reserve is never the cell's (8518e677)
  const isKey = (p) => keyPick(p) && !p.experimental;
  const checked = checkedPicks(bets, D.bets, today);                // H467 (DECISIONS b19a97c5): the checked picks, display only
  const checkedCard = !checked.length ? emptyLine('checked', '✔ Checked picks', 'none, no pick clears the bar right now') : section(`✔ Checked picks (${checked.length})`, checked.length
    ? `<div class="lines">${checked.map((p) => `${betLine(p)}<p class="muted small chk-rec">${esc(cellWords(p))}</p>`).join('')}</div>`
    : '<p class="empty">No pick clears the bar right now.</p>',
  { sub: 'Still a bet, 20%+ over the price now, and its kind of pick (lane, stat, over or under) ahead beyond luck on 20+ settled bets before today, at level stakes. On history: 258 bets, +27.9% ±6.2% against +11.6% ±3.2% for the rest (H467).', id: 'checked' });
  const anyCareful = bets.some(isCareful);                           // H245: the titles name the careful key line beside the 30%
  const keyAt = `${Math.round(KEY_EDGE * 100)}%+ over the price${anyCareful ? `; national teams ${carefulKeyAt(((D.feed.today || {}).intl || {}).careful)}` : ''}`;
  // a key pick sent on an earlier day, already on the slip (board.today_intl_old's key_sent; the user, 13 Nov 2026 ~14:00: "why
  // today's key picks are only corners"): in the key list with its send day, never an amount: don't place it again
  const onSlip = sorted.filter((p) => p.key_sent && isNum(p.edge));
  const kEdge = (p) => (p.key_sent && isNum(p.now_edge) ? p.now_edge : p.edge);   // a slip pick's key mark is on today's number (13 Nov 2026)
  const key = [...bets.filter(isKey), ...onSlip].sort((a, b) => (!!a.experimental - !!b.experimental) || kEdge(b) - kEdge(a));   // an experimental cell last (the user's Option 1)
  const others = bets.filter((p) => !isKey(p));
  const checkMark = (p) => (p.top_check ? ` <span class="small ${p.top_check.startsWith('Top pick: checked') ? 'pos' : 'neg'}">${p.top_check.startsWith('Top pick: checked') ? 'checked ✓' : '✗ check'}</span>` : '');
  const slipLine = (p) => `<button type="button" class="bet-line" data-pick="${esc(p.key)}">
      <span class="bl-main"><span class="bl-bet">${tierChip(p)}${esc(p.bet)}</span><span class="bl-match muted">${esc(kickOf(p))} · ${esc(p.match)}${p.derby ? ` · ${esc(p.derby)}` : ''}</span>${derbyHistRow(p)}<span class="bl-stats">📌 Sent ${esc(p.key_sent || p.on_slip)}: if you placed it, it’s on your slip; don’t place again${isNum(p.now_edge) ? ` · ${spct(p.now_edge)} now` : ''}</span>${trackLine(p)}${gapFirst(p)}</span>
      <span class="bl-side">${bookChip(p.book)}<span class="bl-price">${odds(p.price)}</span><span class="${signClass(p.edge)} small">${spct(p.edge)}</span></span></button>`;
  // the top-pick check beside the stake-test words, where it stood before the track line came (PA's N1 on part 1c, 23 Nov 2026: at the
  // end of the track line it read as if the track had been checked); a pick with no stake-test line gets the check on its own line
  const keyLine = (p) => {
    if (p.key_sent) return slipLine(p);
    const mark = checkMark(p), line = betLine(p), proof = proofLine(p);
    if (!mark) return line;
    if (proof && line.includes(proof)) return line.replace(proof, () => proof.replace(/<\/span>$/, () => `${mark}</span>`));
    return line.replace('</span></span>\n      <span class="bl-side">', () => `</span><span class="bl-stats">${mark.trim()}</span></span>\n      <span class="bl-side">`);
  };
  // no key pick (the user, 12 Nov 2026 ~08:55: "If we don't have 30% OK let's have the rest so I evaluate myself too"): the others
  // open on top under their own label; with key picks they stay folded, a tap away. Nothing at 20%+ is hidden
  const othersLines = `<div class="lines">${others.map(betLine).join('')}</div>`;
  const betsBody = !bets.length && !onSlip.length ? `<p class="empty">No ✅ bet open${sport !== 'all' ? ' in this sport' : ''} right now: the picks on paper are under "All picks".</p>`
    : key.length ? `<h3 class="sub-h">⭐ Key picks, ${keyAt} (${key.length})</h3><div class="lines">${key.map(keyLine).join('')}</div>
      ${others.length ? `<details class="fold key-others"><summary class="small">The others, ${others.length} under ${anyCareful ? 'the key line' : `${Math.round(KEY_EDGE * 100)}%`} <span class="muted">(still sent and recorded)</span></summary>${othersLines}</details>` : ''}`
      : `<h3 class="sub-h">No key picks today: these are ${anyCareful ? 'under the key line' : '20-30%'} (${others.length})</h3>${othersLines}`;
  // the full-rules picks the sender said not to bet (every sport's advice, 12 Nov 2026), folded with the reason on each
  const dont = sorted.filter((p) => p.advice && p.verdict !== 'BET' && !p.key_sent && !p.on_slip);   // on the slip: the key list or its fold
  // an earlier send of today's games under 30% now, already on the slip (board.today_intl_old's on_slip; the orchestrator, 13 Nov 2026
  // 17:35): its own fold, never "Don't bet", never an amount
  const slipOnly = sorted.filter((p) => p.on_slip && !p.key_sent);
  const dontLine = (p) => `<button type="button" class="bet-line" data-pick="${esc(p.key)}">
      <span class="bl-main"><span class="bl-bet">${tierChip(p)}${esc(p.bet)}</span><span class="bl-match muted">${esc(kickOf(p))} · ${esc(p.match)}${p.derby ? ` · ${esc(p.derby)}` : ''}</span>${derbyHistRow(p)}<span class="bl-stats">⛔ Don't bet: ${esc(p.verdict_why || '')}</span>${trackLine(p)}${gapFirst(p)}${updatedLine(p)}</span>
      <span class="bl-side">${bookChip(p.book)}<span class="bl-price">${odds(p.price)}</span><span class="${signClass(p.edge)} small">${spct(p.edge)}</span></span></button>`;
  const dontFold = dont.length ? `<details class="fold key-others"><summary class="small">Don't bet (${dont.length}) <span class="muted">the reason on each</span></summary><div class="lines">${dont.map(dontLine).join('')}</div></details>` : '';
  const slipFold = slipOnly.length ? `<details class="fold key-others"><summary class="small">📌 Sent on an earlier day (${slipOnly.length}) <span class="muted">if you placed it, it’s on your slip; don’t place again</span></summary><div class="lines">${slipOnly.map(slipLine).join('')}</div></details>` : '';
  const betsCard = section(`To bet (${key.length ? `⭐ ${key.length} key${onSlip.length ? ` (${onSlip.length} sent earlier)` : ''} · ` : ''}${bets.length}${yours.length ? ` · 🧪 ${yours.length} your call` : ''})`, `${betsBody}${slipFold}${dontFold}
    ${yours.length ? `<h3 class="sub-h">🧪 Unproven: your call (${yours.length})</h3><p class="muted small">Lanes still proving themselves, each its own record: send them if you choose, at a stake you choose.</p><div class="lines">${yours.map(betLine).join('')}</div>` : ''}`,
  { sub: 'Each line: the pick, kick-off and match; the bookmaker, price, overlay and stake (the real-money amount where the plan has one). Tap one for its card.', id: 'bets' });

  const FULL = 5;                                                   // the best five in full, the rest a line each (a tap opens one)
  const rest = plain.slice(FULL);
  const restLine = (p) => `<button type="button" class="bet-line" data-pick="${esc(p.key)}">
      <span class="bl-main"><span class="bl-bet">${p.verdict === 'UNPROVEN' ? verdictChip(p) : ''}${keyStar(p)}${btierChip(p)}${tierChip(p)}${fitsChip(p)}${esc(p.bet)}</span><span class="bl-match muted">${esc(kickUK(p.kick))} · ${esc(p.match)}${p.derby ? ` · ${esc(p.derby)}` : ''}</span>${derbyHistRow(p)}${trackLine(p)}${gapFirst(p)}</span>
      <span class="bl-side">${bookChip(p.book)}<span class="bl-price">${odds(p.price)}</span><span class="${signClass(p.edge)} small">${spct(p.edge)}</span><span class="bl-profit" title="${esc(amountOf(p).sub)}">${amountOf(p).v}</span></span></button>`;
  const restList = rest.length ? `<h3 class="sub-h">${rest.length} more, best first</h3><div class="lines">${rest.map(restLine).join('')}</div>`: '';
  const laneFolds = laneGroups(laneCards).map((g) => laneFold(g, restLine)).join('');   // each paper lane, collapsed
  // basketball's and the NHL's own sections (5 Nov 2026): their picks a line each, their games' tables, their best bets' rows
  const PGB = ((D.feed.pregame || {}).sports || {}).basketball;
  const basketCard = sport === 'all' || sport === 'basketball'
    ? sportDay('basketball', plain.filter((p) => p.sport === 'basketball'), PGB, D.feed.early_winners, now, restLine,
      btiersNote(BTIERS) + (PGB && PGB.score ? pgScore(PGB.score, Object.fromEntries((PGB.stats || []).map((x) => [x.id, x.label])), 'basketball') : '')) : '';
  const nhlCard = sport === 'all' || sport === 'nhl' ? sportDay('nhl', sorted.filter((p) => p.sport === 'nhl'), (D.feed.today || {}).nhl_games, D.feed.early_winners, now, restLine, '', paperOf(D.bets, 'nhl', now)) : '';
  // American football (the user, 29 Nov 2026 11:05): the NFL's (H433) and the NCAAF's (H437) paper picks in one card, each tagged
  const nflCard = sport === 'all' || sport === 'amfootball' ? sportDay('amfootball', sorted.filter((p) => inSport(p.sport, 'amfootball')), null, D.feed.early_winners, now, restLine, '', paperOf(D.bets, 'amfootball', now)) : '';
  const ncaafCard = '';
  // the fold's one line (16 Nov 2026): how many Don't bets under 10% each sport logged and did not draw, and the tap that draws them
  const foldBy = folded.reduce((o, p) => { o[p.sport] = (o[p.sport] || 0) + 1; return o; }, {});
  const foldLine = folded.length ? `<p class="small fold-line">Logged, not shown: ${Object.entries(foldBy).map(([sp, n]) => `${n} ${esc(sp)}`).join(', ')} under 10% (still logged and settled) · <button type="button" class="link small" data-set="tFold" data-value="${S.tFold === 'show' ? 'hide' : 'show'}">${S.tFold === 'show' ? 'hide them' : 'tap to show'}</button></p>` : '';
  const toPlace = section(`All picks (${upcoming.length}: ${upcoming.filter((p) => p.verdict === 'BET').length} to bet)`, upcoming.length ? `<div class="picks">${plain.slice(0, FULL).map((p) => pickCard(p, now)).join('')}</div>${restList}${laneFolds}${foldLine}`
    : `<p class="empty">Nothing open to place${sport !== 'all' ? ' in this sport' : ''} right now. The next run's picks arrive here on their own.</p>${foldLine}`,
  { sub: sport === 'basketball' ? 'Basketball: the team counts sent 🧪 unproven, your call (since 31 Oct, their own record); the player lines stay paper. Each card says why.'
    : 'Each card says first: ✅ bet, 🧪 unproven: your call (a lane still proving itself, its own record), 📄 paper (don’t bet) or ⛔ don’t bet. Stake on the 1,000 bank; "place" is the real-money plan after the ' + (isNum(capOn(capSteps(D.feed), today)) ? `${int(capOn(capSteps(D.feed), today))} ` : '') + 'day cap and the bookmakers’ caps.', id: 'place', wide: true, fold: 'today.picks' });

  // the early look (scripts/early_look.py, the user's ask of 18 Oct 2026, late evening): what a run would make of the lines
  // read so far, nothing logged; the bot's /early reads the same feed (one source)
  const E = D.feed.early || {};
  const eRows = (E.rows || []).filter((r) => inSport(r.sport || 'football', sport))   // tennis and basketball rows carry their sport
    .sort((a, b) => (a.bar !== 'send') - (b.bar !== 'send') || String(a.kick).localeCompare(String(b.kick)) || b.edge - a.edge);
  const eQuiet = (E.matches || []).filter((m) => !m.picks && m.note && (sport === 'all' || sport === 'football'));
  const whenOf = (k) => `${dayLabel(ukDay(k) || '').slice(0, 3)} ${esc(ukHM(k))}`;
  const early = eRows.length || eQuiet.length ? section(`Early look (${eRows.filter((r) => r.bar === 'send').length} would go out)`, `
    ${eRows.length ? `<div class="lines">${eRows.map((r) => `<details class="early-line"><summary class="bet-line">
        <span class="bl-main"><span class="bl-bet"><span class="vchip v-paper">📄 not a pick yet</span>${esc(r.bet)}</span><span class="bl-match muted">${whenOf(r.kick)} · ${esc(r.match)}${r.comp ? ` · ${esc(compName(r.comp))}` : ''}</span>${trackLine(r)}</span>
        <span class="bl-side">${bookChip(r.book)}<span class="bl-price">${odds(r.price)}</span><span class="${signClass(r.edge)} small">${spct(r.edge)}</span><span class="tag${r.bar === 'send' ? ' tag-fast' : ''}">${r.bar === 'send' ? 'would send' : 'keep back'}</span></span></summary>
        <p class="small">${esc(r.why || '')}</p>
        <p class="muted small">Our chance ${pct(r.ours)} against the ${pct(r.needs)} the price needs${r.stake ? `; stake ${money(r.stake, '£', 1, false)}` : ''}${r.other ? ` · ${esc(r.other)}` : ''}; read ${esc(r.read || '')} UK.</p></details>`).join('')}</div>`
    : '<p class="empty">No line clears 10% yet.</p>'}
    ${eQuiet.length ? `<details class="fold"><summary>${eQuiet.length} matches without a pick, and why</summary><ul class="plain">${eQuiet.map((m) => `<li><b>${esc(m.match)}</b> <span class="muted">${whenOf(m.kick)}</span>: ${esc(m.note)}</li>`).join('')}</ul></details>` : ''}`,
  { wide: true, fold: 'today.early', sub: `What a run would make of the lines read so far (made ${esc(ukStamp(E.made_greek).slice(5))}): league matches on the stat picks’ rule, European ones on fouls and offsides at half stake${E.more_made_greek ? `; tennis and basketball on their lanes’ own rules (made ${esc(ukStamp(E.more_made_greek).slice(5))})` : ''}. Not logged and not picks yet: the runs decide at their own prices.`, id: 'early' }) : '';

  // H77 (the user's choice of 24 Oct 2026): a new-team match's lines, through the same bars, on paper and never sent: shown to
  // look at and place by hand if the user chooses; the new side and "would be sent" or why kept back lead the reason
  const ntRows = sport === 'all' || sport === 'football'
    ? D.bets.filter((r) => r.set === 'newteam' && r.status === 'open' && (!r.kickAt || r.kickAt.getTime() > now - 3 * 3600e3))
      .sort((a, b) => (a.kickAt || 0) - (b.kickAt || 0) || (b.edge || 0) - (a.edge || 0)) : [];
  const newTeam = ntRows.length ? section(`New team, on paper (${ntRows.length})`, `<div class="lines">${ntRows.map((r) => `<details class="early-line"><summary class="bet-line">
      <span class="bl-main"><span class="bl-bet">${esc(r.bet)}</span><span class="bl-match muted">${whenOf(r.kick)} · ${esc(r.match)}${r.comp ? ` · ${esc(compName(r.comp))}` : ''}</span></span>
      <span class="bl-side">${bookChip(r.book)}<span class="bl-price">${odds(r.price)}</span><span class="${signClass(r.edge)} small">${spct(r.edge)}</span><span class="tag tag-warn">new team</span></span></summary>
      <p class="small">${esc(r.why || '')}</p>
      <p class="muted small">Our chance ${pct(r.ours)} against the ${pct(r.needs)} the price needs; paper stake ${money(r.stake, '£', 1, false)}.</p></details>`).join('')}</div>`,
  { wide: true, fold: 'today.newteam', sub: 'Lines in matches where a side has under 20 matches in the data. No pick goes out there, so these go through the same bars, staked on paper and settled apart: not picks, to look at and place by hand if you choose.',
    actions: `<button class="link" ${goAttr({ tab: 'results', sport: 'football', set: 'newteam' })}>Record →</button>`, id: 'newteam' }) : '';

  const intlCard_ = sport === 'all' || sport === 'football' ? intlCard((D.feed.today || {}).intl, D.bets, now) : '';   // 🌍 the internationals (7 Nov 2026)
  const CU = (D.feed.today || {}).cups || {};
  // H464 (2 Dec 2026): the cup's ties in the league games' match panel (today.cups.view); its cup's simpler cards step aside
  const CV = CU.view || {};
  const cvOn = (x) => new Date(x.kick_utc).getTime() > now - 2.5 * 3600e3;
  const cvGames = sport === 'all' || sport === 'football' ? (CV.matches || []).filter(cvOn) : [];
  const cvListed = sport === 'all' || sport === 'football' ? (CV.listed || []).filter(cvOn) : [];
  const cupTies = sport === 'all' || sport === 'football'
    ? (CU.ties || []).filter((t) => !t.kick || new Date(t.kick).getTime() > now - 2.5 * 3600e3).filter((t) => !(cvGames.length && t.cup === CV.cup)) : [];
  const cupN = cupTies.length + cvGames.length + cvListed.length;
  const cupsCard = cupN ? section(`Domestic cups (${cupN}, new competition)`, `${cupViewCard(CV, cvGames, cvListed)}${cupTies.length ? `<div class="lines cup-ties">${cupTies.map(cupTie).join('')}</div>` : ''}`,
    { wide: true, fold: 'today.cups', id: 'cups', sub: `${esc(Object.values(CU.cups || {}).join(', '))}: each tie still to come, our paper forecast beside the bookmakers’ lines (made ${esc(String(CU.made || '').slice(5))} UK). The stats that are ours: those that beat a cup’s own average walking forward (shots and on target; the Coppa Italia on target alone), every stat in the Greek Cup (a league match at that venue, your method); the others are starred and never flagged; 20%+ means our chance times the price, at 1.50 to 3.00. A new competition: paper only, nothing picked or staked.` }) : '';

  // the weekend's early view, all sports (the orchestrator's ask of 29 Oct 2026): a fixture preview, not picks yet (a run
  // makes those closer to kick-off) - board.py's weekend_view(), built from the same pregame and cups data this page already
  // reads, so it costs nothing extra to fetch
  const WK = D.feed.weekend || {};
  const weekendCard = (WK.days || []).length ? section(`The weekend ahead (${esc(String(WK.from || '').slice(5))} to ${esc(String(WK.to || '').slice(5))})`, `
    ${WK.days.map((d) => `<h3 class="sub-h">${esc(dayLabel(d.day))} <span class="muted small">${d.comps.reduce((n, c) => n + c.n, 0)} fixtures</span></h3>
      <ul class="plain">${d.comps.map((c) => `<li><b>${esc(c.comp)}</b> <span class="muted">(${esc(c.sport)})</span>: ${c.n}</li>`).join('')}</ul>`).join('')}
    <p class="muted small">What we read there: ${Object.entries(WK.what || {}).map(([sp, w]) => `<b>${esc(sp)}</b> ${esc(w)}`).join('; ')}.</p>`,
  { wide: true, fold: 'today.weekend', sub: "A fixture preview, not picks: those come from a run closer to kick-off. Fills in on its own as the week's runs add to the schedule.", id: 'weekend' }) : '';

  const T = D.feed.today || {};
  const dbl = (T.doubles || []);
  const doubles = dbl.length ? section(`Doubles (${dbl.length})`, `<div class="minis">${dbl.map(doubleCard).join('')}</div>`, { wide: true, fold: 'today.doubles', sub: 'The best three a bookmaker, as the last run sent them. A double repeats its legs’ singles.' }) : '';
  // PF, the user's own parlay filter (fm/pf.py, H103; the user's ask of 1 Nov 2026): each bookmaker's top 5 of today's football
  // picks, folded under the picks; a preference, never a stake signal (H103's walk-forward did not prove it)
  const PF = T.pf || {};
  const pfCard = PF.day ? section('Your PF filter: the top 5 a bookmaker', (PF.books || []).length ? `<div class="minis">${PF.books.map((b) => `<article class="mini">
    <div class="mini-top">${bookChip(b.book)}<span class="vchip v-paper">a preference</span></div>
    <ul class="legs">${b.legs.map((l) => `<li><span>${esc(l.bet)}${l.note ? ` <i class="muted">(${esc(l.note)})</i>` : ''}</span><span class="muted small">${esc(l.match)} · ${esc(l.kick)} UK · ${spct(l.ov)}</span><b>${odds(l.price)}</b></li>`).join('')}</ul>
    ${b.more ? `<div class="mini-foot"><span class="muted small">and ${b.more} more past these</span></div>` : ''}
  </article>`).join('')}</div>` : '<p class="muted">Nothing among today’s picks still to kick off passes your filter.</p>',
  { wide: true, fold: 'today.pf', id: 'pf', sub: `Today’s football picks through your filter (the same as the parlay suggestions’): the six leagues and the three European cups, the Premier League in; the strong stats both ways (${esc((PF.stats || ['fouls', 'throw-ins', 'offsides', 'shots']).join(', '))}), never on target, goal kicks, corners or tackles; no ●○○, priced 1.60+, a stake of 10 or more, no don’t-bet pick; throw-ins overs at Novibet only; each pick’s line at every bookmaker that prices it, one a match, best overlay first, matches still to kick off today (UK). ${esc((PF.label || '').replace(/\s*\(H\d+[^)]*\)/, '').replace(/^./, (c) => c.toUpperCase()))}. Made ${esc(PF.made || '')} UK.` }) : '';
  // multiples (fm/multiples.py, the user's ask of 2 Nov 2026): a double and a treble a bookmaker from the day's bets, on paper, your
  // call; and your own slip: tick picks, each bookmaker's combined price, our chance and overlay at once (nothing is placed)
  const MU = T.multiples || {};
  const muSlip = (name, s) => !s ? '' : `<li><span><b>${name}</b> ${s.legs.map((x) => esc(x.bet)).join(' + ')}<span class="muted small"> · ${s.legs.map((x) => esc(x.match)).join(' · ')}${s.apart ? ` · legs start ${esc(s.kicks.join(', '))} UK` : ` · ${esc(s.kicks[0] || '')} UK`}</span></span>
    <span class="muted small">our chance ${Math.round(100 * s.chance)}% · ${spct(s.ov)}</span><b>${odds(s.price)}</b></li>`;
  const slipPicks = plain.filter((p) => isNum(p.price) && p.book);
  const muOne = (b) => { const s = b.parlay || b.treble || b.double; return s ? muSlip(s.legs.length === 3 ? 'Treble' : 'Double', s) : ''; };   // one parlay a book (16 Nov 2026)
  const multiCard = (MU.books || []).length || slipPicks.length ? section('One parlay a bookmaker', `${(MU.books || []).length ? `<div class="minis">${MU.books.map((b) => `<article class="mini">
    <div class="mini-top">${bookChip(b.book)}<span class="vchip v-paper">your call</span></div>
    <ul class="legs">${muOne(b)}</ul></article>`).join('')}</div>` : '<p class="muted">No bookmaker has two of today’s bets that fit (20%+ over, priced 1.50-2.50, one a match, no Premier League, no offsides).</p>'}
    ${slipPicks.length ? `<details class="fold slip-build"><summary>Build your own slip (${slipPicks.length} picks)</summary>
      <p class="muted small">Tick picks: each bookmaker’s slip shows its combined price, our chance and the overlay. Nothing is placed.</p>
      <div class="slip-out small" data-slip-out><span class="muted">Nothing ticked yet.</span></div>
      <ul class="plain slip-list">${slipPicks.map((p) => `<li><label class="small"><input type="checkbox" data-slip data-book="${esc(p.book)}" data-price="${p.price}" data-ours="${isNum(chanceOf(p)) ? chanceOf(p) : (isNum(p.edge) ? (1 + p.edge) / p.price : '')}" data-match="${esc(p.match)}" data-bet="${esc(p.bet)}">
        ${esc(p.bet)} <span class="muted">· ${esc(p.match)} · ${esc(p.book)} ${odds(p.price)}</span></label></li>`).join('')}</ul></details>` : ''}`,
  { wide: true, fold: 'today.multi', id: 'multi', sub: `On paper, your call: a slip idea from the day’s bets, not a pick. Our chance multiplies the legs’ chances (different matches). ${MU.day ? `For ${esc(dayLabel(MU.day))}; made ${esc(MU.made || '')} UK.` : ''}` }) : '';
  // Stoiximan's throw-ins against ours (Rest's logs/throwins_scan.json, H117b, 2 Nov 2026): a line a match, folded under the picks;
  // Europe's 🧪 unproven (your call), the domestic ones on the usual rules (sent only if the picks' bar passes them)
  const TS = T.throwins_scan || {};
  const tsRows = TS.rows || [];
  const tsChip = (r) => r.where === 'Europe' ? '<span class="vchip v-unproven">🧪 unproven: your call</span>'
    : r.sent ? '<span class="vchip v-bet">sent</span>' : '<span class="vchip v-paper">the usual rules</span>';
  const throwinsCard = tsRows.length ? section(`Stoiximan scan: throw-ins, goal kicks, fouls (${tsRows.length})`, `<div class="minis">${tsRows.map((r) => `<article class="mini">
    <div class="mini-top">${bookChip('Stoiximan')}${tsChip(r)}</div>
    <ul class="legs"><li><span>${esc(r.bet)}${r.outside ? ' <i class="muted">(⚠ a line further out than we have tested)</i>' : ''}</span><span class="muted small">${esc(r.match)} (${esc(r.league)}) · ${esc(r.kick)} UK · ${spct(r.ov)}</span><b>${odds(r.price)}</b></li></ul>
    <div class="mini-foot"><span class="muted small">ours ${Number(r.ours).toFixed(1)}, our chance ${Math.round(100 * r.chance)}%${r.club != null ? `, the clubs’ own ${Number(r.club).toFixed(1)}` : ''}${r.other_price ? ` · the other side ${odds(r.other_price)}` : ''}${r.superbet ? ` · Superbet ${esc(r.superbet)}` : ''}${r.betsson ? ` · Betsson ${esc(r.betsson)}` : ''}</span></div>
  </article>`).join('')}</div>`,
  { wide: true, fold: 'today.throwins', id: 'throwins', sub: `Stoiximan’s throw-ins lines against our count, a line a match still to kick off, best overlay first. Europe’s are 🧪 unproven: your call; the domestic ones are sent only if the picks’ bar passes them. Made ${esc(TS.made || '')} UK.` }) : '';
  // the day's checked top picks as one parlay (fm/top_check.py, CAPABILITIES 1c, 29 Oct 2026): paper only, never a bet
  const tp = (T.top_parlay || {}).parlay;
  const tpRec = (T.top_parlay || {}).record || {};
  const topParlay = tp && (tp.legs || []).length >= 2 ? section('Top picks parlay (paper)', `<div class="minis"><article class="mini">
    <div class="mini-top">${bookChip(tp.bookmaker)}<span class="vchip v-paper">📄 PAPER</span><b class="mini-price">${odds(tp.paid || tp.price)}</b></div>
    <ul class="legs">${tp.legs.map((l) => `<li><span>${esc(l.text || l.leg)}</span><span class="muted small">${esc(l.match)}${l.kick ? ' · ' + esc(ukHM(l.kick)) : ''}</span><b>${odds(l.price)}</b>${trackLine(l)}</li>`).join('')}</ul>
    <div class="mini-foot"><span>chance ${pct(tp.chance)}</span><span class="${signClass(tp.overlay)}">overlay ${spct(tp.overlay)}</span><span>paper stake ${money(tp.stake, '£', 2, false)}</span></div>
  </article></div>`, { wide: true, fold: 'today.topparlay', sub: `The day's checked top picks at one bookmaker, from different matches${tp.bonus ? `, its ${Math.round(tp.bonus * 100)}% parlay bonus counted` : ''}. Don't bet: on paper until it shows on its own record${tpRec.settled ? ` (so far ${tpRec.won} of ${tpRec.settled} won, ${money(tpRec.profit, '£', 0)})` : ''}.` }) : '';
  const bbList = (T.bb || []).filter((x) => !x.kick || fromGreek(x.kick).getTime() > now - 3 * 3600e3);
  const bb = bbList.length ? section(`BB ideas (${bbList.length}, paper)`, `<div class="minis">${bbList.map((x) => `<article class="mini">
      <div class="mini-top">${bookChip(x.book)}<span class="muted small">${esc(x.kick ? ukHM(x.kick) : '')}${x.rank ? ' · #' + x.rank : ''}</span><b class="mini-price">${odds(isNum(x.eff) && x.eff > x.price ? x.eff : x.price)}</b></div>
      <button type="button" class="pick-title" data-match="${esc(x.match)}">${esc(x.match)}</button>
      <ul class="legs">${x.legs.map((l) => `<li><span>${esc(l.bet)}</span>${l.base ? '<i class="leg-tag leg-base">our model backs it</i>' : l.why ? '<i class="leg-tag">added</i>' : ''}${l.why && !l.base ? `<span class="muted">${esc(l.why)}</span>` : ''}${trackLine(l)}</li>`).join('')}</ul>
      <div class="mini-foot"><span>chance ${pct(x.chance)}</span><span class="${signClass(x.edge)}">edge ${spct(x.edge)}</span>${isNum(x.boost) && x.boost > 0 ? `<span>boost ${pct(x.boost)}</span>` : ''}</div>
      ${bbRivals(x)}
      ${x.why ? `<p class="muted small" style="margin:0">${esc(x.why)}</p>` : ''}
    </article>`).join('')}</div>`, { wide: true, fold: 'today.bb', sub: 'The BB machine’s bet builders at Stoiximan and Superbet: legs our model backs, priced on our cautious chances, with the other bookmaker’s price for the same legs where it has one. On paper only, settled apart: never the paper account.' }) : '';
  const fun = [...(T.goals || []).map((x) => funCard(x, 'goals')), ...(T.fun || []).map((x) => funCard(x, 'fun'))];
  const cover = (T.cover || []).map((c) => `<li>${bookChip(c.book)} <b>${esc(c.bet)}</b> <span class="muted">${esc(c.match)} · ${esc(c.kick || '')}</span> <b>${odds(c.price)}</b> <span class="muted">place ${money(c.place, '£', 0, false)}</span></li>`).join('');
  // Pamestoixima's promo treble (H34, CAPABILITIES 26, 29 Oct 2026): board.py's pame_promo(), ledger/pame_promo.md
  // read straight through; beside the goals parlays, same as the weekend cover bet - never a pick
  const promo = T.promo || {};
  const promoRows = (promo.rows || []).map((r) => `<li><b>${esc(r.weekend)}</b> @${odds(r.price)} <span class="tag${r.outcome === 'won' ? ' tag-fast' : r.outcome === 'lost' || r.outcome === 'free bet back' ? ' tag-warn' : ''}">${esc(r.outcome)}</span>${r.outcome !== 'open' ? ` <span class="${signClass(r.cash)}">${money(r.cash, '£', 0)}</span>` : ''}</li>`).join('');
  const funCard_ = fun.length || cover || promoRows ? section('For fun (never picks)', `${cover ? `<p class="small muted">Weekend cover bet:</p><ul class="plain">${cover}</ul>` : ''}${promoRows ? `<p class="small muted">Pamestoixima's promo treble:</p><p class="small">${esc(promo.summary || '')}</p><ul class="plain">${promoRows}</ul>` : ''}${fun.length ? `<details class="fold"><summary>${fun.length} goals and fun parlays of the latest run</summary><div class="minis">${fun.join('')}</div></details>` : ''}`,
    { wide: true, fold: 'today.fun', sub: 'Your own wagering: never paper, never mixed with the picks. The bookmakers’ margin is in every leg.' }) : '';

  // this week, football's paper account
  const wk = weekStart(today);
  const weekRows = D.bets.filter((r) => r.set === 'paper' && r.sport === 'football' && r.day >= wk && r.day <= addDays(wk, 6));
  const gWeek = agg(weekRows);
  const week = section('This week', `<p class="record-line">${recordLine(gWeek)}</p><div class="chart" id="ch-week"></div>
    <div class="chart chart-sm" id="ch-bank30"></div>`, { wide: true, fold: 'today.week', sub: 'Football’s paper account, Monday to Sunday by match day; below it the running profit of the last 30 days.', actions: `<button class="link" ${goAttr({ tab: 'results', range: '7d' })}>Results →</button>` });

  // who found the line in the last 7 days, each sport with 30 counts or more (scripts/line_judge.py; the Lines tab)
  const lineWeek = rowsOf(D.feed.lines).filter((r) => r.day >= addDays(today, -6) && r.day <= today);
  const lineSports = ['football', 'basketball', 'tennis'].map((sp) => ({ sp, who: byWho(lineWeek.filter((r) => r.sport === sp), D.feed.lines?.who || []).filter((x) => x.n >= 30) }))
    .filter((x) => x.who.length);
  const linesCard = lineSports.length ? section('Who read the lines best this week', `<div class="lines">${lineSports.map(({ sp, who }) => {
    const ranked = [...who].sort((a, b) => b.found - a.found);
    return `<button type="button" class="bet-line" ${goAttr({ tab: 'lines', range: '7d', lineSport: sp })}><span class="bl-main"><span class="bl-bet">${esc(sp[0].toUpperCase() + sp.slice(1))}: ${esc(ranked[0].who)} found ${pct(ranked[0].found)} <span class="muted" aria-hidden="true">›</span></span>
      <span class="bl-match muted">${ranked.slice(1).map((x) => `${esc(x.who)} ${pct(x.found)}`).join(' · ')} · ${ranked[0].n} counts</span></span></button>`;
  }).join('')}</div>`, { wide: true, fold: 'today.lines', sub: 'Found it: the count on one of the two whole numbers either side of each one’s 50/50 line (20.5 finds 20 or 21), the last 7 days, each on the counts it priced. Tap a sport for its Lines tab and the fair test on the same counts.', actions: `<button class="link" ${goAttr({ tab: 'lines', range: '7d' })}>Lines →</button>` }) : '';

  const paper = D.bets.filter((r) => r.set === 'paper' && r.sport === 'football');
  const all = D.bets.filter((r) => r.sport === 'football');
  const top = insights(D, paper, all).slice(0, 4);
  const ins = top.length ? section('Worth knowing', `<div class="insights">${top.map(insightCard).join('')}</div>`, { wide: true, fold: 'today.insights', actions: `<button class="link" ${goAttr({ tab: 'ideas' })}>All ideas →</button>` }) : '';

  // the Nations League's sent picks (sets intl and intllearn, level £1 a pick) beside the clubs' paper: their own record line, never
  // summed with it, each view once (the user's ask of 12 Nov 2026: "today's also in the dashboard tomorrow, with the Nations League")
  const natSeen = new Set();
  const recent = D.bets.filter((r) => r.settled && (r.day === today || r.day === addDays(today, -1)))
    .sort((a, b) => String(a.shown || '').localeCompare(String(b.shown || '')))
    .filter((r) => {
      if (r.set === 'paper') return true;
      if (!NATIONAL_SENT.has(r.set)) return false;
      const view = `${r.match}|${r.stat}|${r.scope || r.team || ''}|${r.side}`;   // national rows: no scope, the team in team (France, Match)
      if (natSeen.has(view)) return false;
      natSeen.add(view);
      return true;
    })
    .sort((a, b) => (b.kickAt || 0) - (a.kickAt || 0));
  const settledLine = (r) => `<button type="button" class="bet-line" data-bet="${esc(r.id)}"><span class="bl-main"><span class="bl-bet">${esc(r.bet)}</span><span class="bl-match muted">${esc(r.match)} · came to ${esc(r.actual ?? '–')}</span></span><span class="bl-side">${bookChip(r.book)}<span class="bl-price">${odds(r.price)}</span>${statusTag(r.status)}<span class="bl-profit ${signClass(r.profit)}">${money(r.profit, '£', 0)}</span></span></button>`;
  const recentBySport = [['Football', (r) => r.sport === 'football' && r.set === 'paper'], ['Nations League (£1 a pick)', (r) => NATIONAL_SENT.has(r.set)],
    ['Basketball', (r) => r.sport === 'basketball'], ['Tennis', (r) => r.sport === 'tennis']]
    .map(([name, f]) => ({ name, g: agg(recent.filter(f)) })).filter((x) => x.g.n);   // never summed across sports or sets
  const settled = recent.length ? section(`Settled today and yesterday (${recent.length})`, `<p class="record-line">${recentBySport.map((x) => `<b>${esc(x.name)}</b> ${x.g.won} of ${x.g.n} won, <b class="${signClass(x.g.profit)}">${money(x.g.profit, '£')}</b>`).join(' · ')}</p>
    <div class="lines">${recent.slice(0, 8).map(settledLine).join('')}</div>
    ${recent.length > 8 ? `<details class="fold"><summary>The other ${recent.length - 8}</summary><div class="lines">${recent.slice(8).map(settledLine).join('')}</div></details>` : ''}`,
  { wide: true, fold: 'today.settled', id: 'settled', actions: `<button class="link" ${goAttr({ tab: 'results', range: '7d' })}>Results →</button>` }) : '';

  // since the last visit (this phone's own memory of what it saw): settled bets and new picks, one tap to see them
  const since = ctx.since ? ctx.since() : null;
  const sinceStrip = since && (since.settled.length || since.picks.length) ? `<button type="button" class="since" data-since="1">
      <span class="since-label">Since your last visit</span>
      <span class="since-facts">${since.settled.length ? `<b>${since.settled.length}</b> settled, ${since.won} won, <b class="${signClass(since.profit)}">${money(since.profit, '£', 0)}</b>` : ''}${since.settled.length && since.picks.length ? ' · ' : ''}${since.picks.length ? `<b>${since.picks.length}</b> new pick${since.picks.length > 1 ? 's' : ''}` : ''}</span>
      <span class="since-go" aria-hidden="true">›</span></button>` : '';

  const slipList = (D.feed && D.feed.slips) || [];
  const slipsCard = slipList.length ? section(`Your slips (${slipList.length})`, `<div class="minis">${slipList.map(slipCard).join('')}</div>`,
    { wide: true, fold: 'today.slips', sub: 'Slips pasted to the BB Picks bot and judged there: each part, the whole bet on our cautious chances, a better swap from our picks. Your own wagering: never the paper account.' }) : '';
  // the section follows the sport switch: football's view with its slip, builders, ideas and scorecard; basketball's and tennis's
  // (PG.sports, the R14 task of 23 Oct 2026) their own games and scorecard; "all" the three under their own headings
  const PG = D.feed.pregame || {};
  const PGS = PG.sports || {};
  const football = sport === 'all' || sport === 'football';
  const pgMatches = football ? (PG.matches || []) : [];
  const pgBuilders = football ? (PG.builders || []) : [];
  const pgOthers = ['tennis'].filter((sp) => (sport === 'all' || sport === sp) && PGS[sp]);   // basketball's in its own section (5 Nov 2026)
  const pgCount = pgMatches.length + pgOthers.reduce((n, sp) => n + (PGS[sp].matches || []).length, 0);
  const pgLabel = (s) => Object.fromEntries((s.stats || []).map((x) => [x.id, x.label]));
  const pgOther = (sp) => {
    const s = PGS[sp], ms = s.matches || [];
    return `${sport === 'all' ? `<h3 class="sub-h">${sp === 'basketball' ? 'Basketball: paper only, not for betting' : 'Tennis'} (${ms.length}) <span class="muted small">made ${esc(String(s.made || '').slice(5))} UK · ${esc((s.books || []).join(', then '))}</span></h3>` : ''}
      ${ms.length ? `<div class="lines">${ms.map((m) => pgLine(m, s.stats)).join('')}</div>` : '<p class="muted small">No game still to start in the view.</p>'}
      ${pgScore(s.score, pgLabel(s), sp)}`;
  };
  const pregame = pgCount || (football && (PG.slip || pgBuilders.length)) || pgOthers.length ? section(`Pre-game view (${pgCount})`, `${pgMatches.length ? `${pgOthers.length ? '<h3 class="sub-h">Football</h3>' : ''}<div class="lines">${pgMatches.map((m) => pgLine(m, PG.stats)).join('')}</div>` : ''}
    ${football && PG.slip ? `<h3 class="sub-h">The gap slip of the day</h3><div class="minis">${gapSlipCard(PG.slip)}</div>` : ''}
    ${gapBuilders(pgBuilders)}
    ${football ? pgIdeas(PG.ideas) + pgScore(PG.score) : ''}
    ${football && (PG.usual || []).length ? `<p class="muted small">The usual gaps (our number's habit, not news): ${esc(PG.usual.join('; '))}.</p>` : ''}
    ${pgOthers.map(pgOther).join('')}`,
  { wide: true, fold: 'today.pregame', sub: `Every ${football ? 'match' : 'game'} still to come, our number against the bookmaker's level for each stat${football ? ` (football made ${esc(String(PG.made || '').slice(5))} UK)` : ''}. The biggest gaps here; tap one for its full table. 🟢🟡 judged on the count's spread, ▼ we expect fewer, ▲ more. A dot is a gap to the book, not a pick${pgOthers.length ? '; a grey one stands on a thin history, a tennis player with fewer counted matches than our pick rules need' : ''}. Tennis on paper, Superbet first; basketball's games and the NHL's are in their own sections.`, id: 'pregame' }) : '';
  // the cross-bookmaker angles (scripts/cross_angles.py, lane B, 22 Oct 2026): pairs that cannot lose, lines one bookmaker hangs
  // off the others and our number, the middles; on paper, basketball and tennis
  const A = D.feed.angles || {};
  const aShow = (r) => inSport(r.sport, sport);
  const aCannot = (A.cannot || []).filter(aShow), aOff = (A.off || []).filter(aShow), aMid = (A.middles || []).filter(aShow);
  const aLine = (r, extra) => `<div class="bet-line static"><span class="bl-main"><span class="bl-bet">${esc(r.a)} + ${esc(r.b)}</span><span class="bl-match muted">${mLink(r.match)} · ${esc(r.market)} · ${esc(ukStamp(r.start).slice(5))}</span></span><span class="bl-side small">${extra}</span></div>`;
  const angles = aCannot.length || aOff.length || aMid.length ? section(`Cross-bookmaker angles (${aCannot.length + aOff.length} on paper)`, `
    ${aCannot.length ? `<h3 class="sub-h">Cannot lose (${aCannot.length})</h3><div class="lines">${aCannot.map((r) => aLine(r, `cost ${num(r.cost, 3)} · ${spct(1 / r.cost - 1)} back`)).join('')}</div>` : ''}
    ${aOff.length ? `<h3 class="sub-h">A line off the others and our number (${aOff.length})</h3><div class="lines">${aOff.map((r) => `<div class="bet-line static"><span class="bl-main"><span class="bl-bet">${esc(r.a)}</span><span class="bl-match muted">${mLink(r.match)} · ${esc(r.b)} · ${esc(ukStamp(r.start).slice(5))}</span></span><span class="bl-side small">ours ${pct(r.both)} · <span class="${signClass(r.ev)}">${spct(r.ev)}</span></span></div>`).join('')}</div>` : ''}
    ${aMid.length ? `<details class="fold"><summary>Middles, best ${aMid.length} of ${A.n_middles}</summary><p class="muted small">Their return leans on our own chances: a lead, not an edge (H59, 22 Oct: our tennis engine priced no better than Superbet's own side markets). Only the pairs that cannot lose stand without our number.</p><div class="lines">${aMid.map((r) => aLine(r, `both ${pct(r.both)} · <span class="${signClass(r.ev)}">${spct(r.ev)}</span>`)).join('')}</div></details>` : ''}`,
  { wide: true, fold: 'today.angles', sub: `Two bookmakers' lines side by side (found ${esc(String(A.found || '').slice(5))} UTC). On paper only: read both books' rules for a retirement or a void before calling a pair safe, aces and double faults above all.`, id: 'angles' }) : '';
  // today's decisions that change what to do (fm.verdict.decisions, planning/DECISIONS.md) and the calls made in the chats
  // (logs/pick_calls.json): the user's ask of 27 Oct 2026, "need also dashboard bb to reflect eventually our decision"; the same
  // evening, "move decisions somewhere more discreet ... each one to its section for sport only": a fold near the page's end,
  // each item shown only with its own sport (under "All sports", under its sport's heading). The newest call on a view stands.
  const DEC_SPORTS = ['football', 'basketball', 'tennis'];
  const DEC_NAME = { football: 'Football', basketball: 'Basketball', tennis: 'Tennis' };
  const sportOfText = (t) => (/basket|euroleague|eurocup|\bgbl\b|\bacb\b|\bnba\b|assists|rebounds|threes/i.test(t) ? 'basketball'
    : /tennis|\baces?\b|\batp\b|\bwta\b/i.test(t) ? 'tennis' : 'football');
  const pickSport = {};
  for (const p of D.today) if (p.match && p.sport) pickSport[p.match] = p.sport;
  const lastCall = {};
  for (const c of D.feed.calls || []) lastCall[`${c.match}|${c.view || c.line}`] = c;
  const decItems = [
    ...Object.values(lastCall).map((c) => ({ sport: c.sport || pickSport[c.match] || sportOfText(`${c.match} ${c.line}`),
      html: `<li><span class="vchip ${V_CLASS[c.verdict] || 'v-paper'}">${esc(c.verdict === 'PAPER' ? '📄 PAPER' : "⛔ DON'T BET")}</span><b>${esc(c.line)}</b> <span class="muted">(${esc(c.match)})</span>: ${esc(c.reason || '')}</li>` })),
    ...(D.feed.decisions || []).map((x) => ({ sport: x.sport || sportOfText(x.text || ''),
      html: `<li>${esc(x.text)} <span class="muted small">${esc(x.who || '')}</span></li>` })),
  ].filter((x) => inSport(x.sport, sport));
  const decGroups = DEC_SPORTS.map((sp) => ({ sp, li: decItems.filter((x) => x.sport === sp) })).filter((g) => g.li.length);
  const decisionsCard = decItems.length ? section(`Decisions today (${decItems.length})`, decGroups.map((g) =>
    `${sport === 'all' ? `<h3 class="sub-h">${DEC_NAME[g.sp]} (${g.li.length})</h3>` : ''}<ul class="plain">${g.li.map((x) => x.html).join('')}</ul>`).join(''),
  { wide: true, fold: 'today.decisions', id: 'decisions' }) : '';
  const guide = guideCard(D.feed.today?.guide);                    // "How our numbers work", on today's top pick (29 Oct 2026)
  const nba = sport === 'all' || sport === 'basketball' ? nbaCard(D.feed.nba, now) + nbaPropsCard((D.feed.today || {}).nba_props, now) + h578Card((D.feed.today || {}).h578, now) + splitCard(D.feed.basket_split, now) : '';   // the NBA on paper (29 Oct 2026); the player split (15 Nov 2026)
  const aces = sport === 'all' || sport === 'tennis' ? acesCard(D.feed.tennis_aces, now)
    + eventsCard(D.feed.tennis_events) : '';   // aces lines across the bookmakers (30 Oct 2026), each event day by day (Live's, 1 Nov)
  const more = sport === 'all' || sport === 'football' ? moreCard(D.feed.more_leagues, S, now) + parityCard(D.feed.more_parity)
    + moreView(D.feed.more_view) : '';   // the extra leagues on paper, their checklist (30 Oct 2026), how their view did and each cell’s way (1 Nov)
  // the treble of the day (fm/tier_badge.treble, 31 Oct 2026): the best three tier-1 picks from different matches, paper
  const TR = TIER_ON ? ((D.feed.today || {}).treble || []) : [];
  const trebleCard = TR.length === 3 ? section('Treble of the day (paper)', `<div class="lines">${TR.map((x) => `<button type="button" class="bet-line" data-pick="${esc(x.key)}">
      <span class="bl-main"><span class="bl-bet">${tierBadge({ tier: 1 }, true, TIER_STATUS)}${esc(x.bet)}</span><span class="bl-match muted">${esc(x.kick ? ukHM(x.kick) : '')} · ${esc(x.match)}</span></span>
      <span class="bl-side">${bookChip(x.book)}<span class="bl-price">${odds(x.price)}</span><span class="${signClass(x.edge)} small">${spct(x.edge)}</span></span></button>`).join('')}</div>
    <p class="small">Together ${odds(TR.reduce((m, x) => m * (x.price || 1), 1))} at the prices shown. Paper: never a stake until it shows on its own record.</p>`,
  { id: 'treble', sub: 'The day’s best three tier-1 picks, one a match, by overlay.' }) : '';
  const TD = D.feed.today || {};
  const SL = shortlist(bets, checked.map((p) => p.key), now);   // H479's shortlist, once: its card and H480's count read it
  // 👤 each sport's player lines, folded under its own part (DECISIONS 0f4a4b2, 6 Nov 2026; players.js)
  const pl = (sp) => (sport === 'all' || sport === sp ? playerCard(TD.player_lines, sp, D.feed.early_winners, now, D.feed.basket_corr) : '');
  // the top (REGISTER row 31, DECISIONS d7aaf7ce): the hero, the chips, then To bet, then Checked picks; an empty Parlay picks or
  // shortlist card one grey line (a "Waiting for your yes" card, when there is one, stays just above To bet: an action too)
  const KP = TD.key_picks, kpN = ((KP || {}).picks || []).length;
  const kpTop = !KP ? '' : kpN || (KP.gone || []).length ? keyPicksCard(KP) : emptyLine('keypicks', '🧩 Parlay picks', `none yet${KP.until ? `, no Bet card qualifies before ${KP.until} UK` : ''}`);
  const slTop = (SL || []).some((b) => (b.parlays || []).length) ? shortlistCard(SL) : emptyLine('shortlist', '🎟️ Parlay shortlist', 'none, no book has two qualifying legs right now');
  const jumps = [['bets', 'To bet', bets.length], kpN ? ['keypicks', 'Parlay picks', kpN] : null,
    ['sport-basketball', 'Basketball', plain.filter((p) => p.sport === 'basketball').length], ['sport-nhl', 'NHL', sorted.filter((p) => p.sport === 'nhl').length],
    ['pregame', 'Pre-game', pgCount], ['settled', 'Settled', recent.length], ['decisions', 'Decisions', decItems.length]].filter(Boolean);
  const body = pendingCard + betsCard + checkedCard + filterBar + kpTop + bbDayCard(TD.bb_day) + slTop + (noRoom(TD.cap_room, today) ? '<p class="neg small">Past the day\u2019s cap: no double, builder or parlay suggested today (H480).</p>' : '') + exposureCard(exposure({ singles: bets, shortlist: SL, doubles: TD.doubles, bb: TD.bb, bbDay: (TD.bb_day || {}).rows }), TD.cap_room, Object.keys(TD.cap_room || {})) + trebleCard + middlesCard(TD.middles, now, sport) + liveCard
    + toPlace + pfCard + (sport === 'all' || sport === 'football' ? parlayStyleCard(T.parlay_style) : '') + multiCard + boostsCard(TD.boosts, sport, now) + throwinsCard + (sport === 'all' || sport === 'football' ? gapsCard((D.feed.today || {}).gaps, now) : '') + intlCard_ + pl('football') + basketCard + wmCard(TD.winmasters, sport) + pl('basketball') + nba + nhlCard + pl('nhl') + nflCard + ncaafCard + guide + aces + (sport === 'all' || sport === 'tennis' ? liveTrackedCard(D.bets, now) : '') + pl('tennis') + more + pregame + angles + early + newTeam + cupsCard + weekendCard + topParlay + doubles + bb + slipsCard + week + linesCard + ins + settled + (sport === 'all' || sport === 'football' ? inplayCard(TD.inplay, now) : '') + decisionsCard + answeredCard + droppedLine + todoLine + funCard_;
  const html = stackingCard(D.tickets, D.feed.placed, today, capOn(capSteps(D.feed), today)) + sinceStrip + hero + jumpStrip(body, jumps) + body;
  const mount = () => {
    const strip = document.querySelector('nav.jump');              // the chips: a new strip each render, so one listener each
    if (strip) strip.addEventListener('click', (e) => { const b = e.target.closest('[data-jump]'); if (b) jumpTo(b.dataset.jump); });
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(wk, i);
      const g = agg(weekRows.filter((r) => r.day === d));
      days.push({ label: `${dayLabel(d).slice(0, 3)}\n${+d.slice(8)}`, value: g.profit || 0, sub: g.n ? `${g.won} of ${g.n} won · ${money(g.staked, '£', 0, false)} staked` : (g.open ? `${g.open} open` : 'no bets'), day: d });
    }
    const el = document.getElementById('ch-week');
    if (el) C.bars(el, days, { fmt: C.FMT.gbp, horizontal: false, height: 190, onClick: (r) => ctx.go({ tab: 'results', range: 'custom', from: r.day, to: r.day }) });
    const from = addDays(today, -30);
    const run = paper.filter((r) => r.settled && r.day >= from);
    let total = 0;
    const pts = run.sort((a, b) => (a.kickAt || 0) - (b.kickAt || 0)).map((r) => { total += r.profit || 0; return [r.kickAt ? r.kickAt.getTime() : fromGreek(r.day).getTime(), Math.round(total * 100) / 100, `${r.bet} · ${r.status}`]; });
    const el2 = document.getElementById('ch-bank30');
    if (el2 && pts.length) { el2.style.height = '150px'; C.runningChart(el2, [{ name: 'Paper account', pts }]); }
  };
  return { html, mount };
}

export function insightCard(x) {
  return `<article class="insight tone-${x.tone}">
    <button type="button" class="ins-main" ${x.go ? goAttr(x.go) : ''}><h3>${esc(x.title)}</h3><p>${x.body}</p><span class="ins-go">Show me →</span></button>
    ${x.idea ? `<div class="ins-idea"><span>${esc(x.idea.title)}</span><button type="button" class="btn-copy" data-copy="${esc(x.idea.ask)}">Copy request</button></div>` : ''}
  </article>`;
}

// your own slip (the multiples card, 2 Nov 2026): the ticked picks, a slip a bookmaker; the combined price, our chance (the legs'
// chances multiplied) and the overlay; two legs in one match flagged (they move together, so the chance is only a guide)
export function slipSummary(rows) {
  const by = {};
  for (const r of rows) (by[r.book] = by[r.book] || []).push(r);
  return Object.entries(by).map(([book, legs]) => {
    const price = legs.reduce((a, x) => a * x.price, 1);
    const known = legs.every((x) => isNum(x.ours) && x.ours > 0);
    const chance = known ? legs.reduce((a, x) => a * x.ours, 1) : null;
    const matches = new Set(legs.map((x) => x.match));
    return { book, n: legs.length, price, chance, ov: known ? chance * price - 1 : null, sameMatch: matches.size < legs.length };
  });
}
if (typeof document !== 'undefined') {
  document.addEventListener('change', (e) => {
    if (!e.target.matches || !e.target.matches('[data-slip]')) return;
    const card = e.target.closest('.slip-build');
    const out = card && card.querySelector('[data-slip-out]');
    if (!out) return;
    const rows = [...card.querySelectorAll('[data-slip]:checked')].map((x) => ({ book: x.dataset.book, price: Number(x.dataset.price),
      ours: x.dataset.ours === '' ? null : Number(x.dataset.ours), match: x.dataset.match }));
    out.innerHTML = rows.length ? slipSummary(rows).map((s) => `<div>${bookChip(s.book)} <b>${s.n} leg${s.n === 1 ? '' : 's'}</b> · <b>${odds(s.price)}</b>${s.chance === null ? '' : ` · our chance ${Math.round(100 * s.chance)}% · <span class="${signClass(s.ov)}">${spct(s.ov)}</span>`}${s.sameMatch ? ' <span class="muted">(two legs in one match move together: the chance is only a guide)</span>' : ''}</div>`).join('')
      : '<span class="muted">Nothing ticked yet.</span>';
  });
}
