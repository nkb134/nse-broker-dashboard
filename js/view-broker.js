import { D, SEGS, logo, share, mix, titleCase, esc, int, compact, pct, signedPct, signedPP, change, tone, arrow, ordinal } from './data.js';
import { lineChart, legend } from './charts.js';
import { compareIds } from './view-compare.js';

function stat(label, value, delta) {
  return `<div class="stat"><dt>${label}</dt><dd><span class="v">${value}</span><span class="d">${delta}</span></dd></div>`;
}

export function renderBroker(view, b) {
  const L = D.last, P = D.periods;
  const name = titleCase(b.n);
  const head = `
    <div class="head-row">
      <div>
        <h1 class="name">${logo(b, 40)}${esc(b.a || name)}</h1>
        <p class="meta">${b.a ? `<span>${esc(name)}</span>` : ''}<span>Member code ${esc(b.c || '–')}</span><span>SEBI ${esc(b.s || '–')}</span>${b.x ? '<span>No longer in the NSE directory</span>' : ''}</p>
      </div>
      <a class="btn" href="#/compare/${[...new Set([...compareIds(), b.id])].slice(-4).join(',')}">Compare with others</a>
    </div>`;

  if (!b.hasData) {
    view.innerHTML = head + '<p class="empty">This member has not reported any client numbers to NSE for these half-years. It may be newly registered, dormant, or a non-broking member such as a bank.</p>';
    return;
  }

  const growth = (k, back) => {
    const c = change(b[k][L], b[k][L - back]);
    if (c == null) return b[k][L] == null ? 'not reported' : `no base in ${P[L - back]}`;
    return `<span class="${tone(c)}">${arrow(c)}${signedPct(c)}</span> in ${back === 1 ? 'six months' : 'two years'}`;
  };
  const sNow = share(b, 't', L), sThen = share(b, 't', L - 4);
  const mNow = mix(b.t[L], b.f[L]), iMix = mix(D.ind.t[L], D.ind.f[L]);
  const rankLine = (k) => (b.r[k][L] ? `${ordinal(b.r[k][L])} of ${int(D.active[k][L])}` : 'not ranked');

  view.innerHTML = head + `
    <dl class="stats">
      ${stat('Total active clients', compact(b.t[L]), `${growth('t', 1)}<br>${growth('t', 4)}`)}
      ${stat('Equity clients', compact(b.e[L]), `${growth('e', 1)}<br>${growth('e', 4)}`)}
      ${stat('F&O clients', compact(b.f[L]), `${growth('f', 1)}<br>${growth('f', 4)}`)}
      ${stat('Share of industry clients', pct(sNow), sThen == null || sNow == null ? `as of ${P[L]}` : `${signedPP(sNow - sThen)} in two years`)}
      ${stat('Rank by total clients', b.r.t[L] ? ordinal(b.r.t[L]) : '–', `of ${int(D.active.t[L])} brokers<br>F&O rank ${rankLine('f')}`)}
      ${stat('Clients trading F&O', pct(mNow), `industry ${pct(iMix)}`)}
    </dl>

    <section class="section">
      <h2>Clients and market share</h2>
      <div class="grid2">
        <div class="panel"><h3>Active clients by segment</h3><p class="sub">Equity and F&O overlap, so they add up to more than the total</p><div id="lg-cl"></div><div class="plot"><canvas id="c-cl"></canvas></div></div>
        <div class="panel"><h3>Share of industry clients</h3><p class="sub">This broker's clients as a percentage of all brokers' clients</p><div id="lg-sh"></div><div class="plot"><canvas id="c-sh"></canvas></div></div>
        <div class="panel"><h3>Rank among brokers</h3><p class="sub">1 is the largest broker in that segment</p><div id="lg-rk"></div><div class="plot"><canvas id="c-rk"></canvas></div></div>
        <div class="panel"><h3>Share of clients who trade F&O</h3><p class="sub">Against the figure for all brokers together</p><div id="lg-mx"></div><div class="plot"><canvas id="c-mx"></canvas></div></div>
      </div>
    </section>

    <section class="section">
      <h2>Every half-year</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Half-year ending</th><th>Total clients</th><th>Change</th><th>Industry change</th><th>Equity clients</th><th>F&O clients</th><th>Trading F&O</th><th>Share, total</th><th>Rank, total</th><th>Share, F&O</th><th>Rank, F&O</th></tr></thead>
        <tbody>${P.map((per, p) => {
          const c = p ? change(b.t[p], b.t[p - 1]) : null, ic = p ? change(D.ind.t[p], D.ind.t[p - 1]) : null;
          return `<tr><th>${per}</th><td>${int(b.t[p])}</td><td class="${tone(c)}">${signedPct(c)}</td><td>${signedPct(ic)}</td><td>${int(b.e[p])}</td><td>${int(b.f[p])}</td><td>${pct(mix(b.t[p], b.f[p]))}</td><td>${pct(share(b, 't', p))}</td><td>${b.r.t[p] || '–'}</td><td>${pct(share(b, 'f', p))}</td><td>${b.r.f[p] || '–'}</td></tr>`;
        }).reverse().join('')}</tbody>
      </table></div>
    </section>`;

  const clients = SEGS.map((s) => ({ label: s.label, data: b[s.k], color: s.color, dash: s.dash }));
  view.querySelector('#lg-cl').innerHTML = legend(clients, compact);
  lineChart(view.querySelector('#c-cl'), { labels: P, series: clients, yFmt: compact });

  const shares = SEGS.map((s) => ({ label: s.short, data: P.map((_, p) => share(b, s.k, p)), color: s.color, dash: s.dash }));
  view.querySelector('#lg-sh').innerHTML = legend(shares, (v) => pct(v));
  lineChart(view.querySelector('#c-sh'), { labels: P, series: shares, yFmt: (v) => pct(v) });

  const ranks = [SEGS[0], SEGS[2]].map((s) => ({ label: `By ${s.short === 'Total' ? 'total' : s.short} clients`, data: b.r[s.k], color: s.color, dash: s.dash }));
  view.querySelector('#lg-rk').innerHTML = legend(ranks, (v) => ordinal(v));
  lineChart(view.querySelector('#c-rk'), { labels: P, series: ranks, yFmt: (v) => (Number.isInteger(v) ? String(v) : ''), reverse: true, beginAtZero: false });

  const mixes = [
    { label: 'This broker', data: P.map((_, p) => mix(b.t[p], b.f[p])), color: '--s1' },
    { label: 'All brokers', data: P.map((_, p) => mix(D.ind.t[p], D.ind.f[p])), color: '--s-context', dash: [10, 4] },
  ];
  view.querySelector('#lg-mx').innerHTML = legend(mixes, (v) => pct(v));
  lineChart(view.querySelector('#c-mx'), { labels: P, series: mixes, yFmt: (v) => pct(v, 0) });
}
