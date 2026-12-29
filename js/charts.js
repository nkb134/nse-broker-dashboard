// Thin wrappers over Chart.js so every chart shares one look: 2px lines,
// recessive grid, one y-axis, index-hover tooltips, HTML legends.

import { esc } from './data.js';

let live = [];
export function destroyAll() { live.forEach((c) => c.destroy()); live = []; }

const css = () => {
  const s = getComputedStyle(document.documentElement);
  return (name) => s.getPropertyValue(name).trim();
};

function base(v, { yFmt, yTitle, xTitle, reverse, beginAtZero = true }) {
  Chart.defaults.font.family = v('--body');
  Chart.defaults.font.size = 12.5;
  Chart.defaults.color = v('--ink-2');
  return {
    responsive: true, maintainAspectRatio: false, animation: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: v('--ink'), titleColor: v('--bg'), bodyColor: v('--bg'),
        padding: 10, cornerRadius: 8, boxPadding: 4, usePointStyle: true,
        callbacks: { label: (c) => ` ${c.dataset.label}: ${c.parsed.y == null ? '–' : yFmt(c.parsed.y)}` },
      },
    },
    scales: {
      x: { grid: { display: false }, border: { color: v('--axis') }, title: { display: !!xTitle, text: xTitle } },
      y: {
        reverse: !!reverse, beginAtZero, grid: { color: v('--grid') }, border: { display: false },
        ticks: { callback: (val) => yFmt(val), maxTicksLimit: 6 }, title: { display: !!yTitle, text: yTitle },
      },
    },
  };
}

// series: [{label, data, color: '--s1', dash: [..], width}]
export function lineChart(canvas, { labels, series, yFmt, yTitle, reverse, beginAtZero, aria }) {
  const v = css();
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', aria || describe(labels, series, yFmt));
  const opts = base(v, { yFmt, yTitle, reverse, beginAtZero });
  if (reverse) {            // ranks: log scale keeps the top places readable for a broker that started far down
    opts.scales.y.type = 'logarithmic'; opts.scales.y.min = 1;
    opts.scales.y.ticks = { callback: (val) => ([1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].includes(val) ? String(val) : '') };
  }
  const chart = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: series.map((s) => ({
        label: s.label, data: s.data, spanGaps: false,
        borderColor: v(s.color), backgroundColor: v(s.color),
        borderWidth: s.width || 2, borderDash: s.dash || [], borderJoinStyle: 'round', borderCapStyle: 'round',
        pointRadius: 3.5, pointHoverRadius: 6, pointBorderColor: v('--surface'), pointBorderWidth: 2, tension: 0,
      })),
    },
    options: opts,
  });
  live.push(chart);
  return chart;
}

// points: [{x, y, name, id, label: bool}]
export function scatterChart(canvas, { points, xTitle, yTitle, fmt, onPick, aria }) {
  const v = css();
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', aria);
  const opts = base(v, { yFmt: fmt, yTitle, xTitle, beginAtZero: false });
  opts.interaction = { mode: 'nearest', intersect: true };
  opts.scales.x.grid = { color: v('--grid') };
  opts.scales.x.ticks = { callback: (val) => fmt(val), maxTicksLimit: 7 };
  opts.layout = { padding: { top: 14, right: 24 } };
  opts.plugins.tooltip.callbacks = {
    title: (items) => items[0].raw.name,
    label: (c) => [` Equity share: ${fmt(c.raw.x)}`, ` F&O share: ${fmt(c.raw.y)}`],
  };
  opts.onClick = (_e, hits) => { if (hits.length) onPick(points[hits[0].index].id); };
  opts.onHover = (e, hits) => { e.native.target.style.cursor = hits.length ? 'pointer' : 'default'; };
  const zero = {
    id: 'zero', beforeDatasetsDraw(c) {
      const { ctx, chartArea: a, scales } = c;
      ctx.save(); ctx.strokeStyle = v('--axis'); ctx.lineWidth = 1;
      const x0 = scales.x.getPixelForValue(0), y0 = scales.y.getPixelForValue(0);
      ctx.beginPath(); ctx.moveTo(x0, a.top); ctx.lineTo(x0, a.bottom); ctx.moveTo(a.left, y0); ctx.lineTo(a.right, y0); ctx.stroke();
      ctx.restore();
    },
  };
  const names = {
    id: 'names', afterDatasetsDraw(c) {
      const { ctx, chartArea: a } = c;
      ctx.save(); ctx.font = `500 12px ${v('--body')}`; ctx.fillStyle = v('--ink'); ctx.textBaseline = 'middle';
      c.getDatasetMeta(0).data.forEach((el, i) => {
        if (!points[i].label) return;
        const w = ctx.measureText(points[i].short).width;
        const right = el.x + 9 + w < a.right;
        ctx.textAlign = right ? 'left' : 'right';
        ctx.fillText(points[i].short, el.x + (right ? 9 : -9), el.y);
      });
      ctx.restore();
    },
  };
  const chart = new Chart(canvas, {
    type: 'scatter',
    data: { datasets: [{ label: 'Brokers', data: points, backgroundColor: v('--s1'), borderColor: v('--surface'), borderWidth: 1.5, pointRadius: 5, pointHoverRadius: 8 }] },
    options: opts, plugins: [zero, names],
  });
  live.push(chart);
  return chart;
}

// HTML legend: a line sample in the series' own stroke, the name, and its latest value.
export function legend(series, yFmt) {
  const v = css();
  return '<ul class="legend">' + series.map((s) => {
    const lastVal = [...s.data].reverse().find((x) => x != null);
    const dash = (s.dash || []).join(' ');
    return `<li><svg width="26" height="10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke="${v(s.color)}" stroke-width="${s.width || 2}" stroke-linecap="round" stroke-dasharray="${dash}"/></svg>${esc(s.label)} <b>${lastVal == null ? '' : yFmt(lastVal)}</b></li>`;
  }).join('') + '</ul>';
}

function describe(labels, series, yFmt) {
  return series.map((s) => `${s.label}: ` + labels.map((l, i) => `${l} ${s.data[i] == null ? 'no data' : yFmt(s.data[i])}`).join(', ')).join('. ');
}
