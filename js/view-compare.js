import { D, SEGS, share, mix, shortName, titleCase, esc, int, pct, compact, signedPct, change, tone, ordinal } from './data.js';
import { lineChart, legend } from './charts.js';
import { attachSearch } from './search.js';

const MAX = 4;
const COLORS = ['--s1', '--s2', '--s3', '--s4'];
const DASHES = [[], [8, 4], [2, 3], [12, 4, 2, 4]];
const slots = new Map();           // broker id -> colour slot, kept while it stays in the comparison
let current = [];
const state = { seg: 't', metric: 'clients' };

export const compareIds = () => current;

function assignSlots(ids) {
  for (const id of [...slots.keys()]) if (!ids.includes(id)) slots.delete(id);
  for (const id of ids) {
    if (!slots.has(id)) slots.set(id, [0, 1, 2, 3].find((s) => ![...slots.values()].includes(s)));
  }
}

export function renderCompare(view, ids) {
  current = [...new Set(ids)].slice(0, MAX);
  assignSlots(current);
  const L = D.last, P = D.periods;
  const brokers = current.map((id) => D.byId.get(id));
  const go = (list) => { location.hash = `#/compare/${list.join(',')}`; };

  view.innerHTML = `
    <h1 class="name">Compare brokers</h1>
    <p class="lede">Put up to four brokers on the same chart.</p>
    <ul class="chips">${brokers.map((b) => `<li><i style="background:var(${COLORS[slots.get(b.id)]})"></i><a href="#/broker/${b.id}" style="color:inherit;text-decoration:none">${esc(shortName(b))}</a><button type="button" data-rm="${b.id}" aria-label="Remove ${esc(shortName(b))}">×</button></li>`).join('')}</ul>
    ${current.length < MAX ? `<div class="adder search"><label class="sr-only" for="add">Add a broker</label><input id="add" type="search" autocomplete="off" placeholder="Add a broker by name, app or member code" role="combobox" aria-expanded="false" aria-controls="add-list"><ul id="add-list" class="results" role="listbox" hidden></ul></div>` : ''}
    ${brokers.length ? `
    <section class="section">
      <div class="controls">
        <label>Clients <select id="c-seg">${SEGS.map((s) => `<option value="${s.k}">${s.short}</option>`).join('')}</select></label>
        <label>Show <select id="c-metric"><option value="clients">Number of clients</option><option value="share">Share of industry</option><option value="mix">Share of clients trading F&O</option></select></label>
      </div>
      <div class="panel"><div id="lg-cmp"></div><div class="plot tall"><canvas id="c-cmp"></canvas></div></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Broker</th><th>Total clients</th><th>Six-month change</th><th>Two-year change</th><th>Market share</th><th>Rank</th><th>Equity clients</th><th>F&O clients</th><th>Trading F&O</th></tr></thead>
        <tbody>${brokers.map((b) => {
          const c6 = change(b.t[L], b.t[L - 1]), c24 = change(b.t[L], b.t[L - 4]);
          return `<tr><th><a href="#/broker/${b.id}">${esc(b.a ? `${b.a} (${titleCase(b.n)})` : titleCase(b.n))}</a></th><td>${int(b.t[L])}</td><td class="${tone(c6)}">${signedPct(c6)}</td><td class="${tone(c24)}">${signedPct(c24)}</td><td>${pct(share(b, 't', L))}</td><td>${ordinal(b.r.t[L])}</td><td>${int(b.e[L])}</td><td>${int(b.f[L])}</td><td>${pct(mix(b.t[L], b.f[L]))}</td></tr>`;
        }).join('')}</tbody>
      </table></div>
    </section>` : '<p class="empty">Search above to add the first broker, or open a broker and choose "Compare with others".</p>'}`;

  view.querySelectorAll('[data-rm]').forEach((btn) => btn.addEventListener('click', () => go(current.filter((id) => id !== btn.dataset.rm))));
  const add = view.querySelector('#add');
  if (add) attachSearch(add, view.querySelector('#add-list'), (b) => go([...current, b.id]));
  if (!brokers.length) return;

  const segSel = view.querySelector('#c-seg'), metSel = view.querySelector('#c-metric');
  segSel.value = state.seg; metSel.value = state.metric;
  let chart = null;
  const draw = () => {
    state.seg = segSel.value; state.metric = metSel.value;
    segSel.disabled = state.metric === 'mix';
    const k = state.seg;
    const value = { clients: (b, p) => b[k][p], share: (b, p) => share(b, k, p), mix: (b, p) => mix(b.t[p], b.f[p]) }[state.metric];
    const fmt = state.metric === 'clients' ? compact : (v) => pct(v);
    const series = brokers.map((b) => ({ label: shortName(b), data: P.map((_, p) => value(b, p)), color: COLORS[slots.get(b.id)], dash: DASHES[slots.get(b.id)] }));
    view.querySelector('#lg-cmp').innerHTML = legend(series, fmt);
    if (chart) chart.destroy();
    chart = lineChart(view.querySelector('#c-cmp'), { labels: P, series, yFmt: fmt });
  };
  [segSel, metSel].forEach((el) => el.addEventListener('change', draw));
  draw();
}
