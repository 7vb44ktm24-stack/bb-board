// Small helpers shared by every view: escaping, number and time formats, storage, clipboard.

export const TZ = 'Europe/Athens';

export function esc(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// money on paper is pounds, real tickets are euros: the caller names the currency
export function money(v, cur = '£', dp = 0, sign = true) {
  if (!isNum(v)) return '–';
  const a = Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const r = Number(v.toFixed(dp));                                // the sign of what is shown: never "−£0"
  const s = r < 0 ? '−' : sign && r > 0 ? '+' : '';
  return `${s}${cur}${a}`;
}
export const plainMoney = (v, cur = '£', dp = 0) => money(v, cur, dp, false);

export function pct(v, dp = 0, sign = false) {   // whole numbers everywhere (the user, 11 Dec 2026 10:01): `dp` is ignored
  dp = 0;
  if (!isNum(v)) return '–';
  const x = ovWhole(v);                                            // fm.value.whole's rounding (nit d, 17 Dec 2026: 19.5% read "+19%"); never "−0%"
  const s = x < 0 ? '−' : sign && x > 0 ? '+' : '';
  return `${s}${Math.abs(x).toFixed(dp)}%`;
}
// an overlay's whole percent as every rule judges it and every screen shows it (the user, 12 Nov 2026 ~12:2x: "29.65 is 30 for send
// ... send all in no decimals"): fm.value.whole's formula, floor(x * 100 + 0.5 + 1e-9), the same float arithmetic as the senders
export const ovWhole = (v) => {                                  // halves away from zero: +29.5 is 30, −41.5 is −42
  if (!isNum(v)) return null;
  const w = Math.floor(Math.abs(v) * 100 + 0.5 + 1e-9);
  return v < 0 ? -w : w;
};
// an overlay within [from, to), cut on its whole percent as it is shown: a +19.7% pick reads +20%, so it is in "20% and over" (the user's
// rule of 12 Nov 2026; the lists that still compared the raw number, 25 Dec 2026)
export const ovIn = (v, from, to = Infinity) => isNum(v) && ovWhole(v) >= Math.round(from * 100) && ovWhole(v) < (to === Infinity ? to : Math.round(to * 100));
export const spct = (v, dp = 0) => {               // whole (11 Dec 2026): fm.value.whole's rounding always
  dp = 0;
  if (dp === 0 && isNum(v)) {
    const w = ovWhole(v);
    return `${w < 0 ? '−' : w > 0 ? '+' : ''}${Math.abs(w)}%`;
  }
  return pct(v, dp, true);
};
// a row's overlay shown as words, never its number (board.py's ov_held): H582's "no edge: the book is as good as us (H582)" as it
// stands (the NHL player shots unders; the user's yes, 12:53 Mon 14 Dec 2026) and the NFL's "paper, behind its promise: …" (28 Dec 2026,
// board.py nfl_held), any other hold (H408) as `held`
export const heldWords = (r, held = 'overlay held back') => (/^(no edge\b|paper, )/.test(String((r && r.ov_held) || '')) ? String(r.ov_held) : held);
// the red line under the header (board.py git_lock_feed, DECISIONS 9f29c3fd): a .git/index.lock 10+ minutes old with no git
// running blocks every chat's commits; the board only says so, never removes it
export function gitLockLine(g) {
  if (!g || !g.stuck) return '';
  return `Git lock stuck since ${ukHM(g.since_utc)} UK (${isNum(g.minutes) ? `${g.minutes} min at the last build, ` : ''}no git running): every chat’s commits wait. Remove .git/index.lock by hand once you have checked.`;
}
export function pp(v, dp = 0) {          // percentage points, signed; whole (11 Dec 2026)
  dp = 0;
  if (!isNum(v)) return '–';
  const x = Number((v * 100).toFixed(dp));                        // never "−0 pts"
  return `${x < 0 ? '−' : x > 0 ? '+' : ''}${Math.abs(x).toFixed(dp)} pts`;
}
export const odds = (v) => (isNum(v) ? v.toFixed(2) : '–');
export const int = (v) => (isNum(v) ? Math.round(v).toLocaleString('en-GB') : '–');
// The real-money cap of a match day, each day its own (H753, 31 Dec 2026: from 500 to 1,000), never a figure written here: the live rule's
// changes, [[from day, £], ...] oldest first (fm/cap_room.py, in every day of today.cap_room). null without them, and the page names no figure
export const capSteps = (feed) => Object.values(((feed || {}).today || {}).cap_room || {}).map((r) => r && r.steps).find((s) => Array.isArray(s) && s.length) || null;
export function capOn(steps, day) {
  if (!steps || !day) return null;
  let cap = steps[0][1];                                            // a day before the first change: as the first
  for (const [from, v] of steps) { if (from > day) break; cap = v; }
  return cap;
}
// the caps that lasted, a one-day amount (700 on 17 Nov 2026) left out: [[from day, £], ...]
export function capLasting(steps) {
  const day = (s) => Date.parse(s[0]) / 864e5, out = [];
  (steps || []).forEach((s, i) => { if (i && steps[i + 1] && day(steps[i + 1]) - day(s) <= 1) return; if (!out.length || out.at(-1)[1] !== s[1]) out.push(s); });
  return out;
}
// "500 a match day", "500 a match day, 1,000 from 4 Jan"; '' without them
export const capSaid = (steps) => capLasting(steps).map(([from, v], i) => (i ? `${int(v)} from ${dayLabel(from, false)}` : `${int(v)} a match day`)).join(', ');
export function num(v, dp = 1) {
  if (!isNum(v)) return '–';
  return Number.isInteger(v) && dp <= 1 ? String(v) : v.toFixed(dp);
}

// ---------------------------------------------------------------- time: the record keeps Greek wall time, "YYYY-MM-DD HH:MM"

const partsFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
// the date helpers are cached by their input (the user, 11 Dec 2026 10:01, speed: Intl's formatToParts once a row was ~2.6 s of the
// page's prepare() on 38,508 record rows); each is a pure function of its input, and a cached Date is never handed out
const memo = (fn, keyOf = (x) => x) => { const m = new Map(); return (x) => { const k = keyOf(x); if (m.has(k)) return m.get(k); const v = fn(x); if (m.size >= 20000) m.clear(); m.set(k, v); return v; }; };   // at most 20,000 kept
const athensPartsOf = memo((t) => {
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return Object.freeze({ y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute });
});
function athensParts(d) {
  return athensPartsOf(d.getTime());
}
// a Greek wall time as an instant
const fromGreekMs = memo((s) => { const d = fromGreekRaw(s); return d ? d.getTime() : null; });
export function fromGreek(s) {
  if (!s || typeof s !== 'string') return null;
  const t = fromGreekMs(s);
  return t === null ? null : new Date(t);
}
function fromGreekRaw(s) {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!m) return null;
  const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
  let t = want - 3 * 3600e3;
  for (let i = 0; i < 3; i++) {
    const p = athensParts(new Date(t));
    const got = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi);
    t += want - got;
  }
  return new Date(t);
}
export function greekDay(d = new Date()) {
  const p = athensParts(d);
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}
// the sure middles a page shows (the user, 7 Nov 2026: "sure middles that are in the past don't need ... today is another day"): those
// still to start, and those that started on today's staking day (Greek), waiting or settled; an earlier day's is Results' (the set
// "middles"). Today's card and the bot's "middles" both read this (one source). `earlierWaiting`: an earlier day's still without a count
export function middlesShown(rows, now, sport = 'all') {
  const today = greekDay(new Date(now));
  const all = (rows || []).filter((r) => sport === 'all' || r.sport === sport);
  const keep = (r) => { const t = Date.parse(r.start); return !Number.isFinite(t) ? !r.settled : (!r.settled && t > now) || greekDay(new Date(t)) === today; };
  const shown = all.filter(keep).sort((a, b) => String(a.start).localeCompare(String(b.start)));
  return { shown, earlierWaiting: all.filter((r) => !keep(r) && !r.settled) };
}
export function greekHM(d) {
  const p = athensParts(d);
  return `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}`;
}
// ---------------------------------------------------------------- what the user sees: UK time (the user, 30 Oct 2026: "all UK time -
// I am in the UK"). The record keeps Greek wall time and Greek days (the staking day, the day cap); only the display turns to the
// UK, Europe/London's own rules taking care of BST and GMT. Label it once ("All times UK"), not beside each time.
export const TZ_SHOW = 'Europe/London';
const ukFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ_SHOW, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const ukPartsOf = memo((t) => {
  const p = Object.fromEntries(ukFmt.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return Object.freeze({ y: p.year, m: p.month, d: p.day, h: p.hour, mi: p.minute });
});
function ukParts(d) {
  return ukPartsOf(d.getTime());
}
// a moment from what the views hold: a Date, milliseconds, a stamp with its zone ("...Z", "+01:00"), or the record's Greek wall
// time ("YYYY-MM-DD HH:MM", no zone). A day alone ("YYYY-MM-DD") is a date, not a moment: null.
export function instant(x) {
  if (x instanceof Date) return Number.isNaN(x.getTime()) ? null : x;
  if (typeof x === 'number') return Number.isFinite(x) ? new Date(x) : null;
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(x.trim())) return null;
  const s = x.trim();
  if (/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(s)) { const t = Date.parse(s.replace(' ', 'T')); return Number.isNaN(t) ? null : new Date(t); }
  return fromGreek(s);
}
export function ukDay(x) {                  // "YYYY-MM-DD", the UK date of a moment; a day alone comes back as it is
  const d = instant(x);
  if (!d) return typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null;
  const p = ukParts(d);
  return `${p.y}-${p.m}-${p.d}`;
}
export function ukHM(x) {                   // "HH:MM" in the UK, '' when there is no time
  const d = instant(x);
  if (!d) return '';
  const p = ukParts(d);
  return `${p.h}:${p.mi}`;
}
export function ukStamp(x) {                // "YYYY-MM-DD HH:MM" in the UK (a stamp the record keeps in Greek time, shown)
  const d = instant(x);
  return d ? `${ukDay(d)} ${ukHM(d)}` : (x ? String(x) : '');
}
// a kick-off as every surface writes it (the standard, DECISIONS dc0cdece, 26 Nov 2026): "Thu 20:00 UK", always the day and UK
export function kickUK(x) {
  const d = instant(x);
  return d ? `${dowOf(ukDay(d))} ${ukHM(d)} UK` : '';
}
// the tier, one word set on every card (the standard: the stake test's PROVEN / unproven / behind, as the Parlay card; an
// experimental cell its own word): the feed's `ptier` (board.tier_part, fm/key_picks.py Cells)
export const TIER_WORDS = { PROVEN: '🏅 proven', unproven: 'unproven', behind: '⚠️ behind its promise' };
// a new pick worth the "Since your last visit" sheet (the user's ask 15 Dec 2026 16:56 through the Orchestrator, with screenshots of
// EuroLeague player unders at +4% to +6%: "if not of value, they should be logged but not shown"): sent or real (a BET or UNPROVEN
// verdict, a stake to place, a sent or real mark) or at the send bar, 20% over the price on the decision overlay (whole %, as the send
// bar reads it: ovWhole). A paper lane never sends, so its bar is the 20%. A line under it stays in the logs and on Today's full lists
export const SINCE_BAR = 20;
export const worthSince = (p) => !!p && (p.verdict === 'BET' || p.verdict === 'UNPROVEN' || !!p.sent || !!p.real
  || (isNum(p.place) && p.place > 0) || (isNum(p.edge) && ovWhole(p.edge) >= SINCE_BAR));
export const tierWord = (p) => (p && p.experimental ? '🧪 experimental' : p && TIER_WORDS[p.ptier] ? TIER_WORDS[p.ptier] : '');
export function ukWhen(x, withDow = true) { // "Fri 30 Oct 14:00" in the UK
  const d = instant(x);
  return d ? `${dayLabel(ukDay(d), withDow)} ${ukHM(d)}` : '–';
}
// where a kick-off's UK date and its Greek staking day differ (from 22:00 UK in winter, 21:00 in summer): the note to show
export function stakeDayNote(x) {
  const d = instant(x);
  if (!d) return '';
  const g = greekDay(d);
  return g !== ukDay(d) ? `the staking day is ${dayLabel(g)} (Greek)` : '';
}
export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dowOf = memo((day) => {
  const [y, m, d] = day.split('-').map(Number);
  return DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
});
export function dayLabel(day, withDow = true) {
  if (!day) return '–';
  const [y, m, d] = day.split('-').map(Number);
  return `${withDow ? dowOf(day) + ' ' : ''}${d} ${MON[m - 1]}`;
}
export const weekStart = memo(weekStartRaw);
function weekStartRaw(day) {        // Monday of the day's week
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  const back = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - back);
  return t.toISOString().slice(0, 10);
}
// H472 (the user, 3 Dec 2026, through the Orchestrator: "by month (Oct 26, Nov 26, Dec 26 …), by quarter and by year"): a match
// day's month "Nov 26" and quarter "Q4 26"; metrics.orderKeys puts them back in time order
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthOf = (day) => `${MONTHS[+day.slice(5, 7) - 1]} ${day.slice(2, 4)}`;
export const quarterOf = (day) => `Q${Math.floor((+day.slice(5, 7) - 1) / 3) + 1} ${day.slice(2, 4)}`;
export function ago(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ${m % 60 ? (m % 60) + ' min ' : ''}ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d > 1 ? 's' : ''} ago`;
}
export function until(ms) {
  if (ms <= 0) return 'started';
  const m = Math.round(ms / 60000);
  if (m < 60) return `in ${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `in ${h}h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') + 'm' : ''}`;
  return `in ${Math.floor(h / 24)}d ${h % 24}h`;
}

// ---------------------------------------------------------------- storage and clipboard: conveniences only, never required

export function load(key, fallback) {
  try {
    const v = localStorage.getItem('bb.' + key);
    return v === null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem('bb.' + key, JSON.stringify(value)); } catch { /* storage off: fine */ }
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function uniq(a) { return [...new Set(a)]; }
export function sum(a, f = (x) => x) { let s = 0; for (const x of a) { const v = f(x); if (isNum(v)) s += v; } return s; }
export function mean(a, f = (x) => x) { let s = 0, n = 0; for (const x of a) { const v = f(x); if (isNum(v)) { s += v; n++; } } return n ? s / n : null; }
export function by(f, desc = false) { return (a, b) => { const x = f(a), y = f(b); const r = x < y ? -1 : x > y ? 1 : 0; return desc ? -r : r; }; }
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// a report written in markdown (the evenings' evaluations, reports/evaluation_<day>.md) as safe HTML: everything escaped
// first, then headings, paragraphs, lists, tables (the board's .tbl), **bold** and `code`
export function md(text) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const out = [];
  let para = [], list = null, tbl = null;
  const flush = () => {
    if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
    if (list) { out.push(`<${list.tag}>${list.items.map((x) => `<li>${inline(x)}</li>`).join('')}</${list.tag}>`); list = null; }
    if (tbl) {
      const [head, ...body] = tbl;
      out.push(`<div class="tbl-wrap"><table class="tbl dense md-tbl"><thead><tr>${head.map((c) => `<th><span>${inline(c)}</span></th>`).join('')}</tr></thead>`
        + `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td class="wrap">${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      tbl = null;
    }
  };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    const li = /^\s*(?:[-*]|(\d+)\.)\s+(.*)$/.exec(line);
    if (!line.trim()) { flush(); continue; }
    if (h) { flush(); out.push(`<h${Math.min(h[1].length + 2, 5)} class="md-h">${inline(h[2])}</h${Math.min(h[1].length + 2, 5)}>`); continue; }
    if (line.startsWith('|')) {
      if (!tbl) { flush(); tbl = []; }
      const cells = line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) tbl.push(cells);
      continue;
    }
    if (li) {
      const tag = li[1] ? 'ol' : 'ul';
      if (para.length || tbl || (list && list.tag !== tag)) flush();
      if (!list) list = { tag, items: [] };
      list.items.push(li[2]);
      continue;
    }
    if (list && /^\s{2,}\S/.test(raw)) { list.items[list.items.length - 1] += ' ' + line.trim(); continue; }   // a wrapped list item
    if (tbl) flush();
    if (list) flush();
    para.push(line.trim());
  }
  flush();
  return out.join('');
}

// a pick's record, the ONE wording every surface prints (the user, 15 Dec 2026 11:41 "one number is the source of everything", 12:11
// "Drop both"): the card's track (fm/track_record.py One), else the tracked player lines' record (`prec`) where no track was built.
// Telegram's Parlay snapshot (fm.track_record.record_parts) keeps its two parts until its own package (fm/key_picks.py, a money path).
export const recordParts = (p) => {
  const t = p && p.track, r = p && p.prec;
  return t ? [t] : r ? [r] : [];
};

// the record lines coloured as the BB app's recPart (the user, 27 Nov 2026 19:35 via the Orchestrator; display only): each return in
// bold, green when positive, red when negative ("+12%/10", "-10% on 371"); a reading coloured where a line carries one (▲ ahead and
// ↗ leaning ahead green, ↘ leaning behind and ▼ behind red, "· too early" grey). The text itself is unchanged, escaped first.
export const recHtml = (text) => esc(text)
  .replace(/[+\-−]\d+(?:\.\d+)?%(?=\/\d| on \d| \(\d)/g, (m) => `<b class="${/^[\-−]/.test(m) ? 'neg' : /^\+0(?:\.0+)?%$/.test(m) ? '' : 'pos'}">${m}</b>`)
  .replace(/▲ ahead|↗ leaning ahead|▲|↗/g, (m) => `<span class="pos">${m}</span>`)
  .replace(/↘ leaning behind|▼ behind|↘|▼/g, (m) => `<span class="neg">${m}</span>`)
  .replace(/· too (?:early|few)/g, (m) => `<span class="muted">${m}</span>`)   // H426: "· too few" grey too
  // H610 (the user's 08:53 16 Dec 2026): a team's or player's won/settled ("Besiktas: EuroLeague 2/2, all 3/5") bold, green above
  // half, red below, uncoloured at half; never a sample after a return ("+57%/36": the % before it)
  .replace(/(?<![%\d/.])(\d+)\/(\d+)(?![\d/])/g, (m, w, n) => `<b class="${2 * w > +n ? 'pos' : 2 * w < +n ? 'neg' : ''}">${m}</b>`);
