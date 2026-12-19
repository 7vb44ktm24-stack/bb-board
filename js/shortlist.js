// H479, the daily parlay shortlist per book (REGISTER row 264; the user's item through the Orchestrator 21:27 Thu 3 Dec 2026; frozen
// spec D:/football_work/_diag/h479/SPEC.md, base d04ee8f9). Display only: no stake, bar, send, cap or record changes.
// The legs: Today's still-BET cards 20%+ over the price now, kicking off before 06:00 UK next morning (the Parlay card's window,
// fm/key_picks.window), never experimental or gone; H467's checked picks first, then by overlay; one leg a match; per book in the
// user's order. The parlays: the top 2, 3 and 4 legs of each book, with the combined price, our combined chance (the legs are in
// different matches, taken as independent), the overlay and the kick-off spread.
import { recordParts, recHtml, esc, odds, spct, isNum, ukHM } from './util.js';
import { bookChip, signClass, section } from './ui.js';

export const SL = { edge: 0.20, legs: [2, 3, 4] };
export const SL_BOOKS = ['Stoiximan', 'Superbet', 'Pamestoixima', 'Betsson', 'Novibet', 'bet365', 'Fonbet'];   // the user's order
export const slOverlay = (p) => (isNum(p.now_edge) ? p.now_edge : p.edge);                // today.js overlayNow
// the chance its overlay is worked from (fm/key_picks.chance_of): a line-gap single's is the other book's line's, `ps`
export const slChance = (p) => (p.kind === 'line-gap single' && isNum(p.ps) ? p.ps : p.ours);
const matchKey = (p) => `${p.sport}|${p.match}`;

// the Parlay card's window end (fm/key_picks.window): 06:00 UK today, or tomorrow once now is at or past it (ms): the UK offset read from Intl, so it holds in summer time too
export function windowEnd(now) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const part = (d, t) => Number(f.formatToParts(d).find((x) => x.type === t).value);
  const d = new Date(now);
  const at6 = (plus) => {                                         // 06:00 UK on the UK day of now, plus days
    const guess = Date.UTC(part(d, 'year'), part(d, 'month') - 1, part(d, 'day') + plus, 6);
    return guess - (part(new Date(guess), 'hour') - 6) * 3600e3;
  };
  const end = at6(0);
  return now >= end ? at6(1) : end;                              // before 06:00 UK: this morning's 06:00 (fm/key_picks.window)
}

export function slPool(cards, now) {
  const end = windowEnd(now);
  return (cards || []).filter((p) => p && p.verdict === 'BET' && !p.experimental && !p.gone
    && isNum(slOverlay(p)) && slOverlay(p) >= SL.edge && isNum(p.price) && isNum(slChance(p))
    && p.kickAt && p.kickAt.getTime() > now && p.kickAt.getTime() < end && p.status !== 'won' && p.status !== 'lost');
}

// checkedKeys: the keys of H467's checked picks (today.js checkedPicks), passed in to keep the module free of the view
export function shortlist(cards, checkedKeys, now) {
  const chk = new Set(checkedKeys || []);
  const pool = slPool(cards, now).map((p) => ({ ...p, checked: chk.has(p.key) }));
  pool.sort((a, b) => (b.checked - a.checked) || slOverlay(b) - slOverlay(a) || a.kickAt - b.kickAt);
  return SL_BOOKS.map((book) => {
    const seen = new Set();
    const legs = [];
    for (const p of pool) {
      if (p.book !== book || seen.has(matchKey(p))) continue;
      seen.add(matchKey(p));
      legs.push(p);
    }
    const parlays = SL.legs.filter((k) => legs.length >= k).map((k) => {
      const top = legs.slice(0, k);
      const price = top.reduce((x, p) => x * p.price, 1);
      const chance = top.reduce((x, p) => x * slChance(p), 1);
      const byKick = [...top].sort((a, b) => a.kickAt - b.kickAt);
      return { k, legs: byKick, price, chance, overlay: chance * price - 1, first: byKick[0].kickAt, last: byKick[k - 1].kickAt };
    });
    return { book, legs, parlays };
  });
}

const legLine = (p) => {
  const rec = recordParts(p).map((s) => `<span class="small muted">${recHtml(s)}</span>`).join('<br>');
  return `<button type="button" class="bet-line" data-pick="${esc(p.key)}">
      <span class="bl-main"><span class="bl-bet">${p.checked ? '<span title="H467: a checked pick">✔</span> ' : ''}${esc(p.bet)}</span>
      <span class="bl-match muted">${esc(ukHM(p.kickAt))} UK · ${esc(p.match)}</span>${rec}</span>
      <span class="bl-side"><span class="bl-price">${odds(p.price)}</span><span class="${signClass(slOverlay(p))} small">${spct(slOverlay(p))}</span></span></button>`;
};

export function shortlistCard(list) {
  const sub = 'Each book’s best 2, 3 and 4-leg parlays from today’s still-bet picks 20%+ over the price, one leg a match, checked picks (✔) first, then by overlay. Combined chance treats the matches as independent. Display only: no stake is suggested.';
  const books = (list || []).filter((b) => b.parlays.length);
  if (!books.length) return section('🎟️ Parlay shortlist (none)', '<p class="empty">No book has two qualifying legs right now.</p>', { id: 'shortlist', sub });
  const body = books.map((b) => `<h4>${bookChip(b.book)}</h4>${b.parlays.map((x) => `
    <p class="small"><b>${x.k} legs</b> · ${odds(x.price)} · our chance ${Math.round(100 * x.chance)}% · <span class="${signClass(x.overlay)}">${spct(x.overlay)}</span> · ${esc(ukHM(x.first))}–${esc(ukHM(x.last))} UK</p>
    <div class="lines">${x.legs.map(legLine).join('')}</div>`).join('')}`).join('');
  return section(`🎟️ Parlay shortlist (${books.length} book${books.length === 1 ? '' : 's'})`, body, { id: 'shortlist', sub });
}
