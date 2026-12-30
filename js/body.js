// Body: weight trend, measurements, records.
const bUnit = m => (BODY[m].t === 'weight' ? U.wUnit() : BODY[m].t === 'len' ? U.lUnit() : '%');
const bOut = (m, v) => (BODY[m].t === 'weight' ? U.wOut(v) : BODY[m].t === 'len' ? U.lOut(v) : v);
const bTxt = (m, v) => nf(bOut(m, v), 1);
// What is known about the body on a given day. Logged values stay as logged. Anything never measured is an
// estimate, nudged by weight only so the picture isn't frozen, and always labelled that way.
const LOOKS = { shoulders: ['Shoulders', 'Narrower', 'Broader'], armsoft: ['Upper arms', 'Leaner', 'Softer'], glutes: ['Glutes', 'Flatter', 'Fuller'], hipwidth: ['Hip width', 'Narrower', 'Wider'], tummy: ['Tummy', 'Firmer', 'Softer'], calf: ['Calves', 'Slimmer', 'Fuller'], muscle: ['Muscle tone', 'Softer', 'More defined'] };
function bodyAt(s, days, d) {
  const p = s.profile || {}, e = s.estimates || {}, o = {}, lw = C.latest(C.series(days, 'weight'), d), w = lw ? lw.v : p.startWeight, w0 = p.startWeight ?? w;
  if (w != null) o.weight = { v: w, src: lw ? 'log' : 'plan', k: lw && lw.k };
  for (const k of ['waist', 'hip', 'thigh', 'arm', 'chest']) { const q = C.latest(C.series(days, k), d); if (q) o[k] = { v: q.v, src: 'log', k: q.k }; else if (e[k] != null) o[k] = { v: e[k] * Math.sqrt(w && w0 ? w / w0 : 1), src: 'est' }; }
  const f = C.latest(C.series(days, 'fat'), d); if (f) o.fat = { v: f.v, src: 'log', k: f.k }; else if (e.fat != null && w && w0) o.fat = { v: Math.max(8, Math.min(60, (w0 * e.fat / 100 + .75 * (w - w0)) / w * 100)), src: 'est' };
  const l = C.latest(C.series(days, 'lean'), d); if (l) o.lean = { v: l.v, src: 'log', k: l.k }; else if (o.fat && w) o.lean = { v: w * (1 - o.fat.v / 100), src: 'est' };
  const mu = C.latest(C.series(days, 'musc'), d); if (mu) o.musc = { v: mu.v, src: 'log', k: mu.k };
  return o;
}
const lookAt = (s, d) => { const l = entries(s.shape).sort((a, b) => (a[0] < b[0] ? -1 : 1)), u = l.filter(([k]) => k <= d); return Object.assign({}, ...(u.length ? u : l.slice(0, 1)).map(([, v]) => Object.fromEntries(entries(v)))); };
const VIEWSA = { front: ['Front', 0], side: ['Side', Math.PI / 2], back: ['Back', Math.PI] };
// Two lines on one percentage scale: a = muscle (circles), b = fat (diamonds). One reading line shows both.
function duo(id, { from, to, a, b, width }) {
  const W = Math.max(260, width), H = 210, l = 34, r = 12, T = 14, B = 28, span = Math.max(1, D.diff(from, to)), v = [...a, ...b].flatMap(p => [p.v, p.avg]); let lo = Math.min(...v), hi = Math.max(...v); const step = hi - lo > 25 ? 10 : hi - lo > 10 ? 5 : 2; lo = Math.max(0, Math.floor((lo - step * .2) / step) * step); hi = Math.min(100, Math.ceil((hi + step * .2) / step) * step);
  const x = k => l + D.diff(from, k) / span * (W - l - r), y = q => T + (hi - q) / (hi - lo) * (H - T - B), f = q => q.toFixed(1); let g = '';
  for (let q = lo; q <= hi + 1e-9; q += step) g += `<line class="grid" x1="${l}" x2="${W - r}" y1="${f(y(q))}" y2="${f(y(q))}"/><text x="${l - 7}" y="${f(y(q) + 4)}" text-anchor="end">${nf(q)}</text>`;
  const n = Math.min(W > 560 ? 5 : 3, span); for (let i = 0; i <= n; i++) { const k = D.add(from, Math.round(span * i / n)); g += `<text x="${f(x(k))}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n ? 'end' : 'middle'}">${esc(D.short(k))}</text>`; }
  const many = Math.max(a.length, b.length) > 45, R = many ? 2 : 4, draw1 = (q, c, sh) => (q.length > 1 ? `<path class="ln" style="stroke:${c}" d="${q.map((p, i) => `${i ? 'L' : 'M'}${f(x(p.k))} ${f(y(p.avg))}`).join('')}"/>` : '') + q.map(p => (sh ? `<path class="dot fat" style="fill:${c}" d="M${f(x(p.k))} ${f(y(p.v) - R * 1.3)}l${R * 1.3} ${R * 1.3}l${-R * 1.3} ${R * 1.3}l${-R * 1.3} ${-R * 1.3}z"/>` : `<circle class="dot mus" style="fill:${c}" cx="${f(x(p.k))}" cy="${f(y(p.v))}" r="${R}"/>`)).join('');
  const A = new Map(a.map(p => [p.k, p])), Z = new Map(b.map(p => [p.k, p])), ks = [...new Set([...A.keys(), ...Z.keys()])].sort(), t = (p, w) => (p ? `${nf(p.v, 1)}% ${w}` : ''), pts = ks.map(k => { const m = A.get(k), q = Z.get(k); return { x: +f(x(k)), y: +f(y((m || q).v)), y2: m && q ? +f(y(q.v)) : null, t: [t(m, 'muscle'), t(q, 'fat')].filter(Boolean).join(', '), s: D.fmt(k, { day: 'numeric', month: 'short', year: 'numeric' }) }; });
  return `<div class="chart" id="${id}" data-pts="${esc(JSON.stringify(pts))}"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Muscle and fat as a percentage of body weight, ${ks.length} ${ks.length === 1 ? 'reading' : 'readings'}. Latest: ${pts[pts.length - 1].t}`)}">${g}${draw1(a, 'var(--c-workout)')}${draw1(b, 'var(--c-kcal)', 1)}<g class="cur" style="display:none"><line y1="${T}" y2="${H - B}"/><circle r="6" style="fill:var(--ink)"/><circle r="6" style="fill:var(--ink)"/></g></svg><div class="tip" hidden></div></div>`;
}
const BODYV = {
  stages(s, today) {
    const st = (s.profile || {}).start; if (!st) return [];
    return [['Start', 0], ['Week 4', 28], ['Week 8', 56], ['Week 12', 84], ['Month 6', 182]].map(([n, x]) => ({ n, k: D.add(st, x), off: D.add(st, x) > today }));
  },
  when(s, today) { const ok = k => k && k <= today; return { a: ok(S.avA) ? S.avA : today, b: S.avCmp ? (ok(S.avB) ? S.avB : (s.profile || {}).start && s.profile.start <= today ? s.profile.start : today) : null }; },
  model(s, days, today) {
    const { a, b } = this.when(s, today), st = this.stages(s, today), now = bodyAt(s, days, a), then = b ? bodyAt(s, days, b) : null, p = s.profile || {}, g = p.goalWeight, wt = now.weight, pr = wt ? C.goalProgress(p.startWeight, wt.v, g) : null, look = { ...lookAt(s, a), ...(S.tmp || {}) };
    const nm = k => (k === today ? 'Today' : (st.find(q => q.k === k) || {}).n || D.short(k)), src = q => (!q ? '–' : q.src === 'log' ? `Measured ${D.short(q.k)}` : q.src === 'plan' ? 'Your plan' : '<span class="est">Estimate</span>');
    const est = ['waist', 'hip', 'thigh', 'arm', 'chest', 'fat'].filter(k => now[k] && now[k].src === 'est').length, n = v => nf(v, 1);
    const tl = (sel, act) => `<div class="pills tl" role="group" aria-label="${act === 'avA' ? 'Point in time' : 'Compare with'}">${btn(act, 'Today', { cls: 'pill' + (sel === today ? ' on' : ''), arg: today, extra: `aria-pressed="${sel === today}"` })}${st.map(q => btn(act, q.n, { cls: 'pill' + (q.k === sel && sel !== today ? ' on' : ''), arg: q.k, dis: q.off, label: q.off ? `${q.n}, from ${D.short(q.k)}` : q.n, extra: `aria-pressed="${q.k === sel}"` })).join('')}<label class="pill datep ${sel !== today && !st.some(q => q.k === sel) ? 'on' : ''}">${sel !== today && !st.some(q => q.k === sel) ? D.short(sel) : 'Date'}<input type="date" id="${act}" max="${today}" value="${sel}" aria-label="Choose a date"></label></div>`;
    return `<section class="card wide av" data-k="av"><div class="stage${b ? ' cmp2' : ''}"><div class="slot" id="av"></div>
      <div class="ov tl0"><small>${b ? 'Then and now' : esc(nm(a))}</small>${b ? '' : `<span>${est ? `${est} of 6 measurements estimated` : 'From your measurements'}</span>`}</div>
      ${wt && !b ? `<div class="ov tr0"><small>Weight</small><b>${U.w(wt.v)}<em> ${U.wUnit()}</em></b>${g != null ? `<span>Goal ${U.w(g)}${pr != null ? ` <i>${Math.round(pr * 100)}%</i>` : ''}</span>${bar(pr || 0, 'var(--accent)')}` : ''}</div>` : ''}
      ${b ? `<div class="ov names"><span>${esc(nm(b))}</span><span>${esc(nm(a))}</span></div>` : ''}
      <div class="ov zoom">${btn('avZoom', icon('plus', 18), { cls: 'ib', arg: '1.35', label: 'Zoom in' })}${btn('avZoom', icon('minus', 18), { cls: 'ib', arg: '0.74', label: 'Zoom out' })}</div></div>
      <div class="seg" role="group" aria-label="View">${Object.entries(VIEWSA).map(([k, v]) => btn('avView', v[0], { arg: k, cls: S.avView === k ? 'on' : '' })).join('')}${btn('avCmp', 'Compare', { cls: S.avCmp ? 'on' : '', extra: `aria-pressed="${!!S.avCmp}"` })}</div>
      ${b ? `<p class="lbl">Compare</p>${tl(b, 'avB')}<p class="lbl">With</p>` : ''}${tl(a, 'avA')}
      ${b ? `<table><thead><tr><th></th><th>${esc(nm(b))}</th><th>${esc(nm(a))}</th><th>Change</th></tr></thead><tbody>${['weight', 'waist', 'hip', 'thigh', 'arm', 'chest', 'fat', 'musc', 'lean'].filter(k => now[k] || then[k]).map(k => `<tr><td>${BODY[k].n}</td>${[then[k], now[k]].map(q => `<td>${q ? `${bTxt(k, q.v)}${q.src === 'est' ? ' <span class="est">Est.</span>' : ''}` : '–'}</td>`).join('')}<td>${now[k] && then[k] ? (x => (x > 0.049 ? '+' : x < -0.049 ? '−' : '') + n(Math.abs(x)))(bOut(k, now[k].v) - bOut(k, then[k].v)) + ' ' + bUnit(k) : '–'}</td></tr>`).join('')}</tbody></table>` : ''}
      <p class="mut">Drag to turn, pinch to zoom. This is an illustration shaped to your numbers, not a scan. Weight alone can’t show where you lost fat or gained muscle, so measuring makes it more accurate.</p>
      <details data-k="avsrc"><summary><b>What this is based on</b><span class="chev">${icon('down', 16)}</span></summary><table><tbody>${['weight', 'waist', 'hip', 'thigh', 'arm', 'chest', 'fat', 'lean'].map(k => `<tr><td>${BODY[k].n}</td><td>${now[k] ? `${bTxt(k, now[k].v)} ${bUnit(k)}` : '–'}</td><td>${src(now[k])}</td></tr>`).join('')}</tbody></table></details>
      <details data-k="avadj"><summary><b>Adjust the shape by hand</b><span class="chev">${icon('down', 16)}</span></summary><p class="mut">For what a tape can’t capture. Changes apply from ${a === today ? 'today' : esc(D.short(a))}, and your measurements stay the same.</p>${Object.entries(LOOKS).map(([k, v]) => `<label class="sl" data-k="${k}"><b>${v[0]}</b><input type="range" min="-100" max="100" step="5" data-look="${k}" id="lk-${k}" value="${Math.round((look[k] || 0) * 100)}"><span><i>${v[1]}</i><i>${v[2]}</i></span></label>`).join('')}${btn('lookReset', 'Reset these', { cls: 'sec', arg: a })}</details></section>`;
  },
  // Draws into one canvas that lives as long as the app, so iOS never runs out of 3D contexts.
  after() {
    const slot = $('#av'); if (!slot) return; const A = this.av ||= { cv: document.createElement('canvas'), key: '' };
    if (A.none) { slot.innerHTML = `<p class="mut">${A.none}</p>`; return; } if (A.cv.parentNode !== slot) slot.replaceChildren(A.cv);
    if (!Avatar.ready()) { Avatar.load().then(draw, () => { slot.innerHTML = '<p class="mut">The 3D body couldn’t load. Connect to the internet and open this page again.</p>'; }); return; }
    if (!A.v) { try { A.v = Avatar.viewer(A.cv); } catch { A.v = null; } if (!A.v) { A.none = 'This device can’t show 3D graphics right now. Your measurements below still work.'; return this.after(); } A.v.ry = .4; }
    const s = Store.settings(), days = Store.days(), today = D.key(), { a, b } = this.when(s, today), h = (s.profile || {}).height || 165;
    const one = d => { const q = bodyAt(s, days, d); return [Object.fromEntries([['height', h], ...Object.entries(q).map(([k, v]) => [k, v.v])]), { ...lookAt(s, d), ...(d === a && S.tmp ? S.tmp : {}) }]; }, want = (b ? [b, a] : [a]).map(one), key = JSON.stringify(want);
    A.v.tint = (getComputedStyle(document.documentElement).getPropertyValue('--accent').match(/[\da-f]{2}/gi) || ['e0', '70', '5a']).slice(0, 3).map(x => parseInt(x, 16) / 255);
    if (key !== A.key) { A.key = key; A.fit = want.map(([m, l]) => Avatar.shape(m, l)); A.v.set(A.fit); } else A.v.draw();
  },
  // Muscle and fat as shares of body weight, so both fit one scale.
  comp(days, today) {
    const wt = C.series(days, 'weight'), fat = C.series(days, 'fat').filter(q => q.k <= today), mus = C.series(days, 'musc').filter(q => q.k <= today), wAt = k => C.bodyVal(days[k], 'weight') ?? (C.latest(wt, k) || {}).v;
    const all = { muscle: mus, fat }, both = [...all.muscle, ...all.fat].map(q => q.k).sort(), from0 = S.period === 'all' ? both[0] || today : D.add(today, 1 - S.period), from = D.diff(from0, today) < 6 ? D.add(today, -6) : from0, end = both[both.length - 1];
    const cut = m => all[m].filter(q => q.k >= from).map(q => ({ ...q, avg: C.avg(all[m], q.k) })), x = { muscle: cut('muscle'), fat: cut('fat') }, pc = v => nf(v, 1) + '%';
    const kg = l => l.filter(q => wAt(q.k)).map(q => ({ k: q.k, v: q.v * wAt(q.k) / 100 })), mass = { muscle: kg(mus), fat: kg(fat) };
    const tile = (m, n) => { const l = x[m], a = l[0], b = l[l.length - 1], w = mass[m].filter(q => q.k >= from), wa = w[0], wb = w[w.length - 1], d = l.length > 1 ? b.avg - a.avg : null; return `<div data-k="ct-${m}"><small>${n}</small><strong>${d == null ? '–' : `${sgn(d)}%`}</strong><span>${!b ? 'No readings' : d == null ? `One reading: ${pc(b.v)}` : `now ${pc(b.v)}${wb ? `, ${U.w(wb.v)} ${U.wUnit()}` : ''}`}</span>${d != null && wa !== wb ? `<span>${sgn(U.wOut(C.avg(mass[m], wb.k) - C.avg(mass[m], wa.k)))} ${U.wUnit()} since ${D.short(a.k)}</span>` : ''}</div>`; };
    return `<section class="card wide" data-k="comp"><h2>Body composition</h2><div class="seg" role="group" aria-label="Time period">${[[7, '7 days'], [30, '30 days'], [90, '90 days'], ['all', 'All time']].map(([k, n]) => btn('period', n, { arg: k, cls: S.period === k ? 'on' : '', extra: `aria-pressed="${S.period === k}"` })).join('')}</div>
      ${x.muscle.length || x.fat.length ? `<div class="leg"><span><i style="background:var(--c-workout)"></i>Muscle</span><span><i class="dia" style="background:var(--c-kcal)"></i>Fat</span><span class="mut">% of body weight</span></div>${duo('cgc', { from, to: today, a: x.muscle, b: x.fat, width: S.cw || 320 })}<div class="cmpt">${tile('muscle', 'Muscle mass')}${tile('fat', 'Fat mass')}</div><p class="mut">The line is the 7-day average. Tap or drag to read a day.</p>` : `<div class="empty"><b>${end ? 'Nothing in this period' : 'No readings yet'}</b><p>${end ? `Your latest reading is from ${D.fmt(end, { day: 'numeric', month: 'long', year: 'numeric' })}. Choose a longer period to see it.` : 'Type body fat and muscle mass in below, or bring in your Withings file.'}</p></div>`}</section>`;
  },
  html() {
    const s = Store.settings(), days = Store.days(), today = D.key(), p = s.profile || {}, m = S.metric, u = bUnit(m);
    const all = C.series(days, m), from0 = S.period === 'all' ? (all[0] ? all[0].k : today) : D.add(today, 1 - S.period);
    const from = D.diff(from0, today) < 6 ? D.add(today, -6) : from0;
    const ser = all.filter(q => q.k >= from && q.k <= today), last = all[all.length - 1], first = all[0];
    const avg = C.avg(all, today), prev = C.avg(all, D.add(today, -7));
    const goal = m === 'weight' && p.goalWeight != null ? p.goalWeight : null;
    const dots = ser.map(q => ({ k: q.k, v: bOut(m, q.v), avg: m === 'weight' ? bOut(m, C.avg(all, q.k)) : null }));
    const line = dots.map(q => ({ k: q.k, v: q.avg ?? q.v }));
    const pct = first && last && first.k !== last.k ? (last.v - first.v) / first.v * 100 : null;
    const sign = v => (v >= 0.05 ? '+' : v <= -0.05 ? '−' : '') + nf(Math.abs(v), 1);
    const weeks = C.groups(all, D.monday).slice(-8).reverse(), months = C.groups(all, k => k.slice(0, 7)).slice(-6).reverse();
    const grp = (l, name) => l.map((g, i) => `<tr><td>${name(g.k)}</td><td>${bTxt(m, g.v)} ${u}</td><td>${l[i + 1] ? sign(bOut(m, g.v) - bOut(m, l[i + 1].v)) : '–'}</td><td>${g.n}</td></tr>`).join('');
    const d = S.date > today ? today : S.date, b = Store.day(d).body || {}, wd = (C.latest(C.series(days, 'weight'), d) || {}).v, ln = C.bodyVal(Store.day(d), 'lean'), est = s.estimates || {}, h = p.height;
    const mus = new Map(C.series(days, 'musc').map(q => [q.k, q.v])), recs = Object.keys(days).filter(k => entries(days[k].body).length).sort().reverse(), shown = recs.slice(0, S.recs);
    return `<div class="grid two">${this.model(s, days, today)}${self.CLOUD ? P.card(days) : ''}
    <section class="card wide" data-k="trend"><div class="pills" role="group" aria-label="Measurement">${['weight', 'lean', 'waist', 'hip', 'thigh', 'arm', 'chest'].map(k => [k, BODY[k]]).map(([k, v]) => btn('metric', v.n, { arg: k, cls: 'pill' + (k === m ? ' on' : ''), extra: `aria-pressed="${k === m}"` })).join('')}</div>
      <div class="figs"><div><strong>${last ? bTxt(m, last.v) : m === 'weight' && p.startWeight != null ? U.w(p.startWeight) : '–'}</strong><small>${u} ${last ? 'on ' + D.short(last.k) : m === 'weight' && p.startWeight != null ? 'starting weight' : 'nothing logged'}</small></div>
      <div><strong>${avg == null ? '–' : bTxt(m, avg)}</strong><small>7-day average${avg != null && prev != null ? `, ${sign(bOut(m, avg) - bOut(m, prev))} on last week` : ''}</small></div>
      <div><strong>${pct == null ? '–' : sign(pct) + '%'}</strong><small>since first entry</small></div></div>
      <div class="seg" role="group" aria-label="Time period">${[[7, '7 days'], [30, '30 days'], [90, '90 days'], ['all', 'All time']].map(([k, n]) => btn('period', n, { arg: k, cls: S.period === k ? 'on' : '', extra: `aria-pressed="${S.period === k}"` })).join('')}</div>
      ${dots.length ? chart('ch', { from, to: today, dots, line, goal: goal == null ? null : bOut(m, goal), unit: u, width: S.cw || 320 }) + `<p class="mut">${m === 'weight' ? 'Dots are weigh-ins. The line is the 7-day average, which matters more than any single day.' : 'Dots are your own entries.'}</p>` : `<div class="empty"><b>${all.length ? 'Nothing in this period' : 'No entries yet'}</b><p>${all.length ? 'Choose a longer period to see earlier entries.' : m === 'lean' ? 'Lean mass appears once a day has both weight and body fat.' : 'Your first entry will start this chart.'}</p></div>`}
    </section>
    ${this.comp(days, today)}
    <section class="card" data-k="log"><h2>Log for ${d === today ? 'today' : D.short(d)}</h2>
      <p class="mut">Only fill in what you measured. Your plan suggests weight 2 to 3 mornings a week, and waist, hips and thighs every 2 weeks. Enter body fat and muscle mass as the percentages Withings shows.</p>
      <div class="two-f">${Object.entries(BODY).filter(([k]) => k !== 'lean' || b.lean != null).map(([k, v]) => { const q = k === 'musc' ? C.bodyVal(Store.day(d), k, wd) : b[k]; return field(`logday|body.${k}|${v.t}|${v.lo}|${v.hi}|${v.n}`, q != null ? bTxt(k, q) : '', { label: v.n, unit: bUnit(k) }); }).join('')}</div>
      ${b.lean != null ? '<p class="mut">You typed this lean mass yourself. Clear it to have it worked out from weight and body fat.</p>' : `<p class="lean" data-k="lean"><span>Lean mass</span><b>${ln == null ? '–' : `${bTxt('lean', ln)} ${bUnit('lean')}`}</b><small>${ln == null ? 'Fills in by itself once this day has weight and body fat.' : 'Worked out from this day’s weight and body fat.'}</small></p>`}</section>
    ${Scale.card()}
    <section class="card" data-k="now"><h2>Where you are now</h2><table><thead><tr><th>Measure</th><th>Value</th><th>Source</th></tr></thead><tbody>
      ${h != null ? `<tr><td>Height</td><td>${U.l(h)} ${U.lUnit()}</td><td>Your plan</td></tr>` : ''}
      ${Object.keys(BODY).map(k => { const q = C.latest(C.series(days, k), today), e = est[k], sw = k === 'weight' ? p.startWeight : null; const v = q ? q.v : sw ?? e; return `<tr data-k="${k}"><td>${BODY[k].n}</td><td>${v == null ? '–' : `${bTxt(k, v)} ${bUnit(k)}`}</td><td>${q ? `${k === 'lean' && (days[q.k].body || {}).lean == null ? 'Worked out' : 'Logged'} ${D.short(q.k)}` : sw != null ? 'Your plan' : e != null ? '<span class="est">Estimate</span>' : 'Not yet'}</td></tr>`; }).join('')}</tbody></table>
      <p class="mut">Estimates are rough guesses from your height, weight and clothing size. They never appear in charts, and your first real entry replaces them. You can change them in Settings.</p></section>
    ${weeks.length ? `<section class="card" data-k="weeks"><h2>${BODY[m].n}, weekly average</h2><table><thead><tr><th>Week of</th><th>Average</th><th>Change</th><th>Entries</th></tr></thead><tbody>${grp(weeks, D.short)}</tbody></table></section>
    <section class="card" data-k="months"><h2>${BODY[m].n}, monthly average</h2><table><thead><tr><th>Month</th><th>Average</th><th>Change</th><th>Entries</th></tr></thead><tbody>${grp(months, k => D.fmt(k + '-01', { month: 'short', year: 'numeric' }))}</tbody></table></section>` : ''}
    <section class="card wide" data-k="recs"><h2>All records</h2>${recs.length ? `<div class="recs">${shown.map(k => `<div class="rec" data-k="${k}"><div class="ti"><b>${esc(D.fmt(k, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</b><span>${Object.keys(BODY).map(q => [q, q === 'lean' ? days[k].body.lean : q === 'musc' ? (mus.get(k) ?? null) : days[k].body[q]]).filter(([, v]) => v != null).map(([q, v]) => `${BODY[q].n} ${bTxt(q, v)} ${bUnit(q)}`).join(', ')}${days[k].body.src ? '. Includes Withings data' : ''}</span></div>${btn('editBody', 'Edit', { cls: 'sec', arg: k })}${btn('delBody', icon('x', 18), { cls: 'ib', arg: k, label: 'Delete measurements for ' + D.long(k) })}</div>`).join('')}</div>${recs.length > S.recs ? btn('moreRecs', 'Show more', { cls: 'sec' }) : ''}` : '<div class="empty"><b>No records yet</b><p>Each day you log will be listed here, and you can edit or delete it.</p></div>'}</section></div>`;
  }
};
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.look; if (!k) return; (S.tmp ||= {})[k] = e.target.value / 100; BODYV.after(); });
document.addEventListener('change', e => {
  const t = e.target, k = t.dataset && t.dataset.look;
  if (k) { const v = t.value / 100, today = D.key(), { a } = BODYV.when(Store.settings(), today); Store.set(`shape.${a}.${k}`, v); if (S.tmp) delete S.tmp[k]; draw(); }
  if ((t.id === 'avA' || t.id === 'avB') && D.valid(t.value) && t.value <= D.key()) { S[t.id] = t.value; draw(); }
});
Object.assign(ACT, {
  avA(k) { S.avA = k; draw(); }, avB(k) { S.avB = k; draw(); }, avCmp() { S.avCmp = !S.avCmp; draw(); },
  avView(k) { S.avView = k; const v = BODYV.av && BODYV.av.v; if (v) v.turn(VIEWSA[k][1]); draw(); }, avZoom(z) { const v = BODYV.av && BODYV.av.v; if (v) v.setZoom(v.zoom * z); },
  lookReset(d) { const o = (Store.settings().shape || {})[d]; Store.set('shape.' + d, Object.fromEntries(Object.keys(LOOKS).map(k => [k, 0]))); toast('Shape reset', () => Store.set('shape.' + d, o ? { ...Object.fromEntries(Object.keys(LOOKS).map(k => [k, null])), ...o } : null)); },
  metric(k) { S.metric = k; draw(); }, period(k) { S.period = k === 'all' ? 'all' : +k; draw(); }, moreRecs() { S.recs += 20; draw(); },
  editBody(k) { S.date = k; draw(); const c = $('[data-k="log"]'); c.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  delBody(k) { const o = Store.day(k).body; Store.setDay(k, 'body', null); toast(`Measurements for ${D.short(k)} deleted`, () => Store.setDay(k, 'body', o)); }
});
