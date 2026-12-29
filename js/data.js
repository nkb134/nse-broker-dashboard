// Loads the scrape and derives everything the views need: industry totals,
// each broker's share and rank per half-year, and formatting helpers.

export const SEGS = [
  { k: 't', label: 'Total active clients', short: 'Total', color: '--s1', dash: [] },
  { k: 'e', label: 'Equity clients', short: 'Equity', color: '--s3', dash: [8, 4] },
  { k: 'f', label: 'F&O clients', short: 'F&O', color: '--s2', dash: [2, 3] },
];
export const SCALE = 1000; // "scale" brokers: at least this many clients

export let D = null;

export async function load() {
  const raw = await (await fetch('data/brokers.json')).json();
  const np = raw.periods.length;
  const ind = {}, active = {};
  for (const { k } of SEGS) {
    ind[k] = Array.from({ length: np }, (_, p) => raw.brokers.reduce((a, b) => a + (b[k][p] || 0), 0));
    active[k] = Array.from({ length: np }, (_, p) => raw.brokers.filter((b) => b[k][p] > 0).length);
  }
  for (const b of raw.brokers) b.r = { t: [], e: [], f: [] };
  for (const { k } of SEGS) {
    for (let p = 0; p < np; p++) {
      const order = raw.brokers.filter((b) => b[k][p] > 0).sort((x, y) => y[k][p] - x[k][p]);
      raw.brokers.forEach((b) => { b.r[k][p] = null; });
      order.forEach((b, i) => { b.r[k][p] = i + 1; });
    }
  }
  for (const b of raw.brokers) {
    b.hay = [b.n, b.a || '', b.k || '', b.c || '', b.s || ''].join(' ').toLowerCase();
    b.hasData = SEGS.some(({ k }) => b[k].some((v) => v != null));
  }
  D = {
    ...raw, np, last: np - 1, ind, active,
    byId: new Map(raw.brokers.map((b) => [b.id, b])),
    reporting: raw.brokers.filter((b) => b.hasData).length,
  };
  return D;
}

export const share = (b, k, p) => (b[k][p] == null || !D.ind[k][p] ? null : b[k][p] / D.ind[k][p]);
export const mix = (t, f) => (t ? f / t : null); // F&O clients as a share of total
export const displayName = (b) => (b.a ? `${b.a} (${titleCase(b.n)})` : titleCase(b.n));
export const logo = (b, size = 20) => (b.l ? `<img class="logo" src="img/logos/${esc(b.l)}" width="${size}" height="${size}" alt="" loading="lazy">` : '');
// Logo, brand, and the registered name underneath when the brand differs from it.
export const nameCell = (b) => `<span class="bn">${logo(b)}<span>${esc(b.a || titleCase(b.n))}${b.a ? `<small>${esc(titleCase(b.n))}</small>` : ''}</span></span>`;
export const shortName = (b) => b.a || titleCase(b.n).replace(/\s+(Private Limited|Pvt\.? ?Ltd\.?|Limited|Ltd\.?|\(P\) Ltd\.?)$/i, '');

const KEEP_UPPER = new Set(['LLP', 'HDFC', 'ICICI', 'SBICAP', 'IIFL', 'JM', 'NJ', 'SMC', 'HSBC', 'DSP', 'BNP', 'IDBI', 'LKP', 'AG', 'N.A.', 'IFSC', 'KIFS', 'SSJ', 'RKSV']);
export function titleCase(s) {
  return s.toLowerCase().split(' ').map((w) => {
    const up = w.toUpperCase();
    if (KEEP_UPPER.has(up) || /^[a-z]\.([a-z]\.)*$/.test(w)) return up;
    return w.replace(/(^|[(.&-])([a-z])/g, (m, pre, ch) => pre + ch.toUpperCase());
  }).join(' ').replace(/\bPvt\b/g, 'Pvt').replace(/\bLtd\b/g, 'Ltd');
}

// ---- search ----
export function search(q, limit = 8) {
  const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const first = terms[0];
  return D.brokers
    .filter((b) => terms.every((t) => b.hay.includes(t)))
    .map((b) => ({ b, score: (b.a && b.a.toLowerCase().startsWith(first) ? 3 : 0) + (b.n.toLowerCase().startsWith(first) ? 2 : 0) + (b.c === q.trim() ? 4 : 0) }))
    .sort((x, y) => y.score - x.score || (y.b.t[D.last] || 0) - (x.b.t[D.last] || 0))
    .slice(0, limit)
    .map((x) => x.b);
}

// ---- formatting ----
const nf0 = new Intl.NumberFormat('en-US');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const int = (v) => (v == null ? '–' : nf0.format(Math.round(v)));
export function compact(v) {
  if (v == null) return '–';
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e4) return Math.round(v / 1e3) + 'K';
  if (a >= 1e3) return (v / 1e3).toFixed(1) + 'K';
  return nf0.format(v);
}
export function pct(v, dp = 1) {
  if (v == null || !isFinite(v)) return '–';
  const x = v * 100;
  if (x === 0) return '0%';
  if (x > 0 && x < 0.0005) return '<0.001%';
  const d = Math.abs(x) < 0.1 ? 3 : Math.abs(x) < 1 ? 2 : dp;
  return x.toFixed(d) + '%';
}
export function signedPct(v) {
  if (v == null || !isFinite(v)) return '–';
  const x = v * 100;
  if (x >= 1000) return (x / 100 + 1).toFixed(1) + 'x';
  return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(1) + '%';
}
export function signedPP(v, dp = 2) {
  if (v == null || !isFinite(v)) return '–';
  const x = v * 100;
  return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(dp) + ' pp';
}
export const change = (now, then) => (now == null || !then ? null : now / then - 1);
export const tone = (v) => (v == null || v === 0 ? '' : v > 0 ? 'up' : 'down');
export const arrow = (v) => (v == null || v === 0 ? '' : v > 0 ? '▲ ' : '▼ ');
export const ordinal = (n) => {
  if (n == null) return '–';
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
