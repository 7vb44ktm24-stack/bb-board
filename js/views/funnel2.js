// The Model tab's Funnel view (H674 v2, 25 Dec 2026; the user's yes 11:54 UK): a file a sport (data.js fetchFunnelFile), fetched only when it
// is opened; the page itself: ../funnel_page.js. Football's first version, with every table and pick, opens at the foot (views/funnel.js),
// and stands in for the page while no such file is published.
import { fetchFunnelFile } from '../data.js';
import { state as S, html, reasons } from '../funnel_page.js';
import * as First from './funnel.js';

let turn = 0;
const say = (s) => `<div class="v2"><p class="empty">${s}</p></div>`;
export function render() {
  return { html: '<div id="funnel-view"><p class="empty">Loading the funnel…</p></div>', mount: () => openView(document.getElementById('funnel-view')) };
}
export async function openView(el) {
  if (!el) return;
  const mine = ++turn;                                               // a slower sport never lands on top of the one tapped after it
  let F, X;
  try { [F, X] = await Promise.all([fetchFunnelFile(S.which), fetchFunnelFile('extras')]); } catch (e) {
    if (mine !== turn) return;
    console.error(e); el.innerHTML = say('The funnel did not load: no connection? Open this view again to retry.'); return;
  }
  if (mine !== turn) return;
  if (!F || !X) { if (S.which === 'football') return First.openView(el); S.which = 'football'; return openView(el); }
  if (!F.weekOf) { F.weekOf = {}; for (let i = 0; i < F.n; i++) F.weekOf[F.day[i]] = F.week[i]; }
  draw(el, F, X);
}
export function draw(el, F, X) {
  if (!F.cuts.includes(S.cut)) S.cut = F.cuts[0];
  for (const k of Object.keys(S.sel)) if (!F.dims[k]?.includes(S.sel[k])) delete S.sel[k];
  const { h, m } = html(F, X.placed, S, X.luck, X.say), again = () => draw(el, F, X), all = (q) => el.querySelectorAll(q);
  el.innerHTML = `<div class="v2">${h}${S.which === 'football' ? '<section class="card stage"><details id="fnl-first"><summary>Football: every table and pick</summary><div></div></details></section>' : ''}</div>`;
  all('[data-w]').forEach((b) => { b.onclick = () => { S.which = b.dataset.w; S.sel = {}; S.cut = null; openView(el); }; });
  all('[data-n]').forEach((b) => { b.onclick = () => { S.k = +b.dataset.n; again(); }; });
  all('[data-k]').forEach((b) => { b.onchange = () => { S.sel[b.dataset.k] = b.value; if (!b.value) delete S.sel[b.dataset.k]; again(); }; });
  all('[data-into]').forEach((b) => { b.onclick = () => { S.sel[b.dataset.into] = b.dataset.v; again(); }; });
  all('[data-x]').forEach((b) => { b.onclick = () => { delete S.sel[b.dataset.x]; again(); }; });
  all('[data-cut]').forEach((b) => { b.onchange = () => { S.cut = b.value; again(); }; });
  all('details[data-s]').forEach((d) => { d.ontoggle = () => { if (d.open) d.querySelector('div').innerHTML = reasons(F, m.steps[+d.dataset.s]); }; });
  const first = el.querySelector('#fnl-first');
  if (first) first.ontoggle = () => { const box = first.querySelector('div'); if (first.open && !box.children.length) First.openView(box); };
}
