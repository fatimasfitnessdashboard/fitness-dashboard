// Skincare: its own page, its own records (skin/products, skin/plan, skin/intro, skin/about, skin/log-YYYY-MM).
// Nothing here reads or writes the fitness records, and nothing on the other pages reads these.
ICON.skin = '<path d="M9.500 9.500h5a3 3 0 0 1 3 3V20h-11v-7.500a3 3 0 0 1 3-3zM10.500 9.500V7h3v2.500M12 7V4M9.500 4H14M6.500 14.500h11"/>';
const SKCAT = { cleanser: ['Cleanser', 10], toner: ['Toner', 20], mist: ['Mist', 25], serum: ['Serum', 30], active: ['Active or treatment', 40], spot: ['Spot treatment', 45], eye: ['Eye care', 50], moist: ['Moisturiser', 60], barrier: ['Barrier support', 65], lip: ['Lip care', 70], sun: ['Sunscreen', 90], other: ['Other', 55] };
const SKST = { using: ['Currently using', 'on'], intro: ['Introducing', 'on'], finishing: ['Finishing', 'on'], rebuy: ['Repurchased', 'on'], waiting: ['Bought, not started', 'wait'], unsure: ['Usage to confirm', 'wait'], paused: ['Paused', 'wait'], idea: ['Considering', 'idea'], past: ['Considered before', 'idea'], finished: ['Finished', 'old'], stopped: ['Discontinued', 'old'] };
const SKGR = { on: 'Current lineup', wait: 'Not in use right now', idea: 'Considering, not bought', old: 'Archive' };
const SKFR = ['Every day', 'Twice a day', 'Every other day', '3 times a week', 'Twice a week', 'Once a week', 'Every 3 days', 'As needed'];
const SLOT = { am: 'Morning', pm: 'Evening' };
// Ingredient groups, recognised by name in a pasted ingredient list. [name, pattern]
const SKACT = {
  tret: ['Tretinoin', /tretinoin|^retinoic acid/i], adap: ['Adapalene', /adapalene/i], retinoid: ['Retinol or another retinoid', /^(?!.*tretinoin).*(retinol|retinal\b|retinaldehyde|retinyl|pinacolone retinoate|tazarotene)/i],
  bak: ['Bakuchiol', /bakuchiol/i], aza: ['Azelaic acid', /azelaic|azeloyl/i], aha: ['AHA (glycolic, lactic, mandelic)', /^(glycolic|lactic|mandelic) acid$/i], bha: ['Salicylic acid (BHA)', /salicylic acid|betaine salicylate/i], pha: ['PHA (gluconolactone, lactobionic)', /gluconolactone|lactobionic/i],
  bpo: ['Benzoyl peroxide', /benzoyl peroxide/i], vitc: ['Vitamin C', /^(l-)?ascorbic acid|ascorbyl (glucoside|tetra|phosph)|ethyl ascorbic/i], nia: ['Niacinamide', /niacinamide|nicotinamide/i], pep: ['Peptides', /peptide/i], ha: ['Hyaluronic acid', /hyaluron/i],
  cer: ['Ceramides', /ceramide/i], cica: ['Centella', /centella|madecass|asiatic/i], pan: ['Panthenol', /^panthenol/i], vin: ['Grapevine extract (viniferine)', /grapevine shoot|viniferine/i]
};
const SKSRC = { gx: ['GoodRx on tretinoin interactions', 'https://www.goodrx.com/tretinoin/interactions'], dm: ['US tretinoin label, DailyMed', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4af7484c-53e8-4ccb-a387-f20efb7a0bea'], pm: ['Stability study, PubMed 9990414', 'https://pubmed.ncbi.nlm.nih.gov/9990414/'], bs: ['British Skin Foundation', 'https://www.britishskinfoundation.org.uk/resources/which-pharmaceutical-skincare-you-shouldnt-mix-and-why'], to: ['Azelaic acid 10% maker’s guidance', 'https://theordinary.com/en-us/azelaic-acid-suspension-10-exfoliator-100407.html'], az: ['Azelaic acid combination studies, PubMed 10898830', 'https://pubmed.ncbi.nlm.nih.gov/10898830/'] };
const SKLV = { no: 'Usually advised against', care: 'Precaution: may irritate', ok: 'Generally fine' };
// [group, group, level, why, source]. Only what a source supports. Anything not listed is reported as not covered, never as safe.
const SKRULE = (() => {
  const l = [
    ['tret', 'retinoid', 'no', 'Both are retinoids. Guidance is to avoid other retinoids while using tretinoin, because the irritation adds up.', 'gx'],
    ['tret', 'adap', 'no', 'Both are retinoids. Guidance is to avoid using them together.', 'gx'],
    ['tret', 'bpo', 'no', 'Benzoyl peroxide with light broke down tretinoin in a lab study. Some newer prescription formulas are made to avoid this, so ask your prescriber.', 'pm'],
    ['retinoid', 'bpo', 'no', 'Benzoyl peroxide may weaken retinol, and the two together dry and irritate. If you use both, the advice is one in the morning and one at night.', 'bs'],
    ['vitc', 'bpo', 'no', 'Benzoyl peroxide breaks down vitamin C, so it stops working.', 'bs'],
    ['tret', 'bha', 'care', 'The tretinoin label advises particular caution with salicylic acid, because it adds dryness and irritation.', 'dm'],
    ['tret', 'aha', 'care', 'Exfoliating acids add to the dryness tretinoin causes.', 'gx'], ['tret', 'pha', 'care', 'PHAs are gentler acids, but they still exfoliate. This is a precaution based on advice for other acids.', 'gx'],
    ['tret', 'aza', 'care', 'Not an incompatibility: the two have been studied together for acne. Both can sting or dry the skin, especially early on.', 'az'],
    ['tret', 'vitc', 'care', 'Advice for retinol is to use vitamin C in the morning and the retinoid at night, to limit irritation.', 'bs'],
    ['retinoid', 'aha', 'care', 'Not an incompatibility, but likely to irritate, especially when a retinoid is new.', 'bs'], ['retinoid', 'bha', 'care', 'Not an incompatibility, but two drying ingredients in one routine can irritate. Based on general advice about exfoliants with retinoids.', 'bs'], ['retinoid', 'pha', 'care', 'Not an incompatibility. PHAs are gentler acids, but advice is to go easy on exfoliants with a retinoid.', 'bs'],
    ['retinoid', 'aza', 'care', 'One maker of 10% azelaic acid advises against using it with retinoids. That is a precaution against irritation, not an established incompatibility.', 'to'], ['retinoid', 'vitc', 'care', 'Can cause redness together. The usual advice is vitamin C in the morning and the retinoid at night.', 'bs'],
    ['aza', 'aha', 'care', 'Two acids together can irritate. The azelaic acid maker advises against direct acids in the same routine.', 'to'], ['aza', 'bha', 'care', 'Two acids together can irritate. The azelaic acid maker advises against direct acids in the same routine.', 'to'], ['aza', 'pha', 'care', 'The azelaic acid maker advises against direct acids in the same routine. PHAs are among the gentler ones.', 'to'],
    ['aza', 'vitc', 'care', 'The azelaic acid maker advises against direct vitamin C in the same routine. This is that maker’s precaution.', 'to'], ['aza', 'pep', 'care', 'The azelaic acid maker advises against peptides in the same routine. This is that maker’s precaution, not an established incompatibility.', 'to'],
    ['aha', 'bha', 'care', 'Two exfoliating acids in one routine can over-exfoliate.', 'bs'], ['aha', 'pha', 'care', 'Two exfoliating acids in one routine can over-exfoliate.', 'bs'], ['bha', 'pha', 'care', 'Two exfoliating acids in one routine can over-exfoliate.', 'bs'], ['aha', 'vitc', 'care', 'Together they can cause dryness and flaking.', 'bs'],
    ['aza', 'nia', 'ok', 'No common concern.'], ['retinoid', 'nia', 'ok', 'Commonly used together.'], ['tret', 'nia', 'ok', 'Commonly used together.'], ['retinoid', 'bak', 'ok', 'No known incompatibility. They have a similar purpose.']
  ], m = {}; for (const [a, b, lv, t, s] of l) m[a + b] = m[b + a] = { a, b, lv, t, s };
  for (const a in SKACT) for (const b of ['ha', 'cer', 'pan']) if (!m[a + b]) m[a + b] = m[b + a] = { a, b, lv: 'ok', t: 'A hydrating or barrier ingredient that sits well with most others.' };
  return m;
})();

const SK = {
  d: {}, db: null,
  connect(db) {
    SK.db = db; const w = self.describe;
    if (w && !w.sk) { self.describe = c => (c.path.startsWith('skin/') ? SK.describe(c) : w(c)); self.describe.sk = 1; }
    db.collection('skin').onSnapshot(q => { SK.d = Object.fromEntries(q.docs.map(x => [x.id, x.data()])); draw(); }, () => {});
  },
  patch(doc, o) { return SK.db && SK.db.patch ? SK.db.patch('skin/' + doc, o).catch(() => toast('That didn’t save. Please try again.')) : null; },
  set: (doc, path, v) => SK.patch(doc, nest(path, v)),
  describe(c) {
    const f = c.field, l = f[f.length - 1], p = SK.p(f[1]), v = x => (x === null || x === undefined ? 'nothing' : SKST[x] ? SKST[x][0] : SKCAT[x] ? SKCAT[x][0] : (SK.p(x) || {}).name || String(x).slice(0, 80)), n = { start: 'start date', left: 'amount left', freq: 'frequency', ingr: 'ingredients', st: 'status', cat: 'category', p: 'product', o: 'order', on: 'date' }[l] || l;
    return { title: `Skincare, ${c.path === 'skin/products' && p ? p.name + ', ' : ''}${n}`, kept: v(c.kept), other: v(c.other) };
  },
  // Products
  p: id => { const v = ((SK.d.products || {}).p || {})[id]; return v && !blank(v) ? { id, ...v } : null; },
  all: () => entries((SK.d.products || {}).p).filter(([, v]) => v.name && !v.gone).map(([id, v]) => ({ id, ...v })).sort((a, b) => SK.rank(a) - SK.rank(b) || String(a.name).localeCompare(b.name)),
  rank: p => (SKCAT[p.cat] || SKCAT.other)[1], gr: p => (SKST[p.st] || SKST.unsure)[1], on: p => !!p && !p.gone && SK.gr(p) === 'on',
  full: p => (p.brand ? p.brand + ' ' : '') + p.name,
  // Key ingredients: what the list shows, plus or minus what was set by hand. 'main', 'minor' (small or unknown amount) or 'off'.
  acts(p) {
    const o = {}; for (const t of String(p.ingr || '').split(/[,\n;]+/).map(x => x.trim()).filter(x => x && !/copolymer|crosspolymer/i.test(x) || /hyaluron/i.test(x))) for (const k in SKACT) if (SKACT[k][1].test(t.replace(/\s*[\d.]+\s*%.*$/, ''))) o[k] = 'main';
    for (const [k, v] of entries(p.act)) if (SKACT[k]) o[k] = v; for (const k in o) if (o[k] === 'off') delete o[k]; return o;
  },
  pair(a, b) {
    if (a.cat === 'cleanser' || b.cat === 'cleanser') return []; const A = SK.acts(a), B = SK.acts(b), out = [], seen = new Set();
    for (const x in A) for (const y in B) { const r = SKRULE[x + y]; if (r && A[x] === 'main' && B[y] === 'main' && !seen.has(r)) { seen.add(r); out.push({ ...r, x, y }); } }
    return out.sort((q, w) => 'no care ok'.indexOf(q.lv) - 'no care ok'.indexOf(w.lv));
  },
  issues(ps) { const o = []; ps.forEach((a, i) => ps.slice(i + 1).forEach(b => { if (a.id !== b.id) for (const r of SK.pair(a, b)) if (r.lv !== 'ok') o.push({ a, b, r }); })); return o; },
  // The weekly plan, by weekday (0 = Monday)
  steps: (slot, w) => entries((((SK.d.plan || {})[slot] || {})[w] || {}).s).filter(([, v]) => v.p || v.pick).map(([key, v]) => ({ key, ...v })).sort((a, b) => (a.o || 0) - (b.o || 0)),
  name: (slot, w) => (((SK.d.plan || {})[slot] || {})[w] || {}).name || '',
  days: (slot, pid) => [0, 1, 2, 3, 4, 5, 6].filter(w => SK.steps(slot, w).some(x => x.p === pid)),
  slotIn(slot, w, p) { const l = SK.steps(slot, w), r = SK.rank(p), rk = x => (x.pick ? 60 : SK.rank(SK.p(x.p) || {})), i = l.findIndex(x => rk(x) > r); return i < 0 ? (l.length ? l[l.length - 1].o + 10 : 10) : i === 0 ? l[0].o - 5 : (l[i - 1].o + l[i].o) / 2; },
  put(slot, w, pid) { return SK.set('plan', `${slot}.${w}.s.${uid()}`, { p: pid, o: SK.slotIn(slot, w, SK.p(pid)) }); },
  // One day: the plan with that day's changes, or what was recorded once it was marked done.
  rec: (k, slot) => ((((SK.d['log-' + k.slice(0, 7)] || {})[k.slice(8)]) || {})[slot]) || {},
  setRec: (k, slot, o) => SK.patch('log-' + k.slice(0, 7), { [k.slice(8)]: { [slot]: o } }),
  day(k, slot) {
    const r = SK.rec(k, slot), done = !!r.done, w = D.dow(k);
    if (done) return { done, l: entries(r.u).map(([key, v]) => ({ key, ...v, use: true })).sort((a, b) => (a.o || 0) - (b.o || 0)) };
    const x = Object.fromEntries(entries(r.x)), l = SK.steps(slot, w).map(s => ({ ...s, ...(x[s.key] || {}), was: s.p }));
    for (const key in x) if (x[key].add) l.push({ key, ...x[key] });
    return { done, l: l.map(s => ({ ...s, use: !s.off && SK.on(SK.p(s.p)) })).sort((a, b) => (a.o || 0) - (b.o || 0)) };
  },
  used(pid) { const o = []; for (const n in SK.d) if (n.startsWith('log-')) for (const [dd, v] of entries(SK.d[n])) for (const s of ['am', 'pm']) if (v[s] && v[s].done && entries(v[s].u).some(([, u]) => u.p === pid)) o.push({ k: `${n.slice(4)}-${dd}`, s }); return o.sort((a, b) => (b.k + b.s).localeCompare(a.k + a.s)); },
  ago(k) { const n = D.diff(k, D.key()); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 30 ? `${n} days ago` : D.fmt(k, { day: 'numeric', month: 'short', year: 'numeric' }); },
  span(n) { return n < 0 ? 'Not yet' : n < 14 ? `${n + 1} ${n ? 'days' : 'day'}` : n < 70 ? `${Math.floor(n / 7)} weeks` : `${Math.floor(n / 30.4)} months`; },
  intros: () => entries((SK.d.intro || {}).i).map(([id, v]) => ({ id, ...v })).filter(v => v.p && SK.p(v.p)).sort((a, b) => String(a.on || '9').localeCompare(b.on || '9')),
  at: () => S.skd || D.key()
};
{ // The backup file also carries skincare. A backup without it leaves skincare alone.
  const c = Store.connect, b = Store.backup, r = Store.restore;
  Store.connect = (db, e) => { c(db, e); SK.connect(db); };
  Store.backup = () => { const o = b(), s = {}; for (const n in SK.d) if (!blank(SK.d[n])) s[n] = Store.strip(SK.d[n]); if (Object.keys(s).length) o.skin = s; return o; };
  Store.restore = (o, all) => {
    r(o, all); if (!isObj(o.skin)) return;
    for (const n in o.skin) if (/^[a-z0-9-]{1,40}$/.test(n) && isObj(o.skin[n]) && JSON.stringify(o.skin[n]) !== JSON.stringify(Store.strip(SK.d[n] || {}))) SK.patch(n, all || !n.startsWith('log-') ? { $del: 1, ...o.skin[n] } : o.skin[n]);
    if (all) for (const n in SK.d) if (!o.skin[n]) SK.patch(n, { $del: 1 });
  };
}

const skf = (doc, path, val, label, { type = 'text', opts, ph = '', cls = '', unit = '', max = 200 } = {}) => {
  const a = `data-sf="${doc}|${path}|${type}" aria-label="${esc(label)}"`;
  return `<label class="fld ${cls}"><span>${label}</span>${type === 'area' ? `<textarea ${a} rows="3" maxlength="6000" placeholder="${esc(ph)}">${esc(val || '')}</textarea>` : `<span class="box">${opts ? `<select ${a}>${opts.map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : `<input ${a} type="${type === 'date' ? 'date' : 'text'}" ${type === 'num' ? 'inputmode="numeric"' : ''} maxlength="${max}" autocomplete="off" value="${esc(val ?? '')}" placeholder="${esc(ph)}">`}${unit ? `<em>${unit}</em>` : ''}</span>`}</label>`;
};
const skw = (act, arg, on, dis) => `<div class="skw">${DAYS.map((n, i) => btn(act, n[0], { arg: `${arg}|${i}`, cls: on.includes(i) ? 'on' : '', label: `${n}${on.includes(i) ? ', on' : ''}`, extra: `aria-pressed="${on.includes(i)}"`, dis })).join('')}</div>`;
const skn = l => l.map(({ a, b, r }) => `<div class="skn ${r.lv}"><b>${SKLV[r.lv]}</b><span>${esc(a.name)} with ${esc(b.name)}</span><p>${esc(r.t)}${r.s ? ` <a href="${SKSRC[r.s][1]}" target="_blank" rel="noopener noreferrer">${esc(SKSRC[r.s][0])}</a>` : ''}</p></div>`).join('');

const SKIN = {
  html() {
    const t = S.skt || 'plan', none = !SK.all().length;
    return `<div class="seg" role="group" aria-label="Skincare">${[['plan', 'Routine'], ['lib', 'Products'], ['cal', 'Calendar'], ['chk', 'Checks']].map(([k, n]) => btn('skTab', n, { arg: k, cls: t === k ? 'on' : '', extra: `aria-pressed="${t === k}"` })).join('')}</div>${none ? this.first() : t === 'lib' ? this.lib() : t === 'cal' ? this.cal() : t === 'chk' ? this.chk() : this.plan()}`;
  },
  first: () => `<section class="card" data-k="skfirst"><h2>Add your skincare</h2><p>Load your private skincare file once, on either device. It syncs to the other one, and nothing in the rest of your dashboard changes.</p><label class="pri file">Load skincare file<input id="skimp" type="file" accept=".json,.txt,application/json,text/plain"></label>${btn('skAdd', 'Add products by hand', { cls: 'sec' })}</section>`,
  // --- Routine
  plan() {
    const k = SK.at(), t = D.key(), wk = D.week(k), due = SK.intros().filter(x => x.on === k && !x.done), e = S.ske || 'pm';
    const top = `<section class="card gtop" data-k="sktop"><div class="hd2">${btn('skDay', icon('left', 20), { cls: 'ib', arg: D.add(k, -7), label: 'Week before' })}<div class="gt"><h2>${wk[0] === D.monday(t) ? 'This week' : G.span(wk[0])}</h2><span class="mut">${esc(D.long(k))}</span></div>${btn('skDay', icon('right', 20), { cls: 'ib', arg: D.add(k, 7), label: 'Week after' })}</div>
      <div class="skd">${wk.map((x, i) => { const a = SK.rec(x, 'am').done, p = SK.rec(x, 'pm').done; return btn('skDay', `<small>${DAYS[i].slice(0, 3)}</small><b>${+x.slice(8)}</b><span><i class="${a ? 'on' : ''}"></i><i class="${p ? 'on' : ''}"></i></span>`, { arg: x, cls: (x === k ? 'sel' : '') + (x === t ? ' tdy' : ''), label: `${D.long(x)}. Morning ${a ? 'done' : 'not marked'}, evening ${p ? 'done' : 'not marked'}`, extra: `aria-pressed="${x === k}"` }); }).join('')}</div></section>`;
    return `${top}${due.map(x => `<div class="note nud" data-k="due${x.id}"><span>Planned for this day: introduce ${esc(SK.p(x.p).name)}.</span>${btn('skOpen', 'Open', { cls: 'sec', arg: 'in|' + x.id })}</div>`).join('')}
      <div class="grid">${this.slot(k, 'am')}${this.slot(k, 'pm')}</div>
      <section class="card" data-k="skweek"><div class="hd2"><h2>Every week</h2><span class="sp"></span></div><div class="seg" role="group" aria-label="Which routine">${Object.entries(SLOT).map(([s, n]) => btn('skSlot', n, { arg: s, cls: e === s ? 'on' : '', extra: `aria-pressed="${e === s}"` })).join('')}</div>
      <div class="recs">${DAYS.map((n, w) => { const l = SK.steps(e, w), nm = SK.name(e, w); return `<div class="rec" data-k="w${w}"><button type="button" class="open" data-act="skOpen" data-arg="plan|${e}|${w}"><span class="dn">${n.slice(0, 3)}</span><span class="ti">${nm ? `<b>${esc(nm)}</b>` : ''}<span>${l.length ? esc(l.map(x => (x.pick ? 'Moisturiser of choice' : (SK.p(x.p) || { name: 'Removed product' }).name)).join(', ')) : 'Nothing planned'}</span></span><span class="chev r">${icon('right', 16)}</span></button></div>`; }).join('')}</div><p class="mut">Tap a day to change it. Days you’ve already marked done keep what you used.</p></section>`;
  },
  slot(k, slot) {
    const q = SK.day(k, slot), fut = k > D.key(), w = D.dow(k), nm = SK.name(slot, w), use = q.l.filter(x => x.use), is = SK.issues(use.map(x => SK.p(x.p)).filter(Boolean)), low = SLOT[slot].toLowerCase();
    const row = (x, i) => { const p = SK.p(x.p), ch = x.pick && !p, off = !x.use && !ch; return `<div class="rec skr ${off ? 'off' : ''}" data-k="${slot}-${x.key}"><button type="button" class="open" data-act="skOpen" data-arg="${ch ? `pick|day|${slot}|${x.key}` : `st|${slot}|${x.key}`}"><span class="num">${i + 1}</span><span class="ti"><b>${esc(ch ? x.l || 'Moisturiser' : p ? p.name || 'Removed product' : 'Removed product')}</b><span>${ch ? 'Choose from your products' : x.off ? 'Skipped this day' : p ? esc((SKCAT[p.cat] || SKCAT.other)[0]) + (q.done ? '' : SK.on(p) ? (p.st === 'using' || p.st === 'rebuy' ? '' : `, ${SKST[p.st][0].toLowerCase()}`) : `. ${(SKST[p.st] || SKST.unsure)[0]}, not counted`) : ''}</span></span>${ch ? `<span class="tag">Choose</span>` : `<span class="chev r">${icon('right', 16)}</span>`}</button></div>`; };
    return `<section class="card" data-k="sk-${slot}"><div class="hd2"><div class="gt l"><h2>${SLOT[slot]}</h2>${nm ? `<span class="mut">${esc(nm)}</span>` : ''}</div><span class="sp"></span>${btn('skOpen', 'Edit', { cls: 'sec sm', arg: `plan|${slot}|${w}`, label: `Edit every ${DAYS[w]} ${low}` })}</div>
      ${q.l.length ? `<div class="recs">${q.l.map(row).join('')}</div>` : `<p class="mut">Nothing planned. Tap Edit to add products.</p>`}
      ${is.length ? `<details class="skq" data-k="q${slot}"><summary><b>${is.some(x => x.r.lv === 'no') ? 'Check this combination' : 'Worth knowing about this combination'}</b><span class="chev">${icon('down', 16)}</span></summary>${skn(is)}</details>` : ''}
      ${fut ? '<p class="mut">Coming up. You can mark it done on the day.</p>' : btn('skDone', q.done ? icon('check', 16) + 'Done' : `Mark ${low} as done`, { cls: q.done ? 'sec' : 'pri', arg: `${k}|${slot}`, dis: !q.done && !use.length, extra: `aria-pressed="${q.done}"` })}
      ${btn('skOpen', icon('plus', 16) + 'Add a product for this day only', { cls: 'pill skp', arg: `pick|add|${slot}|` })}</section>`;
  },
  // --- Products
  lib() {
    const l = SK.all(), a = SK.d.about || {}, ask = l.filter(p => p.ask), row = p => `<div class="rec" data-k="p-${p.id}"><button type="button" class="open" data-act="skOpen" data-arg="p|${p.id}"><span class="ti"><b>${esc(SK.full(p))}</b><span>${esc((SKCAT[p.cat] || SKCAT.other)[0])}${p.left != null ? `, about ${p.left}% left` : ''}${p.ask ? ', details to confirm' : ''}</span></span>${p.st === 'using' ? '' : `<span class="tag">${(SKST[p.st] || SKST.unsure)[0]}</span>`}<span class="chev r">${icon('right', 16)}</span></button></div>`;
    return `${btn('skAdd', icon('plus', 18) + 'Add a product', { cls: 'pri' })}${Object.entries(SKGR).map(([g, n]) => { const x = l.filter(p => SK.gr(p) === g); if (!x.length) return ''; const in_ = `<div class="recs">${x.map(row).join('')}</div>`; return g === 'old' ? `<details class="card" data-k="g-${g}"><summary><h2>${n}</h2><span class="mut">${x.length}</span><span class="chev">${icon('down', 18)}</span></summary>${in_}</details>` : `<section class="card" data-k="g-${g}"><div class="hd2"><h2>${n}</h2><span class="sp"></span><span class="mut">${x.length}</span></div>${in_}</section>`; }).join('')}
      <details class="card" data-k="about"><summary><h2>Skin notes</h2><span class="chev">${icon('down', 18)}</span></summary><div class="keep">${skf('about', 'type', a.type, 'Your skin', { type: 'area' })}${skf('about', 'spots', a.spots, 'Where breakouts happen', { type: 'area' })}${skf('about', 'goals', a.goals, 'Goals', { type: 'area' })}${skf('about', 'sens', a.sens, 'Products that didn’t suit you', { type: 'area' })}<p class="mut">These are past product sensitivities, not confirmed ingredient allergies, so they aren’t used in the checks.</p></div></details>
      <label class="sec file" data-k="skup">Load a skincare update file<input id="skimp" type="file" accept=".json,.txt,application/json,text/plain"></label>`;
  },
  // --- Calendar
  cal() {
    const t = D.key(), m = S.skm || SK.at().slice(0, 7), first = m + '-01', st = D.monday(first), next = D.add(first, 32).slice(0, 7), prev = D.add(first, -1).slice(0, 7), n = Math.ceil((D.diff(st, next + '-01')) / 7) * 7, inn = SK.intros(), l = Array.from({ length: n }, (_, i) => D.add(st, i));
    return `<section class="card" data-k="skcal"><div class="hd2 calh">${btn('skMonth', icon('left', 20), { cls: 'ib', arg: prev, label: 'Month before' })}<b class="gt sp">${esc(D.fmt(first, { month: 'long', year: 'numeric' }))}</b>${btn('skMonth', icon('right', 20), { cls: 'ib', arg: next, label: 'Month after' })}</div>
      <div class="skd cal">${DAYS.map(d => `<small>${d[0]}</small>`).join('')}${l.map(k => { if (k.slice(0, 7) !== m) return '<span></span>'; const a = SK.rec(k, 'am').done, p = SK.rec(k, 'pm').done, i = inn.some(x => x.on === k && !x.done), s = inn.some(x => x.done === k); return btn('skGo', `<b>${+k.slice(8)}</b><span><i class="${a ? 'on' : ''}"></i><i class="${p ? 'on' : ''}"></i></span>`, { arg: k, cls: (i ? 'pl ' : s ? 'st ' : '') + (k === t ? 'tdy' : ''), label: `${D.long(k)}${i ? ', planned introduction' : ''}${s ? ', product started' : ''}` }); }).join('')}</div>
      <div class="leg"><span><i class="dn2"></i>Morning, evening done</span><span><i class="r"></i>Planned introduction</span><span><i class="s"></i>Started</span></div></section>
      <section class="card" data-k="skin"><div class="hd2"><h2>Planned introductions</h2><span class="sp"></span></div><p class="mut">A plan only. Nothing joins your routine until you add it yourself.</p>${inn.length ? `<div class="recs">${inn.map(x => `<div class="rec" data-k="i-${x.id}"><button type="button" class="open" data-act="skOpen" data-arg="in|${x.id}"><span class="ti"><b>${esc(SK.full(SK.p(x.p)))}</b><span>${x.done ? `Started ${esc(D.short(x.done))}` : x.on ? `${esc(D.fmt(x.on, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}${x.on < t ? ', not started yet' : ''}` : 'No date yet'}${x.freq ? `, ${esc(x.freq.toLowerCase())}` : ''}</span></span><span class="chev r">${icon('right', 16)}</span></button></div>`).join('')}</div>` : ''}${btn('skOpen', icon('plus', 18) + 'Plan an introduction', { cls: 'sec', arg: 'pick|intro||' })}</section>`;
  },
  // --- Checks
  chk() {
    const all = SK.all(), on = all.filter(SK.on), wait = all.filter(p => p.st === 'waiting' || p.st === 'unsure'), hit = {};
    for (const s of ['am', 'pm']) for (let w = 0; w < 7; w++) for (const x of SK.issues(SK.steps(s, w).map(q => SK.p(q.p)).filter(SK.on))) { const id = [x.a.id, x.b.id].sort().join() + x.r.a + x.r.b; (hit[id] ||= { ...x, d: [] }).d.push(`${DAYS[w].slice(0, 3)} ${s === 'am' ? 'morning' : 'evening'}`); }
    const pl = Object.values(hit), key = x => [x.a.id, x.b.id].sort().join() + x.r.a + x.r.b, may = SK.issues(on).filter(x => !hit[key(x)]), nw = wait.map(p => [p, on.flatMap(q => SK.pair(p, q).filter(r => r.lv !== 'ok').map(r => ({ a: p, b: q, r })))]).filter(x => x[1].length);
    const by = Object.keys(SKACT).map(k => [k, on.filter(p => SK.acts(p)[k])]).filter(x => x[1].length > 1), strong = 'tret adap retinoid aza aha bha pha bpo vitc', un = [...on, ...wait].filter(p => !p.ingr);
    const fine = {}; on.forEach((a, i) => on.slice(i + 1).forEach(b => { for (const r of SK.pair(a, b)) if (r.lv === 'ok' && !['ha', 'cer', 'pan'].includes(r.a) && !['ha', 'cer', 'pan'].includes(r.b)) fine[r.a + r.b] = r; }));
    const ps = l => l.map(p => `${esc(p.name)}${p.x ? ` (${p.x})` : ''}`).join(', ');
    return `<section class="card" data-k="c1"><h2>In your weekly plan</h2>${pl.length ? pl.map(x => skn([x]) + `<p class="mut">${esc(x.d.join(', '))}</p>`).join('') : '<p>No flagged combinations share a routine in your weekly plan.</p>'}</section>
      ${may.length ? `<section class="card" data-k="c2"><h2>If used in the same routine</h2><p class="mut">Your plan keeps these apart. Worth knowing if you move things around.</p>${skn(may)}</section>` : ''}
      ${nw.map(([p, l]) => `<section class="card" data-k="n-${p.id}"><h2>If you add ${esc(p.name)}</h2>${skn(l)}</section>`).join('')}
      <section class="card" data-k="c3"><h2>Similar ingredients</h2>${by.length ? `<div class="recs">${by.sort((a, b) => strong.includes(b[0]) - strong.includes(a[0])).map(([k, l]) => `<div class="rec" data-k="s-${k}"><span class="ti"><b>${esc(SKACT[k][0])}: ${l.length} products</b><span>${ps(l.map(p => ({ name: p.name, x: esc([(p.conc || {})[k], SK.acts(p)[k] === 'minor' ? 'small or unknown amount' : ''].filter(Boolean).join(', ')) })))}</span></span></div>`).join('')}</div>` : '<p>No repeats found in your current lineup.</p>'}<p class="mut">Repeats aren’t a problem by themselves. They matter most for acids, retinoids and other strong ingredients.</p></section>
      ${Object.keys(fine).length ? `<details class="card" data-k="c4"><summary><h2>Generally fine together</h2><span class="chev">${icon('down', 18)}</span></summary><div class="recs">${Object.values(fine).map(r => `<div class="rec"><span class="ti"><b>${esc(SKACT[r.a][0])} with ${esc(SKACT[r.b][0].toLowerCase())}</b><span>${esc(r.t)}</span></span></div>`).join('')}</div></details>` : ''}
      ${un.length ? `<section class="card" data-k="c5"><h2>Not fully checked</h2><p>These have no ingredient list yet, so something could be missed: ${ps(un)}.</p></section>` : ''}
      <p class="mut">These notes compare ingredient names, not finished formulas. A combination that isn’t mentioned hasn’t been judged safe or unsafe. For tretinoin, follow your prescriber.</p>`;
  },
  // --- Panels
  head: (t, sub) => `<div class="shh"><span class="ic" style="color:var(--accent)">${icon('skin', 20)}</span><span class="ti"><b>${esc(t)}</b><span>${esc(sub)}</span></span>${btn('closeSheet', icon('x', 20), { cls: 'ib', label: 'Close' })}</div>`,
  sheet(key) { const [, kind, ...a] = key.split('|'), f = { p: 'sP', plan: 'sPlan', st: 'sStep', pick: 'sPick', in: 'sIn', pd: 'sDays' }[kind]; return (f && this[f](...a)) || `<div class="sh" data-k="sh-skgone">${this.head('Not here any more', 'It was removed')}</div>`; },
  sPlan(slot, w) {
    const l = SK.steps(slot, w), nm = SK.name(slot, w), is = SK.issues(l.map(x => SK.p(x.p)).filter(Boolean));
    return `<div class="sh" data-k="sh-plan${slot}${w}">${this.head(`Every ${DAYS[w]}`, `${SLOT[slot]} routine`)}<p class="note" data-k="hint">Changes here apply to every ${DAYS[w]}. To skip or swap something for one day only, close this and tap the product in that day’s routine.</p>${skf('plan', `${slot}.${w}.name`, nm, 'Name for this routine', { ph: 'Optional, such as Recovery', max: 60 })}
      <div class="recs ord2">${l.map((x, i) => { const p = SK.p(x.p), n = x.pick ? x.l || 'Moisturiser' : p ? p.name : 'Removed product'; return `<div class="rec" data-k="${x.key}">${x.pick ? `<div class="ti"><b>${esc(n)}</b><span>You choose on the day</span></div>` : `<button type="button" class="open" data-act="skOpen" data-arg="pd|${slot}|${x.p}|${w}"><span class="ti"><b>${esc(n)}</b><span>${p && !SK.on(p) ? esc((SKST[p.st] || SKST.unsure)[0]) + ', not counted' : 'Tap to choose its days'}</span></span></button>`}${btn('skMove', icon('up', 18), { cls: 'ib', arg: `${slot}|${w}|${i}|-1`, label: `Move ${n} up`, dis: !i })}${btn('skMove', icon('down', 18), { cls: 'ib', arg: `${slot}|${w}|${i}|1`, label: `Move ${n} down`, dis: i === l.length - 1 })}${btn('skOff', icon('x', 18), { cls: 'ib', arg: `${slot}|${w}|${x.key}`, label: `Remove ${n}` })}</div>`; }).join('') || '<p class="mut">Nothing here yet.</p>'}</div>
      ${skn(is)}<div class="chips">${btn('skOpen', icon('plus', 16) + 'Add a product', { cls: 'pri', arg: `pick|plan|${slot}|${w}` })}${l.some(x => x.pick) ? '' : btn('skPickStep', 'Add a moisturiser choice', { cls: 'sec', arg: `${slot}|${w}` })}</div>
      <p class="lbl">Copy this routine to</p>${skw('skCopy', `${slot}|${w}`, [], false).replace(new RegExp(`data-arg="${slot}\\|${w}\\|${w}"`), '$& disabled')}<p class="mut">Replaces the ${SLOT[slot].toLowerCase()} on the day you tap. You can undo it.</p></div>`;
  },
  sDays(slot, pid, w) {
    const p = SK.p(pid); if (!p) return ''; const d = SK.days(slot, pid);
    return `<div class="sh" data-k="sh-pd${slot}${pid}">${this.head(p.name, `Which ${SLOT[slot].toLowerCase()}s?`)}${skw('skWeek', `${slot}|${pid}`, d)}<p class="mut">On ${d.length} of 7 ${SLOT[slot].toLowerCase()}s.${p.freq ? ` You set its frequency to ${esc(p.freq.toLowerCase())}.` : ''}</p><div class="chips">${btn('skOpen', 'Back to ' + DAYS[w], { cls: 'pri', arg: `plan|${slot}|${w}` })}${btn('skOpen', 'Open product', { cls: 'sec', arg: 'p|' + pid })}</div></div>`;
  },
  sStep(slot, key) {
    const k = SK.at(), q = SK.day(k, slot), x = q.l.find(v => v.key === key), p = x && SK.p(x.p); if (!x || !p) return ''; const u = SK.used(p.id)[0], a = `${slot}|${key}`;
    return `<div class="sh" data-k="sh-st${key}">${this.head(p.name, `${D.long(k)}, ${SLOT[slot].toLowerCase()}`)}<p class="mut">${u ? `Last used ${SK.ago(u.k).toLowerCase()}, ${SLOT[u.s].toLowerCase()}.` : 'No use recorded yet.'}</p>
      ${btn('skOpen', 'Use something else this day', { cls: 'sec', arg: `pick|day|${a}` })}${btn('skSkip', x.off ? 'Use it after all' : q.done ? 'I didn’t use this' : 'Skip it this day', { cls: 'sec', arg: a })}${btn('skOpen', `Change every ${DAYS[D.dow(k)]}`, { cls: 'sec', arg: `plan|${slot}|${D.dow(k)}` })}${btn('skOpen', 'Open product', { cls: 'sec', arg: 'p|' + p.id })}</div>`;
  },
  sPick(mode, slot, key) {
    const k = SK.at(), day = mode === 'day' || mode === 'add', q = day ? SK.day(k, slot) : null, x = mode === 'day' ? q.l.find(v => v.key === key) : null, all = SK.all(), near = c => ['moist', 'barrier', 'mist'].includes(c);
    const wth = day ? q.l.filter(v => v.use && v.key !== key).map(v => SK.p(v.p)).filter(Boolean) : mode === 'plan' ? SK.steps(slot, key).map(v => SK.p(v.p)).filter(Boolean) : [], has = new Set(wth.map(p => p.id));
    let l = all.filter(p => !has.has(p.id) && (day ? SK.on(p) : mode === 'intro' ? SK.gr(p) !== 'old' && SK.gr(p) !== 'on' : SK.gr(p) === 'on' || SK.gr(p) === 'wait')); const first = x && x.pick && !S.skall ? l.filter(p => near(p.cat)) : l;
    const row = p => { const u = SK.used(p.id)[0], w = SK.issues([p, ...wth]).filter(i => i.a.id === p.id), n = w[0]; return `<div class="rec" data-k="k-${p.id}"><button type="button" class="open" data-act="skTake" data-arg="${mode}|${slot}|${key}|${p.id}"><span class="ti"><b>${esc(SK.full(p))}</b><span>${esc((SKCAT[p.cat] || SKCAT.other)[0])}${SK.on(p) ? (u ? `, last used ${SK.ago(u.k).toLowerCase()}` : '') : `, ${(SKST[p.st] || SKST.unsure)[0].toLowerCase()}`}</span>${n ? `<span class="skx ${n.r.lv}">${SKLV[n.r.lv]} with ${esc(n.b.name)}</span>` : ''}</span></button></div>`; };
    return `<div class="sh" data-k="sh-pick${mode}${slot}${key}">${this.head(mode === 'intro' ? 'Which product?' : 'Choose a product', mode === 'intro' ? 'Plan an introduction' : mode === 'plan' ? `Every ${DAYS[key]}, ${SLOT[slot].toLowerCase()}` : `${D.long(k)} only`)}<div class="recs">${first.map(row).join('') || '<p class="mut">No other products fit here. Check a product’s status under Products.</p>'}</div>${first.length < l.length ? btn('skAll', 'Show all current products', { cls: 'sec' }) : ''}${mode === 'intro' ? btn('skAdd', 'Add a new product', { cls: 'sec' }) : ''}</div>`;
  },
  sIn(id) {
    const x = SK.intros().find(v => v.id === id); if (!x) return ''; const p = SK.p(x.p), r = 'i.' + id, l = SK.all().filter(SK.on).flatMap(q => SK.pair(p, q).filter(v => v.lv !== 'ok').map(v => ({ a: p, b: q, r: v })));
    return `<div class="sh" data-k="sh-in${id}">${this.head(SK.full(p), x.done ? `Started ${D.short(x.done)}` : 'Planned introduction')}<div class="two-f">${skf('intro', r + '.on', x.on, 'Planned date', { type: 'date' })}${skf('intro', r + '.freq', x.freq, 'Starting frequency', { opts: [['', 'Not set'], ...SKFR.map(f => [f, f])] })}</div>${skf('intro', r + '.note', x.note, 'Note', { type: 'area' })}
      ${l.length ? `<details data-k="inq"><summary><b>Worth knowing with your current lineup</b><span class="chev">${icon('down', 16)}</span></summary>${skn(l)}</details>` : ''}${x.done ? '' : btn('skStart', 'I’ve started using it', { cls: 'pri', arg: `${x.p}` })}<div class="chips">${btn('skOpen', 'Open product', { cls: 'sec', arg: 'p|' + x.p })}${btn('skInDel', 'Remove this plan', { cls: 'sec', arg: id })}</div><p class="mut">Only you decide when to start. This never adds the product to your routine.</p></div>`;
  },
  sP(id) {
    const p = SK.p(id); if (!p || p.gone) return ''; const r = 'p.' + id, u = SK.used(id), t = D.key(), m = u.filter(x => x.k.slice(0, 7) === t.slice(0, 7)).length, since = p.start || (u.length ? u[u.length - 1].k : null), end = SK.gr(p) === 'old' && p.end ? p.end : t, A = SK.acts(p), inn = SK.intros().find(x => x.p === id && !x.done);
    const all = { ...A }; for (const [k, v] of entries(p.act)) if (v === 'off') all[k] = 'off';
    const w = SK.all().filter(q => q.id !== id && SK.on(q)).flatMap(q => SK.pair(p, q).filter(v => v.lv !== 'ok').map(v => ({ a: p, b: q, r: v })));
    return `<div class="sh" data-k="sh-p${id}">${this.head(SK.full(p) || 'New product', (SKST[p.st] || SKST.unsure)[0])}
      ${p.ask ? `<div class="note" data-k="ask"><b>To confirm</b><p>${esc(p.ask)}</p>${btn('skOk', 'I’ve checked this', { cls: 'sec', arg: id })}</div>` : ''}
      <div class="figs"><div><small>Last used</small><strong class="sk0">${u.length ? SK.ago(u[0].k) : 'Not yet'}</strong></div><div><small>This month</small><strong class="sk0">${m} ${m === 1 ? 'time' : 'times'}</strong></div><div><small>${p.start ? 'In your routine' : 'Since first logged'}</small><strong class="sk0">${since ? SK.span(D.diff(since, end)) : 'Not known'}</strong></div></div>
      ${SK.on(p) ? '' : btn('skStart', 'I’ve started using it', { cls: 'pri', arg: id })}${inn ? btn('skOpen', `Planned for ${inn.on ? esc(D.short(inn.on)) : 'a date you choose'}`, { cls: 'sec', arg: 'in|' + inn.id }) : ''}
      <div class="two-f">${skf('products', r + '.name', p.name, 'Product name', { cls: 'all', max: 120 })}${skf('products', r + '.brand', p.brand, 'Brand', { max: 60 })}${skf('products', r + '.cat', p.cat, 'Category', { opts: Object.entries(SKCAT).map(([k, v]) => [k, v[0]]) })}${skf('products', r + '.st', p.st, 'Status', { opts: Object.entries(SKST).map(([k, v]) => [k, v[0]]) })}${skf('products', r + '.start', p.start, 'First used', { type: 'date' })}${skf('products', r + '.left', p.left, 'Roughly left', { type: 'num', unit: '%', ph: 'Not set', max: 3 })}${SK.gr(p) === 'old' ? skf('products', r + '.end', p.end, 'Stopped on', { type: 'date' }) : ''}${skf('products', r + '.when', p.when, 'Meant for', { opts: [['', 'Not set'], ['am', 'Morning'], ['pm', 'Evening'], ['both', 'Morning and evening']] })}${skf('products', r + '.freq', p.freq, 'Intended frequency', { opts: [['', 'Not set'], ...SKFR.map(f => [f, f])] })}</div>
      ${['on', 'wait'].includes(SK.gr(p)) ? `<p class="lbl">Mornings in your weekly plan</p>${skw('skWeek', 'am|' + id, SK.days('am', id))}<p class="lbl">Evenings in your weekly plan</p>${skw('skWeek', 'pm|' + id, SK.days('pm', id))}` : ''}
      ${skf('products', r + '.note', p.note, 'Note', { type: 'area' })}
      <details data-k="ing"><summary><b>Ingredients</b><span class="chev">${icon('down', 16)}</span></summary>${skf('products', r + '.ingr', p.ingr, 'Full ingredient list', { type: 'area', ph: 'Paste it from the box or the brand’s site' })}${p.src ? `<p class="mut">From ${esc(p.src)}. Your packaging has the final word.</p>` : ''}
        ${Object.keys(all).map(k => `<div class="two-f ska" data-k="a-${k}">${skf('products', `${r}.conc.${k}`, (p.conc || {})[k], SKACT[k][0], { ph: 'Strength not known', max: 40 })}${skf('products', `${r}.act.${k}`, all[k], 'In the checks', { opts: [['main', 'Key ingredient'], ['minor', 'Small or unknown amount'], ['off', 'Leave out']] })}</div>`).join('')}
        ${skf('products', r + '.act.+', '', 'Add a key ingredient', { opts: [['', 'Choose'], ...Object.entries(SKACT).filter(([k]) => !all[k]).map(([k, v]) => [k, v[0]])] })}</details>
      ${w.length ? `<details data-k="wq"><summary><b>With your current lineup</b><span class="chev">${icon('down', 16)}</span></summary>${skn(w)}</details>` : ''}
      ${u.length ? `<details data-k="uq"><summary><b>When you used it</b><span class="mut">${u.length}</span><span class="chev">${icon('down', 16)}</span></summary><p>${u.slice(0, 40).map(x => `${esc(D.fmt(x.k, { weekday: 'short', day: 'numeric', month: 'short' }))}, ${SLOT[x.s].toLowerCase()}`).join('<br>')}</p></details>` : ''}
      ${btn('skDel', 'Remove product', { cls: 'sec', arg: id })}</div>`;
  }
};

Object.assign(ACT, {
  skTab(k) { S.skt = k; render(); $('#main').scrollTop = 0; }, skSlot(s) { S.ske = s; draw(); }, skMonth(m) { S.skm = m; draw(); },
  skDay(k) { S.skd = k === D.key() ? null : k; draw(); }, skGo(k) { S.skd = k === D.key() ? null : k; ACT.skTab('plan'); }, skAll() { S.skall = true; draw(); },
  skOpen(a) { SKF.flush(); S.skall = false; ACT.open('sk|' + a); },
  async skDone(a) {
    const [k, slot] = a.split('|'), q = SK.day(k, slot), old = SK.rec(k, slot);
    if (q.done) { await SK.setRec(k, slot, { done: null, u: null, x: { ...(old.x || {}), ...SKIN.back(k, slot, q.l) } }); return toast('Not marked any more'); }
    const u = {}; q.l.filter(x => x.use).forEach(x => { u[x.key] = { p: x.p, o: x.o || 0 }; }); const miss = q.l.some(x => x.pick && !x.p && !x.off);
    await SK.setRec(k, slot, { done: 1, u }); toast(`${SLOT[slot]} recorded${miss ? '. No moisturiser was chosen, so none was recorded' : ''}`, () => SK.setRec(k, slot, { done: null, u: null }));
  },
  async skSkip(a) {
    const [slot, key] = a.split('|'), k = SK.at(), q = SK.day(k, slot), x = q.l.find(v => v.key === key); ACT.closeSheet();
    if (q.done) { if (q.l.length === 1) return ACT.skDone(`${k}|${slot}`); await SK.setRec(k, slot, { u: { [key]: null } }); return toast('Taken off this day', () => SK.setRec(k, slot, { u: { [key]: { p: x.p, o: x.o } } })); }
    SK.setRec(k, slot, { x: { [key]: x.add ? null : { off: x.off ? null : true } } });
  },
  async skTake(a) {
    const [mode, slot, key, pid] = a.split('|'), k = SK.at(), p = SK.p(pid);
    if (mode === 'intro') { const id = uid(); await SK.set('intro', 'i.' + id, { p: pid }); return ACT.skOpen('in|' + id); }
    if (mode === 'plan') { await SK.put(slot, key, pid); return ACT.skOpen(`plan|${slot}|${key}`); }
    const q = SK.day(k, slot), n = mode === 'add' ? uid() : key, w = mode === 'add' ? null : q.l.find(v => v.key === key), o = w ? w.o : (Math.max(0, ...q.l.filter(v => SK.rank(SK.p(v.p) || {}) <= SK.rank(p) && v.p).map(v => v.o || 0)) + 1); ACT.closeSheet();
    await SK.setRec(k, slot, q.done ? { u: { [n]: { p: pid, o } } } : { x: { [n]: mode === 'add' ? { p: pid, o, add: true } : { p: pid, off: null } } });
  },
  skWeek(a) { const [slot, pid, w] = a.split('|'), l = SK.steps(slot, w).filter(x => x.p === pid); if (l.length) SK.set('plan', `${slot}.${w}.s`, Object.fromEntries(l.map(x => [x.key, null]))); else SK.put(slot, w, pid); },
  skOff(a) { const [slot, w, key] = a.split('|'), old = SK.d.plan[slot][w].s[key]; SK.set('plan', `${slot}.${w}.s.${key}`, null); toast(`Removed from every ${DAYS[w]}`, () => SK.set('plan', `${slot}.${w}.s.${key}`, old)); },
  skMove(a) { const [slot, w, i, by] = a.split('|').map((v, n) => (n ? +v : v)), l = SK.steps(slot, w); if (!l[i + by]) return; [l[i], l[i + by]] = [l[i + by], l[i]]; SK.set('plan', `${slot}.${w}.s`, Object.fromEntries(l.map((x, n) => [x.key, { o: (n + 1) * 10 }]))); },
  skPickStep(a) { const [slot, w] = a.split('|'); SK.set('plan', `${slot}.${w}.s.${uid()}`, { pick: 'moist', l: 'Moisturiser', o: SK.slotIn(slot, w, { cat: 'moist' }) }); },
  skCopy(a) {
    const [slot, w, to] = a.split('|'), src = SK.steps(slot, w), old = SK.steps(slot, to), nm = SK.name(slot, to), wipe = l => Object.fromEntries(l.map(x => [x.key, null])), full = l => Object.fromEntries(l.map(({ key, ...v }) => [key, v]));
    const neu = src.map(x => ({ ...x, key: uid() + Math.random().toString(36).slice(2, 5) })); SK.patch('plan', { [slot]: { [to]: { name: SK.name(slot, w) || null, s: { ...wipe(old), ...full(neu) } } } }); toast(`Copied to every ${DAYS[to]}`, () => SK.patch('plan', { [slot]: { [to]: { name: nm || null, s: { ...wipe(neu), ...full(old) } } } }));
  },
  async skAdd() { const id = uid(); await SK.set('products', 'p.' + id, { name: 'New product', cat: 'serum', st: 'using' }); S.skt = 'lib'; ACT.skOpen('p|' + id); const e = $('#sheet [data-sf$=".name|text"]'); if (e) { e.focus(); e.select(); } },
  skOk(id) { SK.set('products', `p.${id}.ask`, null); },
  async skStart(id) { const p = SK.p(id), t = D.key(), old = { st: p.st, start: p.start || null }, i = SK.intros().find(x => x.p === id && !x.done); await SK.set('products', 'p.' + id, { st: 'intro', start: t, end: null }); if (i) SK.set('intro', `i.${i.id}.done`, t); ACT.skOpen('p|' + id); toast('First use set to today. Add it to your plan when you’re ready.', () => { SK.set('products', 'p.' + id, old); if (i) SK.set('intro', `i.${i.id}.done`, null); }); },
  skInDel(id) { const o = SK.d.intro.i[id]; ACT.closeSheet(); SK.set('intro', 'i.' + id, null); toast('Plan removed', () => SK.set('intro', 'i.' + id, o)); },
  skDel(id) {
    const p = SK.p(id), back = o => () => SK.set('products', 'p.' + id, o);
    ask(`Remove ${p.name}?`, 'The archive keeps its details and history. Deleting hides the product, and days you’ve recorded keep its name.', [['Move to archive', () => { ACT.closeSheet(); SK.set('products', 'p.' + id, { st: 'stopped', end: D.key() }); toast('Moved to archive', back({ st: p.st || null, end: p.end || null })); }], ['Delete it', () => { ACT.closeSheet(); SK.set('products', `p.${id}.gone`, true); toast('Deleted', back({ gone: null })); }, 'danger']]);
  }
});
// Taking back "done" keeps swaps and extras that were made while it was marked.
SKIN.back = (k, slot, l) => { const st = Object.fromEntries(SK.steps(slot, D.dow(k)).map(s => [s.key, s])), o = {}; for (const x of l) { if (!st[x.key]) o[x.key] = { p: x.p, o: x.o || 0, add: true, off: null }; else if (st[x.key].p !== x.p) o[x.key] = { p: x.p, off: null }; } return o; };

// Fields on this page save themselves, half a second after typing stops or as soon as you leave them.
const SKF = {
  t: 0, w: null, flush() { clearTimeout(SKF.t); const w = SKF.w; SKF.w = null; if (w) return SK.set(...w); },
  read(el) {
    const [doc, path, type] = el.dataset.sf.split('|'); let v = el.value.trim() || null;
    if (type === 'num' && v !== null) { v = num(v); if (Number.isNaN(v) || v < 0 || v > 100) return { bad: 'Enter a number from 0 to 100.' }; v = Math.round(v); }
    if (type === 'date' && v && !D.valid(v)) return { bad: 'Choose a full date.' }; if (/^p\.[^.]+\.name$/.test(path) && !v) return { bad: 'A product needs a name.' };
    return { w: [doc, path, v] };
  },
  status(id, v) {
    const p = SK.p(id), o = { st: v }, g = SKST[v][1], was = SK.gr(p); if (g === 'old' && was !== 'old') o.end = D.key(); if (g !== 'old') o.end = null;
    if (g === 'on' && !p.start && (p.st === 'waiting' || was === 'idea')) { o.start = D.key(); toast('First use set to today. You can change it.'); const i = SK.intros().find(x => x.p === id && !x.done); if (i) SK.set('intro', `i.${i.id}.done`, D.key()); }
    SK.set('products', 'p.' + id, o);
  }
};
document.addEventListener('input', e => { const el = e.target; if (!el.dataset || !el.dataset.sf || el.nodeName === 'SELECT' || el.type === 'date') return; const r = SKF.read(el); if (r.bad) { SKF.w = null; return; } if (SKF.w && SKF.w[1] !== r.w[1]) SKF.flush(); SKF.w = r.w; clearTimeout(SKF.t); SKF.t = setTimeout(SKF.flush, 500); });
document.addEventListener('change', e => {
  const el = e.target; if (el.id === 'skimp') { if (el.files[0]) skLoad(el.files[0]); el.value = ''; return; }
  if (!el.dataset || !el.dataset.sf || !(el.nodeName === 'SELECT' || el.type === 'date')) return; const r = SKF.read(el); if (r.bad) return toast(r.bad); const [doc, path, v] = r.w, m = /^p\.([^.]+)\.(st|act\.\+)$/.exec(path);
  if (m && m[2] === 'st') return SKF.status(m[1], v); if (m) { el.value = ''; if (v) SK.set('products', `p.${m[1]}.act.${v}`, 'main'); return; } SK.set(doc, path, v);
});
document.addEventListener('focusout', e => { const el = e.target; if (!el.dataset || !el.dataset.sf) return; const r = SKF.read(el); if (r.bad) toast(r.bad); SKF.flush(); setTimeout(draw, 30); });
document.addEventListener('visibilitychange', () => SKF.flush()); addEventListener('pagehide', () => SKF.flush());
async function skLoad(f) {
  let b; try { b = JSON.parse(await f.text()); } catch { b = null; }
  if (!isObj(b) || b.app !== 'fitness-skincare' || b.version !== 1 || !isObj(b.docs) || !Object.keys(b.docs).every(n => /^(products|plan|intro|about)$/.test(n) && isObj(b.docs[n]))) return toast('That isn’t a skincare file for this dashboard.');
  for (const n in b.docs) await SK.patch(n, b.docs[n]); toast(b.title || 'Skincare added');
}
