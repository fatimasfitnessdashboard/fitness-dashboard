// History: every logged day, grouped by month.
const HIST = {
  html() {
    const s = Store.settings(), days = Store.days(), ks = Object.keys(days).filter(k => C.logged(days[k])).sort().reverse();
    if (!ks.length) return '<div class="empty"><b>No days logged yet</b><p>Once you log something on Today, that day will be kept here for good. You can open any day to change it.</p></div>';
    const m = {}; ks.slice(0, S.hist).forEach(k => (m[k.slice(0, 7)] ||= []).push(k));
    return Object.entries(m).map(([mo, l]) => `<section class="card" data-k="${mo}"><h2>${esc(D.fmt(mo + '-01', { month: 'long', year: 'numeric' }))}</h2><div class="recs">${l.map(k => {
      const d = days[k], f = C.food(d), w = C.water(d), sc = C.score(s, k, d), bits = [];
      if (d.body && d.body.weight != null) bits.push(`${U.w(d.body.weight)} ${U.wUnit()}`);
      if (entries(d.food).length) bits.push(`${nf(f.kcal)} kcal`, `${nf(f.protein)} g protein`);
      if (w) bits.push(`${nf(w / 1000, 2)} L`); if (d.steps != null) bits.push(`${nf(d.steps)} steps`);
      bits.push(...C.acts(d).map(a => ACTS[a]), ...WK.filter(q => L.log(d, q) && !C.acts(d).includes(q)).map(q => ACTS[q] + ' started')); const tm = T.sum(entries(d.tread).map(q => q[1])); if (tm.min) bits.push(`${nf(tm.min)} min treadmill`); if (d.well && d.well.sleep != null) bits.push(`${nf(d.well.sleep, 1)} h sleep`); const np = entries(d.photos).length; if (np) bits.push(np === 1 ? '1 photo' : np + ' photos');
      return `<div class="rec" data-k="${k}"><button type="button" class="open" data-act="openDay" data-arg="${k}">${ring(sc, { size: 38, w: 4, inner: `<i>${Math.round(sc * 100)}%</i>` })}<span class="ti"><b>${esc(D.fmt(k, { weekday: 'long', day: 'numeric' }))}</b><span>${esc(bits.join(', ') || (d.note ? 'Note' : 'Supplements'))}</span></span></button>${btn('delDay', icon('x', 18), { cls: 'ib', arg: k, label: 'Delete ' + D.long(k) })}</div>`;
    }).join('')}</div></section>`).join('') + (ks.length > S.hist ? btn('moreHist', 'Show earlier days', { cls: 'sec' }) : '');
  }
};
Object.assign(ACT, {
  openDay(k) { S.date = k; go('today'); }, moreHist() { S.hist += 60; draw(); },
  delDay(k) {
    ask(`Delete ${D.long(k)}?`, 'Everything logged for this day will be removed. Your grocery lists stay.', [['Delete day', () => { const o = Store.day(k); Store.remove('days/' + k); if (o.shop) Store.patch('days/' + k, { shop: o.shop }); toast(`${D.short(k)} deleted`, () => Store.patch('days/' + k, o)); }, 'danger']]);
  }
});
