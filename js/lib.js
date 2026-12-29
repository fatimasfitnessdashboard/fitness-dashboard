// Shared helpers: dates, escaping, units, icons, rings, charts, DOM patching.
const pad = n => String(n).padStart(2, '0');
const D = {
  key: (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  parse: k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); },
  add: (k, n) => { const d = D.parse(k); d.setDate(d.getDate() + n); return D.key(d); },
  diff: (a, b) => Math.round((D.parse(b) - D.parse(a)) / 864e5),
  dow: k => (D.parse(k).getDay() + 6) % 7, // Monday = 0
  monday: k => D.add(k, -D.dow(k)),
  week: k => { const m = D.monday(k); return Array.from({ length: 7 }, (_, i) => D.add(m, i)); },
  fmt: (k, o) => D.parse(k).toLocaleDateString('en-GB', o),
  long: k => D.fmt(k, { weekday: 'long', day: 'numeric', month: 'long' }),
  short: k => D.fmt(k, { day: 'numeric', month: 'short' }),
  valid: k => /^\d{4}-\d\d-\d\d$/.test(k) && D.key(D.parse(k)) === k
};
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (n, dp = 0) => Number(n).toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: dp });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
// An entry whose values have all been cleared counts as removed.
const blank = v => v === null || v === undefined || (isObj(v) && Object.keys(v).length > 0 && Object.values(v).every(blank));
const entries = m => Object.entries(m || {}).filter(([, v]) => !blank(v));

// Values are always stored in kg and cm. Units only change what is shown and typed.
const U = {
  s: () => Store.settings().units || {},
  wUnit: () => (U.s().weight === 'lb' ? 'lb' : 'kg'),
  lUnit: () => (U.s().length === 'in' ? 'in' : 'cm'),
  wOut: kg => (U.wUnit() === 'lb' ? kg * 2.2046226 : kg),
  lOut: cm => (U.lUnit() === 'in' ? cm / 2.54 : cm),
  wIn: v => (U.wUnit() === 'lb' ? v / 2.2046226 : v),
  lIn: v => (U.lUnit() === 'in' ? v * 2.54 : v),
  w: kg => nf(U.wOut(kg), 1),
  l: cm => nf(U.lOut(cm), 1)
};

const ICON = {
  cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/><path d="M8.500 14h.01M12 14h.01M15.500 14h.01M8.500 17h.01M12 17h.01" stroke-width="2.200"/>', habits: '<circle cx="12" cy="12" r="8.500"/><path d="m8.500 12.300 2.500 2.500 4.700-5"/>',
  treadmill: '<path d="M3 18.500h13.500L19 5h-3.500M3 21h17"/><path d="M6 14.500h8"/>', sleep: '<path d="M19.500 14A8 8 0 0 1 10 4.500 8 8 0 1 0 19.500 14z"/>', focus: '<circle cx="12" cy="12" r="8.500"/><path d="m8.500 12.300 2.500 2.500 4.700-5"/>',
  train: '<path d="M4 9.5v5M7 7v10M17 7v10M20 9.5v5M7 12h10"/>', home: '<path d="M4 11.500 12 5l8 6.500V20h-5.500v-5h-5v5H4z"/>', more: '<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="2.600"/>', minus: '<path d="M5.500 12h13"/>',
  camera: '<path d="M4 8.500h3.500L9 6h6l1.500 2.500H20V19H4z"/><circle cx="12" cy="13.500" r="3.300"/>',
  today: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  body: '<circle cx="12" cy="5" r="2.5"/><path d="M7 10.5c3-1.3 7-1.3 10 0M9.5 10l.7 5L9 21M14.5 10l-.7 5L15 21M10.2 15h3.600"/>',
  progress: '<path d="M4 20V4M4 20h16.500"/><path d="m7.500 14.500 4-4.500 3 3 5-6.500"/>',
  history: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>',
  setup: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  left: '<path d="M14.500 6 8.500 12l6 6"/>', right: '<path d="m9.500 6 6 6-6 6"/>',
  up: '<path d="m6 14.500 6-6 6 6"/>', down: '<path d="m6 9.500 6 6 6-6"/>',
  x: '<path d="m7 7 10 10M17 7 7 17"/>', check: '<path d="m5.500 12.500 4.300 4.300 8.700-9.300"/>', plus: '<path d="M12 5.500v13M5.500 12h13"/>',
  weight: '<path d="M6 8h12l2 11.500H4z"/><circle cx="12" cy="6" r="2.500"/>',
  food: '<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 21v-7h-2.500V7c0-2 1-4 2.500-4z"/>',
  water: '<path d="M12 3.500c3.500 4 6 7 6 10.200A6 6 0 0 1 6 13.700C6 10.500 8.500 7.500 12 3.500z"/>',
  steps: '<path d="M8 4c2 0 2.700 2 2.500 4.500L10 12H6.500L6 9C5.700 6 6.300 4 8 4zM6.800 14.500h3a1.600 1.600 0 1 1-3 0zM16 7c1.700 0 2.300 2 2 5l-.5 3H14l-.5-3.500C13.300 9 14 7 16 7zM14.200 17.500h3a1.600 1.600 0 1 1-3 0z"/>',
  workout: '<path d="M4 9.500v5M7 7v10M17 7v10M20 9.500v5M7 12h10"/>',
  shop: '<path d="M5 9h14l-1.500 10.500h-11zM8.500 9l2-5M15.500 9l-2-5M10 12.500v4M14 12.500v4"/>',
  supps: '<rect x="3.500" y="8.500" width="17" height="7" rx="3.500"/><path d="M12 8.500v7"/>',
  note: '<path d="M5 4.500h14v10.500l-5 5H5zM8.500 9h7M8.500 13h4"/>', eye: '<path d="M3 12c4.500-7 13.500-7 18 0-4.500 7-13.500 7-18 0z"/><circle cx="12" cy="12" r="2.500"/>',
  cloud: '<path d="M7 18.500a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.700 1A3.500 3.500 0 0 1 17 18.500z"/>'
};
const icon = (n, s = 22) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

// Progress ring. The arc length is set in CSS so it animates when the value changes.
function ring(p, { size = 64, w = 6, color = 'var(--accent)', mark = null, inner = '', label = '' } = {}) {
  const r = (size - w) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p || 0)), h = size / 2;
  let m = '';
  if (mark !== null && mark > 0 && mark < 1) {
    const a = mark * 2 * Math.PI, x = t => (h + t * Math.sin(a)).toFixed(2), y = t => (h - t * Math.cos(a)).toFixed(2);
    m = `<line class="mark" x1="${x(r - w / 2 - 1)}" y1="${y(r - w / 2 - 1)}" x2="${x(r + w / 2)}" y2="${y(r + w / 2)}"/>`;
  }
  return `<div class="ring" style="width:${size}px;height:${size}px" role="img" aria-label="${esc(label || Math.round((p || 0) * 100) + '%')}"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle class="track" cx="${h}" cy="${h}" r="${r}" stroke-width="${w}"/><circle class="arc" cx="${h}" cy="${h}" r="${r}" stroke-width="${w}" transform="rotate(-90 ${h} ${h})" style="stroke:${color};stroke-dasharray:${c.toFixed(2)};stroke-dashoffset:${(c * (1 - v)).toFixed(2)};opacity:${v > 0 ? 1 : 0}"/>${m}</svg><div class="in">${inner}</div></div>`;
}
const bar = (p, color, mark) => `<div class="bar"><i style="width:${(Math.max(0, Math.min(1, p || 0)) * 100).toFixed(1)}%;background:${color}"></i>${mark ? `<b style="left:${(mark * 100).toFixed(1)}%"></b>` : ''}</div>`;

// One-measure time chart: dots for entries, line for the average (or the entries), dashed goal.
function chart(id, { from, to, dots, line, goal, unit, goalName = 'Goal', width }) {
  const W = Math.max(260, width), H = 190, L = 40, R = 12, T = 16, B = 28;
  const span = Math.max(1, D.diff(from, to));
  const vals = [...dots, ...line].map(p => p.v).concat(goal ?? []);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 2) { lo -= 1; hi += 1; }
  const step = [0.5, 1, 2, 5, 10, 20, 50].find(s => (hi - lo) / s <= 5) || 100;
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const x = k => L + D.diff(from, k) / span * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let g = '';
  for (let v = lo; v <= hi + 1e-9; v += step) g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${nf(v, 1)}</text>`;
  const n = Math.min(W > 560 ? 5 : 3, span);
  for (let i = 0; i <= n; i++) {
    const k = D.add(from, Math.round(span * i / n));
    g += `<text x="${x(k).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n ? 'end' : 'middle'}">${esc(D.short(k))}</text>`;
  }
  if (goal != null) g += `<line class="goal" x1="${L}" x2="${W - R}" y1="${y(goal).toFixed(1)}" y2="${y(goal).toFixed(1)}"/><text class="gl" x="${W - R}" y="${(y(goal) - 6).toFixed(1)}" text-anchor="end">${esc(goalName)} ${nf(goal, 1)}</text>`;
  const path = line.length > 1 ? `<path class="ln" d="${line.map((p, i) => `${i ? 'L' : 'M'}${x(p.k).toFixed(1)} ${y(p.v).toFixed(1)}`).join('')}"/>` : '';
  const pts = dots.map(p => `<circle class="dot" cx="${x(p.k).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${dots.length > 45 ? 2.5 : 4}"/>`).join('');
  const data = dots.map(p => ({ x: +x(p.k).toFixed(1), y: +y(p.v).toFixed(1), t: `${nf(p.v, 1)} ${unit}`, s: D.short(p.k) + (p.avg != null ? `, average ${nf(p.avg, 1)}` : '') }));
  return `<div class="chart" id="${id}" data-pts="${esc(JSON.stringify(data))}"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Chart with ${dots.length} entries">${g}${path}${pts}<g class="cur" style="display:none"><line y1="${T}" y2="${H - B}"/><circle r="6"/></g></svg><div class="tip" hidden></div></div>`;
}

// Patch the live DOM to match new markup, never touching the field being typed in.
function morph(from, html) {
  const t = document.createElement(from.tagName); t.innerHTML = html; kids(from, t);
}
function kids(a, b) {
  const keyed = new Map([...a.children].filter(e => e.dataset && e.dataset.k).map(e => [e.dataset.k, e]));
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    let m = null;
    if (n.nodeType === 1 && n.dataset.k) m = keyed.get(n.dataset.k) || null;
    else if (cur && cur.nodeType === n.nodeType && cur.nodeName === n.nodeName && !(cur.dataset && cur.dataset.k)) m = cur;
    if (m && m.nodeName === n.nodeName) {
      if (m !== cur) a.insertBefore(m, cur); else cur = cur.nextSibling;
      node(m, n);
    } else a.insertBefore(n, cur);
  }
  while (cur) { const x = cur.nextSibling; cur.remove(); cur = x; }
}
function node(a, b) {
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeType !== 1) return;
  if (a.classList.contains('slot')) return;  // holds the 3D canvas, which looks after itself
  const act = a === document.activeElement;
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !(name === 'open' && a.nodeName === 'DETAILS') && !(name === 'src' && a.dataset.ph && a.dataset.ph === b.dataset.ph)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.nodeName === 'INPUT') {
    if (a.type === 'checkbox') a.checked = b.hasAttribute('checked');
    else if (!act && a.type !== 'file' && !a.dataset.hold && !a.dataset.draft && a.value !== (b.getAttribute('value') || '')) a.value = b.getAttribute('value') || '';
    return;
  }
  if (a.nodeName === 'TEXTAREA') { if (!act && a.value !== b.value) a.value = b.value; return; }
  if (a.nodeName === 'SELECT') { if (!act) { kids(a, b); const s = [...a.options].findIndex(o => o.hasAttribute('selected')); if (s >= 0) a.selectedIndex = s; } return; }
  kids(a, b);
}

// A field bound to stored data. f = scope|path|type|min|max|name
const field = (f, value, { label, unit = '', ph = '', dis = false, cls = '', id } = {}) =>
  `<label class="fld ${cls}"><span>${label}</span><span class="box"><input id="${id || 'f-' + f.split('|').slice(0, 2).join('-').replace(/[^\w-]/g, '_')}" data-f="${esc(f)}" type="text" inputmode="${/\|(text|date)/.test(f) ? 'text' : /\|int/.test(f) ? 'numeric' : 'decimal'}" autocomplete="off" value="${esc(value ?? '')}" placeholder="${esc(ph)}" ${dis ? 'disabled' : ''}>${unit ? `<em>${esc(unit)}</em>` : ''}</span></label>`;
const btn = (act, inner, { cls = '', arg = '', label = '', dis = false, extra = '' } = {}) =>
  `<button type="button" class="${cls}" data-act="${act}" data-arg="${esc(arg)}" ${label ? `aria-label="${esc(label)}"` : ''} ${dis ? 'disabled' : ''} ${extra}>${inner}</button>`;
