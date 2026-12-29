import { D, SEGS, SCALE, mix, shortName, titleCase, esc, int, compact, pct, signedPct, signedPP, change, tone, arrow } from './data.js';
import { lineChart, scatterChart, legend } from './charts.js';

const state = { back: 4, seg: 't', small: false };

// Brokers large enough to rank over a window, judged on total clients.
function universe(p0, small) {
  const L = D.last;
  return D.brokers.filter((b) => {
    const a = b.t[p0] || 0, z = b.t[L] || 0;
    return small ? a >= SCALE || z >= SCALE : a >= SCALE && z >= SCALE;
  });
}
const shareDelta = (b, k, p0) => (b[k][D.last] || 0) / D.ind[k][D.last] - (b[k][p0] || 0) / D.ind[k][p0];

function top10Share(p) {
  const top = D.brokers.map((b) => b.t[p] || 0).sort((a, b) => b - a).slice(0, 10);
  return top.reduce((a, b) => a + b, 0) / D.ind.t[p];
}

function stat(label, value, delta, cls = '') {
  return `<div class="stat"><dt>${label}</dt><dd><span class="v">${value}</span><span class="d ${cls}">${delta}</span></dd></div>`;
}

function moverList(rows, k, p0, kind) {
  if (!rows.length) return '<p class="empty">No broker fits these settings.</p>';
  const max = Math.max(...rows.map((r) => Math.abs(r.d)));
  return '<ol class="movers">' + rows.map((r) => `<li>
      <a href="#/broker/${r.b.id}" title="${esc(titleCase(r.b.n))}">${esc(shortName(r.b))}</a>
      <span class="pp">${signedPP(r.d)}</span>
      <span class="track"><span class="bar ${kind}" style="width:${Math.max(1, (Math.abs(r.d) / max) * 100).toFixed(1)}%"></span></span>
      <small>${compact(r.b[k][p0] || 0)} to ${compact(r.b[k][D.last] || 0)} clients, share ${pct((r.b[k][p0] || 0) / D.ind[k][p0])} to ${pct((r.b[k][D.last] || 0) / D.ind[k][D.last])}</small>
    </li>`).join('') + '</ol>';
}

export function renderIndustry(view) {
  const L = D.last, P = D.periods, I = D.ind;
  const d6 = change(I.t[L], I.t[L - 1]), d24 = change(I.t[L], I.t[L - 4]);
  const word = (v) => (v > 0 ? `up ${(v * 100).toFixed(1)}%` : v < 0 ? `down ${(-v * 100).toFixed(1)}%` : 'flat');
  const mixNow = mix(I.t[L], I.f[L]), mixThen = mix(I.t[L - 4], I.f[L - 4]);
  const leader = D.brokers[0];
  const delta = (k, back, text) => { const c = change(I[k][L], I[k][L - back]); return `<span class="${tone(c)}">${arrow(c)}${signedPct(c)}</span> ${text}`; };

  view.innerHTML = `
    <h1>${compact(I.t[L])} active trading clients at NSE brokers</h1>
    <p class="lede">Half-year ending ${P[L]}. The total is ${word(d6)} in six months and ${word(d24)} in two years. ${esc(shortName(leader))} alone holds ${pct(leader.t[L] / I.t[L])} of them.</p>
    <dl class="stats">
      ${stat('Total active clients', compact(I.t[L]), delta('t', 4, 'in two years'))}
      ${stat('Equity clients', compact(I.e[L]), delta('e', 4, 'in two years'))}
      ${stat('F&O clients', compact(I.f[L]), delta('f', 4, 'in two years'))}
      ${stat('Clients trading F&O', pct(mixNow), `${signedPP(mixNow - mixThen, 1)} in two years`)}
      ${stat('Held by the ten largest', pct(top10Share(L)), `${signedPP(top10Share(L) - top10Share(L - 4), 1)} in two years`)}
      ${stat('Brokers with active clients', int(D.active.t[L]), `of ${int(D.listed)} listed members`)}
    </dl>

    <section class="section">
      <h2>How the industry has moved</h2>
      <div class="grid2">
        <div class="panel"><h3>Active clients by segment</h3><p class="sub">All reporting brokers, per half-year</p><div id="lg-seg"></div><div class="plot"><canvas id="c-seg"></canvas></div></div>
        <div class="panel"><h3>Share of active clients who trade F&O</h3><p class="sub">F&O clients divided by total active clients</p><div class="plot"><canvas id="c-mix"></canvas></div></div>
      </div>
    </section>

    <section class="section">
      <h2>Who is gaining and losing share</h2>
      <p class="note">Market share is a broker's clients as a percentage of all brokers' clients. The change is in percentage points (pp) over the period you pick.</p>
      <div class="controls">
        <label>Period <select id="f-back">${Array.from({ length: L }, (_, i) => `<option value="${i + 1}">${6 * (i + 1)} months, from ${P[L - i - 1]}</option>`).join('')}</select></label>
        <label>Clients <select id="f-seg">${SEGS.map((s) => `<option value="${s.k}">${s.short}</option>`).join('')}</select></label>
        <label><input type="checkbox" id="f-small"> Include brokers under ${int(SCALE)} clients at the start or end</label>
      </div>
      <div class="grid2">
        <div class="panel"><h3>Largest gains</h3><div id="gainers"></div></div>
        <div class="panel"><h3>Largest losses</h3><div id="losers"></div></div>
      </div>
      <div class="panel" style="margin-top:20px"><h3>Equity gain against F&O gain</h3><p class="sub">Each dot is a broker. Right means it gained equity share, up means it gained F&O share. Select a dot to open the broker.</p><div class="plot tall"><canvas id="c-scatter"></canvas></div></div>
    </section>

    <section class="section">
      <h2>Fast-growing and tilting to F&O</h2>
      <p class="note">Brokers with at least ${int(SCALE)} clients in ${P[L - 4]} and ${P[L]}, whose total clients grew 30% or more, and whose F&O clients rose while the share of clients trading F&O went up by 3 pp or more.</p>
      <div class="table-wrap" id="flags"></div>
    </section>

    <section class="section">
      <h2>The 25 largest brokers</h2>
      <div class="table-wrap" id="top"></div>
    </section>`;

  const fmtM = (v) => compact(v);
  const seg = SEGS.map((s) => ({ label: s.label, data: I[s.k], color: s.color, dash: s.dash }));
  view.querySelector('#lg-seg').innerHTML = legend(seg, fmtM);
  lineChart(view.querySelector('#c-seg'), { labels: P, series: seg, yFmt: fmtM });
  lineChart(view.querySelector('#c-mix'), { labels: P, series: [{ label: 'Clients trading F&O', data: I.t.map((t, p) => mix(t, I.f[p])), color: '--s2' }], yFmt: (v) => pct(v, 0) });

  const back = view.querySelector('#f-back'), segSel = view.querySelector('#f-seg'), small = view.querySelector('#f-small');
  back.value = state.back; segSel.value = state.seg; small.checked = state.small;
  let scatter = null;
  const draw = () => {
    state.back = +back.value; state.seg = segSel.value; state.small = small.checked;
    const p0 = L - state.back, k = state.seg;
    const rows = universe(p0, state.small).map((b) => ({ b, d: shareDelta(b, k, p0) }));
    view.querySelector('#gainers').innerHTML = moverList(rows.filter((r) => r.d > 0).sort((a, b) => b.d - a.d).slice(0, 10), k, p0, 'gain');
    view.querySelector('#losers').innerHTML = moverList(rows.filter((r) => r.d < 0).sort((a, b) => a.d - b.d).slice(0, 10), k, p0, 'loss');
    const pts = universe(p0, state.small).map((b) => ({ x: shareDelta(b, 'e', p0) * 100, y: shareDelta(b, 'f', p0) * 100, id: b.id, name: titleCase(b.n), short: shortName(b) }));
    const far = Math.max(...pts.map((p) => Math.hypot(p.x, p.y)), 0);
    [...pts].sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y)).slice(0, 7).forEach((p) => { p.label = Math.hypot(p.x, p.y) >= far * 0.25; });
    if (scatter) scatter.destroy();
    const lead = [...pts].filter((p) => p.label).map((p) => `${p.short} equity ${p.x.toFixed(2)} pp, F&O ${p.y.toFixed(2)} pp`).join('; ');
    scatter = scatterChart(view.querySelector('#c-scatter'), {
      points: pts, xTitle: 'Change in equity market share (pp)', yTitle: 'Change in F&O market share (pp)',
      fmt: (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(Math.abs(v) < 1 ? 2 : 1),
      onPick: (id) => { location.hash = `#/broker/${id}`; },
      aria: `Scatter of ${pts.length} brokers by change in equity and F&O market share since ${P[p0]}. Largest moves: ${lead}.`,
    });
  };
  [back, segSel, small].forEach((el) => el.addEventListener('change', draw));
  draw();

  const p2 = L - 4;
  const flagged = D.brokers.filter((b) => {
    const a = b.t[p2], z = b.t[L];
    if (!(a >= SCALE && z >= SCALE) || b.f[p2] == null || b.f[L] == null) return false;
    return z / a - 1 >= 0.3 && b.f[L] > b.f[p2] && mix(z, b.f[L]) - mix(a, b.f[p2]) >= 0.03;
  }).sort((x, y) => y.t[L] / y.t[p2] - x.t[L] / x.t[p2]);
  view.querySelector('#flags').innerHTML = `<table><thead><tr><th>Broker</th><th>Total clients, ${P[p2]}</th><th>Total clients, ${P[L]}</th><th>Growth</th><th>Trading F&O, ${P[p2]}</th><th>Trading F&O, ${P[L]}</th></tr></thead><tbody>${
    flagged.map((b) => `<tr><th><a href="#/broker/${b.id}">${esc(b.a ? `${b.a} (${titleCase(b.n)})` : titleCase(b.n))}</a></th><td>${int(b.t[p2])}</td><td>${int(b.t[L])}</td><td>${signedPct(b.t[L] / b.t[p2] - 1)}</td><td>${pct(mix(b.t[p2], b.f[p2]))}</td><td>${pct(mix(b.t[L], b.f[L]))}</td></tr>`).join('')
    || '<tr><td colspan="6">No broker meets all three tests in this window.</td></tr>'}</tbody></table>`;

  view.querySelector('#top').innerHTML = `<table><thead><tr><th>Rank</th><th style="text-align:left">Broker</th><th>Total clients</th><th>Market share</th><th>Six-month change</th><th>Two-year change</th><th>F&O clients</th><th>Trading F&O</th></tr></thead><tbody>${
    D.brokers.slice(0, 25).map((b, i) => {
      const c6 = change(b.t[L], b.t[L - 1]), c24 = change(b.t[L], b.t[L - 4]);
      return `<tr><td class="rank">${i + 1}</td><th><a href="#/broker/${b.id}">${esc(b.a ? `${b.a} (${titleCase(b.n)})` : titleCase(b.n))}</a></th><td>${int(b.t[L])}</td><td>${pct(b.t[L] / I.t[L])}</td><td class="${tone(c6)}">${signedPct(c6)}</td><td class="${tone(c24)}">${signedPct(c24)}</td><td>${int(b.f[L])}</td><td>${pct(mix(b.t[L], b.f[L]))}</td></tr>`;
    }).join('')}</tbody></table>`;
}
