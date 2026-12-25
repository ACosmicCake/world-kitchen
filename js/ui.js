/* The shell: icons, sheets, undo, timers, resuming, and the item row + item sheet every screen shares. */
"use strict";

// ───────────── icons (drawn inline, so they work offline) ─────────────
const ICONS = {
  home: "M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5", calendar: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4", cart: "M3 4h2l2.5 12h11L21 8H6M9 20.5h.01M17 20.5h.01", search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21",
  user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4 3.5-6 8-6s8 2 8 6", check: "M5 12.5l5 5L20 7", plus: "M12 5v14M5 12h14", x: "M6 6l12 12M18 6L6 18", play: "M7 4.5v15l12-7.5z",
  flame: "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 1-3-1-5 2-9.500z", meal: "M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1-3 4-3 7v3h3m0-10v18", dumbbell: "M6 7v10M3 9.500v5M18 7v10M21 9.500v5M6 12h12",
  walk: "M13 4.500h.01M9 21l2.500-5.500L9.500 13l1-5 3 1.500 1.500 2.500 2.500.500M13.500 15.500L16 21M7 12l1-3 2.500-1", stretch: "M12 4.500h.01M4 9l8 1 8-1M12 10v5M12 15l-4 6M12 15l4 6", moon: "M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z",
  snack: "M12 7c-4-3-8 0-8 5s3.500 9 6 9c1 0 1.500-.5 2-.5s1 .5 2 .5c2.500 0 6-4 6-9s-4-8-8-5zM12 7c0-2 1-4 3-4", shake: "M6 8h12l-1.500 13h-9zM5 5h14v3H5zM14 5l1-3", sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5",
  book: "M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14", bag: "M4 8h16v12H4zM9 8V5h6v3", bus: "M5 4h14v13H5zM5 11h14M8 17v3M16 17v3M8 14h.01M16 14h.01", clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
  fridge: "M6 3h12v18H6zM6 10h12M9 6v1.500M9 13v3", snow: "M12 3v18M4 7.500l16 9M20 7.500l-16 9", back: "M14 6l-6 6 6 6", next: "M10 6l6 6-6 6", undo: "M4 9h10a5 5 0 0 1 0 10H9M8 5L4 9l4 4", heart: "M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500z",
  drop: "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z", trash: "M5 7h14M10 7V4h4v3M7 7l1 14h8l1-14", edit: "M4 20l1-4L16 5l3 3L8 19z", swap: "M4 8h14l-3-3M20 16H6l3 3", spark: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z", chart: "M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6", target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  cog: "M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4h4V5zM6 15v4h4v-4z", save: "M12 3v12M7 10l5 5 5-5M4 20h16", flask: "M9 3h6M10 3v6l-6 11h16L14 9V3M7.500 15h9", award: "M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM9 14l-1.500 7 4.500-2.500L16.500 21 15 14", alert: "M12 4L2.500 20h19zM12 10v4M12 17h.01",
};
const ico = (n, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.clock}"/></svg>`;
const KIND_ICON = { breakfast: "sun", lunch: "meal", dinner: "meal", snack: "snack", cook: "flame", train: "dumbbell", cardio: "walk", stretch: "stretch", prep: "moon", event: "calendar", busy: "clock" };
const BUSY_ICON = { class: "book", work: "bag", shift: "bag", commute: "bus", online: "book", study: "book" };
const itemIcon = (x) => (x.kind === "busy" ? BUSY_ICON[x.sub] || "clock" : x.addon && SHAKE_BY_ID[x.addon] ? "shake" : KIND_ICON[x.kind] || "clock");

// ───────────── sheets (pop-ups; they slide up from the bottom on phones) ─────────────
let lastFocus = null;
function openModal(html, narrow = false) {
  const card = $("#modal-card"), was = $("#modal").classList.contains("hidden");
  if (was) lastFocus = document.activeElement;
  card.className = "modal-card" + (narrow ? " narrow" : "");
  card.innerHTML = `<button class="close-x" data-close aria-label="Close">${ico("x")}</button>` + html;
  $("#modal").classList.remove("hidden"); document.body.classList.add("locked");
  $("#modal").scrollTop = 0; card.scrollTop = 0;
  if (was) card.focus({ preventScroll: true });
}
function closeModal() {
  if ($("#modal").classList.contains("hidden")) return;
  $("#modal").classList.add("hidden"); document.body.classList.remove("locked");
  if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
}
document.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { if (!$("#modal").classList.contains("hidden")) closeModal(); else if (!$("#cookmode").classList.contains("hidden")) pauseLive(); }
  // cards that act like buttons also work from the keyboard
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[role=button]")) { e.preventDefault(); e.target.click(); }
});

// ───────────── messages with Undo ─────────────
let toastT = null;
function toast(msg, undo) {
  const el = $("#toast"); clearTimeout(toastT);
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button id="toast-undo">Undo</button>` : ""}`; el.classList.add("on");
  if (undo) $("#toast-undo").onclick = () => { el.classList.remove("on"); undo(); };
  toastT = setTimeout(() => el.classList.remove("on"), undo ? 7000 : 3500);
}
// Every change goes through here: do it, save, redraw, and offer to take it back.
const SNAP = ["days", "cooked", "pantry", "journal", "extras", "goals", "planInfo"];
function change(msg, fn) {
  const snap = JSON.stringify(SNAP.map((k) => state[k])), r = fn();
  save(); redraw();
  const m = typeof msg === "function" ? msg(r) : msg;
  if (m) toast(m, () => { JSON.parse(snap).forEach((v, i) => (state[SNAP[i]] = v)); save(); redraw(); });
  return r;
}
function redraw() { const y = window.scrollY; route(false); window.scrollTo(0, y); }

// ───────────── kitchen timers (they survive a reload) ─────────────
let timers = store.get("timers", []).filter((t) => Date.now() - t.end < 36e5), audioCtx;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.35, 0.7].forEach((t) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.25, audioCtx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t + 0.3);
      o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.3);
    });
  } catch {}
}
function startTimer(label, minutes) { timers.push({ id: uid(), label, end: Date.now() + minutes * 60000, done: false }); store.set("timers", timers); drawTimers(); }
function drawTimers() {
  $("#timers").innerHTML = timers.map((t) => {
    const left = Math.max(0, Math.round((t.end - Date.now()) / 1000));
    return `<div class="timer ${t.done ? "done" : ""}"><div><div class="small">${esc(t.label)}</div><div class="t">${t.done ? "Done!" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</div></div><button data-kill="${t.id}" aria-label="Dismiss timer">${ico("x")}</button></div>`;
  }).join("");
  $$("[data-kill]").forEach((b) => b.onclick = () => { timers = timers.filter((t) => t.id !== b.dataset.kill); store.set("timers", timers); drawTimers(); });
}
setInterval(() => {
  if (!timers.length) return;
  for (const t of timers) if (!t.done && Date.now() >= t.end) { t.done = true; beep(); store.set("timers", timers); }
  drawTimers();
}, 1000);

// ───────────── cooking / workout in progress: pause, resume, survive a reload ─────────────
let wakeLock = null;
const stayAwake = () => { if (navigator.wakeLock && !wakeLock) navigator.wakeLock.request("screen").then((w) => (wakeLock = w)).catch(() => {}); };
const letSleep = () => { if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } };
const liveNow = () => store.get("live", null);
function keepLive(type, o) { const { timer, onDone, ...rest } = o; store.set("live", { type, ...rest, at: Date.now() }); }
const endLive = () => localStorage.removeItem("wk_live");
function hideStage() { clearInterval(WM?.timer); clearInterval(SM?.timer); $("#cookmode").classList.add("hidden"); document.body.classList.remove("locked"); letSleep(); }
function pauseLive() { hideStage(); if (SM) SM = null; redraw(); if (liveNow()) toast("Paused. Pick it up again from the bar at the top."); }
function resumeLive() {
  const L = liveNow(); if (!L) return;
  if (L.type === "workout") { WM = { ...L, timer: null }; if (WM.restEnd < Date.now()) WM.restEnd = 0; stayAwake(); drawWM(); }
  else startCookMode(L.recipe, { servings: L.servings, item: L.item, idx: L.idx });
}
function drawResume() {
  const L = liveNow(), el = $("#resume"), show = L && $("#cookmode").classList.contains("hidden");
  el.classList.toggle("hidden", !show); if (!show) return;
  const what = L.type === "workout" ? `${L.session.name}: ${L.done.length} set${L.done.length === 1 ? "" : "s"} done` : `Cooking ${BY_ID[L.recipe]?.name}: step ${L.idx + 1}`;
  el.innerHTML = `${ico(L.type === "workout" ? "dumbbell" : "flame")}<span class="grow">${esc(what)}</span><button class="btn sm primary" id="rs-go">Resume</button><button class="btn sm ghost" id="rs-end">${L.type === "workout" ? "End & save" : "Stop"}</button>`;
  $("#rs-go").onclick = resumeLive;
  $("#rs-end").onclick = () => { if (L.type === "workout") { WM = { ...L, timer: null }; finishWorkout(true); } else { endLive(); redraw(); } };
}

// ───────────── one row for every kind of item ─────────────
const kcalTxt = (x) => (x.kcal ? `${x.est ? "≈ " : ""}${x.kcal} kcal${x.p ? `, ${x.p} g protein` : ""}` : "");
function itemSub(date, x) {
  if (x.kind === "busy" || x.kind === "event") return `until ${hhmm(x.end)}`;
  if (x.kind === "cook") {
    const n = x.dishes.reduce((t, d) => t + d.servings, 0), meals = Object.values(state.days).flatMap((d) => d.items || []).filter((y) => y.from === x.id && !y.skipped).length;
    return `${fmtMin(x.minutes)}, ${fmtMin(x.hands)} hands-on · ${fmtPortion(n)}${meals > 1 ? ` for ${meals} meals` : ""}`;
  }
  if (x.kind === "train") return `about ${x.end - x.time} min · burns ≈ ${x.burn} kcal`;
  if (x.kind === "cardio") return `${x.end - x.time} min · burns ≈ ${x.burn} kcal`;
  if (x.kind === "stretch") { const r = STR_ROUT[x.routine]; return x.note || (x.routine === "cooldown" ? "≈ 5 min, for the muscles you trained" : r ? `≈ ${Math.max(1, Math.round(routineSec(routineItems(r)) / 60))} min` : ""); }
  const bits = [];
  if (x.recipe) { bits.push(fmtPortion(x.m) + (x.side ? ` + ${SIDES[x.side].label}` : "")); const l = !x.done && lotFor(x); if (l) bits.push(l.where === "freezer" ? "from the freezer" : "ready in the fridge"); }
  if (x.note) bits.push(x.note);
  if (kcalTxt(x) && !(x.open && !x.est)) bits.push(kcalTxt(x));
  return bits.join(" · ");
}
const lotFor = (x) => (x.from && !x.lot && findItem(x.from) && alive(findItem(x.from).it) ? null : lotOf(x));   // null: it still has to be cooked
const lotOf = (x) => state.cooked.find((l) => l.id === x.lot && l.portions > 0.1) || state.cooked.find((l) => l.recipe === x.recipe && l.portions > 0.1);
const fmtPortion = (n) => `${fmtQty(n, "") || 0} portion${n === 1 ? "" : "s"}`;
// the one obvious next step for an item
function mainAction(date, x) {
  if (x.done) return null;
  if (x.kind === "cook") return { a: "cook", l: "Start cooking", i: "play" };
  if (x.kind === "train") return { a: "train", l: "Start workout", i: "play" };
  if (x.kind === "stretch") return { a: "stretch", l: "Start", i: "play" };
  if (x.open && !x.est) return { a: "pick", l: "Pick a dish", i: "plus" };
  if (EAT_KINDS.includes(x.kind)) return { a: "done", l: x.kind === "snack" ? "Had it" : "I ate this", i: "check" };
  return { a: "done", l: "Done", i: "check" };
}
function itemRow(date, x, o = {}) {
  if (x.kind === "busy") return `<li class="it busy"><span class="t">${hhmm(x.time)}</span><span class="ck">${ico(itemIcon(x))}</span><span class="b"><b>${esc(x.label)}</b><small>until ${hhmm(x.end)}</small></span></li>`;
  const issue = mealIssue(date, x), cls = [x.done ? "done" : "", x.skipped ? "skipped" : "", o.now === x.id ? "now" : "", issue ? "issue" : "", "k-" + x.kind].join(" ");
  const future = date > todayS();
  const tick = x.kind === "event" ? `<span class="ck">${ico("calendar")}</span>` : future || (x.open && !x.est) ? `<span class="ck">${ico(itemIcon(x))}</span>`
    : `<button class="ck tick" data-tick="${x.id}" aria-pressed="${!!x.done}" aria-label="${x.done ? "Undo" : "Mark done"}: ${esc(itemTitle(x))}">${x.done ? ico("check") : ""}</button>`;
  return `<li class="it ${cls}"><span class="t">${hhmm(x.time)}</span>${tick}<button class="b" data-item="${x.id}"><b>${esc(itemTitle(x))}</b><small>${x.skipped ? "Skipped" : esc(itemSub(date, x))}</small>${issue && !(x.open && x.est) ? `<em>${ico("alert")} ${esc(issue)}</em>` : ""}</button><span class="go">${future || x.kind === "event" ? "" : ico(itemIcon(x))}</span></li>`;
}
function bindRows(root = document) {
  $$("[data-tick]", root).forEach((b) => b.onclick = () => tick(b.dataset.tick));
  $$("[data-item]", root).forEach((b) => b.onclick = () => openItem(b.dataset.item));
  $$("[data-do]", root).forEach((b) => b.onclick = () => { const [a, id] = b.dataset.do.split(":"); act(a, id); });
}
function tick(id) {
  const f = findItem(id), on = !f.it.done, t = itemTitle(f.it);
  if (f.it.kind === "cook" && on) return finishCookDialog(id);
  change(on ? (EAT_KINDS.includes(f.it.kind) && f.it.kcal ? `${t}: +${f.it.kcal} kcal` : `${t}: done`) : `${t}: not done`, () => setDone(id, on));
}
function act(a, id) {
  const f = findItem(id); if (!f) return;
  const { date, it } = f, t = itemTitle(it);
  if (a === "done") { closeModal(); return tick(id); }
  if (a === "skip") { closeModal(); return change(it.skipped ? `${t}: back on` : `Skipped ${t}`, () => skipItem(id)); }
  if (a === "move") return moveSheet(id);
  if (a === "pick") return swapSheet(id);
  if (a === "recipe") return openRecipe(it.recipe, null, { item: id });
  if (a === "remove") { closeModal(); return change(it.kind === "cook" ? "Cook removed, and the meals it was for need a dish" : `Removed ${t}`, () => removeItem(id)); }
  if (a === "cook") { closeModal(); if (it.dishes.length > 1) location.hash = "#batch?id=" + id; else startCookMode(it.dishes[0].recipe, { servings: it.dishes[0].servings, item: id }); return; }
  if (a === "train") { closeModal(); const s = sessionFor(it); return s ? startWorkoutMode(s, id) : toast("Choose your training days in You → Schedule first."); }
  if (a === "stretch") { closeModal(); return playRoutine(it.routine, id); }
}
const sessionFor = (it) => { const P = buildProgram(); return P ? P.week.find((s) => s.name === it?.name) || P.week[0] : null; };
function playRoutine(r, id) {
  if (r !== "cooldown") return startStretchMode(STR_ROUT[r].name, routineItems(STR_ROUT[r]), null, id);
  const f = id && findItem(id), tr = f && dayItems(f.date).find((x) => x.kind === "train"), s = sessionFor(tr);
  startStretchMode("Cool-down", s ? cooldownFor(s) : routineItems(STR_ROUT.full), null, id);
}

// ───────────── the item sheet: everything you can do with one thing on your plan ─────────────
function openItem(id) {
  const f = findItem(id); if (!f) return;
  const { date, it: x } = f, main = mainAction(date, x), issue = mealIssue(date, x), eat = EAT_KINDS.includes(x.kind);
  const B = (a, i, l) => `<button class="btn" data-do="${a}:${id}">${ico(i)} ${l}</button>`;
  let body = "";
  if (x.recipe) {
    const r = BY_ID[x.recipe], c = x.from && findItem(x.from), l = lotFor(x);
    body = `<p>${r.flag} ${esc(r.country)} · ${esc(itemSub(date, x))}</p>${l ? `<p class="small muted">${fmtPortion(l.portions)} in the ${l.where}, eat by ${dayName(eatBy(l))}.${l.where === "freezer" ? " Move it to the fridge the night before." : ""}</p>` : c ? `<p class="small muted">${c.it.done ? "Cooked" : "To be cooked"} ${dayName(c.date).toLowerCase()} at ${hhmm(c.it.time)}.</p>` : ""}
      <label class="field">Portion size<select id="it-m">${[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5].concat([0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5].includes(x.m) ? [] : [x.m]).sort((a, b) => a - b).map((m) => `<option value="${m}" ${m === x.m ? "selected" : ""}>${fmtPortion(m)} · ${mealKcal(r, m)} kcal</option>`).join("")}</select></label>`;
  } else if (x.kind === "cook") {
    body = `<p class="muted">${esc(itemSub(date, x))}</p><ul class="plain">${x.dishes.map((d) => `<li><button class="linkrow" data-rec="${d.recipe}">${BY_ID[d.recipe].flag} <b>${esc(BY_ID[d.recipe].name)}</b><span class="muted small">${fmtPortion(d.servings)}</span>${ico("next")}</button></li>`).join("")}</ul>${feeds(id)}`;
  } else if (x.kind === "train") {
    const s = sessionFor(x);
    body = `<p class="muted">${esc(itemSub(date, x))}</p>${s ? `<ol class="exlist">${s.items.map((it) => `<li data-ex="${it.id}" role="button" tabindex="0"><b>${esc(XBY[it.id].name)}</b> <span class="muted small">${it.sets} × ${it.reps}${suggestWeight(it.id) ? ` · ${suggestWeight(it.id)} kg` : ""}</span></li>`).join("")}</ol>` : ""}`;
  } else if (x.addon) {
    const s = SHAKE_BY_ID[x.addon];
    body = `<p>${esc(kcalTxt(x))}</p>${s ? `<p class="small"><b>You need:</b> ${s.ing.map((i) => `${fmtQty(i.q, i.u)} ${i.u} ${esc(i.n)}`).join(", ")}</p><p class="small">${esc(s.how)}</p><p class="small muted">${esc(s.tip || "")}</p>` : ""}`;
  } else body = `<p class="muted">${esc(itemSub(date, x))}</p>`;
  openModal(`<div class="small muted">${dayName(date, true)}, ${hhmm(x.time)}${x.done ? " · done" : x.skipped ? " · skipped" : ""}</div><h2 class="sheet-h">${ico(itemIcon(x))} ${esc(itemTitle(x))}</h2>
    ${issue && !(x.open && x.est) ? `<div class="box amber small">${esc(issue)}. ${x.recipe ? "Swap it for something you have, or move it." : ""}</div>` : ""}${body}
    ${main && !x.skipped ? `<button class="btn primary wide" data-do="${main.a}:${id}">${ico(main.i)} ${main.l}</button>` : ""}
    <div class="acts">${x.done ? B("done", "undo", "Not done after all") : ""}${x.recipe ? B("recipe", "book", "Recipe") : ""}${eat && !x.done ? B("pick", "swap", x.open || x.est ? "Choose food" : "Swap") : ""}${!x.done ? B("move", "clock", "Move") : ""}${["cook", "train", "stretch"].includes(x.kind) && !x.done ? B("done", "check", "Already done") : ""}${!x.done && x.kind !== "event" ? B("skip", x.skipped ? "undo" : "next", x.skipped ? "Un-skip" : "Skip") : ""}${B("remove", "trash", "Remove")}</div>`, true);
  const card = $("#modal-card"); bindRows(card);
  if ($("#it-m")) $("#it-m").onchange = (e) => { const m = +e.target.value; change(null, () => { if (x.done) { putBack(x); returnPortions(x); } x.m = m; x.kcal = mealKcal(BY_ID[x.recipe], m); x.p = mealP(BY_ID[x.recipe], m); x.mine = true; if (x.done) { useUp(x); takePortions(x); } else resizeCook(x); }); openItem(id); };
  $$("[data-rec]", card).forEach((b) => b.onclick = () => openRecipe(b.dataset.rec, x.dishes.find((d) => d.recipe === b.dataset.rec).servings, { item: id }));
  $$("[data-ex]", card).forEach((b) => b.onclick = () => openExercise(b.dataset.ex));
}
// changed a portion → the cook makes the matching amount
function resizeCook(x) {
  const c = x.from && findItem(x.from); if (!c || c.it.done) return;
  const d = c.it.dishes.find((y) => y.recipe === x.recipe); if (!d) return;
  const n = Object.values(state.days).flatMap((day) => day.items || []).filter((y) => y.from === x.from && y.recipe === x.recipe && !y.skipped).reduce((t, y) => t + y.m, 0) * household();
  d.servings = Math.max(d.servings > n && c.it.mine ? d.servings : 0, Math.ceil(n * 2) / 2);
}
function feeds(cookId) {
  const l = Object.entries(state.days).sort().flatMap(([d, day]) => (day.items || []).filter((y) => y.from === cookId && !y.skipped).map((y) => `${dayName(d)} ${y.kind}`));
  return l.length ? `<p class="small muted">Feeds: ${l.join(", ")}.</p>` : "";
}
function dayPicker(sel, id = "dp", n = 7) { return `<div class="days" id="${id}" role="radiogroup" aria-label="Day">${Array.from({ length: n }, (_, k) => shift(todayS(), k)).map((d) => `<label><input type="radio" name="${id}" value="${d}" ${d === sel ? "checked" : ""}><span>${parseYmd(d).toLocaleDateString(undefined, { weekday: "short" })}<b>${parseYmd(d).getDate()}</b></span></label>`).join("")}</div>`; }
const pickedDay = (id = "dp") => $(`input[name=${id}]:checked`)?.value || todayS();
function moveSheet(id) {
  const { date, it } = findItem(id), now = clock();
  openModal(`<h2 class="sheet-h">Move ${esc(itemTitle(it))}</h2>${dayPicker(date < now.date ? now.date : date)}
    <label class="field">Time<input type="time" id="mv-t" value="${hhmm(it.time)}"></label>
    <div class="acts"><button class="btn sm" data-q="0">In 15 min</button><button class="btn sm" data-q="60">In 1 hour</button><button class="btn sm" data-q="t">Tomorrow, same time</button></div>
    <button class="btn primary wide" id="mv-go">Move it</button>`, true);
  const go = (d, t) => {
    const wake = toMin(goals().schedule[wdOf(d)].wake); if (t < Math.min(wake, 240)) t += 1440;   // 00:30 belongs to the evening before
    closeModal(); change(() => { const late = it.kind === "cook" && Object.entries(state.days).some(([dd, day]) => (day.items || []).some((y) => y.from === id && mealIssue(dd, y))); return `Moved to ${dayName(d)}, ${hhmm(t)}${late ? ". Some meals now come before it" : ""}`; }, () => moveItem(id, d, t));
  };
  $("#mv-go").onclick = () => { if (!$("#mv-t").value) return toast("Pick a time first."); go(pickedDay(), toMin($("#mv-t").value)); };
  $$("[data-q]").forEach((b) => b.onclick = () => (b.dataset.q === "t" ? go(shift(now.date, 1), it.time) : go(now.date, Math.ceil((now.min + (+b.dataset.q || 15)) / 5) * 5)));
}
// Choose food for a meal or snack: what's cooked, what's quick, or anything from Explore.
function swapSheet(id) {
  const { date, it } = findItem(id), snack = it.kind === "snack" || it.kind === "breakfast";
  const lots = usableLots().filter((l) => l.where === "freezer" || eatBy(l) >= date), T = dayTarget(date) * 0.32;
  const sug = snack ? [] : suggestFor(date, it.kind).slice(0, 6);
  openModal(`<h2 class="sheet-h">${it.open || it.est ? "Choose" : "Swap"} ${it.kind}</h2><p class="small muted">${dayName(date, true)}${snack ? "" : `, about ${Math.round(T / 10) * 10} kcal`}</p>
    ${lots.length ? `<h3>Already cooked</h3><ul class="plain">${lots.map((l) => `<li><button class="linkrow" data-lot="${l.id}">${ico(l.where === "freezer" ? "snow" : "fridge")}<b>${esc(BY_ID[l.recipe].name)}</b><span class="muted small">${fmtPortion(l.portions)}, by ${dayName(eatBy(l))}</span></button></li>`).join("")}</ul>` : ""}
    ${snack ? `<h3>Quick ideas</h3><ul class="plain">${snackRows()}</ul>`
      : `<h3>Good fits</h3><ul class="plain">${sug.map(({ r, why }) => `<li><button class="linkrow" data-r="${r.id}">${r.flag}<b>${esc(r.name)}</b><span class="muted small">${esc(why)}</span></button></li>`).join("") || "<li class='muted small'>Nothing quick enough for that day.</li>"}</ul>`}
    <div class="acts">${snack ? "" : `<button class="btn" id="sw-all">${ico("search")} All recipes</button><button class="btn" id="sw-out">${ico("meal")} I’ll eat out</button>`}<button class="btn" id="sw-own">${ico("edit")} Something else</button></div>`, true);
  $$("[data-lot]").forEach((b) => b.onclick = () => { const l = state.cooked.find((y) => y.id === b.dataset.lot); closeModal(); change(`${it.kind}: ${BY_ID[l.recipe].name}`, () => (snack ? setMeal(it, BY_ID[l.recipe], Math.min(1, l.portions), { from: l.cook, lot: l.id }) : replaceWith(id, (d, k) => eatLot(l.id, d, k)))); });
  $$("[data-add]").forEach((b) => b.onclick = () => { closeModal(); change(`${snackInfo(b.dataset.add).name} it is`, () => { releaseFood(it); makeOpen(it); delete it.open; delete it.note; Object.assign(it, snackItem(b.dataset.add), { mine: true }); }); });
  $$("[data-r]").forEach((b) => b.onclick = () => planSheet(b.dataset.r, { date, meal: it.kind, fixed: true }));
  if ($("#sw-all")) $("#sw-all").onclick = () => { closeModal(); picking = { date, meal: it.kind }; state.filters.type = "recipes"; location.hash = "#explore"; };
  if ($("#sw-out")) $("#sw-out").onclick = () => { closeModal(); change("Eating out", () => { releaseFood(it); makeOpen(it); delete it.open; Object.assign(it, { label: "Eating out", kcal: 800, p: 35, out: true, mine: true }); }); };
  $("#sw-own").onclick = () => ownFoodSheet(date, id);
}
const snackRows = () => [...(window.ADDONS || []).filter((a) => !["rice", "gainer"].includes(a.id)).map((a) => a.id), ...SHAKES.map((s) => s.id)].map((a) => `<li><button class="linkrow" data-add="${a}">${ico(SHAKE_BY_ID[a] ? "shake" : "snack")}<b>${esc(snackInfo(a).name)}</b><span class="muted small">${snackInfo(a).kcal} kcal, ${snackInfo(a).p} g</span></button></li>`).join("");
const replaceWith = (id, fn) => { const f = findItem(id); return fn(f.date, f.it.kind); };
function ownFoodSheet(date, id) {
  openModal(`<h2 class="sheet-h">Log something else</h2><label class="field">What<input id="ow-n" placeholder="e.g. burrito from the canteen"></label>
    <div class="row"><label class="field">Calories<input type="number" id="ow-k" min="0" inputmode="numeric" placeholder="e.g. 650"></label><label class="field">Protein (g)<input type="number" id="ow-p" min="0" inputmode="numeric" placeholder="optional"></label></div>
    <p class="small muted">Rough is fine: a sandwich is about 450 kcal, a restaurant plate 700 to 1000.</p><button class="btn primary wide" id="ow-go">${id ? "Save" : "Add it"}</button>`, true);
  $("#ow-go").onclick = () => {
    const label = $("#ow-n").value.trim(), kcal = +$("#ow-k").value; if (!label || !kcal) return toast("Add a name and rough calories.");
    const o = { label, kcal, p: +$("#ow-p").value || 0, mine: true }; closeModal();
    change(`${label}: ${kcal} kcal`, () => { if (id) { const { it } = findItem(id); releaseFood(it); makeOpen(it); delete it.open; Object.assign(it, o); } else { const now = clock(), x = addItem(date, { kind: "snack", time: date === now.date ? now.min : 960, ...o }); if (date === now.date) setDone(x.id); } });
  };
}
// Add anything to a day
function addSheet(date) {
  const R = (id, i, l, s) => `<li><button class="linkrow" id="${id}">${ico(i)}<b>${l}</b><span class="muted small">${s}</span></button></li>`;
  openModal(`<h2 class="sheet-h">Add to ${dayName(date).toLowerCase()}</h2><ul class="plain">${R("ad-r", "meal", "A meal", "pick a recipe")}${R("ad-s", "shake", "A snack or shake", "")}${R("ad-o", "edit", "Something I ate", "log calories")}${R("ad-t", "dumbbell", "A workout", "from your program")}${R("ad-c", "walk", "Cardio", "walk, ride, run")}${R("ad-e", "calendar", "An appointment", "just this date")}</ul>`, true);
  const now = clock(), t0 = date === now.date ? Math.ceil((now.min + 5) / 5) * 5 : 17 * 60;
  $("#ad-r").onclick = () => { closeModal(); picking = { date, meal: "dinner" }; state.filters.type = "recipes"; location.hash = "#explore"; };
  $("#ad-s").onclick = () => { openModal(`<h2 class="sheet-h">Add a snack or shake</h2><ul class="plain">${snackRows()}</ul>`, true); $$("[data-add]").forEach((b) => b.onclick = () => { closeModal(); change(`${snackInfo(b.dataset.add).name} added`, () => addItem(date, { kind: "snack", time: date === now.date ? now.min : 960, ...snackItem(b.dataset.add), mine: true })); }); };
  $("#ad-o").onclick = () => ownFoodSheet(date);
  $("#ad-t").onclick = () => {
    const P = buildProgram(); if (!P) return toast("Choose your training days in You → Schedule first.");
    openModal(`<h2 class="sheet-h">Which workout?</h2><ul class="plain">${P.sessions.map((s, k) => `<li><button class="linkrow" data-k="${k}">${ico("dumbbell")}<b>${esc(s.name)}</b><span class="muted small">${s.minutes} min</span></button></li>`).join("")}</ul>`, true);
    $$("[data-k]").forEach((b) => b.onclick = () => { const s = P.sessions[+b.dataset.k]; closeModal(); change(`${s.name} added`, () => { addItem(date, { kind: "train", name: s.name, time: t0, end: t0 + s.minutes, burn: sessionKcal(s.minutes), mine: true }); addItem(date, { kind: "stretch", routine: "cooldown", time: t0 + s.minutes, mine: true }); }); });
  };
  $("#ad-c").onclick = () => {
    openModal(`<h2 class="sheet-h">Add cardio</h2><div class="row"><label class="field">What<select id="cd-k">${Object.entries(window.CARDIO_OPTIONS).map(([k, o]) => `<option value="${k}" ${W().cardio === k ? "selected" : ""}>${o.name}</option>`).join("")}</select></label><label class="field">Minutes<input type="number" id="cd-m" value="30" min="5"></label><label class="field">At<input type="time" id="cd-t" value="${hhmm(t0)}"></label></div><button class="btn primary wide" id="cd-go">Add</button>`, true);
    $("#cd-go").onclick = () => { const o = window.CARDIO_OPTIONS[$("#cd-k").value], m = Math.max(5, +$("#cd-m").value || 30), t = toMin($("#cd-t").value); closeModal(); change(`${o.name} added`, () => addItem(date, { kind: "cardio", label: o.name, time: t, end: t + m, burn: Math.round((o.met - 1) * goals().profile.weight * m / 60), mine: true })); };
  };
  $("#ad-e").onclick = () => {
    openModal(`<h2 class="sheet-h">Add an appointment</h2><label class="field">What<input id="ev-n" placeholder="e.g. Dentist"></label><div class="row"><label class="field">From<input type="time" id="ev-a" value="${hhmm(t0)}"></label><label class="field">To<input type="time" id="ev-b" value="${hhmm(t0 + 60)}"></label></div><p class="small muted">For something weekly, use You → Schedule.</p><button class="btn primary wide" id="ev-go">Add</button>`, true);
    $("#ev-go").onclick = () => { const a = toMin($("#ev-a").value), b = toMin($("#ev-b").value); if (b <= a) return toast("The end has to be after the start."); const n = $("#ev-n").value.trim() || "Appointment"; closeModal(); change(`${n} added. Re-plan if it clashes with something`, () => addItem(date, { kind: "event", label: n, time: a, end: b, mine: true })); };
  };
}
// Put a recipe on the plan
let picking = null;   // set when Explore was opened to fill one particular meal
function planSheet(recipeId, o = {}) {
  const r = BY_ID[recipeId], now = clock(), date = o.date || now.date, meal = o.meal === "lunch" ? "lunch" : "dinner";
  openModal(`<div class="small muted">${r.flag} ${esc(r.country)}</div><h2 class="sheet-h">Plan ${esc(r.name)}</h2>${dayPicker(date)}
    <div class="row"><label class="field">Meal<select id="ps-meal">${MEALS.map((m) => `<option value="${m}" ${m === meal ? "selected" : ""}>${m[0].toUpperCase() + m.slice(1)}</option>`).join("")}</select></label>
    <label class="field">Portions to cook<input type="number" id="ps-s" min="1" max="20" value="${o.servings || r.servings}" inputmode="numeric"></label></div>
    <label class="checkrow"><input type="checkbox" id="ps-l" checked> Use the leftovers for my next empty meals</label>
    <p class="small muted" id="ps-i"></p><button class="btn primary wide" id="ps-go">Add to my plan</button>`, true);
  const info = () => {
    const d = pickedDay(), cur = dayItems(d).find((x) => x.kind === $("#ps-meal").value && !x.done);
    $("#ps-i").textContent = `${fmtMin(r.totalMin)} (${fmtMin(r.activeMin)} hands-on). ${r.store.fridge ? `Keeps ${r.store.fridge} day${r.store.fridge > 1 ? "s" : ""} in the fridge` : "Best eaten fresh"}${r.store.freeze ? ", and it freezes" : ""}.${cur?.recipe ? ` Replaces ${BY_ID[cur.recipe].name}.` : ""}${r.advance.length ? (d <= now.date ? " Needs an overnight soak, so tomorrow or later is better." : " You’ll get a reminder to soak the night before.") : ""}`;
  };
  $$("#modal-card input, #modal-card select").forEach((el) => el.addEventListener("input", info)); info();
  $("#ps-go").onclick = () => {
    const d = pickedDay(), m = $("#ps-meal").value, s = Math.max(1, +$("#ps-s").value || r.servings), l = $("#ps-l").checked;
    closeModal(); const was = picking; picking = null;
    change((x) => `${r.name}: ${dayName(d)} ${m}${x.leftoverMeals ? ` + ${x.leftoverMeals} more meal${x.leftoverMeals > 1 ? "s" : ""}` : ""}. Groceries updated`, () => planRecipe(recipeId, d, m, s, l));
    if (was) location.hash = d === todayS() ? "#today" : "#week?d=" + d;
  };
}
// Recipes that suit a given meal: time you have, calories, what's in the kitchen, what you like
function suggestFor(date, meal) {
  const P = goals().prefs, s = goals().schedule[wdOf(date)], now = clock(), T = dayTarget(date) * 0.32, slot = dayItems(date).find((x) => x.kind === meal);
  let time = Math.max(30, Math.min(90, +s.cook || 30)); if (date === now.date) time = Math.min(time, Math.max(20, (slot?.time ?? 1140) + 45 - now.min));
  const recent = new Set(state.journal.filter((j) => daysBetween(j.date, now.date) < 7).map((j) => j.recipeId)), hasP = Object.keys(state.pantry).length;
  return RECIPES.filter((r) => isMain(r) && r.difficulty <= +P.maxDiff && r.totalMin <= time && (!P.veg || r.tags.some((t) => t.startsWith("veg"))) && !(date === now.date && r.advance.length))
    .map((r) => { const c = coverage(r); return { r, c, sc: c.pct * 6 + (isFav(r.id) ? 2 : 0) - (recent.has(r.id) ? 3 : 0) + (r.nut.p / r.nut.kcal) * 40 - Math.abs(mealKcal(r, portionFor(r, T)) - T) / 200, why: `${fmtMin(r.totalMin)} · ${mealKcal(r, portionFor(r, T))} kcal${hasP ? ` · have ${c.have}/${c.total}` : ""}` }; }).sort((a, b) => b.sc - a.sc);
}

// ───────────── cook mode ─────────────
function startCookMode(id, o = {}) {
  const r = BY_ID[id], idx = o.idx || 0, servings = o.servings || r.servings, k = servings / r.servings, s = r.st[idx], el = $("#cookmode");
  el.classList.remove("hidden"); document.body.classList.add("locked"); stayAwake();
  keepLive("cook", { recipe: id, servings, item: o.item || null, idx });
  const go = (n) => startCookMode(id, { ...o, servings, idx: n });
  el.innerHTML = `<div class="top"><b>${esc(r.name)}</b><span class="spacer"></span><button class="btn" id="cm-ing">Ingredients</button><button class="btn" id="cm-exit">Pause</button></div>
    <div class="ingpanel" id="cm-ingpanel" ${idx === 0 ? "" : "hidden"}><b>For ${fmtPortion(servings)}</b><ul>${r.ing.map((i) => `<li>${fmtQty(i.q != null ? i.q * k : null, i.u)} ${i.u} ${esc(i.n)}</li>`).join("")}</ul>${Math.abs(k - 1) > 0.01 ? `<p class="small">Amounts written inside the steps are for ${r.servings} portions. Use this list instead.</p>` : ""}</div>
    <div class="stepbig"><div class="progress"><div style="width:${((idx + 1) / r.st.length) * 100}%"></div></div>
      <div class="stepnum">Step ${idx + 1} of ${r.st.length} · ${s.active ? "hands-on" : "hands-off, time to clean up"} · ${s.min >= 240 ? "overnight" : fmtMin(s.min)}</div>
      <div class="steptext">${esc(s.t)}</div>${idx + 1 < r.st.length ? `<div class="dim">Next: ${esc(r.st[idx + 1].t.slice(0, 120))}${r.st[idx + 1].t.length > 120 ? "…" : ""}</div>` : ""}
      <div class="row stagebtns"><button class="btn" id="cm-prev" ${idx === 0 ? "disabled" : ""}>Back</button>${s.min > 0 && s.min < 240 ? `<button class="btn" id="cm-timer">${ico("clock")} ${fmtMin(s.min)} timer</button>` : ""}<span class="spacer"></span>
        ${idx + 1 < r.st.length ? `<button class="btn primary" id="cm-next">Next step</button>` : `<button class="btn primary" id="cm-done">Finish</button>`}</div></div>`;
  $("#cm-exit").onclick = pauseLive;
  $("#cm-ing").onclick = () => { $("#cm-ingpanel").hidden = !$("#cm-ingpanel").hidden; };
  $("#cm-prev").onclick = () => go(idx - 1);
  if ($("#cm-next")) $("#cm-next").onclick = () => go(idx + 1);
  if ($("#cm-timer")) $("#cm-timer").onclick = () => startTimer(`${r.name}, step ${idx + 1}`, s.min);
  if ($("#cm-done")) $("#cm-done").onclick = () => { hideStage(); endLive(); o.item && findItem(o.item) ? finishCookDialog(o.item) : finishCookDialog(null, { recipe: id, servings }); };
}
// After cooking: portions go to your kitchen, notes go to the journal. Works for planned and spontaneous cooks.
function finishCookDialog(itemId, adhoc) {
  const f = itemId && findItem(itemId), dishes = f ? f.it.dishes : [{ recipe: adhoc.recipe, servings: adhoc.servings || BY_ID[adhoc.recipe].servings }], rate = {};
  openModal(`<h2 class="sheet-h">Nice cooking!</h2><p class="muted small">The portions go into your kitchen, ready to plan or eat.</p>
    ${dishes.map((d, i) => `<div class="card flat"><div class="row"><b class="grow">${BY_ID[d.recipe].flag} ${esc(BY_ID[d.recipe].name)}</b><label class="small">Portions <input type="number" step="0.5" min="0.5" id="fc-s${i}" value="${d.servings}" class="num"></label></div>
      <div class="star-input" data-stars="${i}" role="group" aria-label="Rating"></div><input id="fc-n${i}" class="full" placeholder="Next time I’d… (optional, shown when you cook it again)"></div>`).join("")}
    ${f ? "" : `<label class="checkrow"><input type="checkbox" id="fc-eat" checked> I’m eating a portion now</label>`}<button class="btn primary wide" id="fc-go">Save</button>`, true);
  const stars = () => $$("[data-stars]").forEach((el) => { const i = el.dataset.stars; el.innerHTML = [1, 2, 3, 4, 5].map((n) => `<button data-n="${n}" class="${n <= (rate[i] || 0) ? "on" : ""}" aria-label="${n} star${n > 1 ? "s" : ""}">★</button>`).join(""); $$("button", el).forEach((b) => b.onclick = () => { rate[i] = +b.dataset.n; stars(); }); });
  stars();
  $("#fc-go").onclick = () => {
    const vals = dishes.map((d, i) => ({ recipe: d.recipe, servings: Math.max(0.5, +$(`#fc-s${i}`).value || d.servings), rating: rate[i] || 0, next: $(`#fc-n${i}`).value.trim() })), eat = $("#fc-eat")?.checked, now = clock();
    closeModal();
    change(`Cooked! ${fmtPortion(vals.reduce((t, v) => t + v.servings, 0))} in your kitchen`, () => {
      let id = itemId;
      if (f) findItem(id).it.dishes = vals.map((v) => ({ recipe: v.recipe, servings: v.servings }));
      else { const c = addItem(now.date, { kind: "cook", time: now.min, dishes: vals.map((v) => ({ recipe: v.recipe, servings: v.servings })), mine: true }); refreshCook(c); id = c.id; }
      setDone(id);
      for (const v of vals) state.journal.push({ id: uid(), recipeId: v.recipe, date: now.date, rating: v.rating, good: "", next: v.next, cook: id });
      if (eat) { const r = BY_ID[vals[0].recipe], kind = now.min < 16 * 60 ? "lunch" : "dinner", m = Math.min(portionFor(r, dayTarget(now.date) * 0.32), vals[0].servings), x = slotFor(now.date, kind); setMeal(x, r, m, { from: id }); x.time = now.min; sortDay(now.date); setDone(x.id); }
    });
  };
}

// ───────────── finishing a workout or a stretch ticks it off your day ─────────────
function markMoved(kind, itemId, match, fallback) {
  const { date, min } = clock(), f = itemId && findItem(itemId);
  if (f) return f.it.done || setDone(itemId);
  const x = dayItems(date).filter((y) => y.kind === kind && !y.done && match(y)).sort((a, b) => Math.abs(a.time - min) - Math.abs(b.time - min))[0];
  if (x) setDone(findItem(x.id).it.id); else if (fallback) addItem(date, { kind, time: min, done: true, mine: true, ...fallback });
}
function finishWorkout(early) {
  clearInterval(WM.timer); endLive();
  const w = W(), sess = WM.session, date = todayS(), minutes = Math.round(((WM.at && Date.now() - WM.at > 36e5 ? WM.at : Date.now()) - WM.started) / 60000), byEx = {}, prs = [];
  for (const d of WM.done) (byEx[d.ex] = byEx[d.ex] || []).push(d);
  for (const [ex, sets] of Object.entries(byEx)) {
    const before = bestE1rm(ex), top = Math.max(...sets.map((x) => x.w));
    (w.log[ex] = w.log[ex] || []).push({ date, weight: top, reps: sets.map((x) => x.r).join(", ") });
    const after = bestE1rm(ex); if (after > before && before > 0) prs.push(`${XBY[ex].name}: about ${Math.round(after)} kg one-rep max`);
  }
  const n = WM.done.length, volume = WM.done.reduce((s, d) => s + d.w * d.r, 0);
  if (n) { w.sessions.push({ id: uid(), date, name: sess.name, minutes, sets: n, volume, prs }); markMoved("train", WM.item, () => true, { name: sess.name, end: clock().min, burn: sessionKcal(Math.max(5, minutes)) }); }
  WM = null; save();
  const el = $("#cookmode");
  if (!n) { hideStage(); redraw(); return; }
  el.classList.remove("hidden");
  const next = dayItems(date).find((x) => alive(x) && EAT_KINDS.includes(x.kind) && x.time >= clock().min - 30);
  el.innerHTML = `<div class="stepbig center"><div class="stepnum">${early ? "Workout saved" : "Workout complete"}</div><div class="steptext">${n} set${n === 1 ? "" : "s"} in ${fmtMin(Math.max(1, minutes))}${volume ? `, ${Math.round(volume).toLocaleString()} kg lifted` : ""}</div>
    ${prs.length ? `<div class="hl">New records: ${prs.map(esc).join(", ")}</div>` : ""}<p class="dim">${next ? `Next up: ${esc(itemTitle(next))} at ${hhmm(next.time)}.` : "Eat something with protein within a couple of hours."}</p>
    <div class="row center"><button class="btn" id="wm-cool">Cool-down stretch (${Math.round(routineSec(cooldownFor(sess)) / 60)} min)</button><button class="btn primary" id="wm-close">Back to today</button></div></div>`;
  $("#wm-cool").onclick = () => { const c = dayItems(date).find((x) => x.routine === "cooldown" && alive(x)); startStretchMode("Cool-down", cooldownFor(sess), null, c?.id || null); };
  $("#wm-close").onclick = () => { hideStage(); location.hash === "#today" ? redraw() : (location.hash = "#today"); };
}
function finishStretch(early) {
  clearInterval(SM.timer);
  const sm = SM, minutes = Math.max(1, Math.round((Date.now() - sm.started) / 60000)), el = $("#cookmode"); SM = null;
  if (sm.onDone) return sm.onDone();
  if (early && sm.i < 3) { hideStage(); redraw(); return; }
  const w = W(); (w.stretchLog = w.stretchLog || []).push({ date: todayS(), name: sm.name, minutes });
  markMoved("stretch", sm.item, (y) => (y.routine === "cooldown" ? "Cool-down" : STR_ROUT[y.routine]?.name) === sm.name, null); save();
  el.innerHTML = `<div class="stepbig center"><div class="stepnum">Nicely done</div><div class="steptext">${esc(sm.name)}, ${fmtMin(minutes)}</div><p class="dim">A little every day gives the best flexibility gains.</p><div class="row center"><button class="btn primary" id="sm-close">Done</button></div></div>`;
  $("#sm-close").onclick = () => { hideStage(); redraw(); };
}
