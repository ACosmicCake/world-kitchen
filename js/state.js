/* One shared plan and one kitchen. Every screen reads and changes these through the functions below.

   state.days["2026-12-24"] = { water, planned, items: [item] }
   item = { id, time (min after midnight), kind, label?, done?, skipped?, mine? (you added/changed it: re-planning keeps it), … }
     breakfast | lunch | dinner | snack : { recipe, m (portions), from: cook id, side, addon, kcal, p, open: true when a dish still has to be picked }
     cook    : { dishes: [{ recipe, servings }], minutes, hands }
     train   : { name, end, burn }      cardio: { end, burn }
     stretch : { routine }              prep  : { for: cook id }        event: { label, end } (one-off appointment)
   state.cooked = [{ id, recipe, portions, date, where: "fridge" | "freezer", cook }]   cooked food ready to eat
   state.pantry[key] = { name, aisle, added, amt?: { unit: quantity } }                 fresh food tracks what you bought
*/
"use strict";

const STATE_KEYS = ["days", "cooked", "journal", "extras", "settings", "pantry", "goals", "workout", "favorites", "planInfo"];
let state = {
  days: store.get("days", null),
  cooked: store.get("cooked", []),
  journal: store.get("journal", []),       // [{id, recipeId, date, rating, good, next, cook}]
  extras: store.get("extras", []),         // grocery items you typed yourself
  settings: store.get("settings", { household: 1 }),
  pantry: store.get("pantry", {}),
  favorites: store.get("favorites", []),
  workout: store.get("workout", { equip: "gym", level: "beginner", log: {} }),
  goals: store.get("goals", null),         // profile, weekly schedule, commute, preferences, weigh-ins
  planInfo: store.get("planInfo", null),   // about the last plan: when, notes, why, cost, sig
  filters: { q: "", type: "recipes", country: "", diff: 0, maxTime: 0, tag: "", sort: "best", cat: "", muscle: "", pattern: "", mine: false, stype: "", show: 12 },
};
const save = () => { for (const k of STATE_KEYS) store.set(k, state[k]); };

// ───────────── time: your day ends at your bedtime, not at midnight ─────────────
const wdOf = (date) => (parseYmd(date).getDay() + 6) % 7;
const shift = (date, n) => ymd(addDays(parseYmd(date), n));
const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
let fakeNow = null;   // tests only
function clock() {
  const d = fakeNow ? new Date(fakeNow) : new Date(), min = d.getHours() * 60 + d.getMinutes(), y = ymd(addDays(d, -1));
  const s = goals().schedule[wdOf(y)]; let bed = toMin(bedOf(s));
  if (bed <= toMin(s.wake) + 60) bed += 1440;
  return bed > 1440 && min < bed - 1440 ? { date: y, min: min + 1440 } : { date: ymd(d), min };
}
const todayS = () => clock().date;
function dayName(date, long) {
  const n = daysBetween(todayS(), date);
  if (n === 0) return "Today"; if (n === 1) return "Tomorrow"; if (n === -1) return "Yesterday";
  return parseYmd(date).toLocaleDateString(undefined, long ? { weekday: "long", month: "short", day: "numeric" } : { weekday: "short", month: "short", day: "numeric" });
}

// ───────────── the day plan ─────────────
const MEAL_KINDS = ["breakfast", "lunch", "dinner"];
const EAT_KINDS = [...MEAL_KINDS, "snack"];
const eventsOn = (date) => (state.days?.[date]?.items || []).filter((x) => x.kind === "event" && !x.skipped).map((x) => ({ id: x.id, kind: "other", label: x.label, from: hhmm(x.time), to: hhmm(x.end) }));
const snackInfo = (id) => (SHAKE_BY_ID[id] ? { name: SHAKE_BY_ID[id].name, kcal: SHAKE_BY_ID[id].nut.kcal, p: SHAKE_BY_ID[id].nut.p } : ADDON[id]);
const alive = (x) => !x.done && !x.skipped;

// Before you plan a date, its items come straight from your weekly schedule. They're stored once you touch the day.
function baseItems(date) {
  const wd = wdOf(date), D = dayInfo(wd, { date }), M = D.meals, s = goals().schedule[wd], T = calcTargets(), out = [];
  const add = (time, kind, x) => out.push({ id: `b${out.length}-${date}`, time, kind, ...x });
  const est = (f) => ({ kcal: Math.round(T.target * f / 10) * 10, p: Math.round(T.protein * f), est: true });
  if (s.b !== "skip") add(M.b, "breakfast", { label: "Breakfast", ...est(0.22) });
  add(M.l, "lunch", { label: "Lunch", open: true, ...est(0.32) });
  add(M.d, "dinner", { label: "Dinner", open: true, ...est(0.32) });
  if (M.pre != null) add(M.pre, "snack", snackItem("banana"));
  M.snacks.slice(0, 1).forEach((t) => add(t, "snack", { label: "Snack", ...est(0.14) }));
  movementItems(D, wd).forEach(([t, k, x]) => add(t, k, x));
  return out.sort((a, b) => a.time - b.time);
}
const snackItem = (id) => { const a = snackInfo(id); return { addon: id, label: a.name, kcal: a.kcal, p: a.p }; };
// training, cool-down, cardio and stretches for a weekday
function movementItems(D, wd) {
  const out = [], wo = D.train ? workoutForDay(wd) : null;
  if (D.train) { const n = wo ? wo.minutes : 60; out.push([D.train.start, "train", { name: wo ? wo.name : "Workout", end: D.train.start + n, burn: wo ? wo.kcal : sessionKcal(n) }]); out.push([D.train.end, "stretch", { routine: "cooldown" }]); }
  if (D.cardioMin && D.cardioAt != null) { const c = cardioPlan(); out.push([D.cardioAt, "cardio", { label: c.opt.name, end: D.cardioAt + D.cardioMin, burn: c.kcalFor(D.cardioMin) }]); }
  for (const s of D.stretch) out.push([s.t, "stretch", { routine: s.routine, note: s.routine === "desk" ? s.label.replace(/ \(≈.*\)/, "") : "" }]);
  return out;
}
function storedDay(date) {   // the stored day, created from your schedule on first change
  if (!state.days[date]) state.days[date] = { water: 0, items: baseItems(date), planned: false };
  if (!state.days[date].items) state.days[date].items = baseItems(date);
  return state.days[date];
}
const dayItems = (date) => state.days[date]?.items || baseItems(date);
const isPlanned = (date) => !!state.days[date]?.planned;
const waterOf = (date) => state.days[date]?.water || 0;
// classes, work and commute always come live from your schedule
function busyItems(date) {
  return dayInfo(wdOf(date), { date }).busy.filter((b) => !eventsOn(date).some((e) => e.id === b.id)).map((b) => ({ id: "busy", kind: "busy", time: b.start, end: b.end, label: b.label, sub: b.kind }));
}
const agenda = (date) => [...busyItems(date), ...dayItems(date)].sort((a, b) => a.time - b.time || (b.kind === "busy") - (a.kind === "busy"));
function findItem(id) {
  for (const [date, d] of Object.entries(state.days)) { const it = (d.items || []).find((x) => x.id === id); if (it) return { date, it }; }
  const date = id.slice(id.indexOf("-") + 1);
  if (id[0] === "b" && /^\d{4}-/.test(date)) { const it = storedDay(date).items.find((x) => x.id === id); if (it) return { date, it }; }
  return null;
}
function addItem(date, x) { const it = { id: uid(), ...x }; storedDay(date).items.push(it); sortDay(date); return it; }
const sortDay = (date) => state.days[date].items.sort((a, b) => a.time - b.time);
const dropItem = (id) => { const f = findItem(id); if (f) state.days[f.date].items = state.days[f.date].items.filter((x) => x.id !== id); };
const mealItem = (r, m, extra = {}) => ({ recipe: r.id, m, side: r.side || null, kcal: mealKcal(r, m), p: mealP(r, m), ...extra });

// food target for a date: base target + what that day's training burns (never on top of a fixed number you typed)
function dayTarget(date, items = dayItems(date)) {
  const T = calcTargets();
  if (+goals().profile.custom > 0) return T.target;
  const cm = activeCommuteMin(wdOf(date));
  const commute = cm ? Math.round((window.CARDIO_OPTIONS[cmt().mode === "bike" ? "cycle" : "walk"].met - 1) * goals().profile.weight * cm / 60) : 0;
  return T.target + commute + items.filter((x) => x.burn && !x.skipped).reduce((t, x) => t + x.burn, 0);
}
const eatenOn = (date) => dayItems(date).filter((x) => x.done && x.kcal).reduce((t, x) => ({ kcal: t.kcal + x.kcal, p: t.p + (x.p || 0) }), { kcal: 0, p: 0 });
const plannedKcal = (date) => dayItems(date).filter((x) => !x.skipped && x.kcal && !(x.open && !x.est)).reduce((t, x) => t + x.kcal, 0);

const itemTitle = (x) => {
  if (x.recipe) return BY_ID[x.recipe]?.name || x.label || "Meal";
  if (x.kind === "cook") return `Cook ${x.dishes.map((d) => BY_ID[d.recipe]?.name).join(" + ")}`;
  if (x.kind === "train") return x.name;
  if (x.kind === "stretch") return x.routine === "cooldown" ? "Cool-down stretch" : STR_ROUT[x.routine]?.name || "Stretch";
  return x.label || x.kind;
};
// Is there food for this meal? Returns a short problem or "".
function mealIssue(date, x) {
  if (!alive(x) || !MEAL_KINDS.includes(x.kind)) return "";
  if (x.open && !x.out) return "Pick a dish";
  if (!x.recipe) return "";
  const lots = state.cooked.filter((l) => l.recipe === x.recipe && l.portions > 0.1);
  if (lots.length) return "";
  const c = x.from && findItem(x.from);
  if (!c || c.it.skipped) return "Not cooked";
  if (c.it.done) return "All eaten";
  return c.date > date || (c.date === date && c.it.time > x.time) ? `Cooking is later (${c.date === date ? hhmm(c.it.time) : dayName(c.date)})` : "";
}

// ───────────── the kitchen: cooked food + ingredients ─────────────
const FRESH_DAYS = { seafood: 3, meat: 5, bakery: 7, produce: 10, dairy: 14, frozen: 90 };
const isFresh = (aisle) => FRESH_AISLES.includes(aisle);
function stockOf(k) {   // pantry entry you can still count on (fresh food expires)
  const s = state.pantry[k];
  if (!s) return null;
  return isFresh(s.aisle) && s.added && daysBetween(s.added, todayS()) > (FRESH_DAYS[s.aisle] || 7) ? null : s;
}
const eatBy = (l) => { const r = BY_ID[l.recipe]; return l.where === "freezer" ? ymd(addDays(parseYmd(l.date), Math.round((r.store.freeze || 1) * 30))) : shift(l.date, Math.max(1, r.store.fridge)); };
const usableLots = () => state.cooked.filter((l) => BY_ID[l.recipe] && l.portions > 0.1 && eatBy(l) >= todayS()).sort((a, b) => eatBy(a).localeCompare(eatBy(b)));
const stockNote = (k) => { const s = stockOf(k); return s ? s.amt ? Object.entries(s.amt).map(([u, q]) => `${fmtQty(q, u)} ${u}`.trim()).join(" + ") : "have it" : ""; };

const recipeLines = (id, servings) => { const r = BY_ID[id]; return r.ing.map((i) => ({ k: i.k, n: i.n, a: i.a, u: i.u, q: i.q == null ? null : i.q * servings / r.servings, for: r.name })); };
// what a breakfast / snack / side is made of, so it lands on the grocery list too
const ADDON_LINES = {
  "pb-toast": ["70|g|sandwich bread|bakery", "2|tbsp|peanut butter|pantry"], oats: ["80|g|rolled oats|pantry", "250|ml|whole milk|dairy", "1||banana|produce", "1|tbsp|peanut butter|pantry"],
  "eggs-toast": ["3||eggs|dairy", "70|g|sandwich bread|bakery"], "yogurt-bowl": ["200|g|greek yogurt|dairy", "50|g|granola|pantry", "1|tbsp|honey|pantry"],
  "trail-mix": ["60|g|mixed nuts & dried fruit|pantry"], milk: ["300|ml|whole milk|dairy"], "olive-oil": ["1|tbsp|olive oil|pantry"], banana: ["1||banana|produce", "300|ml|whole milk|dairy"],
  "side:rice": ["75|g|jasmine or short-grain rice|pantry"], "side:bread": ["80|g|bread / tortillas|bakery"],
};
function addonLines(id) {
  const name = id.startsWith("side:") ? "Sides" : snackInfo(id)?.name.replace(/ \(.*/, "") || id;
  const src = SHAKE_BY_ID[id] ? SHAKE_BY_ID[id].ing : (ADDON_LINES[id] || []).map((l) => { const [q, u, n, a] = l.split("|"); return { q: +q, u, n, a, k: ingKey(n) }; });
  return src.filter((i) => !["water", "ice"].includes(i.k)).map((i) => ({ k: i.k, n: i.n, a: i.a, u: i.u, q: i.q, for: name }));
}
const itemLines = (x) => (x.kind === "cook" ? x.dishes.flatMap((d) => recipeLines(d.recipe, d.servings)) : [...(x.addon ? addonLines(x.addon) : []), ...(x.recipe && x.side ? addonLines("side:" + x.side) : [])]);
// use up fresh ingredients (remembers how much, so un-ticking puts them back)
function useUp(x) {
  x.used = [];
  for (const i of itemLines(x)) {
    const s = state.pantry[i.k];
    if (!s?.amt || i.q == null || !s.amt[i.u]) continue;
    const n = Math.min(s.amt[i.u], i.q); s.amt[i.u] -= n; x.used.push([i.k, i.u, n, s.name, s.aisle, s.added]);
    if (s.amt[i.u] < 0.01) delete s.amt[i.u];
    if (!Object.keys(s.amt).length) delete state.pantry[i.k];
  }
}
function putBack(x) {
  for (const [k, u, n, name, aisle, added] of x.used || []) { const s = state.pantry[k] || (state.pantry[k] = { name, aisle, added, amt: {} }); if (s.amt) s.amt[u] = (s.amt[u] || 0) + n; }
  delete x.used;
}
// cooking puts portions in the fridge, and in the freezer when the plan eats them after they'd spoil
function stockCooked(date, x) {
  const meals = Object.entries(state.days).flatMap(([d, day]) => (day.items || []).filter((y) => y.from === x.id && alive(y)).map((y) => ({ d, y })));
  for (const dish of x.dishes) {
    const r = BY_ID[dish.recipe], keep = Math.max(1, r.store.fridge);
    const late = r.store.freeze ? meals.filter(({ d, y }) => y.recipe === r.id && daysBetween(date, d) > keep).reduce((t, { y }) => t + y.m * household(), 0) : 0;
    const freezer = Math.min(late, dish.servings), fridge = Math.round((dish.servings - freezer) * 100) / 100;
    if (fridge > 0) state.cooked.push({ id: uid(), recipe: r.id, portions: fridge, date, where: "fridge", cook: x.id });
    if (freezer > 0) state.cooked.push({ id: uid(), recipe: r.id, portions: freezer, date, where: "freezer", cook: x.id });
  }
}
function takePortions(x) {
  let need = x.m * household(); x.took = [];
  const lots = state.cooked.filter((l) => l.recipe === x.recipe && l.portions > 0).sort((a, b) => (b.id === x.lot) - (a.id === x.lot) || (b.cook === x.from) - (a.cook === x.from) || (a.where === "freezer") - (b.where === "freezer") || a.date.localeCompare(b.date));
  for (const l of lots) { if (need < 0.01) break; const n = Math.min(l.portions, need); l.portions = Math.round((l.portions - n) * 100) / 100; need -= n; x.took.push([{ ...l }, n]); }
  state.cooked = state.cooked.filter((l) => l.portions > 0.05);
}
function returnPortions(x) {
  for (const [lot, n] of x.took || []) { const l = state.cooked.find((y) => y.id === lot.id); if (l) l.portions = Math.round((l.portions + n) * 100) / 100; else state.cooked.push({ ...lot, portions: n }); }
  delete x.took;
}
// The one place where something becomes done (or not done): kitchen, calories, journal and groceries all follow.
function setDone(id, on = true) {
  const f = findItem(id); if (!f || !!f.it.done === on) return f;
  const { date, it } = f; it.done = on; delete it.skipped;
  if (it.kind === "cook") {
    if (on) { useUp(it); stockCooked(date, it); }
    else { state.cooked = state.cooked.filter((l) => l.cook !== it.id); putBack(it); state.journal = state.journal.filter((j) => j.cook !== it.id); }
  } else if (EAT_KINDS.includes(it.kind)) {
    if (on) {
      const c = it.from && findItem(it.from);   // you ate it, so it must have been cooked
      if (it.recipe && c && alive(c.it) && c.it.dishes?.some((d) => d.recipe === it.recipe) && (c.date < date || (c.date === date && c.it.time <= it.time))) setDone(it.from, true);
      useUp(it); if (it.recipe) takePortions(it);
    } else { putBack(it); returnPortions(it); }
  }
  return f;
}
function skipItem(id) { const f = findItem(id); if (!f) return; if (f.it.done) setDone(id, false); f.it.skipped = !f.it.skipped; f.it.mine = true; }

// ───────────── changing the plan ─────────────
// A meal no longer uses its cook's portions: cook less, and drop the dish (or the whole cook) when nobody needs it.
function releaseFood(x) {
  const c = x.from && findItem(x.from);
  if (!x.recipe || !c || c.it.done) return;
  const d = c.it.dishes.find((y) => y.recipe === x.recipe); if (!d) return;
  const others = Object.values(state.days).flatMap((day) => day.items || []).filter((y) => y.id !== x.id && y.from === x.from && y.recipe === x.recipe && !y.skipped);
  if (!others.length) c.it.dishes = c.it.dishes.filter((y) => y !== d);
  else d.servings = Math.max(0.5, Math.ceil(others.reduce((t, y) => t + y.m, 0) * household() * 2) / 2);
  if (!c.it.dishes.length) { dropItem(c.it.id); dropPrepFor(c.it.id); } else refreshCook(c.it);
}
const household = () => Math.max(1, +state.settings.household || 1);
const dropPrepFor = (cookId) => { for (const d of Object.values(state.days)) if (d.items) d.items = d.items.filter((x) => x.for !== cookId || x.done); };
function refreshCook(c) {
  const rs = c.dishes.map((d) => BY_ID[d.recipe]);
  c.minutes = Math.round(Math.max(0, ...schedule(rs).map((x) => x.end))); c.hands = rs.reduce((t, r) => t + r.activeMin, 0);
}
function makeOpen(x) { for (const k of ["recipe", "m", "from", "lot", "side", "addon", "out", "took", "used", "est"]) delete x[k]; Object.assign(x, { open: true, kcal: 0, p: 0, label: x.kind[0].toUpperCase() + x.kind.slice(1), mine: false }); }
function removeItem(id) {
  const f = findItem(id); if (!f) return;
  if (f.it.done) setDone(id, false);
  if (f.it.kind === "cook") {
    for (const d of Object.values(state.days)) for (const x of d.items || []) if (x.from === id && !x.done) makeOpen(x);
    dropPrepFor(id); dropItem(id);
  } else if (f.it.kind === "lunch" || f.it.kind === "dinner") { releaseFood(f.it); if (f.it.recipe || f.it.out) makeOpen(f.it); else dropItem(id); }
  else dropItem(id);
}
function moveItem(id, date, time) {
  const f = findItem(id); if (!f) return;
  const { it } = f, len = it.end ? it.end - it.time : 0;
  if (date !== f.date) { storedDay(date); state.days[f.date].items = state.days[f.date].items.filter((x) => x !== it); state.days[date].items.push(it); }
  it.time = time; if (len) it.end = time + len; it.mine = true; delete it.skipped;
  if (it.kind === "train") { // its cool-down follows
    const cd = storedDay(f.date).items.find((x) => x.routine === "cooldown" && alive(x)); if (cd) { state.days[f.date].items = state.days[f.date].items.filter((x) => x !== cd); cd.time = it.end; state.days[date].items.push(cd); }
  }
  if (it.kind === "cook") { dropPrepFor(id); addPrep(date, it); }
  sortDay(f.date); sortDay(date);
}
// overnight soaks: remind you the evening before
function addPrep(date, c) {
  const eve = shift(date, -1), now = clock();
  for (const d of c.dishes) for (const st of BY_ID[d.recipe].advance) {
    if (eve < now.date) continue;
    addItem(eve, { kind: "prep", time: eve === now.date ? Math.max(21 * 60, now.min + 10) : 21 * 60, label: `For tomorrow’s ${BY_ID[d.recipe].name}: ${st.t}`, for: c.id });
  }
}
// "Which slot is this?" → the lunch/dinner item of a date (created if missing)
function slotFor(date, meal) {
  const day = storedDay(date), x = day.items.find((y) => y.kind === meal && !y.done) || null;
  if (x) return x;
  const M = dayInfo(wdOf(date), { date }).meals;
  return addItem(date, { kind: meal, time: { breakfast: M.b, lunch: M.l, dinner: M.d }[meal], open: true, label: meal, kcal: 0, p: 0 });
}
function setMeal(x, r, m, extra) { releaseFood(x); makeOpen(x); delete x.open; delete x.label; delete x.skipped; Object.assign(x, mealItem(r, m, extra), { mine: true }); }
// Cook a dish for a meal; optionally let the leftovers fill the next empty meals while they're still good.
function planRecipe(recipeId, date, meal, servings, leftovers = true) {
  const r = BY_ID[recipeId], x = slotFor(date, meal), hh = household();
  const m = Math.min(portionFor(r, dayTarget(date) * 0.32), Math.max(0.5, servings / hh));
  const now = clock(), t = Math.max(x.time - r.totalMin - 5, 0);
  setMeal(x, r, m);
  const c = addItem(date, { kind: "cook", time: t, dishes: [{ recipe: r.id, servings }], mine: true });
  refreshCook(c);
  if (date === now.date && t < now.min) { c.time = now.min; x.time = Math.max(x.time, now.min + r.totalMin + 5); sortDay(date); }
  x.from = c.id;
  let left = servings / hh - m, used = 0;
  if (leftovers) for (let n = 0; n <= Math.max(1, r.store.fridge) && left >= 0.75; n++) {
    const d = shift(date, n);
    for (const mk of MEALS) {
      if (left < 0.75 || (n === 0 && (mk === meal || MEALS.indexOf(mk) < MEALS.indexOf(meal)))) continue;
      if (daysBetween(now.date, d) > 6) continue;
      const y = dayItems(d).find((z) => z.kind === mk && z.open && alive(z)); if (!y) continue;
      const slot = findItem(y.id).it, pm = Math.min(left, portionFor(r, dayTarget(d) * 0.32));
      setMeal(slot, r, pm, { from: c.id }); left -= pm; used++;
    }
  }
  addPrep(date, c);
  return { cook: c, leftoverMeals: used, spare: Math.max(0, Math.round(left * hh * 4) / 4), soak: r.advance.length > 0 && date <= now.date };
}
function eatLot(lotId, date, meal) {   // schedule a cooked portion for a meal
  const l = state.cooked.find((y) => y.id === lotId), r = BY_ID[l.recipe], x = slotFor(date, meal);
  const free = l.portions / household() - reservedFor(l.recipe, x.id);
  setMeal(x, r, Math.min(portionFor(r, dayTarget(date) * 0.32), Math.max(0.5, free > 0.4 ? free : l.portions / household())), { from: l.cook || null, lot: l.id });
  return x;
}
// portions of a cooked dish that upcoming meals already count on
const reservedFor = (recipe, notId) => Object.entries(state.days).filter(([d]) => d >= todayS()).flatMap(([, d]) => d.items || []).filter((y) => y.id !== notId && y.recipe === recipe && alive(y) && EAT_KINDS.includes(y.kind) && !(y.from && alive(findItem(y.from)?.it || { done: true }))).reduce((t, y) => t + y.m, 0);

// ───────────── groceries: everything the plan still needs, minus what's in your kitchen ─────────────
function groceryList() {
  const need = {}, today = todayS();
  let firstCook = null;
  for (const [date, day] of Object.entries(state.days).sort()) {
    if (date < today) continue;
    for (const x of day.items || []) {
      if (!alive(x)) continue;
      if (x.kind === "cook" && !firstCook) firstCook = { date, time: x.time };
      const mult = x.kind === "cook" ? 1 : household();
      for (const i of itemLines(x)) {
        if (ALWAYS_HAVE.has(i.k)) continue;
        const key = i.k + "|" + i.u, it = need[key] || (need[key] = { key, k: i.k, name: i.n, unit: i.u, aisle: i.a, q: 0, hasQ: false, for: new Set(), first: date });
        if (i.q != null) { it.q += i.q * mult; it.hasQ = true; }
        it.for.add(i.for);
      }
    }
  }
  const list = Object.values(need).map((v) => {
    const s = stockOf(v.k), g = (q) => gramsFor({ q: v.hasQ ? q : null, u: v.unit, n: v.name, a: v.aisle }).g;
    const have = !s ? 0 : s.amt ? s.amt[v.unit] || 0 : Infinity;
    const buy = v.hasQ ? Math.max(0, v.q - have) : s ? 0 : null;       // null = "some" (no amount given)
    const got = buy !== null && buy <= Math.max(0.01, v.q * 0.02);
    const cost = (q) => (v.hasQ || v.aisle === "spice" ? lineCost({ k: v.k, n: v.name, a: v.aisle }, g(q)) : 0);
    return { ...v, for: [...v.for], buy, got, cost: got ? 0 : cost(buy), value: cost(v.q), perKg: pricePerKg(v.k, v.name, v.aisle) };
  });
  return { list, toBuy: list.filter((i) => !i.got), got: list.filter((i) => i.got), firstCook };
}
function markBought(line) {
  const base = ALL_INGS[line.k] || { name: line.name.replace(/\s*\(.*?\)/g, ""), aisle: line.aisle };
  const s = stockOf(line.k) || { name: base.name, aisle: line.aisle };
  s.added = todayS();
  if (isFresh(line.aisle) && line.buy != null) { s.amt = s.amt || {}; s.amt[line.unit] = (s.amt[line.unit] || 0) + line.buy; }
  state.pantry[line.k] = s;
}
function unBuy(line) { const s = state.pantry[line.k]; if (!s) return; if (s.amt) { delete s.amt[line.unit]; if (!Object.keys(s.amt).length) delete state.pantry[line.k]; } else delete state.pantry[line.k]; }

// ───────────── data from earlier versions ─────────────
const OLD_KEYS = ["plan", "journal", "freezer", "shopChecks", "extras", "settings", "pantry", "goals", "workout", "favorites", "daylog"];
function migrate(old) {
  const G = goals(), today = todayS(), days = {}, map = {};
  if ([1.375, 1.55].includes(+G.profile.activity)) G.profile.activity = 1.3;        // workouts are added per day now, so they no longer belong in here
  if (+G.profile.activity === 1.725) G.profile.activity = 1.45;
  for (const s of G.schedule) for (const b of s.blocks || []) if (!b.id) b.id = uid();
  state.days = days;
  const plan = (old.plan || []).filter((p) => BY_ID[p.recipeId]), res = G.result?.days || [];
  const done = new Set(old.daylog?.[today]?.done || []);
  const dates = [...new Set([...plan.map((p) => p.date), ...res.filter((d) => !d.past).map((d) => d.date)])].filter((d) => d >= today).sort();
  for (const date of dates) {
    const built = res.find((d) => d.date === date && !d.past), items = [], base = baseItems(date);
    const T = (k) => base.find((x) => x.kind === k)?.time ?? 720;
    for (const x of built?.items || []) {
      const o = { id: uid(), time: x.time, kcal: x.kcal || 0, p: x.p || 0, wasDone: done.has(`${x.kind}|${x.label}`) };
      if (x.kind === "breakfast" || x.kind === "snack") items.push({ ...o, kind: x.kind, label: x.label, ...(x.addon ? { addon: x.addon } : {}) });
      if (x.out) items.push({ ...o, kind: x.kind, label: "Eating out", out: true });
      if (x.kind === "prep") items.push({ ...o, kind: "prep", label: x.label });
    }
    if (!built) items.push(...base.filter((x) => ["breakfast", "snack"].includes(x.kind)).map((x) => ({ ...x, id: uid() })));
    items.push(...base.filter((x) => ["train", "cardio", "stretch"].includes(x.kind)).map((x) => ({ ...x, id: uid(), wasDone: x.kind === "train" ? (state.workout.sessions || []).some((s) => s.date === date) : date === today && [...done].some((k) => k.startsWith(x.kind + "|") && k.includes(x.label || (x.kind === "stretch" ? STR_ROUT[x.routine]?.name : "") || " ")) })));
    const cooks = plan.filter((p) => p.date === date && p.type === "cook"), preps = cooks.filter((p) => p.meal === "prep");
    const groups = [...(preps.length ? [preps] : []), ...cooks.filter((p) => p.meal !== "prep").map((p) => [p])];
    for (const g of groups) {
      const c = { id: uid(), kind: "cook", time: 0, dishes: g.map((p) => ({ recipe: p.recipeId, servings: p.servings })) };
      refreshCook(c); g.forEach((p) => (map[p.id] = c.id));
      const sess = G.result?.sessions?.find((s) => s.date === date);
      c.time = g[0].meal === "prep" ? sess?.start ?? 600 : Math.max(0, T(g[0].meal) - c.minutes - 5);
      c.wasDone = [...done].some((k) => k.startsWith("cook|") && k.includes(BY_ID[g[0].recipeId].name)) && date === today;
      items.push(c);
    }
    for (const meal of MEALS) {
      const p = plan.find((y) => y.date === date && y.meal === meal);
      if (p) { const r = BY_ID[p.recipeId], m = p.eat || 1; items.push({ id: uid(), kind: meal, time: built?.items.find((x) => x.kind === meal)?.time ?? T(meal), ...mealItem(r, m), from: p.type === "cook" ? map[p.id] : map[p.parent] || p.parent || null, wasDone: [...done].some((k) => k.startsWith(meal + "|")) && date === today }); }
      else if (!items.some((x) => x.kind === meal)) items.push({ id: uid(), kind: meal, time: T(meal), open: true, label: meal[0].toUpperCase() + meal.slice(1), kcal: 0, p: 0 });
    }
    days[date] = { water: old.daylog?.[date]?.water || 0, planned: true, items: items.sort((a, b) => a.time - b.time) };
  }
  if (old.daylog?.[today] && !days[today]) days[today] = { water: old.daylog[today].water || 0, planned: false, items: baseItems(today) };
  // food cooked before today that upcoming meals still count on, then the old freezer list
  for (const c of plan.filter((p) => p.type === "cook" && p.date < today)) {
    const rest = plan.filter((p) => p.parent === c.id && p.date >= today), n = rest.reduce((t, p) => t + (p.eat || p.servings || 1), 0);
    if (n) state.cooked.push({ id: uid(), recipe: c.recipeId, portions: n, date: c.date, where: rest.some((p) => p.type === "freezer") ? "freezer" : "fridge", cook: c.id });
  }
  for (const f of old.freezer || []) if (BY_ID[f.recipeId]) state.cooked.push({ id: uid(), recipe: f.recipeId, portions: f.portions, date: f.date || today, where: "freezer", cook: null });
  for (const x of days[today]?.items || []) if (x.wasDone && x.kind === "cook") { delete x.wasDone; setDone(x.id); }
  for (const d of Object.values(days)) for (const x of d.items) { if (x.wasDone) { delete x.wasDone; setDone(x.id); } else delete x.wasDone; }
  // groceries you had already ticked this week count as bought
  const checks = old.shopChecks?.[ymd(mondayOf(parseYmd(today)))] || {};
  for (const line of groceryList().toBuy) if (checks[line.key]) markBought(line);
  if (G.profileSet || G.schedule.some((s) => (s.blocks || []).length) || res.length || plan.length) G.setupDone = true;
  delete G.result; delete G.setupHidden; delete G.noCommit; delete G.suggest;
}
function loadState() {
  if (state.days) return;
  state.days = {};
  const raw = Object.fromEntries(OLD_KEYS.map((k) => [k, store.get(k, null)]));
  if (OLD_KEYS.some((k) => raw[k] != null)) {
    if (!localStorage.getItem("wk_backup_v1")) store.set("backup_v1", { app: "world-kitchen", version: 1, exported: new Date().toISOString(), ...raw });
    try { migrate(raw); } catch (e) { console.error("Could not carry over the old plan", e); state.days = {}; if (state.goals) delete state.goals.result; }
  }
  save();
}
// keep four months of past days
function pruneDays() { const cut = shift(todayS(), -120); for (const d of Object.keys(state.days)) if (d < cut) delete state.days[d]; }
