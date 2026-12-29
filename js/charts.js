import { escapeHtml } from './components.js';

let uid = 0;

/**
 * Gráfico de linha em SVG puro.
 * points: [{ label, value, title }]
 */
export function lineChart(points, opts = {}) {
  const width = opts.width || 640;
  const height = opts.height || 190;
  const pad = { top: 14, right: 14, bottom: 26, left: 34 };
  const id = `ch${++uid}`;
  const values = points.map((p) => p.value);
  if (!points.length) return `<div class="chart-empty">Sem registros para desenhar o gráfico ainda.</div>`;

  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (Number.isFinite(opts.refMin)) { lo = Math.min(lo, opts.refMin); hi = Math.max(hi, opts.refMax ?? hi); }
  if (Number.isFinite(opts.refMax)) hi = Math.max(hi, opts.refMax);
  if (lo === hi) { lo -= 10; hi += 10; }
  if (opts.refMin === undefined) {
    const margin = Math.max(4, (hi - lo) * 0.18);
    lo -= margin;
    hi += margin;
  }
  // Escala com passos "redondos" (1, 2, 2.5, 5, 10...) para rótulos legíveis.
  const rawStep = (hi - lo) / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(rawStep, 1e-6))));
  const norm = rawStep / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  let min = Math.floor(lo / step) * step;
  let max = Math.ceil(hi / step) * step;
  if (min < 0) min = 0;
  if (max - min < step) max = min + step;

  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const x = (i) => (points.length === 1 ? pad.left + innerW / 2 : pad.left + (innerW * i) / (points.length - 1));
  const y = (v) => pad.top + innerH - ((v - min) / (max - min)) * innerH;

  const ticks = Math.max(2, Math.min(6, Math.round((max - min) / step)));
  let grid = '';
  for (let i = 0; i <= ticks; i++) {
    const v = min + step * i;
    const yy = y(v);
    grid += `<line class="grid-line" x1="${pad.left}" y1="${yy.toFixed(1)}" x2="${width - pad.right}" y2="${yy.toFixed(1)}"></line>`;
    grid += `<text class="axis-label" x="${pad.left - 6}" y="${(yy + 3).toFixed(1)}" text-anchor="end">${opts.yFormat ? opts.yFormat(v) : Math.round(v)}</text>`;
  }

  const pts = points.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`);
  const line = `M${pts.join(' L')}`;
  const area = `${line} L${x(points.length - 1).toFixed(1)},${(pad.top + innerH).toFixed(1)} L${x(0).toFixed(1)},${(pad.top + innerH).toFixed(1)} Z`;

  let band = '';
  if (Number.isFinite(opts.refMin) && Number.isFinite(opts.refMax)) {
    band = `<rect class="ref-band" x="${pad.left}" y="${y(opts.refMax).toFixed(1)}" width="${innerW}" height="${Math.max(1, y(opts.refMin) - y(opts.refMax)).toFixed(1)}"></rect>
      <line class="ref-line" x1="${pad.left}" y1="${y(opts.refMin).toFixed(1)}" x2="${width - pad.right}" y2="${y(opts.refMin).toFixed(1)}"></line>
      <line class="ref-line" x1="${pad.left}" y1="${y(opts.refMax).toFixed(1)}" x2="${width - pad.right}" y2="${y(opts.refMax).toFixed(1)}"></line>`;
  }

  const dots = points
    .map((p, i) => `<circle class="dot" cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="3.6" tabindex="0" role="img" aria-label="${escapeHtml(p.title || String(p.value))}"><title>${escapeHtml(p.title || String(p.value))}</title></circle>`)
    .join('');

  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  const xLabels = points
    .map((p, i) => (i % labelEvery === 0 || i === points.length - 1
      ? `<text class="axis-label" x="${x(i).toFixed(1)}" y="${height - 8}" text-anchor="middle">${escapeHtml(p.label)}</text>`
      : ''))
    .join('');

  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="group" aria-label="${escapeHtml(opts.ariaLabel || 'Gráfico de linha')}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="var(--moss-2)" stop-opacity="0.30"></stop>
      <stop offset="100%" stop-color="var(--moss-2)" stop-opacity="0.02"></stop>
    </linearGradient></defs>
    ${grid}${band}
    <path class="area-path" d="${area}" fill="url(#${id})"></path>
    <path class="line-path" d="${line}"></path>
    ${dots}${xLabels}
  </svg>`;
}

export function barChart(items, opts = {}) {
  const total = items.reduce((a, i) => a + (i.value || 0), 0);
  if (total === 0) return `<div class="chart-empty" style="min-height:84px">Sem registros nos últimos dias.</div>`;
  const max = Math.max(1, ...items.map((i) => i.value || 0));
  const tone = opts.tone || '';
  return `<div class="bars" role="img" aria-label="${escapeHtml(opts.ariaLabel || 'Últimos dias')}">
    ${items
      .map((i) => {
        const h = Math.round(((i.value || 0) / max) * 100);
        return `<div class="bar-col" title="${escapeHtml(i.title || `${i.label}: ${i.value}`)}">
          <span class="bar-val">${i.value ? escapeHtml(String(opts.format ? opts.format(i.value) : i.value)) : ''}</span>
          <span class="bar-track"><span class="bar-fill ${tone}" style="height:${h}%"></span></span>
          <span class="bar-label">${escapeHtml(i.label)}</span>
        </div>`;
      })
      .join('')}
  </div>`;
}

export function ring(pct, label, size = 84) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const dash = (Math.min(100, Math.max(0, pct)) / 100) * c;
  return `<div class="hero-ring" style="width:${size}px;height:${size}px">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="7"></circle>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#F0DFB4" stroke-width="7" stroke-linecap="round"
        stroke-dasharray="${dash.toFixed(1)} ${(c - dash).toFixed(1)}"></circle>
    </svg>
    <span class="hero-ring-label">${escapeHtml(label)}</span>
  </div>`;
}
