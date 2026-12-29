// Training: the programme, logging a workout, rest timer, exercise history and records.
// The programme itself lives in settings (loaded from a private file), never in this code.
const DAYNO = { A: 'Day 1', B: 'Day 2', C: 'Day 3' }, WK = ['A', 'B', 'C', 'home'];
const mmss = s => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`, restTxt = s => (s >= 120 && s % 60 === 0 ? `${s / 60} min` : s === 60 ? '1 min' : `${s} sec`);
const L = {
  prog: (s, w) => (s.program || {})[w] || null,
  // An exercise stays visible on days it was logged, even after it leaves the programme.
  list(s, w, d, log) {
    const p = L.prog(s, w), had = (log && log.ex) || {}; if (!p) return [];
    return entries(p.ex).filter(([id, e]) => ((!e.from || e.from <= d) && (!e.until || d < e.until)) || L.sets(had[id]).length).sort((a, b) => (a[1].o || 0) - (b[1].o || 0)).map(([id, e]) => ({ id, ...e }));
  },
  reps(e) { const n = String(e.reps || '').match(/\d+/g) || []; return { lo: +n[0] || null, hi: +(n[1] || n[0]) || null }; },
  light(s, w, d) { const l = (s.program || {}).light, pw = C.planWeek(s, d); return w !== 'home' && l && l.sets && pw && pw.week <= l.weeks ? l : null; },
  target(s, w, e, d) { const l = L.light(s, w, d), n = e.sets || 1; return l ? Math.min(n, l.sets) : n; },
  sets: x => entries((x || {}).sets).filter(([, v]) => v.t).sort((a, b) => a[0] - b[0]).map(([n, v]) => ({ n: +n, w: v.w ?? null, r: v.r ?? null })),
  log: (day, w) => ((day.lifts || {})[w] && !blank(day.lifts[w]) ? day.lifts[w] : null),
  // Every time an exercise was done, oldest first. Swapped machines are left out so weights stay comparable.
  hist(days, id) {
    const o = [];
    for (const k of Object.keys(days).sort()) for (const w of WK) { const x = L.log(days[k], w), e = x && (x.ex || {})[id]; if (!e || e.sub) continue; const sets = L.sets(e); if (sets.length) o.push({ k, w, sets, top: L.top(sets) }); }
    return o;
  },
  better: (a, b) => !b || (a.w || 0) > (b.w || 0) || ((a.w || 0) === (b.w || 0) && (a.r || 0) > (b.r || 0)),
  top: sets => sets.reduce((m, x) => (x.r !== 0 && L.better(x, m) ? x : m), null),
  best(s, h, id) { const p = (s.prs || {})[id], own = p && (p.w != null || p.r != null) ? { w: p.w ?? null, r: p.r ?? null, own: 1 } : null; const b = h.reduce((m, x) => (x.top && L.better(x.top, m) ? { ...x.top, k: x.k } : m), null); return own && (!b || L.better(own, b)) ? own : b; },
  done: (x, n) => !!x && (x.done === true || (x.done !== false && L.sets(x).length >= n)),
  // Completion counts planned sets that were ticked. Skipped exercises count as not done.
  sum(s, w, d, log) {
    const l = L.list(s, w, d, log); let ex = 0, sets = 0, got = 0, of = 0, skip = 0;
    for (const e of l) { const x = ((log || {}).ex || {})[e.id], n = L.target(s, w, e, d), c = L.sets(x).length; of += n; sets += c; got += x && x.done === true ? n : Math.min(n, c); if (x && x.skip) skip++; else if (L.done(x, n)) ex++; }
    return { ex, all: l.length, sets, of, skip, p: of ? got / of : 0 };
  },
  fmtSet: x => (x.w ? `${nf(U.wOut(x.w), 2)} ${U.wUnit()}${x.r != null ? ` × ${x.r}` : ''}` : x.r != null ? `${x.r} reps` : 'done'),
  fmtSets(l) { const w = l[0] && l[0].w; return l.every(x => x.w === w) ? (w ? `${nf(U.wOut(w), 2)} ${U.wUnit()} × ` : '') + l.map(x => x.r ?? '–').join(', ') + (w ? '' : ' reps') : l.map(L.fmtSet).join(', '); },
  open: day => WK.find(w => { const x = L.log(day, w); return x && x.start && !x.end; }) || null,
  last(days, w, before) { return Object.keys(days).filter(k => k < before && L.log(days[k], w)).sort().pop() || null; }
};
const TRAIN = {
  html() {
    if (S.work) return this.session(S.work);
    const s = Store.settings(), days = Store.days(), d = S.date, t = D.key(), day = Store.day(d), g = C.goals(s, d), n = C.sessions(days, d), future = d > t;
    if (!s.program || !WK.some(w => L.prog(s, w))) return `<section class="card" data-k="noplan"><h2>Add your workout plan</h2><p>Load your private plan file once, on either device. Your exercises then sync to the other one, and nothing you’ve logged changes.</p><label class="pri file">Load plan file<input id="imp" type="file" accept=".json,.txt,application/json,text/plain"></label></section>`;
    let nx = null; for (let i = 0; i < 7 && !nx; i++) { const k = D.add(d, i), w = C.planned(s, k); if (['A', 'B', 'C', 'home'].includes(w) && !C.acts(days[k] || {}).includes(w)) nx = { k, w }; }
    const live = L.open(day), hero = live ? { w: live, a: 'In progress', b: 'Continue' } : nx ? { w: nx.w, a: nx.k === d ? (d === t ? 'Today' : D.short(d)) : nx.k === D.add(t, 1) && d === t ? 'Tomorrow' : D.fmt(nx.k, { weekday: 'long' }), b: nx.k === d ? 'Start' : 'Start early' } : null;
    const row = w => { const p = L.prog(s, w); if (!p) return ''; const x = L.log(day, w), l = L.list(s, w, d, x), last = L.last(days, w, d), wd = Object.keys(s.schedule || {}).filter(i => s.schedule[i] === w).map(i => DAYS[i].slice(0, 3)).join(', ');
      return `<div class="rec" data-k="w-${w}"><button type="button" class="open" data-act="work" data-arg="${w}"><span class="ic num">${w === 'home' ? icon('home', 18) : w}</span><span class="ti"><b>${w === 'home' ? 'Home workout' : `Workout ${DAYNO[w]}: ${esc(p.name || '')}`}</b><span>${[wd, `${l.length} exercises`, last ? `last ${D.short(last)}` : ''].filter(Boolean).join(', ')}</span></span></button>${x ? `<span class="tag">${x.end ? `${Math.round(((x.sum || {}).p ?? L.sum(s, w, d, x).p) * 100)}%` : 'Open'}</span>` : ''}<span class="chev r">${icon('right', 18)}</span></div>`; };
    const seen = new Map(); for (const w of WK) for (const e of L.list(s, w, d)) if (!seen.has(e.id)) seen.set(e.id, e.name);
    for (const k in days) for (const w of WK) { const x = L.log(days[k], w); for (const [id, e] of entries((x || {}).ex)) if (!seen.has(id) && L.sets(e).length) seen.set(id, e.name || 'Removed exercise'); }
    const lifts = [...seen].map(([id, name]) => ({ id, name, h: L.hist(days, id) })).sort((a, b) => !!b.h.length - !!a.h.length), shown = S.allLifts ? lifts : lifts.slice(0, 6);
    const past = Object.keys(days).sort().reverse().flatMap(k => WK.filter(w => L.log(days[k], w)).map(w => ({ k, w, x: L.log(days[k], w) }))), ps = past.slice(0, S.allPast ? 400 : 5);
    const pn = s.program.notes ? entries(s.program.notes).sort((a, b) => (a[1].o || 0) - (b[1].o || 0)) : [];
    return `<section class="card now" data-k="next"><div class="hd2"><div class="ti"><span>${hero ? hero.a : 'This week'}</span><b class="xl">${hero ? (hero.w === 'home' ? 'Home workout' : `Workout ${hero.w}`) : 'All planned workouts done'}</b>${hero && L.prog(s, hero.w) && L.prog(s, hero.w).name ? `<span>${esc(L.prog(s, hero.w).name)}</span>` : ''}</div>${hero && !future ? btn('work', hero.b, { cls: 'pri', arg: hero.w }) : ''}</div>
      <div class="dots"><span class="sr">This week</span>${Array.from({ length: Math.max(g.sessions, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<span>${n} of ${g.sessions} workouts this week</span></div></section>
    <section class="card" data-k="prog"><h2>Your gym workouts</h2><div class="recs">${['A', 'B', 'C'].map(row).join('')}</div></section>
    ${L.prog(s, 'home') ? `<details class="card" data-k="home"><summary><h2>HOME WORKOUT — GYM ALTERNATIVE</h2><span class="chev">${icon('down', 18)}</span></summary><p class="mut">${esc(L.prog(s, 'home').intro || '')}</p><div class="recs">${L.list(s, 'home', d).map(e => `<div class="rec" data-k="${e.id}"><div class="ti"><b>${esc(e.name)}</b><span>${e.sets} rounds of ${esc(e.reps)}${e.per ? ' ' + esc(e.per) : ''}</span></div></div>`).join('')}</div>${future ? '' : btn('work', L.log(day, 'home') ? 'Open home workout' : 'Start home workout', { cls: 'sec', arg: 'home' })}</details>` : ''}
    <section class="card" data-k="lifts"><h2>Strength progress</h2><div class="recs">${shown.map(q => { const b = L.best(s, q.h, q.id), l = q.h[q.h.length - 1], f = q.h[0], up = l && f !== l && l.top && f.top && l.top.w && f.top.w ? U.wOut(l.top.w - f.top.w) : 0; return `<div class="rec" data-k="l-${q.id}"><button type="button" class="open" data-act="lift" data-arg="${q.id}"><span class="ti"><b>${esc(q.name)}</b><span>${l ? `Last ${L.fmtSet(l.top || l.sets[0])}, ${D.short(l.k)}${up > 0 ? `. Up ${nf(up, 2)} ${U.wUnit()} since you started` : ''}` : 'Not logged yet'}</span></span></button>${b ? `<span class="tag">Best ${L.fmtSet(b)}</span>` : ''}</div>`; }).join('')}</div>${lifts.length > 6 ? btn('allLifts', S.allLifts ? 'Show fewer' : `Show all ${lifts.length} exercises`, { cls: 'sec' }) : ''}</section>
    <section class="card" data-k="past"><h2>Past workouts</h2>${past.length ? `<div class="recs">${ps.map(q => `<div class="rec" data-k="${q.k}${q.w}"><button type="button" class="open" data-act="openWork" data-arg="${q.k}|${q.w}"><span class="ti"><b>${ACTS[q.w]}, ${esc(D.fmt(q.k, { weekday: 'short', day: 'numeric', month: 'short' }))}</b><span>${this.line(s, q)}</span></span></button>${btn('delWork', icon('x', 18), { cls: 'ib', arg: `${q.k}|${q.w}`, label: `Delete ${ACTS[q.w]} on ${D.long(q.k)}` })}</div>`).join('')}</div>${past.length > 5 ? btn('allPast', S.allPast ? 'Show fewer' : 'Show all', { cls: 'sec' }) : ''}` : '<p class="mut">Each workout you log is kept here with its weights and reps.</p>'}</section>
    ${pn.length ? `<details class="card" data-k="pnotes"><summary><h2>Notes from your plan</h2><span class="chev">${icon('down', 18)}</span></summary>${pn.map(([id, v]) => `<div data-k="${id}"><b>${esc(v.title)}</b><p class="mut pre">${esc(v.text)}</p></div>`).join('')}</details>` : ''}`;
  },
  line(s, { k, w, x }) { const q = x.sum && x.end ? x.sum : L.sum(s, w, k, x); return `${x.end ? '' : 'Not finished. '}${q.ex} of ${q.all} exercises, ${q.sets} sets${x.min ? `, ${x.min} min` : ''}`; },
  session(w) {
    const s = Store.settings(), d = S.date, day = Store.day(d), days = Store.days(), x = L.log(day, w), l = L.list(s, w, d, x), p = L.prog(s, w); if (!p) return '';
    const logOf = e => ((x || {}).ex || {})[e.id], fin = e => { const q = logOf(e); return (q && q.skip) || L.done(q, L.target(s, w, e, d)); };
    let cur = S.ex; if (cur === undefined || (cur && !l.some(e => e.id === cur))) cur = (l.find(e => !fin(e)) || {}).id || null;
    const q = L.sum(s, w, d, x), lt = L.light(s, w, d);
    return `<section class="card prog" data-k="sum-${w}"><div class="tm"><div><small>Workout time</small><b class="elt">${clockTxt()}</b></div>${x && x.start ? '' : btn('startWork', 'Start workout', { cls: 'pri', arg: w })}</div><div class="tm"><div><small>Rest timer</small><b id="rleft">${REST.txt()}</b></div><div class="q">${[45, 60, 90, 120].map(n => btn('restGo', mmss(n), { cls: 'pill', arg: n, label: `Rest ${restTxt(n)}` })).join('')}</div></div>${bar(q.p, 'var(--accent)')}<p class="mut">${q.sets} of ${q.of} sets, ${Math.round(q.p * 100)}% complete${lt ? `. Weeks 1–${lt.weeks}: ${lt.sets} sets of everything` : ''}</p>${p.intro ? `<details data-k="warm"><summary><b>${w === 'home' ? 'How it works' : 'Warm-up'}</b><span class="chev">${icon('down', 16)}</span></summary><p class="mut">${esc(p.intro)}</p></details>` : ''}</section>
    ${l.map((e, i) => this.ex(s, w, d, days, e, logOf(e), cur === e.id, i)).join('')}
    ${btn('addEx', icon('plus', 16) + 'Add an exercise', { cls: 'sec', arg: w })}
    <section class="card" data-k="wn"><label class="fld"><span>Workout notes</span><textarea id="wnote" data-f="day|lifts.${w}.note|text|0|4000|Note" rows="2">${esc((x || {}).note || '')}</textarea></label>${x && x.end ? btn('sumOpen', 'See summary', { cls: 'sec', arg: w }) : btn('finish', 'Finish workout', { cls: 'pri', arg: w, dis: !x })}</section>`;
  },
  ex(s, w, d, days, e, x, open, i) {
    const n = L.target(s, w, e, d), sets = (x || {}).sets || {}, h = L.hist(days, e.id), prev = h.filter(q => q.k < d).pop(), best = L.best(s, h, e.id), done = L.done(x, n), skip = !!(x && x.skip), rr = L.reps(e), pre = `lifts.${w}.ex.${e.id}`;
    const nums = [...new Set([...Array.from({ length: n }, (_, j) => j + 1), ...entries(sets).map(([k]) => +k)])].sort((a, b) => a - b), c = L.sets(x).length;
    const head = `<div class="exh"><button type="button" class="cbx ${done ? 'on' : ''}" data-act="exDone" data-arg="${w}|${e.id}" aria-pressed="${done}" aria-label="${esc(e.name)} done"><i>${done ? icon('check', 16) : ''}</i></button><button type="button" class="open" data-act="exOpen" data-arg="${e.id}" aria-expanded="${open}"><span class="ti"><b>${esc(e.name)}</b><span>${skip ? 'Skipped today' : `${n} × ${esc(e.reps || '')}${e.per ? ' ' + esc(e.per) : ''}${e.rest ? `, rest ${restTxt(e.rest)}` : ''}${c && !open ? `. ${c} done` : ''}`}</span></span></button>${btn('exMore', icon('more', 20), { cls: 'ib', arg: `${w}|${e.id}`, label: `History and settings for ${e.name}` })}</div>`;
    if (!open) return `<section class="card exc ${done ? 'fin' : ''} ${skip ? 'skp' : ''}" data-k="ex-${e.id}">${head}</section>`;
    const topped = prev && rr.hi && prev.sets.length >= Math.min(n, 2) && prev.sets.every(q => q.r >= rr.hi) && prev.sets.some(q => q.w), stage = this.stage(s, e, d); let cw = null;
    const rows = nums.map(j => { const v = sets[j] || {}, pv = prev && (prev.sets.find(q => q.n === j) || prev.sets[prev.sets.length - 1]), pw = cw ?? (pv ? pv.w : null), pr = pv ? pv.r : rr.lo; if (v.w != null) cw = v.w;
      return `<div class="set ${v.t ? 'ok' : ''}" data-k="${j}"><b>${j}</b><label class="box"><span class="sr">Set ${j} weight</span><input id="w-${e.id}-${j}" data-f="day|${pre}.sets.${j}.w|lift|0|500|Weight" type="text" inputmode="decimal" autocomplete="off" value="${v.w == null ? '' : nf(U.wOut(v.w), 2)}" placeholder="${pw == null ? '–' : nf(U.wOut(pw), 2)}"><em>${U.wUnit()}</em></label><label class="box"><span class="sr">Set ${j} reps</span><input id="r-${e.id}-${j}" data-f="day|${pre}.sets.${j}.r|int|0|200|Reps" type="text" inputmode="numeric" autocomplete="off" value="${v.r ?? ''}" placeholder="${pr ?? '–'}"><em>reps</em></label><button type="button" class="cbx ${v.t ? 'on' : ''}" data-act="tick" data-arg="${w}|${e.id}|${j}|${pw ?? ''}|${pr ?? ''}" aria-pressed="${!!v.t}" aria-label="Set ${j} done"><i>${icon('check', 16)}</i></button></div>`; }).join('');
    return `<section class="card exc on" data-k="ex-${e.id}">${head}<div class="bd">${e.focus || stage ? `<p>${esc([e.focus, stage].filter(Boolean).join('. '))}</p>` : ''}
      <div class="figs lst"><div><small>Last time${prev ? `, ${D.short(prev.k)}` : ''}</small><span>${prev ? L.fmtSets(prev.sets) : 'First time'}</span></div><div><small>Personal best</small><span>${best ? L.fmtSet(best) : 'None yet'}</span></div></div>
      ${topped && (s.program.up || {}).text ? `<p class="note">You hit the top of the range on every set last time. ${esc(s.program.up.text)}</p>` : ''}
      <div class="sets">${rows}</div>
      ${e.rest && !skip ? btn('restGo', `${icon('today', 18)}Start ${restTxt(e.rest)} rest`, { cls: 'sec', arg: `${e.rest}|${e.id}` }) : ''}
      <div class="q">${btn('addSet', '+ Set', { cls: 'pill', arg: `${w}|${e.id}|${(nums[nums.length - 1] || 0) + 1}` })}${nums.length > 1 ? btn('delSet', '− Set', { cls: 'pill', arg: `${w}|${e.id}|${nums[nums.length - 1]}`, dis: nums.length <= n && !blank(sets[nums[nums.length - 1]] ?? null) === false }) : ''}${btn('skipEx', skip ? 'Undo skip' : 'Skip', { cls: 'pill' + (skip ? ' sel' : ''), arg: `${w}|${e.id}`, extra: `aria-pressed="${skip}"` })}${e.swap ? btn('swapEx', 'Swapped', { cls: 'pill' + (x && x.sub ? ' sel' : ''), arg: `${w}|${e.id}`, extra: `aria-pressed="${!!(x && x.sub)}"` }) : ''}</div>
      ${e.swap ? `<p class="mut">If the machine is taken: ${esc(e.swap)}.${x && x.sub ? ' Marked as swapped, so these weights stay out of your records for this exercise.' : ''}</p>` : ''}
      <label class="fld"><span class="sr">Notes for ${esc(e.name)}</span><span class="box"><input id="n-${e.id}" data-f="day|${pre}.note|text|0|500|Note" type="text" autocomplete="off" value="${esc((x || {}).note || '')}" placeholder="Notes"></span></label></div></section>`;
  },
  stage(s, e, d) { const pw = C.planWeek(s, d); return e.stages && pw ? (entries(e.stages).map(([, v]) => v).filter(v => v.week <= pw.week).sort((a, b) => b.week - a.week)[0] || {}).text || '' : ''; },
  // Panel: history chart, past sets, record and the exercise's own settings.
  sheet(key) {
    const s = Store.settings(), days = Store.days(), [kind, w, id] = key.split('|');
    if (kind === 'sum') return this.summary(w);
    const e0 = w && L.prog(s, w) ? (L.prog(s, w).ex || {})[id] : null, any = e0 || WK.map(q => ((L.prog(s, q) || {}).ex || {})[id]).find(Boolean) || {}, h = L.hist(days, id), best = L.best(s, h, id), pr = (s.prs || {})[id] || {}, wu = U.wUnit();
    const name = any.name || (h.length ? L.log(days[h[h.length - 1].k], h[h.length - 1].w).ex[id].name : '') || 'Exercise', lifted = h.filter(q => q.top && q.top.w), dots = (lifted.length ? lifted : h.filter(q => q.top)).map(q => ({ k: q.k, v: lifted.length ? U.wOut(q.top.w) : q.top.r }));
    const base = `set|program.${w}.ex.${id}`;
    return `<div class="sh" data-k="sh-${key}"><div class="shh"><span class="ic" style="color:var(--c-workout)">${icon('workout', 20)}</span><span class="ti"><b>${esc(name)}</b><span>${best ? `Best ${L.fmtSet(best)}${best.k ? ', ' + D.short(best.k) : ''}` : 'Not logged yet'}</span></span>${btn('closeSheet', icon('x', 20), { cls: 'ib', label: 'Close' })}</div>
      ${dots.length ? chart('lc', { from: D.diff(dots[0].k, D.key()) < 6 ? D.add(D.key(), -6) : dots[0].k, to: D.key(), dots, line: dots, goal: null, unit: lifted.length ? wu : 'reps', width: Math.min(innerWidth, 560) - 34 }) + `<p class="mut">Your heaviest set each time${lifted.length ? '' : ', in reps'}.</p>` : '<p class="mut">Your weights and reps will show here after your first workout.</p>'}
      ${h.length ? `<div class="recs">${h.slice(-12).reverse().map(q => `<div class="rec" data-k="${q.k}${q.w}"><div class="ti"><b>${esc(D.fmt(q.k, { weekday: 'short', day: 'numeric', month: 'short' }))}</b><span>${L.fmtSets(q.sets)}</span></div>${btn('openWork', 'Edit', { cls: 'sec', arg: `${q.k}|${q.w}|${id}` })}</div>`).join('')}</div>` : ''}
      <h2>Personal record</h2><p class="mut">Found from your logged sets. If you’ve lifted more before, type it here.</p><div class="two-f">${field(`set|prs.${id}.w|lift|0|500|Weight`, pr.w == null ? '' : nf(U.wOut(pr.w), 2), { label: 'Weight', unit: wu, ph: best && best.w ? nf(U.wOut(best.w), 2) : '' })}${field(`set|prs.${id}.r|int|0|200|Reps`, pr.r, { label: 'Reps', ph: best && best.r != null ? String(best.r) : '' })}</div>
      ${e0 ? `<h2>Edit this exercise</h2><div class="two-f">${field(base + '.name|text|1|80|Name', e0.name, { label: 'Name', cls: 'all' })}${field(base + '.sets|int|1|12|Sets', e0.sets, { label: w === 'home' ? 'Target rounds' : 'Target sets' })}${field(base + '.reps|text|1|20|Reps', e0.reps, { label: 'Target reps' })}${field(base + '.per|text|0|30|Each side', e0.per, { label: 'Per side', ph: 'each leg' })}${field(base + '.rest|int|0|600|Rest', e0.rest, { label: 'Rest', unit: 'sec' })}${field(base + '.focus|text|0|300|Focus', e0.focus, { label: 'Focus', cls: 'all' })}${field(base + '.swap|text|0|200|Swap', e0.swap, { label: 'If the machine is taken', cls: 'all' })}</div>
      <div class="chips">${btn('moveEx', icon('up', 16) + 'Up', { cls: 'chip', arg: `${w}|${id}|-1` })}${btn('moveEx', icon('down', 16) + 'Down', { cls: 'chip', arg: `${w}|${id}|1` })}${btn('delEx', 'Remove from workout', { cls: 'chip', arg: `${w}|${id}` })}</div>` : ''}</div>`;
  },
  summary(w) {
    const s = Store.settings(), d = S.date, x = L.log(Store.day(d), w) || {}, q = x.sum || L.sum(s, w, d, x), days = Store.days();
    const prs = L.list(s, w, d, x).filter(e => { const h = L.hist(days, e.id), i = h.findIndex(v => v.k === d && v.w === w), b = L.best(s, h.slice(0, Math.max(i, 0)), e.id); return i > 0 && b && h[i].top && L.better(h[i].top, b); });
    return `<div class="sh" data-k="sh-sum"><div class="shh"><span class="ic" style="color:var(--c-supps)">${icon('check', 20)}</span><span class="ti"><b>${ACTS[w]} finished</b><span>${esc(D.long(d))}</span></span>${btn('closeSheet', icon('x', 20), { cls: 'ib', label: 'Close' })}</div>
      <div class="figs four"><div><strong>${Math.round(q.p * 100)}%</strong><small>complete</small></div><div><strong>${q.ex}/${q.all}</strong><small>exercises</small></div><div><strong>${q.sets}</strong><small>sets</small></div><div><strong>${x.min ?? '–'}</strong><small>minutes</small></div></div>${bar(q.p, 'var(--accent)')}${q.skip ? `<p class="mut">${q.skip} ${q.skip === 1 ? 'exercise' : 'exercises'} skipped.</p>` : ''}
      ${prs.length ? `<p class="note">New personal ${prs.length > 1 ? 'records' : 'record'}: ${prs.map(e => esc(e.name)).join(', ')}.</p>` : ''}
      ${field(`day|lifts.${w}.min|int|1|600|Duration`, x.min, { label: 'Duration, if it needs correcting', unit: 'min' })}<label class="fld"><span>Notes</span><textarea id="snote" data-f="day|lifts.${w}.note|text|0|4000|Note" rows="2">${esc(x.note || '')}</textarea></label>
      ${btn('workDone', 'Done', { cls: 'pri' })}${btn('reopen', 'Carry on with this workout', { cls: 'sec', arg: w })}</div>`;
  }
};
// Rest timer. It runs from a saved end time, so locking the phone or switching apps doesn't stop the clock.
const REST = {
  key: 'fitness-rest', v: null, snd: null, rang: false,
  load() { try { const v = JSON.parse(localStorage.getItem(this.key)); if (v && v.end > Date.now() - 5000) this.v = v; } catch { /* none */ } },
  put(v) { this.v = v; this.rang = false; try { v ? localStorage.setItem(this.key, JSON.stringify(v)) : localStorage.removeItem(this.key); } catch { /* private mode */ } this.draw(); },
  start(sec, name) { if (!sec) return; try { this.snd ||= new (self.AudioContext || self.webkitAudioContext)(); this.snd.resume(); } catch { /* no sound */ } this.put({ end: Date.now() + sec * 1000, total: sec, name }); },
  txt() { const v = this.v, l = v ? Math.ceil((v.end - Date.now()) / 1000) : 0; return v ? (l > 0 ? mmss(l) : 'Go') : 'Ready'; },
  beep() { const a = this.snd; if (!a) return; try { for (const [t, f] of [[0, 660], [.18, 660], [.36, 880]]) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.0001, a.currentTime + t); g.gain.exponentialRampToValueAtTime(.25, a.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + t + .15); o.connect(g).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + .16); } } catch { /* no sound */ } },
  draw() {
    const e = $('#rest'), v = this.v, rl = $('#rleft'); if (rl && rl.textContent !== this.txt()) rl.textContent = this.txt(); if (!v) { e.hidden = true; document.body.classList.remove('resting'); return; } document.body.classList.add('resting'); const left = Math.ceil((v.end - Date.now()) / 1000);
    if (left <= 0 && !this.rang) { this.rang = true; if (left > -3) this.beep(); } if (left < -20) return this.put(null);
    e.hidden = false; morph(e, `<div class="rt"><b>${left > 0 ? mmss(left) : 'Go'}</b><span>${left > 0 ? 'Rest' : 'Rest is over'}, ${esc(v.name)}</span></div>${left > 0 ? btn('rest15', '+15 s', { cls: 'pill' }) : ''}${btn('restX', left > 0 ? 'Skip' : 'Close', { cls: 'pill' })}<i style="width:${Math.max(0, Math.min(100, left / v.total * 100)).toFixed(1)}%"></i>`);
  }
};
let wake2 = null;
const awake = async on => { try { if (on && !wake2 && navigator.wakeLock) { wake2 = await navigator.wakeLock.request('screen'); wake2.addEventListener('release', () => { wake2 = null; }); } else if (!on && wake2) { await wake2.release(); wake2 = null; } } catch { wake2 = null; } };
setInterval(() => { REST.draw(); for (const c of document.querySelectorAll('#elapsed,.elt')) { const t = clockTxt(); if (c.textContent !== t) c.textContent = t; } if (S.work && !document.hidden && S.date === D.key()) { const x = L.log(Store.day(S.date), S.work); awake(!!(x && x.start && !x.end)); } else awake(false); }, 500);
function clockTxt() { const x = S.work && Store.ready() ? L.log(Store.day(S.date), S.work) : null; if (!x || !x.start) return 'Not started'; if (x.end) return x.min ? `${x.min} min` : 'Finished'; const m = Math.floor((Date.now() - x.start) / 1000); return m > 6 * 3600 ? 'Not finished' : m >= 3600 ? `${Math.floor(m / 3600)}:${pad(Math.floor(m / 60) % 60)}:${pad(m % 60)}` : mmss(m); }
const lift = (w, id, o) => { const d = S.date, x = L.log(Store.day(d), w), n = ((L.prog(Store.settings(), w) || {}).ex || {})[id]; Store.patch('days/' + d, { lifts: { [w]: { ...(x && x.start ? {} : { start: Date.now() }), ex: { [id]: { name: n ? n.name : 'Exercise', ...o } } } } }); };
const tally = w => { const d = S.date, x = L.log(Store.day(d), w); if (x && x.end) Store.setDay(d, `lifts.${w}.sum`, L.sum(Store.settings(), w, d, { ...x, sum: null })); };
Object.assign(ACT, {
  work(w) { if (S.date > D.key()) return toast('This day hasn’t started yet.'); S.sheet = null; S.work = w; S.ex = undefined; if (S.view !== 'train') go('train'); else { render(); $('#main').scrollTop = 0; } },
  openWork(a) { const [k, w, id] = a.split('|'); S.date = k; S.sheet = null; S.work = w; S.ex = id || undefined; if (S.view !== 'train') go('train'); else { render(); $('#main').scrollTop = 0; } },
  back() { S.work = null; render(); $('#main').scrollTop = 0; }, workDone() { ACT.closeSheet(); ACT.back(); },
  exOpen(id) { const o = $(`[data-k="ex-${id}"]`).classList.contains('on'); S.ex = o ? null : id; draw(); },
  exMore(a) { ACT.open('ex|' + a); }, lift(id) { ACT.open('ex||' + id); }, sumOpen(w) { ACT.open('sum|' + w); },
  allLifts() { S.allLifts = !S.allLifts; draw(); }, allPast() { S.allPast = !S.allPast; draw(); },
  tick(a) {
    const [w, id, j, pw, pr] = a.split('|'), s = Store.settings(), d = S.date, x = ((L.log(Store.day(d), w) || {}).ex || {})[id] || {}, v = (x.sets || {})[j] || {}, e = L.prog(s, w).ex[id] || {};
    if (v.t) { lift(w, id, { sets: { [j]: { t: null } } }); return tally(w); }
    const was = L.best(s, L.hist(Store.days(), id), id), now = { w: v.w ?? (pw === '' ? null : +pw), r: v.r ?? (pr === '' ? null : +pr) };
    lift(w, id, { skip: null, ...(x.done === false ? { done: null } : {}), sets: { [j]: { ...now, t: Date.now() } } });
    if (!x.sub && was && now.r && L.better(now, was)) toast(`New personal best: ${L.fmtSet(now)}`);
    const l = Store.day(d).lifts[w], fin = L.done(l.ex[id], L.target(s, w, e, d)); if (fin) S.ex = undefined;
    if (!l.end && d === D.key() && L.sum(s, w, d, l).p < 1) REST.start(e.rest, fin ? 'then the next exercise' : e.name); tally(w);
  },
  exDone(a) { const [w, id] = a.split('|'), x = ((L.log(Store.day(S.date), w) || {}).ex || {})[id], n = L.target(Store.settings(), w, L.prog(Store.settings(), w).ex[id] || {}, S.date), on = L.done(x, n); lift(w, id, { done: !on, ...(on ? {} : { skip: null }) }); S.ex = undefined; tally(w); const l = Store.day(S.date).lifts[w], e = L.prog(Store.settings(), w).ex[id] || {}; if (!on && !l.end && S.date === D.key() && L.sum(Store.settings(), w, S.date, l).p < 1) REST.start(e.rest, 'then the next exercise'); },
  addSet(a) { const [w, id, j] = a.split('|'), s = ((L.log(Store.day(S.date), w) || {}).ex || {})[id], l = L.sets(s).pop(); lift(w, id, { sets: { [j]: { w: l ? l.w : null, r: null, x: 1 } } }); S.ex = id; },
  delSet(a) { const [w, id, j] = a.split('|'), d = S.date, p = `lifts.${w}.ex.${id}.sets.${j}`, o = (((L.log(Store.day(d), w) || {}).ex || {})[id] || {}).sets?.[j]; if (blank(o)) return; Store.setDay(d, p, null); S.ex = id; tally(w); toast(`Set ${j} removed`, () => { Store.setDay(d, p, o); tally(w); }); },
  skipEx(a) { const [w, id] = a.split('|'), x = ((L.log(Store.day(S.date), w) || {}).ex || {})[id], on = !(x && x.skip); lift(w, id, { skip: on || null, ...(on ? { done: null } : {}) }); S.ex = on ? undefined : id; tally(w); },
  swapEx(a) { const [w, id] = a.split('|'), x = ((L.log(Store.day(S.date), w) || {}).ex || {})[id]; lift(w, id, { sub: x && x.sub ? null : true }); S.ex = id; },
  finish(w) {
    const d = S.date, s = Store.settings(), x = L.log(Store.day(d), w); if (!x) return; const q = L.sum(s, w, d, x);
    const end = () => { const ts = Object.values(x.ex || {}).flatMap(e => Object.values((e && e.sets) || {}).map(v => (v && v.t) || 0)), last = Math.max(0, ...ts), now = Date.now(), at = d !== D.key() || (last && now - last > 30 * 6e4) ? last || now : now, m = Math.round((at - (x.start || at)) / 6e4); Store.patch('days/' + d, { lifts: { [w]: { end: now, min: d === D.key() && m >= 1 && m <= 360 ? m : null, sum: q } }, ...(q.sets || q.ex ? { acts: { [w]: { t: now } } } : {}) }); REST.put(null); ACT.open('sum|' + w); };
    if (!q.sets && !q.ex) return ask('Finish without any sets?', 'Nothing is ticked yet, so this won’t count as a workout done.', [['Finish anyway', end]]); q.p < 1 ? ask('Finish this workout?', `${Math.round(q.p * 100)}% is done. You can still come back and add to it.`, [['Finish', end]]) : end();
  },
  reopen(w) { Store.patch('days/' + S.date, { lifts: { [w]: { end: null, sum: null } } }); ACT.closeSheet(); },
  delWork(a) { const [k, w] = a.split('|'), o = Store.day(k), l = o.lifts[w], ac = (o.acts || {})[w]; ask(`Delete ${ACTS[w]}, ${D.short(k)}?`, 'Its sets, weights and notes will be removed from your history.', [['Delete workout', () => { Store.patch('days/' + k, { lifts: { [w]: null }, acts: { [w]: null } }); toast('Workout deleted', () => Store.patch('days/' + k, { lifts: { [w]: l }, ...(ac ? { acts: { [w]: ac } } : {}) })); }, 'danger']]); },
  addEx(w) { const id = uid(), l = L.list(Store.settings(), w, S.date); Store.set(`program.${w}.ex.${id}`, { o: Math.max(0, ...l.map(e => e.o || 0)) + 1, name: 'New exercise', sets: 3, reps: '10–12', rest: 60, from: S.date }); S.ex = id; ACT.open(`ex|${w}|${id}`); },
  delEx(a) { const [w, id] = a.split('|'), e = L.prog(Store.settings(), w).ex[id]; ACT.closeSheet(); Store.set(`program.${w}.ex.${id}.until`, S.date); toast(`${e.name} removed. Its history is kept.`, () => Store.set(`program.${w}.ex.${id}.until`, null)); },
  moveEx(a) { const [w, id, by] = a.split('|'), l = L.list(Store.settings(), w, S.date).map(e => e.id), i = l.indexOf(id), j = i + +by; if (i < 0 || j < 0 || j >= l.length) return toast(+by < 0 ? 'Already first' : 'Already last'); [l[i], l[j]] = [l[j], l[i]]; Store.patch('app/settings', { program: { [w]: { ex: Object.fromEntries(l.map((x, n) => [x, { o: n + 1 }])) } } }); toast('Moved'); },
  startWork(w) { if (S.date !== D.key()) return toast('Workout time runs only for today. You can type the minutes for other days when you finish.'); Store.setDay(S.date, `lifts.${w}.start`, Date.now()); },
  restGo(a) { const [n, id] = a.split('|'), e = id && S.work ? (L.prog(Store.settings(), S.work).ex || {})[id] : null; REST.start(+n, e ? e.name : 'then your next set'); },
  rest15() { if (REST.v) REST.put({ ...REST.v, end: REST.v.end + 15000, total: REST.v.total + 15 }); }, restX() { REST.put(null); }
});
