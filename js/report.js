// Progress reports: a summary in words, then charts, for a week, month, quarter or everything.
// Averages use only days with something logged. Today counts towards a target once it's reached, never against it.
const RPS = { week: 'Week', month: 'Month', quarter: '3 months', all: 'All time' };
const FM = day => { const w = C.bodyVal(day, 'weight'), f = C.bodyVal(day, 'fat'), l = C.bodyVal(day, 'lean'); return w == null ? null : f != null ? w * f / 100 : l != null ? w - l : null; };
const RP = {
  p: () => (RPS[S.rp] ? S.rp : 'week'), a: () => S.ra || D.key(),
  range(p, a, days) {
    const t = D.key(), first = Object.keys(days).filter(k => C.logged(days[k]) && k <= t).sort()[0] || t; if (p === 'all') return { from: first, to: t, first };
    if (p === 'week') { const w = D.week(a); return { from: w[0], to: w[6], first }; }
    const [y, m] = a.split('-').map(Number), q = p === 'quarter' ? Math.floor((m - 1) / 3) * 3 : m - 1, n = p === 'quarter' ? 3 : 1; return { from: D.key(new Date(y, q, 1, 12)), to: D.add(D.key(new Date(y, q + n, 1, 12)), -1), first };
  },
  name(p, r) { const t = D.key(); if (p === 'all') return ['All time', `Since ${D.fmt(r.first, { day: 'numeric', month: 'long', year: 'numeric' })}`]; const now = r.from <= t && t <= r.to, last = !now && D.add(r.to, 1) <= t && t <= RP.range(p, D.add(r.to, 1), {}).to;
    const w = { week: 'week', month: 'month', quarter: '3 months' }[p]; return p === 'week' ? [now ? 'This week so far' : last ? 'Last week' : 'Week', `${D.short(r.from)} to ${D.short(r.to)}`] : p === 'month' ? [now ? 'This month so far' : last ? 'Last month' : 'Month', D.fmt(r.from, { month: 'long', year: 'numeric' })] : [now ? `These ${w} so far` : last ? `The last ${w}` : '3 months', `${D.fmt(r.from, { month: 'short' })} to ${D.fmt(r.to, { month: 'short', year: 'numeric' })}`]; },
  ks(r) { const a = r.from < r.first ? r.first : r.from, t = D.key(), b = r.to < t ? r.to : t, l = []; for (let k = a; k <= b; k = D.add(k, 1)) l.push(k); return l; },
  buckets(p, r) {
    const l = [], span = D.diff(r.from, r.to) + 1, by = p === 'week' || p === 'month' || span <= 31 ? 'day' : span <= 190 ? 'week' : 'month', m = new Map();
    for (let k = p === 'all' && by === 'day' && span < 7 ? D.add(r.to, -6) : r.from; k <= r.to; k = D.add(k, 1)) { const g = by === 'day' ? k : by === 'week' ? D.monday(k) : k.slice(0, 7); (m.get(g) || m.set(g, []).get(g)).push(k); }
    for (const [g, ks] of m) l.push({ g, ks, label: by === 'day' ? (p === 'week' ? D.fmt(g, { weekday: 'short' }) : String(D.parse(g).getDate())) : by === 'week' ? D.short(ks[0]) : D.fmt(g + '-01', { month: 'short' }), full: by === 'day' ? D.fmt(g, { weekday: 'short', day: 'numeric', month: 'short' }) : by === 'week' ? `Week of ${D.short(g)}` : D.fmt(g + '-01', { month: 'long', year: 'numeric' }) });
    return { l, by };
  },
  // How often a target was met: {n, of}.
  hits(fn, ks) { const t = D.key(); let n = 0, of = 0; for (const k of ks) { const v = fn(k); if (v === null || (k === t && !v)) continue; of++; if (v) n++; } return { n, of, p: of ? n / of : 0 }; },
  avg(days, ks, fn) { const v = ks.map(k => days[k] && fn(days[k])).filter(x => x != null && x !== false && x > 0); return v.length ? mean(v) : null; },
  weeks(r, ks) { return [...new Set(ks.map(D.monday))]; },
  sessions(s, days, r, ks) {
    const t = D.monday(D.key()), n = ks.reduce((a, k) => a + C.acts(days[k] || {}).filter(x => STRENGTH.includes(x)).length, 0); let of = 0, met = 0, wk = 0; const one = D.diff(r.from, r.to) === 6; // A part week at either end of a longer period counts for the days it covers.
   
    for (const w of RP.weeks(r, ks)) { const g = C.goals(s, D.add(w, 6)).sessions, c = C.sessions(days, w); of += g * D.week(w).filter(k => k >= r.from && k <= r.to && (one || k < D.key())).length / 7; if (w < t || c >= g) { wk++; if (c >= g) met++; } } return { n, of: Math.max(1, Math.round(of)), met, wk };
  },
  // Change in a measurement: the period's latest against the last one before it, or against its own first entry.
  change(days, m, r) {
    const fm = m === 'fatmass', ser = fm ? Object.keys(days).sort().map(k => ({ k, v: FM(days[k]) })).filter(x => x.v != null) : C.series(days, m), ins = ser.filter(x => x.k >= r.from && x.k <= r.to); if (!ins.length) return null;
    const bef = ser.filter(x => x.k < r.from).pop(), last = ins[ins.length - 1]; let now = last.v, base = bef || (ins.length > 1 ? ins[0] : null), was = base && base.v;
    if (m === 'weight') { now = C.avg(ser, last.k); if (bef) was = C.avg(ser, bef.k); } return { now, k: last.k, d: base ? now - was : null, since: base && base.k, days: base ? D.diff(base.k, last.k) : 0 };
  },
  names(s, days) { const o = new Map(); for (const w of WK) for (const [id, e] of entries(((s.program || {})[w] || {}).ex)) if (!o.has(id)) o.set(id, e.name); for (const k in days) for (const w of WK) for (const [id, e] of entries((L.log(days[k], w) || {}).ex)) if (!o.has(id) && L.sets(e).length) o.set(id, e.name || 'Removed exercise'); return o; },
  lifts(s, days, r) {
    const o = [], pick = l => l.reduce((m, x) => (x.top && L.better(x.top, m) ? x.top : m), null);
    for (const [id, name] of RP.names(s, days)) { const h = L.hist(days, id), ins = h.filter(x => x.k >= r.from && x.k <= r.to), before = h.filter(x => x.k < r.from), best = pick(ins); if (!best) continue; const pb = pick(before), base = pb || (ins.length > 1 ? ins[0].top : null), pr = !!pb && L.better(best, pb), up = !!base && L.better(best, base); o.push({ id, name, best, base, pr, up, n: ins.length, dw: up && best.w && base.w && best.w > base.w ? best.w - base.w : 0 }); }
    return o.sort((a, b) => b.up - a.up || b.dw - a.dw || b.n - a.n);
  },
  all(s, days, p, r) {
    const ks = RP.ks(r), d = ks[ks.length - 1] || r.from, g = C.goals(s, d), on = ks.filter(k => C.logged(days[k])).length, hab = [...H.auto(s, d).filter(([id]) => id !== 'workout').map(([id, name]) => ({ id, name, ...RP.hits(k => H.met(s, k, id, days), ks) })), ...entries(s.myHabits).filter(([, v]) => (!v.from || v.from <= r.to) && (!v.until || v.until > r.from)).map(([id, v]) => ({ id, name: v.name, own: true, ...RP.hits(k => ((v.from && k < v.from) || (v.until && k >= v.until) ? null : !!((days[k] || {}).habits || {})[id]), ks) }))].filter(h => h.of);
    return { ks, d, g, on, hab, ses: RP.sessions(s, days, r, ks), kcal: RP.avg(days, ks, x => C.food(x).kcal), prot: RP.avg(days, ks, x => (C.food(x).kcal > 0 ? C.food(x).protein : null)), water: RP.avg(days, ks, C.water), steps: RP.avg(days, ks, x => x.steps), lifts: RP.lifts(s, days, r) };
  }
};
// One bar for each day, week or month. Tap or drag to read a value.
function barChart(id, items, { goal = null, color, fmt, unit, width }) {
  const W = Math.max(250, width), H = 150, B = 22, T = 14, n = items.length, st = W / n, bw = Math.max(3, Math.min(26, st - 2, st * .66)), mx = Math.max((goal || 0) * 1.12, ...items.map(x => x.v || 0), 1e-9), y = v => T + (1 - v / mx) * (H - T - B), every = Math.ceil(n / (n <= 7 ? 7 : W > 480 ? 10 : 6));
  const b = items.map((x, i) => { const cx = st * (i + .5), h = x.v ? Math.max(2, H - B - y(x.v)) : 0, r = Math.min(4, bw / 2, h); return `${h ? `<path d="M${(cx - bw / 2).toFixed(1)} ${H - B}v${-(h - r).toFixed(1)}q0 ${-r} ${r} ${-r}h${(bw - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}v${(h - r).toFixed(1)}z" style="fill:${color}"/>` : ''}${i % every === 0 ? `<text x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle">${esc(x.label)}</text>` : ''}`; }).join('');
  const pts = items.map((x, i) => ({ x: +(st * (i + .5)).toFixed(1), y: +y(x.v || 0).toFixed(1), t: x.v ? `${fmt(x.v)} ${unit}` : 'Nothing logged', s: x.full }));
  return `<div class="chart bc" id="${id}" data-pts="${esc(JSON.stringify(pts))}"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(items.filter(x => x.v).map(x => `${x.full}: ${fmt(x.v)} ${unit}`).join(', ') || 'Nothing logged')}"><line class="grid" x1="0" x2="${W}" y1="${H - B}" y2="${H - B}"/>${b}${goal ? `<line class="goal" x1="0" x2="${W}" y1="${y(goal).toFixed(1)}" y2="${y(goal).toFixed(1)}"/>` : ''}<g class="cur" style="display:none"><line y1="${T}" y2="${H - B}"/><circle r="5"/></g></svg><div class="tip" hidden></div></div>`;
}
const sgn = (v, dp = 1) => (v >= .5 / 10 ** dp ? '+' : v <= -.5 / 10 ** dp ? '−' : '') + nf(Math.abs(v), dp);
const REPORT = {
  html() {
    const s = Store.settings(), days = Store.days(), t = D.key(), p = RP.p(), r = RP.range(p, RP.a(), days), [ti, sub] = RP.name(p, r), x = RP.all(s, days, p, r), pr = p === 'all' ? null : RP.range(p, D.add(r.from, -1), days), y = pr && pr.to >= r.first ? RP.all(s, days, p, pr) : null, W = S.cw || 320;
    const head = `<div class="seg" role="group" aria-label="Period">${Object.entries(RPS).map(([k, n]) => btn('rp', n, { arg: k, cls: p === k ? 'on' : '', extra: `aria-pressed="${p === k}"` })).join('')}</div>
      <div class="hd2 rph">${p === 'all' ? '' : btn('rpGo', icon('left', 20), { cls: 'ib', arg: D.add(r.from, -1), label: 'Earlier', dis: r.from <= r.first })}<div class="gt"><h2>${ti}</h2><span class="mut">${sub}</span></div>${p === 'all' ? '' : btn('rpGo', icon('right', 20), { cls: 'ib', arg: D.add(r.to, 1), label: 'Later', dis: r.to >= t })}</div>`;
    if (!x.on) return `${head}<div class="empty"><b>Nothing logged in this period</b><p>Your report fills in as you log. It only ever uses what you’ve entered.</p></div>`;
    const bk = RP.buckets(p, r), sl = this.sleep(days, x, bk, W);
    return `${head}<div class="grid two">${this.words(s, days, p, r, x, y)}${this.body(s, days, r, W)}${this.food(days, x, y, bk, W)}${this.move(s, days, r, x, y, bk, W)}${this.strength(x)}${this.water(days, x, y, bk, W)}${this.habits(s, days, x, !sl)}${sl}</div>`;
  },
  words(s, days, p, r, x, y) {
    const t = D.key(), live = r.to >= t && p !== 'all', prev = { week: 'the week before', month: 'the month before', quarter: 'the 3 months before' }[p], u = U.wUnit(), it = h => `<b>${esc(h.name)}</b>: ${h.n} of ${h.of} ${h.of === 1 ? 'day' : 'days'}`;
    const goals = [['Strength workouts', x.ses.n >= x.ses.of && x.ses.of > 0, `${x.ses.n} of ${x.ses.of}`], ...[['water', 'Water', x.water, x.g.water, v => nf(v / 1000, 2), 'L a day'], ['steps', 'Steps', x.steps, x.g.steps, nf, 'a day'], ['protein', 'Protein', x.prot, x.g.protein, nf, 'g a day'], ['kcal', 'Calories', x.kcal, x.g.kcal, nf, 'kcal a day']].filter(q => q[2] != null).map(([id, n, v, g, f, un]) => [n, id === 'kcal' ? v >= g * .9 && v <= g * 1.1 : v >= g, `${f(v)} of ${f(g)} ${un}`])];
    const well = x.hab.filter(h => h.of > 1 && h.p >= .75).sort((a, b) => b.p - a.p).map(it), up = [];
    if (y) { for (const [n, a, b, f, un, min] of [['Steps', x.steps, y.steps, nf, 'a day', 300], ['Water', x.water, y.water, v => nf(v / 1000, 2), 'L a day', 100], ['Protein', x.prot, y.prot, nf, 'g a day', 5]]) if (a != null && b != null && a - b >= min) up.push(`<b>${n}</b> up ${f(a - b)} ${un} on ${prev}`); if (x.ses.n > y.ses.n) up.push(`<b>${x.ses.n - y.ses.n} more</b> strength ${x.ses.n - y.ses.n === 1 ? 'workout' : 'workouts'} than ${prev}`); }
    const need = x.hab.filter(h => h.of > 1 && h.p < .5).sort((a, b) => a.p - b.p).slice(0, 3).map(it), ch = ['weight', 'fatmass', 'fat', 'muscle', 'waist', 'hip', 'thigh', 'arm', 'chest'].map(m => [m, RP.change(days, m, r)]).filter(q => q[1] && q[1].d != null), gain = x.lifts.filter(l => l.up);
    const nm = m => (m === 'fatmass' ? 'Fat mass' : BODY[m].n), un = m => (m === 'fatmass' ? u : bUnit(m)), o = (m, v) => (m === 'fatmass' ? U.wOut(v) : bOut(m, v)), list = (l, cls = '') => `<ul class="wl ${cls}">${l.map(q => `<li>${q}</li>`).join('')}</ul>`;
    return `<section class="card wide" data-k="words"><h2>Summary</h2><p class="mut">Based on ${x.on} ${x.on === 1 ? 'day' : 'days'} with something logged${x.on < x.ks.length ? `, out of ${x.ks.length}` : ''}.</p>
      <h3>Goals</h3><div class="gls">${goals.map(([n, ok, v]) => `<div class="${ok ? 'ok' : ''}"><i>${ok ? icon('check', 14) : ''}</i><b>${n}</b><span>${v}</span><em class="sr">${ok ? 'reached' : live ? 'not yet' : 'not reached'}</em></div>`).join('')}</div>
      <h3>What went well</h3>${well.length || up.length ? list([...up, ...well].slice(0, 6), 'g') : `<p>${x.on < 3 ? 'It’s early days. You’ve started logging, and that’s what makes the rest of this page useful.' : 'You kept logging, which is what makes the patterns visible.'}</p>`}
      ${need.length ? `<h3>Worth more consistency</h3>${list(need)}<p class="mut">You don’t need to fix them all. One is plenty to focus on next.</p>` : ''}
      <h3>Body</h3>${ch.length ? `<table data-k="chg"><thead><tr><th>Measure</th><th>Latest</th><th>Change</th><th>Since</th></tr></thead><tbody>${ch.map(([m, c]) => `<tr><td>${nm(m)}</td><td>${nf(o(m, c.now), 1)} ${un(m)}</td><td>${sgn(o(m, c.now) - o(m, c.now - c.d))} ${un(m)}</td><td>${D.short(c.since)}</td></tr>`).join('')}</tbody></table><p class="mut">Weight is a 7-day average. It counts fat, muscle and water together, so it can rise while fat falls. Read it beside fat and muscle mass.</p>` : '<p class="mut">Changes appear once a measurement has been logged twice.</p>'}
      <h3>Strength</h3>${gain.length ? list(gain.slice(0, 5).map(l => `<b>${esc(l.name)}</b>: ${L.fmtSet(l.base)} to ${L.fmtSet(l.best)}${l.pr ? ' <span class="tag">Record</span>' : ''}`), 'g') : `<p class="mut">${x.lifts.length ? 'No lifts went up in this period. Holding your weights steady counts too.' : 'Improvements appear once an exercise has been logged twice.'}</p>`}</section>`;
  },
  body(s, days, r, W) {
    const M = { weight: 'Weight', fatmass: 'Fat mass', fat: 'Body fat', muscle: 'Muscle mass', lean: 'Lean mass', waist: 'Waist', hip: 'Hips', thigh: 'Thigh' }, m = M[S.rm] ? S.rm : 'weight', fm = m === 'fatmass', k0 = fm ? 'weight' : m, u = bUnit(k0), t = D.key(), all = fm ? Object.keys(days).sort().map(k => ({ k, v: FM(days[k]) })).filter(x => x.v != null) : C.series(days, m), to = r.to < t ? r.to : t, from = D.diff(r.from, to) < 6 ? D.add(to, -6) : r.from, ser = all.filter(q => q.k >= from && q.k <= to), c = RP.change(days, m, r), g = m === 'weight' ? (s.profile || {}).goalWeight ?? null : null, sm = m === 'weight';
    const dots = ser.map(q => ({ k: q.k, v: bOut(k0, q.v), avg: sm ? bOut(k0, C.avg(all, q.k)) : null })), wk = c && c.d != null && c.days >= 10 ? bOut(k0, c.d) / c.days * 7 : null, last = C.latest(all, to), gp = sm && last ? C.goalProgress((s.profile || {}).startWeight, last.v, g) : null;
    return `<section class="card wide" data-k="rbody"><h2>Weight and body</h2><div class="pills" role="group" aria-label="Measurement">${Object.entries(M).map(([k, n]) => btn('rm', n, { arg: k, cls: 'pill' + (k === m ? ' on' : ''), extra: `aria-pressed="${k === m}"` })).join('')}</div>
      <div class="figs"><div><strong>${c ? nf(bOut(k0, c.now), 1) : '–'}</strong><small>${u}${sm ? ', 7-day average' : ''}</small></div><div><strong>${c && c.d != null ? sgn(bOut(k0, c.d)) : '–'}</strong><small>${c && c.d != null ? `${u} since ${D.short(c.since)}` : 'change'}</small></div>${wk != null ? `<div><strong>${sgn(wk, 2)}</strong><small>${u} a week</small></div>` : gp != null ? `<div><strong>${Math.round(gp * 100)}%</strong><small>of the way to ${nf(bOut(k0, g), 1)} ${u}</small></div>` : ''}</div>
      ${dots.length ? chart('rch', { from, to, dots, line: dots.map(q => ({ k: q.k, v: q.avg ?? q.v })), goal: g == null ? null : bOut(k0, g), unit: u, width: W }) : `<div class="empty"><b>Nothing in this period</b><p>${/fat|muscle|lean/.test(m) ? 'Type it in Body, or bring in your Withings file there.' : 'Log it in Body and it appears here.'}</p></div>`}
      ${/fat|muscle|lean/.test(m) ? '<p class="mut">Home scales estimate body fat and muscle, and hydration shifts them from day to day. The direction over several weeks tells you more than one reading.</p>' : ''}</section>`;
  },
  half: W => (innerWidth >= 700 ? Math.floor((W - 44) / 2) : W),
  vs: (a, b, f, un) => (a == null || b == null ? '' : `<p class="mut">The period before: ${f(b)} ${un}${Math.abs(a - b) < 1e-9 ? '' : `, so ${a > b ? 'up' : 'down'} ${f(Math.abs(a - b))}`}.</p>`),
  bars(id, bk, days, fn, o) { return barChart(id, bk.l.map(b => ({ ...b, v: RP.avg(days, b.ks, fn) })), o) + (bk.by === 'day' ? '' : `<p class="mut">Each bar is a daily average for one ${bk.by}.</p>`); },
  food(days, x, y, bk, W) {
    const v = k => RP.avg(days, x.ks, d => { const f = C.food(d); return f.kcal > 0 ? f[k] || 1e-9 : null; }) || 0, t = { protein: v('protein'), carbs: v('carbs'), fat: v('fat') }, sp = F.split(t), n = x.ks.filter(k => days[k] && C.food(days[k]).kcal > 0).length;
    return `<section class="card" data-k="rfood"><h2>Food</h2>${x.kcal == null ? '<p class="mut">Nothing logged in this period.</p>' : `<div class="figs"><div><strong>${nf(x.kcal)}</strong><small>of ${nf(x.g.kcal)} kcal a day</small></div><div><strong>${nf(x.prot || 0)} g</strong><small>of ${nf(x.g.protein)} g protein</small></div></div>${this.bars('rk', bk, days, d => C.food(d).kcal, { goal: x.g.kcal, color: 'var(--c-kcal)', fmt: nf, unit: 'kcal', width: this.half(W) })}
      <div class="mix" role="img" aria-label="Protein ${Math.round(sp[0] * 100)}%, carbs ${Math.round(sp[1] * 100)}%, fat ${Math.round(sp[2] * 100)}% of calories">${['protein', 'carbs', 'fat'].map((k, i) => (sp[i] ? `<i style="flex:${sp[i]};background:${FCOL[k]}"></i>` : '')).join('')}</div><div class="leg">${['Protein', 'Carbs', 'Fat'].map((k, i) => `<span><i style="background:${FCOL[k.toLowerCase()]}"></i>${k} <b>${Math.round(sp[i] * 100)}%</b></span>`).join('')}</div><p class="mut">Averages of ${n} ${n === 1 ? 'day' : 'days'} with food logged.</p>${y ? this.vs(x.kcal, y.kcal, nf, 'kcal') : ''}`}</section>`;
  },
  move(s, days, r, x, y, bk, W) {
    const a = A.sum(days, x.ks), tr = T.sum(x.ks.flatMap(k => entries((days[k] || {}).tread).map(q => q[1]))), h = RP.hits(k => (days[k] || {}).steps >= C.goals(s, k).steps, x.ks);
    return `<section class="card" data-k="rmove"><h2>Activity</h2>${x.steps == null ? '<p class="mut">No steps logged in this period.</p>' : `<div class="figs"><div><strong>${nf(x.steps)}</strong><small>steps a day</small></div><div><strong>${h.n} of ${h.of}</strong><small>days at ${nf(x.g.steps)}</small></div></div>${this.bars('rs', bk, days, d => d.steps, { goal: x.g.steps, color: 'var(--c-steps)', fmt: nf, unit: 'steps', width: this.half(W) })}${y ? this.vs(x.steps, y.steps, nf, 'steps') : ''}`}
      <div class="figs four"><div><strong>${a.gym}</strong><small>gym</small></div><div><strong>${a.home}</strong><small>home</small></div><div><strong>${a.treadmill}</strong><small>treadmill</small></div><div><strong>${a.active}</strong><small>active days</small></div></div>
      <p class="mut">${x.ses.wk > 1 ? `Your weekly workout target was reached in ${x.ses.met} of ${x.ses.wk} weeks.` : `${x.ses.n} of ${x.ses.of} strength workouts.`}${tr.min ? ` Treadmill: ${nf(tr.min)} min${tr.km ? `, ${nf(tr.km, 1)} km` : ''}.` : ''}</p></section>`;
  },
  strength(x) {
    const l = S.rl ? x.lifts : x.lifts.slice(0, 5), pr = x.lifts.filter(q => q.pr).length;
    return `<section class="card" data-k="rlift"><h2>Strength</h2>${x.lifts.length ? `<div class="figs"><div><strong>${x.lifts.filter(q => q.up).length}</strong><small>${x.lifts.filter(q => q.up).length === 1 ? 'exercise' : 'exercises'} up</small></div><div><strong>${pr}</strong><small>new ${pr === 1 ? 'record' : 'records'}</small></div></div><div class="recs">${l.map(q => `<div class="rec" data-k="rl-${q.id}"><button type="button" class="open" data-act="lift" data-arg="${q.id}"><span class="ti"><b>${esc(q.name)}</b><span>${q.up ? `${L.fmtSet(q.base)} to ${L.fmtSet(q.best)}` : `Best ${L.fmtSet(q.best)}`}</span></span>${q.dw ? `<span class="tag">+${nf(U.wOut(q.dw), 1)} ${U.wUnit()}</span>` : q.pr ? '<span class="tag">Record</span>' : ''}<span class="chev r">${icon('right', 16)}</span></button></div>`).join('')}</div>${x.lifts.length > 5 && !S.rl ? btn('rlAll', `Show all ${x.lifts.length}`, { cls: 'sec' }) : ''}<p class="mut">Tap an exercise for its chart over time.</p>` : '<p class="mut">No exercises logged in this period.</p>'}</section>`;
  },
  water(days, x, y, bk, W) {
    const h = RP.hits(k => C.water(days[k] || {}) >= C.goals(Store.settings(), k).water, x.ks), f = v => nf(v / 1000, 2);
    return `<section class="card" data-k="rwater"><h2>Water</h2>${x.water == null ? '<p class="mut">Nothing logged in this period.</p>' : `<div class="figs"><div><strong>${f(x.water)} L</strong><small>a day on average</small></div><div><strong>${h.n} of ${h.of}</strong><small>days at ${f(x.g.water)} L</small></div></div>${this.bars('rw', bk, days, C.water, { goal: x.g.water, color: 'var(--c-water)', fmt: f, unit: 'L', width: this.half(W) })}${y ? this.vs(x.water, y.water, f, 'L') : ''}`}</section>`;
  },
  habits(s, days, x, wide) {
    const row = (n, a, b) => `<div class="cons" data-k="cn-${esc(n)}"><span>${esc(n)}</span><b>${a} of ${b}</b>${bar(b ? a / b : 0, 'var(--c-supps)')}</div>`;
    return `<section class="card ${wide ? 'wide' : ''}" data-k="rhab"><h2>Consistency</h2><p class="mut">Days you reached each one. Today only counts once it’s done.</p>${row('Strength workouts', x.ses.n, x.ses.of)}${x.hab.map(h => row(h.name, h.n, h.of)).join('')}</section>`;
  },
  sleep(days, x, bk, W) {
    const v = k => RP.avg(days, x.ks, d => (d.well || {})[k]), sl = v('sleep'), o = ['quality', 'energy', 'mood', 'sore', 'recovery'].map(k => [k, v(k)]).filter(q => q[1] != null); if (sl == null && !o.length) return '';
    return `<section class="card" data-k="rsleep"><h2>Sleep and recovery</h2>${sl == null ? '' : `<div class="figs"><div><strong>${nf(sl, 1)} h</strong><small>a night on average</small></div></div>${this.bars('rz', bk, days, d => (d.well || {}).sleep, { color: 'var(--c-sleep)', fmt: q => nf(q, 1), unit: 'h', width: this.half(W) })}`}${o.length ? `<div class="leg">${o.map(([k, q]) => `<span>${WELL[k][0]} <b>${nf(q, 1)} of 5</b></span>`).join('')}</div>` : ''}</section>`;
  }
};
const PROG = { html: () => `<div class="seg" role="group" aria-label="Progress">${[['', 'Report'], ['days', 'All days']].map(([k, n]) => btn('prog', n, { arg: k, cls: (S.prog || '') === k ? 'on' : '', extra: `aria-pressed="${(S.prog || '') === k}"` })).join('')}</div>${S.prog === 'days' ? HIST.html() : REPORT.html()}` };
Object.assign(ACT, {
  prog(k) { S.prog = k; render(); $('#main').scrollTop = 0; }, rp(k) { S.rp = k; draw(); }, rpGo(k) { const t = D.key(); S.ra = k >= t ? null : k; draw(); }, rm(k) { S.rm = k; draw(); }, rlAll() { S.rl = true; draw(); },
  weekSum(k) { Store.set('seenWeek', k); S.prog = ''; S.rp = 'week'; S.ra = k; go('history'); }, weekHide(k) { Store.set('seenWeek', k); }
});
