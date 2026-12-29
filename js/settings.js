// Settings: everything that can be changed without touching code.
const ACCENTS = { coral: '#e0705a', purple: '#a78bfa', rose: '#e58fb0', blue: '#7fb0f0', teal: '#67c5b8', gold: '#d9b36c' };
const THEMES = { glass: 'Glass', black: 'Black', charcoal: 'Charcoal', light: 'Light' };
const SUNITS = ['g', 'mg', 'mcg', 'IU', 'ml', 'capsule', 'tablet', 'drops'], TIMES = ['Any time', 'Morning', 'With lunch', 'Afternoon', 'With dinner', 'Evening', 'Before bed'];
const sel = (f, val, opts, label) => `<label class="fld"><span>${label}</span><span class="box"><select id="s-${f.split('|')[1].replace(/\W/g, '_')}" data-f="${f}">${opts.map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></span></label>`;
const sw = (act, arg, on, label) => `<button type="button" class="sw ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-act="${act}" data-arg="${arg}" data-k="${act + arg}"><span>${label}</span><i></i></button>`;
const SETUP = {
  html() {
    const s = Store.settings(), t = D.key(), g = C.goals(s, t), p = s.profile || {}, e = s.estimates || {}, on = { ...DEFAULTS.habits, ...Object.fromEntries(entries(s.habits)) }, co = cardOrder(s);
    const wv = v => (v == null ? '' : U.w(v)), wu = U.wUnit(), lu = U.lUnit();
    const plan = ['p1', 'p2', 'p3', 'p4'];
    const bk = `<section class="card" data-k="backup"><h2>Backup</h2><p class="mut">Last backup: ${s.lastBackup ? esc(new Date(s.lastBackup).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })) : 'never'}. A backup file holds everything you have logged, your settings${self.CLOUD ? ' and your photos' : ''}. Keep it somewhere private.</p>
      <div class="chips">${btn('export', 'Save a backup file', { cls: 'pri' })}<label class="sec file">Restore from a file<input id="imp" type="file" accept=".json,.txt,application/json,text/plain"></label></div></section>`;
    return `<div class="grid two">${self.CLOUD ? ACCOUNT.cards() + bk : ''}
    <section class="card" data-k="targets"><h2>Daily targets</h2><p class="mut">Changes apply from today. Earlier days keep the targets they had.</p><div class="two-f">
      ${field('goal|kcal|int|800|6000|Calories', g.kcal, { label: 'Calories', unit: 'kcal' })}${field('goal|protein|int|20|400|Protein', g.protein, { label: 'Protein', unit: 'g' })}${field('goal|water|int|250|8000|Water', g.water, { label: 'Water', unit: 'ml' })}${field('goal|steps|int|500|60000|Steps', g.steps, { label: 'Steps' })}${field('goal|sessions|int|1|14|Strength sessions', g.sessions, { label: 'Strength sessions a week' })}${field('set|profile.goalWeight|weight|30|250|Goal weight', wv(p.goalWeight), { label: 'Goal weight', unit: wu })}</div></section>
    <section class="card" data-k="you"><h2>About you</h2><div class="two-f">${field('set|profile.startWeight|weight|30|250|Starting weight', wv(p.startWeight), { label: 'Starting weight', unit: wu })}${field('set|profile.height|len|100|230|Height', p.height == null ? '' : U.l(p.height), { label: 'Height', unit: lu })}${field('set|profile.age|int|13|110|Age', p.age, { label: 'Age' })}<label class="fld"><span>Plan start date</span><span class="box"><input id="s-start" type="date" data-f="set|profile.start|date|||Start date" value="${esc(p.start || '')}"></span></label></div></section>
    <section class="card" data-k="score"><h2>What counts in your daily score</h2><p class="mut">The score is the average of these. Going up to 10% over your calorie target still counts in full. Rest days leave workouts out.</p><div class="sws">${Object.entries(HABITS).map(([k, n]) => sw('habit', k, on[k], n)).join('')}</div></section>
    <section class="card" data-k="cards"><h2>Today’s cards</h2><p class="mut">Hide what you don’t use and put the rest in your order.</p><div class="ord">${co.map((c, i) => `<div data-k="o-${c.id}" class="${c.hidden ? 'off' : ''}">${sw('cardShow', c.id, !c.hidden, CARDS[c.id])}${btn('cardUp', icon('up', 18), { cls: 'ib', arg: c.id, label: `Move ${CARDS[c.id]} up`, dis: i === 0 })}${btn('cardDown', icon('down', 18), { cls: 'ib', arg: c.id, label: `Move ${CARDS[c.id]} down`, dis: i === co.length - 1 })}</div>`).join('')}</div></section>
    <section class="card wide" data-k="supps"><h2>Supplements</h2><p class="mut">Removing one keeps your past records of it.</p><div class="sups">${C.supps(s, t).map(([id, v]) => `<div class="sup" data-k="${id}">${field(`set|supps.${id}.name|text|1|60|Name`, v.name, { label: 'Name', cls: 'g' })}${field(`set|supps.${id}.dose|num|0|100000|Dose`, v.dose, { label: 'Dose', ph: 'Not set' })}${sel(`set|supps.${id}.unit|sel`, v.unit, SUNITS.map(x => [x, x]), 'Unit')}${sel(`set|supps.${id}.time|sel`, v.time, TIMES.map(x => [x, x]), 'When')}${sel(`set|supps.${id}.freq|seln`, v.freq || 1, [1, 2, 3, 4].map(x => [x, x + '×']), 'Per day')}${btn('delSupp', icon('x', 18), { cls: 'ib', arg: id, label: 'Remove ' + v.name })}</div>`).join('')}</div>${btn('addSupp', icon('plus', 18) + 'Add a supplement', { cls: 'sec' })}</section>
    <section class="card" data-k="sched"><h2>Weekly schedule</h2><div class="two-f">${DAYS.map((n, i) => sel(`set|schedule.${i}|sel`, (s.schedule || {})[i], [['', 'Nothing planned'], ...Object.entries(ACTS)], n)).join('')}</div></section>
    <section class="card" data-k="sp"><h2>Step build-up</h2><p class="mut">Marked on your step bar as a gentler goal on the way to your full target. Clear a row to drop it.</p>${plan.map(k => { const v = (s.stepPlan || {})[k] || {}; return `<div class="two-f" data-k="${k}">${field(`set|stepPlan.${k}.week|int|1|104|Week`, v.week, { label: 'From plan week' })}${field(`set|stepPlan.${k}.steps|int|500|60000|Steps`, v.steps, { label: 'Average steps' })}</div>`; }).join('')}</section>
    <section class="card" data-k="est"><h2>Body estimates</h2><p class="mut">Rough stand-ins until you measure. They are always labelled as estimates.</p><div class="two-f">${['waist', 'hip', 'thigh', 'arm', 'chest', 'fat'].map(k => field(`set|estimates.${k}|${BODY[k].t}|${BODY[k].lo}|${BODY[k].hi}|${BODY[k].n}`, e[k] == null ? '' : bTxt(k, e[k]), { label: BODY[k].n, unit: bUnit(k) })).join('')}</div></section>
    <section class="card" data-k="look"><h2>Look and units</h2><p class="lbl">Theme</p><div class="seg">${Object.entries(THEMES).map(([k, n]) => btn('theme', n, { arg: k, cls: s.look.mode === k ? 'on' : '' })).join('')}</div>
      <p class="lbl">Accent colour</p><div class="sws2">${Object.entries(ACCENTS).map(([k, c]) => btn('accent', '<i></i>', { arg: k, cls: 'acc' + (s.look.tint === k ? ' on' : ''), label: k, extra: `style="--a:${c}" aria-pressed="${s.look.tint === k}"` })).join('')}</div>
      <p class="lbl">Weight</p><div class="seg">${['kg', 'lb'].map(k => btn('uw', k, { arg: k, cls: wu === k ? 'on' : '' })).join('')}</div><p class="lbl">Length</p><div class="seg">${['cm', 'in'].map(k => btn('ul', k, { arg: k, cls: lu === k ? 'on' : '' })).join('')}</div></section>
    ${self.CLOUD ? '' : bk}
    <section class="card" data-k="health"><div class="hd2"><h2>Apple Health</h2><span class="sp"></span><span class="tag">Not connected</span></div><p>Only a native iPhone app can read Apple Health. This dashboard is a web app, so it can’t connect, and nothing here is synced from it.</p><p>Steps, workouts and sleep are what you type in. Body fat and muscle mass can also come from a Withings file, under Body.</p><p class="mut">Your entries are stored by day in standard units, so a future iPhone app could fill them from Apple Health without losing anything.</p></section>
    <section class="card" data-k="about"><h2>Good to know</h2>${self.CLOUD ? '<p>Your entries are saved on this device and in your own private Supabase database in Frankfurt. Only your login can open it, and you can log without internet.</p>' : '<p>Your entries are stored in a private database in your Claude account. Only you can read them, even if this page is ever shared.</p>'}</section></div>`;
  }
};
const setLook = s => {
  const r = document.documentElement; r.dataset.look = THEMES[s.look.mode] ? s.look.mode : 'glass';
  r.style.setProperty('--accent', s.look.mode === 'light' ? `color-mix(in srgb, ${ACCENTS[s.look.tint] || ACCENTS.coral} 72%, #1a1030)` : ACCENTS[s.look.tint] || ACCENTS.coral);
};
Object.assign(ACT, {
  habit(k) { const o = { ...DEFAULTS.habits, ...Store.settings().habits }; Store.set('habits.' + k, !o[k]); },
  cardShow(k) { const c = (Store.settings().cards || {})[k] || {}; Store.set(`cards.${k}.hidden`, !c.hidden); },
  cardUp(k) { moveCard(k, -1); }, cardDown(k) { moveCard(k, 1); },
  theme(k) { Store.set('look.mode', k); }, accent(k) { Store.set('look.tint', k); }, uw(k) { Store.set('units.weight', k); }, ul(k) { Store.set('units.length', k); },
  addSupp() { const l = C.supps(Store.settings(), D.key()), id = uid(); Store.set('supps.' + id, { name: 'New supplement', unit: 'mg', time: 'Any time', freq: 1, from: D.key(), order: Math.max(0, ...l.map(x => x[1].order || 0)) + 1 }); setTimeout(() => { const e = $(`[data-k="${id}"] input`); e && (e.focus(), e.select()); }, 30); },
  delSupp(id) { const v = Store.settings().supps[id], t = D.key(); Store.set(`supps.${id}.until`, t); toast(`${v.name} removed`, () => Store.set(`supps.${id}.until`, null)); },
  async export(_, el) {
    const name = `fitness-backup-${D.key()}.json`, shots = self.CLOUD ? P.all(Store.days()) : [];
    if (shots.length && S.downloads) { el.disabled = true; try { const { got, miss } = await gather(shots), b = Store.backup(); b.photos = {}; for (const p of got) b.photos[p.id] = await b64(p.data); handOver('Your backup is ready', `Everything you’ve logged, your settings and ${got.length} ${got.length === 1 ? 'photo' : 'photos'}.${missTxt(miss)}`, name, new Blob([JSON.stringify(b)], { type: 'application/json' }), () => Store.set('lastBackup', new Date().toISOString())); } finally { el.disabled = false; } return; }
    const text = JSON.stringify(Store.backup(), null, 1); if (!S.downloads) return copyBackup(text);
    el.disabled = true;
    try { await S.downloads.save({ filename: name, data: text }); Store.set('lastBackup', new Date().toISOString()); toast('Backup saved'); }
    catch (e) { if (e && e.code === 'declined') toast('Backup cancelled'); else if (e && e.code === 'rate_limited') toast('Please wait a moment, then try again.'); else copyBackup(text); }
    finally { el.disabled = false; }
  }
});
function moveCard(k, by) {
  const l = cardOrder(Store.settings()).map(c => c.id), i = l.indexOf(k); if (!l[i + by]) return; [l[i], l[i + by]] = [l[i + by], l[i]];
  Store.patch('app/settings', { cards: Object.fromEntries(l.map((id, n) => [id, { order: n }])) });
}
function copyBackup(text) {
  ask('Saving files isn’t available here', 'You can copy the backup instead and paste it into a note, then save it as a .json file later.', [['Copy backup', async () => { try { await navigator.clipboard.writeText(text); Store.set('lastBackup', new Date().toISOString()); toast('Backup copied'); } catch { toast('Copying was blocked. Please try again.'); } }]]);
}
async function importFile(f) {
  let b; try { b = JSON.parse(await f.text()); } catch { return toast('That file can’t be read as a backup.'); }
  const why = checkBackup(b); if (why) return toast(why);
  if (b.add) { const old = Store.backup(), some = Object.keys(b.settings).some(k => /^(program|meals|shop)$/.test(k) && Store.settings()[k]); return ask(b.title || 'Add this plan?', `${b.about || ''} Nothing you’ve logged changes.${some ? ' You already have a plan here, so anything in this file replaces your edited version of it.' : ''}`, [['Add it', () => { if (b.settings.shop) G.freeze(); Store.patch('app/settings', b.settings); toast('Added', () => Store.restore(old, true)); }]]); }
  const n = Object.keys(b.days).length, before = Store.backup();
  const run = r => () => { Store.restore(b, r); if (self.CLOUD && b.photos) for (const [id, v] of Object.entries(b.photos)) (async () => { try { await Cloud.photos.put(id, await P.pack(new Blob([Uint8Array.from(atob(v), c => c.charCodeAt(0))]))); draw(); } catch { /* that picture is unreadable */ } })(); toast(`Restored ${n} ${n === 1 ? 'day' : 'days'}`, () => Store.restore(before, true)); };
  ask('Restore this backup?', `It has ${n} ${n === 1 ? 'day' : 'days'} and was made on ${new Date(b.exportedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. Your settings will be replaced by the ones in the backup.`, [['Keep my other days', run(false)], ['Replace everything', run(true), 'danger']]);
}
