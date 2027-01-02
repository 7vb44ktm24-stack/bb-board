// The sums, the same way the record counts them (ledger/TRACKING.md): return = profit over stakes on settled bets,
// luck alone = root of the sum of stake squared x (price - 1), over the stakes; verdicts as scripts/what_works.py.
// From 6 Nov 2026 the band is by match (the orchestrator's yes, the claim-check rule): the wider of that bet-by-bet band and the
// spread of the matches' own results, since the lines of one match move together (proven.js's byMatch; luckBet keeps the old).

import { isNum, sum, mean, uniq, dowOf, MONTHS } from './util.js';

export function verdict(ret, luck, n) {
  if (!isNum(ret) || !isNum(luck) || luck <= 0 || !n) return { word: 'too few', z: null, more: null };
  const z = ret / luck;
  const a = Math.abs(z);
  const word = a >= 2 ? (z > 0 ? 'ahead' : 'behind') : a >= 1 ? (z > 0 ? 'leaning ahead' : 'leaning behind') : 'too early';
  const more = a >= 2 ? 0 : z === 0 ? null : Math.ceil((n * 4) / (z * z) - n);
  return { word, z, more };
}

export function wilson(w, n, zc = 1.96) {
  if (!n) return [null, null];
  const p = w / n, d = 1 + (zc * zc) / n;
  const c = p + (zc * zc) / (2 * n), s = zc * Math.sqrt((p * (1 - p)) / n + (zc * zc) / (4 * n * n));
  return [(c - s) / d, (c + s) / d];
}

// one key a game (ENG-4, 22 Dec 2026): the record's own id where the row has one (`game`, the build's fm/games.py: one game whatever
// its set, spelling or day), else its day and name, else the row itself. The bands by match and the "matches" figure count on it.
export const gameKey = (r) => r.game || (r.match ? `${r.day || ''}|${r.match}` : `#${r.id}`);
// The match of a one-pick or same-bet key (onePerMatch, sameBetOnce; ENG-4 step 3, 22 Dec 2026): the row's match day and its game's
// id where it has one, else its name. The id, because the sets and the books write one game's name their own ways ("San Jose" /
// "San José": two "matches", a pick kept for each spelling) and two games of one name can share a day. The day stays, because a
// match put off a day and picked again is its own pick: the first day's void must never hide the pick that was played.
export const dayGame = (r) => `${r.day || ''}|${r.game || r.match}`;
// One key for the team or player a row is on, however its log wrote the name (31 Dec 2026; fm/track_record.py who_key's twin): the
// one-pick and same-bet keys held the names as logged, so one bet written "Olympiacos" and "Olympiacos Piraeus", or "Lekkerimäki" and
// "Lekkerimaki", counted twice. A player: no accents or case, "Last, First" as "First Last", the words sorted (fm/player_record.py
// name_key). A team: its main name in the feed's club_names (`names`), then without accents, case or marks (fm/games.py plain). data.js
// sets it on every row as `who`; a row without it is keyed here, by its own name alone. The names shown stay as logged.
const fold = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
export function playerKey(name) {
  let s = String(name ?? '').trim();
  const i = s.indexOf(',');
  if (i >= 0) s = `${s.slice(i + 1)} ${s.slice(0, i)}`;
  return fold(s).split(/[^\p{L}\p{N}_]+/u).filter(Boolean).sort().join(' ') || s;
}
export const teamKey = (name) => fold(String(name ?? '')).replace(/ς/g, 'σ').replace(/ß/g, 'ss').replace(/['’`´.]/g, '').replace(/[^\p{L}\p{N}_]+/gu, ' ').trim();
export function whoOf(r, names = null) {
  const t = typeof r.team === 'string' ? r.team.trim() : '';
  if (!t) return '';
  if (r.scope === 'player') return playerKey(t);
  const own = names && names[r.sport];
  return teamKey(own && Object.hasOwn(own, t) ? own[t] : t) || t;
}
const who = (r) => r.who ?? whoOf(r);

// the spread of the matches' own results around the return, as one band: sqrt(sum (profit_g - R x staked_g)^2 x G/(G-1)) / staked,
// a match its game (gameKey); null under two matches
function byMatch(done) {
  const g = new Map();
  for (const r of done) {
    const k = gameKey(r);
    const x = g.get(k) || [0, 0];
    x[0] += r.profit || 0; x[1] += r.stake;
    g.set(k, x);
  }
  return g;
}

// the share of a winning record's profit its best match holds (6 Nov 2026, PA's proposal 2, the user's yes in DECISIONS 9590d17:
// the claim-check rule's one-event share); null when the record is not ahead
export const ONE_MATCH = 1 / 3;                                   // "ahead" only when no match holds this share or more
export function biggestShare(done, profit) {
  if (!isNum(profit) || profit <= 0) return null;
  let top = 0;
  for (const [p] of byMatch(done).values()) top = Math.max(top, p);
  return top / profit;
}

// Did a record come back as the overlay shown promised? (REGISTER row 28 on the board; the user's choices in the board chat's dialog,
// 17:27 11 Dec 2026: a promise word on every record, the overlay shown as the promise, the ahead/behind band unchanged.) The settled
// bets that carry an overlay (voids left out): their return against the promise, each stake x (p x price - 1) at our stated chance
// p = (1 + overlay) / price, on the band at that chance (Rest's h243 null band, scripts/experiments/h243/null_band.py): within a
// match two picks' outcomes correlate by their pair's class (PROMISE_RHO, the draft's fit of 14 Nov); two players' lines are their
// own counts (other_stat). The band never narrower than the matches' own spread about the return (the ahead/behind band's shape:
// the stronger pull of the sent picks of one match shows there), and it cannot shrink at an extreme result. Words at the
// verdict's thresholds: beyond two bands below/above promise, leaning from one, else as promised.
export const PROMISE_RHO = { same_stat_aligned: 0.55, same_stat_opposed: -0.45, same_stat_sides: -0.10, other_stat: 0.05 };
const sideKey = (r) => {
  const sc = String(r.scope || '').toLowerCase();
  return sc === 'player' ? `p:${r.player || r.team || r.bet || r.id}` : sc.startsWith('home') ? 'h' : sc.startsWith('away') ? 'a' : 'm';
};
export function pairClass(a, b) {
  if (a[0] !== b[0]) return 'other_stat';
  if (a[1] !== b[1] && (a[1].startsWith('p:') || b[1].startsWith('p:'))) return 'other_stat';
  if ((a[1] === 'h' && b[1] === 'a') || (a[1] === 'a' && b[1] === 'h')) return 'same_stat_sides';
  return a[2] === b[2] ? 'same_stat_aligned' : 'same_stat_opposed';
}
export function promiseOf(done) {
  const d = done.filter((r) => r.status !== 'void' && isNum(r.edge) && isNum(r.stake) && r.stake > 0 && isNum(r.price) && r.price > 1);
  const U = sum(d, (r) => r.stake);
  if (!d.length || !U) return { n: 0, ret: null, promised: null, band: null, z: null, word: 'too few' };
  const pOf = (r) => Math.min(0.999, Math.max(0.001, (1 + r.edge) / r.price));
  const g = new Map();
  for (const r of d) {
    const k = gameKey(r);
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(r);
  }
  let V = 0, E = 0;
  for (const m of g.values()) {
    const a = m.map((r) => { const p = pOf(r); E += r.stake * (p * r.price - 1); return r.stake * r.price * Math.sqrt(p * (1 - p)); });
    const k = m.map((r) => [String(r.stat || '').toLowerCase(), sideKey(r), r.side]);
    for (let i = 0; i < m.length; i++) {
      V += a[i] * a[i];
      for (let j = i + 1; j < m.length; j++) V += 2 * a[i] * a[j] * PROMISE_RHO[pairClass(k[i], k[j])];
    }
  }
  const ret = sum(d, (r) => r.profit || 0) / U, promised = E / U;
  const atChance = Math.sqrt(Math.max(V, 0)) / U;
  const spread = matchSpread(d, ret, U);
  const band = Math.max(atChance, isNum(spread) ? spread : 0);
  const z = band > 0 ? (ret - promised) / band : null;
  const a = Math.abs(z);
  const word = !isNum(z) ? 'too few' : a >= 2 ? (z > 0 ? 'above promise' : 'below promise')
    : a >= 1 ? (z > 0 ? 'leaning above promise' : 'leaning below promise') : 'as promised';
  return { n: d.length, ret, promised, band, atChance, spread, z, word };
}

export function matchSpread(done, R, staked) {
  const g = byMatch(done);
  const G = g.size;
  if (G < 2 || !staked || !isNum(R)) return null;
  let s2 = 0;
  for (const [p, s] of g.values()) s2 += (p - R * s) ** 2;
  return Math.sqrt((s2 * G) / (G - 1)) / staked;
}

// where a result is final (9 Nov 2026, the orchestrator's yes): the match table (SofaScore's counts, the six leagues and since 573b218d
// Europe), the extra leagues' "SofaScore", the NHL's "final"; anything else (ESPN's, BSD's, the NHL's scorers) is provisional
export const FINAL_SOURCES = new Set(['match table', 'SofaScore', 'final']);

// One pick a match (the user, 9 Nov 2026 00:28 UK: "One pick per game should be the default. It should be either the first pick
// suggested or the highest overlay, always pre-game of course"; the orchestrator's spec): a match is its sport, set, match day and
// game (dayGame: the record's id, else its name); a pre-game set keeps the selection with the highest overlay (ties: the first shown,
// then the id), a live set the first
// sent (in play and at the break, each lane its own record). A selection split into parts (placeable) keeps every part. The choice
// never looks at the result: a best pick that came void stays the match's pick. Sets that repeat a selection by design (`skip`)
// and rows with no match pass as they are.
export const LIVE_SETS = new Set(['live', 'liveblend', 'htsent', 'htsame', 'htpaper', 'htpapersame', 'liveunder', 'htextra', 'h123', 'h127', 'h156', 'h157', 'h158', 'h160',
  'h161', 'h161s', 'h162', 'h166', 'h166v', 'livesent', 'livetracked']);
// The sets whose rows are the two legs of one bet, an over at one book and an under at another (31 Dec 2026): "one pick a stat and match"
// kept one leg of each, with no overlay on either nearly always the over, so the NHL's middles read -5.6% where both legs made -1.8%.
// fm/track_record.py PAIR_SETS, held equal by tests/test_one_number.py
export const PAIR_SETS = new Set(['nhlmid']);
// by 'stat' (the record tabs' default since the user's correction of 9 Nov 2026 about 12:10 UK: "one pick per stat and game, e.g.
// if two fouls overs, keep one"): the same choice within each match and stat; a match's different stats all stay
export function onePerMatch(rows, { live = (s) => LIVE_SETS.has(s), skip = () => false, by = 'match' } = {}) {
  // a player line is its player's own pick: two players' lines of one stat in a match are two picks (17 Nov 2026, the Player cut)
  const key = (r) => (r.match && !skip(r.set) ? `${r.sport}|${r.set}|${dayGame(r)}${by === 'stat' ? `|${r.stat || ''}${r.scope === 'player' && r.team ? `|${who(r)}` : ''}` : ''}` : null);
  // a middle's two legs are one selection: both stay (PAIR_SETS)
  const sel = (r) => (PAIR_SETS.has(r.set) ? `${r.stat || ''}|${who(r)}` : r.selection != null ? `${r.day}|${r.selection}` : `#${r.id}`);
  const cand = new Map();
  for (const r of rows) {
    const k = key(r);
    if (!k) continue;
    const m = cand.get(k) || new Map();
    const s = sel(r);
    const c = m.get(s) || { s, set: r.set, edge: -Infinity, shown: null, id: String(r.id) };
    if (isNum(r.edge)) c.edge = Math.max(c.edge, r.edge);
    if (r.shown && (!c.shown || r.shown < c.shown)) c.shown = r.shown;
    if (String(r.id) < c.id) c.id = String(r.id);
    m.set(s, c);
    cand.set(k, m);
  }
  const first = (a, b) => (a.shown && b.shown ? (a.shown < b.shown ? -1 : a.shown > b.shown ? 1 : 0) : a.shown ? -1 : b.shown ? 1 : 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const pick = new Map();
  for (const [k, m] of cand) {
    const list = [...m.values()];
    const isLive = live(list[0].set);
    list.sort((a, b) => (isLive ? 0 : b.edge - a.edge) || first(a, b));
    pick.set(k, list[0].s);
  }
  return rows.filter((r) => { const k = key(r); return !k || pick.get(k) === sel(r); });
}

// a group's record (Real / Paper / Kept back; state.homeDef): the SAME bet in two of the group's sets counts once (Checks' F1, 7 Dec
// 2026): same sport, day and game (dayGame, as onePerMatch), scope, team or player, stat, side and line, both before the game or both
// in play. Two different bets
// of one match and stat (another line, the other side, in play v before) both count. The copy kept: the higher overlay, then the first
// shown, then the lower id (as onePerMatch). The labels one bet is written with are folded (Checks' F2, 09:48): home team, away team
// and team are a team's line; match and match total (or no scope on the Match row) the match's, its team ignored; stat and side in
// lower case ('aces' and 'Aces')
export const betScope = (r) => {
  const s = String(r.scope || '').toLowerCase();
  if (/team$/.test(s)) return 'team';
  return s === 'match' || s === 'match total' || (!s && (!r.team || r.team === 'Match')) ? 'match' : s;
};
export function sameBetOnce(rows, { live = (s) => LIVE_SETS.has(s) } = {}) {
  const key = (r) => {
    if (!r.match) return null;
    const sc = betScope(r);
    return [r.sport, dayGame(r), sc, sc === 'match' ? '' : who(r), String(r.stat || '').toLowerCase(),
      String(r.side || '').toLowerCase(), r.line ?? '', live(r.set) ? 'live' : 'pre'].join('|');
  };
  const best = new Map();
  const better = (a, b) => (isNum(a.edge) ? a.edge : -Infinity) - (isNum(b.edge) ? b.edge : -Infinity)
    || (a.shown && b.shown ? (a.shown < b.shown ? 1 : a.shown > b.shown ? -1 : 0) : a.shown ? 1 : b.shown ? -1 : 0)
    || (String(a.id) < String(b.id) ? 1 : String(a.id) > String(b.id) ? -1 : 0);
  for (const r of rows) {
    const k = key(r);
    if (k !== null && (!best.has(k) || better(r, best.get(k)) > 0)) best.set(k, r);
  }
  return rows.filter((r) => { const k = key(r); return k === null || best.get(k) === r; });
}

// the Player and Player's team cuts (the user, 17 Nov 2026: "see if we are particularly good in a specific cut when we have enough
// data"): a slice under PLAYER_FLOOR settled says "too few" instead of a verdict, in Slices and in Results' review tables
export const PLAYER_DIMS = new Set(['player', 'pteam', 'teams']);   // and the Team cut (17 Nov 2026)
export const PLAYER_FLOOR = 30;
export function floorFlag(groups, dim) {
  return PLAYER_DIMS.has(dim) ? groups.map((x) => (x.n < PLAYER_FLOOR ? { ...x, verdict: 'too few', z: null, more: null } : x)) : groups;
}

// one method in every sport (the user, 18 Nov 2026 21:28-21:31): the Player, Player's team, Team and Pick type cuts in the same
// places for football, basketball and the NHL; tennis's player under "Player" (its Team cut: a player line under its player, a
// match total under both players), no second, empty Player cut there. A cut marked `when` is offered only where the view holds a
// value for it (a set of team lines has no Player cut); the Pick type only where the view holds both kinds.
export const PICK_TYPES = ['Team or match', 'Player'];
export const ptypeOf = (r) => (/builder/.test(String(r.kind || '')) || r.stat === 'bet builder' || r.scope === 'bet builder' ? null
  : r.scope === 'player' || /^player\b/i.test(String(r.stat || '')) ? 'Player' : 'Team or match');
// one stat across kinds: "player rebounds" = "rebounds"; the NHL's "team shots on goal" and "match shots on goal" = "shots on goal"
export const statBase = (r) => String(r.stat || '').toLowerCase().replace(/^(player|team|match)\s+/, '').trim();
export function cutLabel(id, sport, label) {
  return id === 'teams' && sport === 'tennis' ? 'Player' : label;
}
export function offered(cuts, sport, rows) {
  const has = (id) => rows.some((r) => valuesOf(r, id).some((v) => v !== '(not known)'));
  const both = PICK_TYPES.every((t) => rows.some((r) => r.ptype === t));
  return cuts.filter((c) => (!c.sports || c.sports.includes(sport)) && (!c.when || (c.id === 'ptype' ? both : has(c.id))));
}
// team picks against player picks, a stat at a time, across the sport's sets: each set its own row, never added together; only
// the stats with both kinds somewhere (e.g. basketball rebounds: the team counts' sets beside the player unders')
export function typeRows(rows, sets) {
  const label = Object.fromEntries(sets.map((s) => [s.id, s.label]));
  const m = new Map();
  for (const r of rows) {
    if (!r.ptype || !label[r.set]) continue;
    const k = `${statBase(r)}|${r.ptype}|${r.set}`;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  const kinds = new Map();
  for (const k of m.keys()) {
    const [st, t] = k.split('|');
    if (!kinds.has(st)) kinds.set(st, new Set());
    kinds.get(st).add(t);
  }
  const out = [];
  for (const [k, g] of m) {
    const [st, t, set] = k.split('|');
    if (kinds.get(st).size < 2) continue;
    out.push({ key: `${st} · ${t} · ${label[set]}`, stat: st, ptype: t, set, rows: g, ...agg(g) });
  }
  return out.sort((a, b) => a.stat.localeCompare(b.stat) || PICK_TYPES.indexOf(a.ptype) - PICK_TYPES.indexOf(b.ptype) || b.n - a.n);
}

// one group of bets, every number the views show
export function agg(rows) {
  const done = rows.filter((r) => r.settled && isNum(r.stake) && isNum(r.price));
  const open = rows.filter((r) => r.status === 'open' || r.status === 'in play');
  const staked = sum(done, (r) => r.stake);
  const profit = sum(done, (r) => r.profit);
  const varSum = sum(done, (r) => r.stake * r.stake * (r.price - 1));
  const n = done.length;
  const won = done.filter((r) => r.w).length;
  const ret = staked ? profit / staked : null;
  const luckBet = staked ? Math.sqrt(varSum) / staked : null;
  const luckMatch = staked ? matchSpread(done, profit / staked, staked) : null;
  const luck = staked ? Math.max(luckBet, isNum(luckMatch) ? luckMatch : 0) : null;
  const levelRet = n ? mean(done, (r) => r.w * r.price - 1) : null;
  // the level-stakes band as headFigure's: the wider of bet by bet and the matches' own spread (Checks P2, 21 Dec 2026; the
  // cards in insights, trends and today read it)
  const levelLuckBet = n ? Math.sqrt(sum(done, (r) => r.price - 1)) / n : null;
  const levelSpread = n ? matchSpread(done.map((r) => ({ id: r.id, day: r.day, match: r.match, game: r.game, profit: r.w * r.price - 1, stake: 1 })), levelRet, n) : null;
  const levelLuck = n ? Math.max(levelLuckBet, isNum(levelSpread) ? levelSpread : 0) : null;
  const v = verdict(ret, luck, n);
  const biggest = biggestShare(done, profit);
  if (v.word === 'ahead' && isNum(biggest) && biggest >= ONE_MATCH) v.word = `ahead, one match ${Math.round(biggest * 100)}%`;
  const beat = rows.filter((r) => isNum(r.beat));
  // a selection split over two bookmakers, or a stake moved by a day cap, is two (or more) parts but one opinion (Codex's 300
  // review of 29 Oct 2026, Placeable: 220 parts, 218 selections); where rows carry no `selection` (every other set), each row
  // already is its own selection, so this stays equal to n
  const withSel = done.filter((r) => r.selection != null);
  const selections = withSel.length ? uniq(withSel.map((r) => `${r.day}|${r.selection}`)).length + (n - withSel.length) : n;
  return {
    bets: rows.length, n, won, lost: n - won, open: open.length, void: rows.filter((r) => r.status === 'void').length, selections,
    staked, profit, ret, luck, luckBet, luckMatch, biggest, z: v.z, verdict: v.word, more: v.more,
    wonPct: n ? won / n : null, needed: n ? mean(done, (r) => r.needs ?? 1 / r.price) : null, said: n ? mean(done, (r) => r.ours) : null,
    bookp: n ? mean(done, (r) => r.bookp) : null, level: levelRet, levelLuck, levelLuckBet,
    openStake: sum(open, (r) => r.stake), avgPrice: n ? mean(done, (r) => r.price) : null, avgEdge: rows.length ? mean(rows, (r) => r.edge) : null,
    clv: beat.length ? mean(beat, (r) => r.beat) : null, clvN: beat.length, beatShare: beat.length ? beat.filter((r) => r.beat > 0.005).length / beat.length : null,
    matches: uniq(rows.map(gameKey)).length, provisional: done.filter((r) => r.settled_on && !FINAL_SOURCES.has(r.settled_on)).length,
    ci: wilson(won, n),
    promise: promiseOf(done),                                       // row 28's promise word (promiseOf)
  };
}

// --------------------------------------------------------------------------------------------- cuts and their order

// the favourite's five tiers, strongest first: the names the feed sends (fav_tiers; config/fav_tiers.json has the cut-offs, nothing here does)
export const FAV_BANDS = ['heavy favourite (under about 1.50)', 'favourite (about 1.50-2.09)', 'balanced (about 2.10-3.29)', 'outsider (about 3.30-5.99)', 'heavy outsider (about 6.00+)'];
export function setFavBands(names) {
  if (!Array.isArray(names) || names.length !== 5) return;
  FAV_BANDS.splice(0, 5, ...names);
  ORDER.fav = [...names, 'not known'];
}

const ORDER = {
  ptype: ['Team or match', 'Player'],                                // the Pick type cut (18 Nov 2026)
  pband: ['under 1.30', '1.30 to 1.59', '1.60 to 1.99', '2.00 to 2.49', '2.50 to 3.49', '3.50 and over'],
  margin: ['very close', 'close', 'far', 'very far'],
  landed: ['past our number', 'between the line and our number', 'on the wrong side of the line'],
  nearer: ['our number', 'their number'],
  score: ['●●●', '●●○', '●○○', 'not scored'],                    // the 1-3 score (confidence retired, 31 Oct 2026)
  hour: ['before 15:00', '15:00 to 17:59', '18:00 to 20:59', '21:00 and later'],
  lead: ['under 2 hours', '2 to 6 hours', '6 to 24 hours', 'a day or more'],
  dow: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  side: ['over', 'under'],
  scope: ['home team', 'away team', 'match total'],
  fav: [...FAV_BANDS, 'not known'],                               // setFavBands puts the feed's in
  mtype: ['heavy favourite match', 'favourite match', 'balanced match', 'not known'],
  status: ['won', 'lost', 'open', 'in play', 'void'],
  round: ['Qualifying', 'Early', 'Middle', 'Late', 'Other'],    // tennis's round groups (tennis_picks.round_group, 4 Nov 2026)
  venue: ['Hard', 'Hard indoor', 'Clay', 'Grass'],              // tennis's courts (fm.tennis.court_of; H332, 18 Nov 2026)
  tourney: ['Slam', 'Finals', 'Masters', 'WTA 1000', '500 / 250', 'WTA 500', 'WTA 250', 'WTA 125', 'Challenger'],   // tennis's levels (board.TENNIS_LEVELS; H332 part 2)
};
const leadNum = (s) => { const m = String(s).match(/(-?\d+(\.\d+)?)/); return m ? (/^(under|up to)\b/.test(String(s)) ? -1 + +m[1] / 1000 : +m[1]) : 999; };

// the Method cut's eras (fm/method.py era_of), in time order (the user, 3 Dec 2026, through the Orchestrator): "before the register"
// first, each "since <day>" oldest to newest, anything else last
export const BEFORE = 'before the register';
const SINCE = /^since (\d{4}-\d{2}-\d{2})$/;
const eraRank = (k) => { const m = SINCE.exec(k); return k === BEFORE ? '0' : m ? `1${m[1]}` : `2${k}`; };
// H472's time cuts in time order: "Oct 26" … "Jan 27", "Q4 26" … "Q1 27", "2026", "2027"; anything else last
const timeRank = (dim, k) => {
  const m = dim === 'month' ? /^([A-Z][a-z]{2}) (\d{2})$/.exec(k) : dim === 'quarter' ? /^Q([1-4]) (\d{2})$/.exec(k) : /^(\d{4})$/.exec(k);
  if (m && dim === 'month' && MONTHS.includes(m[1])) return `0${m[2]}${String(MONTHS.indexOf(m[1])).padStart(2, '0')}`;
  if (m && dim === 'quarter') return `0${m[2]}${m[1]}`;
  if (m && dim === 'year') return `0${m[1]}`;
  return `1${k}`;
};
const TIME_DIMS = new Set(['month', 'quarter', 'year']);

export function orderKeys(dim, keys, stats) {
  if (ORDER[dim]) return [...ORDER[dim].filter((k) => keys.includes(k)), ...keys.filter((k) => !ORDER[dim].includes(k)).sort()];
  if (dim === 'eband' || dim === 'eband2' || dim === 'sband') return [...keys].sort((a, b) => leadNum(a) - leadNum(b));
  if (dim === 'day' || dim === 'week') return [...keys].sort();
  if (dim === 'method') return [...keys].sort((a, b) => { const x = eraRank(String(a)), y = eraRank(String(b)); return x < y ? -1 : x > y ? 1 : 0; });
  if (TIME_DIMS.has(dim)) return [...keys].sort((a, b) => { const x = timeRank(dim, String(a)), y = timeRank(dim, String(b)); return x < y ? -1 : x > y ? 1 : 0; });
  if (stats) return [...keys].sort((a, b) => (stats[b]?.n || 0) - (stats[a]?.n || 0) || String(a).localeCompare(String(b)));
  return [...keys].sort();
}

export function valueOf(r, dim) {
  const v = r[dim];
  return v === null || v === undefined || v === '' ? '(not known)' : v;
}

// a cut where one bet has more than one value: the Team cut, where a match total counts for both its teams (17 Nov 2026). Each bet
// once under each of its values; a total over all of them counts it once (agg of the rows themselves)
export const MULTI = new Set(['teams']);
export function valuesOf(r, dim) {
  if (!MULTI.has(dim)) return [valueOf(r, dim)];
  return Array.isArray(r[dim]) && r[dim].length ? r[dim] : ['(not known)'];
}

export function group(rows, dim) {
  const m = new Map();
  for (const r of rows) {
    for (const k of valuesOf(r, dim)) {
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
  }
  const stats = {};
  for (const [k, g] of m) stats[k] = { key: k, rows: g, ...agg(g) };
  return orderKeys(dim, [...m.keys()], stats).map((k) => stats[k]);
}

// each Method row's change in a few words and when its era ended (the user, 3 Dec 2026, through the Orchestrator), from the feed's
// change_effects (fm/change_effects.summary: the register fm/method.py dates the eras from). `until` is the day the row's sport's
// next change began ("now" for the newest); a day of several changes names the first and how many more
function changeWords(c) {
  const text = String(c.change || '');
  const h = (text.match(/\bH\d+\b/) || [])[0];
  const dec = (String(c.note || '').match(/DECISIONS\.md lines? (\d[\d, -]*\d|\d)/) || [])[1];
  const plain = text.replace(/\s*\([^()]*\)/g, '').trim();
  const head = plain.split(': ')[0];
  let s = head.length >= 15 ? head : plain;
  if (s.length > 60) s = `${s.slice(0, 60).replace(/\s+\S*$/, '').replace(/[,;:]+$/, '')}…`;
  const ref = [h && !s.includes(h) ? h : null, dec ? `DECISIONS ${dec}` : null].filter(Boolean).join(', ');
  return ref ? `${s} (${ref})` : s;
}
export function eraNotes(groups, changeEffects, sport) {
  const list = ((changeEffects || {}).changes || []).map((c) => ({ ...c, on: String(c.changed_on || '').slice(0, 10) }))
    .filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.on));
  for (const g of groups) {
    const sp = (g.rows || []).find((r) => r.sport)?.sport || sport;
    const mine = list.filter((c) => c.sport === sp);
    const days = [...new Set(mine.map((c) => c.on))].sort();
    const m = SINCE.exec(String(g.key));
    if (String(g.key) === BEFORE) g.until = days[0] || 'now';
    else if (m) {
      const on = mine.filter((c) => c.on === m[1]);
      g.change = on.length ? changeWords(on[0]) + (on.length > 1 ? ` (+${on.length - 1} more)` : '') : null;
      g.until = days.find((d) => d > m[1]) || 'now';
    }
  }
  return groups;
}

export function cross(rows, a, b) {
  const ga = group(rows, a);
  const keysB = orderKeys(b, uniq(rows.flatMap((r) => valuesOf(r, b))), Object.fromEntries(group(rows, b).map((x) => [x.key, x])));
  const cells = [];
  for (const x of ga) for (const y of group(x.rows, b)) cells.push({ a: x.key, b: y.key, ...y });
  return { rowsKeys: ga.map((x) => x.key), colsKeys: keysB, cells, rowTotals: ga };
}

export function metricOf(g, metric) {
  if (!g) return null;
  switch (metric) {
    case 'ret': return g.ret;
    case 'level': return g.level;
    case 'profit': return g.profit;
    case 'edge': return isNum(g.wonPct) && isNum(g.needed) ? g.wonPct - g.needed : null;
    case 'calib': return isNum(g.wonPct) && isNum(g.said) ? g.wonPct - g.said : null;
    case 'z': return g.z;
    case 'promise': return g.promise && isNum(g.promise.ret) && isNum(g.promise.promised) ? g.promise.ret - g.promise.promised : null;
    case 'n': return g.n;
    default: return g.ret;
  }
}

// --------------------------------------------------------------------------------------------- H481: one headline a cell
// The user's choice through the Orchestrator (08:27 4 Dec 2026, DECISIONS d04ee8f9): every cell's headline is the board's paper set, one
// pick per stat and match, settled, level stakes, the band by match: fm/track_record.py Heads on the cards, these on Slices, the same
// numbers and words ("+83% on 4 ±46% ↗ leaning ahead"). The names made one at read time only, by the feed's `heads` tables
// (fm.track_record.heads_feed): a league's code (EL), our stat key (tov), a capital letter.
export function sameName(H, sport, dim, v) {
  if (v == null) return v;
  const s = String(v);
  const stat = (x) => { const k = x.trim().toLowerCase(); return (H && H.stat && H.stat[k]) || k; };
  if (dim === 'comp') return ((H && H.comp && H.comp[sport]) || {})[s] || s;
  if (dim === 'stat') return stat(s);
  if (dim === 'statSide') { const m = /^(.*) (over|under)$/.exec(s); return m ? `${stat(m[1])} ${m[2]}` : stat(s); }
  return s;
}
// fm.track_record.single: a single line, not a bet builder, double or treble by its stat or its kind (the real-money plan's doubles out)
export const isSingle = (r) => !/builder/i.test(String((r && r.stat) || '')) && !/builder|double|treble/i.test(String((r && r.kind) || ''));
const RD = { ahead: '▲ ahead', 'leaning ahead': '↗ leaning ahead', 'too early': '· too early', 'too few': '· too few', 'leaning behind': '↘ leaning behind', behind: '▼ behind' };
const whole = (v) => Math.floor(v * 100 + 0.5 + 1e-9);                   // fm.track_record.points: whole points, half up
const half = (x) => { const f = Math.floor(x); const d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1); };   // Python's round()
export const pyPct = (v) => { const w = whole(v); return `${w < 0 ? '-' : '+'}${Math.abs(w)}%`; };   // fm.player_record.pct: "+83%", "-42%", "+0%"
// fm.track_record.Records.number and band at level stakes on the settled rows (won or lost, a price and a stake): n, won, the return, the
// band (the wider of bet by bet and the matches' own spread) and its reading
export function headFigure(rows) {
  const done = rows.filter((r) => r.settled && isNum(r.stake) && isNum(r.price));
  const n = done.length;
  if (!n) return { n: 0, won: 0, ret: null, luck: null, word: 'too few' };
  const lv = done.map((r) => ({ id: r.id, day: r.day, match: r.match, game: r.game, profit: r.w * r.price - 1, stake: 1 }));
  const ret = sum(lv, (r) => r.profit) / n;
  const bet = Math.sqrt(Math.max(0, sum(done, (r) => r.price - 1))) / n;
  const spread = matchSpread(lv, ret, n);
  const luck = Math.max(bet, isNum(spread) ? spread : 0) || null;
  return { n, won: sum(done, (r) => r.w), ret, luck, word: verdict(ret, luck, n).word };
}
// one slice's return, luck and reading at equal stakes, headFigure's number on its own bets: x is a group's or agg's row with its `rows`
// (the user, 27 Dec 2026: Slices' table at 11:48, Results' and All sports' at 12:12). Staked, profit and the rest stay as staked, and the
// return as staked stays beside it as `retStaked` (the Orchestrator, 28 Dec 2026 11:17)
export function atLevel(x) {
  const h = headFigure(x.rows || []), v = verdict(h.ret, h.luck, h.n);
  // "ahead, one match N%" on these same equal stakes (Checks, 27 Dec 2026): the staked row's share is another number, and a small
  // stake on a long price that won hides there
  const even = (x.rows || []).filter((r) => r.settled && isNum(r.stake) && isNum(r.price)).map((r) => ({ ...r, stake: 1, profit: r.w * r.price - 1 }));
  const one = v.word === 'ahead' ? biggestShare(even, h.ret * h.n) : null;
  if (isNum(one) && one >= ONE_MATCH) v.word = `ahead, one match ${Math.round(one * 100)}%`;
  return { ...x, n: h.n, ret: h.ret, retStaked: x.ret, luck: h.luck, verdict: v.word, more: v.more, z: v.z };   // n: the bets the return is on (nit c, 17 Dec 2026)
}
// Records.said with its luck words: "+83% on 4 ±46% ↗ leaning ahead", "none settled"
export const headWords = (f) => (f && f.n && isNum(f.ret) ? `${pyPct(f.ret)} on ${f.n}${f.luck ? ` ±${half(f.luck * 100)}%` : ''} ${RD[f.word] || ''}`.trimEnd() : 'none settled');
// Heads.beside's gap: "-125 pts v paper", the two returns as shown, in whole points
export const gapWords = (f, paper) => (paper && paper.n && isNum(paper.ret) ? `${(() => { const g = whole(f.ret) - whole(paper.ret); return `${g < 0 ? '-' : '+'}${Math.abs(g)}`; })()} pts v paper` : 'no paper pick settled in it');

// --------------------------------------------------------------------------------------------- time series

export function byDay(rows) {
  const m = new Map();
  for (const r of rows) if (r.day) { if (!m.has(r.day)) m.set(r.day, []); m.get(r.day).push(r); }
  return [...m.keys()].sort().map((d) => ({ day: d, ...agg(m.get(d)) }));
}

export function byPeriod(rows, period) {
  const key = period === 'week' ? (r) => r.week : period === 'month' ? (r) => (r.day ? r.day.slice(0, 7) : null) : (r) => r.day;
  const m = new Map();
  for (const r of rows) { const k = key(r); if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return [...m.keys()].sort().map((k) => ({ key: k, ...agg(m.get(k)) }));
}

// the running profit of the settled bets, in kick-off order, with the fall from the highest point so far
export function running(rows) {
  const done = rows.filter((r) => r.settled && isNum(r.profit)).sort((a, b) => (a.kickAt?.getTime() || 0) - (b.kickAt?.getTime() || 0) || (a.day || '').localeCompare(b.day || ''));
  let total = 0, peak = 0, staked = 0, worst = 0;
  const pts = done.map((r) => {
    total += r.profit; staked += r.stake || 0; peak = Math.max(peak, total);
    worst = Math.min(worst, total - peak);
    return { t: r.kickAt ? r.kickAt.getTime() : null, day: r.day, total, dd: total - peak, staked, r };
  });
  return { pts, maxDD: worst, peak, now: total, ddNow: total - peak };
}

export function streak(days) {
  let cur = 0, sign = 0, best = 0, worst = 0, run = 0, runSign = 0;
  for (const d of days) {
    if (!d.n) continue;
    const s = d.profit > 0 ? 1 : d.profit < 0 ? -1 : 0;
    if (s === runSign && s !== 0) run++; else { run = s ? 1 : 0; runSign = s; }
    if (runSign > 0) best = Math.max(best, run);
    if (runSign < 0) worst = Math.max(worst, run);
    cur = run; sign = runSign;
  }
  return { current: cur, sign, best, worst };
}

// --------------------------------------------------------------------------------------------- the model

export const CAL_BINS = [[0, 0.35], [0.35, 0.45], [0.45, 0.55], [0.55, 0.65], [0.65, 0.75], [0.75, 1.01]];
export function calibration(rows) {
  const done = rows.filter((r) => r.settled && isNum(r.ours));
  return CAL_BINS.map(([lo, hi]) => {
    const g = done.filter((r) => r.ours >= lo && r.ours < hi);
    const w = g.filter((r) => r.w).length;
    return { lo, hi, n: g.length, said: mean(g, (r) => r.ours), won: g.length ? w / g.length : null, needed: mean(g, (r) => r.needs ?? 1 / r.price), ci: wilson(w, g.length) };
  });
}

// how much of the distance from the bookmaker's number to ours showed up in the counts (scripts/ledger.py shown_up)
export function shownUp(rows) {
  let gg = 0, gt = 0;
  const pairs = [];
  for (const r of rows) {
    if (!r.settled || !isNum(r.expected) || !isNum(r.theirs) || !isNum(r.swing) || !r.swing) continue;
    const got = parseFloat(r.actual);
    if (!Number.isFinite(got)) continue;
    const gap = (r.expected - r.theirs) / r.swing, x = (got - r.theirs) / r.swing;
    if (!gap) continue;
    gg += gap * gap; gt += gap * x; pairs.push([gap, x]);
  }
  if (pairs.length < 2) return { share: null, se: null, n: pairs.length };
  const share = gt / gg;
  const resid = sum(pairs, ([g, x]) => (x - share * g) ** 2);
  return { share, se: Math.sqrt(resid / (pairs.length - 1) / gg), n: pairs.length };
}

// each settled stat pick as a point: across, how far past the line we put our number; up, how far past the line it came
export function afterPoints(rows) {
  const out = [];
  for (const r of rows) {
    if (!r.settled || !isNum(r.expected) || !isNum(r.line) || !isNum(r.by) || !isNum(r.swing) || !r.swing) continue;
    const ours = r.side === 'over' ? r.expected - r.line : r.line - r.expected;
    out.push({ x: ours / r.swing, y: r.by / r.swing, r });
  }
  return out;
}

export { dowOf };
