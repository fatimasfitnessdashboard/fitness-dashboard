// Water, steps, treadmill, supplements, the single-supplement tracker, and sleep and recovery. Each is a card on Today with everything in its panel.
const mean = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const day3 = i => DAYS[i].slice(0, 3);
// Seven bars, Monday to Sunday, with the target as a dashed line. Empty days stay empty.
function bars7(v, goal, color, fmt, unit) {
  const mx = Math.max((goal || 0) * 1.15, ...v.map(x => x || 0), 1);
  return `<div class="wkb" role="img" aria-label="${esc(v.map((x, i) => `${DAYS[i]} ${x ? fmt(x) + ' ' + unit : 'nothing logged'}`).join(', '))}">${goal ? `<i class="tl" style="bottom:calc(20px + ${(goal / mx * 100).toFixed(1)}% * .74)"></i>` : ''}${v.map((x, i) => `<div data-k="${i}"><small>${x ? fmt(x) : ''}</small><b style="height:${((x || 0) / mx * 74).toFixed(1)}%;background:${color}"></b><span>${day3(i)}</span></div>`).join('')}</div>`;
}
// The week shown in a panel. Its arrows look back without changing the day you're logging.
const wkDay = () => D.add(S.date, (S.wko || 0) * 7);
function wkHead(title) {
  const w = D.week(wkDay()), now = D.week(D.key())[0];
  return `<div class="hd2 wkh"><div class="ti"><b>${title}</b><span>${w[0] === now ? 'This week' : `${D.short(w[0])} to ${D.short(w[6])}`}</span></div>${btn('wkGo', icon('left', 18), { cls: 'ib', arg: -1, label: 'Week before' })}${btn('wkGo', icon('right', 18), { cls: 'ib', arg: 1, label: 'Week after', dis: w[0] >= now })}</div>`;
}
const vsWeek = (a, b, unit, what = 'The week before') => (b == null ? '' : ` ${what}: ${nf(b)} ${unit}${a == null ? '' : a === b ? ', the same' : `, so ${a > b ? 'up' : 'down'} ${nf(Math.abs(a - b))}`}.`);
// Five weeks of days, filled by how much was done. Tapping a day opens it.
function dots35(d, fn, color) {
  const end = D.week(d)[6], l = Array.from({ length: 35 }, (_, i) => D.add(end, i - 34)), t = D.key();
  return `<div class="d35" role="group" aria-label="Last five weeks">${DAYS.map(n => `<small>${n[0]}</small>`).join('')}${l.map(k => { const p = k > t ? null : fn(k); return `<button type="button" data-k="${k}" data-act="date" data-arg="${k}" class="${k === d ? 'on' : ''}" ${k > t ? 'disabled' : ''} aria-label="${esc(D.long(k))}${p === null ? '' : `, ${Math.round(p * 100)}%`}"><i style="--p:${Math.round((p || 0) * 100)}%;--c:${color}" class="${p === null ? 'na' : ''}">${D.parse(k).getDate()}</i></button>`; }).join('')}</div>`;
}
const TREAD = { min: ['Duration', 'min', 'num', 1, 600], km: ['Distance', 'km', 'num', 0, 100], speed: ['Speed', 'km/h', 'num', 0, 30], incline: ['Incline', '%', 'num', 0, 40], kcal: ['Calories burned', 'kcal', 'int', 0, 3000] };
const T = {
  list: days => Object.keys(days).flatMap(k => entries(days[k].tread).map(([id, v]) => ({ k, id, ...v }))).sort((a, b) => (a.k === b.k ? (a.t || 0) - (b.t || 0) : a.k < b.k ? -1 : 1)),
  sum: l => ({ n: l.length, min: l.reduce((a, v) => a + (v.min || 0), 0), km: l.reduce((a, v) => a + (v.km || 0), 0) }),
  pace: v => v.speed ?? (v.min && v.km ? v.km / v.min * 60 : null),
  line: v => [v.min != null && `${nf(v.min, 1)} min`, v.km != null && `${nf(v.km, 2)} km`, T.pace(v) != null && `${nf(T.pace(v), 1)} km/h`, v.incline != null && `${nf(v.incline, 1)}% incline`, v.kcal != null && `${nf(v.kcal)} kcal`].filter(Boolean).join(', ') || 'No details'
};
const WELL = { sleep: ['Hours of sleep', 'h'], quality: ['Sleep quality', 'Poor', 'Great'], energy: ['Energy', 'Low', 'High'], mood: ['Mood', 'Low', 'Good'], sore: ['Muscle soreness', 'None', 'Very sore'], recovery: ['Recovery', 'Drained', 'Ready'] };
const wellOn = s => Object.keys(WELL).filter(k => (s.well || {})[k] !== false);
const taken = (day, id, f) => Math.min(1, ((day.supps || {})[id] || 0) / (f || 1));
// Two offset waves, each two periods wide, so sliding by half loops without a seam.
const WAVE = [1, 2].map(i => `<svg class="wave w${i}" viewBox="0 0 240 12" preserveAspectRatio="none"><path d="M0 6C20 0 40 0 60 6S100 12 120 6 160 0 180 6s40 6 60 0V12H0z"/></svg>`).join('');
Object.assign(TODAY, {
  water({ d, day, days, g, future }) {
    const w = C.water(day), mx = Math.max(g.water, Math.ceil(w / 250) * 250), wd = wkDay(), v = D.week(wd).map(k => C.water(days[k] || {})), gw = C.goals(Store.settings(), wd).water, on = v.filter(x => x), a = mean(on), b = mean(D.week(D.add(wd, -7)).map(k => C.water(days[k] || {})).filter(x => x));
    const rows = entries(day.water).sort((p, q) => (p[1].t || 0) - (q[1].t || 0)).map(([id, e]) => `<div class="wr" data-k="${id}"><span class="mut">${e.t ? new Date(e.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''}</span>${field(`day|water.${id}.ml|int|1|5000|Amount`, e.ml, { label: '<span class="sr">Amount</span>', unit: 'ml' })}${btn('delWater', icon('x', 18), { cls: 'ib', arg: id, label: `Remove ${e.ml} ml` })}</div>`).join('');
    return { color: 'var(--c-water)', sub: w >= g.water ? 'Target reached' : `${nf(g.water - w)} ml to go`, val: `${nf(w)}<small> ml</small>`, under: `<div class="liq ${w ? '' : 'nil'}" style="height:${(Math.min(1, w / g.water) * 100).toFixed(1)}%" aria-hidden="true">${WAVE}</div>`,
      tile: `<div class="val wv">${nf(w / 1000, 2)}<small> L</small></div><p class="mut">of ${nf(g.water / 1000, 2)} L, ${Math.round(w / g.water * 100)}%</p>${future ? '' : `<div class="q">${btn('water', '+250', { cls: 'pill', arg: 250, label: 'Add 250 ml' })}${btn('water', '+500', { cls: 'pill', arg: 500, label: 'Add 500 ml' })}${btn('waterLess', '−', { cls: 'pill', label: 'Take off 250 ml', dis: !w })}</div>`}`,
      body: `<div class="ringr">${ring(w / g.water, { size: 112, w: 9, color: 'var(--c-water)', inner: `<strong>${Math.round(w / g.water * 100)}%</strong>`, label: `${Math.round(w / g.water * 100)}% of your water target` })}<div class="figs"><div><strong id="wl">${nf(w / 1000, 2)} L</strong><small id="wm">${nf(w)} ml today</small></div><div><strong>${nf(g.water / 1000, 2)} L</strong><small>target</small></div></div></div>
      ${future ? '' : `<label class="sl wsl"><span class="sr">Water today, in millilitres</span><input type="range" id="wslide" min="0" max="${mx}" step="50" value="${w}" style="--v:${(w / mx * 100).toFixed(1)}%" aria-valuetext="${nf(w)} ml"><span><i>0</i><i>${nf(mx)} ml</i></span></label><div class="chips">${[250, 500, 750].map(n => btn('water', `${icon('plus', 16)}${n} ml`, { cls: 'chip', arg: n })).join('')}</div><div class="add one"><label class="fld g"><span>Another amount</span><span class="box"><input id="nw" data-draft="1" inputmode="numeric" autocomplete="off"><em>ml</em></span></label>${btn('addWater', 'Add', { cls: 'pri' })}</div>`}${rows ? `<div class="rows">${rows}</div>` : ''}
      ${wkHead('Water by day')}${bars7(v, gw, 'var(--c-water)', x => nf(x / 1000, 2), 'litres')}<p class="mut">${a == null ? 'Nothing logged in this week.' : `Average ${nf(a)} ml over ${on.length} logged ${on.length === 1 ? 'day' : 'days'}, target reached on ${v.filter(x => x >= gw).length}.${vsWeek(a, b, 'ml')}`}</p>` };
  },
  steps({ s, d, day, days, g, future }) {
    const n = day.steps || 0, st = C.stepStage(s, d), of = q => D.week(q).map(k => (days[k] || {}).steps ?? null), avg = q => mean(of(q).filter(v => v != null)), a0 = avg(d), wd = wkDay(), w = D.week(wd), v = of(wd), a = avg(wd), b = avg(D.add(wd, -7)), gw = w.map(k => C.goals(s, k).steps), hit = v.filter((x, i) => x != null && x >= gw[i]).length, t = D.key();
    const mark = st && st < g.steps ? st / g.steps : null;
    return { color: 'var(--c-steps)', tile: `<div class="stp">${ring(n / g.steps, { size: 104, w: 8, color: 'var(--c-steps)', mark, inner: `<strong>${nf(n)}</strong><small>of ${nf(g.steps)}</small>`, label: `${nf(n)} of ${nf(g.steps)} steps` })}</div><p class="mut c">${n >= g.steps ? 'Target reached' : `${nf(g.steps - n)} to go`}</p>`, sub: n >= g.steps ? 'Target reached' : `${nf(g.steps - n)} to go`, val: `${nf(n)}<small> / ${nf(g.steps)}</small>`, p: n / g.steps, mark, foot: mark ? `This week’s plan: ${nf(st)} a day` : a0 != null ? `${nf(a0)} average this week` : '',
      body: `<div class="ringr">${ring(n / g.steps, { size: 112, w: 9, color: 'var(--c-steps)', mark, inner: `<strong>${Math.round(n / g.steps * 100)}%</strong>`, label: `${Math.round(n / g.steps * 100)}% of your step target` })}<div class="figs"><div><strong>${nf(n)}</strong><small>of ${nf(g.steps)} steps</small></div><div><strong>${nf(Math.max(0, g.steps - n))}</strong><small>to go</small></div></div></div>
      ${mark ? `<p class="mut">The mark is your plan’s average for this week: ${nf(st)} steps${n >= st ? ', and you’ve passed it' : ''}.</p>` : ''}
      ${field('day|steps|int|0|150000|Steps', day.steps, { label: 'Steps for this day, typed in by you', dis: future })}
      ${wkHead('Steps by day')}<div class="figs four"><div><strong>${nf(v.reduce((x, y) => x + (y || 0), 0))}</strong><small>total</small></div><div><strong>${a == null ? '–' : nf(a)}</strong><small>daily average</small></div><div><strong>${hit}</strong><small>${hit === 1 ? 'day' : 'days'} at target</small></div></div>
      ${b != null ? `<p class="mut">${vsWeek(a, b, 'a day').trim()}</p>` : ''}
      <details data-k="s7"><summary><b>All seven days</b><span class="chev">${icon('down', 16)}</span></summary><div class="s7">${w.map((k, i) => `<div data-k="${k}"><span><b>${DAYS[i]}</b><small>${v[i] == null ? D.short(k) : v[i] >= gw[i] ? 'Target reached' : Math.round(v[i] / gw[i] * 100) + '% of target'}</small></span>${field(`on@${k}|steps|int|0|150000|Steps`, v[i], { label: `<span class="sr">Steps on ${D.long(k)}</span>`, dis: k > t, id: 'st-' + k })}${bar((v[i] || 0) / gw[i], 'var(--c-steps)')}</div>`).join('')}</div></details>` };
  },
  treadmill({ s, d, day, days, future }) {
    const all = T.list(days), l = all.filter(v => v.k === d), x = T.sum(l), w = D.week(d), wk = T.sum(all.filter(v => v.k >= w[0] && v.k <= w[6])), mo = T.sum(all.filter(v => v.k.slice(0, 7) === d.slice(0, 7))), pl = C.planned(s, d) === 'treadmill', ticked = C.acts(day).includes('treadmill');
    const f = q => `<div class="figs four"><div><strong>${q.n}</strong><small>${q.n === 1 ? 'session' : 'sessions'}</small></div><div><strong>${nf(q.min)}</strong><small>minutes</small></div><div><strong>${nf(q.km, 1)}</strong><small>km</small></div></div>`;
    return { color: 'var(--c-tread)', sub: l.length ? `${x.km ? nf(x.km, 2) + ' km' : l.length === 1 ? '1 session' : l.length + ' sessions'}` : ticked ? 'Done, no details yet' : pl ? 'Planned for this day' : 'Not planned for this day', txt: !l.length, val: l.length ? `${nf(x.min)}<small> min</small>` : ticked ? 'Done' : 'No session yet', mins: x.min,
      body: `${l.length ? `<div class="recs">${l.map(v => this.trow(v)).join('')}</div>` : ''}
      ${future ? '' : `<details data-k="tadd" ${pl && !l.length ? 'open' : ''}><summary><b>${l.length ? 'Add another session' : 'Add a session'}</b><span class="chev">${icon('down', 16)}</span></summary><div class="add mf"><label class="fld g"><span>Date</span><span class="box"><input id="tr-day" type="date" value="${d}" max="${D.key()}"></span></label>${Object.entries(TREAD).map(([k, v]) => `<label class="fld ${k === 'kcal' ? 'g' : ''}"><span>${v[0]}</span><span class="box"><input id="tr-${k}" data-draft="1" inputmode="decimal" autocomplete="off" ${k === 'min' ? '' : 'placeholder="Optional"'}><em>${v[1]}</em></span></label>`).join('')}<label class="fld g"><span>Notes</span><span class="box"><input id="tr-note" data-draft="1" maxlength="500" autocomplete="off" placeholder="Optional"></span></label>${btn('addTread', 'Add session', { cls: 'pri' })}</div><p class="mut">Leave speed empty and it’s worked out from time and distance.</p></details>`}
      <p class="lbl">This week</p>${f(wk)}<p class="lbl">${esc(D.fmt(d, { month: 'long', year: 'numeric' }))}</p>${f(mo)}
      ${all.length ? `<details data-k="tall"><summary><b>All sessions</b><span class="mut">${all.length}</span><span class="chev">${icon('down', 16)}</span></summary><div class="recs">${all.slice().reverse().slice(0, S.trAll ? 1e4 : 30).map(v => this.trow(v, 1)).join('')}</div>${all.length > 30 && !S.trAll ? btn('trMore', 'Show earlier sessions', { cls: 'sec' }) : ''}</details>` : ''}` };
  },
  trow: (v, dated) => `<div class="rec" data-k="${dated ? 'a' : ''}${v.id}"><button type="button" class="open" data-act="treadOpen" data-arg="${v.k}|${v.id}"><span class="ti"><b>${dated ? esc(D.fmt(v.k, { weekday: 'short', day: 'numeric', month: 'short' })) : v.min != null ? nf(v.min, 1) + ' min' : 'Session'}</b><span>${esc(T.line(v))}${v.note ? `. ${esc(v.note)}` : ''}</span></span><span class="chev r">${icon('right', 16)}</span></button></div>`,
  treadSheet(k, id) {
    const v = (Store.day(k).tread || {})[id], has = v && !blank(v), hd = `<div class="shh"><span class="ic" style="color:var(--c-tread)">${icon('treadmill', 20)}</span><span class="ti"><b>Treadmill session</b><span>${esc(D.long(k))}</span></span>${btn('treadBack', icon('x', 20), { cls: 'ib', label: 'Close' })}</div>`; if (!has) return `<div class="sh" data-k="sh-gone">${hd}<p>This session was removed.</p></div>`;
    const p = T.pace(v);
    return `<div class="sh" data-k="sh-tr${id}">${hd}<div class="two-f">${Object.entries(TREAD).map(([q, r]) => field(`on@${k}|tread.${id}.${q}|${r[2]}|${r[3]}|${r[4]}|${r[0]}`, v[q] == null ? '' : nf(v[q], 2).replace(/,/g, ''), { label: r[0], unit: r[1], ph: q === 'speed' && p != null ? nf(p, 1) : '' })).join('')}<label class="fld"><span>Date</span><span class="box"><input id="tr-move" type="date" value="${k}" max="${D.key()}" data-tr="${k}|${id}"></span></label></div>${field(`on@${k}|tread.${id}.note|text|0|500|Notes`, v.note, { label: 'Notes' })}${btn('delTread', 'Delete session', { cls: 'sec', arg: `${k}|${id}` })}</div>`;
  },
  supps({ s, d, day, days, future }) {
    const l = C.supps(s, d), x = C.suppDone(s, d, day), first = Object.keys(days).filter(k => entries(days[k].supps).some(([, v]) => v)).sort()[0], t = D.key(), back = n => Array.from({ length: n }, (_, i) => D.add(d > t ? t : d, -i)).filter(k => first && k >= first);
    const pc = n => { const v = back(n).map(k => C.suppDone(s, k, days[k] || {})).filter(q => q.total).map(q => q.p); return v.length ? Math.round(mean(v) * 100) + '%' : '–'; };
    return { color: 'var(--c-supps)', sub: x.total ? `${x.taken} of ${x.total} taken` : 'None set up', val: `${x.taken}<small> / ${x.total}</small>`, p: x.p, extra: `<div class="sul">${l.slice(0, l.length > 3 ? 2 : 3).map(([id, v]) => { const f = v.freq || 1, n = Math.min(f, (day.supps || {})[id] || 0); return `<button type="button" class="su ${n >= f ? 'on' : ''}" data-k="${id}" data-act="supp" data-arg="${id}" aria-pressed="${n >= f}" ${future ? 'disabled' : ''}><i>${n >= f ? icon('check', 13) : ''}</i><span>${esc(v.name)}</span></button>`; }).join('')}${l.length > 3 ? btn('open', `<span>${l.length - 2} more</span>`, { cls: 'su', arg: 'supps' }) : ''}</div>`,
      body: l.length ? `${bar(x.p, 'var(--c-supps)')}<div class="ticks">${l.map(([id, v]) => { const f = v.freq || 1, n = Math.min(f, (day.supps || {})[id] || 0); return `<div class="tkr" data-k="${id}"><button type="button" class="tick ${n >= f ? 'on' : ''}" data-act="supp" data-arg="${id}" aria-pressed="${n >= f}" ${future ? 'disabled' : ''}><span class="cb">${n >= f ? icon('check', 18) : f > 1 ? `${n}/${f}` : ''}</span><span class="ti"><b>${esc(v.name)}</b><span>${v.dose != null ? `${nf(v.dose, 2)} ${esc(v.unit || '')}, ${esc((v.time || 'Any time').toLowerCase())}` : esc(v.time || 'Any time')}</span></span></button>${btn('suppOpen', icon('right', 18), { cls: 'ib', arg: id, label: `${v.name}: dose and records` })}</div>`; }).join('')}</div><p class="mut">Tap the arrow for a supplement’s dose, streak and records.</p>
      <h2>How consistent you’ve been</h2>${first ? `<div class="figs four"><div><strong>${Math.round(x.p * 100)}%</strong><small>this day</small></div><div><strong>${pc(7)}</strong><small>last 7 days</small></div><div><strong>${pc(30)}</strong><small>last 30 days</small></div></div>${dots35(d, k => (k < first || !C.suppDone(s, k, {}).total ? null : C.suppDone(s, k, days[k] || {}).p), 'var(--c-supps)')}<div class="recs">${l.map(([id, v]) => { const q = back(30).filter(k => !v.from || k >= v.from), n = q.filter(k => taken(days[k] || {}, id, v.freq) >= 1).length; return `<div class="rec" data-k="c${id}"><div class="ti"><b>${esc(v.name)}</b><span>Taken on ${n} of the last ${q.length} ${q.length === 1 ? 'day' : 'days'}</span></div></div>`; }).join('')}</div>` : '<p class="mut">Your history starts with the first one you tick.</p>'}${btn('goSupps', 'Edit your supplements', { cls: 'sec' })}` : `<p class="mut">Add your supplements in Settings.</p>${btn('goSupps', 'Open Settings', { cls: 'sec' })}` };
  },
  // One supplement in full: dose for the day, days in a row and every record.
  suppSheet(id) {
    const s = Store.settings(), d = S.date, day = Store.day(d), days = Store.days(), future = d > D.key(), f = { id, ...(s.supps || {})[id] };
    const q = f.freq || 1, n = Math.min(q, (day.supps || {})[f.id] || 0), on = n >= q, u = f.unit || '', dose = k => ((days[k] || {}).doses || {})[f.id] ?? f.dose, hit = k => taken(days[k] || {}, f.id, q), log = Object.keys(days).filter(k => (days[k].supps || {})[f.id] > 0).sort(), t = D.key(), first = log[0], end = d > t ? t : d;
    let run = 0, k0 = hit(end) >= 1 ? end : D.add(end, -1); while (first && k0 >= first && hit(k0) >= 1) { run++; k0 = D.add(k0, -1); }
    const m = Array.from({ length: 30 }, (_, i) => D.add(end, -i)).filter(k => first && k >= first), mn = m.filter(k => hit(k) >= 1).length, ds = dose(d);
    return `<div class="sh" data-k="sh-su${id}"><div class="shh"><span class="ic" style="color:var(--c-supps)">${icon('supps', 20)}</span><span class="ti"><b>${esc(f.name || 'Supplement')}</b><span>${on ? 'Taken' : n ? `${n} of ${q} taken` : 'Not taken yet'}</span></span>${btn('suppBack', icon('x', 20), { cls: 'ib', label: 'Close' })}</div><button type="button" class="tick ${on ? 'on' : ''}" data-act="supp" data-arg="${f.id}" aria-pressed="${on}" ${future ? 'disabled' : ''}><span class="cb">${on ? icon('check', 18) : q > 1 ? `${n}/${q}` : ''}</span><span class="ti"><b>${on ? 'Taken' : 'Not taken yet'}</b><span>${esc(D.long(d))}</span></span></button>
      <div class="two-f">${field(`day|doses.${f.id}|num|0|100000|Dose`, ds, { label: 'Dose on this day', unit: u, dis: future })}${field(`set|supps.${f.id}.dose|num|0|100000|Dose`, f.dose, { label: 'Usual daily dose', unit: u })}</div>
      ${first ? `<div class="figs four"><div><strong>${run}</strong><small>${run === 1 ? 'day' : 'days'} in a row</small></div><div><strong>${mn}/${m.length}</strong><small>last 30 days</small></div><div><strong>${log.length}</strong><small>days in total</small></div></div>${dots35(d, k => (k < first ? null : hit(k)), 'var(--c-supps)')}<details data-k="flog"><summary><b>Records</b><span class="mut">${log.length}</span><span class="chev">${icon('down', 16)}</span></summary><div class="recs">${log.slice().reverse().slice(0, 60).map(k => `<div class="rec" data-k="${k}"><button type="button" class="open" data-act="date" data-arg="${k}"><span class="ti"><b>${esc(D.fmt(k, { weekday: 'short', day: 'numeric', month: 'short' }))}</b><span>${dose(k) == null ? 'Taken' : `${nf(dose(k), 2)} ${esc(u)}`}${hit(k) < 1 ? ', part of the day’s doses' : ''}</span></span></button></div>`).join('')}</div></details>` : '<p class="mut">Your history starts the first time you mark it taken.</p>'}
      ${field(`set|supps.${id}.name|text|1|60|Name`, f.name, { label: 'Name' })}</div>`;
  },
  sleep({ s, d, day, days, future }) {
    const w = day.well || {}, on = wellOn(s), rest = C.acts(day).includes('rest'), rated = on.filter(k => w[k] != null), m = on.includes(S.wm) ? S.wm : on[0], n = S.wp || 7, end = d > D.key() ? D.key() : d, from = D.add(end, 1 - n);
    const get = (k, a, b) => Object.keys(days).sort().filter(q => q >= a && q <= b && (days[q].well || {})[k] != null).map(q => ({ k: q, v: days[q].well[k] })), pts = m ? get(m, from, end) : [], a = mean(pts.map(p => p.v)), b = m ? mean(get(m, D.add(from, -n), D.add(from, -1)).map(p => p.v)) : null, unit = m === 'sleep' ? 'h' : 'of 5';
    const rate = k => `<div class="rate" data-k="${k}" role="group" aria-label="${WELL[k][0]}"><p class="lbl">${WELL[k][0]}</p><div class="seg">${[1, 2, 3, 4, 5].map(v => btn('well', v, { arg: `${k}|${v}`, cls: w[k] === v ? 'on' : '', dis: future, label: `${WELL[k][0]} ${v} of 5`, extra: `aria-pressed="${w[k] === v}"` })).join('')}</div><span class="ends"><i>${WELL[k][1]}</i><i>${WELL[k][2]}</i></span></div>`;
    return { color: 'var(--c-sleep)', sub: rated.length ? `${rated.length} of ${on.length} filled in` : 'How did you sleep and feel?', txt: w.sleep == null, val: w.sleep != null ? `${nf(w.sleep, 2)}<small> h sleep</small>` : rated.length ? 'Logged' : 'Not logged yet', foot: ['quality', 'energy', 'recovery'].filter(k => w[k] != null && on.includes(k)).map(k => `${WELL[k][0].replace('Sleep q', 'Q')} ${w[k]}`).join(', '),
      body: `${on.includes('sleep') ? `${field('day|well.sleep|num|0|24|Hours of sleep', w.sleep == null ? '' : nf(w.sleep, 2), { label: 'Hours of sleep', unit: 'h', dis: future })}${future ? '' : `<div class="q hq">${[6, 7, 7.5, 8, 9].map(v => btn('well', nf(v, 1) + ' h', { cls: 'pill' + (w.sleep === v ? ' sel' : ''), arg: `sleep|${v}` })).join('')}</div>`}` : ''}
      ${on.filter(k => k !== 'sleep').map(rate).join('')}<p class="mut">Tap a number again to clear it.</p>
      ${btn('act', `${rest ? icon('check', 16) : ''}${rest ? 'Rest day' : 'Mark as a rest day'}`, { cls: 'chip' + (rest ? ' on' : ''), arg: 'rest', dis: future, extra: `aria-pressed="${rest}"` })}
      <label class="fld"><span>Notes on how you feel</span><textarea id="wnt" data-f="day|well.note|text|0|2000|Notes" rows="2" ${future ? 'disabled' : ''}>${esc(w.note || '')}</textarea></label>
      ${m ? `<h2>Trends</h2><div class="pills">${on.map(k => btn('wm', WELL[k][0].replace('Hours of sleep', 'Sleep'), { cls: 'pill' + (k === m ? ' on' : ''), arg: k, extra: `aria-pressed="${k === m}"` })).join('')}</div><div class="seg" role="group" aria-label="Period">${[[7, '7 days'], [30, '30 days']].map(([v, t]) => btn('wp', t, { arg: v, cls: v === n ? 'on' : '', extra: `aria-pressed="${v === n}"` })).join('')}</div>
      ${pts.length ? `<p class="mut">Average ${nf(a, 1)} ${unit} over ${pts.length} logged ${pts.length === 1 ? 'day' : 'days'}.${b == null ? '' : ` The ${n} days before: ${nf(b, 1)}.`}</p>${chart('wc', { from, to: end, dots: pts, line: pts, goal: null, unit, width: Math.min(innerWidth, 560) - 34 })}` : '<p class="mut">Nothing logged in this period yet.</p>'}` : ''}
      <details data-k="wset"><summary><b>Choose what to track</b><span class="chev">${icon('down', 16)}</span></summary><div class="sws">${Object.entries(WELL).map(([k, v]) => sw('wellOn', k, on.includes(k), v[0])).join('')}</div><p class="mut">Hiding one keeps what you already logged. To hide the whole card, use Today’s cards in Settings.</p></details>` };
  }
});
const actOff = k => !entries(Store.day(k).tread).length;
document.addEventListener('input', e => { if (e.target.id !== 'wslide') return; const v = +e.target.value, a = $('#wl'), b = $('#wm'); a.textContent = nf(v / 1000, 2) + ' L'; b.textContent = nf(v) + ' ml today'; e.target.style.setProperty('--v', v / e.target.max * 100 + '%'); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'wslide') { t.blur(); ACT.waterTo(+t.value); }
  if (t.id === 'tr-move' && D.valid(t.value) && t.value <= D.key()) { const [k, id] = t.dataset.tr.split('|'); if (t.value === k) return; const v = Store.day(k).tread[id]; Store.patch('days/' + t.value, { tread: { [id]: v }, acts: { treadmill: { t: Date.now() } } }); ACT.dropTread(k, id); S.sheet = `tr|${t.value}|${id}`; draw(); toast('Date changed'); }
});
Object.assign(ACT, {
  wkGo(n) { S.wko = Math.min((S.wko || 0) + +n, Math.round(D.diff(D.week(S.date)[0], D.week(D.key())[0]) / 7)); draw(); },
  // The slider sets the day's total: up adds an entry, down takes from the latest ones first.
  waterTo(v) {
    const d = S.date, day = Store.day(d), now = C.water(day), l = entries(day.water).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)); let less = now - v; if (!less) return;
    if (less < 0) { const id = uid(); Store.setDay(d, 'water.' + id, { ml: -less, t: Date.now() }); return toast(`${nf(-less)} ml added`, () => Store.setDay(d, 'water.' + id, null)); }
    const p = {}, was = {}; for (const [id, e] of l) { if (less <= 0) break; was[id] = e; if (e.ml <= less) p[id] = null; else p[id] = { ml: e.ml - less }; less -= e.ml; }
    Store.patch('days/' + d, { water: p }); toast(`${nf(now - v)} ml taken off`, () => Store.patch('days/' + d, { water: was }));
  },
  addTread() {
    const o = { t: Date.now() }, day = $('#tr-day').value; if (!D.valid(day) || day > D.key()) return bad($('#tr-day'), 'Choose today or an earlier date.');
    for (const [k, r] of Object.entries(TREAD)) { const e = $('#tr-' + k), v = num(e.value); if (v === null && k !== 'min') continue; if (!(v >= r[3] && v <= r[4])) return bad(e, `Enter ${r[0].toLowerCase()} from ${r[3]} to ${r[4]} ${r[1]}.`); o[k] = Math.round(v * 100) / 100; }
    const nt = $('#tr-note'), id = uid(); if (nt.value.trim()) o.note = nt.value.trim(); const had = (Store.day(day).acts || {}).treadmill;
    Store.patch('days/' + day, { tread: { [id]: o }, acts: { treadmill: had && !blank(had) ? had : { t: o.t } } }); [...Object.keys(TREAD), 'note'].forEach(k => { $('#tr-' + k).value = ''; }); toast(day === S.date ? 'Session added' : `Session added to ${D.short(day)}`);
  },
  treadOpen(a) { S.trFrom = S.sheet; ACT.open('tr|' + a); }, treadBack() { ACT.open('workout'); }, suppOpen(id) { ACT.open('su|' + id); }, suppBack() { ACT.open('supps'); }, waterLess() { ACT.waterTo(Math.max(0, C.water(Store.day(S.date)) - 250)); }, trMore() { S.trAll = true; draw(); },
  dropTread(k, id) { Store.setDay(k, 'tread.' + id, null); if (actOff(k)) Store.setDay(k, 'acts.treadmill', null); },
  delTread(a) { const [k, id] = a.split('|'), day = Store.day(k), v = day.tread[id], ac = (day.acts || {}).treadmill; ACT.dropTread(k, id); ACT.treadBack(); toast('Session deleted', () => Store.patch('days/' + k, { tread: { [id]: v }, acts: { treadmill: ac || { t: Date.now() } } })); },
  goSupps() { ACT.closeSheet(); go('setup'); setTimeout(() => { const e = $('[data-k=supps]'); if (e) e.scrollIntoView({ block: 'start' }); }, 80); },
  // Keeps the dose taken with the day, so changing the usual dose later doesn't rewrite history.
  supp(id) { const v = Store.settings().supps[id], f = v.freq || 1, day = Store.day(S.date), n = (day.supps || {})[id] || 0, off = n >= f, had = (day.doses || {})[id]; Store.patch('days/' + S.date, { supps: { [id]: off ? 0 : n + 1 }, ...(!off && had == null && v.dose != null ? { doses: { [id]: v.dose } } : {}) }); },
  well(a) { const [k, v] = a.split('|'), o = (Store.day(S.date).well || {})[k]; Store.setDay(S.date, 'well.' + k, o === +v ? null : +v); },
  wellOn(k) { Store.set('well.' + k, (Store.settings().well || {})[k] === false); }, wm(k) { S.wm = k; draw(); }, wp(n) { S.wp = +n; draw(); }
});

// ---- Activity calendar and habit tracker: the two wide cards.
const KIND = { gym: ['Gym'], home: ['Home workout'], treadmill: ['Treadmill'], rest: ['Rest day'] };
const A = {
  of: day => { const a = C.acts(day || {}); return Object.keys(KIND).filter(k => (k === 'gym' ? a.some(x => 'ABC'.includes(x)) : a.includes(k))); },
  sum(days, ks) { const o = { gym: 0, home: 0, treadmill: 0, rest: 0, active: 0 }; for (const k of ks) { const a = C.acts(days[k] || {}), t = entries((days[k] || {}).tread).length; o.gym += a.filter(x => 'ABC'.includes(x)).length; o.home += a.includes('home') ? 1 : 0; o.treadmill += Math.max(t, a.includes('treadmill') ? 1 : 0); o.rest += a.includes('rest') ? 1 : 0; o.active += a.some(x => x !== 'rest') ? 1 : 0; } return o; },
  month: d => { const f = d.slice(0, 7) + '-01', n = D.diff(f, D.add(f, 40).slice(0, 7) + '-01'); return Array.from({ length: n }, (_, i) => D.add(f, i)); },
  // The month on show. Its arrows look back without changing the day you're logging.
  at() { const [y, m] = S.date.split('-').map(Number); return D.key(new Date(y, m - 1 + (S.calo || 0), 1, 12)); },
  grid(days, first) {
    const t = D.key(), l = A.month(first), pad0 = D.dow(l[0]);
    const cell = k => { const a = A.of(days[k]), f = a.filter(x => x !== 'rest'), bg = f.length ? `background:conic-gradient(${f.map((x, i) => `var(--k-${x}) ${i / f.length * 100}% ${(i + 1) / f.length * 100}%`).join(',')})` : ''; return `<button type="button" data-k="${k}" data-act="peek" data-arg="workout|${k}" class="${k === t ? 'tdy' : ''}" ${k > t ? 'disabled' : ''} aria-label="${esc(D.long(k))}: ${a.map(x => KIND[x][0]).join(', ') || 'nothing logged'}"><i class="${f.length ? 'f' : ''} ${a.includes('rest') ? 'r' : ''}" style="${bg}">${D.parse(k).getDate()}</i></button>`; };
    return `<div class="calg" role="group" aria-label="${esc(D.fmt(first, { month: 'long', year: 'numeric' }))}">${DAYS.map(n => `<small>${n[0]}</small>`).join('')}${'<span></span>'.repeat(pad0)}${l.map(cell).join('')}</div>`;
  },
  legend: o => `<div class="leg">${Object.keys(KIND).map(k => `<span><i class="${k === 'rest' ? 'r' : ''}" style="${k === 'rest' ? '' : `background:var(--k-${k})`}"></i>${KIND[k][0]} <b>${o[k]}</b></span>`).join('')}</div>`,
  head(first) { const now = D.key().slice(0, 7); return `<div class="hd2 calh"><b>${esc(D.fmt(first, { month: 'long', year: 'numeric' }))}</b><span class="sp"></span>${btn('calGo', icon('left', 18), { cls: 'ib', arg: -1, label: 'Month before' })}${btn('calGo', icon('right', 18), { cls: 'ib', arg: 1, label: 'Month after', dis: first.slice(0, 7) >= now })}</div>`; }
};
const H = {
  // Rows filled in by what you log, then your own.
  auto(s, d) { const g = C.goals(s, d), on = { ...DEFAULTS.habits, ...Object.fromEntries(entries(s.habits)) }; return [['water', `${nf(g.water / 1000, 2)} L water`, 'water'], ['steps', `${nf(g.steps)} steps`, 'steps'], ['kcal', 'Calories on target', 'food'], ['protein', `${nf(g.protein)} g protein`, 'food'], ['workout', 'Workout', 'workout'], ['supps', 'Supplements', 'supps'], ['weight', 'Weigh-in', 'weight']].filter(([k]) => (s.hab || {})[k] !== undefined && (s.hab || {})[k] !== null ? s.hab[k] : on[k]); },
  own: (s, d) => entries(s.myHabits).map(([id, v]) => ({ id, ...v })).filter(v => (!v.from || D.week(v.from)[0] <= d) && (!v.until || d < v.until)).sort((a, b) => (a.o || 0) - (b.o || 0)),
  // true, false, or null when the day doesn't ask for it (a rest day, for workouts).
  met(s, k, id, days) {
    const day = days[k] || {}, g = C.goals(s, k), f = C.food(day);
    if (id === 'water') return C.water(day) >= g.water; if (id === 'steps') return (day.steps || 0) >= g.steps; if (id === 'protein') return f.protein >= g.protein; if (id === 'kcal') return f.kcal >= g.kcal * .9 && f.kcal <= g.kcal * 1.1;
    if (id === 'workout') { const a = C.acts(day), p = C.planned(s, k); return a.some(x => x !== 'rest') ? true : a.includes('rest') || !p || p === 'rest' ? null : false; }
    if (id === 'supps') { const q = C.suppDone(s, k, day); return q.total ? q.taken >= q.total : null; } return !!(day.body && day.body.weight);
  },
  row(name, cells) { return `<div class="hb"><span>${esc(name)}</span>${cells}</div>`; },
  rows(s, d, days) {
    const w = D.week(d), t = D.key(), au = this.auto(s, d), ow = this.own(s, w[6]), n = v => (v ? icon('check', 14) : '');
    return `<div class="hbs"><div class="hb hh"><span></span>${w.map((k, i) => `<small class="${k === t ? 'tdy' : ''}">${DAYS[i][0]}</small>`).join('')}</div>${au.map(([id, name, card]) => `<div data-k="h-${id}">${this.row(name, w.map(k => { const v = k > t ? false : this.met(s, k, id, days); return `<button type="button" data-act="peek" data-arg="${card}|${k}" ${k > t ? 'disabled' : ''} aria-label="${esc(name)}, ${esc(D.long(k))}: ${v === null ? 'not needed' : v ? 'done' : 'not done'}"><i class="${v ? 'on' : v === null ? 'na' : ''}">${n(v)}</i></button>`; }).join(''))}</div>`).join('')}${ow.map(h => `<div data-k="m-${h.id}">${this.row(h.name, w.map(k => { const v = !!((days[k] || {}).habits || {})[h.id]; return `<button type="button" data-act="habTick" data-arg="${h.id}|${k}" ${k > t ? 'disabled' : ''} aria-pressed="${v}" aria-label="${esc(h.name)}, ${esc(D.long(k))}"><i class="own ${v ? 'on' : ''}">${n(v)}</i></button>`; }).join(''))}</div>`).join('')}</div>`;
  },
  today(s, d, days) { const v = [...this.auto(s, d).map(([id]) => this.met(s, d, id, days)).filter(x => x !== null), ...this.own(s, d).map(h => !!((days[d] || {}).habits || {})[h.id])]; return { n: v.filter(Boolean).length, of: v.length }; }
};
Object.assign(TODAY, {
  cal({ s, d, days }) {
    const first = A.at(), o = A.sum(days, A.month(first)), w = A.sum(days, D.week(d)), f = (q, n) => `<h2>${n}</h2><div class="figs">${[['gym', 'gym'], ['home', 'home'], ['treadmill', 'treadmill'], ['rest', 'rest'], ['active', 'active days']].map(([k, m]) => `<div><strong>${q[k]}</strong><small>${m}</small></div>`).join('')}</div>`;
    return { color: 'var(--k-gym)', sub: 'Tap a day to see or change it', tile: `${A.head(first)}${A.grid(days, first)}${A.legend(o)}`, body: `${A.head(first)}${A.grid(days, first)}${A.legend(o)}<p class="mut">A day with more than one activity shares its circle between them. An outline is a rest day.</p>${f(w, `Week of ${D.short(D.week(d)[0])}`)}${f(o, esc(D.fmt(first, { month: 'long' })))}` };
  },
  habits({ s, d, days }) {
    const t = H.today(s, d, days), own = H.own(s, d);
    return { color: 'var(--c-supps)', sub: t.of ? `${t.n} of ${t.of} done` : 'Add your first habit', tile: `<p class="mut hbt">${t.n} of ${t.of} done</p>${H.rows(s, d, days)}`,
      body: `${H.rows(s, d, days)}<p class="mut">Square rows fill in by themselves from what you log. Round ones are yours to tick.</p>
      <h2>Your own habits</h2>${own.length ? `<div class="rows ohb">${own.map(h => `<div class="wr2" data-k="e-${h.id}">${field(`set|myHabits.${h.id}.name|text|1|40|Habit`, h.name, { label: '<span class="sr">Habit</span>' })}${btn('habDel', icon('x', 18), { cls: 'ib', arg: h.id, label: 'Remove ' + h.name })}</div>`).join('')}</div>` : ''}
      <div class="add one"><label class="fld g"><span>New habit</span><span class="box"><input id="nhab" data-draft="1" maxlength="40" autocomplete="off" placeholder="For example, stretch"></span></label>${btn('habAdd', 'Add', { cls: 'pri' })}</div>
      <details data-k="hset"><summary><b>Choose the automatic rows</b><span class="chev">${icon('down', 16)}</span></summary><div class="sws">${Object.entries(HABITS).map(([k, n]) => sw('habShow', k, H.auto(s, d).some(q => q[0] === k), n)).join('')}</div></details>` };
  }
});
Object.assign(ACT, {
  // Opens a card for another day, then returns to the day you were on.
  peek(a) { const [id, k] = a.split('|'); if (k !== S.date) { S.back = S.back || S.date; S.date = k; } ACT.open(id); },
  calGo(n) { S.calo = (S.calo || 0) + +n; draw(); },
  habTick(a) { const [id, k] = a.split('|'); Store.setDay(k, 'habits.' + id, ((Store.day(k).habits || {})[id]) ? null : true); },
  habAdd() { const e = $('#nhab'), v = e.value.trim(); if (!v) return bad(e, 'Type a name for the habit.'); e.value = ''; const l = entries(Store.settings().myHabits); Store.set('myHabits.' + uid(), { name: v, from: D.key(), o: l.length + 1 }); toast('Habit added'); },
  habDel(id) { const v = Store.settings().myHabits[id]; Store.set(`myHabits.${id}.until`, D.key()); toast(`${v.name} removed. Past ticks are kept.`, () => Store.set(`myHabits.${id}.until`, null)); },
  habShow(k) { const s = Store.settings(); Store.set('hab.' + k, !H.auto(s, S.date).some(q => q[0] === k)); }
});
