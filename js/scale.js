// Body composition from a smart scale's own export (Withings: a zip, or its weight.csv). The file is read on this device only.
const Scale = {
  async text(f) {
    const b = new Uint8Array(await f.arrayBuffer()); if (b[0] !== 0x50 || b[1] !== 0x4b) return new TextDecoder().decode(b);
    // Zip: walk the list of files at the end and unpack only weight.csv.
    const v = new DataView(b.buffer); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return '';
    for (let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); n-- > 0;) {
      const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
      if (/(^|\/)weight\.csv$/i.test(name)) { const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), d = b.slice(s, s + size); return how === 0 ? new TextDecoder().decode(d) : new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); }
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return '';
  },
  cells(t) {
    t = t.replace(/^\uFEFF/, ''); const h = t.split(/\r?\n/, 1)[0], sep = h.split(';').length > h.split(',').length ? ';' : ',', rows = []; let row = [], c = '', q = false;
    for (let i = 0; i <= t.length; i++) { const x = t[i]; if (q) { if (x === '"' && t[i + 1] === '"') { c += '"'; i++; } else if (x === '"' || x === undefined) q = false; else c += x; } else if (x === '"') q = true; else if (x === sep) { row.push(c); c = ''; } else if (x === '\n' || x === undefined) { row.push(c.replace(/\r$/, '')); if (row.some(y => y.trim())) rows.push(row); row = []; c = ''; } else c += x; }
    return rows;
  },
  // {days: {date: {weight, fat, musc}}}, body fat and muscle as % of that weigh-in or {why}. One weigh-in a day: the earliest, as it's the closest to a morning weight.
  read(t) {
    const [h, ...rows] = Scale.cells(t); if (!h) return { why: 'No weight.csv was found in that file.' };
    const at = re => h.findIndex(x => re.test(x.trim())), c = { d: at(/^date/i), weight: at(/^weight/i), fm: at(/^fat mass/i), muscle: at(/^muscle mass/i) }; if (c.d < 0 || c.weight < 0) return { why: 'That isn’t a Withings weight file. Choose weight.csv, or the whole zip from Withings.' };
    const unit = i => { const m = /\(([^)]*)\)/.exec(h[i] || ''), u = m ? m[1].trim().toLowerCase() : U.wUnit(); return /^kg/.test(u) ? 1 : /^lbs?/.test(u) ? 1 / 2.2046226 : null; };
    if ([c.weight, c.fm, c.muscle].some(i => i >= 0 && unit(i) === null)) return { why: 'That file isn’t in kg or lb. Change the weight unit in Withings, then export again.' };
    const val = (r, i) => { const v = i < 0 ? null : num(r[i] || ''); return v === null || Number.isNaN(v) ? null : v * unit(i); }, r2 = v => Math.round(v * 100) / 100, ok = (m, v) => v != null && v >= BODY[m].lo && v <= BODY[m].hi, days = {}, t0 = D.key();
    for (const r of rows.map(r => [String(r[c.d]).trim(), r]).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const k = r[0].slice(0, 10); if (!D.valid(k) || k > t0) continue; const w = val(r[1], c.weight), f = val(r[1], c.fm), m = val(r[1], c.muscle), o = days[k] || {};
      if (o.weight == null && ok('weight', w)) o.weight = r2(w); if (o.fat == null && w && f != null && ok('fat', f / w * 100)) o.fat = r2(f / w * 100); if (o.musc == null && w && m != null && ok('musc', m / w * 100)) o.musc = r2(m / w * 100);
      if (Object.keys(o).length) days[k] = o;
    }
    return Object.keys(days).length ? { days } : { why: rows.length ? 'No weigh-ins could be read from that file.' : 'That file has no weigh-ins in it.' };
  },
  async load(f) {
    let r; try { r = Scale.read(await Scale.text(f)); } catch { r = { why: 'That file can’t be read. If it’s a zip, open it in Files first, then choose weight.csv.' }; } if (r.why) return toast(r.why);
    // What you typed yourself stays. Only empty values are filled.
    const have = Store.days(), add = Object.entries(r.days).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([m]) => { const h = (have[k] || {}).body || {}; return h[m] == null && !(m === 'musc' && h.muscle != null); }))]).filter(([, v]) => Object.keys(v).length).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    if (!add.length) return toast('Nothing new in that file. Everything is already here.');
    const st = (Store.settings().profile || {}).start, late = st ? add.filter(([k]) => k >= st) : [], run = l => () => { for (const [k, v] of l) Store.patch('days/' + k, { body: { ...v, src: 'withings' } }); toast(`${l.length} ${l.length === 1 ? 'day' : 'days'} added`, () => { for (const [k, v] of l) { const was = ((have[k] || {}).body || {}).src ?? null; Store.patch('days/' + k, { body: { ...Object.fromEntries(Object.keys(v).map(m => [m, null])), src: was } }); } }); };
    const n = l => `${l.length} ${l.length === 1 ? 'day' : 'days'}`; ask('Add these weigh-ins?', `New values for ${n(add)}, from ${D.fmt(add[0][0], { day: 'numeric', month: 'long', year: 'numeric' })} to ${D.fmt(add[add.length - 1][0], { day: 'numeric', month: 'long', year: 'numeric' })}. Anything you typed yourself stays as it is.`, [[`Add all ${n(add)}`, run(add)], ...(late.length && late.length < add.length ? [[`Only since ${D.short(st)} (${n(late)})`, run(late), 'sec']] : [])]);
  },
  card: () => `<section class="card" data-k="scale"><h2>Bring in Withings data</h2><p>Adds weight, body fat and muscle mass from your Withings export. The file is read on this device, and only those numbers are saved to your private database.</p><label class="pri file">Choose Withings file<input id="wimp" type="file" accept=".csv,.zip,text/csv,application/zip"></label><details data-k="wsteps"><summary><b>How to get the file</b><span class="chev">${icon('down', 16)}</span></summary><p>In Safari, sign in at healthmate.withings.com. Tap your picture, then Settings, choose your name, then Download my data. Choose the downloaded zip here, or the weight.csv inside it.</p><p>You can add a newer file whenever you like. Days you already have aren’t added twice.</p></details><p class="mut">This isn’t a live connection. You can also type body fat and muscle mass in the log above.</p></section>`
};
document.addEventListener('change', e => { if (e.target.id === 'wimp') { if (e.target.files[0]) Scale.load(e.target.files[0]); e.target.value = ''; } });
