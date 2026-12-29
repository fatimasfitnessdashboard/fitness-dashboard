// Progress photos. Kept on this device and in the private "photos" folder of your own Supabase project.
const POSES = { front: 'Front', side: 'Side', back: 'Back' };
const P = {
  all(days) { return Object.keys(days).sort().flatMap(k => entries(days[k].photos).map(([id, v]) => ({ k, id, ...v }))).sort((a, b) => (a.k === b.k ? (a.t || 0) - (b.t || 0) : a.k < b.k ? -1 : 1)); },
  // Photos are resized and re-saved before storing, which also removes the location and camera details inside them.
  async shrink(blob, max, q) {
    const u = URL.createObjectURL(blob), im = new Image();
    try { await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(Error('image')); im.src = u; }); const z = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * z)); c.height = Math.max(1, Math.round(im.naturalHeight * z)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (!b) throw Error('image'); const a = await b.arrayBuffer(); c.width = c.height = 0; return a; } finally { URL.revokeObjectURL(u); }
  },
  async pack(blob) { return { full: await this.shrink(blob, 1600, .86), thumb: await this.shrink(blob, 420, .8) }; },
  img(id, size, alt) { return `<img data-ph="${id}|${size}" alt="${esc(alt)}">`; },
  // Fill in pictures after drawing. Ones from the other device are fetched the first time they are needed.
  fill() { document.querySelectorAll('img[data-ph]').forEach(async e => { const a = e.dataset.ph; if (e.shown === a) return; e.shown = a; e.classList.remove('none'); const [id, size] = a.split('|'), u = await Cloud.photos.url(id, size).catch(() => null); if (e.dataset.ph !== a) return; if (u) e.src = u; else { e.removeAttribute('src'); e.classList.add('none'); e.shown = null; } }); },
  cap: p => `${D.fmt(p.k, { day: 'numeric', month: 'short', year: 'numeric' })}, ${(POSES[p.pose] || 'Front').toLowerCase()}`,
  card(days) {
    const l = this.all(days), pose = S.pose || (l.length ? l[l.length - 1].pose : 'front'), m = l.filter(p => p.pose === pose), a = m.find(p => p.id === S.cmpA) || m[0], b = m.find(p => p.id === S.cmpB) || m[m.length - 1];
    const pick = (id, v) => `<label class="box"><span class="sr">${id === 'cmpA' ? 'Before' : 'After'}</span><select id="${id}">${m.map(p => `<option value="${p.id}" ${p.id === v.id ? 'selected' : ''}>${esc(D.fmt(p.k, { day: 'numeric', month: 'short', year: 'numeric' }))}</option>`).join('')}</select></label>`;
    return `<section class="card wide" data-k="photos"><h2>Progress photos</h2><div class="shots"><label class="shot add"><span>${icon('camera', 26)}</span><b>Add photo</b><input id="phnew" type="file" accept="image/*"></label>${l.slice().reverse().map(p => `<button type="button" class="shot" data-k="${p.id}" data-act="photo" data-arg="${p.id}" aria-label="Photo, ${esc(this.cap(p))}">${this.img(p.id, 'thumb', '')}<b>${esc(D.short(p.k))}</b></button>`).join('')}</div>
      ${l.length > 1 ? `<div class="seg" role="group" aria-label="Pose to compare">${Object.entries(POSES).map(([k, n]) => btn('pose', n, { arg: k, cls: k === pose ? 'on' : '', extra: `aria-pressed="${k === pose}"` })).join('')}</div>${m.length > 1 ? `<div class="two-f">${pick('cmpA', a)}${pick('cmpB', b)}</div><div class="cmp">${this.img(a.id, 'full', 'Before, ' + this.cap(a))}${this.img(b.id, 'full', 'After, ' + this.cap(b))}</div>` : `<p class="mut">Add two ${POSES[pose].toLowerCase()} photos on different days to compare them.</p>`}` : '<p class="mut">Use the same light and pose each time, about every 4 weeks. Photos stay on your devices and in your private storage in Frankfurt.</p>'}
      ${l.length ? btn('zip', 'Export all photos', { cls: 'sec' }) : ''}</section>`;
  },
  sheet(id) {
    const p = this.all(Store.days()).find(x => x.id === id); if (!p) return '';
    return `<div class="sh" data-k="sh-ph"><div class="shh"><span class="ti"><b>Progress photo</b><span>${esc(this.cap(p))}</span></span>${btn('closeSheet', icon('x', 20), { cls: 'ib', label: 'Close' })}</div><div class="big1">${this.img(p.id, 'full', this.cap(p))}</div>
      <div class="seg" role="group" aria-label="Pose">${Object.entries(POSES).map(([k, n]) => btn('setPose', n, { arg: `${id}|${k}`, cls: k === p.pose ? 'on' : '', extra: `aria-pressed="${k === p.pose}"` })).join('')}</div>
      <label class="fld"><span>Date taken</span><span class="box"><input id="phdate" type="date" max="${D.key()}" value="${p.k}" data-ph-id="${id}"></span></label><div class="chips">${btn('savePhoto', 'Save a copy', { cls: 'sec', arg: id })}${btn('delPhoto', 'Delete', { cls: 'sec', arg: id })}</div></div>`;
  },
  async add(file) {
    let k; try { k = await this.pack(file); } catch { return toast('That file isn’t a photo this device can open.'); }
    const id = uid(), d = S.date > D.key() ? D.key() : S.date;
    try { await Cloud.photos.put(id, k); } catch { return toast('There isn’t enough free space on this device to add the photo.'); }
    Store.setDay(d, 'photos.' + id, { pose: S.pose || 'front', t: Date.now() }); S.cmpB = null; ACT.open('ph|' + id); toast('Photo added');
  }
};
// A plain zip file, without compression (photos are already compressed).
function zip(files) {
  const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; }), crc = b => { let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const out = [], dir = []; let at = 0;
  for (const { name, data } of files) {
    const n = new TextEncoder().encode(name), b = new Uint8Array(data), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), s = crc(b);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(12, 33, true); h.setUint32(14, s, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, n.length, true);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(14, 33, true); c.setUint32(16, s, true); c.setUint32(20, b.length, true); c.setUint32(24, b.length, true); c.setUint16(28, n.length, true); c.setUint32(42, at, true);
    out.push(h, n, b); dir.push(c, n); at += 30 + n.length + b.length;
  }
  const size = dir.reduce((t, x) => t + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...out, ...dir, e], { type: 'application/zip' });
}
// Saving needs a fresh tap once the file is ready, or iOS blocks the share sheet.
function handOver(title, text, filename, data, after) {
  ask(title, text, [['Save file', async () => { try { await S.downloads.save({ filename, data }); if (after) after(); toast('Saved'); } catch (e) { toast(e && e.code === 'declined' ? 'Cancelled' : 'That didn’t work. Please try again.'); } }]]);
}
async function gather(l) {
  const got = [], miss = []; let i = 0;
  for (const p of l) { toast(`Getting photo ${++i} of ${l.length}`); const b = await Cloud.photos.data(p.id).catch(() => null); b ? got.push({ ...p, data: b }) : miss.push(p); }
  return { got, miss };
}
const missTxt = m => (m.length ? ` ${m.length} ${m.length === 1 ? 'photo isn’t' : 'photos aren’t'} on this device and couldn’t be fetched, so ${m.length === 1 ? 'it is' : 'they are'} not included. Connect to the internet and try again to include everything.` : '');
const b64 = buf => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(new Blob([buf])); });
Object.assign(ACT, {
  photo(id) { ACT.open('ph|' + id); }, pose(k) { S.pose = k; S.cmpA = S.cmpB = null; draw(); },
  setPose(a) { const [id, k] = a.split('|'), p = P.all(Store.days()).find(x => x.id === id); Store.setDay(p.k, `photos.${id}.pose`, k); S.pose = k; },
  async savePhoto(id) { const p = P.all(Store.days()).find(x => x.id === id), b = await Cloud.photos.data(id).catch(() => null); if (!b) return toast('This photo isn’t on this device yet. Connect to the internet and try again.'); handOver('Save this photo?', 'Choose Save Image or Save to Files on the next screen.', `progress-${p.k}-${p.pose}.jpg`, new Blob([b], { type: 'image/jpeg' })); },
  delPhoto(id) { const p = P.all(Store.days()).find(x => x.id === id), { k, id: _, ...v } = p; ACT.closeSheet(); Store.setDay(k, 'photos.' + id, null); Cloud.photos.drop(id); toast('Photo deleted', () => { Cloud.photos.undrop(id); Store.setDay(k, 'photos.' + id, v); }); },
  async zip() { const { got, miss } = await gather(P.all(Store.days())); if (!got.length) return toast('No photos could be fetched. Connect to the internet and try again.'); handOver('Your photos are ready', `${got.length} ${got.length === 1 ? 'photo' : 'photos'} in one zip file.${missTxt(miss)}`, `progress-photos-${D.key()}.zip`, zip(got.map((p, i) => ({ name: `${p.k}-${p.pose || 'front'}-${i + 1}.jpg`, data: p.data })))); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.id === 'phnew') { const f = t.files[0]; t.value = ''; if (f) P.add(f); }
  if (t.id === 'cmpA' || t.id === 'cmpB') { S[t.id] = t.value; draw(); }
  if (t.id === 'phdate' && D.valid(t.value) && t.value <= D.key()) { const id = t.dataset.phId, p = P.all(Store.days()).find(x => x.id === id); if (!p || p.k === t.value) return; const { k, id: _, ...v } = p; Store.setDay(t.value, 'photos.' + id, v); Store.setDay(k, 'photos.' + id, null); toast('Date changed'); }
});
