// The page's state: which tab, sport, set of bets, time range, filters and slice. Kept in the link (so a view can be
// shared or bookmarked) and remembered on this phone. Every tap that opens another view goes through go().

import { load, save } from './util.js';
import { LIVE_SETS } from './metrics.js';

// each tab's goal: one line on its top, what the tab is for (the user, 7 Nov 2026: "each tab should have clear goal")
export const TABS = [
  { id: 'today', label: 'Today', goal: 'What to bet now' },
  { id: 'results', label: 'Results', goal: 'Is each lane working' },
  { id: 'trends', label: 'Trends', goal: 'What is getting better or worse' },
  { id: 'slices', label: 'Slices', goal: 'Where the profit comes from' },
  { id: 'model', label: 'Model', goal: 'Are our chances right' },
  { id: 'lines', label: 'Lines', goal: 'Who prices best' },
  { id: 'money', label: 'Money', goal: 'Your real money, and what waits on you' },
  { id: 'fun', label: 'Fun', goal: 'Goals and fun parlays, never picks' },             // the goals and fun parlays, each leg with its reasons (20 Oct 2026, the user's ask)
  { id: 'ideas', label: 'Ideas', goal: 'What is being tested, and what to decide' },
];

// the sets of bets (ledger/TRACKING.md); each is its own record, never added to another
// H534 (the user's answers 11 Dec 2026 08:29 and 08:38, DECISIONS dc656724 and 60c49a6c): KEEP the watched player lines' learned overlay
// (H407's, scripts/board.py basket_learned: the propswatched set only) and MARK it. H534 run 1 (40744b19, scripts/experiments/h534/run1.txt),
// the board's weight per stat x way at 10%+: 380 picks, +15.4% promised, +4.0% ±5.2% came back (whole on the board, the user's 10:01).
export const H534_SETS = new Set(['propswatched']);
export const H534_NOTE = 'These player lines’ overlays have come back at about a quarter of what they promised: +15% promised v +4% ±5% on 380 picks at 10%+ (H534)';
export const h534For = (set) => (H534_SETS.has(set) ? H534_NOTE : '');

export const SETS = {
  football: [
    { id: 'paper', label: 'Paper account', note: 'The headline: each selection once a match day, at its largest stake shown.' },
    { id: 'first', label: 'First shown', note: 'The same selections as the first run showed them: what acting on the first message got.' },
    { id: 'last', label: 'Last shown', note: 'As the last run before kick-off had them: what waiting got.' },
    { id: 'placeable', label: 'As placeable', note: 'The real-money plan after the day cap and the bookmakers’ caps, part by part, at the amounts it would place.' },
    { id: 'kept', label: 'Kept back', note: 'Lines the rule passes but does not send (10% to 20% above the price, or a third pick in a match), staked on paper.' },
    { id: 'newteam', label: 'New team', note: 'Lines in a match where a side has under 20 matches in the data: no pick is sent there, so these go through the same bars and are staked on paper, settled apart (H77). Never sent, never in the headline or the real-money plan.' },
    { id: 'live', label: 'Live tests', note: 'Live alerts and half-time tests, on paper, at their own stakes (tests at one unit): each line once, as first logged.' },
    { id: 'liveall', label: 'Every live source', note: 'Each live source on its own (sent alerts, half-time tests, held lines): one line can show two or three times. For comparing the sources: never added up as a record.' },
    { id: 'liveblend', label: 'Live: the blend 🧪', note: '🧪 unproven: your call. The in-play lines judged on the blend’s chance (Live’s fm/live_blend.py, from 31 Oct 2026) instead of our model’s: each line once, as first logged, at one unit. Half-time lines stay on our model and are not here.' },
    // Live's two sets of 31 Oct 2026, each its own record beside the live tests, never added to them
    { id: 'htsent', label: 'Half time: tests sent, to 25 Dec', note: 'Closed. The half-time tests sent to the BB Picks chat as “unproven: your call” from 31 Oct until your choice of 25 Dec 2026 (calm games, five minutes into the break), each line once as first logged, at one unit. The tests since then: “Half time: paper”.' },
    // H455 package 1b (30 Nov 2026, the user's GO): the half-time tests on a view already bet before the game, their own record
    { id: 'htsame', label: 'Half time: same view sent, to 25 Dec', note: 'Closed. Half-time tests on a view you already held before the game (a pick or a before-alert), sent to the BB Picks chat as “unproven: your call” from 30 Nov until your choice of 25 Dec 2026: their own record, each line once as first logged, at one unit; never added to the tests sent. Since then: “Half time: same view, paper”.' },
    // the user's choice of 25 Dec 2026 (10:27 UK): both go out as paper, no stake, and are their own two records from then on
    { id: 'htpaper', label: 'Half time: paper 📄', note: '📄 Paper, no stake. The half-time tests sent to the BB Picks chat since your choice of 25 Dec 2026 (calm games, five minutes into the break, 15%+ on our chance), each line once as first logged, at one unit; never added to the tests sent before.' },
    { id: 'htpapersame', label: 'Half time: same view, paper 📄', note: '📄 Paper, no stake. Half-time tests since your choice of 25 Dec 2026 on a view you already hold before the game (a pick or a before-alert), marked “Same view”: their own record, each line once as first logged, at one unit; never added to the other half-time tests.' },
    { id: 'liveunder', label: 'In play: fouls unders under the entry', note: 'Calm in-play fouls unders between the blend’s 10% and the 35% entry (Live’s alerts.PAPER_LOW, from 31 Oct 2026): never sent, on paper, each line once as first logged, at one unit; re-judged at the two-week re-measure.' },
    { id: 'htextra', label: 'Half time: new leagues (paper)', note: 'The extra leagues read at the break (Live’s live.EXTRA_HT, the user’s yes of 1 Nov 2026: ESPN for the live half-time state only, our pre-game numbers from the extra leagues’ model, Superbet’s live lines): every test that passes the rules held on paper, never sent, each line once as first logged, at one unit. Its own record, never in the six leagues’ live record.' },
    // Rest’s level picks (scripts/level_send.py, the user’s choices of 31 Oct 2026): sent and paper apart, at level stakes of 1
    { id: 'level', label: 'Level picks: sent 🧪', note: '🧪 unproven: your call. Rest’s level picks (our chance without the relative test, from 31 Oct 2026) sent to the BB Picks chat, Serie A fouls unders so far: at level stakes of 1 here. From the 13:00 run of 31 Oct the Serie A fouls unders are also in the real-money plan at half stake (their amounts on Today).' },
    { id: 'levelpaper', label: 'Level picks: paper', note: 'The level picks kept on paper (La Liga fouls unders, the EPL’s fouls, on target, corners and offsides cells): at level stakes of 1, beside the sent ones, never added to them.' },
    { id: 'sharpagrees', label: '🎯 Sharp agrees', note: 'The paper account’s picks the stat’s sharp bookmaker agrees with (it hangs its main line a whole line our way or prices our side higher; Rest’s columns from 31 Oct 2026, the user’s choice): unproven, out of the 1-3 score, its own record beside the paper account, never added to it.' },
    // the national teams (the internationals of 12-17 Nov 2026, the user's key workstream of 7 Nov): sent and paper apart, a unit each
    // in the tiers' order (the orchestrator's ask, 9 Nov 22:14): real, £1 learning, paper
    { id: 'intl', label: 'National teams: real 🧪', note: '🧪 real money, your call. Rest’s national-team picks sent for real (from 12 Nov 2026): £1-£10 by the real overlay (our chance halfway to the book’s) on fouls, shots and offsides at 20%+ (offsides at half; throw-ins and tackles once BSD’s settle check passes). Here at level stakes of 1, judged by match. Never added to another set.' },
    { id: 'intllearn', label: 'National teams: £1 learning', note: '🧪 £1 learning. The national-team lines sent at £1 to learn from (H201, from 12 Nov 2026): the focus stats first (fouls, shots, throw-ins, tackles, offsides), then lower confidence (on target, corners, goal kicks); lines 10-20% over the price, a real overlay of 0 or below, and counts not yet sent for real; at most 20 a day. Their own record, never added to another set.' },
    { id: 'intlpaper', label: 'National teams: paper', note: '📄 paper. The national-team lines kept on paper: the ones you hold (“held: ” and your reason), and the rest under the bar, priced outside 1.40-3.50 or read too long ago. Level stakes of 1, beside the sent ones, never added to them.' },
    // Rest's national-team builders (logs/intl_bb.csv, 305d4ff2; its lane row intl_bb; board.py auto_builder reads it, 10 Nov 2026)
    { id: 'intlbb', label: 'National teams: builders', note: '🧩 yours to place: nothing is staked for you. Rest’s national-team builders (from 12 Nov 2026): two or three legs our model backs at Stoiximan on the focus counts (fouls, shots, throw-ins, tackles, offsides), Stoiximan’s boost where it applies; shown at +20% on our chance at the boosted price, two a match. Each one bet at £1 level on the boosted price, won when every leg won; never added to another set.' },
    // Live's line-up sends (logs/lineup_sent.csv; its lane row lineup; board.py auto_lineup reads it, 12 Nov 2026): the set from day one,
    // empty until the sends are switched on (PA's read of the shadow log and the user's go)
    { id: 'lineupsent', label: 'Line-up picks sent', note: 'Fouls picks sent about 50 minutes before kick-off once the starting elevens are known, at half stake ("line-up pick, unproven"), from the clubs’ return. Each view once at its first send, £1 level; the amount sent is in each reason. Empty until the sends are switched on.' },
    { id: 'priceband', label: 'Priced 3.00-3.50 (paper)', note: 'Rest’s lines priced 3.00 to 3.50 that clear the day’s bars (from 31 Oct 2026): never sent, logged each run and settled on paper at one unit; re-judged at the 14 Nov re-measure.' },
    { id: 'every', label: 'Every showing', note: 'Every pick as every run showed it. For cuts and price moves only: never added up as a record.' },
    // the extra leagues on paper (30 Oct 2026, the user's "add all of them to the dashboard"): untested leagues, never in the headline
    { id: 'more', label: 'Extra leagues (paper)', note: 'Rest’s picks in leagues our model has not been tested in, as sent (a line sent then withdrawn left out): level stakes of 1, each line once as first shown. Untested leagues, paper: never in the headline, never added to another set.' },
    { id: 'moreall', label: 'Extra leagues, every line', note: 'Every line on the extra leagues’ 10%+ list, sent or not, at level stakes of 1: beside the sent record, never added to it.' },
    // each lane its own record (6 Nov 2026, the user's "all picks logged correctly in dashboard", PA's audit): the lanes that had a
    // line in "How our best bets are doing" only, now sets with every cut and the luck band
    { id: 'h123', label: 'In play: fouls unders sent 🧪 (H123)', note: 'Fouls unders at Superbet’s main line in calm games of the six leagues and the European cups (scripts/inplay_unders.py, from 5 Nov 2026): our chance 20%+ over the price, in play until 7 Nov, at half time only since. 💷 The team lines are real money since 7 Nov; the match line is 📄 paper. Here each line as sent, at one unit: its own record. Held lines are never sent and not here.' },
    { id: 'h127', label: 'In play: throw-ins unders sent 🧪 (H127)', note: 'Throw-ins unders in play at Superbet’s main line (scripts/inplay_unders.py), sent from 5 to 7 Nov 2026, four of them in real money; none since. Each line as sent, at one unit: its own record, apart from H123.' },
    { id: 'parlaystyle', label: 'Parlay suggestions (paper) 📄', note: '📄 paper, your call. Today’s per-book parlay ideas of 2-6 legs from the strong cells (fm/pf.py, from 9 Nov 2026): each size, day and book at its last showing before its first leg’s kick-off, a level £10 a ticket, settled leg by leg from the record. The luck band runs by day (a day’s tickets share their legs). One per stat keeps each size’s best book a day; All picks shows every book. Never a pick, never in the paper account.' },
    { id: 'eutest', label: 'Europe test (real money)', note: 'The European unders test in real money (scripts/europe_money_test.py, from 4 Nov 2026): Stoiximan’s throw-ins and goal kicks unders, £20 a pick, the best three a day; its own stakes and its own record.' },
    { id: 'middles', label: 'Sure middles (real money) 💶', note: 'Live’s sure middles (scripts/sure_middles.py, from 5 Nov 2026): an over at one book and an under at a higher line at another, about £20 split; the pair counts as one bet at both legs’ stakes, its price the case where both win.' },
    { id: 'bookgaps', label: 'Books disagree (paper) 📄', note: '📄 paper. Where the books’ main lines sit far apart (Live’s scripts/book_gaps_football.py): the value side, or the middle when it is unclear who is wrong, at the stakes suggested; settled from Live’s logs/book_gaps_settled.csv, open until then.' },
    { id: 'cups', label: 'Domestic cups (paper)', note: 'H464: the cup view’s flagged lines (our number 20%+ over the price, 1.50-3.00, the best line of a tie’s stat and side) at their last reading before kick-off, one unit each, settled on 90 minutes; the backfill (a tie before 3 Dec 2026) apart from what is logged since (Kind). Never the paper account’s.' },
    { id: 'lane2', label: 'Paper lane 2: live offsides overs (H156) 📋', note: '📋 paper, never sent. Live’s in-play offsides overs (H156, logs/live_variety_paper.csv), club matches, each pick once at Superbet’s over price, one unit each. On Today as display only (DECISIONS 5c09448d, 4 Dec 2026).' },
    { id: 'lane3', label: 'Paper lane 3: live shots, on target, corners overs (H158) 📋', note: '📋 paper, never sent. Live’s in-play shots, shots on target and corners OVERS (H158, logs/live_variety_paper.csv), club matches, each pick once at Superbet’s over price, one unit each. Late prices, not a bet: the price is a median 1.5 minutes older than the count beside it. Off Today since 28 Dec 2026; the record goes on here.' },
    { id: 'lane4', label: 'Paper lane 4: Betsson picks (H69) 📋', note: '📋 paper, never sent. H69’s football picks routed to Betsson as an equal bookmaker (scripts/betsson_paper.py, from 23 Oct 2026): Betsson’s line 20%+ over its price at 1.50-3.00, where it beats the pick sent or where none was sent; each selection once at its first showing, settled on the match table, at its paper stake (ledger/betsson_paper.md). On Today as paper lane 4 from 4 Dec 2026; never in a real-money plan.' },
  ],
  // every sport's own sets, from what its logs hold (30 Oct 2026, the user's "all sports the same, ready for the NHL")
  basketball: [
    { id: 'paper', label: 'Shown picks', note: 'EuroLeague picks shown (10% or more, not against this season), each once as first shown.' },
    { id: 'kept', label: 'Kept back', note: 'Picks under the 10% bar or against this season’s trend, staked on paper.' },
    { id: 'leaguepaper', label: 'Greek league and ACB: shown 📄', note: '📄 paper. The Greek league’s and the ACB’s picks shown (10% or more, not against this season; scripts/basket_gbl_picks.py), each view once, settled on their box scores; the league cut splits them. Their own record: never in the EuroLeague’s sets nor in the stake test’s sample (H416, 27 Nov 2026).' },
    { id: 'leaguekept', label: 'Greek league and ACB: kept back 📄', note: '📄 paper. The Greek league’s and the ACB’s picks kept back (under 10%, against this season or in a game not chosen: the control), settled on their box scores; their own record (H416).' },
    { id: 'cuptests', label: 'Europe cups’ tests (paper) 📄', note: '📄 paper. The EuroCup’s and the Champions League’s test picks (scripts/basket_gbl_picks.py EC / BCL), each view once, settled on their box scores: their own record, never added to another set (H416).' },
    { id: 'nba', label: 'NBA paper', note: 'The NBA’s main lines where we stood 10% or more over Superbet’s price, each game’s last reading before tip-off, at level stakes of £10: the NBA card’s paper record. Never sent; re-tested at about 200 games.' },
    { id: 'sent', label: 'Sent 🧪', note: '🧪 unproven: your call. The team counts sent to the BB Picks chat since 31 Oct (scripts/basket_send.py: the Greek league and the ACB, 10%+ on our careful chance at 1.50 to 3.00, two a game, points never, twos made held), at one unit each, settled on the leagues’ box scores. Its own record, never added to another.' },
    { id: 'astlane', label: 'European assists at the lane’s rule (paper)', note: 'Every book’s main team and match assists line in the EuroLeague, the Greek league and the ACB, 10%+ on ours at 1.50-3.00 (Rest’s logs/basket_assists_lane_bets.csv, the record the focus line reads): one unit a line, on paper. The sends are “Sent 🧪”; never add the two.' },
    { id: 'propswatched', label: 'Player lines watched (paper) 📄', note: '📄 paper. Every watched player line at Superbet (Rest’s logs/basket_props_watched.csv): a player and game once at his best edge, 5%+, 1.50-3.00, one unit. No player line is sent (H31). Cut it by “Overlay shown” for the edge bands, by League for the NBA against Europe.' },
    { id: 'propswatcheda', label: 'Player lines, H253 A shrunk (paper) 📄', note: '📄 paper. H253 A beside the watched player lines (the user’s yes, 15 Nov 2026: side by side, not instead): the same rule on our chance shrunk toward Superbet’s, w per competition, tip-offs from 15 Nov (logs/basket_props_watched_a.csv). Compared with the watched set on profit and ROI around 15 Dec. No player line is sent (H31).' },
    { id: 'h143', label: 'H143: player picks at our 30%+ gap (forward test) 📄', note: '📄 paper. H143 forward-tests the watched player lines where our gap to Superbet is 30%+ (frozen 36eaa52), from tip-offs on the UK day of 7 Nov 2026, judged by competition with the NBA apart from Europe; it goes to you at 100 forward lines a group.' },
    { id: 'lane7', label: 'Paper lane 7: ACB team-count tests 📋', note: '📋 paper, never sent. The ACB’s early-season team-count tests (scripts/basket_gbl_picks.py ACB, 17-25 Oct 2026): what would have been picked before both clubs were six games into the season, 10%+ on ours, not against this season; each once as first shown, settled in ledger/basket_acb.md, at its paper stake. On Today as paper lane 7 from 4 Dec 2026.' },
    { id: 'lane8', label: 'Paper lane 8: player assists overs, team agrees (H484) 📋', note: '📋 paper, never sent. H484 (frozen 4 Dec 2026): a EuroLeague player assists over 10%+ on ours (the watched player lines) whose team’s own assists line leans over by 0.05 or more at its last reading before tip-off; forward from the 4 Dec tip-offs, one unit, settled on the box scores; beside it the in-sample baseline, 22 bets +21% ±21%. Judged again at 30 forward settled picks.' },
    { id: 'h250', label: 'H250: player unders at our 10%+ (paper) 📄', note: '📄 paper. H250 logs every basketball player UNDER at Superbet, Stoiximan or Pamestoixima where our chance beats the price by 10%+ (1.50-3.00; one a player, game and count; EuroLeague, Greek league, ACB), from tip-offs on 15 Nov 2026 (the user’s yes of 14 Nov); never sent; first look at 100 forward bets, judged at 300.' },
    { id: 'unders', label: 'Player unders 💷 (real)', note: '💷 real money. H250’s player unders sent to the BB Picks chat on the full league rules (the user’s yes of 16 Nov 2026; scripts/basket_unders_send.py): our chance 20%+ over the price at 1.50-3.00, two a game counting the team counts, quarter Kelly halved while unproven, each with the lowest price that still clears 20%; one unit each, settled on the box scores, a player who did not play void. Its own record, never added to H250’s paper set or another.' },
    { id: 'nbaprops', label: 'NBA props 💷 (real)', note: '💷 real money, half stake while unproven. The NBA December prop cells sent to the BB Picks chat (DECISIONS c75cea2a, 70150738, df88edf7; scripts/nba_props_send.py): one unit each here, settled on the box scores, a player who did not play void. Its own record, never added to the watched props or another set. Empty until the sender’s first real send.' },
    { id: 'nbaanchor', label: 'NBA anchored', note: 'The anchored number’s paper picks (our points moved most of the way to the betting market’s, from 29 Oct; ended on 28 Dec 2026, H708), at level stakes of £10. Never sent.' },
  ],
  tennis: [
    { id: 'paper', label: 'Paper picks', note: 'ATP and WTA picks, each selection once as first shown.' },
    { id: 'aces', label: 'Aces test', note: 'The aces real-money test (from 20 Oct: 20 a pick, at most 100 a day from 1 Nov, 10 and 50 before; paused at −300), at its own stakes.' },
    { id: 'dftest', label: 'DF unders test', note: 'The double-fault unders real-money test at Superbet (from 30 Oct: 10%+ on our chance; 20 a pick and 100 a day from 31 Oct, 10 and 50 before; paused at −100), at its own stakes; a pick joins on our chance, paper stake or not.' },
    { id: 'lengthagrees', label: '📏 Length agrees', note: 'The paper picks on aces and double faults where the books’ games length moved our chance further to the pick’s side (Rest’s column from 31 Oct 2026): its own record beside the paper picks, never added to them; re-measured about 14 Nov.' },
    { id: 'playeraces', label: 'Player aces (paper) 📄', note: '📄 Paper, no stake (your choice of 25 Dec 2026; 🧪 unproven before). Each player’s aces, ATP overs at Superbet (Live’s scripts/tennis_player_aces.py: 10%+ on the aces model, 1.40 to 3.50, a player once a match), one list a day to the BB Picks chat and later finds recorded only, at one unit each, settled with the tennis record. Never the aces real-money test.' },
    { id: 'livetracked', label: 'Live tracked, not sent 📄', note: '📄 From 6 Nov 2026 live tennis sends nothing (the user’s answer, DECISIONS 9590d17; our number is worse than Superbet’s on 58,868 lines, H138): every suggestion that would have gone out under the old rule (20%+, 1.40-3.50, games lines, a calm reading, one a match, five a day) is tracked here at one unit, Live’s logs/tennis_live_tracked.csv.' },
    { id: 'livesent', label: 'Live sent (📄 paper from 6 Nov)', note: '📄 From 6 Nov 2026 live tennis is paper: tracked to learn, no stake (the user’s choice A, Live’s e05abc0); 🧪 unproven before. The in-play suggestions sent to the BB Picks chat since 31 Oct (Live’s scripts/tennis_live_alerts.py, 20%+ on our number), at one unit each: games settle on the final sets, aces and double faults once a count is read. Its own record, never added to another.' },
    { id: 'middles', label: 'Sure middles (real money) 💶', note: 'Live’s tennis sure middles (scripts/sure_middles.py, from 5 Nov 2026): the pair one bet at both legs’ stakes, its price the case where both win; its own record.' },
    { id: 'bookgaps', label: 'Books disagree (paper) 📄', note: '📄 paper. Where the books’ aces or games lines sit far apart (Live’s scripts/book_gaps.py): the value side, or the middle, at the stakes suggested; settled from Live’s logs/book_gaps_settled.csv, open until then.' },
    { id: 'kept', label: 'Held apart', note: 'Picks held apart, never sent (men’s indoor aces unders, the user’s choice of 19 Oct), staked on paper.' },
    { id: 'lane5', label: 'Paper lane 5: follow Superbet on aces 📋', note: '📋 paper, never sent. Tennis aces lines where a book you can use sits away from Superbet’s number: Superbet’s side followed (logs/tennis_follow_paper.csv, the books you can use only), each line once at its first logging, one unit, settled as logged. On Today as paper lane 5 from 4 Dec 2026.' },
  ],
  nhl: [
    { id: 'paper', label: 'Paper picks', note: 'The NHL pilot (from 29 Oct), on paper only: nothing is sent or placed.' },
    { id: 'unproven', label: 'Sent 🧪', note: '🧪 unproven: your call. The NHL picks sent to the BB Picks chat since 31 Oct (scripts/nhl_picks.py: shots on goal 20%+ above the price where our chance was right on unseen games), at one unit each: their own record, never added to another.' },
    { id: 'held', label: 'Held on paper 📄', note: '📄 paper. The NHL picks held, never sent: from the 16:15 pass of 6 Nov 2026 every player pick (your answer, DECISIONS 9590d17: the 20%+ player sends were −20% on 45), and before it the unders over 30% (a gap that big has been our miss). One unit each, settled as the sent ones; never added to “Sent”.' },
    { id: 'h140', label: 'H140: player unders at 10-20% (forward test) 📄', note: '📄 paper. H140 forward-tests the 10-20% player unders band from the NHL game day of 7 Nov 2026 (+14.4% ±5.6% by game on 154 past lines, picked as the best of 6 cells after seeing them, so only new lines count): a player and game once, the under at its price, one unit. It comes back at about 100 new settled lines.' },
  ],
  nfl: [
    { id: 'paper', label: 'Paper picks 📄', note: '📄 paper. H433 (from 28 Nov 2026): the NFL’s player props, passing, rushing and receiving yards and receptions at Kambi and bet365, our v0 against the books’ de-margined chance (scripts/experiments/h433/SPEC.md), 20%+ above the price, half Kelly on paper, settled from nflverse’s weekly stats. Never sent or placed: its own record.' },
  ],
  ncaaf: [
    { id: 'paper', label: 'Paper picks 📄', note: '📄 paper. H437 (from 28 Nov 2026): NCAA football player props, H433’s v0 on the college lines Kambi and bet365 post, ESPN’s box scores of the two teams’ seasons as its data (scripts/ncaaf.py), 20%+ above the price, half Kelly on paper. Never sent or placed: its own record, never added to the NFL’s.' },
  ],
  // American football (the user, 29 Nov 2026 11:05: "merge in dashboard view nfl and ncaaf"): the NFL and the NCAAF seen as one sport,
  // each league's record its own set underneath (`of`: the sport and set its rows are), never added together
  amfootball: [
    { id: 'nfl-paper', of: { sport: 'nfl', set: 'paper' }, label: 'NFL paper picks 📄', note: '📄 paper, the NFL (H433, from 28 Nov 2026): passing, rushing and receiving yards and receptions at Kambi and bet365, our v0 against the books’ de-margined chance, 20%+ above the price, half Kelly on paper, settled from nflverse. Never sent or placed: its own record, never added to the NCAAF’s.' },
    { id: 'ncaaf-paper', of: { sport: 'ncaaf', set: 'paper' }, label: 'NCAAF paper picks 📄', note: '📄 paper, the NCAAF (H437, from 28 Nov 2026): college player yards and receptions at Kambi and bet365, H433’s v0 on ESPN’s box scores, 20%+ above the price, half Kelly on paper. Never sent or placed: its own record, never added to the NFL’s.' },
  ],
};

// sets that hold the same selection more than once by design: shown for cuts, never added up as a record
export const NEVER_SUMMED = new Set(['every', 'liveall']);

// The three groups (the user's SIMPLIFY, 6-7 Dec 2026: DECISIONS 6a95eb06 and 13b3c35c; the map D:/football_work/_diag/unify/
// SIMPLIFY_MAP.md rev 2, Checks' 08:22-08:26): every set of bets is Real (sent with a money stake), Paper (shown or logged, never
// staked) or Kept back (held by a rule); the set's own name stays as its tag. A view or filter (`views`) repeats picks of its home:
// a tag under that home, never in its group's record. So is a set that holds no pick of ours: the NHL's middles, two legs a bet with no
// overlay on either (the user, 31 Dec 2026). This table is the one source of a set's group (tests/js/homes.test.mjs:
// every set on the board has exactly one; fm/lanes.json's `real` agrees with it). The board feed's `set` values never change
// (fm/proven.py keys on them, Checks' C2): a group is a view of the sets, nothing is renamed.
export const HOME_IDS = ['real', 'paper', 'kept'];
export const HOME_LABEL = { real: 'Real 💷', paper: 'Paper 📄', kept: 'Kept back' };
const HOME = (real, paper, kept, views = {}) => ({ real, paper, kept, views });
export const HOMES = {
  football: HOME(['paper', 'gapsingles', 'level', 'intl', 'intllearn', 'h123', 'eutest', 'middles'],
    ['live', 'liveblend', 'htsent', 'htsame', 'htpaper', 'htpapersame', 'htextra', 'h127', 'h156', 'h157', 'h158', 'h160', 'h161', 'h161s', 'h162', 'h166', 'h166v',
      'lane2', 'lane3', 'h254l3', 'h254l3old', 'more', 'moreall', 'lane4', 'cups', 'bookgaps', 'parlaystyle', 'intlbb', 'lineupsent',
      'cornerspaper',                                             // the leagues' corners on paper (the user's yes, 25 Dec 2026)
      'europaper',                                                // Europe's other stats on paper (the user's option 1, 7 Dec 2026)
      'promote'],                                                 // H522's Promotion watch, paper (b8c7eb5c; the user's yes 7 Dec 2026)
    ['kept', 'newteam', 'priceband', 'levelpaper', 'liveunder', 'intlpaper'],
    { first: 'real', last: 'real', every: 'real', placeable: 'real', sharpagrees: 'real', liveall: 'paper' }),
  basketball: HOME(['sent', 'unders', 'nbaprops'],
    ['paper', 'leaguepaper', 'cuptests', 'astlane', 'propswatched', 'propswatcheda', 'h250', 'lane7', 'lane8', 'cupunders', 'nba', 'nbaanchor', 'bookgaps', 'promote'],   // promote: H522 (b8c7eb5c)
    ['kept', 'leaguekept'], { h143: 'paper' }),
  tennis: HOME(['aces', 'dftest', 'middles'], ['paper', 'playeraces', 'livetracked', 'livesent', 'lane5', 'kambiaces', 'bookgaps', 'h698aces', 'h698df'], ['kept'],
    { lengthagrees: 'paper' }),
  nhl: HOME(['unproven'], ['paper', 'h140', 'nhlgaps'], ['held'], { nhlmid: 'paper' }),
  nfl: HOME([], ['paper'], []),
  ncaaf: HOME([], ['paper'], []),
};
// the ONE number (the user, 15 Dec 2026 11:41-11:42, DECISIONS 9755fafa; fm/track_record.py MAIN_SET and NO_SENT, held equal by
// tests/test_one_number.py): a sport's one record is its main set (football's paper account, every other sport's All Paper group), and
// beside it only the picks sent to you (the sport's Real group; none for football, whose paper account is the picks sent)
export const ONE_MAIN = { football: 'paper' };
export const ONE_NO_SENT = ['football'];
export const mainSetOf = (sp) => ONE_MAIN[sp] || 'g-paper';
export const sentSetOf = (sp) => (ONE_NO_SENT.includes(sp) ? null : 'g-real');
const LANE_HOME = {};          // a lane the table has not yet (fm/lanes.json, data.addLaneSets): Real only with its `real` flag, else Paper
export function setLaneHomes(lanes) {
  for (const L of lanes || []) if (L && L.sport && L.set) LANE_HOME[`${L.sport}|${L.set}`] = L.real === true ? 'real' : 'paper';
}
// a set's group, 'real' | 'paper' | 'kept' (a view or filter: its home's); a set nobody placed: its lane's flag, else Paper (never Real
// by default)
export function homeOf(sport, set) {
  const h = HOMES[sport];
  if (h) {
    for (const k of HOME_IDS) if (h[k].includes(set)) return k;
    if (h.views[set]) return h.views[set];
  }
  return LANE_HOME[`${sport}|${set}`] || 'paper';
}
export const isViewSet = (sport, set) => !!(HOMES[sport] && HOMES[sport].views[set]);
export const isHomeId = (id) => typeof id === 'string' && id.startsWith('g-') && HOME_IDS.includes(id.slice(2));
// the three sizes in units by the shown overlay (the user's (3): small 10-20%, normal 20-30%, key 30%+ at ½ / 1 / 2; under 10% small,
// no overlay normal). Units on the board, never the money placed: the real stakes change only after H516 (SPEC 697720e3) and the GO
export const sizeUnits = (edge) => (typeof edge !== 'number' || !isFinite(edge) ? 1 : edge >= 0.30 ? 2 : edge >= 0.20 ? 1 : 0.5);
// a group's row at its size in units: the row's own return per pound times the size (a void 0, an open row none)
export function sized(r) {
  const u = sizeUnits(r.edge);
  const num = (x) => typeof x === 'number' && isFinite(x);
  const per = num(r.stake) && r.stake > 0 && num(r.profit) ? r.profit / r.stake : null;
  const profit = per !== null ? per * u : r.status === 'won' && num(r.price) ? u * (r.price - 1) : r.status === 'lost' ? -u : r.settled ? 0 : null;
  return { ...r, stake: u, profit, size_u: u };
}
const HOME_NOTE = {
  real: 'Every pick sent to you with a money stake, in every lane of this sport: each lane\'s own picks, the same bet in two lanes once.',
  paper: 'Every pick shown or logged and never staked: the tests and paper lanes of this sport, each bet once. Its total blends test arms (one line judged two ways, e.g. h254l3 and h254l3old, live and liveblend): read a test on its own tag.',
  kept: 'Every pick the model liked but a rule held back (under the bar, a new team, a price band, a hold), each bet once.',
};
const HOME_OUT = { 'nhl|g-paper': ' The middles between two books are left out, since a leg is no pick of ours: their own tag 👁 counts both legs.' };
export const homeDef = (sp, id) => (isHomeId(id)
  ? { id, home: id.slice(2), label: HOME_LABEL[id.slice(2)], note: `${HOME_NOTE[id.slice(2)]}${HOME_OUT[`${sp}|${id}`] || ''} Staked at the three sizes in units by the shown overlay (small ½ at 10-20%, normal 1 at 20-30%, key 2 at 30%+), not the money placed. Picks before 8 Dec are re-sorted here from their old sets; each keeps its set as a tag below.` }
  : (SETS[sp] || []).find((x) => x.id === id));
// a live set keeps its first sent in "one pick a match" (metrics.onePerMatch): the named ones, and a lane added from fm/lanes.json
// whose label says it is in play or at the break
// the record tabs' three views (S.one; the user, 9 Nov 2026: one pick per stat and match by default, one a match for how well we
// choose, all picks): the chip in the filter bar cycles them, and every figure names its view
export const VIEW = {
  stat: { chip: 'One per stat ⇄', word: 'one pick per stat and match', next: 'match' },
  match: { chip: 'One per match ⇄', word: 'one pick a match', next: 'all' },
  all: { chip: 'All picks ⇄', word: 'all picks', next: 'stat' },
};
// ONE view everywhere since 23 Nov 2026 (the user's 11:37 "all numbers must align"; the Orchestrator 12:04: the chip removed): one pick per
// stat and match, whatever a stored setting or an old link says, the same as fm/track_record.py and every bracket
export const viewOf = () => 'stat';
// the record view chip back on Results and Slices only (the user's choice (a), 07:59 27 Nov 2026 via the Orchestrator): one pick per stat
// and match stays the default and the one source; one a match and all picks only on those two tabs, labelled there "not the one source";
// Today, the brackets, Telegram and every other tab stay on viewOf's one view
export const RECORD_VIEW_TABS = new Set(['results', 'slices']);
export const recordView = (v, tab) => (!RECORD_VIEW_TABS.has(tab) ? 'stat' : v === 'all' ? 'all' : v === 'match' || v === 'one' ? 'match' : 'stat');
export const notOneSource = (vw) => (vw === 'stat' || !VIEW[vw] ? ''
  : `<p class="check warn not-one">Not the one source: ${VIEW[vw].word}. Today, the brackets and Telegram use one pick per stat and match.</p>`);

export function isLiveSet(id) {
  if (LIVE_SETS.has(id)) return true;
  const s = Object.values(SETS).flat().find((x) => x.id === id);
  return !!s && /in[- ]play|half[- ]time|\blive\b/i.test(s.label || '');
}

export const SPORTS = [
  { id: 'football', label: 'Football' },
  { id: 'basketball', label: 'Basketball' },
  { id: 'tennis', label: 'Tennis' },
  { id: 'nhl', label: 'NHL', lines: false },       // the NHL pilot, on paper (29 Oct 2026); no Lines view of its own yet
  { id: 'amfootball', label: 'American football 🏈', lines: false },   // the NFL (H433) and the NCAAF (H437) as one sport in the view (29 Nov 2026)
];

// sports the view shows as one (the user, 29 Nov 2026 11:05): their rows keep their own sport id and set; each row carries its
// league's tag; every record stays its league's own (SETS.amfootball's `of`)
export const GROUPS = { amfootball: ['nfl', 'ncaaf'] };
export const LEAGUE_TAG = { nfl: 'NFL', ncaaf: 'NCAAF' };
export const groupOf = (sp) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(sp)) || sp;   // a row's sport as the view shows it
export const membersOf = (sp) => GROUPS[sp] || [sp];
export const inSport = (rowSport, sp) => sp === 'all' || membersOf(sp).includes(rowSport);
// a set of the view: its rows (a group's set names the league's own sport and set)
export const setRows = (r, sp, setId) => {
  if (isHomeId(setId)) return !GROUPS[sp] && inSport(r.sport, sp) && !isViewSet(r.sport, r.set) && homeOf(r.sport, r.set) === setId.slice(2);
  const def = (SETS[sp] || []).find((x) => x.id === setId);
  if (def && def.of) return r.sport === def.of.sport && r.set === def.of.set;
  if (GROUPS[sp]) return false;                                     // a group's set it has not, or none: never its leagues added together
  return inSport(r.sport, sp) && (!setId || r.set === setId);
};

export const RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: 'month', label: 'This month' },
  { id: 'all', label: 'All' },
  { id: 'custom', label: 'Dates' },
];

// what a bet can be cut by: the record's own cuts (scripts/ledger.py CUTS) and a few more about time
export const DIMS = [
  { id: 'comp', label: 'League' },
  { id: 'ctype', label: 'Competition type' },                     // H464 (the user, 2 Dec 2026 09:33): league, domestic cup, european cup, internationals
  { id: 'country', label: 'Country' },                            // H464: the competition's country (Europe, International for the cross-border ones)
  { id: 'stat', label: 'Stat' },
  { id: 'side', label: 'Over or under' },
  { id: 'statSide', label: 'Stat and direction' },
  { id: 'book', label: 'Bookmaker' },
  { id: 'scope', label: 'Team or match' },
  { id: 'player', label: 'Player' },                               // a player line's player (the NHL's shots, tennis's aces; 6 Nov 2026)
  { id: 'teams', label: 'Team' },                                  // a team line's team, both teams of a match total (17 Nov 2026)
  { id: 'pteam', label: 'Player’s team' },                         // a player line's own team (the user, 17 Nov 2026: "cut by player names and their teams")
  { id: 'ptype', label: 'Pick type' },                             // team or match picks v player picks (the user, 18 Nov 2026 21:31)
  // tennis's own cuts in every tab, not Results alone (the user, 18 Nov 2026 21:28: "can't find the tennis surface")
  { id: 'venue', label: 'Surface' },
  { id: 'tourney', label: 'Tournament level' },
  { id: 'round', label: 'Round' },
  { id: 'scopeSide', label: 'Team, match or player, and direction' },
  { id: 'compStat', label: 'League, stat and direction' },
  { id: 'kind', label: 'Kind of bet' },
  { id: 'score', label: 'Score' },                                 // the 1-3 score: confidence retired for it (the user, 31 Oct 2026)
  { id: 'pband', label: 'Price' },
  { id: 'eband', label: 'Overlay shown' },
  { id: 'eband2', label: 'Overlay shown, finer' },
  { id: 'sband', label: 'Strength' },
  { id: 'method', label: 'Method' },                               // H405 part 1 (27 Nov 2026): the change register's era of each pick
  { id: 'lead', label: 'Shown before kick-off' },
  { id: 'hour', label: 'Kick-off time (Greek)' },
  { id: 'dow', label: 'Day of the week' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },                                 // H472 (the user, 3 Dec 2026): the time cuts, in time order
  { id: 'quarter', label: 'Quarter' },
  { id: 'year', label: 'Year' },
  { id: 'day', label: 'Match day' },
  { id: 'against', label: 'What the other bookmaker says' },
  { id: 'moved', label: 'The price afterwards' },
  { id: 'margin', label: 'How close to the line' },
  { id: 'landed', label: 'Where the count landed' },
  { id: 'nearer', label: 'Whose number was nearer' },
  { id: 'red', label: 'Red cards' },
  { id: 'ht', label: 'Score at half-time' },
  // the favourite's slices (the user via Live, 11 Nov 2026, every game since 25 Dec; board.py fav_dims, the match odds): a team pick by its
  // own team's price, a match total by the match favourite's; whose count; half time from the favourite's side. Five bands, a match
  // total in its favourite's (data.favBand; the user, 18 Dec 2026), and a filter beside "Team or match"
  { id: 'fav', label: 'Favourite' },
  { id: 'mtype', label: 'Match type' },                               // by the match favourite's tier alone, team picks too (25 Dec 2026)
  { id: 'whose', label: 'Whose count' },
  { id: 'htfav', label: 'Half-time, from the favourite' },
  { id: 'settled_on', label: 'Where the result came from' },
  { id: 'part', label: 'Plan part' },
  { id: 'capped', label: 'At a cap' },
  { id: 'match', label: 'Match' },
];
export const DIM = Object.fromEntries(DIMS.map((d) => [d.id, d]));

// the filters offered in the filter sheet, most used first
// statSide: the stat with its direction ("fouls under", "shots over"), kept or left out like the rest (the user, 9 Nov 2026 about
// 10:10 UK: "so I can exclude specific combos")
export const FILTERS = ['comp', 'ctype', 'country', 'stat', 'side', 'statSide', 'book', 'scope', 'fav', 'mtype', 'player', 'pteam', 'ptype', 'venue', 'tourney', 'round', 'kind', 'score', 'pband', 'eband', 'eband2', 'sband', 'method', 'lead', 'hour', 'dow', 'against', 'moved', 'margin', 'landed', 'status', 'teams'];   // Teams last (the user, 11 Dec 2026 10:01)
export const FILTER_LABEL = { ...Object.fromEntries(DIMS.map((d) => [d.id, d.label])), status: 'Result' };

export const METRICS = [
  { id: 'ret', label: 'Return, as staked', short: 'Return' },
  { id: 'level', label: 'Return, every bet the same size', short: 'Same size' },
  { id: 'profit', label: 'Profit', short: 'Profit' },
  { id: 'edge', label: 'Won % minus needed %', short: 'Won − needed' },
  { id: 'calib', label: 'Won % minus we said %', short: 'Won − said' },
  { id: 'z', label: 'Return in luck bands', short: 'Luck bands' },
  // H621's target on the board (the Orchestrator's item, 18 Dec 2026): the return less what the overlays shown promised (promiseOf)
  { id: 'promise', label: 'Return minus promise', short: 'v promise' },
  { id: 'n', label: 'Bets settled', short: 'Bets' },
];

const DEFAULTS = {
  tab: 'today', sport: 'football', allSports: false, todaySport: 'all',   // allSports: the record tabs' sports side by side (29 Oct 2026)
  // on their own line (30 Oct 2026: written after the comment above, they were commented out from 6b11cd8: the board's plain
  // address, with no "#today?..." to fill them, stopped on "Loading the board..." and a link's range and set were ignored)
  tPf: 'off', tBook: 'all', tHours: 'all', tStat: 'all',          // Today's filter chips (the user, 2 Nov 2026), with todaySport, AND-ed
  tFold: 'hide',                                                  // Today's fold: the Don't bets under 10% not drawn until tapped (16 Nov 2026)
  todaySort: 'best', set: 'g-real', range: 'all', from: null, to: null, f: {},
  rows: 'stat', cols: 'side', metric: 'level', min: 5, period: 'day', resCut: 'eband2', moreCut: 'all', moreLeague: '', moneyView: 'groups', theme: 'system', liveOn: true,
  lineSport: 'football', lineMeasure: 'found', lineStat: 'all', lineComp: 'all', lineSame: 'own', lineRef: 'Ours', stakeSet: 'paper', stakeStyle: 'k4', stakeCap: '0.1',
  x: {}, lineOutWho: [], lineOutStat: [],                         // left out: the filters' (e.g. every bookmaker but Pame), the Lines tab's
  trendBy: 'eband', trendMeasure: 'ret', trendPeriod: 'day',     // the Trends tab: the split, the line, day or week cells
  evUnit: 'level',                                               // the Trends tab's EV run: level (£1 a bet) or 'gbp' as staked (9 Nov 2026)
  wiBar: '0.2', wiCap: 'none', wiStyle: 'staked', wiPer: '2', wiFrom: 'all', wiOutBook: [], wiOutStat: [], wiOutSide: [],   // the what-if replay
  olSet: 'paper', olEdge: 'record', olDays: '30',                // the bank outlook
  moneyPart: 'money',                                            // the Money tab: the tickets, or the accounts' heat (19 Oct 2026)
  modelView: 'model',                                            // the Model tab: the model, or its health (views/health.js, 22 Dec 2026)
  one: 'stat',                                                   // the record tabs' view (VIEW): one pick per stat and match ('stat', the default: the user's correction of 9 Nov 2026 ~12:10 UK), one a match ('match'; an old link's 'one' reads as it) or every pick ('all'); never kept between visits
};

export const S = { ...DEFAULTS, ...pick(load('state', {}), ['sport', 'todaySport', 'tPf', 'tBook', 'tHours', 'tStat', 'todaySort', 'set', 'range', 'rows', 'cols', 'metric', 'min', 'period', 'resCut', 'moreCut', 'moreLeague', 'theme', 'liveOn', 'moneyView', 'moneyPart',
  'lineSport', 'lineMeasure', 'lineStat', 'lineComp', 'lineSame', 'lineRef', 'stakeSet', 'stakeStyle', 'stakeCap', 'lineOutWho', 'lineOutStat',
  'trendBy', 'trendMeasure', 'trendPeriod', 'evUnit', 'wiBar', 'wiCap', 'wiStyle', 'wiPer', 'wiFrom', 'wiOutBook', 'wiOutStat', 'wiOutSide', 'olSet', 'olEdge', 'olDays']) };

// confidence retired for the 1-3 score (the user, 31 Oct 2026): a view saved on it opens on the score
for (const k of ['rows', 'cols', 'trendBy', 'resCut']) if (S[k] === 'conf') S[k] = 'score';
// the NFL and the NCAAF shown as American football (29 Nov 2026): a view saved on either opens on it, at that league's own set
for (const k of ['sport', 'todaySport']) if (GROUPS[groupOf(S[k])] && S[k] !== groupOf(S[k])) {
  if (k === 'sport' && S.set === 'paper') S.set = `${S[k]}-paper`;
  S[k] = groupOf(S[k]);
}
// the three groups open first (the user's SIMPLIFY, Tue 8 Dec 2026): a phone that remembers an old set opens once on Real, then keeps
// its own choice; after American football's own move above, and only in a sport with groups (its leagues keep their sets)
if (load('homesSeen', 0) !== 1 && HOMES[S.sport]) { S.set = 'g-real'; save('homesSeen', 1); }
// the ONE number (the user, 15 Dec 2026): Results opens once on the sport's main set at level stakes (football's paper account, every
// other sport's All Paper), then keeps the phone's own choice
if (load('oneSeen', 0) !== 1 && HOMES[S.sport]) { S.set = mainSetOf(S.sport); S.metric = 'level'; save('oneSeen', 1); }
// a set the sport has not: its paper set, else its first (a group's sets are its leagues', 29 Nov 2026)
export const setFor = (sp, setId) => ((isHomeId(setId) && HOMES[sp]) || (SETS[sp] || []).some((x) => x.id === setId) ? setId
  : (SETS[sp] || []).some((x) => x.id === 'paper') ? 'paper' : ((SETS[sp] || [])[0] || {}).id || 'paper');
// the phone's last view and a link are read before the feed has come, and a lane that only fm/lanes.json names joins SETS with the feed: it is
// kept in `asked` until then (31 Dec 2026: 21 of the 61 lanes, the line-gap singles among them, opened on Paper after every load)
let asked = null;
function settleSet() {
  if (!S.set) return;
  const id = setFor(S.sport, S.set);
  if (id !== S.set) asked = { sport: S.sport, set: S.set };
  S.set = id;
}
settleSet();
// the feed's lanes are in SETS (data.addLaneSets): the lane asked for (a sport or a set chosen meanwhile has ended the asking)
export function setAgain() {
  if (asked && asked.sport === S.sport) S.set = setFor(asked.sport, asked.set);
  asked = null;
}
// what the phone and the address keep while a lane is awaited: the lane, not the set standing in for it (a tab tapped before the feed saves both)
const kept = () => (asked && asked.sport === S.sport ? { ...S, set: asked.set } : S);

function pick(o, keys) {
  const out = {};
  for (const k of keys) if (o && o[k] !== undefined) out[k] = o[k];
  return out;
}

const listeners = new Set();
export function onChange(fn) { listeners.add(fn); }

// the ONE number (15 Dec 2026): a view on its sport's main set follows to the new sport's main set when a patch (a tap or a link) names
// another sport and no set; any other set as before
function followMain(was, patch) {
  if (patch.sport && patch.sport !== was.sport && !('set' in patch) && was.set === mainSetOf(was.sport)) S.set = mainSetOf(S.sport);
}
export function set(patch, { push = false, quiet = false } = {}) {
  const was = { sport: S.sport, set: S.set };
  Object.assign(S, patch);
  followMain(was, patch);
  if ('set' in patch || 'sport' in patch) asked = null;
  if (S.set) S.set = setFor(S.sport, S.set);
  save('state', kept());
  writeHash(push);
  if (!quiet) for (const fn of listeners) fn();
}

// go({tab, sport, set, range, f: {stat: ['fouls']}, rows, cols, keep}) : open a view. Filters replace the current ones
// unless keep is true (then they are added).
export function go(target = {}) {
  const patch = { ...target };
  delete patch.keep;
  if (target.f) patch.f = target.keep ? mergeF(S.f, target.f) : clean(target.f);
  if (target.f && !target.keep && !target.x) patch.x = {};         // a fresh view starts with nothing left out
  set(patch, { push: !!target.tab && target.tab !== S.tab });
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

function clean(f) {
  const out = {};
  for (const [k, v] of Object.entries(f || {})) if (v !== null && v !== undefined && (!Array.isArray(v) || v.length)) out[k] = Array.isArray(v) ? v : [v];
  return out;
}
function mergeF(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(clean(b))) out[k] = [...new Set([...(out[k] || []), ...v])];
  return out;
}

// a filter chip cycles: kept only, then left out, then neither (the user's ask of 18 Oct 2026: "every bookmaker but Pame",
// "every stat but offsides")
export function toggleFilter(key, value) {
  const inc = new Set(S.f[key] || []), exc = new Set((S.x || {})[key] || []);
  if (inc.has(value)) { inc.delete(value); exc.add(value); } else if (exc.has(value)) exc.delete(value); else inc.add(value);
  set({ f: withKey(S.f, key, inc), x: withKey(S.x || {}, key, exc) });
}
export function removeFilter(key, value) {
  const inc = new Set(S.f[key] || []), exc = new Set((S.x || {})[key] || []);
  inc.delete(value); exc.delete(value);
  set({ f: withKey(S.f, key, inc), x: withKey(S.x || {}, key, exc) });
}
function withKey(o, key, values) {
  const out = { ...o, [key]: [...values] };
  if (!out[key].length) delete out[key];
  return out;
}
export function clearFilters() { set({ f: {}, x: {} }); }

// ---------------------------------------------------------------- the link: #tab/key=value&f.stat=a,b

function writeHash(push) {
  const q = new URLSearchParams(), at = kept();
  for (const k of ['sport', 'set', 'range', 'from', 'to', 'rows', 'cols', 'metric', 'todaySport', 'lineSport', 'lineStat', 'moneyPart', 'modelView', 'one']) if (at[k] !== null && at[k] !== undefined && at[k] !== DEFAULTS[k]) q.set(k, at[k]);
  for (const [k, v] of Object.entries(S.f)) q.set('f.' + k, v.join('|'));
  for (const [k, v] of Object.entries(S.x || {})) q.set('x.' + k, v.join('|'));
  const keyPart = keyFromHash();                                   // the key stays in the link, so a home-screen icon keeps it
  if (keyPart) q.set('k', keyPart);
  const h = `#${S.tab}${q.toString() ? '?' + q.toString() : ''}`;
  if (location.hash !== h) history[push ? 'pushState' : 'replaceState'](null, '', h);
}

// the key comes in the link: after the # (never sent to a server), or in the query for Telegram's Board button
export function keyFromHash() {
  const raw = `${location.hash.slice(1)}&${location.search.slice(1)}`;
  const m = raw.match(/(?:^|[?&#])k=([A-Za-z0-9_-]{20,})/);
  return m ? m[1] : null;
}

export function readHash() {
  const raw = location.hash.slice(1);
  if (!raw) return;
  const [tab, query] = raw.split('?');
  const patch = {};
  if (TABS.some((t) => t.id === tab)) patch.tab = tab;
  const q = new URLSearchParams(query || '');
  const f = {}, x = {};
  for (const [k, v] of q.entries()) {
    if (k.startsWith('f.')) f[k.slice(2)] = v.split('|').filter(Boolean);
    else if (k.startsWith('x.')) x[k.slice(2)] = v.split('|').filter(Boolean);
    else if (k === 'min') patch.min = +v;
    else if (k !== 'k' && k in DEFAULTS && k !== 'x') patch[k] = v;
  }
  for (const k of ['sport', 'todaySport']) if (patch[k] && groupOf(patch[k]) !== patch[k]) {   // an old link on the NFL or the NCAAF
    if (k === 'sport' && (patch.set || 'paper') === 'paper') patch.set = `${patch[k]}-paper`;
    patch[k] = groupOf(patch[k]);
  }
  if (Object.keys(f).length || patch.tab) patch.f = f;
  if (Object.keys(x).length || patch.tab) patch.x = x;
  const was = { sport: S.sport, set: S.set };
  Object.assign(S, patch);
  followMain(was, patch);                                          // a link naming a sport and no set: its main set (15 Dec 2026)
  if ('set' in patch) asked = null;                               // the link's own word, over the phone's last view
  settleSet();                                                     // a set the linked sport has not: its own first (29 Nov 2026)
}
