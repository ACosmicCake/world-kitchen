/* Planner: your schedule finds the free time; the builder fills the next 7 days. */
"use strict";

// ───────────── GOALS: calorie-target planner (weight gain / maintain) ─────────────
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ADDON = Object.fromEntries((window.ADDONS || []).map((a) => [a.id, a]));
function defaultGoals() {
  return {
    profile: { sex: "male", age: 25, height: 175, weight: 65, activity: 1.3, goal: 400, custom: 0, proteinPerKg: 1.8 },
    schedule: DAYS.map((d, i) => i < 5
      ? { cook: 20, train: [0, 2, 4].includes(i), trainAt: "18:00", wake: "07:00", bed: i === 4 ? "00:30" : "23:00", b: "home", l: "packed", d: "home" }
      : { cook: 120, train: i === 5, trainAt: "10:30", wake: "09:00", bed: i === 5 ? "00:30" : "23:00", b: "home", l: "home", d: "home" }),
    prefs: { maxDiff: 2, veg: false, extraTrainKcal: 150, week: "this", replace: true },
    commute: { min: 0, mode: "transit", gym: "home", perWeek: 3 },
    result: null, weighIns: [],
  };
}
const goals = () => state.goals || (state.goals = defaultGoals());
const toMin = (t) => { const [h, m] = String(t || "12:00").split(":").map(Number); return h * 60 + m; };
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;
function calcTargets(p = goals().profile) {
  const bmr = Math.round(10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "male" ? 5 : -161)); // Mifflin–St Jeor
  const tdee = Math.round(bmr * p.activity);
  const target = +p.custom > 0 ? +p.custom : tdee + +p.goal;   // workouts are added per day (see dayTarget), never here
  return { bmr, tdee, target, protein: Math.round(p.weight * p.proteinPerKg), perWeek: Math.round(((target - tdee) * 7 / 7700) * 100) / 100 };
}
const isMain = (r) => r.country !== "Basics" && r.nut.kcal >= 250 && !r.tags.some((t) => ["condiment", "dip"].includes(t));
const sideKcal = (r) => (r.side ? SIDES[r.side].kcal : 0);
const portionFor = (r, target) => Math.min(2.5, Math.max(0.75, Math.round(((target - sideKcal(r)) / r.nut.kcal) * 4) / 4));
const mealKcal = (r, m) => Math.round(r.nut.kcal * m + sideKcal(r));
const mealP = (r, m) => Math.round(r.nut.p * m + (r.side ? SIDES[r.side].p : 0));

// ───── Daily schedule: classes, work & commute → free time → best times to train, eat, cook and stretch ─────
const BLOCK_KINDS = { class: ["📚", "Class", "away"], work: ["💼", "Work (mostly sitting)", "away"], shift: ["🧍", "Work (on my feet)", "away"], other: ["📌", "Other (away from home)", "away"], online: ["💻", "Online class / remote work", "home"], study: ["📖", "Study / homework", "home"], commute: ["🚌", "Commute", "commute"] };
const SIT_KINDS = ["class", "work", "online", "study"];
const bedOf = (s) => s.bed || hhmm(toMin(s.wake) + 16 * 60);
function cmt() { const G = goals(); G.commute = Object.assign({ min: 0, mode: "transit", gym: "home", perWeek: 3 }, G.commute || {}); return G.commute; }
const activeCommuteMin = (i) => { const C = cmt(); return ["walk", "bike"].includes(C.mode) && +C.min && (goals().schedule[i].blocks || []).some((b) => BLOCK_KINDS[b.kind]?.[2] === "away") ? 2 * C.min : 0; };
const avgSessionMin = () => { const P = buildProgram(); return P ? Math.round(P.sessions.reduce((t, s) => t + s.minutes, 0) / P.sessions.length) : W().sessionMin; };

const MODE_WORD = { walk: "Walk", bike: "Bike", transit: "Bus / train", car: "Drive" };
// Everything about one weekday (o.date also counts one-off events on that date): busy blocks (incl. auto commute), training, free windows, meal/snack/cook/stretch/cardio times.
// o.train: undefined = use the saved schedule, null = no training, {start, min} = try this training slot.
function dayInfo(i, o = {}) {
  const G = goals(), s = G.schedule[i], C = cmt();
  const wake = toMin(s.wake); let bed = toMin(bedOf(s)); if (bed <= wake + 60) bed += 1440;
  const blocks = [...(s.blocks || []), ...(o.date ? eventsOn(o.date) : [])].map((b) => ({ kind: b.kind, label: b.label || BLOCK_KINDS[b.kind]?.[1] || "Busy", start: toMin(b.from), end: toMin(b.to), id: b.id }))
    .filter((b) => b.end > b.start).sort((a, b) => a.start - b.start);
  const away = blocks.filter((b) => BLOCK_KINDS[b.kind]?.[2] === "away");
  const tr0 = o.train !== undefined ? o.train : s.train ? { start: toMin(s.trainAt), min: workoutForDay(i)?.minutes || W().sessionMin } : null;
  const trainB = tr0 ? { kind: "train", start: tr0.start, end: tr0.start + tr0.min } : null;
  const busy = blocks.slice();
  let leave = null, back = null, lastAway = null;
  if (away.length) {
    const first = away[0]; lastAway = away.reduce((m, b) => (b.end > m.end ? b : m));
    let homeStart = lastAway.end;
    // gym on campus right after the last class: go home after training instead
    if (trainB && C.gym === "campus" && trainB.start >= lastAway.end - 5 && trainB.start <= lastAway.end + 30) homeStart = trainB.end + 15;
    leave = first.start - +C.min; back = homeStart + +C.min;
    if (+C.min && !blocks.some((b) => b.kind === "commute")) {
      busy.push({ kind: "commute", label: `${MODE_WORD[C.mode] || "Commute"} there`, start: leave, end: first.start, auto: true });
      busy.push({ kind: "commute", label: `${MODE_WORD[C.mode] || "Commute"} home`, start: homeStart, end: back, auto: true });
    }
  }
  const occ = [...busy, ...(trainB ? [trainB] : [])].sort((a, b) => a.start - b.start);
  const free = []; let t = wake;
  for (const b of occ) { if (b.start > t) free.push({ start: t, end: b.start }); t = Math.max(t, b.end); }
  if (bed > t) free.push({ start: t, end: bed });
  for (const f of free) f.home = leave == null || f.end <= leave || f.start >= back;
  const fits = (t, dur, home) => free.some((f) => f.start <= t && t + dur <= f.end && (!home || f.home));
  const near = (target, dur, lo, hi, home) => { for (let d = 0; d <= 600; d += 5) for (const x of [target - d, target + d]) if (x >= lo && x + dur <= hi && fits(x, dur, home)) return x; return null; };
  const at = (t) => { const f = free.find((f) => f.start <= t && t < f.end); return f ? (f.home ? "home" : "packed") : "packed"; };
  const notes = [];
  // breakfast
  let bGrab = leave != null && leave - wake < 40;
  let bT = bGrab ? wake + 10 : near(wake + 30, 15, wake + 10, leave ?? wake + 180, false);
  if (bT == null) { bT = wake + 10; bGrab = true; }
  // lunch: around 12:30, or soon after a late-morning workout
  const lTarget = trainB && trainB.end >= 11 * 60 && trainB.end <= 13.5 * 60 ? trainB.end + 30 : 12.5 * 60;
  let lT = near(lTarget, 20, 11 * 60, 15 * 60, false), lShort = false;
  if (lT == null) { lT = near(lTarget, 5, 10.5 * 60, 16 * 60, false); lShort = true; }
  if (lT == null) { lT = lTarget; lShort = true; notes.push("No break for lunch: eat a packed lunch the moment you get a gap, and keep a snack bar in your bag."); }
  const lWhere = at(lT);
  // dinner: at home, ~30+ min after training / getting home, ideally 2+ h before bed
  const dLo = Math.max(17 * 60, trainB && trainB.end > 15 * 60 ? trainB.end + 30 : 0, back && back > 15 * 60 ? back : 0);
  const dTarget = trainB ? Math.min(Math.max(dLo, 18.5 * 60), Math.max(dLo, trainB.end + 120)) : Math.max(dLo, 18.5 * 60);
  let dT = near(dTarget, 30, dLo, bed - 60, true), dWhere = "home";
  if (dT == null) { dT = near(dLo, 20, 16 * 60, bed - 30, false) ?? Math.min(bed - 60, Math.max(dLo, 19 * 60)); dWhere = at(dT) === "home" ? "home" : "out"; }
  // snacks: no more than ~4 h without food (protein every 3–4 h, ISSN); pre-workout fuel if no meal in the 3 h before
  const eats = [bT, lT, dT, ...(trainB ? [trainB.end + 15] : [])].sort((a, b) => a - b);
  const snacks = [];
  let pre = null;
  if (trainB && !eats.some((e) => e >= trainB.start - 180 && e <= trainB.start - 30)) pre = near(trainB.start - 75, 5, Math.max(wake, trainB.start - 150), trainB.start - 20, false);
  const all = [...eats, ...(pre != null ? [pre] : [])].sort((a, b) => a - b);
  for (let k = 0; k + 1 < all.length; k++) if (all[k + 1] - all[k] > 240) { const x = near(Math.round((all[k] + all[k + 1]) / 2 / 5) * 5, 5, all[k] + 90, all[k + 1] - 60, false); if (x != null) snacks.push(x); }
  // cooking time: largest free stretch at home in the afternoon/evening (not all of it — you need downtime too)
  const hasAway = away.length > 0;
  const homeWins = free.filter((f) => f.home && f.end > 15 * 60 && f.end - f.start >= 20).map((f) => ({ start: Math.max(f.start, hasAway ? 15 * 60 : wake + 60), end: Math.min(f.end, bed - 60) })).filter((f) => f.end - f.start >= 20);
  const bigW = homeWins.sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
  const room = bigW ? (bigW.end - bigW.start) * (hasAway ? 0.5 : 0.6) : 0;
  const cookMin = [180, 120, 90, 60, 45, 30, 20, 15, 0].find((m) => m <= Math.min(room, hasAway ? 90 : 180)) || 0;
  const cookAt = bigW ? (bigW.start <= dT && dT <= bigW.end ? Math.max(bigW.start, dT - cookMin - 10) : bigW.start) : null;   // finish cooking around dinner
  // stretching: morning mobility, desk breaks during long sitting, wind-down before bed
  const stretch = [];
  if (fits(wake + 5, 8, true) && (leave == null || leave - wake >= 45)) stretch.push({ t: wake + 5, routine: "morning", label: "Morning mobility (≈ 7 min)" });
  const sits = blocks.filter((b) => SIT_KINDS.includes(b.kind));
  for (let k = 0, run = 0; k < sits.length; k++) {
    run += sits[k].end - sits[k].start;
    const nxt = sits[k + 1], gap = nxt ? nxt.start - sits[k].end : 999;
    if (gap < 20 && nxt && run >= 90) { stretch.push({ t: sits[k].end, routine: "desk", label: `Desk stretch between ${sits[k].label} and ${nxt.label} (≈ 5 min)` }); run = 0; }
    else if (gap >= 20) { if (run >= 100) stretch.push({ t: sits[k].end, routine: "desk", label: `Stand up & stretch after ${run} min of sitting (≈ 5 min)` }); run = 0; }
  }
  if (!trainB) { const x = near(dT + 75, 12, dT + 45, bed - 30, true); if (x != null) stretch.push({ t: x, routine: "full", label: "Full-body flexibility (≈ 12 min)" }); }
  if (fits(bed - 25, 10, true)) stretch.push({ t: bed - 25, routine: "bedtime", label: "Bedtime wind-down stretch (≈ 7 min)" });
  // cardio walk/ride
  const cMin = cardioPlan().days[i] || 0;
  const cardioAt = cMin ? (trainB && fits(trainB.end, cMin, false) ? trainB.end : near(trainB ? trainB.end + 15 : 17.5 * 60, cMin, wake + 30, bed - 90, false)) : null;
  const nextWake = toMin(G.schedule[(i + 1) % 7].wake) + 1440, sleepH = Math.round((nextWake - bed) / 30) / 2;
  if (sleepH < 7) notes.push(`Only ${sleepH} h of sleep before ${DAYS[(i + 1) % 7]} — adults need 7+ h (AASM).`);
  return { i, wake, bed, busy, train: trainB, free, leave, back, lastAway, meals: { b: bT, bGrab, l: lT, lWhere, lShort, d: dT, dWhere, snacks, pre }, cook: { min: cookMin, at: cookAt }, stretch, cardioAt, cardioMin: cMin, sleepH, notes };
}

// Pick training days & times from your free time (late afternoon/evening preferred, never in the last hour before bed,
// sessions spread out, same time each day where possible), then plan meals/cooking/stretching around them.
function suggestWeek(n) {
  const G = goals(), C = cmt(), dur = avgSessionMin(), travel = C.gym === "near-home" ? 15 : 0;
  const slotsFor = (i) => {
    const base = dayInfo(i, { train: null }), out = [];
    const score = (t, end, why0) => {
      if (end > base.bed - 60) return null;               // vigorous exercise in the last hour before bed can hurt sleep (Stutz 2019)
      let sc = 0, why = why0 ? [why0] : [];
      if (t >= 15 * 60 && end <= 20.5 * 60) { sc += 3; why.push("late afternoon/evening, when strength is highest"); }
      else if (t < 10 * 60) { sc += 1.5; why.push("morning — easy to keep consistent"); }
      else sc += 1;
      if (end > base.bed - 120) { sc -= 2; why.push("a bit close to bedtime"); }
      if (t < base.wake + 45) sc -= 1.5;
      sc -= Math.abs(t - 17.5 * 60) / 600;
      return { start: t, sc, why };
    };
    for (const f of base.free) {
      if (C.gym !== "campus" && !f.home) continue;
      for (let t = Math.ceil((f.start + travel) / 15) * 15; t + dur + travel <= f.end; t += 15) {
        const r = score(t, t + dur, !f.home ? "in a gap between classes" : C.gym === "home" ? "at home, no travel" : "");
        if (r) { if (!f.home) r.sc += 1; if (f.home && C.gym === "campus" && base.lastAway) r.sc -= 1.5; out.push(r); }   // an extra trip back to campus
      }
    }
    if (C.gym === "campus" && base.lastAway) { const t = base.lastAway.end + 10, r = score(t, t + dur, "right after your last commitment — no extra trip"); if (r && t + dur + +C.min < base.bed - 60) { r.sc += 1.5; out.push(r); } }
    return out.sort((a, b) => b.sc - a.sc);
  };
  const opts = G.schedule.map((_, i) => slotsFor(i));
  const feasible = opts.map((o, i) => (o.length ? i : -1)).filter((i) => i >= 0);
  const k = Math.min(n, feasible.length), notes = [];
  if (k < n) notes.push(`Only ${feasible.length} day(s) have a free ${dur}-minute window for training. Shorten sessions in You → Training, or free up time.`);
  // choose the day set with the best slots, spread out (rest between sessions for the same muscles)
  let best = null;
  const combos = (arr, r, st = 0, acc = []) => { if (acc.length === r) { const sc = acc.reduce((t, i) => t + opts[i][0].sc, 0) - acc.reduce((t, i, j) => t + (acc.includes((i + 1) % 7) ? (r <= 3 ? 2.5 : r === 4 ? 1 : 0) : 0), 0); if (!best || sc > best.sc) best = { days: acc.slice(), sc }; return; } for (let j = st; j < arr.length; j++) { acc.push(arr[j]); combos(arr, r, j + 1, acc); acc.pop(); } };
  combos(feasible, k);
  const chosen = best ? best.days : [];
  // same time each day if it costs little
  const times = [...new Set(chosen.map((i) => opts[i][0].start))];
  let common = null, commonN = 1;
  for (const t of times) { const c = chosen.filter((i) => opts[i].some((o) => o.start === t && o.sc >= opts[i][0].sc - 1.5)).length; if (c > commonN) { common = t; commonN = c; } }
  const days = G.schedule.map((s, i) => {
    let tr = null;
    if (chosen.includes(i)) { const o = (common != null && opts[i].find((x) => x.start === common && x.sc >= opts[i][0].sc - 1.5)) || opts[i][0]; tr = { start: o.start, min: dur, why: o.why.concat(o.start === common && commonN > 1 ? ["same time as your other sessions"] : []) }; }
    return { i, tr, info: dayInfo(i, { train: tr ? { start: tr.start, min: dur } : null }) };
  });
  // cooking: batch-cook on the 2 days with the most free time (spread out so food stays fresh), quick cooks on the rest
  const batch = [];
  for (const d of days.slice().sort((a, b) => b.info.cook.min - a.info.cook.min || (b.i >= 5) - (a.i >= 5))) {
    if (batch.length >= 2 || d.info.cook.min < 60) break;
    if (batch.every((x) => Math.min((x.i - d.i + 7) % 7, (d.i - x.i + 7) % 7) >= 2)) batch.push(d);
  }
  for (const d of days) { d.batch = batch.includes(d); d.cook = d.batch ? d.info.cook.min : Math.min(d.info.cook.min, 30); }
  if (!batch.length) notes.push("No day has 1 hour+ free at home to batch-cook. Free up one evening or weekend afternoon — it makes the whole week easier.");
  return { n, dur, days, notes, made: ymd(new Date()) };
}
function applySuggestion(S) {
  const G = goals();
  for (const d of S.days) {
    const s = G.schedule[d.i], m = d.info.meals;
    s.train = !!d.tr; if (d.tr) s.trainAt = hhmm(d.tr.start);
    s.cook = d.cook; if (s.l !== "out") s.l = m.lWhere === "home" ? "home" : "packed";   // your own "skip" and "eat out" choices stay
    if (s.d !== "out" || s.dAuto) { s.dAuto = m.dWhere === "out"; s.d = s.dAuto ? "out" : "home"; }
  }
}


// ───────────── the planner: the next 7 days from right now ─────────────
// 1) what's done, changed by you or already past stays  2) cooked food gets eaten first  3) batch-cook on days with time,
// quick cooks where there's a little  4) breakfasts, snacks and movement fill each day up to its target.
const PLAN_DAYS = 7;
// opts.extend = keep every day that's already planned and only fill the empty ones
function buildPlan(costW = 0, opts = {}) {
  const G = goals(), P = G.prefs, now = clock(), notes = [];
  const DI = {}, di = (d) => DI[d.date] || (DI[d.date] = dayInfo(d.wd, { date: d.date }));
  const days = Array.from({ length: PLAN_DAYS }, (_, o) => {
    const date = shift(now.date, o), wd = wdOf(date), s = G.schedule[wd];
    return { o, date, wd, s, locked: !!opts.extend && isPlanned(date), before: state.days[date]?.before || 0, items: [] };
  });
  // ── keep
  const old = new Map(days.map((d) => [d.date, o_items(d)]));
  function o_items(d) { return d.o === 0 || state.days[d.date]?.items ? dayItems(d.date) : []; }
  const cooksKept = new Set();
  for (const d of days) for (const x of old.get(d.date)) if (x.kind === "cook" && (d.locked || x.done || x.mine)) cooksKept.add(x.id);
  for (const d of days) d.items = old.get(d.date).filter((x) => {
    if (d.locked || x.done || x.kind === "event") return true;
    if (x.kind === "cook") return cooksKept.has(x.id);
    if (x.kind === "prep") return cooksKept.has(x.for);
    if (x.recipe && x.from && !cooksKept.has(x.from) && alive(findItem(x.from)?.it || { done: true })) return false;   // its cook is being re-planned
    if (x.mine) return !x.open;
    if (x.recipe && cooksKept.has(x.from)) return true;
    if (d.o === 0 && x.time < now.min && !state.days[d.date]) { d.before = (d.before || 0) + (x.kcal || 0); return false; }   // first day: what's already behind you isn't on the plan
    return d.o === 0 && x.time < now.min && !(x.open && x.recipe == null && !x.est);
  }).map((x) => ({ ...x }));
  const has = (d, kind, f = () => true) => d.items.some((x) => x.kind === kind && f(x));
  const later = (d, t) => d.o > 0 || t > now.min;
  for (const d of days) {
    if (d.locked) continue;
    for (const [t, kind, x] of movementItems(di(d), d.wd)) if (later(d, t)) {
      if ((kind === "train" || kind === "cardio") && has(d, kind)) continue;
      if (kind === "stretch" && has(d, kind, (y) => y.routine === x.routine && Math.abs(y.time - t) < 90)) continue;
      d.items.push({ id: uid(), time: t, kind, ...x });
    }
    d.items.sort((a, b) => a.time - b.time);
  }
  for (const d of days) { d.target = dayTarget(d.date, d.items); d.M = di(d).meals; }
  const mealTarget = (d) => Math.round(d.target * 0.32);   // lunch & dinner ≈ 32% each; breakfast + snacks fill the rest

  // ── open slots
  const slots = [];
  for (const d of days) if (!d.locked) for (const meal of MEALS) {
    if (has(d, meal)) continue;
    let t = meal === "lunch" ? d.M.l : d.M.d;
    if (!later(d, t)) { if (meal === "lunch" || now.min > di(d).bed - 75) continue; t = now.min + 20; }
    const out = (meal === "lunch" ? d.s.l : d.s.d) === "out";
    if (out) d.items.push({ id: uid(), time: t, kind: meal, label: "Eat out: protein-rich dish with rice or bread", kcal: 800, p: 35, out: true });
    else slots.push({ d, meal, t, id: uid() });
  }
  const put = (s, r, m, x) => { s.r = r; s.m = m; s.item = { id: s.id, time: s.t, kind: s.meal, ...mealItem(r, m, x) }; s.d.items.push(s.item); };
  const open = (s) => !s.item, sameDay = (s, id) => s.d.items.some((x) => MEAL_KINDS.includes(x.kind) && x.recipe === id);

  // ── cooked food first (oldest eat-by first; the freezer waits until something's missing)
  const left = usableLots().map((l) => ({ ...l, portions: l.portions / household(), by: eatBy(l) }));
  for (const d of days) for (const x of d.items) if (alive(x) && x.recipe && EAT_KINDS.includes(x.kind) && !(x.from && alive(findItem(x.from)?.it || { done: true }))) { let n = x.m; for (const l of left) if (l.recipe === x.recipe && n > 0) { const t = Math.min(l.portions, n); l.portions -= t; n -= t; } }
  const fromLots = (s, where) => {
    const c = left.filter((l) => l.where === where && l.portions >= 0.5 && l.by >= s.d.date);
    const l = c.find((y) => !sameDay(s, y.recipe)) || c[0]; if (!l) return false;
    const r = BY_ID[l.recipe]; let m = Math.min(l.portions, portionFor(r, mealTarget(s.d)));
    if (l.portions - m < 0.5) m = Math.min(2.5, l.portions);
    l.portions -= m; put(s, r, Math.round(m * 100) / 100, { from: l.cook || null, lot: l.id }); return true;
  };
  for (const s of slots) fromLots(s, "fridge");

  // ── choosing dishes
  const pool = RECIPES.filter((r) => isMain(r) && r.difficulty <= +P.maxDiff && (!P.veg || r.tags.some((t) => t.startsWith("veg"))));
  const usedR = new Set(days.flatMap((d) => d.items.map((x) => x.recipe)).filter(Boolean)), usedC = new Set();
  const costOf = new Map(pool.map((r) => [r.id, recipeCost(r)]));
  const avgCost = [...costOf.values()].reduce((s, c) => s + c, 0) / Math.max(1, pool.length) || 1;
  const recent = new Set(state.journal.filter((j) => daysBetween(j.date, now.date) < 10).map((j) => j.recipeId));
  const freshHere = (r) => { const f = r.ing.filter((i) => isFresh(i.a)); return f.length ? f.filter((i) => stockOf(i.k)).length / f.length : 0; };   // use what you've already bought
  const score = (r) => (r.nut.p / r.nut.kcal) * 100 + (r.tags.includes("batch") ? 2 : 0) + (r.store.freeze ? 1 : 0) + Math.random() * 3 - (usedC.has(r.country) ? 4 : 0) - (recent.has(r.id) ? 3 : 0) + (P.favs && isFav(r.id) ? 5 : 0) + 8 * freshHere(r) - costW * (costOf.get(r.id) / avgCost);
  const choose = (d, ok) => {
    const c = pool.filter((r) => !usedR.has(r.id) && !(d.o === 0 && r.advance.length) && ok(r)).map((r) => [r, score(r)]).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (c) { usedR.add(c.id); usedC.add(c.country); }
    return c;
  };
  const hh = household();
  // minutes you can really cook on a day, and when (today: only what's left of it)
  for (const d of days) {
    const D = di(d), at = D.cook.at ?? Math.max(toMin(d.s.wake) + 150, 600);
    d.cookAt = d.s.blocks?.length || eventsOn(d.date).length ? at : Math.max(toMin(d.s.wake) + 150, 600);
    d.cookMin = d.locked || has(d, "cook") ? 0 : +d.s.cook;
    if (d.o === 0 && d.cookAt < now.min + 15) {
      d.cookAt = Math.ceil((now.min + 15) / 5) * 5;
      const f = D.free.find((w) => w.home && w.start <= d.cookAt && d.cookAt < w.end) || D.free.find((w) => w.home && w.start > d.cookAt);
      if (f && f.start > d.cookAt) d.cookAt = f.start;
      d.cookMin = f ? Math.min(d.cookMin, Math.max(0, Math.min(f.end, D.bed - 60) - d.cookAt)) : 0;
      if (d.cookAt > 20 * 60) d.cookMin = 0;   // too late to shop and cook tonight: start tomorrow
    }
  }
  const mkCook = (d, time, dishes) => { const c = { id: uid(), kind: "cook", time, dishes: dishes.map((r) => ({ recipe: r.id, servings: 0 })) }; refreshCook(c); d.items.push(c); return c; };

  // ── batch days cover the meals until the next batch day
  let batch = days.filter((d) => d.cookMin >= 60);
  const need = () => slots.filter(open);
  if (!batch.length && need().length) { const best = days.filter((d) => d.cookMin >= 30).sort((a, b) => b.cookMin - a.cookMin)[0]; if (best) batch = [best]; else notes.push("No day has 30+ minutes to cook. Give one day an hour or more in You → Schedule and the plan gets much better."); }
  const first = need()[0];
  if (first && first.d.o < (batch[0]?.o ?? PLAN_DAYS)) {   // meals before the first batch day: cook a small batch on the earliest day with time
    const kick = days.filter((d) => d.o <= first.d.o + 1 && d.o < (batch[0]?.o ?? PLAN_DAYS) && d.cookMin >= 30).sort((a, b) => b.cookMin - a.cookMin || a.o - b.o)[0];
    if (kick) batch.unshift(kick);
  }
  const eatsFrom = (s, b) => s.d.o > b.o || (s.d.o === b.o && s.t + (s.meal === "lunch" ? 90 : 120) >= b.cookAt + 40 && (s.meal === "dinner" || b.cookAt < s.t));
  batch.forEach((b, bi) => {
    const next = batch[bi + 1];
    const win = need().filter((s) => eatsFrom(s, b) && !(next && eatsFrom(s, next)));
    const cooked = [], groups = ["lunch", "dinner"].map((m) => win.filter((s) => s.meal === m)).filter((g) => g.length);
    if (groups.length === 2 && win.length <= 2) groups.splice(0, 2, win);
    for (const g of groups) {
      const span = g[g.length - 1].d.o - b.o + 1;
      const r = choose(b, (r) => r.servings >= 4 && r.activeMin <= b.cookMin * 0.6 && r.totalMin <= b.cookMin * (b.o === 0 ? 1 : 2) && (r.store.fridge >= Math.min(span, 4) || r.store.freeze > 0));
      if (r) cooked.push({ r, g });
    }
    if (!cooked.length) return;
    const c = mkCook(b, b.cookAt, cooked.map((x) => x.r));
    for (const { r, g } of cooked) for (const s of g) {
      if (daysBetween(b.date, s.d.date) > Math.max(1, r.store.fridge) && !r.store.freeze) continue;
      const m = portionFor(r, mealTarget(s.d));
      if (s.d === b) s.t = Math.max(s.t, Math.min(b.cookAt + c.minutes, di(b).bed - 45));   // eat when it's ready
      put(s, r, m, { from: c.id }); c.dishes.find((x) => x.recipe === r.id).servings += m * hh;
    }
  });
  // ── a little time: one quick dinner, plus tomorrow's lunch if it keeps
  for (const d of days.filter((d) => d.cookMin >= 15 && !has(d, "cook"))) {
    const s = need().find((x) => x.d === d && x.meal === "dinner") || need().find((x) => x.d === d && x.meal === "lunch");
    if (!s) continue;
    const D = di(d), packed = s.meal === "lunch" && D.leave != null && D.leave < s.t;   // cooked before you leave
    const lim = packed ? Math.min(Math.max(d.cookMin, 20), D.leave - D.wake - 20) : Math.max(d.cookMin, 20);
    if (lim < 10) continue;
    const r = choose(d, (r) => r.totalMin <= lim && r.activeMin <= Math.max(d.cookMin, 15));
    if (!r) continue;
    const m = portionFor(r, mealTarget(d)), nx = need().find((x) => x.d.o === d.o + 1 && x.meal === "lunch");
    const two = nx && r.store.fridge >= 2;
    let at = (packed ? D.leave : s.t) - r.totalMin - 5;
    if (d.o === 0 && at < now.min + 5) { at = now.min + 5; s.t = Math.max(s.t, at + r.totalMin + 5); }
    const c = mkCook(d, at, [r]); c.dishes[0].servings = m * hh * (two ? 2 : 1);
    put(s, r, m, { from: c.id }); if (two) put(nx, r, m, { from: c.id });
  }
  // ── still empty: the freezer, then a frozen portion of an earlier batch
  for (const s of need()) {
    if (fromLots(s, "freezer")) continue;
    const src = days.flatMap((d) => (d.locked ? [] : d.items.filter((c) => c.kind === "cook" && alive(c)).map((c) => ({ d, c })))).find(({ d, c }) => (d.o < s.d.o || (d === s.d && c.time + c.minutes <= s.t + 30)) && c.dishes.some((x) => BY_ID[x.recipe].store.freeze));
    if (src) { const dish = src.c.dishes.find((x) => BY_ID[x.recipe].store.freeze), r = BY_ID[dish.recipe], m = portionFor(r, mealTarget(s.d)); dish.servings += m * hh; put(s, r, m, { from: src.c.id }); continue; }
    s.d.items.push({ id: s.id, time: s.t, kind: s.meal, open: true, label: s.meal[0].toUpperCase() + s.meal.slice(1), kcal: 0, p: 0 });
    notes.push(`${dayName(s.d.date)}: ${s.meal} has no dish yet. Pick something quick, or plan to eat out.`);
  }
  for (const d of days) for (const x of d.items) if (x.kind === "cook" && alive(x) && !cooksKept.has(x.id)) for (const y of x.dishes) y.servings = Math.max(1, Math.ceil(y.servings * 2) / 2);

  // ── breakfasts, snacks, evening prep
  for (const d of days) if (!d.locked) {
    const D = di(d), M = d.M, add = (t, kind, x) => d.items.push({ id: uid(), time: t, kind, ...x });
    const lunch = d.items.find((x) => x.kind === "lunch"), dinner = d.items.find((x) => x.kind === "dinner"), train = d.items.find((x) => x.kind === "train" && !x.skipped);
    if (d.s.b !== "skip" && !has(d, "breakfast") && later(d, M.b)) {
      const id = d.o > 0 && (M.bGrab || +d.s.cook <= 20) ? "oats" : d.o % 2 ? "eggs-toast" : "yogurt-bowl";
      add(M.b, "breakfast", snackItem(id));
      if (id === "oats") { const p = days[d.o - 1], t = Math.min(di(p).bed - 40, 21 * 60 + 30); if (!p.items.some((x) => x.oats)) p.items.push({ id: uid(), kind: "prep", oats: true, time: p.o === 0 ? Math.max(t, now.min + 5) : t, label: "Make overnight oats for tomorrow (2 min)" }); }
    }
    if (train && !train.done && M.pre != null && later(d, M.pre) && !has(d, "snack", (x) => x.addon === "banana")) add(M.pre, "snack", { ...snackItem("banana"), note: "before training" });
    let total = d.items.filter((x) => !x.skipped).reduce((a, x) => a + (x.kcal || 0), d.before || 0), n = d.items.filter((x) => x.kind === "snack").length;
    const cap = 4, take = (id, t, note) => { const x = snackItem(id); add(t, "snack", { ...x, note }); total += x.kcal; n++; };
    if (train && later(d, train.end + 15) && d.target - total >= 150 && n < cap) {
      const gap = d.target - total, gaining = +G.profile.goal > 0 || +G.profile.custom > 0;
      take(!gaining ? "shake-lean" : gap >= 650 ? "shake-gainer" : "shake-whey", train.end + 15, "after training");
    }
    let ids = ["shake-greek", "trail-mix", "pb-toast", "milk", "shake-sinh-to-bo", "yogurt-bowl", "olive-oil"].filter((id) => snackInfo(id));
    ids = ids.slice(d.wd % ids.length).concat(ids.slice(0, d.wd % ids.length));
    if (costW > 0) ids.sort((x, y) => addonCost(x) / snackInfo(x).kcal - addonCost(y) / snackInfo(y).kcal);
    const lt = lunch?.time ?? M.l, dt = dinner?.time ?? M.d, eats = () => d.items.filter((x) => EAT_KINDS.includes(x.kind)).map((x) => x.time);
    const times = [...M.snacks, lt + 180, M.b + 180, dt + 120].filter((t) => later(d, t) && t < D.bed - 40 && !D.busy.some((b) => t > b.start && t < b.end));
    for (const id of ids) {
      const gap = d.target - total; if (gap < 150 || n >= cap) break;
      if (snackInfo(id).kcal > gap + 150) continue;
      const t = times.find((y) => eats().every((e) => Math.abs(e - y) >= 45)); if (t == null) break;
      take(id, t);
    }
    if (d.target - total >= 200 && n < cap + 1 && later(d, D.bed - 45) && SHAKE_BY_ID["shake-bedtime"] && !has(d, "snack", (x) => x.addon === "shake-bedtime")) take("shake-bedtime", D.bed - 45, "before bed");
    for (const c of d.items.filter((x) => x.kind === "cook" && alive(x) && !cooksKept.has(x.id))) for (const y of c.dishes) for (const st of BY_ID[y.recipe].advance) if (d.o > 0) { const p = days[d.o - 1]; p.items.push({ id: uid(), kind: "prep", for: c.id, time: p.o === 0 ? Math.max(21 * 60, now.min + 10) : 21 * 60, label: `For tomorrow’s ${BY_ID[y.recipe].name}: ${st.t}` }); }
    D.notes.forEach((x) => { if (!notes.includes(x)) notes.push(x); });
  }
  for (const d of days) { d.items.sort((a, b) => a.time - b.time); d.kcal = d.items.filter((x) => !x.skipped).reduce((t, x) => t + (x.kcal || 0), 0); d.p = d.items.filter((x) => !x.skipped).reduce((t, x) => t + (x.p || 0), 0); }
  const T = calcTargets(), low = days.filter((d) => d.o > 0 && d.p < T.protein - 20);
  if (low.length) notes.push(`Protein is a bit low on ${low.map((d) => DAYS[d.wd]).join(", ")}. Swap a snack for a whey or Greek-yogurt shake.`);
  const all = days.flatMap((d) => d.items.filter(alive));
  const cost = hh * all.reduce((s, x) => s + (x.kind === "cook" ? x.dishes.reduce((t, y) => t + recipeCost(BY_ID[y.recipe]) * y.servings, 0) / hh : (x.recipe ? sideCost(BY_ID[x.recipe]) : 0) + (x.addon ? addonCost(x.addon) : 0)), 0);
  return { days, notes, cost };
}
// The whole thing: pick training times and cook days from your free time, build, stay in budget. Nothing is saved until commitPlan.
function makePlan(opts = {}) {
  const G = goals(), C = cmt(), budget = +state.settings.weeklyBudget || 0;
  let S = null;
  if (!opts.extend && G.prefs.autoTimes !== false) { if (!+C.perWeek) G.schedule.forEach((s) => (s.train = false)); S = suggestWeek(+C.perWeek); applySuggestion(S); }
  let best = buildPlan(0, opts);
  if (budget && best.cost > budget) {
    for (const w of [2, 4, 8, 16]) for (let t = 0; t < 3 && best.cost > budget; t++) { const c = buildPlan(w, opts); if (c.cost < best.cost) best = c; }
    if (best.cost > budget) best.notes.push(`Even the cheapest plan found is about ${fmtMoney(best.cost)}, over your ${fmtMoney(budget)} budget. More lentil and bean dishes help, or check your prices at the bottom of Shop.`);
  }
  if (S) { best.notes.unshift(...S.notes); best.why = S.days.filter((d) => d.tr).map((d) => `${DAYS[d.i]} ${hhmm(d.tr.start)}: ${d.tr.why.filter(Boolean).join("; ") || "best free window"}`); }
  else best.why = opts.extend ? state.planInfo?.why : null;
  return best;
}
const planSig = () => { const G = goals(), w = W(); return JSON.stringify([G.profile, G.schedule, cmt(), G.prefs, w.equip, w.level, w.wgoal, w.sessionMin, w.limits, w.cardio, household()]); };
function commitPlan(R) {
  for (const d of R.days) state.days[d.date] = { water: waterOf(d.date), planned: true, items: d.items, ...(d.before ? { before: d.before } : {}) };
  state.planInfo = { made: ymd(new Date()), notes: R.notes, why: R.why || null, cost: R.cost, sig: planSig() };
  goals().setupDone = true; save();
}
const lastPlanned = () => Object.keys(state.days).filter((d) => isPlanned(d) && d >= todayS()).sort().pop() || null;
const planStale = () => !!state.planInfo && !!lastPlanned() && state.planInfo.sig !== planSig();

// One cook, many dishes: hands-on steps can't overlap, hands-off steps run in parallel (dish with most work left goes first).
function schedule(recipes) {
  const jobs = recipes.map((r, i) => ({ i, r, steps: r.st.filter((s) => s.min < 240), idx: 0, ready: 0 }));
  const remaining = (j) => j.steps.slice(j.idx).reduce((a, s) => a + s.min, 0);
  const out = []; let hands = 0;
  for (let guard = 0; guard < 1000 && jobs.some((j) => j.idx < j.steps.length); guard++) {
    for (const j of jobs) while (j.idx < j.steps.length && !j.steps[j.idx].active) {
      const s = j.steps[j.idx]; out.push({ j, s, start: j.ready, end: j.ready + s.min }); j.ready += s.min; j.idx++;
    }
    const cands = jobs.filter((j) => j.idx < j.steps.length);
    if (!cands.length) break;
    const avail = cands.filter((j) => j.ready <= hands);
    const pick = avail.length ? avail.sort((a, b) => remaining(b) - remaining(a))[0] : cands.sort((a, b) => a.ready - b.ready || remaining(b) - remaining(a))[0];
    const s = pick.steps[pick.idx], start = Math.max(pick.ready, hands);
    out.push({ j: pick, s, start, end: start + s.min }); hands = start + s.min; pick.ready = hands; pick.idx++;
  }
  return out;
}

