// Page state and the table of button actions, filled in by each section's file.
const $ = (q, r = document) => r.querySelector(q);
const S = { view: 'today', date: D.key(), metric: 'weight', avView: '', period: 30, recs: 20, hist: 60, cw: 320, downloads: null };
const ACT = {};

// Saving. Every change becomes a small patch that is written to this device at once,
// then to the private database, and only forgotten once the database confirms it.
const Store = (() => {
  const LS = 'fitness-outbox-v1';
  let server = {}, pending = {}, inflight = {}, listeners = [], memo = {}, daysMemo = null;
  let db = null, timer = 0, busy = false, retry = 0, kept = true, lastSaved = null, err = null;
  const ready = { settings: false, days: false }, known = new Set();
  const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const merge = (a, b) => { const o = { ...(isObj(a) ? a : {}) }; for (const k in b) o[k] = isObj(b[k]) ? merge(o[k], b[k]) : b[k]; return o; };
  const combine = (a, b) => (!a ? b : !b ? a : b.$del ? b : merge(a, b));
  const strip = v => { if (!isObj(v)) return v; const o = {}; for (const k in v) if (!blank(v[k]) && k !== '$del') o[k] = strip(v[k]); return o; };
  const apply = (base, p) => { if (!p) return base; const { $del, ...r } = p; return $del ? (Object.keys(r).length ? merge({}, r) : undefined) : merge(base || {}, r); };
  const dirty = () => Object.keys(pending).length + Object.keys(inflight).length;
  const touch = () => { memo = {}; daysMemo = null; listeners.forEach(f => f()); };
  function persist() {
    const all = { ...inflight }; for (const p in pending) all[p] = combine(all[p], pending[p]);
    try { Object.keys(all).length ? localStorage.setItem(LS, JSON.stringify(all)) : localStorage.removeItem(LS); kept = true; } catch { kept = false; }
  }
  function get(path) { if (!(path in memo)) memo[path] = apply(apply(server[path], inflight[path]), pending[path]); return memo[path]; }
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(flush, ms); }
  function patch(path, obj) { pending[path] = combine(pending[path], obj); err = null; persist(); schedule(500); touch(); }
  function remove(path) { pending[path] = { $del: 1 }; persist(); schedule(100); touch(); }
  async function write(path, p) {
    if (db.patch) return db.patch(path, p);
    const ref = db.doc(path), { $del, ...rest } = p;
    if ($del) { if (Object.keys(rest).length) await ref.set(strip(rest)); else await ref.delete(); return; }
    if (!known.has(path)) known[(await ref.get()).exists ? 'add' : 'delete'](path);
    if (known.has(path)) await ref.update(rest); else await ref.set(strip(rest));
  }
  async function flush() {
    clearTimeout(timer);
    if (busy || !db || !Object.keys(pending).length) return;
    busy = true; touch();
    for (const path of Object.keys(pending)) {
      const p = inflight[path] = pending[path]; delete pending[path];
      try {
        await write(path, p);
        const v = apply(server[path], p);
        if (v === undefined) { delete server[path]; known.delete(path); } else { server[path] = v; known.add(path); }
        delete inflight[path]; retry = 0; err = null; lastSaved = new Date(); persist();
      } catch (e) {
        delete inflight[path]; pending[path] = combine(p, pending[path]); known.delete(path); persist();
        err = (e && e.code) || 'unavailable'; break;
      }
    }
    busy = false; memo = {}; daysMemo = null;
    if (Object.keys(pending).length) {
      if (!err) schedule(300);
      else if (!['invalid_argument', 'quota_exceeded', 'transform_error'].includes(err)) schedule([2e3, 5e3, 15e3, 3e4][Math.min(retry++, 3)] + Math.random() * 500);
    }
    touch();
  }
  function connect(d, onError) {
    db = d;
    db.doc('app/settings').onSnapshot(s => {
      if (!s.exists && s.metadata.fromCache) return;
      if (s.exists) { server['app/settings'] = clone(s.data()); if (!s.metadata.fromCache) known.add('app/settings'); } else { delete server['app/settings']; known.delete('app/settings'); }
      ready.settings = true; if (!s.metadata.fromCache) api.live.settings = true; touch();
    }, onError);
    db.collection('days').onSnapshot(q => {
      if (q.empty && q.metadata.fromCache) return;
      const seen = new Set();
      for (const s of q.docs) { const p = 'days/' + s.id; seen.add(p); server[p] = clone(s.data()); if (!q.metadata.fromCache) known.add(p); }
      if (!q.metadata.fromCache) for (const p in server) if (p.startsWith('days/') && !seen.has(p)) { delete server[p]; known.delete(p); }
      ready.days = true; if (!q.metadata.fromCache) api.live.days = true; touch();
    }, onError);
    if (Object.keys(pending).length) schedule(100);
  }
  try { pending = JSON.parse(localStorage.getItem(LS)) || {}; } catch { pending = {}; }
  const api = {
    live: { settings: false, days: false }, connect, patch, remove, flush, merge, strip,
    ready: () => ready.settings && ready.days,
    on: f => listeners.push(f),
    settings: () => memo.$s || (memo.$s = merge(DEFAULTS_NO_GOALS(), get('app/settings') || {})),
    day: k => get('days/' + k) || {},
    days() {
      if (daysMemo) return daysMemo; const o = {};
      for (const p of new Set([...Object.keys(server), ...Object.keys(inflight), ...Object.keys(pending)])) if (p.startsWith('days/')) { const v = get(p); if (v) o[p.slice(5)] = v; }
      return (daysMemo = o);
    },
    set: (path, v) => patch('app/settings', nest(path, v)),
    setDay: (k, path, v) => patch('days/' + k, nest(path, v)),
    status() {
      const n = dirty();
      if (!n && self.CLOUD) return cloudStatus();
      if (!n) return { s: 'ok', t: 'Saved', at: lastSaved };
      if (['invalid_argument', 'quota_exceeded', 'transform_error'].includes(err)) return { s: 'bad', t: 'Not saved', why: err === 'quota_exceeded' ? 'Your storage is full. Export a backup, then delete some old days.' : 'The last change was refused. It is kept here; tap to try again.' };
      if (err || !db || (!self.CLOUD && navigator.onLine === false)) return { s: 'wait', t: kept ? (self.CLOUD ? 'Saving soon' : 'Waiting to sync') : 'Not saved yet', why: kept ? (self.CLOUD ? 'This device was slow to answer. Your changes are kept and will be saved in a moment.' : 'No connection right now. Your changes are kept on this device and will be saved when it comes back.') : 'No connection, and this browser is not letting the page keep a copy. Leave it open until it says Saved.' };
      return { s: 'busy', t: 'Saving' };
    },
    backup: () => ({ app: 'fitness-dashboard', version: 1, exportedAt: new Date().toISOString(), settings: strip(get('app/settings') || {}), days: strip(api.days()) }),
    restore(b, replace) {
      pending['app/settings'] = { $del: 1, ...b.settings };
      if (replace) for (const k in api.days()) if (!b.days[k]) pending['days/' + k] = { $del: 1 };
      for (const k in b.days) pending['days/' + k] = { $del: 1, ...b.days[k] };
      err = null; persist(); schedule(50); touch();
    }
  };
  return api;
})();
// Saved means on this device. Synced means the other device can see it too.
function cloudStatus() {
  const s = Cloud.st.state, n = Cloud.waiting(), at = Cloud.at() ? new Date(Cloud.at()) : null;
  if (s === 'signin') return { s: 'wait', t: 'Sign in', act: 'again', why: '' };
  if (s === 'error') return { s: 'bad', t: 'Not synced', why: 'The database refused a change. It is kept on this device. Save a backup and tell Claude.' };
  if (s === 'offline') return { s: 'wait', t: 'Saved offline', why: n ? `${n} ${n === 1 ? 'change is' : 'changes are'} saved on this device and will sync when you’re back online.` : 'You’re offline. You can keep logging, and it will sync later.' };
  if (n || s === 'syncing') return { s: 'busy', t: 'Syncing', why: 'Saved on this device. Syncing now.' };
  return { s: 'ok', t: 'Synced', at };
}
function DEFAULTS_NO_GOALS() { const { goals, ...r } = DEFAULTS; return r; }
function nest(path, v) { return path.split('.').reverse().reduce((o, k) => ({ [k]: o }), v); }
function checkBackup(b) {
  if (!isObj(b) || b.app !== 'fitness-dashboard' || !isObj(b.settings) || !isObj(b.days)) return 'This is not a backup from this dashboard.';
  if (b.version !== 1) return 'This backup was made by a newer version of the dashboard.';
  if (!Object.entries(b.days).every(([k, v]) => D.valid(k) && isObj(v))) return 'This backup is damaged: some days cannot be read.';
  return null;
}
