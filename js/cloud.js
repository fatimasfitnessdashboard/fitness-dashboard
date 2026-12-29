// The independent version: every change is stored on this device first, then synced to your own Supabase project.
// Uses only the public address and publishable key in config.js. The database itself decides who may read.
const Cloud = (() => {
  const isO = v => v !== null && typeof v === 'object' && !Array.isArray(v), fail = (code, m) => Object.assign(new Error(m), { code });
  const subs = [], watchers = [], settled = new Set();
  let idb = null, docs = {}, queue = [], meta = {}, views = {}, busy = false, again = false, timer = 0, chan = null, lastTs = 0, wait = 0;
  const st = { state: 'idle', user: null, signin: false, recover: false, conflicts: [], loaded: false };
  const sb = supabase.createClient(CLOUD.url, CLOUD.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'fitness-auth' } });

  // --- On this device: IndexedDB. iOS can drop the connection while the app sleeps, so reopen and try again.
  const openDb = () => new Promise((ok, no) => {
    const r = indexedDB.open('fitness', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('queue', { keyPath: 'id', autoIncrement: true }); r.result.createObjectStore('meta'); };
    r.onsuccess = () => { idb = r.result; idb.onclose = () => { idb = null; }; idb.onversionchange = () => { idb.close(); idb = null; }; ok(); }; r.onerror = () => no(r.error);
  });
  async function tx(run) {
    for (let i = 0; ; i++) {
      try {
        if (!idb) await openDb();
        return await new Promise((ok, no) => { const t = idb.transaction(['docs', 'queue', 'meta'], 'readwrite'), out = {}; run(n => t.objectStore(n), out); t.oncomplete = () => ok(out); t.onabort = t.onerror = () => no(t.error || fail('unavailable', 'aborted')); });
      } catch (e) { if (e && e.name === 'QuotaExceededError') throw fail('quota_exceeded', 'full'); idb = null; if (i) throw fail('unavailable', String(e && e.message)); }
    }
  }
  const all = (s, into, key) => { into[key] = []; s.openCursor().onsuccess = e => { const c = e.target.result; if (c) { into[key].push([c.key, c.value]); c.continue(); } }; };
  async function load() {
    const o = await tx((s, out) => { all(s('docs'), out, 'd'); all(s('queue'), out, 'q'); all(s('meta'), out, 'm'); });
    docs = Object.fromEntries(o.d); queue = o.q.map(([id, v]) => ({ ...v, id })); meta = Object.fromEntries(o.m); views = {};
    if (!meta.device) { meta.device = uid() + uid(); await tx(s => s('meta').put(meta.device, 'device')); }
    st.user = meta.user || null; st.conflicts = meta.conflicts || []; st.loaded = true;
  }

  // --- What is shown: the synced copy with waiting changes on top.
  const put = (o, f, v) => { let x = o; f.slice(0, -1).forEach(k => { if (!isO(x[k])) x[k] = {}; x = x[k]; }); x[f[f.length - 1]] = v; };
  const at = (o, f) => f.reduce((x, k) => (isO(x) ? x[k] : undefined), o);
  const has = v => (isO(v) ? Object.values(v).some(has) : v !== null && v !== undefined);
  function view(p) {
    if (p in views) return views[p];
    let v = docs[p] ? JSON.parse(JSON.stringify(docs[p].data)) : {};
    for (const q of queue) if (q.path === p) { if (q.del) v = {}; for (const [f, x] of q.set) put(v, f, x); }
    return (views[p] = v);
  }
  const paths = () => new Set([...Object.keys(docs), ...queue.map(q => q.path)]);
  const snap = p => { const v = view(p), e = has(v); return { id: p.split('/')[1], exists: e, data: () => v, metadata: { fromCache: !meta.synced, hasPendingWrites: false } }; };
  const tell = () => { subs.forEach(f => f()); watchers.forEach(f => f()); };

  // Break a change into single values. Clearing an entry clears each of its values, so edits never collide halfway.
  function leaves(o, cur, f = [], out = []) {
    for (const k in o) {
      const v = o[k], c = isO(cur) ? cur[k] : undefined, g = [...f, k];
      if (isO(v)) leaves(v, c, g, out);
      else if (v === null && isO(c)) leaves(Object.fromEntries(Object.keys(c).map(x => [x, null])), c, g, out);
      else out.push([g, v]);
    }
    return out;
  }
  async function patch(path, p) {
    const { $del, ...rest } = p, d = docs[path], clock = (d && d.clock) || {};
    lastTs = Math.max(Date.now(), lastTs + 1, $del ? Math.max(0, ...Object.values(clock).map(c => c[0])) + 1 : 0);
    const item = { path, set: leaves(rest, $del ? {} : view(path)).map(([f, v]) => { const c = clock[f.join('/')]; return [f, v, Math.max(lastTs, c ? c[0] + 1 : 0, clock.$ ? clock.$[0] : 0), c ? c[2] : 0]; }) };
    if ($del) Object.assign(item, { del: lastTs, base: d ? Number(d.rev) : 0 });
    if (!item.set.length && !$del) return;
    const o = await tx((s, out) => { const r = s('queue').add(item); r.onsuccess = () => { out.id = r.result; }; });
    if (!queue.some(q => q.id === o.id)) queue.push({ ...item, id: o.id }); delete views[path]; tell(); soon(400);
  }

  // --- Syncing.
  const soon = ms => { clearTimeout(timer); timer = setTimeout(sync, ms); };
  const setState = s => { if (st.state !== s) { st.state = s; watchers.forEach(f => f()); } };
  async function sync() {
    if (!st.user || !st.loaded) return; if (busy) { again = true; return; }
    busy = true; clearTimeout(timer); let changed = false;
    try {
      if (navigator.onLine === false) { setState('offline'); return; }
      const s = await sb.auth.getSession();
      if (!s.data.session) { if (s.error && /Retryable|fetch/i.test(s.error.name + s.error.message)) throw s.error; st.signin = true; setState('signin'); return; }
      if (s.data.session.user.id !== st.user.id) { st.signin = true; setState('signin'); return; }
      st.signin = false; if (queue.some(q => !q.bad)) setState('syncing');
      let size = 50;
      for (let part; (part = queue.filter(q => !q.bad).slice(0, size)).length;) {
        const r = await sb.rpc('push_changes', { p_device: meta.device, p_items: part.map(({ id, bad, ...x }) => x) });
        if (r.error) {
          if (!['22023', '23514', '22P02'].includes(r.error.code)) throw r.error;
          if (part.length > 1) { size = 1; continue; }
          part[0].bad = 1; await tx(x => x('queue').put(part[0])); continue;  // never block the rest behind one refused change
        }
        const ids = new Set(part.map(q => q.id));
        await tx(x => { for (const d of r.data) x('docs').put(slim(d), d.path); ids.forEach(i => x('queue').delete(i)); });
        for (const d of r.data) { docs[d.path] = slim(d); delete views[d.path]; } queue = queue.filter(q => !ids.has(q.id)); changed = true;
      }
      for (let more = true; more;) {
        const r = await sb.from('docs').select('path,data,clock,rev').gt('rev', meta.rev || 0).order('rev').limit(500); if (r.error) throw r.error;
        more = r.data.length === 500; if (!r.data.length) break;
        const rev = Number(r.data[r.data.length - 1].rev);
        await tx(x => { for (const d of r.data) x('docs').put(slim(d), d.path); x('meta').put(rev, 'rev'); });
        for (const d of r.data) { docs[d.path] = slim(d); delete views[d.path]; } meta.rev = rev; changed = true;
      }
      const c = await sb.from('conflicts').select('id,path,field,kept,other,at').order('id', { ascending: false }).limit(100); if (c.error) throw c.error;
      c.data = c.data.filter(q => !settled.has(q.id));
      if (JSON.stringify(c.data) !== JSON.stringify(st.conflicts)) { st.conflicts = c.data; changed = true; await tx(x => x('meta').put(c.data, 'conflicts')); }
      if (!meta.synced) { meta.synced = true; changed = true; }
      meta.at = Date.now(); await tx(x => { x('meta').put(true, 'synced'); x('meta').put(meta.at, 'at'); });
      wait = 0; setState(queue.length ? 'error' : 'ok'); listen();
    } catch (e) {
      if (e && (e.status === 401 || e.code === 'PGRST301' || e.code === '42501')) { st.signin = true; setState('signin'); }
      else { setState('offline'); soon([3e3, 1e4, 3e4, 6e4][Math.min(wait++, 3)]); }
    } finally { busy = false; if (changed) tell(); if (again) { again = false; soon(50); } }
  }
  const slim = d => ({ data: d.data, clock: d.clock, rev: Number(d.rev) });
  function listen() { if (!chan) chan = sb.channel('docs').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, () => soon(300)).subscribe(); }

  // --- Signing in and out.
  async function adopt(user) {
    if (meta.user && meta.user.id !== user.id) await wipe();
    meta.user = { id: user.id, email: user.email }; await tx(s => s('meta').put(meta.user, 'user')); st.user = meta.user; st.signin = false; tell(); await sync();
  }
  async function wipe() {
    await tx(s => ['docs', 'queue', 'meta'].forEach(n => s(n).clear())); try { localStorage.removeItem('fitness-outbox-v1'); } catch { /* nothing kept */ }
    if (chan) { sb.removeChannel(chan); chan = null; } await load();
  }
  sb.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') { st.recover = true; setTimeout(() => { if (st.loaded) adopt(s.user); tell(); }, 0); } });
  addEventListener('online', () => soon(100)); addEventListener('offline', () => setState('offline'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); else if (st.loaded) load().then(() => { tell(); sync(); }, () => {}); });
  setInterval(() => { if (!document.hidden) sync(); }, 60000);

  const db = {
    patch, doc: p => ({ onSnapshot: n => { const f = () => n(snap(p)); subs.push(f); f(); } }),
    collection: c => ({ onSnapshot: n => { const f = () => { const l = [...paths()].filter(p => p.startsWith(c + '/')).map(snap).filter(s => s.exists); n({ docs: l, empty: !l.length, size: l.length, metadata: { fromCache: !meta.synced } }); }; subs.push(f); f(); } })
  };
  const downloads = {
    async save({ filename, data }) {
      const f = new File([data], filename, { type: 'application/json' });
      if (navigator.maxTouchPoints > 0 && navigator.canShare && navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f] }); return { status: 'saved' }; } catch (e) { if (e && e.name === 'AbortError') throw fail('declined', 'cancelled'); }
      }
      const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); return { status: 'saved' };
    }
  };
  self.claude = { use: async n => { if (n === 'downloads') return downloads; if (n !== 'db') return null; await load(); sb.auth.getSession().then(({ data }) => { if (data.session && !st.user) adopt(data.session.user); else sync(); }); return db; } };

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller; let due = false; navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) due = true; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && due) location.reload(); });
  }
  return {
    st, sync, on: f => watchers.push(f), at: () => meta.at, waiting: () => queue.length,
    installed: () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches,
    async signIn(email, password) { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error) throw r.error; await adopt(r.data.user); },
    async forgot(email) { const r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }); if (r.error) throw r.error; },
    async newPassword(password) { const r = await sb.auth.updateUser({ password }); if (r.error) throw r.error; st.recover = false; tell(); },
    async signOut() { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); await wipe(); location.reload(); },
    async settle(id) { const r = await sb.from('conflicts').delete().eq('id', id); if (r.error) throw r.error; settled.add(id); st.conflicts = st.conflicts.filter(c => c.id !== id); await tx(x => x('meta').put(st.conflicts, 'conflicts')); tell(); },
    async points() { const r = await sb.from('snapshots').select('day').order('day', { ascending: false }).limit(30); if (r.error) throw r.error; return r.data.map(x => x.day); },
    async point(day) { const r = await sb.from('snapshots').select('docs').eq('day', day).single(); if (r.error) throw r.error; return r.data.docs; }
  };
})();
