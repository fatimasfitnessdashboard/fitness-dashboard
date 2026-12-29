// Groceries: one standing list in settings, ticked off week by week.
// Ticks belong to a week (kept on its Monday), so every Monday starts unticked without erasing anything.
// Before the standing list changes, earlier weeks get their own copy, so history shows what the list was then.
const CATS = { meat: 'Meat and protein', veg: 'Vegetables', fruit: 'Fruit', dairy: 'Dairy', carbs: 'Carbohydrates', pantry: 'Pantry essentials', other: 'Other' };
const G = {
  now: () => D.week(D.key())[0],
  at: () => S.wk && S.wk <= D.add(G.now(), 7) ? S.wk : G.now(),
  first: s => (D.valid(s.shopFrom || '') && s.shopFrom < G.now() ? D.week(s.shopFrom)[0] : G.now()),
  weeks(s) { const l = []; for (let k = G.first(s); k < G.now() && l.length < 1000; k = D.add(k, 7)) l.push(k); return l; },
  rec: (days, w) => (days[w] || {}).shop || {},
  sort: (a, b) => (a.o ?? 999) - (b.o ?? 999) || String(a.name).localeCompare(String(b.name)),
  // Everything on one week's list. A one-time item stays until the week it's bought in, then leaves the list.
  items(s, days, w) {
    const r = G.rec(days, w), src = r.end ? r : s.shop, got = r.end ? null : new Set(Object.keys(days).filter(k => k < w).flatMap(k => entries((days[k] || {}).shop).filter(([, v]) => v && v.on).map(([id]) => id)));
    return entries(src).filter(([, v]) => isObj(v) && v.name).filter(([id, v]) => !(got && v.once && got.has(id))).map(([id, v]) => ({ id, ...v, cat: CATS[v.cat] ? v.cat : 'other', on: !!(r[id] || {}).on, off: !!(r[id] || {}).off })).sort(G.sort);
  },
  sum(s, days, w) { const l = G.items(s, days, w).filter(x => !x.off || x.on), n = l.filter(x => x.on).length; return { l, n, of: l.length, p: l.length ? n / l.length : 0 }; },
  freeze() {
    const s = Store.settings(), days = Store.days();
    for (const w of G.weeks(s)) if (!G.rec(days, w).end) Store.patch('days/' + w, { shop: { end: true, ...Object.fromEntries(G.items(s, days, w).map(({ id, name, qty = null, note = null, cat, o = null, once = null }) => [id, { name, qty, note, cat, o, once }])) } });
    if (!s.shopFrom) Store.set('shopFrom', G.now());
  },
  span(w) { const e = D.add(w, 6); return `${D.short(w)} to ${D.short(e)}`; },
  title: w => (w === G.now() ? 'This week' : w > G.now() ? 'Next week' : w === D.add(G.now(), -7) ? 'Last week' : G.span(w))
};
const SHOP = {
  seg: () => `<div class="seg" role="group" aria-label="Food">${[['', 'Meals'], ['1', 'Groceries']].map(([k, n]) => btn('foodTab', n, { arg: k, cls: !!S.shop === !!k ? 'on' : '', extra: `aria-pressed="${!!S.shop === !!k}"` })).join('')}</div>`,
  row(x, w, past) {
    const t = `<span class="ti"><b>${esc(x.name)}</b>${x.note ? `<span>${esc(x.note)}</span>` : ''}</span>${x.qty ? `<span class="qty">${esc(x.qty)}</span>` : ''}`;
    return `<div class="rec mr gr ${x.on ? 'ate' : ''}" data-k="g-${x.id}"><button type="button" class="cbx ${x.on ? 'on' : ''}" data-act="shopTick" data-arg="${w}|${x.id}" aria-pressed="${x.on}" aria-label="${esc(x.name)}, bought"><i>${icon('check', 16)}</i></button>${past ? `<div class="open">${t}</div>` : `<button type="button" class="open" data-act="shopOpen" data-arg="${w}|${x.id}">${t}<span class="chev r">${icon('right', 16)}</span></button>`}</div>`;
  },
  html() {
    const s = Store.settings(), days = Store.days(), w = G.at(), now = G.now(), past = w < now, q = G.sum(s, days, w), off = G.items(s, days, w).filter(x => x.off && !x.on), any = entries(s.shop).length, left = q.of - q.n;
    const top = `<section class="card gtop" data-k="gtop"><div class="hd2">${btn('shopWeek', icon('left', 20), { cls: 'ib', arg: D.add(w, -7), label: 'Week before', dis: w <= G.first(s) })}<div class="gt"><h2>${G.title(w)}</h2><span class="mut">${G.span(w)}</span></div>${btn('shopWeek', icon('right', 20), { cls: 'ib', arg: D.add(w, 7), label: 'Week after', dis: w > now })}</div>
      ${q.of ? `<div class="gn"><strong>${q.n}</strong><span class="mut">of ${q.of} bought${left ? '' : '. All done'}</span>${q.n && !past ? btn('shopHide', S.gh ? 'Show bought' : 'Hide bought', { cls: 'pill', extra: `aria-pressed="${!!S.gh}"` }) : ''}</div>${bar(q.p, 'var(--c-supps)')}` : ''}
      <p class="mut">${past ? 'An earlier week, kept as it was. You can still correct the ticks.' : w > now ? 'Shopping ahead? Ticks here count for next week.' : 'Ticks clear by themselves every Monday, and this week’s list stays in your history.'}</p></section>`;
    const cat = k => { const l = q.l.filter(x => x.cat === k), v = S.gh && !past ? l.filter(x => !x.on) : l; if (past && !l.length) return ''; return `<section class="card slot-c" data-k="gc-${k}"><div class="hd2"><h2>${CATS[k]}</h2><span class="sp mut">${l.length ? `${l.filter(x => x.on).length} of ${l.length}` : ''}</span>${past ? '' : btn('shopAdd', icon('plus', 18), { cls: 'ib', arg: k, label: 'Add to ' + CATS[k].toLowerCase() })}</div>${v.length ? `<div class="recs">${v.map(x => this.row(x, w, past)).join('')}</div>` : `<p class="mut">${l.length ? 'All bought.' : 'Nothing here. Tap + to add something.'}</p>`}</section>`; };
    const old = G.weeks(s).reverse();
    return `${SHOP.seg()}${top}
      ${any ? '' : `<section class="card" data-k="noshop"><h2>Add your grocery list</h2><p>Load your private grocery file once, on either device. The list then syncs to the other one, and nothing you’ve logged changes.</p><label class="pri file">Load grocery list<input id="imp" type="file" accept=".json,.txt,application/json,text/plain"></label></section>`}
      <div class="gcols">${Object.keys(CATS).map(cat).join('')}</div>
      ${off.length ? `<div class="note nud" data-k="goff"><span>Not needed this week: ${esc(off.map(x => x.name).join(', '))}.</span>${past ? '' : btn('shopBack', 'Put back', { cls: 'sec', arg: w })}</div>` : ''}
      <section class="card" data-k="ghist"><h2>Earlier weeks</h2>${old.length ? `<div class="recs">${old.slice(0, S.gw || 8).map(k => { const o = G.sum(s, days, k); return `<div class="rec" data-k="gw-${k}"><button type="button" class="open" data-act="shopWeek" data-arg="${k}"><span class="ti"><b>${G.span(k)}</b><span>${o.of ? `${o.n} of ${o.of} bought` : 'Nothing on the list'}</span></span><span class="chev r">${icon('right', 16)}</span></button></div>`; }).join('')}</div>${old.length > (S.gw || 8) ? btn('shopMore', 'Show earlier weeks', { cls: 'sec' }) : ''}` : '<p class="mut">Each finished week is kept here with its list and ticks.</p>'}</section>`;
  },
  cats: (on, act, id) => `<p class="lbl">Category</p><div class="gcat" role="group" aria-label="Category">${Object.entries(CATS).map(([k, n]) => btn(act, n, { arg: id ? `${id}|${k}` : k, cls: 'pill' + (on === k ? ' sel' : ''), extra: `aria-pressed="${on === k}"` })).join('')}</div>`,
  often: (once, act, id) => `<p class="lbl">How often</p><div class="seg" role="group" aria-label="How often">${[['', 'Every week'], ['1', 'One time']].map(([k, n]) => btn(act, n, { arg: id ? `${id}|${k}` : k, cls: !!once === !!k ? 'on' : '', extra: `aria-pressed="${!!once === !!k}"` })).join('')}</div><p class="mut">${once ? 'Stays on the list until you buy it, then leaves.' : 'Comes back unticked every Monday.'}</p>`,
  head: (t, sub) => `<div class="shh"><span class="ic" style="color:var(--c-supps)">${icon('shop', 20)}</span><span class="ti"><b>${esc(t)}</b><span>${esc(sub)}</span></span>${btn('closeSheet', icon('x', 20), { cls: 'ib', label: 'Close' })}</div>`,
  sheet(key) {
    const s = Store.settings(), [kind, w, id] = key.split('|');
    if (kind === 'ga') return `<div class="sh" data-k="sh-ga">${this.head('Add to groceries', CATS[S.gc] || CATS.other)}
      <label class="fld"><span>Item</span><span class="box"><input id="ng-name" data-draft="1" maxlength="80" autocomplete="off"></span></label>
      <div class="two-f"><label class="fld"><span>Quantity</span><span class="box"><input id="ng-qty" data-draft="1" maxlength="40" autocomplete="off" placeholder="Optional"></span></label><label class="fld"><span>Note</span><span class="box"><input id="ng-note" data-draft="1" maxlength="200" autocomplete="off" placeholder="Optional"></span></label></div>
      ${this.cats(S.gc, 'shopNewCat')}${this.often(S.go1, 'shopNewOnce')}${btn('shopPut', 'Add', { cls: 'pri' })}</div>`;
    const x = G.items(s, Store.days(), w).find(v => v.id === id); if (!x || w < G.now()) return `<div class="sh" data-k="sh-ggone">${this.head('Not here any more', 'It was removed')}</div>`;
    const p = 'set|shop.' + id;
    return `<div class="sh" data-k="sh-${key}">${this.head(x.name, x.on ? 'Bought' : x.off ? 'Not needed this week' : 'To buy')}
      ${btn('shopTick', x.on ? icon('check', 16) + 'Bought' : 'I’ve bought this', { cls: x.on ? 'sec' : 'pri', arg: `${w}|${id}`, extra: `aria-pressed="${x.on}"` })}
      ${field(p + '.name|text|1|80|Item', x.name, { label: 'Item' })}<div class="two-f">${field(p + '.qty|text|0|40|Quantity', x.qty, { label: 'Quantity', ph: 'Optional' })}${field(p + '.note|text|0|200|Note', x.note, { label: 'Note', ph: 'Optional' })}</div>
      ${this.cats(x.cat, 'shopCat', id)}${this.often(x.once, 'shopOnce', id)}<p class="mut">Changes apply from this week on. Earlier weeks keep the list they had.</p>
      <div class="chips">${x.on ? '' : btn('shopOff', x.off ? 'Needed after all' : 'Not needed this week', { cls: 'sec', arg: `${w}|${id}` })}${btn('shopDel', 'Remove from list', { cls: 'sec', arg: id })}</div></div>`;
  }
};
TODAY.shop = () => {
  const s = Store.settings(), w = G.now(), q = G.sum(s, Store.days(), w), nx = q.l.filter(x => !x.on);
  return { color: 'var(--c-supps)', sub: q.of ? 'bought this week' : 'No list yet', val: q.of ? `${q.n}<small> / ${q.of}</small>` : '–', p: q.of ? q.p : null, foot: !q.of ? 'Tap to add yours' : nx.length ? `Next: ${esc(nx.slice(0, 2).map(x => x.name).join(', '))}` : 'All done' };
};
Object.assign(ACT, {
  foodTab(k) { S.shop = !!k; S.wk = null; render(); $('#main').scrollTop = 0; },
  shopWeek(k) { S.wk = k === G.now() ? null : k; render(); $('#main').scrollTop = 0; }, shopMore() { S.gw = (S.gw || 8) + 26; draw(); }, shopHide() { S.gh = !S.gh; draw(); },
  shopTick(a) { const [w, id] = a.split('|'), on = !!(G.rec(Store.days(), w)[id] || {}).on; Store.setDay(w, `shop.${id}.on`, on ? null : Date.now()); },
  shopOpen(a) { ACT.open('gi|' + a); }, shopAdd(k) { S.gc = k; S.go1 = false; ACT.open('ga|'); const e = $('#ng-name'); if (e) e.focus(); },
  shopNewCat(k) { S.gc = k; draw(); }, shopNewOnce(k) { S.go1 = !!k; draw(); },
  shopPut() {
    const v = k => $('#ng-' + k).value.trim(); if (!v('name')) return bad($('#ng-name'), 'Type what you need to buy.');
    G.freeze(); const id = uid(), o = Math.max(0, ...entries(Store.settings().shop).map(q => q[1].o || 0)) + 1, name = v('name'); Store.set('shop.' + id, { name, qty: v('qty') || null, note: v('note') || null, cat: S.gc, once: S.go1 || null, o });
    for (const k of ['name', 'qty', 'note']) $('#ng-' + k).value = ''; $('#ng-name').focus(); toast(`${name} added`, () => Store.set('shop.' + id, null));
  },
  shopCat(a) { const [id, k] = a.split('|'); G.freeze(); Store.set(`shop.${id}.cat`, k); }, shopOnce(a) { const [id, k] = a.split('|'); G.freeze(); Store.set(`shop.${id}.once`, k ? true : null); },
  shopOff(a) { const [w, id] = a.split('|'), off = !!(G.rec(Store.days(), w)[id] || {}).off; Store.setDay(w, `shop.${id}.off`, off ? null : true); if (!off) ACT.closeSheet(); },
  shopBack(w) { for (const [id, v] of entries(G.rec(Store.days(), w))) if (v && v.off) Store.setDay(w, `shop.${id}.off`, null); },
  shopDel(id) { G.freeze(); const v = Store.settings().shop[id]; ACT.closeSheet(); Store.set('shop.' + id, null); toast(`${v.name} removed. Earlier weeks keep it.`, () => Store.set('shop.' + id, v)); }
});
