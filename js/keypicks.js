// Key Picks (H324, frozen b3a7e257: scripts/experiments/h324/SPEC.md; the user's KEY board item, 17 Nov 2026): the day's best legs for
// 2-4 leg parlays, one a match, every sport, to 06:00 UK next morning, at the top of Today (fm/key_picks.py, the feed's
// today.key_picks). Each line: its start (UK), the bet, the book and price, the stake, our honest chance, the cell's record to date in
// brackets "(+21% on 178)" with its tier, the team line's group and the stat. Display only: no stake, bar or send changes.
// Amendment 6 (the user's yes 18 Nov 2026, DECISIONS d5615ce6): a club leg in a listed derby shows its label on a line of its own
// (fm/key_picks.derby_label: "⚔️ North West derby", with H185's finding beside a fouls or cards leg); a label only.
// Amendment 8 (H346 (a); the user's yes 19 Nov 2026 11:27-11:29): from Sat 21 a club fouls under leads the list, its label on a line of
// its own (fm/key_picks.anchor_of: "⚓ anchor: club fouls unders, expect about +23%"); the order is fm/key_picks.build's.
import { esc, money, odds, recordParts, recHtml, spct, ovWhole, isNum, TIER_WORDS } from './util.js';
import { bookChip, section, signClass } from './ui.js';

export const KP_GROUP = { AGREE: '✅ team line agrees', NEUTRAL: '➖ team line neutral', MILD: '◐ team line mildly against',
  'no check': '○ no team-line check', 'not known': '? team line not known', 'no team line': '? no team line' };
export const KP_TIER = TIER_WORDS;                                 // the one tier word set (util.js; the standard, DECISIONS dc0cdece)

// ⭐ and the decision overlay on the Parlay card (the standard, DECISIONS dc0cdece): the card's own key flag, else 30%+ (whole %), never an
// experimental cell's; the overlay is the card's own `edge` (fm/key_picks.py carries it beside the honest chance's `ov`)
export const kpKey = (x) => !!x && !x.experimental && (typeof x.is_key === 'boolean' ? x.is_key : isNum(x.edge) && ovWhole(x.edge) >= 30);
// Compact (the user's choice in the board chat's dialog, 11 Dec 2026, DECISIONS a072f850; REGISTER row 31): each leg one line, what
// is acted on (the bet, its tier, anchor and derby as marks, the book, price, overlay and amount); the rest folded right under it (when
// and the match as the fold's handle; the tier's words, the team line, the stat, our chance, the records, the labels in full).
// Tapping the line opens the pick's card as before.
const KP_MARK = { PROVEN: '🏅', behind: '⚠️' };                     // unproven: no mark (its word is in the fold)
export function keyPicksLine(x) {
  const chance = Number.isFinite(x.ours) ? `${Math.round(100 * x.ours)}%` : '–';
  const derby = x.derby ? `<br>
      <span class="small">${esc(x.derby)}</span>` : '';
  const anchor = x.anchor ? `<br>
      <span class="small"><b>${esc(x.anchor)}</b></span>` : '';
  // the leg's track record from the ONE source (fm/track_record.py One through board.key_picks_part: the card's own track; the user,
  // 15 Dec 2026 11:41: one number, level), on a line of its own; 7b's player records only where no track was built. The tier word stays
  // the stake test's.
  const prec = recordParts(x).map((s) => `<br>
      <span class="small muted">${recHtml(s)}</span>`).join('');   // the one wording, as the Today card (25 Nov 2026)
  const marks = [KP_MARK[x.tier] ? `<span title="${esc(KP_TIER[x.tier] || x.tier)}">${KP_MARK[x.tier]}</span>` : '',
    x.anchor ? `<span title="${esc(x.anchor)}">⚓</span>` : '', x.derby ? `<span title="${esc(x.derby)}">⚔️</span>` : ''].filter(Boolean).join(' ');
  return `<div class="kp-leg"><button type="button" class="bet-line" data-pick="${esc(x.key)}">
    <span class="bl-main"><span class="bl-bet">${esc(x.rank)}. ${kpKey(x) ? '<span class="key-star" title="A key pick: 30%+ over the price">⭐</span> ' : ''}${esc(x.bet)}${x.experimental ? ` <span class="tier" title="${esc(x.experimental)}">🧪 experimental</span>` : ''}${marks ? ` ${marks}` : ''}</span></span>
    <span class="bl-side">${bookChip(x.book)}<span class="bl-price">${odds(x.price)}</span>${isNum(x.edge) ? `<span class="${signClass(x.edge)} small">${spct(x.edge)}</span>` : ''}
      <span class="small">${esc(money(x.place, '£', 0, false))}</span></span></button>
    <details class="fold kp-more"><summary class="small muted">${esc(x.uk)} UK · ${esc(x.sport)} · ${esc(x.match)}</summary>
      <span class="small"><span title="The stake test: 20%+ picks of this sport, stat and side">${esc(KP_TIER[x.tier] || x.tier)}</span> · ${esc(KP_GROUP[x.group] || x.group)} · ${esc(x.stat)} · ${chance} our chance</span>${prec}${anchor}${derby}</details>${x.old ? `<span class="small muted">⏱ ${esc(x.old)}</span>` : ''}</div>`;
}

// the legs left out because no book has the price they need any more (fm/leg_price.py, fm.gone_place.under_price; 29 Dec 2026)
export const keyPicksGone = (KP) => ((KP && KP.gone) || []).map((x) => `<p class="muted small kp-gone">✂️ left out, price gone: ${esc(x.match)} · ${esc(x.bet)} · ${esc(x.now)}${isNum(x.need) ? ` (needs ${odds(x.need)})` : ''}</p>`).join('');

export function keyPicksCard(KP) {
  if (!KP) return '';
  const P = KP.picks || [];
  const sub = `The day’s best legs for your 2-4 leg parlays, one a match, to ${esc(KP.until || '')} UK. Each leg on one line; under it (tap ▸) when, the match, our chance and the track record at level stakes (football’s paper account, every other sport’s All Paper; the picks sent to you beside it). Made ${esc(KP.made || '')} UK.`;
  if (!P.length) return section('🧩 Parlay picks (none yet)', `<p class="muted small">No Bet card qualifies before ${esc(KP.until || '')} UK.</p>${keyPicksGone(KP)}`, { id: 'keypicks', sub });
  return section(`🧩 Parlay picks (${P.length})`, `<div class="lines">${P.map(keyPicksLine).join('')}</div>${keyPicksGone(KP)}`, { id: 'keypicks', sub });
}
