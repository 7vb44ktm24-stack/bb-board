// The cash-out hint (the user's yes of 22 Dec 2026 through the Orchestrator; the method is H605's report, part 4; the bot's side
// is scripts/cash_hint.py, and tests/cash_cases.json holds the numbers both must give). For an open ticket: the bookmaker's
// cash-out offer as a share of the full win beside what holding is worth, the product of our chances on the legs still to finish.
// An offer above it: "cash-out favoured"; below it: "hold favoured"; a leg that is no line of ours has no chance of ours, and the
// hint then says what that leg would need. Read-only: a hint on expected value, the offer typed by the user (no bookmaker's offer
// is read), nothing here reaches a stake, a send or the record.
import { isNum, fromGreek, plainMoney, pct } from './util.js';

export const LENGTH = { football: 125, basketball: 150, nhl: 170, tennis: 240 };   // minutes from its start until a leg counts as finished
export const OTHER_LENGTH = 150;                    // a sport not named above
export const LEVEL = 0.005;                         // the offer and the hold within half a point: level

// a leg's chance as a fraction in (0, 1], or null: a leg with none is no line of ours
export const chanceOf = (x) => (isNum(x) && x > 0 && x <= 1 ? x : null);

// 'to come', 'in play' or 'finished' by the clock alone (no result is read); 'not known' without a readable Greek kick-off
export function legState(kick, sport, now = Date.now()) {
  const k = typeof kick === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(kick) ? fromGreek(kick.slice(0, 16)) : null;
  if (!k) return 'not known';
  const t = k.getTime();
  if (now < t) return 'to come';
  return now < t + (LENGTH[String(sport || '').toLowerCase()] || OTHER_LENGTH) * 60000 ? 'in play' : 'finished';
}

// the hint's numbers (scripts/cash_hint.judge): `chances` one a leg left, null where a leg has no chance of ours
export function judge(offer, full, chances) {
  if (!isNum(offer) || !isNum(full) || offer <= 0 || full <= 0) return null;
  let hold = 1, unknown = 0;
  for (const x of chances || []) { const c = chanceOf(x); if (c === null) unknown += 1; else hold *= c; }
  const out = { share: offer / full, hold, unknown, needs: null, each: null };
  if (unknown) {                                    // our legs alone already under the offer: no chance on the others can save the hold
    out.needs = out.share / hold;
    out.each = Math.min(out.needs, 1) ** (1 / unknown);
    out.verdict = out.needs >= 1 ? 'cash-out favoured' : 'no chance of ours';
  } else out.verdict = Math.abs(out.share - hold) < LEVEL ? 'level' : out.share > hold ? 'cash-out favoured' : 'hold favoured';
  return out;
}

const gbp = (v) => plainMoney(v, '£', Number.isInteger(Math.round(v * 100) / 100) ? 0 : 2);

// the line that says it, as the bot's (scripts/cash_hint.verdict_line)
export function verdictLine(j, full) {
  if (j.unknown) {
    const n = j.unknown, who = n === 1 ? 'that leg' : `those ${n} legs`;
    if (j.verdict === 'cash-out favoured') return `Our legs alone are worth ${pct(j.hold)}, no more than the offer’s ${pct(j.share)}: CASH-OUT favoured, whatever ${who} would be.`;
    return `No chance of ours on ${n} leg${n === 1 ? '' : 's'}: holding is right only if ${who} land${n === 1 ? 's' : ' together'} more than ${pct(j.needs)} of the time${n > 1 ? ` (about ${pct(j.each)} each)` : ''}.`;
  }
  const worth = `Holding is worth ${pct(j.hold)} of the full win (${gbp(j.hold * full)}) on our chances`;
  return worth + (j.verdict === 'level' ? ': level with the offer.' : j.verdict === 'cash-out favoured' ? ': CASH-OUT favoured.' : ': HOLD favoured.');
}

// a feed ticket (scripts/cash_hint.tickets) as the card reads it at `now`: the legs left by the clock, the hold on them and the
// offer that matches it (the break-even); a leg with no readable start keeps the feed's own word for it
export function ticketNow(t, now = Date.now()) {
  const legs = ((t && t.legs) || []).map((x) => {
    const st = legState(x.kick, x.sport, now);
    return { ...x, chance: chanceOf(x.chance), state: st === 'not known' ? (x.state === 'finished' ? 'finished' : 'not known') : st };
  });
  const left = legs.filter((x) => x.state !== 'finished');
  const hold = left.reduce((a, x) => (x.chance === null ? a : a * x.chance), 1);
  const full = t && isNum(t.full) && t.full > 0 ? t.full : null;
  return { ...t, full, legs, left, done: legs.filter((x) => x.state === 'finished'), hold, unknown: left.filter((x) => x.chance === null).length,
    breakEven: full === null ? null : hold * full, inPlay: left.some((x) => x.state === 'in play') };
}

const numOf = (s) => { const v = Number(String(s ?? '').trim().replace('£', '').replace(',', '.')); return String(s ?? '').trim() !== '' && Number.isFinite(v) ? v : null; };

// the calculator's sentence for any ticket: the offer, the full win, and the chances of the legs left in % ("68 68"; "?" for a
// leg with no chance). A fraction (0.68) is never read as a percent: it asks again.
export function calcSaid(offerText, fullText, chancesText) {
  const ask = 'Type the offer, the slip’s full win, and each leg left’s chance in % (e.g. 68 68; ? for a leg with none).';
  const offer = numOf(offerText), full = numOf(fullText);
  const words = String(chancesText ?? '').split(/[\s,;]+/).filter(Boolean);
  if (offer === null && full === null && !words.length) return ask;
  if (offer === null || full === null || offer <= 0 || full <= 0) return 'The offer and the full win are two amounts above 0.';
  if (offer >= full) return `The offer ${gbp(offer)} is at or above the full win ${gbp(full)}: check the two numbers.`;
  if (!words.length) return `Offer ${gbp(offer)} = ${pct(offer / full)} of the full win. Now each leg left’s chance in % (? for a leg with none).`;
  const chances = [];
  for (const w of words) {
    if (w === '?') { chances.push(null); continue; }
    const v = /^\d+(?:\.\d+)?%?$/.test(w) ? Number(w.replace('%', '')) : NaN;
    if (!(v >= 1 && v <= 100)) return 'Write each chance in %, from 1 to 100 (68, not 0.68); ? for a leg with none.';
    chances.push(v / 100);
  }
  return `Offer ${gbp(offer)} = ${pct(offer / full)} of the full win. ${verdictLine(judge(offer, full, chances), full)}`;
}
