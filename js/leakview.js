// The Funnel view's small funnels side by side, "The leaks" and "Held back, doing well" (H674, 25 Dec 2026). The sums: leaks.js.
import { ret, pick } from './funnel.js'; import { change, word } from './funnel_page.js'; import { prepare, find, label } from './leaks.js';
const E = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), FEW = 30, N = (x) => Math.round(x).toLocaleString('en-GB');
const P = (x, d = 0) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(100 * x).toFixed(d)}%`, U = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(0)} units`;
const NM = { league: 'league', stat: 'stat', side: 'over or under', oband: 'overlay' }, SHORT = ['Priced', 'Judged', 'Flagged', 'Sent', 'Money'];
// the next cut down: league, then stat, then over or under, then the overlay band
export function level(F, sel) { return ['league', 'stat', 'side', 'oband'].find((c) => !sel[c] && F.dims[c] && new Set(pick(F, sel).filter((i) => F.stage[i] >= 3).map((i) => F[c][i])).size > 1) || null; }
export function smalls(F, sel) {
  const c = level(F, sel); if (!c) return { c, cells: [] }; const by = new Map(); for (const i of pick(F, sel)) (by.get(F[c][i]) || by.set(F[c][i], []).get(F[c][i])).push(i);
  const first = c === 'oband' ? 3 : 1;                               // an overlay is only logged from Flagged on
  const cells = [...by].map(([j, a]) => { const at = [1, 2, 3, 4, 5].map((s) => a.filter((i) => F.stage[i] >= s)), st = at.map((x, s) => (s + 1 < first ? null : ret(F, x, s < 2 ? 'r' : 'f')));
    const w = at.map((x, s) => (s + 1 <= first ? 'start' : s === 1 ? 'gate' : word(change(F, x, at[s - 1], s <= 2 ? 'r' : 'f')))); return { name: F.dims[c][j], st, w, n: st[3].n, flagged: st[2].n }; }).filter((x) => x.flagged && x.name !== 'not flagged').sort((a, b) => b.n - a.n || b.flagged - a.flagged);
  return { c, cells };
}
function chart(x, top) {                                             // one scale for every small funnel of the view
  const mid = 27, Y = (r) => (23 * Math.min(1, Math.abs(r) / top)), bars = x.st.map((r, i) => { if (!r || !r.n) return ''; const h = Math.max(1, Y(r.roi)), k = r.n < FEW ? 'g' : x.w[i] === 'down' ? 'n' : x.w[i] === 'up' ? 'p' : 's'; return `<rect x="${i * 32 + 5}" width="22" y="${(r.roi >= 0 ? mid - h : mid).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" class="${k}"/>`; }).join('');
  return `<svg viewBox="0 0 160 54" role="img" aria-label="${E(x.name)}: ${x.st.map((r, i) => (r && r.n ? `${SHORT[i]} ${P(r.roi)}` : '')).filter(Boolean).join(', ')}"><line x1="0" x2="160" y1="${mid}" y2="${mid}" class="zero"/>${bars}</svg><div class="nums">${x.st.map((r) => `<span class="${!r || r.n < FEW ? 'few' : ''}">${r && r.n ? P(r.roi).replace('%', '') : '–'}</span>`).join('')}</div>`;
}
export function smallCard(F, S) {
  const { c, cells } = smalls(F, S.sel), chips = Object.entries(S.sel).filter(([, v]) => v).map(([k, v]) => `<button class="chip" data-x="${k}" aria-label="Take ${E(v)} off">${E(v)} ✕</button>`).join('');
  if (!c || !cells.length) return chips ? `<section class="card stage"><div class="chips">${chips}</div><p class="sm">Nothing further to split.</p></section>` : '';
  const big = cells.filter((x) => x.n >= FEW), rest = cells.filter((x) => x.n < FEW), top = Math.min(0.6, Math.max(0.1, ...big.flatMap((x) => x.st.filter((r) => r && r.n >= FEW).map((r) => Math.abs(r.roi))))), tap = c !== 'oband';
  const one = (x) => `<${tap ? `button data-into="${c}" data-v="${E(x.name)}"` : 'div'} class="mini"><b>${E(x.name)}</b><span class="sm">${N(x.n)} sent, ${U(x.st[3].units || 0)}</span>${chart(x, top)}</${tap ? 'button' : 'div'}>`;
  return `<section class="card stage"><div class="hd"><span class="nm">By ${NM[c]}</span><span class="sm">singles, one scale</span></div>${chips ? `<div class="chips">${chips}</div>` : ''}
  <p class="sm">Return at each stage, left to right: ${(c === 'oband' ? SHORT.slice(2) : SHORT).join(', ')}.${tap ? ' Tap one to open it up.' : ''}</p>
  <p class="sm key"><i class="p"></i>rose <i class="n"></i>fell <i class="s"></i>no change beyond luck <i class="g"></i>under ${FEW} picks</p>
  ${big.length ? `<div class="minis">${big.map(one).join('')}</div>` : '<p class="sm">None has 30 sent picks yet.</p>'}${rest.length ? `<details${big.length ? '' : ' open'}><summary>${rest.length} more with under ${FEW} sent</summary><div class="minis">${rest.map(one).join('')}</div></details>` : ''}</section>`;
}
const memo = new WeakMap();
export function leaks(F) {
  if (memo.has(F)) return memo.get(F); const D = prepare(F), r = find(D);
  for (const x of r.cells) { let a = 0, o = 0; const G = D.cell.find((g) => g.cut === x.cut); for (let i = 0; i < D.n; i++) if (D.stage[i] >= 4 && G.c[i] === x.k) { a += D.f[i]; o += D.ov[i]; } x.got = a / x.n; x.own = a; x.promise = o / x.n; x.peers = x.got - x.d; x.kind = 'cell'; }
  const list = (a) => { const seen = new Set(); return a.filter((x) => x.z <= -1).sort((p, q) => (q.state === 'named') - (p.state === 'named') || Math.abs(q.units) - Math.abs(p.units) || p.cut.length - q.cut.length).filter((x) => { const k = [x.step || 0, x.n, x.nd || 0, x.units.toFixed(3)].join(); if (seen.has(k)) return false; seen.add(k); return true; }); };   // the same picks under two names are shown once
  const out = { D, looked: r.cells.length + r.steps.length, lookedHeld: r.held.length, leaks: list([...r.cells, ...r.steps]), held: list(r.held) }; out.all = [...r.cells, ...r.steps].filter((x) => x.z <= -1).length; out.allHeld = r.held.filter((x) => x.z <= -1).length; memo.set(F, out); return out;
}
// how many picks a leak of this size took to be found half the time, from the proof on made-up leaks
export function needs(L, d) { const t = L.found[Math.abs(d) >= 0.3 ? '40' : '20'] || [], hit = t.find(([, p]) => p >= 50); return hit ? `about ${hit[0]}` : t.length ? `more than ${t[t.length - 1][0]}` : 'not measured'; }
export function leakCard(F, luck) {
  const o = leaks(F), L = luck[F.name], named = o.leaks.filter((x) => x.state === 'named'), tag = (x) => (x.state === 'named' ? '<span class="tag bad">leak</span>' : '<span class="tag">not proven</span>'), few = o.leaks.length;
  const row = (x) => { const nm = E(label(o.D, x)), w = x.kind === 'cell' ? `Sent picks came back ${P(x.got)}, ${U(x.own)}; picks with the same overlay came back ${P(x.peers)}. Promised ${P(x.promise)}.` : `${x.step === 3 ? 'Flagged to Sent' : 'Sent to Given money'}: the ${N(x.n)} kept came back ${P(x.a)}, ${U(x.a * x.n)}; the ${N(x.nd)} dropped ${P(x.b)}, ${U(x.b * x.nd)}.`;
    return `<li><div class="hd"><span><b>${nm === 'all' ? 'Everything' : nm}</b> ${tag(x)}</span><b class="down">${U(x.units)}</b></div><p class="sm">${w}</p><p class="sm">${Math.abs(x.z).toFixed(1)} bands. Has ${N(x.kind === 'cell' ? x.n : Math.min(x.n, x.nd))} picks${x.kind === 'cell' ? `; a leak this size needs ${needs(L, x.d)}` : ' on the smaller side'}.</p></li>`; };
  const good = (x) => `<li><div class="hd"><span><b>${E(label(o.D, x))}</b> ${x.state === 'named' ? '<span class="tag good">doing well</span>' : '<span class="tag">not proven</span>'}</span><b class="up">${U(x.units)}</b></div><p class="sm">${x.step === 3 ? 'Stopped before Sent' : 'Stopped before Given money'}: ${N(x.nd)} picks came back ${P(x.b)}, ${U(x.b * x.nd)}; the ${N(x.n)} let through ${P(x.a)}, ${U(x.a * x.n)}. ${Math.abs(x.z).toFixed(1)} bands.</p></li>`;
  const f20 = (L.found['20'] || []).slice(-1)[0], f40 = (L.found['40'] || []).slice(-1)[0];
  return `<section class="card stage"><div class="hd"><span class="nm">The leaks</span></div><div class="big ${named.length ? 'down' : ''}">${named.length ? `${named.length} named` : 'None proven'}</div>
  <p>${o.looked} places looked at. ${o.all} ${o.all === 1 ? 'stands' : 'stand'} one band or more behind; luck alone would show about ${Math.round(L.one.mean)} (${L.one.lo} to ${L.one.hi}).</p>${few ? '<p class="sm">Worst first, by units against picks with the same overlay, or against the picks dropped.</p>' : ''}
  ${few ? `<ul class="lk">${o.leaks.slice(0, 5).map(row).join('')}</ul>${few > 5 ? `<details><summary>${few - 5} more</summary><ul class="lk">${o.leaks.slice(5).map(row).join('')}</ul></details>` : ''}` : ''}
  <p class="sm"><b>None proven is not the same as none.</b> ${f20 ? `A 20-point leak on ${f20[0]} picks was found ${f20[1]}% of the time in our test, a 40-point one on ${f40[0]} picks ${f40[1]}%.` : ''} One band and 20 matches are enough to propose a small trial from a Monday, once a replay through the live rules and a second chat pass it and you say yes; it is judged after 4 weeks.</p></section>
  <section class="card stage"><div class="hd"><span class="nm">Held back, doing well</span></div><p>${o.held.length ? `${o.lookedHeld} reasons looked at. ${o.allHeld} did better than what we let through by one band or more; luck alone would show about ${Math.round(L.oneHeld.mean)} (${L.oneHeld.lo} to ${L.oneHeld.hi}).` : o.lookedHeld ? `${o.lookedHeld} reasons looked at: none did better by one band or more.` : 'No reason has 30 settled picks yet.'}</p>${o.held.length ? `<ul class="lk">${o.held.slice(0, 5).map(good).join('')}</ul>` : ''}</section>`;
}
