// Body: weight trend, measurements, records.
const bUnit = m => (BODY[m].t === 'weight' ? U.wUnit() : BODY[m].t === 'len' ? U.lUnit() : '%');
const bOut = (m, v) => (BODY[m].t === 'weight' ? U.wOut(v) : BODY[m].t === 'len' ? U.lOut(v) : v);
const bTxt = (m, v) => nf(bOut(m, v), 1);
const BODYV = {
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
    const d = S.date > today ? today : S.date, b = Store.day(d).body || {}, est = s.estimates || {}, h = p.height;
    const recs = Object.keys(days).filter(k => entries(days[k].body).length).sort().reverse(), shown = recs.slice(0, S.recs);
    return `<div class="grid two">
    <section class="card wide" data-k="trend"><div class="pills" role="group" aria-label="Measurement">${Object.entries(BODY).map(([k, v]) => btn('metric', v.n, { arg: k, cls: 'pill' + (k === m ? ' on' : ''), extra: `aria-pressed="${k === m}"` })).join('')}</div>
      <div class="figs"><div><strong>${last ? bTxt(m, last.v) : m === 'weight' && p.startWeight != null ? U.w(p.startWeight) : '–'}</strong><small>${u} ${last ? 'on ' + D.short(last.k) : m === 'weight' && p.startWeight != null ? 'starting weight' : 'nothing logged'}</small></div>
      <div><strong>${avg == null ? '–' : bTxt(m, avg)}</strong><small>7-day average${avg != null && prev != null ? `, ${sign(bOut(m, avg) - bOut(m, prev))} on last week` : ''}</small></div>
      <div><strong>${pct == null ? '–' : sign(pct) + '%'}</strong><small>since first entry</small></div></div>
      <div class="seg" role="group" aria-label="Time period">${[[7, '7 days'], [30, '30 days'], [90, '90 days'], ['all', 'All time']].map(([k, n]) => btn('period', n, { arg: k, cls: S.period === k ? 'on' : '', extra: `aria-pressed="${S.period === k}"` })).join('')}</div>
      ${dots.length ? chart('ch', { from, to: today, dots, line, goal: goal == null ? null : bOut(m, goal), unit: u, width: S.cw || 320 }) + `<p class="mut">${m === 'weight' ? 'Dots are weigh-ins. The line is the 7-day average, which matters more than any single day.' : 'Dots are your own entries.'}</p>` : `<div class="empty"><b>${all.length ? 'Nothing in this period' : 'No entries yet'}</b><p>${all.length ? 'Choose a longer period to see earlier entries.' : m === 'lean' ? 'Lean mass appears once a day has both weight and body fat.' : 'Your first entry will start this chart.'}</p></div>`}
    </section>
    <section class="card" data-k="log"><h2>Log for ${d === today ? 'today' : D.short(d)}</h2>
      <p class="mut">Only fill in what you measured. Your plan suggests weight 2 to 3 mornings a week, and waist, hips and thighs every 2 weeks.</p>
      <div class="two-f">${Object.entries(BODY).map(([k, v]) => field(`logday|body.${k}|${v.t}|${v.lo}|${v.hi}|${v.n}`, b[k] != null ? bTxt(k, b[k]) : '', { label: v.n, unit: bUnit(k), ph: k === 'lean' && C.bodyVal(Store.day(d), 'lean') != null ? bTxt('lean', C.bodyVal(Store.day(d), 'lean')) + ' worked out' : '' })).join('')}</div></section>
    <section class="card" data-k="now"><h2>Where you are now</h2><table><thead><tr><th>Measure</th><th>Value</th><th>Source</th></tr></thead><tbody>
      ${h != null ? `<tr><td>Height</td><td>${U.l(h)} ${U.lUnit()}</td><td>Your plan</td></tr>` : ''}
      ${Object.keys(BODY).map(k => { const q = C.latest(C.series(days, k), today), e = est[k], sw = k === 'weight' ? p.startWeight : null; const v = q ? q.v : sw ?? e; return `<tr data-k="${k}"><td>${BODY[k].n}</td><td>${v == null ? '–' : `${bTxt(k, v)} ${bUnit(k)}`}</td><td>${q ? `${k === 'lean' && (days[q.k].body || {}).lean == null ? 'Worked out' : 'Logged'} ${D.short(q.k)}` : sw != null ? 'Your plan' : e != null ? '<span class="est">Estimate</span>' : 'Not yet'}</td></tr>`; }).join('')}</tbody></table>
      <p class="mut">Estimates are rough guesses from your height, weight and clothing size. They never appear in charts, and your first real entry replaces them. You can change them in Settings.</p></section>
    ${weeks.length ? `<section class="card" data-k="weeks"><h2>${BODY[m].n}, weekly average</h2><table><thead><tr><th>Week of</th><th>Average</th><th>Change</th><th>Entries</th></tr></thead><tbody>${grp(weeks, D.short)}</tbody></table></section>
    <section class="card" data-k="months"><h2>${BODY[m].n}, monthly average</h2><table><thead><tr><th>Month</th><th>Average</th><th>Change</th><th>Entries</th></tr></thead><tbody>${grp(months, k => D.fmt(k + '-01', { month: 'short', year: 'numeric' }))}</tbody></table></section>` : ''}
    <section class="card wide" data-k="recs"><h2>All records</h2>${recs.length ? `<div class="recs">${shown.map(k => `<div class="rec" data-k="${k}"><div class="ti"><b>${esc(D.fmt(k, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</b><span>${entries(days[k].body).filter(([q]) => BODY[q]).map(([q, v]) => `${BODY[q].n} ${bTxt(q, v)} ${bUnit(q)}`).join(', ')}</span></div>${btn('editBody', 'Edit', { cls: 'sec', arg: k })}${btn('delBody', icon('x', 18), { cls: 'ib', arg: k, label: 'Delete measurements for ' + D.long(k) })}</div>`).join('')}</div>${recs.length > S.recs ? btn('moreRecs', 'Show more', { cls: 'sec' }) : ''}` : '<div class="empty"><b>No records yet</b><p>Each day you log will be listed here, and you can edit or delete it.</p></div>'}</section></div>`;
  }
};
Object.assign(ACT, {
  metric(k) { S.metric = k; draw(); }, period(k) { S.period = k === 'all' ? 'all' : +k; draw(); }, moreRecs() { S.recs += 20; draw(); },
  editBody(k) { S.date = k; draw(); const c = $('[data-k="log"]'); c.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  delBody(k) { const o = Store.day(k).body; Store.setDay(k, 'body', null); toast(`Measurements for ${D.short(k)} deleted`, () => Store.setDay(k, 'body', o)); }
});
