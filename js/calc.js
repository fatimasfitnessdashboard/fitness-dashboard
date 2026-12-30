// All calculations. Pure functions over (settings, days) so they can be tested alone.
const ACTS = { A: 'Workout A', B: 'Workout B', C: 'Workout C', home: 'Home workout', treadmill: 'Treadmill', rest: 'Rest day' };
const STRENGTH = ['A', 'B', 'C', 'home'];
const HABITS = { kcal: 'Calories', protein: 'Protein', water: 'Water', steps: 'Steps', workout: 'Workout', supps: 'Supplements', weight: 'Weigh-in' };
const HCOL = { kcal: 'var(--c-kcal)', protein: 'var(--c-protein)', water: 'var(--c-water)', steps: 'var(--c-steps)', workout: 'var(--c-workout)', supps: 'var(--c-supps)', weight: 'var(--c-weight)' };
const BODY = {
  weight: { n: 'Weight', t: 'weight', lo: 30, hi: 250 }, waist: { n: 'Waist', t: 'len', lo: 40, hi: 200 }, hip: { n: 'Hips', t: 'len', lo: 50, hi: 220 },
  thigh: { n: 'Thigh', t: 'len', lo: 25, hi: 120 }, arm: { n: 'Arm', t: 'len', lo: 12, hi: 80 }, chest: { n: 'Chest', t: 'len', lo: 50, hi: 200 },
  fat: { n: 'Body fat', t: 'pct', lo: 5, hi: 65 }, musc: { n: 'Muscle mass', t: 'pct', lo: 10, hi: 90 }, lean: { n: 'Lean mass', t: 'weight', lo: 20, hi: 150 }
};
const CARDS = { food: 'Food', water: 'Water', workout: 'Training', steps: 'Steps', cal: 'Activity calendar', habits: 'Habit tracker', supps: 'Supplements', shop: 'Groceries', weight: 'Weight', sleep: 'Sleep and recovery', note: 'Notes' };
const WIDE = ['cal', 'habits'];
const DEFAULTS = {
  goals: { '2000-01-01': { kcal: 2000, protein: 100, water: 3000, steps: 10000, sessions: 3 } },
  habits: { kcal: true, protein: true, water: true, steps: true, workout: true, supps: true, weight: false },
  profile: {}, estimates: {}, schedule: {}, supps: {}, stepPlan: {}, units: { weight: 'kg', length: 'cm' },
  look: { mode: 'glass', tint: 'coral' }, cards: {}
};
const C = {
  goals(s, d) {
    const all = entries(s.goals).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    const use = all.filter(([k]) => k <= d);
    return Object.assign({}, DEFAULTS.goals['2000-01-01'], ...(use.length ? use : all.slice(0, 1)).map(([, v]) => Object.fromEntries(entries(v))));
  },
  planWeek(s, d) { const st = s.profile && s.profile.start; if (!st || d < st) return null; const n = D.diff(st, d); return { week: Math.floor(n / 7) + 1, day: n % 7 + 1 }; },
  stepStage(s, d) {
    const w = C.planWeek(s, d); if (!w) return null;
    const r = entries(s.stepPlan).map(([, v]) => v).filter(v => v.week && v.steps && v.week <= w.week).sort((a, b) => b.week - a.week)[0];
    return r ? r.steps : null;
  },
  water: day => entries(day.water).reduce((t, [, e]) => t + (e.ml || 0), 0),
  food: day => entries(day.food).reduce((t, [, e]) => ({ kcal: t.kcal + (e.kcal || 0), protein: t.protein + (e.protein || 0), carbs: t.carbs + (e.carbs || 0), fat: t.fat + (e.fat || 0) }), { kcal: 0, protein: 0, carbs: 0, fat: 0 }),
  acts: day => entries(day.acts).map(([k]) => k).filter(k => ACTS[k]),
  supps: (s, d) => entries(s.supps).filter(([, v]) => (!v.from || v.from <= d) && (!v.until || d < v.until)).sort((a, b) => (a[1].order || 0) - (b[1].order || 0)),
  suppDone(s, d, day) {
    const l = C.supps(s, d); let total = 0, taken = 0;
    for (const [id, v] of l) { const f = v.freq || 1; total += f; taken += Math.min(f, (day.supps && day.supps[id]) || 0); }
    return { total, taken, p: total ? taken / total : 0 };
  },
  planned: (s, d) => (s.schedule || {})[D.dow(d)] || null,
  // Up to 10% over target keeps full credit, then credit fades out by 50% over.
  kcalCredit: r => (r <= 1 ? r : r <= 1.1 ? 1 : Math.max(0, 1 - (r - 1.1) / 0.4)),
  parts(s, d, day) {
    const g = C.goals(s, d), f = C.food(day), sp = C.suppDone(s, d, day), pl = C.planned(s, d), acts = C.acts(day), w = C.water(day);
    const v = {
      kcal: { p: f.kcal / g.kcal, credit: C.kcalCredit(f.kcal / g.kcal), txt: nf(f.kcal), of: nf(g.kcal) },
      protein: { p: f.protein / g.protein, txt: nf(f.protein), of: nf(g.protein) + ' g' },
      water: { p: w / g.water, txt: nf(w / 1000, 2), of: nf(g.water / 1000, 2) + ' L' },
      steps: { p: (day.steps || 0) / g.steps, txt: nf(day.steps || 0), of: nf(g.steps) },
      workout: { p: acts.length ? 1 : 0, txt: acts.length ? acts.map(a => ACTS[a]).join(', ') : pl ? (pl === 'rest' ? 'Rest day' : ACTS[pl]) : 'None planned', skip: !acts.length && (!pl || pl === 'rest') },
      supps: { p: sp.p, txt: sp.total ? nf(sp.taken) : 'None set up', of: sp.total || '', skip: !sp.total },
      weight: { p: day.body && day.body.weight ? 1 : 0, txt: day.body && day.body.weight ? 'Logged' : 'Not logged' }
    };
    const on = { ...DEFAULTS.habits, ...Object.fromEntries(entries(s.habits)) };
    return Object.keys(HABITS).filter(k => on[k]).map(k => ({ id: k, ...v[k] }));
  },
  score(s, d, day) {
    const p = C.parts(s, d, day).filter(x => !x.skip); if (!p.length) return 0;
    return p.reduce((t, x) => t + Math.max(0, Math.min(1, x.credit ?? x.p)), 0) / p.length;
  },
  logged: day => !!(day && (day.steps != null || entries(day.lifts).length || entries(day.photos).length || day.note || entries(day.tread).length || entries(day.well).length || entries(day.habits).length || C.acts(day).length || entries(day.water).length || entries(day.food).length || entries(day.body).length || entries(day.supps).some(([, v]) => v))),
  sessions: (days, d) => D.week(d).reduce((t, k) => t + C.acts(days[k] || {}).filter(a => STRENGTH.includes(a)).length, 0),
  // Lean mass is worked out from weight and body fat of the same day unless typed in.
  // Muscle is a share of body weight. Older entries hold kg (muscle), turned into a share with that day's weight, or the last one before it (w).
  bodyVal(day, m, w) {
    const b = (day && day.body) || {};
    if (b[m] != null) return b[m];
    if (m === 'lean' && b.weight != null && b.fat != null) return b.weight * (1 - b.fat / 100);
    if (m === 'musc' && b.muscle != null) { const g = b.weight ?? w, v = g ? b.muscle / g * 100 : null; return v > 0 && v < 100 ? v : null; }
    return null;
  },
  series(days, m) { let w; return Object.keys(days).sort().map(k => { w = ((days[k] || {}).body || {}).weight ?? w; return { k, v: C.bodyVal(days[k], m, w) }; }).filter(p => p.v != null); },
  latest: (ser, d) => ser.filter(p => p.k <= d).pop() || null,
  avg(ser, to, n = 7) { const from = D.add(to, 1 - n), v = ser.filter(p => p.k >= from && p.k <= to).map(p => p.v); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; },
  groups(ser, fn) { const m = new Map(); for (const p of ser) { const k = fn(p.k); (m.get(k) || m.set(k, []).get(k)).push(p.v); } return [...m].map(([k, v]) => ({ k, v: v.reduce((a, b) => a + b, 0) / v.length, n: v.length })); },
  goalProgress(start, now, goal) { if (start == null || now == null || goal == null || start === goal) return null; return Math.max(0, Math.min(1, (start - now) / (start - goal))); }
};
