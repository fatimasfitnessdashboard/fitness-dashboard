// Shell: navigation, header, events, start-up.
const VIEWS = { today: ['Today', TODAY, 'today'], train: ['Training', TRAIN, 'train'], food: ['Food', FOOD, 'food'], body: ['Body', BODYV, 'body'], history: ['Progress', PROG, 'progress'], skin: ['Skincare', SKIN, 'skin'], setup: ['Settings', SETUP, 'setup'] };
let today = D.key(), problem = null, raf = 0;

function header() {
  const st = Store.status(), t = D.key();
  const save = Store.ready() ? `<button type="button" class="save ${st.s}" data-act="saveInfo" aria-label="Save status: ${st.t}">${icon(st.s === 'ok' ? 'check' : 'cloud', 16)}<span>${st.t}</span></button>` : '';
  if (S.view === 'train' && S.work && Store.ready()) return `<div class="hrow">${btn('back', icon('left', 22), { cls: 'ib back', label: 'Back to Training' })}<div class="ttl"><h1>${ACTS[S.work]}</h1><span>${S.date === t ? '' : esc(D.fmt(S.date, { weekday: 'short', day: 'numeric', month: 'short' })) + ', '}<span id="elapsed">${clockTxt()}</span></span></div><span class="sp"></span>${save}</div>`;
  if (!['today', 'train', 'food'].includes(S.view) || (S.view === 'food' && S.shop)) return `<div class="hrow"><h1>${VIEWS[S.view][0]}</h1>${save}</div>`;
  const name = S.view === 'train' ? 'Training' : S.view === 'food' ? 'Food' : S.date === t ? 'Today' : S.date === D.add(t, -1) ? 'Yesterday' : S.date === D.add(t, 1) ? 'Tomorrow' : D.fmt(S.date, { weekday: 'long' });
  return `<div class="hrow ${S.date === t ? '' : 'away'}"><label class="date"><h1>${name}</h1><span>${esc(D.fmt(S.date, { day: 'numeric', month: 'long', year: 'numeric' }))}${icon('down', 14)}</span><input id="pick" type="date" value="${S.date}" aria-label="Choose a date"></label><span class="sp"></span>${save}${S.date === t ? '' : btn('now', 'Today', { cls: 'sec' })}${btn('prev', icon('left', 20), { cls: 'ib', label: 'Previous day' })}${btn('next', icon('right', 20), { cls: 'ib end', label: 'Next day' })}</div>`;
}
function draw() { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); }
function render() {
  setLook(Store.settings()); fit();
  morph($('#top'), header());
  const keep = new Set(Object.keys(VIEWS));
  morph($('#nav'), [...keep].map(k => `<a href="#${k}" data-k="${k}" class="${S.view === k ? 'on' : ''}" ${S.view === k ? 'aria-current="page"' : ''}>${icon(VIEWS[k][2], 24)}<span>${VIEWS[k][0]}</span></a>`).join(''));
  const m = $('#main'), sign = self.CLOUD && Cloud.st.loaded && (!Cloud.st.user || Cloud.st.recover || S.again);
  document.body.classList.toggle('out', !!sign);
  if (sign) { sheet(); morph(m, SIGN.html()); return; }
  if (!Store.ready()) {
    if (problem) morph(m, `<div class="wait"><b>${esc(problem[0])}</b><p>${esc(problem[1])}</p></div>`);
    return;
  }
  if (self.CLOUD && !Object.keys(Store.backup().settings).length && !Object.keys(Store.days()).length && !S.skip) { morph(m, welcome()); return; }
  if (S.view === 'body' || S.view === 'history') S.cw = Math.min(m.clientWidth, 1200) - (innerWidth >= 700 ? 86 : 62);
  morph(m, `<div class="view" data-k="v-${S.view}">${VIEWS[S.view][1].html()}</div>`); sheet(); if (S.view === 'body') BODYV.after(); if (self.CLOUD) P.fill();
}
// The panel that slides up over Today. The page behind it can't be used until it closes.
function sheet() {
  const e = $('#sheet'), on = !!S.sheet && Store.ready() && !document.body.classList.contains('out');
  if (!on) S.sheet = null; morph(e, !on ? '' : /^(ex|sum)\|/.test(S.sheet) ? TRAIN.sheet(S.sheet) : /^m[ilawn]\|/.test(S.sheet) ? FOOD.sheet(S.sheet) : /^g[ai]\|/.test(S.sheet) ? SHOP.sheet(S.sheet) : /^sk\|/.test(S.sheet) ? SKIN.sheet(S.sheet) : /^su\|/.test(S.sheet) ? TODAY.suppSheet(S.sheet.slice(3)) : /^tr\|/.test(S.sheet) ? TODAY.treadSheet(...S.sheet.split('|').slice(1)) : /^ph\|/.test(S.sheet) ? P.sheet(S.sheet.slice(3)) : TODAY.sheet()); e.hidden = !on; $('#app').inert = on;
}
// Opened from the Home Screen, iOS can report a page height that leaves out the status bar and
// leaves an empty strip under the tabs. When only that much is missing, use the full screen height.
function fit() {
  const e = document.activeElement; if (e && /INPUT|TEXTAREA|SELECT/.test(e.nodeName)) return;
  const up = innerHeight >= innerWidth, a = Math.max(screen.width, screen.height), b = Math.min(screen.width, screen.height), h = up ? a : b, gap = h - innerHeight;
  const full = navigator.standalone === true && innerWidth === (up ? b : a) && gap > 0 && gap <= 70;
  document.documentElement.style.setProperty('--h', full ? h + 'px' : ''); if (scrollY) scrollTo(0, 0);
}
// First run: bring in the starter file or a backup.
const welcome = () => `<div class="empty wel" data-k="wel"><b>Welcome to your dashboard</b><p>Load your starter file or a backup to bring in your targets and settings.</p><label class="pri file">Load a file<input id="imp" type="file" accept=".json,.txt,application/json,text/plain"></label>${btn('skip', 'Start without one', { cls: 'sec' })}</div>`;
function go(v) { if (location.hash !== '#' + v) location.hash = v; else route(); }
function route() {
  const v = location.hash.slice(1), nv = VIEWS[v] ? v : 'today', ch = nv !== S.view;
  S.view = nv; S.sheet = null; S.back = null; if (nv !== 'train') S.work = null; Store.flush(); render(); if (ch) $('#main').scrollTop = 0;
}

let toastT = 0;
function toast(msg, undo) {
  const t = $('#toast'); t.replaceChildren(); const s = document.createElement('span'); s.textContent = msg; t.append(s);
  if (undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.onclick = () => { undo(); t.classList.remove('on'); }; t.append(b); }
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 8000 : 2600);
}
function ask(title, text, opts) {
  const d = $('#dlg'); d.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="acts">${opts.map((o, i) => `<button type="button" class="${o[2] || 'pri'}" data-i="${i}">${esc(o[0])}</button>`).join('')}<button type="button" class="sec" data-i="x">${opts.length ? 'Cancel' : 'Close'}</button></div>`;
  d.onclick = e => { const b = e.target.closest('[data-i]'); if (e.target !== d && !b) return; d.close(); if (b && b.dataset.i !== 'x') opts[+b.dataset.i][1](); };
  d.showModal();
}
function bad(el, msg) { el.setAttribute('aria-invalid', 'true'); el.focus(); toast(msg); setTimeout(() => el.removeAttribute('aria-invalid'), 2600); }

Object.assign(ACT, {
  skip() { S.skip = true; draw(); },
  prev() { S.date = D.add(S.date, -1); draw(); }, next() { S.date = D.add(S.date, 1); draw(); }, now() { S.date = D.key(); draw(); }, date(k) { S.date = k; draw(); },
  saveInfo() { const st = Store.status(); if (st.act) return ACT[st.act](); if (st.s === 'ok') toast(st.at ? `Everything is ${self.CLOUD ? 'synced. Last checked' : 'saved. Last change'} at ${st.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.` : 'Everything is saved.'); else { toast(st.why || 'Saving now.'); Store.flush(); if (self.CLOUD) Cloud.sync(); } }
});

// Turn what was typed into a stored value. Returns {v}, {bad}, or {wait} while unfinished.
function parse(f, raw) {
  const [scope, path, type, lo, hi, name] = f.split('|');
  if (type === 'text') { const v = raw.slice(0, +hi || 4000); return { scope, path, v: v.trim() === '' ? (+lo > 0 ? undefined : null) : v, bad: v.trim() === '' && +lo > 0 ? `${name} can’t be empty.` : null }; }
  if (type === 'sel') return { scope, path, v: raw || null }; if (type === 'seln') return { scope, path, v: +raw };
  if (type === 'date') return raw && !D.valid(raw) ? { bad: 'Choose a full date.' } : { scope, path, v: raw || null };
  let v = num(raw);
  if (v === null) return scope === 'goal' ? { bad: `${name} needs a number.` } : { scope, path, v: null };
  const out = x => (type === 'lift' ? nf(U.wOut(x), 1) : type === 'weight' ? U.w(x) : type === 'len' ? U.l(x) : nf(x)), unit = type === 'weight' || type === 'lift' ? ' ' + U.wUnit() : type === 'len' ? ' ' + U.lUnit() : type === 'pct' ? '%' : '';
  if (!Number.isNaN(v)) { if (type === 'weight' || type === 'lift') v = U.wIn(v); if (type === 'len') v = U.lIn(v); v = type === 'int' ? Math.round(v) : Math.round(v * 1000) / 1000; }
  if (Number.isNaN(v) || v < +lo - 1e-6 || v > +hi + 1e-6) return { bad: `${name} should be between ${out(+lo)} and ${out(+hi)}${unit}. Not saved.` };
  return { scope, path, v };
}
function commit(el) {
  const r = parse(el.dataset.f, el.value); el.toggleAttribute('data-bad', !!r.bad); if (r.bad) return r.bad;
  const t = D.key(), k = r.scope.startsWith('on@') ? r.scope.slice(3) : r.scope === 'logday' && S.date > t ? t : S.date;
  if (r.scope === 'set') { if (r.path.startsWith('shop.')) G.freeze(); Store.set(r.path, r.v); }
  else if (r.scope === 'goal') Store.set(`goals.${t}.${r.path}`, r.v);
  else Store.setDay(k, r.path, r.v);
  const w = /^lifts\.(\w+)\.ex\./.exec(r.path); if (w && r.scope === 'day') tally(w[1]); if (r.scope === 'day') mealSync(r.path, r.v);
  if (r.path === 'body.musc' && (Store.day(k).body || {}).muscle != null) Store.setDay(k, 'body.muscle', null); // An older entry in kg gives way to the percentage.
  const ml = /^meals\.([\w:-]+)\.(carbs|fat)$/.exec(r.path); if (ml && r.scope === 'set' && (Store.settings().meals[ml[1]] || {}).est) Store.set(`meals.${ml[1]}.est`, null);
  return null;
}
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset) return;
  if (el.dataset.f && el.nodeName !== 'SELECT' && el.type !== 'date') commit(el);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'pick') { if (D.valid(el.value)) { S.date = el.value; el.blur(); draw(); } return; }
  if (el.id === 'imp') { if (el.files[0]) importFile(el.files[0]); el.value = ''; return; }
  if (el.dataset.f && (el.nodeName === 'SELECT' || el.type === 'date')) { const b = commit(el); if (b) toast(b); }
});
document.addEventListener('focusout', e => {
  const el = e.target; if (!el.dataset || !el.dataset.f) return;
  const b = parse(el.dataset.f, el.value).bad; if (b) toast(b); el.removeAttribute('data-bad');
  Store.flush(); setTimeout(draw, 0);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.nodeName !== 'INPUT') return;
  if (/^nf-/.test(e.target.id)) $('#sheet [data-act=addFood]').click(); else if (e.target.id === 'nw') ACT.addWater(); else if (e.target.id === 'nhab') ACT.habAdd(); else if (/^ng-/.test(e.target.id)) ACT.shopPut(); else if (/^tr-(min|km|speed|incline|kcal|note)$/.test(e.target.id)) ACT.addTread(); else e.target.blur();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.sheet && !$('#dlg').open) ACT.closeSheet(); });
let drag = null; // Swipe the panel's top down, or tap outside it, to close.
$('#sheet').addEventListener('pointerdown', e => { drag = e.target.closest('.shh') && !e.target.closest('button') ? e.clientY : null; });
addEventListener('pointerup', e => { if (drag !== null && e.clientY - drag > 40) ACT.closeSheet(); drag = null; });
document.addEventListener('click', e => { if (e.target.id === 'sheet') return ACT.closeSheet(); const b = e.target.closest('[data-act]'); if (b && !b.disabled && ACT[b.dataset.act]) ACT[b.dataset.act](b.dataset.arg, b); });
function tip(e) {
  const c = e.target.closest && e.target.closest('.chart'); document.querySelectorAll('.chart').forEach(x => { if (x !== c) hideTip(x); }); if (!c) return;
  const pts = JSON.parse(c.dataset.pts), x = e.clientX - c.getBoundingClientRect().left; if (!pts.length) return;
  const p = pts.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)), g = $('.cur', c), t = $('.tip', c);
  g.style.display = ''; g.children[0].setAttribute('x1', p.x); g.children[0].setAttribute('x2', p.x); g.children[1].setAttribute('cx', p.x); g.children[1].setAttribute('cy', p.y); if (g.children[2]) { g.children[2].style.display = p.y2 == null ? 'none' : ''; g.children[2].setAttribute('cx', p.x); g.children[2].setAttribute('cy', p.y2 ?? 0); }
  t.hidden = false; t.textContent = p.t; const s = document.createElement('span'); s.textContent = p.s; t.append(s);
  t.style.left = Math.max(0, Math.min(c.clientWidth - t.offsetWidth, p.x - t.offsetWidth / 2)) + 'px'; t.style.top = (p.y2 != null && p.y2 - p.y > t.offsetHeight + 20 ? (p.y + p.y2 - t.offsetHeight) / 2 : Math.max(0, p.y - t.offsetHeight - 14)) + 'px';
}
function hideTip(c) { $('.cur', c).style.display = 'none'; $('.tip', c).hidden = true; }
document.addEventListener('pointermove', tip); document.addEventListener('pointerdown', tip);

function wake() { const t = D.key(); if (t !== today) { if (S.date === today) S.date = t; today = t; } draw(); }
document.addEventListener('visibilitychange', () => { Store.flush(); if (!document.hidden) wake(); });
addEventListener('pagehide', () => Store.flush()); addEventListener('online', () => { Store.flush(); draw(); }); addEventListener('offline', draw);
addEventListener('hashchange', route); addEventListener('resize', draw); setInterval(() => { if (D.key() !== today) wake(); }, 30000);

async function start(saved) {
  if (saved && saved.date) Object.assign(S, { date: saved.date === saved.today ? D.key() : saved.date, metric: saved.metric, period: saved.period });
  S.view = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'today';
  REST.load(); Store.on(draw); render();
  const slow = setTimeout(() => { problem = ['Still connecting', 'Your saved data hasn’t loaded yet. Check your connection. This will open by itself as soon as it answers.']; draw(); }, 10000);
  Store.on(() => { if (Store.ready()) { clearTimeout(slow); problem = null; } });
  const lost = () => { problem = ['Your data can’t be opened here', 'Close the dashboard and open it again. Nothing you saved has been lost.']; if (Store.ready()) toast('Connection to your saved data was lost. Close and reopen the dashboard.'); draw(); };
  if (!self.claude || !claude.use) { clearTimeout(slow); problem = ['Open this from your Claude account', 'Your data is stored privately there, so this page only works on claude.ai or in the Claude app while you are signed in.']; return draw(); }
  claude.use('downloads').then(d => { S.downloads = d; }, () => {});
  const db = await claude.use('db').catch(() => null);
  if (!db && self.CLOUD) { clearTimeout(slow); problem = ['This device isn’t letting the app save', 'Turn off Private Browsing, or free up some storage, then open the dashboard again.']; return draw(); }
  if (!db) { clearTimeout(slow); problem = ['Sign in to see your dashboard', 'Your data is private to your Claude account. Sign in on this device, then open the dashboard again.']; return draw(); }
  if (self.CLOUD) Cloud.on(draw);
  Store.connect(db, lost); draw();
  const put = v => { for (const k in v || {}) { const el = document.getElementById(k); if (el) el.value = v[k]; } };
  if (saved && saved.drafts) { const f = () => { if (Store.ready()) setTimeout(() => { put(saved.drafts); saved.drafts = null; }, 60); }; Store.on(f); }
}
const hot = self.claude && claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ date: S.date, today, metric: S.metric, period: S.period, drafts: Object.fromEntries([...document.querySelectorAll('[data-draft]')].filter(e => e.value).map(e => [e.id, e.value])) }));
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
