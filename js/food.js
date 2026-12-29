// Food: what's planned, what was eaten, the weekly plan and the list of meals.
// Meals and the weekly plan live in settings (loaded from a private file), never in this code.
// A planned meal counts only once it's ticked: ticking copies its numbers into the day, so later edits to the plan leave past days alone.
const SLOTS = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' }, NUT = ['kcal', 'protein', 'carbs', 'fat'];
const PORT = { 0.5: 'half portion', 1.5: '1½ portions', 2: 'double portion' };
const g0 = v => nf(v || 0), some = v => v !== null && v !== undefined;
const F = {
  meals: s => entries(s.meals).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a.o ?? 999) - (b.o ?? 999) || String(a.name).localeCompare(String(b.name))),
  meal: (s, id) => { const m = id && (s.meals || {})[id]; return m && !blank(m) ? m : null; },
  // Options saved here, as opposed to the ones that came with the plan file (those have readable ids).
  mine: m => !!m.mine || /^[a-z\d]{13}$/.test(m.id),
  // The saved meal with exactly this name and these numbers, if there is one.
  same(s, x) { const t = v => String(v ?? '').trim().toLowerCase(); return F.meals(s).find(m => t(m.name) === t(x.name) && t(m.ing) === t(x.ing) && NUT.every(k => (m[k] ?? null) === (x[k] ?? null))); },
  // A share of a saved meal, with everything worked out from the saved numbers.
  part(m, f) { const r = (v, d) => (v == null ? null : Math.round(v * f * d) / d); return { name: `${String(m.name).slice(0, 60)} (${PORT[f]})`, ing: m.ing ? `${PORT[f][0].toUpperCase() + PORT[f].slice(1)} of: ${m.ing}`.slice(0, 1000) : null, kcal: r(m.kcal, 1), protein: r(m.protein, 10), carbs: r(m.carbs, 10), fat: r(m.fat, 10), est: m.est || null, por: f }; },
  week: (s, w) => entries((s.menu || {})[w]).map(([key, v]) => ({ key, ...v })),
  one(s, day, key, v) {
    const ov = Object.fromEntries(entries((day.menu || {})[key])), id = ov.own ? null : ov.meal || (v && v.meal), m = F.meal(s, id) || {}, ate = entries((day.food || {})[key]).length ? day.food[key] : null, x = { key, slot: ov.slot || (v && v.slot) || 'snack', time: v && v.time, por: ov.por || 1, o: v ? v.o || 0 : 500 + (ov.t || 0) / 1e13, id, extra: !v, off: !!ov.off, eaten: !!ate, swapped: !!(v && (ov.own || (ov.meal && ov.meal !== v.meal))) };
    for (const k of ['name', 'ing', ...NUT]) x[k] = ate && some(ate[k]) ? ate[k] : some(ov[k]) ? ov[k] : m[k] ?? null;
    if (!x.name) x.name = ov.own ? 'New meal' : 'Meal to choose'; x.est = ate ? !!ate.est : !!ov.est || (!!m.est && ov.carbs == null && ov.fat == null); x.edited = ['name', 'ing', ...NUT].some(k => some(ov[k])); return x;
  },
  // Everything on a day: the weekly plan with that day's changes, extras planned for it, then food logged outside the plan.
  day(s, d, day = Store.day(d)) {
    const wk = F.week(s, D.dow(d)), has = new Set(wk.map(v => v.key)), l = wk.map(v => F.one(s, day, v.key, v));
    for (const [k] of entries(day.menu)) if (!has.has(k)) { has.add(k); l.push(F.one(s, day, k, null)); }
    for (const [k, v] of entries(day.food)) if (!has.has(k)) l.push({ key: k, slot: SLOTS[v.slot] ? v.slot : null, o: 900 + (v.t || 0) / 1e13, extra: true, loose: true, eaten: true, id: v.meal || null, por: 1, name: v.name || 'Food', ing: v.ing ?? null, est: !!v.est, ...Object.fromEntries(NUT.map(n => [n, v[n] ?? null])) });
    return l.sort((a, b) => a.o - b.o);
  },
  live: l => l.filter(x => !x.off || x.eaten),
  total: l => Object.fromEntries(NUT.map(k => [k, l.reduce((t, x) => t + (x[k] || 0), 0)])),
  snap: x => ({ name: x.name, slot: x.slot, ing: x.ing ?? null, ...Object.fromEntries(NUT.map(k => [k, x[k] ?? null])), est: x.est || null }),
  nums: x => `${x.kcal == null ? 'No calories yet' : g0(x.kcal) + ' kcal'}${x.protein == null ? '' : `, ${g0(x.protein)} g protein`}`,
  split(t) { const e = [t.protein * 4, t.carbs * 4, t.fat * 9], n = e[0] + e[1] + e[2]; return e.map(v => (n ? v / n : 0)); }
};
const FCOL = { protein: 'var(--c-protein)', carbs: 'var(--c-steps)', fat: 'var(--c-kcal)' };
const FOOD = {
  row(x, future, k = '') {
    return `<div class="rec mr ${x.eaten ? 'ate' : ''}" data-k="${k}${x.key}"><button type="button" class="cbx ${x.eaten ? 'on' : ''}" data-act="eat" data-arg="${x.key}" aria-pressed="${x.eaten}" aria-label="${esc(x.name)}, eaten" ${future ? 'disabled' : ''}><i>${icon('check', 16)}</i></button><button type="button" class="open" data-act="mealOpen" data-arg="${x.key}"><span class="ti"><b>${esc(x.name)}</b><span>${F.nums(x)}${x.time ? `, ${esc(x.time)}` : ''}${x.swapped ? ', swapped' : x.extra && !x.eaten ? ', added' : ''}</span></span><span class="chev r">${icon('right', 16)}</span></button></div>`;
  },
  html() {
    if (S.shop) return SHOP.html();
    const s = Store.settings(), d = S.date, day = Store.day(d), days = Store.days(), g = C.goals(s, d), future = d > D.key(), all = F.day(s, d, day), l = F.live(all), ate = l.filter(x => x.eaten), t = F.total(ate), rest = F.total(l.filter(x => !x.eaten)), left = g.kcal - t.kcal, off = all.filter(x => x.off && !x.eaten);
    const week = D.week(d).map(k => { const c = C.food(days[k] || {}), gk = C.goals(s, k).kcal; return `<button type="button" class="wd ${k === d ? 'on' : ''}" data-act="date" data-arg="${k}" aria-label="${esc(D.long(k))}" ${k === d ? 'aria-current="date"' : ''}><span>${DAYS[D.dow(k)][0]}</span>${ring(c.kcal / gk, { size: 30, w: 3, color: 'var(--c-kcal)', inner: `<b>${D.parse(k).getDate()}</b>`, label: `${nf(c.kcal)} kcal` })}</button>`; }).join('');
    const mac = ['protein', 'carbs', 'fat'], sp = F.split(t);
    const top = `<section class="card hero" data-k="ftop"><div class="top3"><div class="side"><b>${nf(t.kcal)}</b><span>eaten</span></div><div class="big">${ring(t.kcal / g.kcal, { size: 128, w: 9, color: 'var(--c-kcal)', inner: `<strong>${nf(Math.abs(left))}</strong><span>kcal ${left >= 0 ? 'left' : 'over'}</span>`, label: `${nf(t.kcal)} of ${nf(g.kcal)} kcal` })}</div><div class="side"><b>${nf(g.kcal)}</b><span>target</span></div></div>
      <div class="parts">${mac.map((k, i) => `<div class="part" data-k="${k}"><span class="pn">${{ protein: 'Protein', carbs: 'Carbs', fat: 'Fat' }[k]}</span>${t.kcal ? `<span class="pc">${Math.round(sp[i] * 100)}%</span>` : ''}<span class="pt"><b>${nf(t[k])}</b>${k === 'protein' ? ` / ${nf(g.protein)} g` : ' g'}</span>${bar(k === 'protein' ? t[k] / g.protein : sp[i], FCOL[k])}</div>`).join('')}</div>
      ${l.length > ate.length ? `<p class="plan">${ate.length ? 'With the rest of your plan' : 'Your plan for this day'}: ${nf(t.kcal + rest.kcal)} kcal, ${nf(t.protein + rest.protein)} g protein</p>` : ''}</section>`;
    const slot = k => { const q = l.filter(x => x.slot === k), n = F.total(q.filter(x => x.eaten)).kcal; return `<section class="card slot-c" data-k="sl-${k}"><div class="hd2"><h2>${SLOTS[k]}</h2><span class="sp mut">${n ? nf(n) + ' kcal' : ''}</span>${btn('mealAdd', icon('plus', 18), { cls: 'ib', arg: k, label: 'Add to ' + SLOTS[k].toLowerCase() })}</div>${q.length ? `<div class="recs">${q.map(x => this.row(x, future)).join('')}</div>` : `<p class="mut">Nothing planned. Tap + to add something.</p>`}</section>`; };
    const loose = l.filter(x => !SLOTS[x.slot]);
    return `${SHOP.seg()}<div class="week" role="group" aria-label="This week">${week}</div>${future ? '<p class="note">You can plan and swap meals for this day now, and tick them once it comes.</p>' : ''}${top}
      ${!F.meals(s).length ? `<section class="card" data-k="nomeals"><h2>Add your meal plan</h2><p>Load your private meal plan file once, on either device. Your meals then sync to the other one, and nothing you’ve logged changes.</p><label class="pri file">Load meal plan<input id="imp" type="file" accept=".json,.txt,application/json,text/plain"></label></section>` : ''}
      <div class="grid two">${Object.keys(SLOTS).map(slot).join('')}</div>
      ${loose.length ? `<section class="card" data-k="sl-other"><h2>Also eaten</h2><div class="recs">${loose.map(x => this.row(x, future)).join('')}</div></section>` : ''}
      ${off.length ? `<div class="note nud" data-k="off"><span>Taken off this day: ${esc(off.map(x => x.name).join(', '))}.</span>${btn('mealBack', 'Put back', { cls: 'sec' })}</div>` : ''}
      ${ate.some(x => x.est) || l.some(x => x.est) ? '<p class="plan" data-k="estn">Your plan gives calories and protein. Carbs and fat are estimates until you enter your own.</p>' : ''}
      ${this.overview(s, days, d)}${this.plan(s, d)}${this.library(s)}${this.notes(s)}`;
  },
  // Averages use only days with food logged, so an empty day never looks like a day without eating.
  avg(days, d) { const v = D.week(d).filter(k => days[k] && C.food(days[k]).kcal > 0).map(k => C.food(days[k])); return v.length ? { n: v.length, ...Object.fromEntries(NUT.map(k => [k, v.reduce((t, x) => t + x[k], 0) / v.length])) } : null; },
  overview(s, days, d) {
    const w = D.week(d), a = this.avg(days, d), b = this.avg(days, D.add(d, -7)), g = C.goals(s, d), v = w.map(k => C.food(days[k] || {}).kcal), sp = a && F.split(a);
    return `<section class="card" data-k="fweek"><h2>This week’s food</h2>${a ? `<p class="mut">Average of ${a.n} ${a.n === 1 ? 'day' : 'days'} with food logged${b ? `. The week before: ${nf(b.kcal)} kcal, ${nf(b.protein)} g protein` : ''}</p><div class="figs four"><div><strong>${nf(a.kcal)}</strong><small>kcal a day</small></div>${['protein', 'carbs', 'fat'].map((k, i) => `<div><strong>${nf(a[k])} g</strong><small>${k}, ${Math.round(sp[i] * 100)}%</small></div>`).join('')}</div>` : '<p class="mut">Averages appear once you tick or add something you ate.</p>'}
      ${bars7(v, g.kcal, 'var(--c-kcal)', x => nf(x), 'kcal')}<p class="mut">The dashed line is your ${nf(g.kcal)} kcal target. ${btnLink('Change it in Settings', 'setup')}</p></section>`;
  },
  plan(s, d) {
    if (!F.meals(s).length) return '';
    return `<section class="card" data-k="fplan"><h2>Weekly meal plan</h2><p class="mut">Changes here apply every week. To change just one day, tap the meal at the top instead.</p>${DAYS.map((n, w) => { const l = F.week(s, w).map(v => F.one(s, {}, v.key, v)).sort((a, b) => a.o - b.o), t = F.total(l); return `<details data-k="pd${w}"><summary><b>${n}</b><span class="mut">${l.length ? `${nf(t.kcal)} kcal, ${nf(t.protein)} g` : 'Nothing planned'}</span><span class="chev">${icon('down', 16)}</span></summary><div class="recs">${Object.keys(SLOTS).map(k => l.filter(x => x.slot === k).map(x => `<div class="rec" data-k="${x.key}"><button type="button" class="open" data-act="planOpen" data-arg="${w}|${x.key}"><span class="ti"><b>${esc(x.name)}</b><span>${SLOTS[k]}, ${F.nums(x)}</span></span><span class="chev r">${icon('right', 16)}</span></button></div>`).join('')).join('')}</div><div class="q">${Object.entries(SLOTS).map(([k, m]) => btn('planAdd', '+ ' + m, { cls: 'pill', arg: `${w}|${k}` })).join('')}</div></details>`; }).join('')}</section>`;
  },
  library(s) {
    const l = F.meals(s); return `<section class="card" data-k="flib"><h2>Your meals</h2>${Object.entries(SLOTS).map(([k, n]) => { const q = l.filter(m => m.slot === k); q.sort((a, b) => F.mine(b) - F.mine(a)); return q.length ? `<details data-k="lb${k}"><summary><b>${n}</b><span class="mut">${q.length}</span><span class="chev">${icon('down', 16)}</span></summary><div class="recs">${q.map(m => `<div class="rec" data-k="${m.id}"><button type="button" class="open" data-act="libOpen" data-arg="${m.id}"><span class="ti"><b>${esc(m.name || 'Meal')}</b><span>${F.nums(m)}</span></span>${F.mine(m) ? '<span class="tag">Saved by you</span>' : ''}<span class="chev r">${icon('right', 16)}</span></button></div>`).join('')}</div></details>` : ''; }).join('')}${btn('libNew', icon('plus', 16) + 'New meal', { cls: 'sec' })}</section>`;
  },
  notes(s) { const l = entries(s.foodNotes).map(([k, v]) => [k, v]).sort((a, b) => (a[1].o || 0) - (b[1].o || 0)); return l.length ? `<details class="card" data-k="fnotes"><summary><h2>Notes from your plan</h2><span class="chev">${icon('down', 18)}</span></summary>${l.map(([k, v]) => `<div data-k="${k}"><b>${esc(v.title)}</b><p class="mut pre">${esc(v.text)}</p></div>`).join('')}</details>` : ''; },
  head: (t, sub) => `<div class="shh"><span class="ic" style="color:var(--c-kcal)">${icon('food', 20)}</span><span class="ti"><b>${esc(t)}</b><span>${esc(sub)}</span></span>${btn('closeSheet', icon('x', 20), { cls: 'ib', label: 'Close' })}</div>`,
  fields(p, x) {
    const ing = `f-${p.replace(/\W/g, '_')}_ing`;
    return `${field(p + '.name|text|1|80|Name', x.name, { label: 'Name' })}<label class="fld"><span>Ingredients and portion</span><textarea id="${ing}" data-f="${p}.ing|text|0|1000|Ingredients" rows="2">${esc(x.ing || '')}</textarea></label><div class="two-f">${field(p + '.kcal|int|0|5000|Calories', x.kcal, { label: 'Calories', unit: 'kcal' })}${field(p + '.protein|num|0|400|Protein', x.protein, { label: 'Protein', unit: 'g' })}${field(p + '.carbs|num|0|800|Carbs', x.carbs, { label: `Carbs${x.est ? ' (estimate)' : ''}`, unit: 'g' })}${field(p + '.fat|num|0|400|Fat', x.fat, { label: `Fat${x.est ? ' (estimate)' : ''}`, unit: 'g' })}</div>`;
  },
  // Meals to choose from, the same kind first. `now` is what would be replaced.
  picks(s, slot, act, arg, now) {
    const all = F.meals(s).filter(m => !now || m.id !== now.id), q = S.allMeals ? all : all.filter(m => m.slot === slot), more = all.length - all.filter(m => m.slot === slot).length;
    const one = m => { const df = now && now.kcal != null && m.kcal != null ? m.kcal - now.kcal : null; return `<div class="rec" data-k="pk${m.id}"><button type="button" class="open" data-act="${act}" data-arg="${arg}|${m.id}"><span class="ti"><b>${esc(m.name || 'Meal')}</b><span>${F.nums(m)}</span></span>${df === null ? '' : `<span class="tag">${df === 0 ? 'Same' : `${df > 0 ? '+' : '−'}${nf(Math.abs(df))} kcal`}</span>`}</button></div>`; }, own = q.filter(F.mine), plan = q.filter(m => !F.mine(m)), grp = (n, l) => (l.length ? `${own.length ? `<h3>${n}</h3>` : ''}<div class="recs">${l.map(one).join('')}</div>` : '');
    return `${grp('Your saved options', own)}${grp('From your meal plan', plan)}${more && !S.allMeals ? btn('mealsAll', q.length ? 'Show all your meals' : 'Choose from all your meals', { cls: 'sec' }) : ''}`;
  },
  sheet(key) {
    const s = Store.settings(), d = S.date, [kind, a, b] = key.split('|'), future = d > D.key();
    if (kind === 'mi') {
      const x = F.day(s, d).find(v => v.key === a); if (!x) return this.gone();
      const p = x.loose ? `day|food.${a}` : `day|menu.${a}`, dn = DAYS[D.dow(d)];
      return `<div class="sh" data-k="sh-${key}">${this.head(x.name, `${SLOTS[x.slot] || 'Also eaten'}, ${D.long(d)}`)}
        ${future ? '' : btn('eat', x.eaten ? icon('check', 16) + 'Eaten' : 'I ate this', { cls: x.eaten ? 'sec' : 'pri', arg: a, extra: `aria-pressed="${x.eaten}"` })}
        ${F.meal(s, x.id) ? `<p class="lbl">Portion</p><div class="seg" role="group" aria-label="Portion">${[[.5, '½'], [1, '1'], [1.5, '1½'], [2, '2']].map(([f, n]) => btn('mealPart', n, { arg: `${a}|${f}`, cls: x.por === f ? 'on' : '', label: f === 1 ? 'Full portion' : PORT[f], extra: `aria-pressed="${x.por === f}"` })).join('')}</div>` : ''}
        ${this.fields(p, x)}<p class="mut">Changes here are for this day only.</p>
        ${F.same(s, x) ? '' : `<div class="keep" data-k="keep">${btn('mealKeep', icon('plus', 16) + 'Save as a meal option', { cls: 'sec', arg: a, dis: x.kcal == null })}<p class="mut">Keeps this version in your meals, so you can pick it any time. Your weekly plan stays the same. Change the name above first if you like.</p></div>`}
        <div class="chips">${x.extra ? '' : btn('mealSave', `Use every ${dn}`, { cls: 'sec', arg: a, dis: !x.swapped && !x.edited })}${btn('mealOff', x.extra ? 'Delete' : 'Take off this day', { cls: 'sec', arg: a })}</div>
        <h2>Swap for</h2>${this.picks(s, x.slot || 'snack', 'mealSwap', a, x)}${btn('mealOwn', 'Something else', { cls: 'sec', arg: a })}</div>`;
    }
    if (kind === 'ma') return `<div class="sh" data-k="sh-${key}">${this.head('Add to ' + SLOTS[a].toLowerCase(), D.long(d))}${this.form(a, future)}${F.meals(s).length ? `<h2>From your meals</h2><p class="mut">${future ? 'Tap one to plan it.' : 'Tap one to log it as eaten.'}</p>${this.picks(s, a, 'mealPut', a)}` : ''}</div>`;
    if (kind === 'ml') {
      const m = F.meal(s, a); if (!m) return this.gone(); const on = DAYS.filter((_, w) => F.week(s, w).some(v => v.meal === a));
      return `<div class="sh" data-k="sh-${key}">${this.head(m.name || 'Meal', on.length === 7 ? 'On your plan every day' : on.length ? 'On your plan: ' + on.map(n => n.slice(0, 3)).join(', ') : 'Not on your weekly plan')}${this.fields('set|meals.' + a, m)}
        <p class="lbl">Kind</p><div class="seg" role="group" aria-label="Kind">${Object.entries(SLOTS).map(([k, n]) => btn('libSlot', n, { arg: `${a}|${k}`, cls: m.slot === k ? 'on' : '', extra: `aria-pressed="${m.slot === k}"` })).join('')}</div>
        <p class="mut">Days where you already ticked this keep the numbers they had.</p>${btn('libDel', 'Delete this meal', { cls: 'sec', arg: a })}</div>`;
    }
    const w = +a, v = F.week(s, w).find(q => q.key === b);
    if (kind === 'mw') { if (!v) return this.gone(); const x = F.one(s, {}, b, v);
      return `<div class="sh" data-k="sh-${key}">${this.head(x.name, `Every ${DAYS[w]}, ${SLOTS[x.slot].toLowerCase()}`)}<p>${esc(x.ing || '')}</p><p class="mut">${F.nums(x)}, ${g0(x.carbs)} g carbs, ${g0(x.fat)} g fat</p>${field(`set|menu.${w}.${b}.time|text|0|40|Time`, v.time, { label: 'Time', ph: 'Not set' })}
        <div class="chips">${x.id ? btn('libOpen', 'Edit this meal', { cls: 'sec', arg: x.id }) : ''}${btn('planAll', 'Use on all days', { cls: 'sec', arg: `${w}|${b}` })}${btn('planDel', `Remove from ${DAYS[w]}`, { cls: 'sec', arg: `${w}|${b}` })}</div><h2>Swap for</h2>${this.picks(s, x.slot, 'planSwap', `${w}|${b}`, x)}</div>`; }
    return `<div class="sh" data-k="sh-${key}">${this.head(`Add to ${SLOTS[b].toLowerCase()}`, `Every ${DAYS[w]}`)}${this.picks(s, b, 'planPut', `${w}|${b}`)}<p class="mut">To add something new, create it under Your meals first.</p></div>`;
  },
  gone: () => `<div class="sh" data-k="sh-gone">${FOOD.head('Not here any more', 'It was removed')}</div>`,
  form: (slot, future) => `<div class="add mf"><label class="fld g"><span>${future ? 'Plan something new' : 'Something you ate'}</span><span class="box"><input id="nf-name" data-draft="1" maxlength="80" placeholder="Name" autocomplete="off"></span></label>${[['kcal', 'Calories', 'kcal'], ['prot', 'Protein', 'g'], ['carb', 'Carbs', 'g'], ['fat', 'Fat', 'g']].map(([k, n, u]) => `<label class="fld"><span>${n}</span><span class="box"><input id="nf-${k}" data-draft="1" inputmode="decimal" autocomplete="off"><em>${u}</em></span></label>`).join('')}${sw('keepNew', '', !!S.keep, 'Also save as a meal option')}${btn('addFood', future ? 'Plan it' : 'Add', { cls: 'pri', arg: slot || '' })}${!future && slot ? btn('planFood', 'Plan it for later', { cls: 'sec', arg: slot }) : ''}</div>`
};
const btnLink = (t, v) => `<a class="lk" href="#${v}">${t}</a>`;
// Keeps an eaten meal's saved numbers in step when it's edited for that day.
function mealSync(path, v) {
  let m = /^menu\.([\w:-]+)\.(name|ing|kcal|protein|carbs|fat)$/.exec(path); const d = S.date;
  if (m) { const day = Store.day(d), f = entries((day.food || {})[m[1]]).length; if (f) { const x = F.day(Store.settings(), d, { ...day, food: null }).find(q => q.key === m[1]); Store.setDay(d, `food.${m[1]}`, { [m[2]]: v ?? (x ? x[m[2]] : null), ...(/carbs|fat/.test(m[2]) ? { est: null } : {}) }); } }
  if (m && /carbs|fat/.test(m[2]) && ((Store.day(d).menu || {})[m[1]] || {}).est) Store.setDay(d, `menu.${m[1]}.est`, null);
  m = /^food\.([\w:-]+)\.(carbs|fat)$/.exec(path); if (m && Store.day(d).food?.[m[1]]?.est) Store.setDay(d, `food.${m[1]}.est`, null);
}
const itemOf = k => F.day(Store.settings(), S.date).find(x => x.key === k), CLR = { own: null, off: null, name: null, ing: null, kcal: null, protein: null, carbs: null, fat: null, est: null, por: null };
// Undo puts back exactly what the day held for this meal.
const mealUndo = k => { const d = S.date, o = Store.day(d), a = (o.menu || {})[k], b = (o.food || {})[k]; return () => { Store.setDay(d, 'menu.' + k, null); Store.setDay(d, 'food.' + k, null); if (!blank(a ?? null)) Store.setDay(d, 'menu.' + k, a); if (!blank(b ?? null)) Store.setDay(d, 'food.' + k, b); }; };
const mealSwap = (k, ov) => { const x = itemOf(k), was = mealUndo(k), t = ((Store.day(S.date).food || {})[k] || {}).t; Store.setDay(S.date, 'menu.' + k, { ...CLR, slot: x.slot || 'snack', ...(x.loose ? { t: t || Date.now() } : {}), ...ov }); if (x.eaten) { const y = F.one(Store.settings(), { menu: Store.day(S.date).menu }, k, F.week(Store.settings(), D.dow(S.date)).find(v => v.key === k)); Store.setDay(S.date, 'food.' + k, { ...F.snap(y), t }); } return was; };
Object.assign(ACT, {
  eat(k) {
    if (S.date > D.key()) return; const x = itemOf(k); if (!x) return;
    if (!x.eaten) { Store.setDay(S.date, 'food.' + k, { ...F.snap(x), t: Date.now() }); if (x.kcal == null) toast('Added without calories. Tap the meal to enter them.'); return; }
    const u = mealUndo(k); if (x.loose) ACT.closeSheet(); Store.setDay(S.date, 'food.' + k, null); toast(x.loose ? `${x.name} removed` : `${x.name} unticked`, u);
  },
  mealOpen(k) { S.allMeals = false; ACT.open('mi|' + k); }, mealAdd(k) { S.allMeals = false; ACT.open('ma|' + k); }, libOpen(id) { ACT.open('ml|' + id); }, planOpen(a) { S.allMeals = false; ACT.open('mw|' + a); }, planAdd(a) { S.allMeals = false; ACT.open('mn|' + a); }, mealsAll() { S.allMeals = true; draw(); },
  mealSwap(a) { const [k, id] = a.split('|'), u = mealSwap(k, { meal: id }); toast(`Swapped to ${F.meal(Store.settings(), id).name}`, u); $('#sheet .sh').scrollTop = 0; },
  mealOwn(k) { mealSwap(k, { meal: null, own: true, name: 'New meal' }); render(); $('#sheet .sh').scrollTop = 0; const e = $('#sheet input'); if (e) { e.focus(); e.select(); } },
  mealOff(k) { const x = itemOf(k), u = mealUndo(k); ACT.closeSheet(); Store.setDay(S.date, 'food.' + k, null); Store.setDay(S.date, 'menu.' + k, x.extra ? null : { off: true }); toast(x.extra ? `${x.name} deleted` : `${x.name} taken off this day`, u); },
  mealBack() { for (const x of F.day(Store.settings(), S.date)) if (x.off) Store.setDay(S.date, `menu.${x.key}.off`, null); },
  mealPut(a) { const [slot, id] = a.split('|'), s = Store.settings(), k = uid(), m = F.meal(s, id); ACT.closeSheet(); if (S.date > D.key()) Store.setDay(S.date, 'menu.' + k, { slot, meal: id, t: Date.now() }); else Store.setDay(S.date, 'food.' + k, { ...F.snap({ ...m, slot }), meal: id, t: Date.now() }); const d = S.date; toast(`${m.name} added`, () => { Store.setDay(d, 'food.' + k, null); Store.setDay(d, 'menu.' + k, null); }); },
  planFood(slot) { ACT.addFood(slot, null, true); },
  // Makes this day's version the one for every week. Edited numbers become a meal of their own.
  mealSave(k) {
    const s = Store.settings(), x = itemOf(k), w = D.dow(S.date), old = x.extra ? null : F.week(s, w).find(v => v.key === k).meal; let id = x.id;
    const like = F.same(s, x), made = !like && (x.extra || !id || x.edited); if (like) id = like.id; if (made) { id = uid(); const { slot, name, ing, kcal, protein, carbs, fat, est } = F.snap(x); Store.set('meals.' + id, { mine: true, slot: slot || 'snack', name, ing, kcal, protein, carbs, fat, est, o: Math.max(0, ...F.meals(s).map(m => m.o || 0)) + 1 }); }
    if (!x.extra) { Store.set(`menu.${w}.${k}.meal`, id); if (x.edited || x.swapped) Store.setDay(S.date, 'menu.' + k, { ...CLR, meal: null }); }
    toast(x.extra ? 'Saved to your meals' : `${x.name} is now on every ${DAYS[w]}`, () => { if (!x.extra) Store.set(`menu.${w}.${k}.meal`, old); if (made) Store.set('meals.' + id, null); });
  },
  planSwap(a) { const [w, k, id] = a.split('|'), old = F.week(Store.settings(), w).find(v => v.key === k).meal; Store.set(`menu.${w}.${k}.meal`, id); toast(`${DAYS[w]} changed`, () => Store.set(`menu.${w}.${k}.meal`, old)); $('#sheet .sh').scrollTop = 0; },
  planPut(a) { const [w, slot, id] = a.split('|'), k = uid(); ACT.closeSheet(); Store.set(`menu.${w}.${k}`, { slot, meal: id, o: 100 + F.week(Store.settings(), w).length }); toast(`Added to every ${DAYS[w]}`, () => Store.set(`menu.${w}.${k}`, null)); },
  planDel(a) { const [w, k] = a.split('|'), o = Store.settings().menu[w][k]; ACT.closeSheet(); Store.set(`menu.${w}.${k}`, null); toast(`Removed from every ${DAYS[w]}`, () => Store.set(`menu.${w}.${k}`, o)); },
  planAll(a) { const [w, k] = a.split('|'), s = Store.settings(), v = s.menu[w][k], was = s.menu, put = f => Store.patch('app/settings', { menu: Object.fromEntries(DAYS.map((_, i) => [i, { [k]: f(i) }])) }); const { slot, meal, time = null, o = 0 } = v; put(() => ({ slot, meal, time, o })); toast('On your plan every day', () => put(i => { const q = (was[i] || {})[k]; return blank(q ?? null) ? null : { time: null, ...q }; })); },
  keepNew() { S.keep = !S.keep; draw(); },
  mealPart(a) { const [k, f] = a.split('|'), x = itemOf(k), m = x && F.meal(Store.settings(), x.id); if (!m || (x.por === +f && !x.edited)) return; const u = mealSwap(k, { meal: x.id, ...(+f === 1 ? {} : F.part(m, +f)) }); if (x.edited && x.por === 1) toast('Your typed numbers were replaced', u); },
  // Saves this version as a new option and leaves the weekly plan alone.
  mealKeep(k) {
    const x = itemOf(k), s = Store.settings(), sn = F.snap(x), id = uid(); let name = String(x.name).trim(); if (F.meals(s).some(m => String(m.name).trim().toLowerCase() === name.toLowerCase())) name = `${name.slice(0, 62)}, ${nf(x.kcal || 0)} kcal`;
    const u = mealUndo(k); Store.set('meals.' + id, { ...sn, slot: SLOTS[x.slot] ? x.slot : 'snack', name, mine: true, o: Math.max(0, ...F.meals(s).map(m => m.o || 0)) + 1 }); if (SLOTS[x.slot]) mealSwap(k, { meal: id });
    toast(`Saved as “${name}”`, () => { u(); Store.set('meals.' + id, null); });
  },
  libNew() { const id = uid(); Store.set('meals.' + id, { name: 'New meal', slot: 'dinner', mine: true, o: Math.max(0, ...F.meals(Store.settings()).map(m => m.o || 0)) + 1 }); ACT.open('ml|' + id); const e = $('#sheet input'); if (e) { e.focus(); e.select(); } },
  libSlot(a) { const [id, k] = a.split('|'); Store.set(`meals.${id}.slot`, k); },
  libDel(id) {
    const s = Store.settings(), m = s.meals[id], at = DAYS.flatMap((n, w) => F.week(s, w).filter(v => v.meal === id).map(v => [w, v.key, s.menu[w][v.key]]));
    const run = () => { ACT.closeSheet(); Store.set('meals.' + id, null); at.forEach(([w, k]) => Store.set(`menu.${w}.${k}`, null)); toast(`${m.name || 'Meal'} deleted`, () => { Store.set('meals.' + id, m); at.forEach(([w, k, v]) => Store.set(`menu.${w}.${k}`, v)); }); };
    at.length ? ask(`Delete ${m.name}?`, `It also comes off your weekly plan for ${[...new Set(at.map(v => DAYS[v[0]]))].join(', ')}. Days where you already ate it stay as they are.`, [['Delete meal', run, 'danger']]) : run();
  }
});
