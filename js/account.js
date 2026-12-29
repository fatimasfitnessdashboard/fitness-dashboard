// Sign-in screen, account and sync settings, changes to review, restore points.
const SIGN = {
  html() {
    const st = Cloud.st;
    if (st.recover) return `<form class="card sign" data-k="rec" id="newpw"><h2>Choose a new password</h2><label class="fld"><span>New password</span><span class="box"><input id="pw2" data-draft="1" type="password" autocomplete="new-password" minlength="10"></span></label><button class="pri" type="submit">Save password</button></form>`;
    return `<form class="card sign" data-k="sign" id="signin"><h2>${st.user ? 'Sign in again to sync' : 'Sign in to your dashboard'}</h2>${st.user ? '<p class="mut">Everything on this device is safe. Signing in lets it sync again.</p>' : ''}
      ${!st.user && !Cloud.installed() && navigator.maxTouchPoints > 1 ? '<p class="note">For daily use, add this to your Home Screen first: tap Share in Safari, then Add to Home Screen. Then open it from the new icon and sign in there.</p>' : ''}
      <label class="fld"><span>Email</span><span class="box"><input id="em" data-draft="1" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" inputmode="email"></span></label>
      <label class="fld"><span>Password</span><span class="box"><input id="pw" data-draft="1" type="password" autocomplete="current-password"></span></label>
      <button class="pri" type="submit">Sign in</button>${btn('forgot', 'Forgot your password?', { cls: 'sec' })}${st.user ? btn('later', 'Not now', { cls: 'sec' }) : ''}</form>`;
  }
};
const ago = t => { if (!t) return 'not yet'; const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
const FNAME = { steps: 'Steps', note: 'Note', ml: 'Water amount', kcal: 'Food calories', protein: 'Food protein', name: 'Name', t: 'Time', src: 'Measurement source' };
function describe(c) {
  const [col, id] = c.path.split('/'), l = c.field[c.field.length - 1], s = Store.settings();
  const xt = { tread: 'Treadmill', well: 'Sleep and recovery', doses: 'Dose', habits: 'Habit', myHabits: 'Habit', hab: 'Habit row', shop: 'Groceries' }[c.field[0]], lf = c.field[0] === 'lifts', pg = c.field[0] === 'program'; const what = c.field[0] === 'shop' ? `${((s.shop || {})[c.field[1]] || (Store.day(id).shop || {})[c.field[1]] || {}).name || 'Grocery item'}, ${{ on: 'bought', off: 'not needed', qty: 'quantity', cat: 'category', once: 'one time', o: 'order' }[l] || l}` : xt ? (/^(habits|myHabits|hab)$/.test(c.field[0]) ? ((s.myHabits || {})[c.field[1]] || {}).name || xt : c.field[0] === 'doses' ? `${((s.supps || {})[l] || {}).name || 'Supplement'} dose` : `${xt}, ${(TREAD[l] || WELL[l] || [{ sore: 'soreness', t: 'time' }[l] || l])[0].toLowerCase()}`) : lf || pg ? `${((((s.program || {})[c.field[1]] || {}).ex || {})[c.field[3]] || {}).name || ACTS[c.field[1]] || 'Workout'}${c.field[4] === 'sets' && c.field[5] ? `, set ${c.field[5]}` : ''} ${{ w: 'weight', r: 'reps', t: 'tick', reps: 'target reps', sets: 'target sets', min: 'minutes', o: 'order', start: 'start time', done: 'completed', skip: 'skipped', sub: 'swapped', name: 'name', rest: 'rest time' }[l] || l}` : ['menu', 'meals'].includes(c.field[0]) || (c.field[0] === 'food' && l !== 'name') ? `${col === 'days' ? (((Store.day(c.path.slice(5)).food || {})[c.field[1]] || {}).name || 'Meal') : ((s.meals || {})[c.field[1]] || {}).name || 'Meal plan'}, ${{ kcal: 'calories', ing: 'ingredients', meal: 'choice', t: 'time', o: 'order', off: 'taken off', est: 'estimate', por: 'portion', mine: 'saved option', own: 'choice' }[l] || l}` : c.field[0] === 'photos' ? 'Photo ' + l : c.field[0] === 'body' && BODY[l] ? BODY[l].n : c.field[0] === 'supps' && col === 'days' ? ((s.supps || {})[l] || {}).name || 'Supplement' : c.field[0] === 'acts' ? ACTS[c.field[1]] || 'Workout' : c.field[0] === 'food' && l === 'name' ? 'Food name' : FNAME[l] || HABITS[l] || l;
  const val = v => (v === null || v === undefined ? 'nothing' : BODY[l] && c.field[0] !== 'goals' ? `${bTxt(l, v)} ${bUnit(l)}` : typeof v === 'number' ? (l === 't' || l === 'on' ? new Date(v).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : nf(v, 2)) : String(v));
  return { title: `${what}, ${col === 'days' ? D.short(id) : 'settings'}`, kept: val(c.kept), other: val(c.other) };
}
const ACCOUNT = {
  review() {
    const l = Cloud.st.conflicts; if (!l.length) return '';
    return `<section class="card wide" data-k="review"><h2>Changes to review</h2><p class="mut">You changed these on two devices before they could sync. The latest edit was kept. Choose the other one if you prefer it.</p><div class="recs">${l.map(c => { const d = describe(c); return `<div class="rec" data-k="cf${c.id}"><div class="ti"><b>${esc(d.title)}</b><span>Kept: ${esc(d.kept)}. Other: ${esc(d.other)}.</span></div>${btn('cfUse', 'Use other', { cls: 'sec', arg: c.id })}${btn('cfKeep', icon('check', 20), { cls: 'ib', arg: c.id, label: 'Keep ' + d.kept })}</div>`; }).join('')}</div></section>`;
  },
  cards() {
    const st = Cloud.st, p = S.points;
    return `${this.review()}<section class="card" data-k="acct"><h2>Account and sync</h2><p>Signed in as ${esc(st.user ? st.user.email : '')}</p><p class="mut">Last synced: ${ago(Cloud.at())}. ${Cloud.waiting() ? `${Cloud.waiting()} ${Cloud.waiting() === 1 ? 'change is' : 'changes are'} saved here and waiting to sync.` : 'Nothing is waiting.'}</p><div class="chips">${btn('syncNow', 'Sync now', { cls: 'pri' })}${st.signin ? btn('again', 'Sign in again', { cls: 'sec' }) : ''}${btn('signOut', 'Sign out', { cls: 'sec' })}</div></section>
    <section class="card" data-k="points"><h2>Restore points</h2><p class="mut">The database keeps a copy from the start of each day you log, for the last 30 of them. Use one if something was deleted or changed by mistake.</p>${p ? (p.length ? `<div class="recs">${p.slice(0, S.allPoints ? 30 : 5).map(d => `<div class="rec" data-k="${d}"><div class="ti"><b>${esc(D.long(d))}</b></div>${btn('usePoint', 'Restore', { cls: 'sec', arg: d })}</div>`).join('')}</div>${p.length > 5 && !S.allPoints ? btn('allPoints', 'Show all', { cls: 'sec' }) : ''}` : '<p>The first one is made the day after you start.</p>') : btn('points', 'Show restore points', { cls: 'sec' })}</section>`;
  }
};
Object.assign(ACT, {
  async forgot() { const e = $('#em'), v = e.value.trim(); if (!/^\S+@\S+\.\S+$/.test(v)) return bad(e, 'Type your email first.'); try { await Cloud.forgot(v); toast('If that email is yours, a reset link is on its way.'); } catch (x) { toast(netMsg(x)); } },
  later() { S.again = false; draw(); }, again() { S.again = true; draw(); },
  async syncNow() { await Cloud.sync(); const s = Cloud.st.state; toast(s === 'ok' ? 'Everything is synced.' : s === 'signin' ? 'Sign in again to sync.' : s === 'error' ? 'One change was refused by the database. It is kept on this device.' : 'No connection. Your changes are safe here.'); draw(); },
  async signOut() {
    await Store.flush(); await Cloud.sync(); const n = Cloud.waiting();
    ask('Sign out?', n ? `${n} ${n === 1 ? 'change hasn’t' : 'changes haven’t'} synced yet and would be lost. Connect to the internet first, or save a backup.` : 'Your records are removed from this device and stay safe in your database.', [[n ? 'Sign out and lose them' : 'Sign out', () => Cloud.signOut(), n ? 'danger' : 'pri']]);
  },
  async points() { try { S.points = await Cloud.points(); } catch (x) { toast(netMsg(x)); } draw(); }, allPoints() { S.allPoints = true; draw(); },
  async usePoint(d) {
    let raw; try { raw = await Cloud.point(d); } catch (x) { return toast(netMsg(x)); }
    const b = { settings: raw['app/settings'] || {}, days: {} }; for (const k in raw) if (k.startsWith('days/')) b.days[k.slice(5)] = raw[k];
    const before = Store.backup();
    ask(`Go back to the start of ${D.long(d)}?`, 'Everything logged or changed since then will be replaced, on both devices.', [['Restore', () => { Store.restore(Store.strip(b), true); toast('Restored', () => Store.restore(before, true)); }, 'danger']]);
  },
  async cfUse(id) { const c = Cloud.st.conflicts.find(x => x.id === +id); try { await Cloud.settle(c.id); Store.patch(c.path, nest(c.field.join('.'), c.other)); toast('Changed'); } catch (x) { toast(netMsg(x)); } },
  async cfKeep(id) { try { await Cloud.settle(+id); } catch (x) { toast(netMsg(x)); } }, review() { go('setup'); setTimeout(() => { const e = $('[data-k=review]'); e && e.scrollIntoView(); }, 60); }
});
const netMsg = e => (/invalid.*credentials/i.test(e.message + e.code) ? 'That email and password don’t match.' : e.code === 'over_email_send_rate_limit' || e.status === 429 ? 'Too many tries. Please wait a few minutes.' : e.code === 'weak_password' ? 'Choose a longer, stronger password.' : e.code === 'same_password' ? 'Choose a password you haven’t used here before.' : /fetch|network|load failed/i.test(e.message + e.name) ? 'No connection. Try again when you’re online.' : 'That didn’t work. Please try again.');
document.addEventListener('submit', async e => {
  e.preventDefault(); const b = e.target.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true;
  try {
    if (e.target.id === 'signin') { await Cloud.signIn($('#em').value.trim(), $('#pw').value); S.again = false; }
    if (e.target.id === 'newpw') { if ($('#pw2').value.length < 10) toast('Use at least 10 characters.'); else { await Cloud.newPassword($('#pw2').value); toast('Password changed'); } }
  } catch (x) { toast(netMsg(x)); }
  b.disabled = false; draw();
});
