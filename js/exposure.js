// H480, the leg-exposure guard (REGISTER row 265; the user's item through the Orchestrator 21:27 Thu 3 Dec 2026; frozen spec
// D:/football_work/_diag/h480/SPEC.md). Display only: nothing sent, staked, capped or recorded changes.
// Each leg's appearances across the day's singles (Today's BET cards), H479's shortlist parlays, the doubles (today.doubles) and the bet
// builders (today.bb, today.bb_day); a warning when a leg sits in more than two of them, or when a double or builder leg that is not
// itself a single repeats a single's view (match, stat, side: 3 Dec, Juventus v Sassuolo's builders on the single's fouls view); the
// room under the day's cap (today.cap_room from fm.day_ledger) and, at 0, doubles, builders and parlays marked "not suggested".
import { esc, money, isNum } from './util.js';
import { section } from './ui.js';

export const EX = { most: 2 };
// the board's stat words, longest first so "shots on target" is never read as "shots"
export const STAT_WORDS = ['offensive rebounds', 'defensive rebounds', 'free throws made', 'free throws', 'shots on target', 'threes made', 'twos made',
  'goal kicks', 'throw-ins', 'throwins', 'goalkicks', 'double faults', 'on target', 'turnovers', 'rebounds', 'assists', 'offsides', 'corners',
  'tackles', 'threes', 'points', 'fouls', 'shots', 'cards', 'yellows', 'saves', 'aces', 'tov', 'sot', 'reb', 'ast']
  .sort((a, b) => b.length - a.length);
const SAME = { 'on target': 'shots on target', sot: 'shots on target', throwins: 'throw-ins', goalkicks: 'goal kicks', yellows: 'cards',
  tov: 'turnovers', reb: 'rebounds', ast: 'assists', 'free throws': 'free throws made', threes: 'threes made' };

export const fold = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
export const legId = (match, bet) => `${fold(match)}|${fold(bet).replace(/ at [a-z0-9 ./]+$/, '')}`;   // "... at Stoiximan" is the book, not the leg
export function viewOf(match, bet) {
  const b = ` ${fold(bet)} `;
  const word = STAT_WORDS.find((w) => b.includes(` ${w} `));
  const side = / over /.test(b) ? 'over' : / under /.test(b) ? 'under' : null;
  if (!word || !side) return null;
  const who = b.slice(0, b.indexOf(` ${word} `)).trim();
  return `${fold(match)}|${who}|${SAME[word] || word}|${side}`;
}

// surfaces: {singles: [{match, bet}], shortlist: [{book, parlays: [{legs: [...]}]}], doubles: [{legs}], bb: [{match, legs: [{bet}]}],
// bbDay: [{match, names}]}
export function exposure(S) {
  const where = new Map();   // leg id -> {match, bet, in: Set of surfaces}
  const add = (surface, match, bet) => {
    if (!match || !bet) return;
    const id = legId(match, bet);
    if (!where.has(id)) where.set(id, { match, bet: String(bet).replace(/ at [A-Za-z0-9 ./]+$/, ''), in: new Set() });
    where.get(id).in.add(surface);
  };
  for (const p of S.singles || []) add('single', p.match, p.bet);
  for (const b of S.shortlist || []) for (const x of b.parlays || []) for (const p of x.legs || []) add('shortlist parlay', p.match, p.bet);
  for (const d of S.doubles || []) for (const l of d.legs || []) add('double', l.match, l.bet);
  for (const x of S.bb || []) for (const l of x.legs || []) add('builder', x.match, l.bet);
  for (const x of S.bbDay || []) for (const n of String(x.names || '').split(' + ')) add('builder', x.match, n.trim());
  const views = new Map();   // the singles' views
  for (const p of S.singles || []) { const v = viewOf(p.match, p.bet); if (v && !views.has(v)) views.set(v, p.bet); }
  const warnings = [];
  for (const [id, x] of where) {
    if (x.in.size > EX.most) warnings.push({ kind: 'many', id, match: x.match, bet: x.bet, n: x.in.size, surfaces: [...x.in].sort() });
    if (!x.in.has('single') && (x.in.has('double') || x.in.has('builder'))) {
      const v = viewOf(x.match, x.bet);
      if (v && views.has(v)) warnings.push({ kind: 'view', id, match: x.match, bet: x.bet, single: views.get(v), view: v.split('|').slice(2).join(' ') });
    }
  }
  return warnings.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'many' ? -1 : 1) || (b.n || 0) - (a.n || 0));
}

// the cap room: {day: {cap, used, room_key, room}} from today.cap_room; a day with room 0 for a non-key pick suggests no double,
// builder or parlay
export const roomOf = (capRoom, day) => (capRoom && capRoom[day]) || null;
export const noRoom = (capRoom, day) => { const r = roomOf(capRoom, day); return !!r && isNum(r.room) && r.room <= 0; };

export function exposureCard(warnings, capRoom, days) {
  const roomLine = (days || []).map((d) => {
    const r = roomOf(capRoom, d);
    if (!r) return '';
    return `<p class="small"><b>${esc(d)}</b>: ${esc(money(r.room, '£', 0, false))} left of ${esc(money(r.cap, '£', 0, false))} (${esc(money(r.room_key, '£', 0, false))} for key picks)${r.as_of ? ` <span class="muted">as of ${esc(r.as_of)} UK</span>` : ''}${r.room <= 0 ? ' · <span class="neg">no double, builder or parlay suggested</span>' : ''}</p>`;
  }).join('');
  const w = (warnings || []).map((x) => (x.kind === 'many'
    ? `<p class="small">⚠️ <b>${esc(x.bet)}</b> (${esc(x.match)}) is in ${x.n} places: ${esc(x.surfaces.join(', '))}</p>`
    : `<p class="small">⚠️ <b>${esc(x.bet)}</b> (${esc(x.match)}) repeats the ${esc(x.view)} view of the single ${esc(x.single)}</p>`)).join('');
  if (!roomLine && !w) return '';
  return section(`🧮 Leg exposure${warnings && warnings.length ? ` (${warnings.length})` : ''}`, roomLine + (w || '<p class="muted small">No leg repeats beyond two places.</p>'),
    { id: 'exposure', sub: 'Each leg counted across the singles, the parlay shortlist, the doubles and the builders: a warning past two places, or when a builder or double repeats a single’s view. The room under the day’s cap from the ledger. Display only (H480).' });
}
