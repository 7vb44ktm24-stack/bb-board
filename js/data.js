// Loading the feed: the laptop publishes the feed in parts (data/p/<id>.enc, each gzipped and locked with AES-GCM; their
// index named in data/version.json "parts"; scripts/board_parts.py) and, for a while, the whole of it as data/board.enc.
// A part's name comes from its content, so a part never changes under its name: this phone keeps each one it fetched and
// fetches only the parts it does not have (25 Oct 2026; the whole feed went again on every change and every opening).
// The key never leaves this phone: it comes in the link (#...k=...) once and is kept here. On the laptop's own preview
// the plain data/board.json is read when nothing locked is there.

import { load, save, dowOf, weekStart, monthOf, quarterOf, fromGreek, ukHM, ovWhole } from './util.js';
import { keyFromHash, SETS, setAgain, setLaneHomes } from './state.js';
import { ptypeOf, FAV_BANDS, setFavBands, whoOf } from './metrics.js';

export const COMP = {
  EPL: 'Premier League', LALIGA: 'La Liga', SERIEA: 'Serie A', BUNDESLIGA: 'Bundesliga', LIGUE1: 'Ligue 1', GREEK: 'Greek Super League',
  UCL: 'Champions League', UEL: 'Europa League', UECL: 'Conference League', EuroLeague: 'EuroLeague', GBL: 'Greek Basket League',
  ACB: 'Liga ACB', ATP: 'ATP', WTA: 'WTA', '?': 'League not known',
  // the extra leagues (Rest's H27 work, 30 Oct 2026): untested, on paper
  TURKEY: 'Turkey', PORTUGAL: 'Portugal', NETHERLANDS: 'Eredivisie', CHAMPIONSHIP: 'Championship', BELGIUM: 'Belgium', SCOTLAND: 'Scotland',
  MLS: 'MLS', ARGENTINA: 'Argentina', BRAZIL: 'Brazil',
  SWEDEN: 'Sweden', NORWAY: 'Norway', DENMARK: 'Denmark',          // the extra leagues the Lines tab shows (16 Nov 2026)
  // the domestic cups (board nit a, 17 Dec 2026): cups_view.NAMES' words
  'gre.cup': 'Greek Cup', 'ita.coppa_italia': 'Coppa Italia', 'ger.dfb_pokal': 'DFB-Pokal', 'fra.coupe_de_france': 'Coupe de France',
  'eng.league_cup': 'League Cup', 'esp.copa_del_rey': 'Copa del Rey',
};
// a code COMP does not name takes the feed's own name (fm/comps.py, the one library: feed.comps' [country, type, name]), set by
// prepare: "NATIONS" read "Nations League", "EuroCup" "EuroCup" (the record audit's A2/A3, 19 Dec 2026); the code itself after that
let FEED_NAMES = {};
export const setCompNames = (comps) => {
  FEED_NAMES = Object.fromEntries(Object.entries(comps || {}).filter(([, v]) => Array.isArray(v) && v[2]).map(([k, v]) => [k, String(v[2])]));
};
export const compName = (c) => COMP[c] || FEED_NAMES[c] || c || '–';
const SCORE_OF = { 1: '●●●', 2: '●●○', 3: '●○○' };              // a bet's 1-3 score as Slices, Trends and the filters cut it (31 Oct 2026)

function b64urlToBytes(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

export function currentKey() {
  const fromLink = keyFromHash();
  if (fromLink) { save('key', fromLink); return fromLink; }
  return load('key', null);
}
export function setKey(k) { save('key', k.trim()); }

async function gunzip(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unpack the data (update iOS or the browser).');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return await new Response(stream).text();
}

async function decrypt(buf, key) {
  const raw = b64urlToBytes(key);
  const k = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
  const bytes = new Uint8Array(buf);
  const iv = bytes.slice(0, 12), body = bytes.slice(12);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k, body);
  return new Uint8Array(plain);
}

export async function fetchVersion() {
  try {
    const r = await fetch(`data/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

// ------------------------------------------------------------------------------------------------ the feed in parts

const PARTS = 'bbparts-v1';           // not "bb-board-...": the service worker clears those on every new page
const parsed = new Map();             // part id -> its content, for this page's life
export const lastLoad = { parts: 0, fetched: 0, bytes: 0, at: null, how: null };

async function partsCache() {
  try { return typeof caches !== 'undefined' ? await caches.open(PARTS) : null; } catch { return null; }
}

async function partBytes(id, cache) {
  const url = `data/p/${id}.enc`;
  if (cache) { try { const hit = await cache.match(url); if (hit) return { buf: await hit.arrayBuffer(), net: 0 }; } catch { /* fetch it */ } }
  const r = await fetch(url);
  if (!r.ok) throw Object.assign(new Error(`part ${id}: ${r.status}`), { status: r.status });
  const buf = await r.arrayBuffer();
  if (cache) { try { await cache.put(url, new Response(buf.slice(0))); } catch { /* full or refused: it is fetched again next time */ } }
  return { buf, net: buf.byteLength };
}

// the feed back from its index and parts, as board.json has it (scripts/board_parts.py split; the rows in the same order)
// every part an index names (the phone fetches these and keeps only these): the rest, each key, each key's large entries, each day
export function partIds(index) {
  return [index.rest, ...Object.values(index.keys || {}), ...Object.values(index.subs || {}).flatMap((s) => Object.values(s.parts || {})),
    ...Object.values(index.bets?.days || {})];
}

export function assemble(index, get) {
  const feed = { ...get(index.rest) };
  for (const [k, id] of Object.entries(index.keys || {})) feed[k] = get(id);
  // a key's large entries in parts of their own (scripts/board_parts.py SUBS, 11 Dec 2026), put back in the key's own order
  for (const [k, s] of Object.entries(index.subs || {})) {
    const base = feed[k] || {}, out = {};
    for (const name of s.order) out[name] = Object.prototype.hasOwnProperty.call(s.parts, name) ? get(s.parts[name]) : base[name];
    feed[k] = out;
  }
  const b = index.bets;
  if (b) {
    const at = {}, rows = [];
    for (const [d, n] of b.runs) {
      const chunk = get(b.days[d]);
      const i = at[d] || 0;
      for (let j = i; j < i + n; j++) rows.push(chunk[j]);
      at[d] = i + n;
    }
    feed.bets = { cols: b.cols, rows };
  }
  return feed;
}

async function fetchParts(version, key) {
  funnelRef = version.funnel || null;
  funnelRefs = version.funnels || {};
  const cache = await partsCache();
  let fetched = 0, bytes = 0;
  const open = async (buf) => JSON.parse(await gunzip(await decrypt(buf, key)));
  const part = async (id) => {
    if (parsed.has(id)) return parsed.get(id);
    let { buf, net } = await partBytes(id, cache);
    let value;
    try {
      value = await open(buf);
    } catch (e) {
      if (net || !cache) throw e;                                   // this phone's copy would not open: drop it, fetch it once
      await cache.delete(`data/p/${id}.enc`).catch(() => {});
      ({ buf, net } = await partBytes(id, cache));
      value = await open(buf);
    }
    if (net) { fetched += 1; bytes += net; }
    parsed.set(id, value);
    return value;
  };
  const index = await part(version.parts);
  const ids = partIds(index);
  await Promise.all(ids.map(part));
  const feed = assemble(index, (id) => parsed.get(id));
  const keep = new Set([version.parts, ...ids, ...(version.funnel?.id ? [version.funnel.id] : []), ...Object.values(version.funnels || {}).map((x) => x.id)]);
  for (const id of [...parsed.keys()]) if (!keep.has(id)) parsed.delete(id);
  if (cache) {                                                      // this phone keeps only what the newest index names
    cache.keys().then((reqs) => Promise.all(reqs.filter((q) => !keep.has(q.url.split('/').pop().replace(/\.enc$/, ''))).map((q) => cache.delete(q)))).catch(() => {});
  }
  Object.assign(lastLoad, { parts: keep.size, fetched, bytes, at: new Date(), how: 'parts' });
  return feed;
}

// the football funnel (H674, 25 Dec 2026): a locked file of its own (version.json "funnel"), fetched only when its view opens and kept on
// this phone like a part. A preview without locked files reads the plain data/funnel.json. null = none was ever built.
let funnelRef = null, funnelRefs = {};
const funnelHeld = new Map();
export const fetchFunnel = () => funnelFile('', funnelRef?.id || null, 'data/funnel.json');
// the second version's files (25 Dec 2026): one a sport and "extras" (version.json "funnels"), each fetched when it is opened
export const fetchFunnelFile = (name) => funnelFile(name, funnelRefs[name]?.id || null, `data/funnel2/${name}.json`);
async function funnelFile(name, id, plain) {
  const held = funnelHeld.get(name);
  if (held?.data && held.id === id) return held.data;
  let data = null;
  if (id) {
    const key = currentKey(), cache = await partsCache();
    const open = async (buf) => JSON.parse(await gunzip(await decrypt(buf, key)));
    const { buf, net } = await partBytes(id, cache);
    try {
      data = await open(buf);
    } catch (e) {
      if (net || !cache) throw e;                                   // this phone's copy would not open: drop it, fetch it once
      await cache.delete(`data/p/${id}.enc`).catch(() => {});
      data = await open((await partBytes(id, cache)).buf);
    }
  } else {
    const r = await fetch(plain, { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`the funnel did not load (${r.status})`);
    data = await r.json();
  }
  funnelHeld.set(name, { id, data });
  return data;
}

// returns {feed} or {feed, version} (a newer version was read on the way) or {need: 'key'} or {error}
export async function fetchFeed(version) {
  const key = currentKey();
  if (version?.parts) {
    if (!key) return { need: 'key' };
    try {
      return { feed: await fetchParts(version, key) };
    } catch (e) {
      if (e && e.name === 'OperationError') return { need: 'key', error: 'That key does not open this board.' };
      if (e && e.status === 404) {                                  // a part gone with a publish in between: read the newest index once
        const v2 = await fetchVersion();
        if (v2?.parts && v2.parts !== version.parts) {
          try { return { feed: await fetchParts(v2, key), version: v2 }; } catch { /* the whole file below */ }
        }
      }
    }
  }
  const stamp = version?.hash || Date.now();
  try {
    const r = await fetch(`data/board.enc?v=${stamp}`, { cache: 'no-store' });
    if (r.ok) {
      if (!key) return { need: 'key' };
      try {
        const buf = await r.arrayBuffer();
        const plain = await decrypt(buf, key);
        const feed = JSON.parse(await gunzip(plain));
        Object.assign(lastLoad, { parts: 1, fetched: 1, bytes: buf.byteLength, at: new Date(), how: 'whole' });
        return { feed };
      } catch (e) {
        return { need: 'key', error: 'That key does not open this board.' };
      }
    }
  } catch { /* no locked file: try the plain one */ }
  try {
    const r = await fetch(`data/board.json?v=${stamp}`, { cache: 'no-store' });
    if (r.ok) return { feed: await r.json() };
    return { error: `The board's data did not load (${r.status}).` };
  } catch (e) {
    return { error: 'The board’s data did not load: no connection?' };
  }
}

function rowsOf(t) {
  if (!t || !t.cols) return [];
  const cols = t.cols, n = cols.length;                            // each row a copy of one template, then filled: one fixed shape, no
  const tm = Object.fromEntries(cols.map((c) => [c, null]));        // pairs array a row (speed, 11 Dec 2026: 112 ms v 463 on 38,508 rows,
  return t.rows.map((r) => { const o = { ...tm }; for (let i = 0; i < n; i++) o[cols[i]] = r[i]; return o; });   // the same memory)
}

function hourBand(at) {                    // the kick-off's hour in the UK (all times UK, 30 Oct 2026)
  const hm = ukHM(at);
  if (!hm) return null;
  const h = +hm.slice(0, 2);
  return h < 15 ? 'before 15:00' : h < 18 ? '15:00 to 17:59' : h < 21 ? '18:00 to 20:59' : '21:00 and later';
}
function leadBand(m) {
  if (m === null || m === undefined) return null;
  return m < 120 ? 'under 2 hours' : m < 360 ? '2 to 6 hours' : m < 1440 ? '6 to 24 hours' : 'a day or more';
}
// the overlay in finer bands than the record's three (the Trends tab's "finer" split): fives up to 30%, then 30s, then 40%+; under
// 10% folded into the first since 9 Nov 2026 (the user: nothing under 10% is sent any more, so it is no band of its own)
export const FINE_EDGES = [[0.15, 'up to 14%'], [0.20, '15% to 19%'], [0.25, '20% to 24%'], [0.30, '25% to 29%'], [0.40, '30% to 39%'], [Infinity, '40% and over']];
// both groupings cut at the overlay's whole percent, half up, as every card and bar shows it (util.ovWhole, fm.value.whole: the
// user's rule of 12 Nov 2026); Checks' report 07:42 Sat 12 Dec 2026: at the raw edge 398 rows shown "+20%" sat in a band under 20%
const wholeOf = (edge) => (typeof edge === 'number' && Number.isFinite(edge) ? ovWhole(edge) : null);
export function fineBand(edge) {
  const w = wholeOf(edge);
  return w === null ? null : FINE_EDGES.find(([top]) => w < Math.round(top * 100))[1];   // whole-number tops (Checks' nit: 0.29 * 100 is 28.999...)
}
// the record's three bands from the overlay itself, one scheme for every set (Checks' report 07:42 Sat 12 Dec 2026, the user's find
// 07:37: the feed's own labels mixed "20% and over", "20% to 29%", "30% and over" and "20-30%" in one grouping, and lane7's rows had
// none); a row without an overlay keeps its label (coarseBand)
export const COARSE_EDGES = [[20, 'up to 19%'], [30, '20% to 29%'], [Infinity, '30% and over']];
export function edgeBand(edge) {
  const w = wholeOf(edge);
  return w === null ? null : COARSE_EDGES.find(([top]) => w < top)[1];
}
// the record's overlay bands as the feed names them (scripts/board.py's EDGES and each source's own labels: "under 10%", "10% to 19%",
// "5-10%", "10-20%", ...): every band under 20% is one, "up to 19%" (the user, 9 Nov 2026 about 10:10 UK, via the orchestrator: "we
// no longer send under 10%, so merge the <10% band into 10-19% as one band"); the bands from 20% keep their own names
export const LOW_BAND = 'up to 19%';
export function coarseBand(b) {
  if (!b) return b;
  const m = String(b).match(/(\d+(?:\.\d+)?)/);
  if (!m || /and over|\+/.test(b)) return b;
  return (/^under\b/.test(b) ? +m[1] <= 20 : +m[1] < 20) ? LOW_BAND : b;
}
// the strength in bands (H395, 27 Nov 2026: the pick's stake before the day's cap, the book's cap and the reserve, pounds on the
// 1,000 bank; the paper stake until then): the last of the filters the user asked for on 19 Oct 2026 (CAPABILITIES,
// the board's five ideas, (3)); ordered by metrics.orderKeys the way the overlay bands are
export const STAKE_BANDS = [[10, 'under £10'], [25, '£10 to £24'], [50, '£25 to £49'], [Infinity, '£50 and over']];
export function stakeBand(stake) {
  if (typeof stake !== 'number' || !Number.isFinite(stake) || stake <= 0) return null;
  return STAKE_BANDS.find(([top]) => stake < top)[1];
}

// the feed as the views use it: objects, with the cuts about time worked out once
// a lane in fm/lanes.json whose set state.js does not name yet (6 Nov 2026, PA's registry, DECISIONS 9590d17): on Results all the
// same, under the registry's own label, so a new lane shows by its row alone; state.js's own entry (with its note) wins
export function addLaneSets(lanes) {
  setLaneHomes(lanes);
  const added = [];
  for (const L of lanes || []) {
    for (const sp of L.sport === '*' ? Object.keys(SETS) : [L.sport]) {
      if (!SETS[sp] || !L.set || SETS[sp].some((s) => s.id === L.set)) continue;
      SETS[sp].push({ id: L.set, label: L.label || L.set, note: L.note || `${L.label || L.set}: its own record (fm/lanes.json${L.owner ? `, ${L.owner}'s` : ''}).` });
      added.push(`${sp}:${L.set}`);
    }
  }
  setAgain();
  return added;
}

// the Team cut (the user, 17 Nov 2026 via the Orchestrator: "see which teams we do better on"): a team line counts for its own team, a
// match total for both teams of its match ("Home v Away"), tennis's player line for its player; a team sport's player line has its own
// cuts (Player, Player's team) and a builder none. `names`: the feed's club_names, {sport: {as logged: main name}} (the user, 27 Dec
// 2026: Olympiacos stood under four names); the row's match and team stay as logged
export function teamsOf(r, names = null) {
  const own = names && names[r.sport], one = (t) => (own && Object.hasOwn(own, t) ? own[t] : t);
  return [...new Set(loggedTeams(r).map(one))];
}
function loggedTeams(r) {
  const sc = String(r.scope || '');
  if (sc === 'bet builder' || r.stat === 'bet builder' || /builder/.test(String(r.kind || ''))) return [];
  if (sc === 'player') return r.sport === 'tennis' && r.team ? [String(r.team)] : [];
  const two = String(r.match || '').split(' v ').map((x) => x.trim()).filter(Boolean);
  const own = r.team && r.team !== 'Match' ? String(r.team) : '';
  if (own && (/team$/.test(sc) || (!sc && two.includes(own)))) return [own];
  return two.length === 2 && (sc === 'match total' || sc === 'match' || !sc || r.team === 'Match') ? two : [];
}

// "What the other bookmaker says" for basketball, the NHL and tennis in the user's bands (11 Dec 2026, this chat's dialog 10:05: 3 bands + no
// line): the mean of the books' overlays on our chance, from the row's own words ("Stoiximan: under 38.5 at 1.75 (+13%); Pamestoixima: no
// line") or as logs/other_books.csv has it. Each is named by what HIS price does (31 Dec 2026): under -10%, between, +10% or more on our chance.
// A long price of his pays too but is no agreement: he thinks less of our side than we do, and a short one is nearer our view.
// AGAINST_LOGGED: the log's own words for the same four, in the same order (scripts/other_books.py VIEWS); they stay, the page shows the names
export const AGAINST_BANDS = ['his price pays too (+10%)', 'about even', 'his price does not pay', 'no other book has the line'];
export const AGAINST_LOGGED = ['another book agrees (+10% or more)', 'neutral (−10% to +10%)', 'another book against (under −10%)', 'no other book has the line'];
export const againstName = (v) => AGAINST_BANDS[AGAINST_LOGGED.indexOf(v)] || v;
export function basketAgainst(text) {
  if (AGAINST_BANDS.includes(againstName(text))) return againstName(text);   // scripts/other_books.py gives the band itself (H693, 25 Dec 2026)
  const ov = [...String(text || '').matchAll(/\(([+\-−]?\d+(?:\.\d+)?)%\)/g)].map((m) => Number(m[1].replace('−', '-')) / 100);
  if (!ov.length) return AGAINST_BANDS[3];
  const m = ov.reduce((a, b) => a + b, 0) / ov.length;
  return m >= 0.10 - 1e-9 ? AGAINST_BANDS[0] : m < -0.10 ? AGAINST_BANDS[2] : AGAINST_BANDS[1];
}

// the Favourite cut in the user's five bands (18 Dec 2026, through the Orchestrator 09:39: "too spread out"): the feed's `fav`
// (board.py fav_dims, kept as it is: Football's test reads it; the cut points agreed with Football 09:44) says a team pick by its own
// team's band and a match total by the match favourite's with " match" after it, eight values; on the board one band each, the price
// range kept, so a match total is in its favourite's band. Home, away or match total: the "Team or match" filter and cut.
// Since 25 Dec 2026 a tier is the side's win chance with the margin out (H689; config/fav_tiers.json holds the cut-offs), its price said as
// "about"; the names come with the feed (fav_tiers), those in metrics.js only stand in for a feed without them.
export { FAV_BANDS };
export function favBand(v) {
  if (v === null || v === undefined || v === '') return v;
  const name = String(v).replace(/ match$/, '').replace(/\s*\([^()]*\)$/, '');
  return FAV_BANDS.find((b) => b.startsWith(`${name} (`)) || v;          // "not known" (and anything else) as it is
}

export function prepare(feed) {
  addLaneSets(feed.lanes);
  setFavBands(feed.fav_tiers);
  const comps = feed.comps || {};                       // fm/comps.py: each competition code's [country, type, name] (H464, 3 Dec 2026)
  setCompNames(comps);                                  // compName's fallback names (A2/A3, 19 Dec 2026)
  const keys = new Map();                                // whoOf once a name: a few thousand names on some fifty thousand rows
  const who = (r) => {
    const k = `${r.sport}|${r.scope === 'player'}|${r.team}`;
    if (!keys.has(k)) keys.set(k, whoOf(r, feed.club_names));
    return keys.get(k);
  };
  const bets = rowsOf(feed.bets).map((r) => {
    r.settled = r.status === 'won' || r.status === 'lost';
    r.w = r.status === 'won' ? 1 : 0;
    r.dow = r.day ? dowOf(r.day) : null;
    r.week = r.day ? weekStart(r.day) : null;
    r.month = r.day ? monthOf(r.day) : null;          // H472: the time cuts, from the match day ("Nov 26", "Q4 26", "2026")
    r.quarter = r.day ? quarterOf(r.day) : null;
    r.year = r.day ? r.day.slice(0, 4) : null;
    r.lead = leadBand(r.lead);
    r.statSide = r.stat && r.side ? (r.side === r.stat ? r.stat : `${r.stat} ${r.side}`) : null;   // a builder: "bet builder" once (9 Nov 2026)
    // the cuts the user asked for on 6 Nov 2026 ("NHL split by player", the new leagues by league and stat; PA's audit): the
    // player of a player line (held in `team`), team / match / player with the direction, and league, stat and direction
    r.player = r.scope === 'player' && r.team ? r.team : null;
    r.pteam = r.scope === 'player' && r.pteam ? r.pteam : null;    // a player line's own team (board.add_player_teams; the user, 17 Nov 2026)
    r.teams = teamsOf(r, feed.club_names);                                           // the Team cut: one team, or both of a match total (17 Nov 2026)
    r.who = who(r);                                                  // one key a team or player, for the keys that count a bet once (31 Dec 2026)
    r.ptype = ptypeOf(r);                                           // the Pick type cut: team or match picks v player picks (18 Nov 2026)
    r.scopeSide = r.scope && r.side ? `${r.scope} ${r.side}` : null;
    r.fav = favBand(r.fav);                                         // the Favourite cut in five bands (the user, 18 Dec 2026, favBand)
    r.compStat = r.comp && r.stat ? `${compName(r.comp)} · ${r.stat}${r.side ? ` ${r.side}` : ''}` : null;
    r.score = SCORE_OF[Number(r.tier)] || 'not scored';              // the 1-3 score, the one confidence measure (the user, 31 Oct 2026)
    r.eband = edgeBand(r.edge) || coarseBand(r.eband);           // one scheme from the overlay; the label only without one
    r.eband2 = fineBand(r.edge);
    r.ctype = (comps[r.comp] || [])[1] || 'other';        // league, domestic cup, european cup, internationals, tour (H464)
    r.country = (comps[r.comp] || [])[0] || '?';
    r.against = againstName(r.against);                             // the log's words by the page's names, every sport (31 Dec 2026)
    if (r.sport === 'basketball' && typeof r.against === 'string' && r.against.trim()) {   // the other books in bands (the user, 11 Dec 2026)
      r.againstText = r.against;
      r.against = basketAgainst(r.against);
    }
    r.sband = stakeBand(r.strength);                                // H395: the strength, never the placed £ or a level £1
    r.kickAt = r.kick && r.kick.length >= 16 ? fromGreek(r.kick) : null;
    r.hour = hourBand(r.kickAt);
    if (r.kind === 'stat pick' && r.set === 'placeable') r.kind = 'stat pick';
    return r;
  });
  const tickets = rowsOf(feed.tickets).map((t) => {
    t.settled = t.status !== 'open' && t.status !== 'void' && t.back !== null && t.back !== undefined;
    t.day = t.placed ? t.placed.slice(0, 10) : null;
    t.week = t.day ? weekStart(t.day) : null;
    t.legsBand = !t.legs ? 'not known' : t.legs === 1 ? '1 (single)' : t.legs === 2 ? '2' : t.legs === 3 ? '3' : t.legs <= 5 ? '4 to 5' : '6 or more';
    return t;
  });
  const parlays = rowsOf(feed.parlays).map((p) => { p.settled = p.status === 'won' || p.status === 'lost'; return p; });
  const fitsKeys = new Set((feed.today?.fits || []).map(String));   // H482: the basketball cards that fit the user's bars (board.fits_part)
  const today = rowsOf(feed.today?.picks).map((p) => { p.kickAt = fromGreek(p.kick); p.heat = heatOf(p, feed.heat || {}); p.score = SCORE_OF[Number(p.tier)] || 'not scored'; p.derby = (feed.today?.derbies || {})[p.key] || ''; p.derbyHist = (feed.today?.derby_hist || {})[p.key] || ''; p.btier = (feed.today?.btier || {})[p.key] || null; p.fits = fitsKeys.has(String(p.key)); const lg = (feed.logged || {})[p.tap]; p.logged = lg ? lg[0] : null; p.skip_why = lg && lg[1] ? lg[1] : null; return p; });   // H448: a derby card's label
  return { feed, bets, tickets, parlays, today, live: feed.live || { states: [], lines: [] }, model: feed.model || {}, status: feed.status || {} };
}

// a pick at a bookmaker that can be fairly sure the account beats its prices (2 or more, on enough bets read again; 19 Oct
// 2026, the accounts view): how sure, and how often the pick's market was cut after the bet there; null where it can't tell
export function heatOf(p, H) {
  const b = ((H && H.books) || {})[p.book];
  if (!b || !Number.isFinite(b.t) || b.t < 2 || (b.with_price || 0) < (H.few || 10)) return null;
  const kind = p.stat && p.side ? `${p.stat} ${p.side}` : null;
  const k = kind ? (H.kinds || []).find((x) => x.book === p.book && x.kind === kind) : null;
  return { book: p.book, t: b.t, sure: b.sure, kind, cut: k ? k.cut : null, bets: k ? k.bets : null, spare: H.spare_book === p.book };
}
