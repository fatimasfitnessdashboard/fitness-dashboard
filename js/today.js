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
    const secs = cardSections(s).map(q => ({ ...q, cards: q.cards.filter(c => !c.hidden) })).filter(q => q.cards.length).map(q => `<section class="sec-t ${q.cards.length > 2 ? 'w' : ''}" data-k="s-${q.cards[0].id}"><h2>${q.name}</h2><div class="rail">${q.cards.map(c => this.tile(c.id, x)).join('')}</div></section>`).join('');
    return `<div class="week" role="group" aria-label="This week">${week}</div>
      ${future ? '<p class="note">This day hasn’t started yet, so you can see the plan but not log anything.</p>' : ''}
      ${this.nudge(s, days, today)}${hero}<div class="secs">${secs}</div>${this.lastBackup(s)}`;
  },
  tile(id, x) {
    const b = this[id](x);
    return `<article class="tile" data-k="c-${id}"><div class="th"><b style="color:${b.color}">${icon(id, 18)}</b><span>${CARDS[id]}</span><button type="button" class="plus" data-act="open" data-arg="${id}" aria-label="Open ${CARDS[id].toLowerCase()}"><i>${icon(x.future ? 'right' : 'plus', 17)}</i></button></div>
      <div class="val ${b.txt ? 'txt' : ''}">${b.val}</div><p class="mut">${b.sub}</p>${b.p == null ? '' : bar(b.p, b.color, b.mark)}${b.quick && !x.future ? `<div class="q">${b.quick}</div>` : b.foot ? `<p class="mut ln2">${b.foot}</p>` : ''}</article>`;
  },
  // Everything for one card: full figures, entries to edit, and the form to add more.
  sheet() {
    const s = Store.settings(), d = S.date, id = S.sheet, b = this[id]({ s, d, day: Store.day(d), days: Store.days(), g: C.goals(s, d), future: d > D.key() });
    return `<div class="sh" data-k="sh-${id}"><div class="shh"><span class="ic" style="color:${b.color}">${icon(id, 20)}</span><span class="ti"><b>${CARDS[id]}</b><span>${id === 'workout' ? b.val : b.sub}</span></span>${btn('closeSheet', icon('x', 20), { cls: 'ib', label: 'Close' })}</div>${b.body}</div>`;
  },
  // Your own copy matters even with syncing, so the last backup is always in view and overdue ones stand out.
  nudge(s, days, t) {
    if (!self.CLOUD) return '';
    const cf = Cloud.st.conflicts.length, first = Object.keys(days).filter(k => C.logged(days[k])).sort()[0], from = s.lastBackup ? D.key(new Date(s.lastBackup)) : first, n = from ? D.diff(from, t) : 0;
    return (cf ? `<div class="note nud" data-k="cf"><span>${cf} ${cf === 1 ? 'value was' : 'values were'} changed on both devices.</span>${btn('review', 'Review', { cls: 'sec' })}</div>` : '')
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
  water({ day, g, future }) {
    const w = C.water(day);
    const rows = entries(day.water).sort((a, b) => (a[1].t || 0) - (b[1].t || 0)).map(([id, e]) => `<div class="wr" data-k="${id}"><span class="mut">${e.t ? new Date(e.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}</span>${field(`day|water.${id}.ml|int|1|5000|Amount`, e.ml, { label: '<span class="sr">Amount</span>', unit: 'ml' })}${btn('delWater', icon('x', 18), { cls: 'ib', arg: id, label: `Remove ${e.ml} ml` })}</div>`).join('');
    return { color: 'var(--c-water)', sub: w >= g.water ? 'Target reached' : `${nf(g.water - w)} ml to go`, val: `${nf(w)}<small> ml</small>`, p: w / g.water, quick: [250, 500, 750].map(n => btn('water', '+' + n, { cls: 'pill', arg: n, label: `Add ${n} ml` })).join(''),
      body: `<div class="figs"><div><strong>${nf(w / 1000, 2)}</strong><small>litres (${nf(w)} ml)</small></div><div><strong>${nf(g.water / 1000, 2)}</strong><small>litre target</small></div></div>
      ${future ? '' : `<div class="chips">${[250, 500, 750].map(n => btn('water', `${icon('plus', 16)}${n} ml`, { cls: 'chip', arg: n })).join('')}</div><div class="add one"><label class="fld g"><span>Another amount</span><span class="box"><input id="nw" data-draft="1" inputmode="numeric" autocomplete="off"><em>ml</em></span></label>${btn('addWater', 'Add', { cls: 'pri' })}</div>`}${rows ? `<div class="rows">${rows}</div>` : ''}` };
  },
  steps({ s, d, day, days, g, future }) {
    const n = day.steps || 0, st = C.stepStage(s, d), wk = D.week(d).map(k => (days[k] || {}).steps).filter(v => v != null);
    const mark = st && st < g.steps ? st / g.steps : null;
    return { color: 'var(--c-steps)', sub: n >= g.steps ? 'Target reached' : `${nf(g.steps - n)} to go`, val: `${nf(n)}<small> / ${nf(g.steps)}</small>`, p: n / g.steps, mark, foot: mark ? `This week’s plan: ${nf(st)} a day` : wk.length ? `${nf(wk.reduce((a, b) => a + b, 0) / wk.length)} average this week` : '',
      body: `<div class="figs"><div><strong>${nf(n)}</strong><small>of ${nf(g.steps)} steps</small></div><div><strong>${wk.length ? nf(wk.reduce((a, b) => a + b, 0) / wk.length) : '–'}</strong><small>average this week</small></div></div>${bar(n / g.steps, 'var(--c-steps)', mark)}
      ${mark ? `<p class="mut">The mark is your plan’s average for this week: ${nf(st)} steps${n >= st ? ', and you’ve passed it' : ''}.</p>` : ''}
      ${field('day|steps|int|0|150000|Steps', day.steps, { label: 'Steps for this day, typed in by you', dis: future })}` };
  },
  workout({ s, d, day, days, g, future }) {
    const acts = C.acts(day), pl = C.planned(s, d), n = C.sessions(days, d), t = g.sessions;
    const what = acts.length ? acts.map(a => ACTS[a]).join(', ') : pl ? (pl === 'rest' ? 'Rest day planned' : `${ACTS[pl]} planned`) : 'Nothing planned';
    return { color: 'var(--c-workout)', sub: `${n} of ${t} strength sessions this week`, val: what, txt: 1, p: n / t, quick: (pl && pl !== 'rest' && pl !== 'treadmill' && L.prog(s, pl) && !acts.includes(pl) ? btn('work', L.log(day, pl) ? 'Continue' : 'Start', { cls: 'pill go', arg: pl }) : '') + (pl && ACTS[pl] ? btn('act', `${acts.includes(pl) ? icon('check', 14) : ''}<span>${acts.includes(pl) ? 'Done' : 'Mark done'}</span>`, { cls: 'pill' + (acts.includes(pl) ? ' on' : ''), arg: pl, label: `${ACTS[pl]} done`, extra: `aria-pressed="${acts.includes(pl)}"` }) : ''),
      body: `<div class="dots" aria-hidden="true">${Array.from({ length: Math.max(t, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<span>${n} of ${t} strength sessions this week</span></div>
      <p class="lbl">What did you do? Pick all that apply.</p><div class="chips">${Object.entries(ACTS).map(([k, v]) => btn('act', `${acts.includes(k) ? icon('check', 16) : ''}${v}`, { cls: 'chip' + (acts.includes(k) ? ' on' : ''), arg: k, dis: future, extra: `aria-pressed="${acts.includes(k)}"` })).join('')}</div>` };
  },
  supps({ s, d, day, future }) {
    const l = C.supps(s, d), x = C.suppDone(s, d, day);
    return { color: 'var(--c-supps)', sub: x.total ? `${x.taken} of ${x.total} taken` : 'None set up', val: `${x.taken}<small> / ${x.total}</small>`, p: x.p, quick: l.slice(0, l.length > 3 ? 2 : 3).map(([id, v]) => { const f = v.freq || 1, n = Math.min(f, (day.supps || {})[id] || 0); return btn('supp', `<span>${esc(v.name)}</span>`, { cls: 'pill' + (n >= f ? ' on' : ''), arg: id, label: `${v.name}, ${n} of ${f} taken`, extra: `aria-pressed="${n >= f}"` }); }).join('') + (l.length > 3 ? btn('open', `+${l.length - 2}`, { cls: 'pill', arg: 'supps', label: 'Show all supplements' }) : ''),
      body: l.length ? `<div class="ticks">${l.map(([id, v]) => { const f = v.freq || 1, n = Math.min(f, (day.supps || {})[id] || 0); return `<button type="button" class="tick ${n >= f ? 'on' : ''}" data-k="${id}" data-act="supp" data-arg="${id}" aria-pressed="${n >= f}" ${future ? 'disabled' : ''}><span class="cb">${n >= f ? icon('check', 18) : f > 1 ? `${n}/${f}` : ''}</span><span class="ti"><b>${esc(v.name)}</b><span>${v.dose != null ? `${nf(v.dose, 2)} ${esc(v.unit || '')}, ${esc((v.time || 'Any time').toLowerCase())}` : esc(v.time || 'Any time')}</span></span></button>`; }).join('')}</div>` : '<p class="mut">Add your supplements in Settings.</p>' };
  },
  note({ day, future }) {
    return { color: 'var(--mut)', sub: day.note ? 'Saved for this day' : 'Anything worth remembering', txt: 1, val: day.note ? esc(day.note) : 'No note yet', body: `<textarea id="note" data-f="day|note|text|0|4000|Note" rows="3" aria-label="Notes for this day" ${future ? 'disabled' : ''}>${esc(day.note || '')}</textarea>` };
  }
};
function cardOrder(s) {
  return Object.keys(CARDS).map((id, i) => ({ id, i: ((s.cards || {})[id] || {}).order ?? i, hidden: !!((s.cards || {})[id] || {}).hidden })).sort((a, b) => a.i - b.i);
}
// The order chosen in Settings, grouped into Today's sections. A section sits where its first card does.
const cardSections = s => { const o = cardOrder(s); return Object.entries(SECTIONS).map(([name, ids]) => ({ name, cards: o.filter(c => ids.includes(c.id)) })).sort((a, b) => o.indexOf(a.cards[0]) - o.indexOf(b.cards[0])); };
const num = v => { const t = String(v).trim().replace(/\s/g, '').replace(/,(\d{3})(?!\d)/g, '$1').replace(',', '.'); return t === '' ? null : /^-?\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : NaN; };
Object.assign(ACT, {
  open(id) { S.sheet = id; render(); const e = $('#sheet .ib'); if (e) e.focus({ preventScroll: true }); $('#sheet').scrollTop = 0; },
  closeSheet() { const id = S.sheet; if (!id) return; if (document.activeElement) document.activeElement.blur(); S.sheet = null; render(); const e = $(`[data-k="c-${id}"] .plus`); if (e) e.focus({ preventScroll: true }); },
  water(n) { Store.setDay(S.date, 'water.' + uid(), { ml: +n, t: Date.now() }); toast(`${n} ml added`); },
  addWater() { const e = $('#nw'), v = num(e.value); if (!(v >= 1 && v <= 5000)) return bad(e, 'Enter an amount from 1 to 5,000 ml.'); e.value = ''; ACT.water(Math.round(v)); },
  delWater(id) { const o = Store.day(S.date).water[id], d = S.date; Store.setDay(d, 'water.' + id, null); toast(`${o.ml} ml removed`, () => Store.setDay(d, 'water.' + id, o)); },
  goFood() { ACT.closeSheet(); go('food'); },
  addFood(slot, _, later) {
    const e = Object.fromEntries(['name', 'kcal', 'prot', 'carb', 'fat'].map(k => [k, $('#nf-' + k)])), v = Object.fromEntries(['kcal', 'prot', 'carb', 'fat'].map(k => [k, num(e[k].value)]));
    if (!(v.kcal !== null && v.kcal >= 0 && v.kcal <= 5000)) return bad(e.kcal, 'Enter calories from 0 to 5,000.');
    for (const [k, n, hi] of [['prot', 'protein', 400], ['carb', 'carbs', 800], ['fat', 'fat', 400]]) if (v[k] !== null && !(v[k] >= 0 && v[k] <= hi)) return bad(e[k], `Enter ${n} from 0 to ${hi} g.`);
    const x = { name: e.name.value.trim() || 'Quick entry', kcal: Math.round(v.kcal), protein: v.prot ?? 0, carbs: v.carb, fat: v.fat, slot: slot || null, t: Date.now() }, plan = later || S.date > D.key();
    Store.setDay(S.date, (plan ? 'menu.' : 'food.') + uid(), plan ? { ...x, own: true } : x);
    Object.values(e).forEach(q => { q.value = ''; }); if (/^ma/.test(S.sheet || '')) ACT.closeSheet(); toast(plan ? 'Planned for this day' : 'Added to this day');
  },
  delFood(id) { const o = Store.day(S.date).food[id], d = S.date; Store.setDay(d, 'food.' + id, null); toast(`${o.name || 'Entry'} removed`, () => Store.setDay(d, 'food.' + id, o)); },
  act(k) {
    const on = C.acts(Store.day(S.date)).includes(k);
    Store.setDay(S.date, 'acts.' + k, on ? null : { t: Date.now() });
  },
  supp(id) { const v = Store.settings().supps[id], f = v.freq || 1, n = (Store.day(S.date).supps || {})[id] || 0; Store.setDay(S.date, 'supps.' + id, n >= f ? 0 : n + 1); }
});
