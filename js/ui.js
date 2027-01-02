// The pieces every view is built from. Every value that names a person, a match or a line comes from the data and is
// escaped. Anything tappable carries data-go (open a view), data-bet / data-match (open a sheet) or data-copy.

import { esc, money, pct, spct, odds, int, isNum, load } from './util.js';
import { compName } from './data.js';
import { backButton } from './tg.js';

// the record's one name for Kambi's outlet (board.py one_books, the user's yes 11:21 19 Dec 2026) chips as before
export const KAMBI_ONE = 'Kambi (BetMGM/LeoVegas)';
export const BOOK_SHORT = { Stoiximan: 'Stoiximan', Superbet: 'Superbet', Pamestoixima: 'Pame', Novibet: 'Novibet', bet365: 'bet365', Betsson: 'Betsson', 'BetMGM / LeoVegas': 'BetMGM / LeoVegas', Kambi: 'BetMGM / LeoVegas', [KAMBI_ONE]: 'BetMGM / LeoVegas', Fonbet: 'Fonbet' };
const BOOK_CLASS = { Stoiximan: 'stx', Superbet: 'sb', Pamestoixima: 'pame', Novibet: 'novi', bet365: 'b365', Betsson: 'bets', 'BetMGM / LeoVegas': 'kambi', Kambi: 'kambi', BetMGM: 'kambi', LeoVegas: 'kambi', [KAMBI_ONE]: 'kambi', Fonbet: 'fonbet' };   // Fonbet from 13 Nov 2026
// a book named as the record names it: today's picks and the Placed taps keep their logs' names ("BetMGM / LeoVegas", "Kambi")
export const oneBook = (b) => (typeof b === 'string' && BOOK_CLASS[b.trim()] === 'kambi' ? KAMBI_ONE : b);

export function goAttr(target) { return `data-go="${esc(JSON.stringify(target))}"`; }

export function bookChip(book, { go } = {}) {
  if (!book) return '';
  const cls = BOOK_CLASS[book] || 'other';
  return `<span class="bk bk-${cls}"${go ? ' ' + goAttr(go) + ' role="button" tabindex="0"' : ''}><i aria-hidden="true"></i>${esc(BOOK_SHORT[book] || book)}</span>`;
}

const STATUS = { won: ['Won', 'won', '✓'], lost: ['Lost', 'lost', '✕'], open: ['Open', 'open', '●'], 'in play': ['In play', 'play', '◔'], void: ['Void', 'void', '○'],
  'void, no result': ['No result', 'void', '○'] };                    // a paper row whose result never came (scripts/board.py no_result, 31 Dec 2026)
export function statusTag(s) {
  const [label, cls, icon] = STATUS[s] || [s || '–', 'open', '●'];
  return `<span class="st st-${cls}"><span aria-hidden="true">${icon}</span>${esc(label)}</span>`;
}

const VERDICT_CLASS = { ahead: 'v-ahead', 'leaning ahead': 'v-lean-up', 'too early': 'v-early', 'leaning behind': 'v-lean-down', behind: 'v-behind', 'too few': 'v-few' };
export function verdictPill(v, more) {
  if (!v) return '';
  const tip = isNum(more) && more > 0 ? ` title="About ${more} more settled bets at this rate to know"` : '';
  // "ahead, one match 40%": ahead beyond luck, but one match holds a third of the profit or more (metrics.agg, 6 Nov 2026)
  const cls = VERDICT_CLASS[v] || (String(v).startsWith('ahead, one match') ? 'v-lean-up' : 'v-few');
  const tip2 = String(v).startsWith('ahead, one match') ? ' title="Ahead beyond luck, but one match holds this share of the profit: not proven while one game makes it"' : tip;
  return `<span class="vp ${cls}"${tip2}>${esc(v)}</span>`;
}

// the promise word of a record (metrics.promiseOf, REGISTER row 28; the user's choices 11 Dec 2026): nothing under "too few"
const PROMISE_CLASS = { 'above promise': 'v-ahead', 'leaning above promise': 'v-lean-up', 'as promised': 'v-early', 'leaning below promise': 'v-lean-down', 'below promise': 'v-behind' };
export function promiseText(p) {
  if (!p || !p.n || !isNum(p.z)) return '';
  return `came back ${spct(p.ret)} against ${spct(p.promised)} the overlay shown promised, on ${p.n} settled; one band ±${pct(p.band)}, luck at our chance or the matches' own spread where wider (${p.z >= 0 ? '+' : '−'}${Math.abs(p.z).toFixed(1)} bands)`;
}
export function promisePill(p) {
  if (!p || !PROMISE_CLASS[p.word]) return '';
  return `<span class="vp ${PROMISE_CLASS[p.word]}" title="${esc(promiseText(p))}">${esc(p.word)}</span>`;
}

export function confPill(c) {
  if (!c || c === 'not recorded' || c === 'bet builder') return '';
  const n = c === 'High' ? 3 : c === 'Medium' ? 2 : c === 'Low' ? 1 : 0;
  const bars = [1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('');
  return `<span class="cf" title="Confidence: how much data stands behind the number"><span class="cf-bars" aria-hidden="true">${bars}</span>${esc(c)}</span>`;
}

export function signClass(v) { return !isNum(v) ? '' : v > 0 ? 'pos' : v < 0 ? 'neg' : ''; }

export function tile({ label, value, sub, cls = '', go, id, spark }) {
  return `<div class="tile ${cls}"${go ? ' ' + goAttr(go) + ' role="button" tabindex="0"' : ''}${id ? ` id="${id}"` : ''}>
    <div class="tile-label">${esc(label)}</div>
    <div class="tile-value">${value}</div>
    ${sub ? `<div class="tile-sub">${sub}</div>` : ''}
    ${spark ? `<div class="tile-spark" id="${spark}"></div>` : ''}
  </div>`;
}

// a record's headline line: "+£682 on £3,819 (+17.9%), luck ±9.9%: leaning ahead"
export function recordLine(g, cur = '£', unit = '') {   // unit: ' u' for a group's record in units (the Tue 8 groups)
  if (!g || !g.n) return '<span class="muted">Nothing settled in this view yet.</span>';
  return `<b class="${signClass(g.profit)}">${money(g.profit, cur)}${unit}</b> on ${money(g.staked, cur, 0, false)}${unit} staked
    (<b class="${signClass(g.ret)}">${spct(g.ret, 1)}</b>, luck alone ±${pct(g.luck)}) ${verdictPill(g.verdict, g.more)}
    <span class="muted">· ${g.n} settled, ${g.won} won (${pct(g.wonPct)} where the prices needed ${pct(g.needed)}, we said ${pct(g.said)})</span>`;
}

// a sortable table; cols: [{key, label, fmt(v,row) -> html, num: true, cls}], rows: objects; rowGo(row) -> target or null;
// foot: one more row under them, never sorted in (the totals, the user's ask of 19 Oct 2026)
export function table({ id, cols, rows, rowGo, rowBet, sort, empty = 'Nothing here for these filters.', max = 400, dense = false, foot = null }) {
  if (!rows.length) return `<p class="empty">${esc(empty)}</p>`;
  let list = rows;
  if (sort && sort.key) {
    const c = cols.find((x) => x.key === sort.key);
    const get = c && c.sortVal ? c.sortVal : (r) => r[sort.key];
    list = [...rows].sort((a, b) => { const x = get(a), y = get(b); const r = (x === null || x === undefined) - (y === null || y === undefined) || (x < y ? -1 : x > y ? 1 : 0); return sort.desc ? -r : r; });
  }
  const head = cols.map((c) => `<th class="${c.num ? 'n' : ''} ${c.cls || ''}" data-sort="${esc(id)}|${esc(c.key)}"${c.low ? ' data-first="asc"' : ''} aria-sort="${sort && sort.key === c.key ? (sort.desc ? 'descending' : 'ascending') : 'none'}"><button type="button">${esc(c.label)}${sort && sort.key === c.key ? (sort.desc ? ' ↓' : ' ↑') : ''}</button></th>`).join('');
  const body = list.slice(0, max).map((r) => {
    const g = rowGo ? rowGo(r) : null;
    const attrs = g ? ` ${goAttr(g)} class="tap"` : rowBet ? ` data-bet="${esc(rowBet(r))}" class="tap"` : '';
    return `<tr${attrs}>${cols.map((c) => `<td class="${c.num ? 'n' : ''} ${c.cls || ''}">${c.fmt ? c.fmt(r[c.key], r) : esc(r[c.key] ?? '–')}</td>`).join('')}</tr>`;
  }).join('');
  const more = list.length > max ? `<p class="muted small">Showing the first ${max} of ${list.length}.</p>` : '';
  const tfoot = foot ? `<tfoot><tr class="total">${cols.map((c) => `<td class="${c.num ? 'n' : ''} ${c.cls || ''}">${c.fmt ? c.fmt(foot[c.key], foot) : esc(foot[c.key] ?? '–')}</td>`).join('')}</tr></tfoot>` : '';
  return `<div class="tbl-wrap"><table class="tbl${dense ? ' dense' : ''}" id="${esc(id)}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${tfoot}</table></div>${more}`;
}

// the standard columns of a cut: label, bets, won, won %, needed, said, staked, profit, return, luck, verdict
// the cuts whose rows carry their own record beside the name at any sample ("+21% on 12", with "too few" only as a label next
// to it): the user, 18 Nov 2026 22:12, "don't wait for 30 settled per player ... never hiding the numbers", every cut of that day
export const RECORD_DIMS = new Set(['player', 'pteam', 'teams', 'ptype', 'venue', 'tourney', 'round', 'types']);
export const recordWord = (r) => (isNum(r.ret) && isNum(r.n) && r.n > 0 ? `${spct(r.ret)} on ${int(r.n)}` : '');
// the two returns of a record and what each is called (the user, 27 Dec 2026 11:48 and 12:12: the tables at equal stakes; the Orchestrator,
// 28 Dec 2026 11:17, after picks at no money read +31% against +14% while the plan's pounds made +28.6%: never the same-size return alone)
export const STAKED_HEAD = 'Return, as staked';
export const EVEN_HEAD = 'Return, every bet the same size';
export const EVEN_NOTE = '<p class="muted small">Two returns. As staked: Profit over Staked, the bets at the size they were. Every bet the same size: each settled bet counted once at one size, picks with no stake too; Luck and Reading go with this one.</p>';
// `even`: rows of metrics.atLevel, both returns side by side; else one Return under its own heading `ret`
export function cutCols(label, { cur = '£', dim, unit = '', even = false, ret = 'Return' } = {}) {   // unit: ' u' with cur '' for a group's record (Tue 8)
  const rec = RECORD_DIMS.has(dim);
  return [
    { key: 'key', label, fmt: (v, r) => `<span class="cut-key">${esc(dim === 'comp' ? compName(v) : v)}</span>${rec && r && recordWord(r)
      ? `<div class="small cut-rec"><b class="${signClass(r.ret)}">${recordWord(r)}</b>${r.verdict ? ` ${verdictPill(r.verdict, r.more)}` : ''}${
        even ? ` <span class="muted">same size · ${spct(r.retStaked)} as staked</span>` : ''}</div>` : ''}${
      dim === 'method' && r && r.until ? `<div class="small muted cut-era">${esc([r.change, `until ${r.until}`].filter(Boolean).join(' · '))}</div>` : ''}` },
    { key: 'n', label: 'Settled', num: true, fmt: (v) => int(v) },
    { key: 'won', label: 'Won', num: true, fmt: (v) => int(v) },
    { key: 'wonPct', label: 'Won %', num: true, fmt: (v) => pct(v) },
    { key: 'needed', label: 'Needed', num: true, fmt: (v) => pct(v) },
    { key: 'said', label: 'We said', num: true, fmt: (v) => pct(v) },
    { key: 'staked', label: 'Staked', num: true, fmt: (v) => `${money(v, cur, 0, false)}${unit}` },
    { key: 'profit', label: 'Profit', num: true, fmt: (v) => `<span class="${signClass(v)}">${money(v, cur)}${unit}</span>` },
    ...(even ? [{ key: 'retStaked', label: STAKED_HEAD, num: true, cls: 'two-line', fmt: (v) => `<span class="${signClass(v)}">${spct(v)}</span>` }] : []),
    { key: 'ret', label: even ? EVEN_HEAD : ret, num: true, cls: even ? 'two-line' : '', fmt: (v) => `<b class="${signClass(v)}">${spct(v)}</b>` },
    { key: 'luck', label: 'Luck ± (by match)', num: true, fmt: (v) => (isNum(v) ? '±' + pct(v) : '–') },
    { key: 'verdict', label: 'Reading', fmt: (v, r) => verdictPill(v, r.more), sortVal: (r) => r.z ?? -99 },
    { key: 'promise', label: 'Promise', fmt: (v) => promisePill(v) || '<span class="muted">–</span>', sortVal: (r) => r.promise?.z ?? -99 },   // row 28 (11 Dec 2026)
    { key: 'open', label: 'Open', num: true, fmt: (v) => int(v) },
  ];
}

// a bet as one line of a list
export function betLine(r, { showDay = true } = {}) {
  return `<button type="button" class="bet-line" data-bet="${esc(r.id)}">
    <span class="bl-main"><span class="bl-bet">${esc(String(r.bet || '–').replace(/\s+at\s+\S+$/, ''))}</span><span class="bl-match muted">${esc(r.match || '')}${showDay && r.day ? ' · ' + esc(r.day.slice(5)) : ''}</span>${r.flow ? `<span class="bl-match muted small">${esc(r.flow)}</span>` : ''}</span>
    <span class="bl-side">${bookChip(r.book)}<span class="bl-price">${odds(r.price)}</span>${statusTag(r.status)}<span class="${signClass(r.profit)} bl-profit">${isNum(r.profit) ? (isNum(r.size_u) ? `${money(r.profit, '', 0)} u` : money(r.profit, '£', 0)) : ''}</span></span>
  </button>`;
}

// ------------------------------------------------------------------------------------------------ the sheet and the toast

let sheetCleanup = null;
export function openSheet(title, body, onMount) {
  const root = document.getElementById('sheet');
  root.querySelector('.sheet-title').textContent = title;
  root.querySelector('.sheet-body').innerHTML = body;
  root.hidden = false;
  document.body.classList.add('sheet-open');
  backButton(true);
  requestAnimationFrame(() => root.classList.add('open'));
  if (sheetCleanup) sheetCleanup();
  sheetCleanup = onMount ? onMount(root.querySelector('.sheet-body')) || null : null;
  root.querySelector('.sheet-close').focus({ preventScroll: true });
}
export function closeSheet() {
  const root = document.getElementById('sheet');
  if (root.hidden) return;
  backButton(false);
  root.classList.remove('open');
  document.body.classList.remove('sheet-open');
  if (sheetCleanup) { sheetCleanup(); sheetCleanup = null; }
  setTimeout(() => { root.hidden = true; root.querySelector('.sheet-body').innerHTML = ''; }, 200);
}

let toastTimer;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('show'); setTimeout(() => { t.hidden = true; }, 250); }, 2600);
}

// `fold`: on a phone the card is a fold, closed until opened and then remembered (main.js's toggle listener keeps 'folds'); a long
// page reads as its headings (23 Oct 2026: Today ran about 10,000 px on a phone). On a wider screen, a plain card
const isPhone = () => { try { return window.matchMedia('(max-width: 600px)').matches; } catch { return false; } };
// `fold`: folded on a phone, closed until opened, the choice kept (main.js); `wide`: on every screen (Today, the user's ask of
// 30 Oct 2026: "collapse most parts ... now the page is too cluttered")
export function section(title, body, { sub, id, actions = '', fold = null, wide = false } = {}) {
  const head = `<div><h2>${esc(title)}</h2>${sub ? `<p class="card-sub">${sub}</p>` : ''}</div>${actions}`;
  if (fold && (wide || isPhone())) {
    const open = (load('folds', {}) || {})[fold] === true;
    return `<section class="card card-fold"${id ? ` id="${id}"` : ''}><details data-fold="${esc(fold)}"${open ? ' open' : ''}>
      <summary class="card-head">${head}</summary>
      ${body}
    </details></section>`;
  }
  return `<section class="card"${id ? ` id="${id}"` : ''}>
    <header class="card-head">${head}</header>
    ${body}
  </section>`;
}

export function chips(name, options, value, { small = false } = {}) {
  return `<div class="seg${small ? ' seg-sm' : ''}" role="group">${options.map((o) => `<button type="button" class="${o.id === value ? 'on' : ''}" data-set="${esc(name)}" data-value="${esc(o.id)}" aria-pressed="${o.id === value}">${esc(o.label)}</button>`).join('')}</div>`;
}

export function select(name, options, value, label) {
  return `<label class="sel"><span>${esc(label)}</span><select data-set-select="${esc(name)}">${options.map((o) => `<option value="${esc(o.id)}"${o.id === value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
}

// the final tier's badge (fm/tier_badge.py, 30 Oct 2026, the user: "the 1-3 score as a symbol or colour, not a number"): first on a pick's
// line, ●●● green 1 (all in), ●●○ amber 2 (normal), ●○○ grey 3 (the weakest sent); nothing while off (the feed's tier_on, the
// user's yes) or with no tier
const TIER = { 1: ['●●●', 'Tier 1: all in'], 2: ['●●○', 'Tier 2: normal'], 3: ['●○○', 'Tier 3: the weakest sent'] };
export function tierBadge(p, on, status = null) {
  const t = TIER[Number(p && p.tier)];
  const shown = status === 'unproven' ? 'score unproven' : status;   // the score, not the stat (12 Nov 2026: beside "✓ proven stat" it read as a clash; the orchestrator's word)
  const tag = status ? `<span class="tier-tag">${esc(shown)}</span>` : '';
  return on && t ? `<span class="tier t${Number(p.tier)}" title="${t[1]}${status ? ` (${esc(status)})` : ''}" aria-label="${t[1]}">${t[0]}${tag}</span>` : '';
}
