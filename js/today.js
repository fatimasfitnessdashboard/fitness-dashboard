// Today: score, daily cards, quick logging.
const TODAY = {
  html() {
    const s = Store.settings(), d = S.date, day = Store.day(d), today = D.key(), future = d > today;
    const days = Store.days(), score = C.score(s, d, day), pw = C.planWeek(s, d), g = C.goals(s, d);
    const parts = C.parts(s, d, day);
    const week = D.week(d).map(k => `<button type="button" class="wd ${k === d ? 'on' : ''}" data-act="date" data-arg="${k}" aria-label="${esc(D.long(k))}" ${k === d ? 'aria-current="date"' : ''}><span>${DAYS[D.dow(k)][0]}</span>${ring(C.logged(days[k]) ? C.score(s, k, days[k]) : 0, { size: 30, w: 3, inner: `<b>${D.parse(k).getDate()}</b>`, label: Math.round(C.score(s, k, days[k] || {}) * 100) + '%' })}</button>`).join('');
    const left = g.kcal - C.food(day).kcal, n = C.sessions(days, d);
    const hero = `<section class="card hero" data-k="hero">
      <div class="top3"><div class="side"><b>${nf(Math.abs(left))}</b><span>${left >= 0 ? 'kcal left' : 'kcal over'}</span></div><div class="big">${ring(score, { size: 128, w: 9, inner: `<strong>${Math.round(score * 100)}<small>%</small></strong><span>${future ? 'Coming up' : 'Daily score'}</span>`, label: `Daily score ${Math.round(score * 100)} percent` })}</div><div class="side"><b>${n}/${g.sessions}</b><span>workouts</span></div></div>
      ${pw ? `<p class="plan">Plan week ${pw.week}, day ${pw.day}</p>` : ''}
      <div class="parts">${parts.map(p => `<div class="part" data-k="${p.id}"><span class="pn">${HABITS[p.id]}</span>${p.of && p.id !== 'supps' ? `<span class="pc">${Math.round(p.p * 100)}%</span>` : ''}<span class="pt"><b>${esc(p.txt)}</b>${p.of ? ` / ${p.of}` : ''}</span>${bar(p.p, HCOL[p.id])}</div>`).join('') || '<p class="mut">Choose which habits count in Settings.</p>'}</div>
    </section>`;
    const x = { s, d, day, days, g, future };
    const tiles = cardOrder(s).filter(c => !c.hidden).map(c => this.tile(c.id, x)).join('');
    return `<div class="week" role="group" aria-label="This week">${week}</div>
      ${future ? '<p class="note">This day hasn’t started yet, so you can see the plan but not log anything.</p>' : ''}
      ${this.nudge(s, days, today)}${hero}<div class="tiles">${tiles}</div>${this.lastBackup(s)}`;
  },
  tile(id, x) {
    const b = this[id](x);
    return `<article class="tile ${WIDE.includes(id) ? 'w' : ''}" data-k="c-${id}">${b.under || ''}<div class="th"><b style="color:${b.color}">${icon(id, 18)}</b><span>${CARDS[id]}</span><button type="button" class="plus" data-act="open" data-arg="${id}" aria-label="Open ${CARDS[id].toLowerCase()}"><i>${icon(x.future || id === 'shop' || WIDE.includes(id) ? 'right' : 'plus', 17)}</i></button></div>
      ${b.tile || `<div class="val ${b.txt ? 'txt' : ''}">${b.val}</div><p class="mut">${b.sub}</p>${b.p == null ? '' : bar(b.p, b.color, b.mark)}${b.extra || ''}${b.quick && !x.future ? `<div class="q">${b.quick}</div>` : b.foot ? `<p class="mut ln2">${b.foot}</p>` : ''}`}</article>`;
  },
  // Everything for one card: full figures, entries to edit, and the form to add more.
  sheet() {
    const s = Store.settings(), d = S.date, id = S.sheet, b = this[id]({ s, d, day: Store.day(d), days: Store.days(), g: C.goals(s, d), future: d > D.key() });
    return `<div class="sh" data-k="sh-${id}"><div class="shh"><span class="ic" style="color:${b.color}">${icon(id, 20)}</span><span class="ti"><b>${esc(CARDS[id])}</b><span>${id === 'workout' ? b.val : b.sub}</span></span>${btn('closeSheet', icon('x', 20), { cls: 'ib', label: 'Close' })}</div>${b.body}</div>`;
  },
  // Your own copy matters even with syncing, so the last backup is always in view and overdue ones stand out.
  nudge(s, days, t) {
    if (!self.CLOUD) return '';
    const cf = Cloud.st.conflicts.length, first = Object.keys(days).filter(k => C.logged(days[k])).sort()[0], from = s.lastBackup ? D.key(new Date(s.lastBackup)) : first, n = from ? D.diff(from, t) : 0;
    const lw = D.add(D.week(t)[0], -7), wk = s.seenWeek !== lw && D.week(lw).some(k => C.logged(days[k]));
    return (cf ? `<div class="note nud" data-k="cf"><span>${cf} ${cf === 1 ? 'value was' : 'values were'} changed on both devices.</span>${btn('review', 'Review', { cls: 'sec' })}</div>` : '')
      + (wk ? `<div class="note nud" data-k="wks"><span>Your summary for last week is ready.</span>${btn('weekSum', 'See it', { cls: 'sec', arg: lw })}${btn('weekHide', icon('x', 18), { cls: 'ib', arg: lw, label: 'Hide' })}</div>` : '')
      + (n >= 7 ? `<div class="note nud" data-k="nudge"><span>${s.lastBackup ? `Your last backup file was ${n} days ago.` : 'You haven’t saved a backup file yet.'}</span>${btn('export', 'Back up', { cls: 'pri' })}</div>` : '');
  },
  lastBackup: s => (self.CLOUD ? `<p class="plan foot" data-k="lb">Last backup file: ${s.lastBackup ? esc(D.fmt(D.key(new Date(s.lastBackup)), { day: 'numeric', month: 'long', year: 'numeric' })) : 'none yet'}</p>` : ''),
  weight({ s, d, days, day, future }) {
    const ser = C.series(days, 'weight'), last = C.latest(ser, d), p = s.profile || {}, now = last ? last.v : p.startWeight, goal = p.goalWeight;
    const pr = C.goalProgress(p.startWeight, now, goal), u = U.wUnit();
    const sub = now == null ? 'No weight yet' : last ? (last.k === d ? 'Logged for this day' : `Last logged ${D.short(last.k)}`) : 'Starting weight from your plan';
    return { color: 'var(--c-weight)', sub, val: `${now == null ? '–' : U.w(now)}<small> ${u}</small>`, p: pr, foot: pr == null ? 'Set a goal weight in Settings' : `${Math.round(pr * 100)}% of the way to ${U.w(goal)} ${u}`,
      body: `<div class="figs"><div><strong>${now == null ? '–' : U.w(now)}</strong><small>${u} now</small></div><div><strong>${goal == null ? '–' : U.w(goal)}</strong><small>${u} goal</small></div><div><strong>${now == null || goal == null ? '–' : U.w(Math.max(0, now - goal))}</strong><small>${u} to go</small></div></div>
      ${field(`day|body.weight|weight|30|250|Weight`, day.body && day.body.weight != null ? U.w(day.body.weight) : '', { label: 'Weigh-in for this day', unit: u, dis: future })}` };
  },
  food({ s, d, day, g, future }) {
    const f = C.food(day), left = g.kcal - f.kcal, l = F.live(F.day(s, d, day)), pl = l.filter(x => !x.loose), nx = pl.find(x => !x.eaten);
    const rows = l.filter(x => x.loose).map(e => { const id = e.key; return `<div class="fr" data-k="${id}">${field(`day|food.${id}.name|text|0|80|Name`, e.name, { label: 'Food', cls: 'g' })}${field(`day|food.${id}.kcal|int|0|5000|Calories`, e.kcal, { label: 'kcal' })}${field(`day|food.${id}.protein|num|0|400|Protein`, e.protein, { label: 'Protein g' })}${btn('delFood', icon('x', 18), { cls: 'ib', arg: id, label: 'Remove ' + (e.name || 'entry') })}</div>`; }).join('');
    return { color: 'var(--c-kcal)', sub: left >= 0 ? `${nf(left)} kcal remaining` : `${nf(-left)} kcal over target`, val: `${nf(f.kcal)}<small> / ${nf(g.kcal)} kcal</small>`, p: f.kcal / g.kcal, foot: `${nf(f.protein)} of ${nf(g.protein)} g protein`, quick: nx ? btn('eat', `<span>Ate ${esc(nx.name)}</span>`, { cls: 'pill', arg: nx.key, label: `Mark ${nx.name} as eaten` }) : '',
      body: `<div class="figs four"><div><strong>${nf(f.kcal)}</strong><small>of ${nf(g.kcal)} kcal</small></div>${['protein', 'carbs', 'fat'].map(k => `<div><strong>${nf(f[k])} g</strong><small>${k === 'protein' ? `of ${nf(g.protein)} protein` : k}</small></div>`).join('')}</div>${pl.length ? `<div class="recs">${pl.map(x => FOOD.row(x, future, 'q-')).join('')}</div>` : ''}${rows ? `<div class="rows">${rows}</div>` : ''}
      ${future ? '' : FOOD.form('', false)}${btn('goFood', 'Open Food', { cls: 'sec' })}` };
  },
  // Strength, home, treadmill and rest in one card. Each logged workout shows its result and opens in Training.
  workout(x) {
    const { s, d, day, days, g, future } = x, acts = C.acts(day), pl = C.planned(s, d), n = C.sessions(days, d), t = g.sessions, tr = this.treadmill(x), gym = pl && pl !== 'rest' && pl !== 'treadmill';
    const what = acts.length ? acts.map(a => ACTS[a]).join(', ') : pl ? (pl === 'rest' ? 'Rest day' : ACTS[pl]) : 'Nothing planned', done = acts.includes(pl), logs = WK.filter(w => L.log(day, w));
    return { color: 'var(--c-workout)', sub: tr.mins ? `${nf(tr.mins)} min on the treadmill` : acts.length ? 'Done' : pl ? 'Planned' : 'Tap to log something', val: what, txt: 1, extra: `<div class="dots mini">${Array.from({ length: Math.max(t, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<span>${n}/${t} this week</span></div>`,
      quick: (gym && L.prog(s, pl) && !done ? btn('work', L.log(day, pl) ? 'Continue' : 'Start', { cls: 'pill go', arg: pl }) : '') + (pl && ACTS[pl] ? btn('act', `${done ? icon('check', 14) : ''}<span>${done ? 'Done' : 'Mark done'}</span>`, { cls: 'pill' + (done ? ' on' : ''), arg: pl, label: `${ACTS[pl]} done`, extra: `aria-pressed="${done}"` }) : ''),
      body: `<p class="mut">${esc(D.long(d))}</p>${logs.length ? `<div class="recs">${logs.map(w => `<div class="rec" data-k="lg${w}"><button type="button" class="open" data-act="openWork" data-arg="${d}|${w}"><span class="ti"><b>${ACTS[w]}</b><span>${esc(TRAIN.line(s, { k: d, w, x: L.log(day, w) }))}</span></span><span class="chev r">${icon('right', 16)}</span></button></div>`).join('')}</div>` : ''}
      <p class="lbl">What did you do? Pick all that apply.</p><div class="chips">${Object.entries(ACTS).map(([k, v]) => btn('act', `${acts.includes(k) ? icon('check', 16) : ''}${v}`, { cls: 'chip' + (acts.includes(k) ? ' on' : ''), arg: k, dis: future, extra: `aria-pressed="${acts.includes(k)}"` })).join('')}</div>
      <div class="dots" aria-hidden="true">${Array.from({ length: Math.max(t, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<span>${n} of ${t} strength sessions this week</span></div>
      ${btn('goTrain', 'Open Training', { cls: 'sec' })}<h2>Treadmill</h2>${tr.body}` };
  },
  note({ day, future }) {
    return { color: 'var(--mut)', sub: day.note ? 'Saved for this day' : 'Anything worth remembering', txt: 1, val: day.note ? esc(day.note) : 'No note yet', body: `<textarea id="note" data-f="day|note|text|0|4000|Note" rows="3" aria-label="Notes for this day" ${future ? 'disabled' : ''}>${esc(day.note || '')}</textarea>` };
  }
};
function cardOrder(s) {
  return Object.keys(CARDS).map((id, i) => ({ id, i: ((s.cards || {})[id] || {}).order ?? i, hidden: !!((s.cards || {})[id] || {}).hidden })).sort((a, b) => a.i - b.i);
}
const num = v => { const t = String(v).trim().replace(/\s/g, '').replace(/,(\d{3})(?!\d)/g, '$1').replace(',', '.'); return t === '' ? null : /^-?\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : NaN; };
Object.assign(ACT, {
  open(id) { if (id === 'shop') { S.shop = true; S.wk = null; return go('food'); } S.sheet = id; S.wko = 0; render(); const e = $('#sheet .ib'); if (e) e.focus({ preventScroll: true }); $('#sheet').scrollTop = 0; },
  closeSheet() { const id = S.sheet; if (!id) return; if (document.activeElement) document.activeElement.blur(); S.sheet = null; if (S.back) { S.date = S.back; S.back = null; } render(); const e = $(`[data-k="c-${id}"] .plus`); if (e) e.focus({ preventScroll: true }); },
  water(n) { Store.setDay(S.date, 'water.' + uid(), { ml: +n, t: Date.now() }); toast(`${n} ml added`); },
  addWater() { const e = $('#nw'), v = num(e.value); if (!(v >= 1 && v <= 5000)) return bad(e, 'Enter an amount from 1 to 5,000 ml.'); e.value = ''; ACT.water(Math.round(v)); },
  delWater(id) { const o = Store.day(S.date).water[id], d = S.date; Store.setDay(d, 'water.' + id, null); toast(`${o.ml} ml removed`, () => Store.setDay(d, 'water.' + id, o)); },
  goTrain() { S.back = null; ACT.closeSheet(); go('train'); },
  goFood() { S.back = null; S.shop = false; ACT.closeSheet(); go('food'); },
  addFood(slot, _, later) {
    const e = Object.fromEntries(['name', 'kcal', 'prot', 'carb', 'fat'].map(k => [k, $('#nf-' + k)])), v = Object.fromEntries(['kcal', 'prot', 'carb', 'fat'].map(k => [k, num(e[k].value)]));
    if (!(v.kcal !== null && v.kcal >= 0 && v.kcal <= 5000)) return bad(e.kcal, 'Enter calories from 0 to 5,000.');
    for (const [k, n, hi] of [['prot', 'protein', 400], ['carb', 'carbs', 800], ['fat', 'fat', 400]]) if (v[k] !== null && !(v[k] >= 0 && v[k] <= hi)) return bad(e[k], `Enter ${n} from 0 to ${hi} g.`);
    const x = { name: e.name.value.trim() || 'Quick entry', kcal: Math.round(v.kcal), protein: v.prot ?? 0, carbs: v.carb, fat: v.fat, slot: slot || null, t: Date.now() }, plan = later || S.date > D.key(), keep = S.keep && e.name.value.trim(); if (S.keep && !keep) return bad(e.name, 'Give it a name so you can find it again.');
    const s = Store.settings(), id = uid(), old = keep && F.same(s, { ...x, ing: null }); if (keep && !old) Store.set('meals.' + id, { name: x.name, kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat, slot: slot || 'snack', mine: true, o: Math.max(0, ...F.meals(s).map(m => m.o || 0)) + 1 }); S.keep = false; if (keep) x.meal = old ? old.id : id;
    Store.setDay(S.date, (plan ? 'menu.' : 'food.') + uid(), plan ? { ...x, own: true } : x);
    Object.values(e).forEach(q => { q.value = ''; }); if (/^ma/.test(S.sheet || '')) ACT.closeSheet(); toast((plan ? 'Planned for this day' : 'Added to this day') + (keep ? ' and saved to your meals' : ''));
  },
  delFood(id) { const o = Store.day(S.date).food[id], d = S.date; Store.setDay(d, 'food.' + id, null); toast(`${o.name || 'Entry'} removed`, () => Store.setDay(d, 'food.' + id, o)); },
  act(k) {
    const on = C.acts(Store.day(S.date)).includes(k);
    Store.setDay(S.date, 'acts.' + k, on ? null : { t: Date.now() });
  }
});
