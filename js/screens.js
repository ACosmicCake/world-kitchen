/* The screens: Today, Week, Shop, Explore, You, the guided setup and the batch-cook page. */
"use strict";

// ───────────── favorites & what you've cooked ─────────────
const isFav = (id) => state.favorites.includes(id);
const heart = (id) => `<button class="fav-btn ${isFav(id) ? "on" : ""}" data-fav="${id}" aria-pressed="${isFav(id)}" aria-label="Favorite">${ico("heart")}</button>`;
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-fav]"); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const id = b.dataset.fav; state.favorites = isFav(id) ? state.favorites.filter((x) => x !== id) : [...state.favorites, id]; save();
  $$(`[data-fav="${id}"]`).forEach((x) => { x.classList.toggle("on", isFav(id)); x.setAttribute("aria-pressed", isFav(id)); });
}, true);
const cookedIds = () => new Set(state.journal.map((j) => j.recipeId));
function skillCounts() { const c = {}; for (const id of cookedIds()) for (const s of BY_ID[id]?.skills || []) c[s] = (c[s] || 0) + 1; return c; }
const skillLevel = (n) => (n >= 5 ? "Confident" : n >= 3 ? "Competent" : n >= 1 ? "Learning" : "Not started");

// ───────────── routes ─────────────
const TABS = [["today", "home", "Today"], ["week", "calendar", "Week"], ["shop", "cart", "Shop"], ["explore", "search", "Explore"]];
const PAGES = {
  today: renderToday, week: renderWeek, shop: renderShop, explore: renderExplore, setup: renderSetup, batch: renderBatch,
  you: (q) => (YOU_PAGES[q.get("v")] || renderYou)(q),
};
// addresses from earlier versions still work
const LEGACY = { discover: "explore", food: "explore", ingredients: "explore?type=ingredients", skills: "you?v=skills", journal: "you?v=journal", plan: "week", prep: "week", goals: "you?v=body", me: "you", pantry: "shop?v=kitchen", training: "you?v=training", workouts: "you?v=training" };
const LEGACY_V = { ingredients: "explore?type=ingredients", skills: "you?v=skills", journal: "you?v=journal", library: "explore?type=exercises", stretch: "explore?type=stretches", progress: "you?v=progress", science: "you?v=science", pantry: "shop?v=kitchen" };
let CUR = { page: "today" };
function route(top = true) {
  const [tab, qs = ""] = location.hash.slice(1).split("?"), q = new URLSearchParams(qs);
  if (LEGACY[tab] || (tab === "shop" && q.get("v") === "pantry")) return location.replace("#" + (LEGACY_V[q.get("v")] || LEGACY[tab]));
  const page = PAGES[tab] ? tab : "today";
  if (page !== "explore") picking = page === "today" || page === "week" || page === "shop" || page === "you" ? null : picking;
  CUR = { page, q };
  $$("#tabs a").forEach((a) => { const on = a.dataset.tab === page || (page === "batch" && a.dataset.tab === "week"); a.classList.toggle("active", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
  $("#you-btn").classList.toggle("active", page === "you");
  document.body.classList.toggle("focusmode", page === "setup");
  PAGES[page](q); drawResume();
  if (top) window.scrollTo(0, 0);
}

// ───────────── TODAY ─────────────
function renderToday() {
  const now = clock(), date = now.date, items = agenda(date), G = goals();
  if (!G.setupDone && !Object.keys(state.days).length) return renderWelcome();
  const endOf = (x) => x.end ?? x.time + (x.kind === "cook" ? Math.max(30, x.minutes || 0) : 30);
  const todo = items.filter((x) => x.kind !== "busy" && x.kind !== "event" && alive(x));
  // now or next: what's happening, else the next thing; missed things sit in their own short list
  const current = todo.find((x) => x.time <= now.min && now.min < endOf(x)), next = current || todo.find((x) => x.time > now.min);
  const busyNow = items.find((x) => (x.kind === "busy" || x.kind === "event") && x.time <= now.min && now.min < x.end);
  const missed = todo.filter((x) => x !== next && endOf(x) <= now.min), missedIds = new Set(missed.map((x) => x.id));
  const T = calcTargets(), target = dayTarget(date), e = eatenOn(date), water = waterOf(date), hr = new Date().getHours();
  const until = next && next.time - now.min, main = next && mainAction(date, next), issue = next && mealIssue(date, next);
  const last = lastPlanned(), leftDays = last ? daysBetween(date, last) : -1, stale = planStale();
  const soon = usableLots().filter((l) => l.where === "fridge" && daysBetween(date, eatBy(l)) <= 1 && l.portions / household() - reservedFor(l.recipe) > 0.4);
  const nx = dayItems(shift(date, 1)).filter((x) => alive(x) && ["cook", "train"].includes(x.kind)), ntake = dayItems(shift(date, 1)).filter((x) => alive(x) && x.kind === "lunch" && x.recipe && lotFor(x)?.where === "freezer");
  $("#view").innerHTML = `
    <header class="pagehead"><div><h1>${hr < 4 || hr >= 18 ? "Good evening" : hr < 12 ? "Good morning" : "Good afternoon"}</h1><p>${parseYmd(date).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p></div></header>
    <div class="cols"><div>
    ${busyNow ? `<div class="strip">${ico(itemIcon(busyNow))}<span><b>${esc(busyNow.label)}</b> until ${hhmm(busyNow.end)}</span></div>` : ""}
    ${next ? `<section class="hero"><p class="when">${current ? "Now" : `Next, ${hhmm(next.time)}`}${current ? "" : ` · in ${until < 60 ? `${until} min` : `${Math.floor(until / 60)} h${until % 60 ? ` ${until % 60} min` : ""}`}`}</p>
        <button class="herot" data-item="${next.id}">${esc(itemTitle(next))}</button><p class="herosub">${esc(issue && !(next.open && next.est) ? issue : itemSub(date, next))}</p>
        <div class="row"><button class="btn primary" data-do="${main.a}:${next.id}">${ico(main.i)} ${main.l}</button><button class="btn onhero" data-do="move:${next.id}">Move</button><button class="btn onhero" data-do="skip:${next.id}">Skip</button></div></section>`
      : `<section class="hero quiet"><p class="when">All done</p><p class="herot">Nothing left on today’s plan.</p><p class="herosub">Lights out around ${bedOf(G.schedule[wdOf(date)])}.</p></section>`}
    ${stale ? banner("Your schedule or targets changed since this plan was made.", "Update the plan", "re") : leftDays < 0 ? banner("You don’t have a plan yet.", "Plan my next 7 days", "re") : leftDays <= 2 ? banner(`Your plan runs until ${dayName(last)}.`, "Add the next days", "ext") : ""}
    ${missed.length ? `<section><h2>Did you do these?</h2><ul class="list">${missed.map((x) => itemRow(date, x)).join("")}</ul></section>` : ""}
    <section><div class="row"><h2 class="grow">Today’s plan</h2><button class="btn sm" id="add">${ico("plus")} Add</button></div>
      <ul class="list">${items.filter((x) => !missedIds.has(x.id)).map((x) => itemRow(date, x, { now: next?.id })).join("")}</ul></section>
    </div><aside>
      <section class="card"><h2>Eaten so far</h2>
        ${meter("Calories", e.kcal, target, "kcal", "accent")}${meter("Protein", e.p, T.protein, "g", "blue")}
        <div class="water"><span class="grow">${ico("drop")} Water <b>${water}</b> of 10 glasses</span><button class="btn round" data-w="-1" aria-label="One glass less">−</button><button class="btn round" data-w="1" aria-label="One glass more">+</button></div></section>
      ${soon.length ? `<section class="card"><h2>Eat soon</h2><ul class="plain">${soon.map((l) => `<li><button class="linkrow" data-lotopen="${l.id}">${ico("fridge")}<b>${esc(BY_ID[l.recipe].name)}</b><span class="muted small">${fmtPortion(l.portions)}, by ${dayName(eatBy(l))}</span></button></li>`).join("")}</ul></section>` : ""}
      ${nx.length || ntake.length ? `<section class="card"><h2>Tomorrow</h2>${ntake.map((x) => `<p class="small">Move ${esc(BY_ID[x.recipe].name)} from the freezer to the fridge tonight.</p>`).join("")}<ul class="plain">${nx.map((x) => `<li><button class="linkrow" data-item="${x.id}">${ico(itemIcon(x))}<b>${esc(itemTitle(x))}</b><span class="muted small">${hhmm(x.time)}</span></button></li>`).join("")}</ul></section>` : ""}
    </aside></div>`;
  bindRows($("#view")); bindPlanBtns(); bindLots();
  $("#add").onclick = () => addSheet(date);
  $$("[data-w]").forEach((b) => b.onclick = () => { const d = storedDay(date); d.water = Math.max(0, (d.water || 0) + +b.dataset.w); save(); redraw(); });
}
const meter = (l, v, max, u, c) => `<div class="meter"><div class="row"><span class="grow">${l}</span><span><b>${Math.round(v).toLocaleString()}</b> of ${Math.round(max).toLocaleString()} ${u}</span></div><div class="bar ${c}"><div style="width:${Math.min(100, (v / max) * 100)}%"></div></div></div>`;
const banner = (t, b, a) => `<div class="banner"><span class="grow">${t}</span><button class="btn sm primary" data-plan="${a}">${b}</button></div>`;
function bindPlanBtns() {
  $$("[data-plan]").forEach((b) => b.onclick = () => {
    const ext = b.dataset.plan === "ext"; b.disabled = true;
    change(ext ? "Added the next days to your plan" : "Planned your next 7 days", () => commitPlan(makePlan({ extend: ext })));
  });
}
function renderWelcome() {
  $("#view").innerHTML = `<section class="welcome"><h1>Your week, planned around your life</h1><p>Tell the app about you and your schedule once. It plans what to cook, when to train and what to buy, using ${RECIPES.length - 1} authentic recipes from around the world.</p>
    <a class="btn primary big" href="#setup">Set up my week</a><p class="small muted">About 3 minutes, 4 short steps</p><a class="btn ghost" href="#explore">Just browse recipes</a></section>`;
}

// ───────────── WEEK ─────────────
let weekFilter = "all";
function renderWeek(q) {
  const today = todayS(), date = /^\d{4}-\d\d-\d\d$/.test(q?.get("d") || "") ? q.get("d") : today, back = date < today;
  const start = back ? shift(today, -7) : daysBetween(today, date) > 6 ? shift(date, -6) : today, strip = Array.from({ length: 7 }, (_, k) => shift(start, k));
  const F = { all: () => true, meals: (x) => EAT_KINDS.includes(x.kind) || ["cook", "prep"].includes(x.kind), move: (x) => ["train", "cardio", "stretch"].includes(x.kind) };
  const items = (back ? dayItems(date).filter(() => state.days[date]) : agenda(date)).filter(F[weekFilter]), target = dayTarget(date), kc = back ? eatenOn(date).kcal : plannedKcal(date);
  const I = state.planInfo, wk = strip.filter((d) => d >= today), cooks = wk.flatMap((d) => dayItems(d).filter((x) => x.kind === "cook" && !x.skipped).map((x) => ({ d, x }))), trains = wk.flatMap((d) => dayItems(d).filter((x) => x.kind === "train" && !x.skipped).map((x) => ({ d, x })));
  const last = lastPlanned();
  $("#view").innerHTML = `
    <header class="pagehead"><div><h1>${back ? "Past 7 days" : "Next 7 days"}</h1></div><a class="btn sm ghost" href="#week${back ? "" : "?d=" + shift(today, -1)}">${back ? `Back to today ${ico("next")}` : `${ico("back")} Past days`}</a></header>
    <nav class="weekstrip" aria-label="Days">${strip.map((d) => { const its = state.days[d] || d >= today ? dayItems(d).filter((x) => !x.skipped) : []; return `<a href="#week?d=${d}" class="${d === date ? "on" : ""}" ${d === date ? 'aria-current="date"' : ""}><small>${parseYmd(d).toLocaleDateString(undefined, { weekday: "short" })}</small><b>${parseYmd(d).getDate()}</b><i>${its.some((x) => x.kind === "train") ? ico("dumbbell") : ""}${its.some((x) => x.kind === "cook") ? ico("flame") : ""}${!its.some((x) => ["train", "cook"].includes(x.kind)) ? "·" : ""}</i></a>`; }).join("")}</nav>
    ${back ? "" : planStale() ? banner("Your schedule or targets changed since this plan was made.", "Update the plan", "re") : !last ? banner("These days come from your schedule. Plan them to get dishes, portions and groceries.", "Plan my next 7 days", "re") : daysBetween(today, last) < 6 ? banner(`Planned until ${dayName(last)}.`, "Add the next days", "ext") : ""}
    <div class="cols"><section>
      <div class="row"><h2 class="grow">${dayName(date, true)}</h2><span class="small muted">${kc.toLocaleString()} of ${target.toLocaleString()} kcal ${back ? "eaten" : "planned"}</span></div>
      <div class="seg" role="group" aria-label="Show">${[["all", "Everything"], ["meals", "Food"], ["move", "Training"]].map(([k, l]) => `<button data-f="${k}" aria-pressed="${weekFilter === k}">${l}</button>`).join("")}</div>
      <ul class="list">${items.map((x) => itemRow(date, x)).join("") || `<li class="none">${back ? "Nothing was recorded that day." : "Nothing here yet."}</li>`}</ul>
      ${back ? "" : `<button class="btn wide" id="add">${ico("plus")} Add something to ${dayName(date).toLowerCase()}</button>`}
    </section><aside>
      ${back ? "" : `<section class="card"><h2>Cooking</h2>${cooks.length ? `<ul class="plain">${cooks.map(({ d, x }) => `<li><button class="linkrow" data-item="${x.id}">${ico(x.done ? "check" : "flame")}<b>${esc(x.dishes.map((y) => BY_ID[y.recipe].name).join(" + "))}</b><span class="muted small">${dayName(d)}, ${hhmm(x.time)}</span></button></li>`).join("")}</ul><a class="btn sm" href="#shop">${ico("cart")} Groceries</a>` : `<p class="muted small">No cooking planned.</p>`}</section>
      <section class="card"><h2>Training</h2>${trains.length ? `<ul class="plain">${trains.map(({ d, x }) => `<li><button class="linkrow" data-item="${x.id}">${ico(x.done ? "check" : "dumbbell")}<b>${esc(x.name)}</b><span class="muted small">${dayName(d)}, ${hhmm(x.time)}</span></button></li>`).join("")}</ul>` : `<p class="muted small">No workouts planned.</p>`}</section>
      ${I && last ? `<section class="card"><h2>About this plan</h2>${I.cost ? `<p class="small">Food for these days costs about <b>${fmtMoney(I.cost)}</b>${state.settings.weeklyBudget ? ` (budget ${fmtMoney(state.settings.weeklyBudget)})` : ""}.</p>` : ""}${I.notes?.length ? `<ul class="small notes">${I.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}${I.why?.length ? whyTimes(I.why) : ""}</section>` : ""}
      <section class="acts"><button class="btn" id="replan">${ico("spark")} Re-plan these days</button><a class="btn" href="#you?v=schedule">${ico("edit")} Edit my schedule</a></section>`}
    </aside></div>`;
  bindRows($("#view")); bindPlanBtns();
  $$("[data-f]").forEach((b) => b.onclick = () => { weekFilter = b.dataset.f; redraw(); });
  if ($("#add")) $("#add").onclick = () => addSheet(date);
  if ($("#replan")) $("#replan").onclick = () => {
    openModal(`<h2 class="sheet-h">Re-plan the next 7 days?</h2><p>Stays: everything you’ve done, changed or added yourself, and food you’ve already cooked.</p><p>New: dishes, snacks and workout times for the rest. The grocery list follows.</p><button class="btn primary wide" data-plan="re" data-close>Re-plan</button>`, true);
    bindPlanBtns();
  };
}
function whyTimes(why) {
  return `<details class="small"><summary>Why these workout times?</summary><ul>${why.map((w) => `<li>${esc(w)}</li>`).join("")}<li>Workouts end at least an hour before bed, and are spread out so you recover.</li><li>Dinner follows training, with protein every 3 to 4 hours.</li></ul><a href="#you?v=science">See the research</a></details>`;
}

// ───────────── SHOP: what to buy, and what's in your kitchen ─────────────
let pantryFilter = "";
function renderShop(q) {
  const kitchen = q?.get("v") === "kitchen", L = groceryList();
  $("#view").innerHTML = `<header class="pagehead"><div><h1>Shop</h1></div></header>
    <nav class="seg big"><a href="#shop" ${kitchen ? "" : 'aria-current="page"'}>To buy <span>${L.toBuy.length + state.extras.length}</span></a><a href="#shop?v=kitchen" ${kitchen ? 'aria-current="page"' : ""}>My kitchen <span>${state.cooked.length + Object.keys(state.pantry).filter(stockOf).length}</span></a></nav><div id="sv"></div>`;
  kitchen ? drawKitchen() : drawGroceries(L);
}
const qtyTxt = (i, q = i.buy) => (i.hasQ && Number.isFinite(q) ? `${fmtQty(q, i.unit)} ${i.unit}`.trim() : "");
function drawGroceries(L) {
  const S = state.settings, sum = L.toBuy.reduce((s, i) => s + i.cost, 0), budget = +S.weeklyBudget || 0, by = {}, now = clock();
  for (const i of L.toBuy) (by[i.aisle] = by[i.aisle] || []).push(i);
  const line = (i, got) => `<li class="buy ${got ? "got" : ""}"><button class="ck tick" data-buy="${esc(i.key)}" aria-pressed="${got}" aria-label="${got ? "Not bought" : "Bought"}: ${esc(i.name)}">${got ? ico("check") : ""}</button><span class="b"><b>${esc(i.name)}</b><small>${[qtyTxt(i, got ? i.q : i.buy), i.for.slice(0, 2).join(", ") + (i.for.length > 2 ? ` +${i.for.length - 2}` : "")].filter(Boolean).map(esc).join(" · ")}</small></span>${!got && i.cost ? `<span class="price">${fmtMoney(i.cost)}</span>` : ""}</li>`;
  const f = L.firstCook;
  $("#sv").innerHTML = `
    ${L.list.length || state.extras.length ? `<div class="strip">${ico("cart")}<span class="grow">${L.toBuy.length ? `About <b>${fmtMoney(sum)}</b>${budget ? ` of your ${fmtMoney(budget)} budget` : ""}${f ? `, for cooking from ${dayName(f.date).replace(/^To/, "to")}${f.date === now.date ? ` ${hhmm(f.time)}` : ""}` : ""}` : "You have everything the plan needs."}</span>${L.toBuy.length || state.extras.length ? `<button class="btn sm" id="copy">Copy list</button>` : ""}</div>` : ""}
    <form class="addrow" id="ex-f"><input id="extra" placeholder="Add an item, e.g. coffee" aria-label="Add an item"><button class="btn">${ico("plus")} Add</button></form>
    ${state.extras.length ? `<h3 class="aisle">Your own items</h3><ul class="list">${state.extras.map((x, i) => `<li class="buy"><button class="ck tick" data-x="${i}" aria-label="Bought: ${esc(x)}"></button><span class="b"><b>${esc(x)}</b></span></li>`).join("")}</ul>` : ""}
    ${Object.keys(AISLE_LABEL).filter((a) => by[a]).map((a) => `<h3 class="aisle">${AISLE_LABEL[a]}</h3><ul class="list">${by[a].sort((x, y) => x.name.localeCompare(y.name)).map((i) => line(i, false)).join("")}</ul>`).join("")}
    ${!L.list.length ? `<div class="empty"><p>Nothing to buy: no cooking is planned yet.</p><a class="btn primary" href="${goals().setupDone ? "#week" : "#setup"}">Plan my next 7 days</a></div>` : ""}
    ${L.got.length ? `<details class="gotbox" ${gotOpen ? "open" : ""}><summary>In your kitchen already (${L.got.length})</summary><p class="small muted">Tap one to put it back on the list if you’re out.</p><ul class="list">${L.got.sort((x, y) => x.name.localeCompare(y.name)).map((i) => line(i, true)).join("")}</ul></details>` : ""}
    ${priceSettingsHtml(L.list)}`;
  bindPriceSettings();
  if ($(".gotbox")) $(".gotbox").ontoggle = (e) => (gotOpen = e.target.open);
  $$("[data-buy]").forEach((b) => b.onclick = () => { const i = L.list.find((x) => x.key === b.dataset.buy); change(i.got ? `${i.name}: back on the list` : `${i.name} is in your kitchen`, () => (i.got ? unBuy(i) : markBought(i))); });
  $$("[data-x]").forEach((b) => b.onclick = () => { const x = state.extras[+b.dataset.x]; change(`${x}: got it`, () => state.extras.splice(+b.dataset.x, 1)); });
  $("#ex-f").onsubmit = (e) => { e.preventDefault(); const v = $("#extra").value.trim(); if (!v) return; state.extras.push(v); save(); redraw(); $("#extra").focus(); };
  if ($("#copy")) $("#copy").onclick = () => {
    const t = [...Object.keys(AISLE_LABEL).filter((a) => by[a]).flatMap((a) => [AISLE_LABEL[a].toUpperCase(), ...by[a].map((i) => `- ${[qtyTxt(i), i.name].filter(Boolean).join(" ")}`), ""]), ...(state.extras.length ? ["OTHER", ...state.extras.map((x) => "- " + x)] : [])].join("\n");
    navigator.clipboard.writeText(t).then(() => toast("Grocery list copied"), () => toast("Your browser blocked copying."));
  };
}
let gotOpen = false;
function drawKitchen() {
  const lots = [...state.cooked].filter((l) => BY_ID[l.recipe]).sort((a, b) => (a.where === "freezer") - (b.where === "freezer") || eatBy(a).localeCompare(eatBy(b))), today = todayS();
  const known = { ...ALL_INGS }, f = pantryFilter.toLowerCase(), have = {}, more = [];
  for (const [k, v] of Object.entries(state.pantry)) known[k] = known[k] || { name: v.name, aisle: v.aisle || "other" };
  for (const [k, v] of Object.entries(known)) { if (ALWAYS_HAVE.has(k) || (f && !v.name.toLowerCase().includes(f))) continue; if (stockOf(k)) (have[v.aisle] = have[v.aisle] || []).push({ k, ...v }); else if (f) more.push({ k, ...v }); }
  const ready = RECIPES.filter(isMain).map((r) => ({ r, c: coverage(r) })).filter(({ c }) => c.pct >= 0.5).sort((a, b) => a.c.missing.length - b.c.missing.length).slice(0, 4), n = Object.keys(state.pantry).filter(stockOf).length;
  $("#sv").innerHTML = `
    <h2>Cooked and ready</h2>${lots.length ? `<ul class="list">${lots.map((l) => { const by = eatBy(l), bad = by < today; return `<li class="buy"><span class="ck">${ico(l.where === "freezer" ? "snow" : "fridge")}</span><button class="b" data-lotopen="${l.id}"><b>${esc(BY_ID[l.recipe].name)}, ${fmtPortion(l.portions)}</b><small class="${bad ? "bad" : ""}">${bad ? `Past its date (${dayName(by)})` : `${l.where === "freezer" ? "Frozen, best" : "Eat"} by ${dayName(by)}`}</small></button><span class="go">${ico("next")}</span></li>`; }).join("")}</ul>` : `<p class="muted">Nothing yet. When you finish cooking, the portions show up here.</p>`}
    <h2>Ingredients</h2><input type="search" id="pt-q" class="full" placeholder="Find or add an ingredient" value="${esc(pantryFilter)}" aria-label="Find or add an ingredient">
    ${f ? `<div class="chips">${more.slice(0, 30).map((i) => `<button class="chip" data-pk="${esc(i.k)}">${ico("plus")} ${esc(i.name)}</button>`).join("")}${more.some((i) => i.name.toLowerCase() === f) || Object.values(have).flat().some((i) => i.name.toLowerCase() === f) ? "" : `<button class="chip" id="pt-new">${ico("plus")} Add “${esc(pantryFilter)}”</button>`}</div>`
      : !n ? `<p class="muted">Add what you have, and recipes will show what’s missing. Start with a set:</p>` : ""}
    ${f ? "" : `<div class="chips">${Object.keys(KITS).filter((k) => KITS[k].some((x) => ALL_INGS[x] && !state.pantry[x])).map((k) => `<button class="chip" data-kit="${esc(k)}">${ico("plus")} ${k}</button>`).join("")}</div>`}
    ${Object.keys(AISLE_LABEL).concat("other").filter((a) => have[a]).map((a) => `<h3 class="aisle">${AISLE_LABEL[a] || "Other"}</h3><div class="chips">${have[a].sort((x, y) => x.name.localeCompare(y.name)).map((i) => `<button class="chip have" data-pk="${esc(i.k)}" aria-label="Remove ${esc(i.name)}">${esc(i.name)}${state.pantry[i.k].amt ? ` <small>${esc(stockNote(i.k))}</small>` : ""} ${ico("x")}</button>`).join("")}</div>`).join("")}
    ${n > 3 && ready.length && !f ? `<h2>Cook from what you have</h2><ul class="list">${ready.map(({ r, c }) => recipeRow(r, c.missing.length ? `Missing ${c.missing.slice(0, 3).map((i) => ALL_INGS[i.k].name).join(", ")}${c.missing.length > 3 ? ` +${c.missing.length - 3}` : ""}` : "You have everything")).join("")}</ul>` : ""}`;
  bindLots(); bindRecipes();
  $$("[data-kit]").forEach((b) => b.onclick = () => change(`${b.dataset.kit} added`, () => { for (const k of KITS[b.dataset.kit]) if (ALL_INGS[k] && !stockOf(k)) addToPantry(k); }));
  $$("[data-pk]").forEach((c) => c.onclick = () => { const k = c.dataset.pk, on = stockOf(k); change(`${known[k].name}: ${on ? "used up" : "in your kitchen"}`, () => { if (on) delete state.pantry[k]; else { delete state.pantry[k]; addToPantry(k, known[k].name, known[k].aisle); pantryFilter = ""; } }); });
  const i = $("#pt-q"); i.oninput = () => { pantryFilter = i.value; drawKitchen(); const z = $("#pt-q"); z.focus(); z.setSelectionRange(z.value.length, z.value.length); };
  const add = () => { const v = pantryFilter.trim(); if (!v) return; pantryFilter = ""; change(`${v}: in your kitchen`, () => addToPantry(ingKey(v), v, ALL_INGS[ingKey(v)]?.aisle || "other")); };
  i.onkeydown = (e) => { if (e.key === "Enter") add(); }; if ($("#pt-new")) $("#pt-new").onclick = add;
}
function bindLots() {
  $$("[data-lotopen]").forEach((b) => b.onclick = () => {
    const l = state.cooked.find((y) => y.id === b.dataset.lotopen), r = BY_ID[l.recipe], today = todayS(), bad = eatBy(l) < today;
    openModal(`<h2 class="sheet-h">${esc(r.name)}</h2><p class="muted">${fmtPortion(l.portions)} in the ${l.where}. Cooked ${dayName(l.date).toLowerCase()}, ${bad ? "past its date" : "eat by"} ${dayName(eatBy(l)).toLowerCase()}.</p><p class="small">${esc(r.store.reheat)}</p>
      ${bad ? "" : `<button class="btn primary wide" id="lt-now">${ico("check")} I’m eating it now</button>`}
      <div class="acts">${bad ? "" : `<button class="btn" id="lt-plan">${ico("calendar")} Plan it for a meal</button>${r.store.freeze || l.where === "freezer" ? `<button class="btn" id="lt-mv">${ico(l.where === "freezer" ? "fridge" : "snow")} Move to the ${l.where === "freezer" ? "fridge" : "freezer"}</button>` : ""}`}<button class="btn" id="lt-del">${ico("trash")} ${bad ? "Throw it out" : "It’s gone"}</button></div>`, true);
    const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };
    on("#lt-now", () => { closeModal(); const now = clock(), kind = now.min < 16 * 60 ? "lunch" : "dinner"; change(`Eating ${r.name}`, () => { const x = eatLot(l.id, now.date, kind); x.time = now.min; sortDay(now.date); setDone(x.id); }); });
    on("#lt-plan", () => { openModal(`<h2 class="sheet-h">Eat ${esc(r.name)}</h2>${dayPicker(today)}<label class="field">Meal<select id="lp-m"><option value="lunch">Lunch</option><option value="dinner">Dinner</option></select></label><button class="btn primary wide" id="lp-go">Add to my plan</button>`, true); $("#lp-go").onclick = () => { const d = pickedDay(), m = $("#lp-m").value; if (d > eatBy(l)) return toast(`It only keeps until ${dayName(eatBy(l))}.`); closeModal(); change(`${r.name}: ${dayName(d)} ${m}`, () => eatLot(l.id, d, m)); }; });
    on("#lt-mv", () => { closeModal(); change(`Moved to the ${l.where === "freezer" ? "fridge" : "freezer"}`, () => { const y = state.cooked.find((z) => z.id === l.id); if (y.where === "freezer") { y.where = "fridge"; y.date = shift(today, -Math.max(0, r.store.fridge - 2)); } else y.where = "freezer"; }); });
    on("#lt-del", () => { closeModal(); change(`${r.name} removed`, () => (state.cooked = state.cooked.filter((y) => y.id !== l.id))); });
  });
}
// currency, price level, your own prices
const PRICE_LEVELS = [[0.35, "Very low-cost (e.g. Vietnam, India, Indonesia)"], [0.55, "Low-cost (e.g. Mexico, Thailand, Turkey)"], [0.8, "Medium (e.g. Southern/Eastern Europe)"], [1, "US average"], [1.15, "High (e.g. UK, Western Europe, Australia)"], [1.35, "Very high (e.g. Switzerland, Norway, big cities)"]];
let priceOpen = false;
function priceSettingsHtml(items) {
  const own = state.settings.prices || {}, list = items.filter((i) => i.aisle !== "spice" && i.hasQ).sort((a, b) => b.value - a.value);
  return `<details class="card" id="ps" ${priceOpen ? "open" : ""}><summary>Prices and budget</summary><p class="small muted">Totals are estimates from typical supermarket prices. They get sharper when you enter what you pay.</p>
    <div class="fields"><label class="field">Weekly food budget<input id="ps-budget" type="number" min="0" step="5" value="${state.settings.weeklyBudget || ""}" placeholder="No limit"></label><label class="field">Currency symbol<input id="ps-cur" value="${esc(currency())}"></label>
    <label class="field">Prices where you shop<select id="ps-level">${PRICE_LEVELS.map(([v, l]) => `<option value="${v}" ${priceLevel() === v ? "selected" : ""}>${l}</option>`).join("")}${PRICE_LEVELS.some(([v]) => v === priceLevel()) ? "" : `<option selected value="${priceLevel()}">Your own: ×${priceLevel()}</option>`}</select></label></div>
    ${list.length ? `<h3>What you pay, per kg or litre</h3><ul class="plain prices">${list.map((i) => `<li><span class="grow">${esc(i.name)}</span><input type="number" min="0" step="0.1" data-price="${esc(i.k)}" value="${own[i.k] ?? ""}" placeholder="${(own[i.k] != null ? (usdPerKg(i.name) ?? 4) * priceLevel() : i.perKg).toFixed(2)}" aria-label="Price of ${esc(i.name)}"></li>`).join("")}</ul>` : ""}</details>`;
}
function bindPriceSettings() {
  const S = state.settings, set = (fn) => { fn(); save(); redraw(); }; if (!$("#ps")) return;
  $("#ps").ontoggle = (e) => (priceOpen = e.target.open);
  $("#ps-cur").onchange = (e) => set(() => (S.currency = e.target.value.trim() || "$"));
  $("#ps-level").onchange = (e) => set(() => (S.priceLevel = +e.target.value));
  $("#ps-budget").onchange = (e) => set(() => (S.weeklyBudget = Math.max(0, +e.target.value || 0)));
  $$("[data-price]").forEach((i) => i.onchange = () => set(() => { S.prices = S.prices || {}; if (i.value === "") delete S.prices[i.dataset.price]; else S.prices[i.dataset.price] = +i.value; }));
}

// ───────────── EXPLORE: one search for everything ─────────────
const TYPES = [["recipes", "Recipes"], ["ingredients", "Ingredients"], ["exercises", "Exercises"], ["stretches", "Stretches"]];
const recipeRow = (r, sub) => `<li class="it"><span class="flagbox">${r.flag}</span><button class="b" data-open="${r.id}"><b>${esc(r.name)}</b><small>${esc(sub)}</small></button><button class="btn round" data-planr="${r.id}" aria-label="Plan ${esc(r.name)}">${ico("plus")}</button></li>`;
const recipeCard = (r) => `<article class="rcard"><button class="rmain" data-open="${r.id}"><span class="flagbox">${r.flag}</span><b>${esc(r.name)}</b><small>${esc(r.country)}${cookedIds().has(r.id) ? " · cooked before" : ""}</small><span class="meta">${fmtMin(r.totalMin)}${r.advance.length ? " + soak" : ""} · ${r.nut.kcal} kcal · ${r.nut.p} g protein · ${fmtMoney(recipeCost(r))}</span><span class="tags"><span class="chip diff-${r.difficulty}">${DIFF[r.difficulty]}</span>${Object.keys(state.pantry).length ? `<span class="chip">have ${coverage(r).have}/${r.ing.length}</span>` : ""}</span></button>${heart(r.id)}<button class="btn sm planb" data-planr="${r.id}">${ico("plus")} Plan</button></article>`;
function bindRecipes(root = document) {
  $$("[data-open]", root).forEach((b) => b.onclick = () => openRecipe(b.dataset.open));
  $$("[data-planr]", root).forEach((b) => b.onclick = () => planSheet(b.dataset.planr, picking || {}));
}
function searchAll(q, f) {
  const t = q.toLowerCase().split(/[,\s]+/).filter(Boolean), hit = (h) => t.filter((x) => h.includes(x)).length, all = (h) => t.every((x) => h.includes(x));
  const tagOk = (r) => !f.tag || (f.tag === "favorites" ? isFav(r.id) : f.tag === "have" ? coverage(r).pct >= 0.6 : r.tags.some((x) => x.includes(f.tag)));
  return {
    recipes: RECIPES.map((r) => { const h = `${r.name} ${r.native} ${r.country} ${r.region} ${r.tags.join(" ")}`.toLowerCase(), g = r.ing.map((i) => i.n.toLowerCase()).join(" "); return { r, n: t.filter((x) => h.includes(x) || g.includes(x)).length, name: hit(r.name.toLowerCase() + " " + r.native.toLowerCase()) }; }).filter(({ r, n }) => (!t.length || n > 0) && (!f.country || r.country === f.country) && (!+f.diff || r.difficulty <= +f.diff) && (!+f.maxTime || r.totalMin <= +f.maxTime) && tagOk(r)),
    ingredients: GUIDE.filter((g) => (!t.length || all(`${g.name} ${g.native} ${g.origin} ${g.m.join(" ")}`.toLowerCase())) && (!f.cat || g.cat === f.cat)),
    exercises: XLIB.filter((e) => (!t.length || all(`${e.name} ${e.muscles.map((m) => window.MUSCLES[m]).join(" ")} ${e.pattern} ${e.equip.join(" ")}`.toLowerCase())) && (!f.muscle || e.muscles.includes(f.muscle) || e.sec.includes(f.muscle)) && (!f.mine || canDo(e))),
    stretches: STR.filter((s) => (!t.length || all(`${s.name} ${s.type} ${s.area.map((m) => window.MUSCLES[m] || m).join(" ")}`.toLowerCase())) && (!f.stype || s.type === f.stype)),
  };
}
function renderExplore(q) {
  const f = state.filters; if (q?.get("type") && TYPES.some(([k]) => k === q.get("type"))) { f.type = q.get("type"); history.replaceState(null, "", "#explore"); }
  $("#view").innerHTML = `<header class="pagehead"><div><h1>Explore</h1></div></header>
    ${picking ? `<div class="banner"><span class="grow">Choosing ${picking.meal} for ${dayName(picking.date).toLowerCase()}. Tap a dish’s + to add it.</span><button class="btn sm ghost" id="pk-x">Cancel</button></div>` : ""}
    <div class="searchbox">${ico("search")}<input type="search" id="f-q" placeholder="Dish, ingredient or exercise" value="${esc(f.q)}" aria-label="Search everything"></div>
    <div class="seg big" id="types" role="group" aria-label="What to show"></div><div id="res"></div>`;
  $("#f-q").oninput = (e) => { f.q = e.target.value; f.show = 12; drawExplore(true); };
  if ($("#pk-x")) $("#pk-x").onclick = () => { picking = null; redraw(); };
  drawExplore();
}
function drawExplore(typing) {
  const f = state.filters, R = searchAll(f.q, f);
  if (typing && f.q && !R[f.type].length) { const t = TYPES.find(([k]) => R[k].length); if (t) f.type = t[0]; }
  $("#types").innerHTML = TYPES.map(([k, l]) => `<button data-type="${k}" aria-pressed="${f.type === k}">${l}${f.q ? ` <span>${R[k].length}</span>` : ""}</button>`).join("");
  $$("[data-type]").forEach((b) => b.onclick = () => { f.type = b.dataset.type; f.show = 12; drawExplore(); });
  const list = R[f.type], more = (n) => (n > f.show ? `<button class="btn wide" id="more">Show more (${n - f.show} left)</button>` : ""), opt = (v, cur, l) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${l}</option>`;
  const el = $("#res"), on = (s, fn) => { if ($(s)) $(s).onchange = fn; }, set = (k, v) => { f[k] = v; f.show = 12; drawExplore(); };
  if (f.type === "recipes") {
    const S = { best: (a, b) => b.name - a.name || b.n - a.n || isFav(b.r.id) - isFav(a.r.id) || a.r.name.localeCompare(b.r.name), time: (a, b) => a.r.totalMin - b.r.totalMin, diff: (a, b) => a.r.difficulty - b.r.difficulty, have: (a, b) => coverage(b.r).pct - coverage(a.r).pct, kcal: (a, b) => b.r.nut.kcal - a.r.nut.kcal, protein: (a, b) => b.r.nut.p / b.r.nut.kcal - a.r.nut.p / a.r.nut.kcal, cheap: (a, b) => recipeCost(a.r) - recipeCost(b.r) };
    list.sort(S[f.sort] || S.best);
    const browsing = !f.q && !f.tag && !f.country && !+f.diff && !+f.maxTime, tgt = picking || nextMeal(), fit = browsing ? suggestFor(tgt.date, tgt.meal).slice(0, 3) : [], favs = state.favorites.map((id) => BY_ID[id]).filter(Boolean), learn = browsing ? recommend().slice(0, 2) : [];
    const nf = [f.country, +f.diff, +f.maxTime].filter(Boolean).length;
    el.innerHTML = `${fit.length ? `<h2>Fits ${dayName(tgt.date).toLowerCase()}’s ${tgt.meal}</h2><ul class="list">${fit.map(({ r, why }) => recipeRow(r, `${r.country} · ${why}`)).join("")}</ul>` : ""}
      ${browsing && favs.length ? `<h2>Favorites</h2><ul class="list">${favs.slice(0, 6).map((r) => recipeRow(r, `${r.country} · ${fmtMin(r.totalMin)}`)).join("")}</ul>${favs.length > 6 ? `<button class="btn sm" data-tag="favorites">All ${favs.length} favorites</button>` : ""}` : ""}
      ${learn.length ? `<h2>Learn a new skill</h2><ul class="list">${learn.map(({ r, newSkills, practice }) => recipeRow(r, `${newSkills.length ? "New: " + newSkills.map((s) => SKILL_BY_ID[s].name).join(", ") : "Practice: " + practice.map((s) => SKILL_BY_ID[s].name).join(", ")}`)).join("")}</ul>` : ""}
      <h2>${browsing ? "All recipes" : `${list.length} recipe${list.length === 1 ? "" : "s"}`}</h2>
      <div class="chips scroll">${[["favorites", "Favorites"], ["have", "Mostly at home"], ["quick", "Quick"], ["batch", "Batch"], ["freezer", "Freezes well"], ["veg", "Vegetarian"], ["budget", "Budget"], ["sourced", "Local sources checked"]].map(([k, l]) => `<button class="chip" data-tag="${k}" aria-pressed="${f.tag === k}">${l}</button>`).join("")}</div>
      <details class="filt" ${nf || filtOpen ? "open" : ""}><summary>Filter and sort${nf ? ` (${nf})` : ""}</summary><div class="fields"><label class="field">Country<select id="f-country">${opt("", f.country, "All countries")}${[...new Set(RECIPES.map((r) => r.country))].sort().map((c) => opt(c, f.country, c)).join("")}</select></label><label class="field">Difficulty<select id="f-diff">${opt(0, f.diff, "Any")}${opt(1, f.diff, "Beginner")}${opt(2, f.diff, "Up to intermediate")}</select></label><label class="field">Time<select id="f-time">${opt(0, f.maxTime, "Any")}${[20, 30, 45, 60, 90].map((t) => opt(t, f.maxTime, `Up to ${fmtMin(t)}`)).join("")}</select></label><label class="field">Sort by<select id="f-sort">${[["best", "Best match"], ["time", "Quickest"], ["diff", "Easiest"], ["have", "Most at home"], ["kcal", "Most calories"], ["protein", "Most protein"], ["cheap", "Cheapest"]].map(([v, l]) => opt(v, f.sort, l)).join("")}</select></label></div></details>
      <div class="grid">${list.slice(0, f.show).map(({ r }) => recipeCard(r)).join("")}</div>${list.length ? more(list.length) : `<div class="empty">No recipes match. Try fewer words or filters.</div>`}`;
    bindRecipes(el); $$("[data-tag]", el).forEach((b) => b.onclick = () => set("tag", f.tag === b.dataset.tag ? "" : b.dataset.tag));
    on("#f-country", (e) => set("country", e.target.value)); on("#f-diff", (e) => set("diff", e.target.value)); on("#f-time", (e) => set("maxTime", e.target.value)); on("#f-sort", (e) => set("sort", e.target.value)); $(".filt").ontoggle = (e) => (filtOpen = e.target.open);
  } else if (f.type === "ingredients") {
    list.sort((a, b) => a.name.localeCompare(b.name));
    el.innerHTML = `<div class="chips scroll">${Object.keys(CAT_LABEL).filter((c) => GUIDE.some((g) => g.cat === c)).map((c) => `<button class="chip" data-cat="${c}" aria-pressed="${f.cat === c}">${CAT_LABEL[c]}</button>`).join("")}</div>
      <div class="grid ing-grid">${list.slice(0, f.show).map((g) => { const t = thumbs[g.imgWiki || g.wiki]; return `<button class="icard" data-guide="${g.id}"><span class="ithumb">${t ? `<img src="${esc(t)}" alt="" loading="lazy">` : catIcon(g.cat)}</span><span class="ibody"><b>${esc(g.name)}</b><small>${esc(g.native)}</small><small>${esc(g.origin)} · ${recipesUsing(g).length} recipe${recipesUsing(g).length === 1 ? "" : "s"}</small></span></button>`; }).join("")}</div>${list.length ? more(list.length) : `<div class="empty">No ingredients match.</div>`}<p class="small muted">Photos and summaries: Wikipedia and Wikimedia Commons contributors (CC BY-SA).</p>`;
    $$("[data-cat]", el).forEach((b) => b.onclick = () => set("cat", f.cat === b.dataset.cat ? "" : b.dataset.cat)); $$("[data-guide]", el).forEach((b) => b.onclick = () => openIngredient(b.dataset.guide));
    if (navigator.onLine && !thumbsTried && GUIDE.some((g) => !((g.imgWiki || g.wiki) in thumbs))) { thumbsTried = true; loadThumbs().then(() => { if (CUR.page === "explore" && state.filters.type === "ingredients") drawExplore(); }); }
  } else if (f.type === "exercises") {
    const prog = new Set((buildProgram()?.sessions || []).flatMap((s) => s.items.map((i) => i.id)));
    list.sort((a, b) => isXFav(b.id) - isXFav(a.id) || prog.has(b.id) - prog.has(a.id) || a.level - b.level || a.name.localeCompare(b.name));
    el.innerHTML = `<div class="fields"><label class="field">Muscle<select id="x-m">${opt("", f.muscle, "All muscles")}${Object.entries(window.MUSCLES).map(([k, l]) => opt(k, f.muscle, l)).join("")}</select></label><label class="checkrow"><input type="checkbox" id="x-c" ${f.mine ? "checked" : ""}> Only what I can do with my equipment</label></div>
      <ul class="list">${list.slice(0, f.show).map((e) => `<li class="it"><span class="ck">${ico("dumbbell")}</span><button class="b" data-ex="${e.id}"><b>${esc(e.name)}</b><small>${e.muscles.map((m) => window.MUSCLES[m]).join(", ") || "Balance"} · ${e.equip.join(" or ")} · ${DIFF[e.level].toLowerCase()}${prog.has(e.id) ? " · in your program" : ""}</small></button>${xheart(e.id)}</li>`).join("")}</ul>${list.length ? more(list.length) : `<div class="empty">No exercises match.</div>`}`;
    on("#x-m", (e) => set("muscle", e.target.value)); on("#x-c", (e) => set("mine", e.target.checked)); $$("[data-ex]", el).forEach((b) => b.onclick = () => openExercise(b.dataset.ex));
  } else {
    el.innerHTML = `${f.q ? "" : `<h2>Routines</h2><ul class="list">${window.STRETCH_ROUTINES.map((r) => `<li class="it"><span class="ck">${ico("stretch")}</span><div class="b"><b>${esc(r.name)}</b><small>${Math.max(1, Math.round(routineSec(routineItems(r)) / 60))} min · ${esc(r.when)}</small></div><button class="btn sm" data-rt="${r.id}">${ico("play")} Start</button></li>`).join("")}</ul><h2>All stretches</h2>`}
      <div class="chips">${[["dynamic", "Before training"], ["static", "After training"], ["relax", "Relax"]].map(([k, l]) => `<button class="chip" data-st="${k}" aria-pressed="${f.stype === k}">${l}</button>`).join("")}</div>
      <ul class="list">${list.map((s) => `<li class="it"><span class="ck">${ico("stretch")}</span><button class="b" data-s1="${s.id}"><b>${esc(s.name)}</b><small>${s.area.map((m) => window.MUSCLES[m] || m).join(", ") || "Neck and relaxation"} · ${holdFor(s)} s${s.sides ? " each side" : ""}</small></button></li>`).join("")}</ul>${list.length ? "" : `<div class="empty">No stretches match.</div>`}`;
    $$("[data-rt]", el).forEach((b) => b.onclick = () => playRoutine(b.dataset.rt)); $$("[data-st]", el).forEach((b) => b.onclick = () => set("stype", f.stype === b.dataset.st ? "" : b.dataset.st));
    $$("[data-s1]", el).forEach((b) => b.onclick = () => { const s = STR_BY[b.dataset.s1]; openModal(`<h2 class="sheet-h">${esc(s.name)}</h2><p class="muted">${holdFor(s)} seconds${s.sides ? " on each side" : ""}</p>${okStretch(s) ? "" : `<div class="box amber small">This one is done kneeling, and you asked to go easy on your knees.</div>`}<ol class="steps">${s.how.map((h) => `<li>${esc(h)}</li>`).join("")}</ol><p>${esc(s.cue)}</p><button class="btn primary wide" id="s1-go">${ico("play")} Do it now</button>`, true); $("#s1-go").onclick = () => { closeModal(); startStretchMode(s.name, [s]); }; });
  }
  if ($("#more")) $("#more").onclick = () => { f.show += 12; drawExplore(); };
}
let filtOpen = false, thumbsTried = false;
function nextMeal() { const now = clock(), x = dayItems(now.date).find((y) => MEALS.includes(y.kind) && alive(y) && y.time > now.min); return x ? { date: now.date, meal: x.kind } : { date: shift(now.date, 1), meal: "dinner" }; }

// ───────────── a recipe ─────────────
function openRecipe(id, scale, o = {}) {
  const r = BY_ID[id], ctx = o.item && findItem(o.item)?.it, planned = ctx?.kind === "cook" ? ctx.dishes.find((d) => d.recipe === id)?.servings : ctx?.from && findItem(ctx.from)?.it.dishes?.find((d) => d.recipe === id)?.servings;
  const servings = scale || planned || r.servings, k = servings / r.servings, last = state.journal.filter((j) => j.recipeId === id).sort((a, b) => b.date.localeCompare(a.date))[0], cov = coverage(r), hasP = Object.keys(state.pantry).length > 0;
  openModal(`<div class="recipe-head"><span class="flag">${r.flag}</span><div class="grow"><h1>${esc(r.name)}</h1><p class="muted"><i>${esc(r.native)}</i> · ${esc(r.country)}, ${esc(r.region)}</p></div>${heart(id)}</div>
    <p>${esc(r.intro)}</p>
    <dl class="facts"><div><dt>Time</dt><dd>${fmtMin(r.totalMin)}<small>${fmtMin(r.activeMin)} hands-on</small></dd></div><div><dt>Per portion</dt><dd>${r.nut.kcal} kcal<small>${r.nut.p} g protein, ${r.nut.c} g carbs, ${r.nut.f} g fat${r.side ? `, plus ${SIDES[r.side].label}` : ""}</small></dd></div><div><dt>Cost</dt><dd>${fmtMoney(recipeCost(r))}<small>a portion, estimated</small></dd></div><div><dt>Keeps</dt><dd>${r.store.fridge ? `${r.store.fridge} day${r.store.fridge > 1 ? "s" : ""}` : "Eat fresh"}<small>${r.store.freeze ? `or ${r.store.freeze} months frozen` : "doesn’t freeze well"}</small></dd></div><div><dt>Level</dt><dd>${DIFF[r.difficulty]}</dd></div></dl>
    ${r.advance.length ? `<div class="box amber"><b>The night before:</b> ${r.advance.map((s) => esc(s.t)).join(" ")}</div>` : ""}
    ${last && (last.next || last.good || last.rating) ? `<div class="box blue"><b>Last time (${dayName(last.date)}${last.rating ? `, ${last.rating}/5` : ""}):</b> ${esc(last.next || last.good || "no notes")}</div>` : ""}
    <div class="acts sticky"><button class="btn primary" id="go-plan">${ico("calendar")} Plan it</button><button class="btn" id="go-cook">${ico("play")} Cook now</button><button class="btn" id="go-log">${ico("check")} I cooked this</button></div>
    <div class="two"><div>
      <div class="row"><h2 class="grow">Ingredients</h2><div class="stepper"><button class="btn round" id="sv-minus" aria-label="Fewer portions">−</button><span><b id="sv">${+servings.toFixed(1)}</b> portions</span><button class="btn round" id="sv-plus" aria-label="More portions">+</button></div></div>
      ${hasP ? `<p class="small muted">You have ${cov.have} of ${cov.total}.${cov.missing.length ? ` <button class="link" id="go-missing">Add the missing ${cov.missing.length} to my list</button>` : ""}</p>` : ""}
      <ul class="ing">${r.ing.map((i) => `<li class="${hasP && !inPantry(i.k) ? "missing" : ""}"><span class="q">${fmtQty(i.q != null ? i.q * k : null, i.u)} ${i.u}</span><span class="grow">${i.g ? `<a href="#" class="ing-link" data-ing="${i.g.id}">${esc(i.n)}</a>` : esc(i.n)}</span>${hasP ? (inPantry(i.k) ? `<span class="have-tag">have</span>` : `<span class="need-tag">need</span>`) : ""}</li>`).join("")}</ul>
      <div class="box green"><b>Storing and reheating</b><br>${esc(r.store.reheat)}</div><div class="box"><b>Leftover idea</b><br>${esc(r.next)}</div>
      <p class="small">Skills: ${r.skills.map((s) => `<a href="#you?v=skills" data-close>${SKILL_BY_ID[s].name}</a>`).join(", ")}</p></div>
    <div><h2>Method</h2><ol class="steps">${r.st.map((s, i) => `<li><span class="${s.active ? "tag-a" : "tag-p"}">${s.active ? "Hands-on" : "Hands-off"}, ${s.min >= 240 ? "overnight" : fmtMin(s.min)}</span>${s.min > 0 && s.min < 240 && !s.active ? ` <button class="link small" data-timer="${i}">start timer</button>` : ""}<div>${esc(s.t)}</div></li>`).join("")}</ol>
      <h2>Tips from home cooks</h2><ul>${r.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      <div class="box">${r.sourced ? `<b>Researched from local sources</b>${r.authenticity ? `<p class="small">${esc(r.authenticity)}</p>` : ""}${r.sources.map((s) => `<div class="small"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a> <span class="muted">(${esc(s.lang || "")})</span></div>`).join("")}<p class="small muted">Written in our own words after comparing these pages.</p>` : "<b>Compare with local sources</b>"}<div class="small muted">Search the dish’s native name on sites from ${esc(r.country)}:</div><div class="small">${sourceLinks(r) || "None listed"}</div></div></div></div>`);
  const again = (s) => { const y = $("#modal").scrollTop, z = $("#modal-card").scrollTop; openRecipe(id, s, o); $("#modal").scrollTop = y; $("#modal-card").scrollTop = z; };
  $("#sv-minus").onclick = () => again(Math.max(1, servings - 1)); $("#sv-plus").onclick = () => again(servings + 1);
  const cookItem = ctx?.kind === "cook" && ctx.dishes.length === 1 && !ctx.done ? o.item : null;
  $("#go-cook").onclick = () => { closeModal(); startCookMode(id, { servings, item: cookItem }); };
  $("#go-plan").onclick = () => planSheet(id, { ...(picking || {}), servings }); $("#go-log").onclick = () => finishCookDialog(cookItem, { recipe: id, servings });
  if ($("#go-missing")) $("#go-missing").onclick = () => { closeModal(); change("Added to your grocery list", () => { for (const i of cov.missing) { const l = `${i.q != null ? `${fmtQty(i.q * k, i.u)} ${i.u} `.replace("  ", " ") : ""}${i.n} (${r.name})`; if (!state.extras.includes(l)) state.extras.push(l); } }); };
  $$("#modal-card [data-timer]").forEach((b) => b.onclick = () => { startTimer(`${r.name}, step ${+b.dataset.timer + 1}`, r.st[+b.dataset.timer].min); toast("Timer started"); });
  $$("#modal-card [data-ing]").forEach((a) => a.onclick = (e) => { e.preventDefault(); openIngredient(a.dataset.ing, { recipe: id, servings }); });
}

// ───────────── BATCH COOK: several dishes, one pair of hands ─────────────
function renderBatch(q) {
  const f = findItem(q?.get("id") || "x"); if (!f || f.it.kind !== "cook") return location.replace("#week");
  const { date, it } = f, rs = it.dishes.map((d) => BY_ID[d.recipe]), S = schedule(rs).filter((x) => x.s.min > 0 || x.s.active).sort((a, b) => a.start - b.start || b.s.active - a.s.active), span = Math.max(1, ...S.map((x) => x.end)), solo = rs.reduce((a, r) => a + r.totalMin, 0);
  const at = (m) => hhmm(it.time + m), ticks = new Set(it.steps || []);
  $("#view").innerHTML = `<header class="pagehead"><div><a class="backlink" href="#week?d=${date}">${ico("back")} Week</a><h1>Batch cook</h1><p>${dayName(date, true)}, ${hhmm(it.time)} to ${at(span)}</p></div></header>
    <div class="cols"><section>${it.done ? `<div class="strip">${ico("check")}<span>Done. The portions are in <a href="#shop?v=kitchen">your kitchen</a>.</span></div>` : ""}<p>Follow this order and the dishes share the waiting time: ${fmtMin(span)} instead of ${fmtMin(solo)}.</p>
      <ol class="list blist">${S.map((x, k) => { const key = `${x.j.r.id}:${x.j.steps.indexOf(x.s)}`; return `<li class="it ${ticks.has(key) ? "done" : ""}"><span class="t">${at(x.start)}</span><button class="ck tick" data-step="${key}" aria-pressed="${ticks.has(key)}" aria-label="Step ${k + 1} done">${ticks.has(key) ? ico("check") : ""}</button><div class="b"><small class="dish d${x.j.i % 4}">${esc(x.j.r.name)}${x.s.active ? "" : ", hands-off"}</small><span>${esc(x.s.t)}</span></div>${x.s.min > 0 && !x.s.active ? `<button class="btn sm" data-bt="${x.j.r.name}|${x.s.min}">${fmtMin(x.s.min)}</button>` : ""}</li>`; }).join("")}</ol>
      ${it.done ? "" : `<button class="btn primary wide big" id="b-done">${ico("check")} Finished cooking</button>`}</section>
    <aside><section class="card"><h2>Dishes</h2><ul class="plain">${it.dishes.map((d) => `<li class="row"><button class="linkrow grow" data-rec="${d.recipe}">${BY_ID[d.recipe].flag}<b>${esc(BY_ID[d.recipe].name)}</b><span class="muted small">${fmtPortion(d.servings)}</span></button></li>`).join("")}</ul>${feeds(it.id)}
      ${it.done ? "" : `<label class="field">Add a dish to this session<select id="b-add"><option value="">Choose…</option>${RECIPES.filter((r) => !it.dishes.some((d) => d.recipe === r.id)).sort((a, b) => a.name.localeCompare(b.name)).map((r) => `<option value="${r.id}">${esc(r.name)} (${fmtMin(r.totalMin)})</option>`).join("")}</select></label>`}</section>
      <section class="card"><h2>Get everything out</h2>${it.dishes.map((d) => `<details><summary>${esc(BY_ID[d.recipe].name)}</summary><ul class="small">${recipeLines(d.recipe, d.servings).map((i) => `<li>${fmtQty(i.q, i.u)} ${i.u} ${esc(i.n)}</li>`).join("")}</ul></details>`).join("")}</section></aside></div>`;
  $$("[data-step]").forEach((b) => b.onclick = () => { const k = b.dataset.step; it.steps = ticks.has(k) ? [...ticks].filter((x) => x !== k) : [...ticks, k]; save(); redraw(); });
  $$("[data-bt]").forEach((b) => b.onclick = () => { const [n, m] = b.dataset.bt.split("|"); startTimer(n, +m); });
  $$("[data-rec]").forEach((b) => b.onclick = () => openRecipe(b.dataset.rec, it.dishes.find((d) => d.recipe === b.dataset.rec).servings, { item: it.id }));
  if ($("#b-done")) $("#b-done").onclick = () => finishCookDialog(it.id);
  if ($("#b-add")) $("#b-add").onchange = (e) => { const r = BY_ID[e.target.value]; if (r) change(`${r.name} added. Its portions go to your kitchen`, () => { it.dishes.push({ recipe: r.id, servings: r.servings }); it.mine = true; refreshCook(it); }); };
}

// ───────────── YOU ─────────────
const youHead = (t, sub = "") => `<header class="pagehead"><div><a class="backlink" href="#you">${ico("back")} You</a><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ""}</div></header>`;
const YOU_PAGES = { body: renderBody, schedule: renderSchedule, food: renderFoodPrefs, training: renderTraining, progress: renderProgress, journal: renderJournal, skills: renderSkills, science: renderScience, data: renderData };
function renderYou() {
  const G = goals(), p = G.profile, T = calcTargets(), w = W(), td = trainingDays(), nb = G.schedule.reduce((t, s) => t + (s.blocks || []).length, 0), wi = G.weighIns || [];
  const L = (v, i, t, s) => `<li><a class="linkrow" href="#you?v=${v}">${ico(i)}<span class="grow"><b>${t}</b><small>${s}</small></span>${ico("next")}</a></li>`;
  $("#view").innerHTML = `<header class="pagehead"><div><h1>You</h1></div></header>
    <div class="facts big"><div><dt>Daily target</dt><dd>${T.target.toLocaleString()} kcal<small>${+p.custom > 0 ? "the number you set" : "plus what you burn training"}</small></dd></div><div><dt>Protein</dt><dd>${T.protein} g<small>a day</small></dd></div><div><dt>Weight</dt><dd>${wi.length ? wi[wi.length - 1].kg : p.weight} kg<small>${wi.length ? `on ${wi[wi.length - 1].date.slice(5)}` : "no weigh-ins yet"}</small></dd></div></div>
    ${planStale() ? banner("You changed something your plan depends on.", "Update the plan", "re") : ""}
    <h2>Your plan is built from</h2><ul class="list menu">${L("body", "target", "Body and goal", `${p.age} years, ${p.height} cm, ${p.weight} kg · ${+p.goal > 0 ? "gaining weight" : "keeping weight"}`)}${L("schedule", "calendar", "Schedule", `${nb ? `${nb} class${nb === 1 ? "" : "es or shifts"} a week` : "no classes or shifts"} · ${td.length} workout${td.length === 1 ? "" : "s"} a week`)}${L("food", "meal", "Food preferences", `${G.prefs.veg ? "vegetarian · " : ""}${["", "beginner recipes", "up to intermediate", "any difficulty"][G.prefs.maxDiff]}${state.settings.weeklyBudget ? ` · ${fmtMoney(state.settings.weeklyBudget)} a week` : ""}`)}${L("training", "dumbbell", "Training", `${w.equip === "gym" ? "gym" : w.equip === "home" ? "home" : "no equipment"} · ${w.sessionMin}-minute sessions · ${w.level}`)}</ul>
    <h2>How it’s going</h2><ul class="list menu">${L("progress", "chart", "Progress", `${w.sessions.length} workouts, ${wi.length} weigh-ins`)}${L("journal", "book", "Cooking journal", `${state.journal.length} cooks, ${cookedIds().size} dishes`)}${L("skills", "award", "Cooking skills", `${Object.values(skillCounts()).filter((n) => n >= 5).length} of ${window.SKILLS.length} confident`)}</ul>
    <h2>More</h2><ul class="list menu">${L("science", "flask", "The science", "the research behind every number")}${L("data", "save", "Backup and app", "everything is stored on this device")}</ul>`;
  bindPlanBtns();
}
// fields that write straight into goals()
const gSel = (id, val, opts) => `<select data-g="${id}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(val) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
const LIMIT = { age: [10, 100], height: [100, 230], weight: [30, 250], custom: [0, 8000] };
function bindGoalInputs(rerender) {
  const G = goals();
  $$("[data-g]").forEach((el) => el.onchange = () => {
    const path = el.dataset.g.split("."); let o = G; for (const k of path.slice(0, -1)) o = o[k];
    const last = path[path.length - 1], num = el.type === "number" || /^(activity|goal|proteinPerKg|cook|maxDiff|perWeek|min)$/.test(last);
    if (num && LIMIT[last] && el.value !== "" && (+el.value < LIMIT[last][0] || +el.value > LIMIT[last][1])) { toast(`Please enter ${LIMIT[last][0]} to ${LIMIT[last][1]}.`); el.value = o[last] || ""; return; }
    if (num && el.value === "" && last !== "custom") { el.value = o[last]; return; }
    if (el.type === "time" && !el.value) { el.value = o[last]; return; }
    o[last] = el.type === "checkbox" ? el.checked : num ? +el.value : el.value;
    if (path[0] === "profile") G.profileSet = true;
    save(); rerender();
  });
}
const bodyFields = () => { const p = goals().profile; return `<div class="fields"><label class="field">Sex${gSel("profile.sex", p.sex, [["male", "Male"], ["female", "Female"]])}</label><label class="field">Age<input type="number" inputmode="numeric" data-g="profile.age" value="${p.age}"></label><label class="field">Height (cm)<input type="number" inputmode="numeric" data-g="profile.height" value="${p.height}"></label><label class="field">Weight (kg)<input type="number" step="0.1" inputmode="decimal" data-g="profile.weight" value="${p.weight}"></label></div>`; };
const ACTIVITY = [[1.2, "Mostly sitting"], [1.3, "Some walking (most people)"], [1.45, "On my feet a lot"], [1.6, "Physical job"]];
const activityField = () => { const a = goals().profile.activity; return `<label class="field">Your day, not counting workouts${gSel("profile.activity", a, ACTIVITY.some(([v]) => v === +a) ? ACTIVITY : [...ACTIVITY, [a, `Your own (×${a})`]])}</label>`; };
function goalCards() {
  const p = goals().profile, T = trainingProfile(), cur = +p.goal, opts = [[T.surplus, "Recommended for you", `about ${(T.ratePct / 100 * p.weight).toFixed(2)} kg a week: mostly muscle, little fat`], [0, "Keep my weight", "train and eat well"], [250, "Gain slowly", "+250 kcal a day"], [400, "Gain steadily", "+400 kcal a day"], [550, "Gain faster", "+550 kcal a day, a bit more fat"]].filter(([v], i, a) => a.findIndex(([x]) => x === v) === i);
  if (!opts.some(([v]) => v === cur)) opts.push([cur, "Your adjusted goal", `${cur > 0 ? "+" : ""}${cur} kcal a day`]);
  return `<div class="choices" role="radiogroup" aria-label="Goal">${opts.map(([v, l, s]) => `<label><input type="radio" name="goal" value="${v}" ${v === cur && !+p.custom ? "checked" : ""}><span><b>${l}</b><small>${s}</small></span></label>`).join("")}</div>`;
}
const bindGoalCards = (re) => $$("[name=goal]").forEach((r) => r.onchange = () => { const p = goals().profile; p.goal = +r.value; p.custom = 0; goals().profileSet = true; save(); re(); });
function renderBody() {
  const p = goals().profile, T = calcTargets();
  $("#view").innerHTML = `${youHead("Body and goal")}
    <div class="facts big"><div><dt>You burn</dt><dd>${T.tdee.toLocaleString()} kcal<small>on a day without workouts</small></dd></div><div><dt>You eat</dt><dd>${T.target.toLocaleString()} kcal<small>${+p.custom > 0 ? "fixed, every day" : "plus each day’s training"}</small></dd></div><div><dt>Expected</dt><dd>${T.perWeek > 0 ? "+" : ""}${T.perWeek} kg<small>a week</small></dd></div></div>
    <section class="card"><h2>About you</h2>${bodyFields()}${activityField()}</section><section class="card"><h2>Your goal</h2>${goalCards()}
      <details ${+p.custom ? "open" : ""}><summary>Set the numbers myself</summary><div class="fields"><label class="field">Calories a day<input type="number" min="0" step="50" data-g="profile.custom" value="${p.custom || ""}" placeholder="Automatic"></label><label class="field">Protein${gSel("profile.proteinPerKg", p.proteinPerKg, [[1.6, "1.6 g per kg"], [1.8, "1.8 g per kg"], [2, "2.0 g per kg"], [2.2, "2.2 g per kg"]])}</label></div><p class="small muted">A number you set is used as is, every day. Workouts aren’t added on top.</p></details></section>
    ${weighCard()}<p class="small muted">Estimates from the Mifflin–St Jeor formula, not medical advice. <a href="#you?v=science">See the science</a></p>`;
  bindGoalInputs(redraw); bindGoalCards(redraw); bindWeigh(redraw);
}
// weekly weigh-in, used on Body and Progress
function weighCard() {
  const G = goals(), L = G.weighIns || []; let msg = "", delta = 0;
  if (L.length >= 2) {
    const a = L[Math.max(0, L.length - 5)], b = L[L.length - 1], weeks = Math.max(1, daysBetween(a.date, b.date) / 7), rate = Math.round(((b.kg - a.kg) / weeks) * 100) / 100, goal = +G.profile.custom > 0 ? calcTargets().target - calcTargets().tdee : +G.profile.goal;
    msg = `You’re changing by ${rate > 0 ? "+" : ""}${rate} kg a week. `;
    if (daysBetween(a.date, b.date) < 13) msg += "Two weeks of weigh-ins give a clearer picture."; else if (goal > 0 && rate < 0.1) { delta = 150; msg += "That’s slower than planned, so add about 150 kcal a day."; } else if (goal > 0 && rate > 0.6) { delta = -150; msg += "That’s faster than needed, so take off about 150 kcal a day."; } else msg += "Right on track.";
  }
  return `<section class="card"><h2>Weekly weigh-in</h2><form class="addrow" id="w-f"><input type="date" id="w-d" value="${todayS()}" max="${todayS()}" aria-label="Date"><input type="number" step="0.1" id="w-kg" placeholder="kg" inputmode="decimal" aria-label="Weight in kg"><button class="btn">Save</button></form>
    ${msg ? `<div class="box ${delta ? "amber" : "green"} small">${msg}${delta ? ` <button class="btn sm" id="w-ap" data-d="${delta}">Do that</button>` : ""}</div>` : `<p class="small muted">Same day each week, before breakfast. After two weeks the app tells you if your target needs a nudge.</p>`}
    ${L.length > 1 ? sparkline(L.slice(-20).map((x) => x.kg), 280, 60) : ""}${L.length ? `<div class="chips">${L.slice(-6).map((x) => `<button class="chip" data-wd="${x.date}" aria-label="Delete ${x.date}">${x.date.slice(5)}: ${x.kg} kg ${ico("x")}</button>`).join("")}</div>` : ""}</section>`;
}
function bindWeigh() {
  const G = goals(), sync = () => { const L = G.weighIns; L.sort((a, b) => a.date.localeCompare(b.date)); if (L.length) goals().profile.weight = L[L.length - 1].kg; };
  $("#w-f").onsubmit = (e) => { e.preventDefault(); const kg = +$("#w-kg").value, d = $("#w-d").value; if (!(kg >= 30 && kg <= 250) || !d) return toast("Enter a weight between 30 and 250 kg."); change(`${kg} kg saved`, () => { G.weighIns = (G.weighIns || []).filter((x) => x.date !== d).concat({ date: d, kg }); sync(); G.profileSet = true; }); };
  $$("[data-wd]").forEach((b) => b.onclick = () => change("Weigh-in deleted", () => { G.weighIns = G.weighIns.filter((x) => x.date !== b.dataset.wd); sync(); }));
  if ($("#w-ap")) $("#w-ap").onclick = () => { const d = +$("#w-ap").dataset.d; change(`Target ${d > 0 ? "raised" : "lowered"} by ${Math.abs(d)} kcal`, () => { const p = G.profile; if (+p.custom > 0) p.custom = +p.custom + d; else p.goal = +p.goal + d; }); };
}
// ── schedule: wake & bed, classes & work, commute, workouts
function scheduleEditor() {
  const G = goals(), C = cmt(), opt = (v, cur, l) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${l}</option>`, groups = {};
  G.schedule.forEach((s, i) => (s.blocks || []).forEach((b) => { const k = [b.kind, b.label, b.from, b.to].join("|"); (groups[k] = groups[k] || { b, days: [], ids: [] }).days.push(i); groups[k].ids.push(b.id); }));
  const list = Object.values(groups).sort((a, b) => a.days[0] - b.days[0] || a.b.from.localeCompare(b.b.from));
  return `<section class="card"><h2>Classes, work and study</h2>
      ${list.length ? `<ul class="list">${list.map((g) => `<li class="it"><span class="ck">${ico(BUSY_ICON[g.b.kind] || "clock")}</span><span class="b"><b>${esc(g.b.label || BLOCK_KINDS[g.b.kind]?.[1])}</b><small>${g.days.map((d) => DAYS[d]).join(", ")} · ${g.b.from} to ${g.b.to}</small></span><button class="btn round" data-bkdel="${g.ids.join(",")}" aria-label="Remove ${esc(g.b.label || "this")}">${ico("trash")}</button></li>`).join("")}</ul>` : `<p class="muted small">Add anything that happens every week. No fixed commitments? Skip this.</p>`}
      <div class="fields"><label class="field">What<input id="bk-label" placeholder="e.g. Calculus"></label><label class="field">Type<select id="bk-kind">${Object.entries(BLOCK_KINDS).filter(([k]) => k !== "commute").map(([k, [, l]]) => opt(k, "class", l)).join("")}</select></label><label class="field">From<input type="time" id="bk-from" value="09:00"></label><label class="field">To<input type="time" id="bk-to" value="10:15"></label></div>
      <div class="daypick" role="group" aria-label="Days">${DAYS.map((d, i) => `<label><input type="checkbox" data-bkday="${i}"><span>${d}</span></label>`).join("")}</div><button class="btn" id="bk-add">${ico("plus")} Add to my week</button></section>
    <section class="card"><h2>Getting around and training</h2><div class="fields"><label class="field">Commute, one way${gSel("commute.min", C.min, [0, 10, 15, 20, 30, 45, 60, 75, 90].map((m) => [m, m ? `${m} min` : "None"]))}</label><label class="field">By${gSel("commute.mode", C.mode, [["walk", "Walking"], ["bike", "Bike"], ["transit", "Bus or train"], ["car", "Car"]])}</label><label class="field">I train${gSel("commute.gym", C.gym, [["home", "At home"], ["near-home", "At a gym near home"], ["campus", "At a gym on campus or near work"]])}</label><label class="field">Workouts a week${gSel("commute.perWeek", C.perWeek, [[0, "None"], [2, "2"], [3, "3 (good start)"], [4, "4"], [5, "5"], [6, "6"]])}</label></div>${["walk", "bike"].includes(C.mode) && +C.min ? `<p class="small muted">Your commute counts as cardio, and its calories are added.</p>` : ""}</section>
    <section class="card"><h2>Sleep</h2><div class="fields">${[["Wake up, weekdays", "wake", [0, 1, 2, 3, 4]], ["Wake up, weekend", "wake", [5, 6]], ["Bedtime, Sunday to Thursday", "bed", [0, 1, 2, 3, 6]], ["Bedtime, Friday and Saturday", "bed", [4, 5]]].map(([l, k, d]) => `<label class="field">${l}<input type="time" data-sl="${d}" data-k="${k}" value="${k === "bed" ? bedOf(G.schedule[d[0]]) : G.schedule[d[0]].wake}"></label>`).join("")}</div></section>`;
}
function bindSchedule(re) {
  const G = goals(); bindGoalInputs(re);
  $("#bk-add").onclick = () => {
    const from = $("#bk-from").value, to = $("#bk-to").value, days = $$("[data-bkday]").filter((c) => c.checked).map((c) => +c.dataset.bkday);
    if (!from || !to || toMin(to) <= toMin(from)) return toast("The end has to be after the start."); if (!days.length) return toast("Pick at least one day.");
    const kind = $("#bk-kind").value, label = $("#bk-label").value.trim();
    change(`${label || BLOCK_KINDS[kind][1]} added on ${days.map((d) => DAYS[d]).join(", ")}`, () => days.forEach((i) => (G.schedule[i].blocks = G.schedule[i].blocks || []).push({ id: uid(), kind, label, from, to })));
  };
  $$("[data-bkdel]").forEach((b) => b.onclick = () => { const ids = b.dataset.bkdel.split(","); change("Removed from your week", () => goals().schedule.forEach((s) => (s.blocks = (s.blocks || []).filter((x) => !ids.includes(x.id))))); });
  $$("[data-sl]").forEach((i) => i.onchange = () => { if (!i.value) return; i.dataset.sl.split(",").forEach((d) => (G.schedule[+d][i.dataset.k] = i.value)); save(); re(); });
}
function renderSchedule() {
  const G = goals(), P = G.prefs;
  $("#view").innerHTML = `${youHead("Schedule", "Your normal week. For a one-off, add an appointment to that day instead.")}${planStale() ? banner("Your schedule changed since this plan was made.", "Update the plan", "re") : ""}
    ${scheduleEditor()}<section class="card"><h2>Your week at a glance</h2>${weekGlance()}</section>
    <section class="card"><h2>Fine-tune each day</h2><label class="checkrow"><input type="checkbox" data-g="prefs.autoTimes" ${P.autoTimes !== false ? "checked" : ""}> Let planning choose my training times and cooking days</label>
      ${G.schedule.map((s, i) => `<details class="dayrow"><summary><b>${DAYS[i]}</b> <span class="muted small">${s.wake} to ${bedOf(s)}${s.train ? ` · trains ${s.trainAt}` : ""} · ${+s.cook ? `${fmtMin(+s.cook)} to cook` : "no cooking"}</span></summary><div class="fields"><label class="field">Wake up<input type="time" data-g="schedule.${i}.wake" value="${s.wake}"></label><label class="field">Bedtime<input type="time" data-g="schedule.${i}.bed" value="${bedOf(s)}"></label>
        ${P.autoTimes === false ? `<label class="field">Training<select data-tr="${i}"><option value="">No</option><option value="1" ${s.train ? "selected" : ""}>Yes</option></select></label>${s.train ? `<label class="field">Training time<input type="time" data-g="schedule.${i}.trainAt" value="${s.trainAt}"></label>` : ""}<label class="field">Time to cook${gSel(`schedule.${i}.cook`, s.cook, [[0, "None"], [15, "15 min"], [20, "20 min"], [30, "30 min"], [45, "45 min"], [60, "1 hour"], [90, "1.5 hours"], [120, "2 hours"], [180, "3 hours"]])}</label>` : ""}
        <label class="field">Breakfast${gSel(`schedule.${i}.b`, s.b, [["home", "Yes"], ["skip", "I skip it"]])}</label><label class="field">Lunch${gSel(`schedule.${i}.l`, s.l, [["home", "At home"], ["packed", "Packed"], ["out", "Eat out"]])}</label><label class="field">Dinner${gSel(`schedule.${i}.d`, s.d, [["home", "At home"], ["out", "Eat out"]])}</label></div></details>`).join("")}</section>`;
  bindSchedule(redraw); bindPlanBtns();
  $$("[data-tr]").forEach((e) => e.onchange = () => { G.schedule[+e.dataset.tr].train = !!e.value; save(); redraw(); });
  $$(".dayrow").forEach((d, i) => { d.open = openDay === i; d.addEventListener("toggle", () => { if (d.open) openDay = i; else if (openDay === i) openDay = -1; }); });
}
let openDay = -1;
function weekGlance() {
  const info = goals().schedule.map((_, i) => dayInfo(i)), lo = Math.floor(Math.min(...info.map((d) => d.wake)) / 60) * 60, hi = Math.ceil(Math.max(...info.map((d) => d.bed)) / 60) * 60, span = hi - lo, pos = (a, b) => `left:${((a - lo) / span) * 100}%;width:${Math.max(0.6, ((b - a) / span) * 100)}%`, hours = [];
  for (let h = lo; h <= hi; h += 240) hours.push(h);
  return `<div class="glance"><span></span><div class="ghours">${hours.map((h) => `<span style="left:${((h - lo) / span) * 100}%">${hhmm(h)}</span>`).join("")}</div>${info.map((d, i) => `<b>${DAYS[i]}</b><div class="track"><div class="gsleep" style="${pos(lo, d.wake)}"></div><div class="gsleep" style="${pos(d.bed, hi)}"></div>${d.busy.map((b) => `<div class="gblk g-${b.kind}" style="${pos(b.start, b.end)}" title="${esc(`${b.label} ${hhmm(b.start)} to ${hhmm(b.end)}`)}">${b.end - b.start >= 75 ? esc(b.label) : ""}</div>`).join("")}${d.train ? `<div class="gblk g-train" style="${pos(d.train.start, d.train.end)}" title="Workout ${hhmm(d.train.start)}"></div>` : ""}</div>`).join("")}<span></span><div class="glegend small"><span class="g-class">class</span><span class="g-work">work</span><span class="g-study">study</span><span class="g-commute">commute</span><span class="g-train">workout</span></div></div>`;
}
const foodFields = () => { const P = goals().prefs; return `<div class="fields"><label class="field">Recipes${gSel("prefs.maxDiff", P.maxDiff, [[1, "Beginner only"], [2, "Up to intermediate"], [3, "Any difficulty"]])}</label><label class="field">Weekly food budget (${esc(currency())})<input type="number" min="0" step="5" id="g-budget" value="${state.settings.weeklyBudget || ""}" placeholder="No limit"></label><label class="field">People eating<input type="number" min="1" max="8" id="g-hh" value="${household()}"></label></div><label class="checkrow"><input type="checkbox" data-g="prefs.veg" ${P.veg ? "checked" : ""}> Vegetarian only</label><label class="checkrow"><input type="checkbox" data-g="prefs.favs" ${P.favs ? "checked" : ""}> Plan my favorites more often</label>`; };
const bindFood = () => { $("#g-budget").onchange = (e) => { state.settings.weeklyBudget = Math.max(0, +e.target.value || 0); save(); redraw(); }; $("#g-hh").onchange = (e) => { state.settings.household = Math.min(8, Math.max(1, Math.round(+e.target.value) || 1)); save(); redraw(); }; };
function renderFoodPrefs() {
  $("#view").innerHTML = `${youHead("Food preferences")}<section class="card">${foodFields()}<p class="small muted">Prices and currency are at the bottom of <a href="#shop">Shop</a>.</p></section>${planStale() ? banner("Your preferences changed since this plan was made.", "Update the plan", "re") : ""}`;
  bindGoalInputs(redraw); bindFood(); bindPlanBtns();
}
const wSel = (k, cur, opts) => `<select data-wk="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
const trainFields = () => { const w = W(); return `<div class="fields"><label class="field">Experience${wSel("level", w.level, [["beginner", "Beginner"], ["intermediate", "6+ months"], ["advanced", "2+ years"]])}</label><label class="field">Equipment${wSel("equip", w.equip, [["gym", "Gym"], ["home", "Dumbbells and bands"], ["bodyweight", "None"]])}</label></div>${w.equip === "gym" ? "" : `<label class="checkrow"><input type="checkbox" data-wk="pullupBar" ${w.pullupBar ? "checked" : ""}> I have a pull-up bar</label>`}<fieldset class="checks"><legend>Go easy on my</legend>${["knee", "back", "shoulder"].map((s) => `<label class="checkrow"><input type="checkbox" data-limit="${s}" ${w.limits.includes(s) ? "checked" : ""}> ${s}s</label>`.replace("backs", "back")).join("")}</fieldset>`; };
function bindTrain(re) {
  const w = W(); $$("[data-wk]").forEach((e) => e.onchange = () => { w[e.dataset.wk] = e.type === "checkbox" ? e.checked : e.dataset.wk === "sessionMin" ? +e.value : e.value; save(); re(); });
  $$("[data-limit]").forEach((c) => c.onchange = () => { w.limits = c.checked ? [...w.limits, c.dataset.limit] : w.limits.filter((x) => x !== c.dataset.limit); save(); re(); });
}
function renderTraining() {
  const w = W(), P = buildProgram(), T = trainingProfile(), C = cardioPlan(), G = goals(), td = trainingDays(), block = Math.floor((new Date() - parseYmd(w.blockStart)) / (7 * 864e5)) + 1;
  $("#view").innerHTML = `${youHead("Training", "Your program is built from your body, goal, equipment and schedule.")}${planStale() ? banner("Your training setup changed since this plan was made.", "Update the plan", "re") : ""}
    <section class="card"><h2>Setup</h2>${trainFields()}<div class="fields"><label class="field">I train to${wSel("wgoal", w.wgoal, [["gain", "Build muscle"], ["strength", "Get stronger"], ["health", "Stay healthy"]])}</label><label class="field">Session length${wSel("sessionMin", w.sessionMin, [[30, "30 min"], [45, "45 min"], [60, "60 min"], [75, "75 min"], [90, "90 min"]])}</label><label class="field">Cardio${wSel("cardio", w.cardio, Object.entries(window.CARDIO_OPTIONS).map(([k, o]) => [k, o.name]))}</label></div><p class="small muted">Workouts per week and training place are in <a href="#you?v=schedule">Schedule</a>.</p></section>
    ${T.youth ? `<div class="box amber small">Under 18: strength training is safe and helpful with good coaching. Learn the movements with light weights first, and aim for 60 active minutes a day (WHO).</div>` : ""}${T.older ? `<div class="box amber small">65 and over: fewer all-out sets, more recovery, and balance work in each session (WHO 2020).</div>` : ""}
    ${P ? `<h2>${esc(P.split.name)}, ${td.length} time${td.length > 1 ? "s" : ""} a week</h2><p class="small muted">Week ${block} of this block${block >= 6 ? ". Time for a lighter week with half the sets" : ""}. <button class="link" id="nb">Start a new block</button></p>
      <div class="grid">${td.map((d, k) => { const s = P.week[k]; return `<section class="card"><h3>${DAYS[d]} ${G.schedule[d].trainAt}: ${esc(s.name)}</h3><p class="small muted">${s.minutes} min</p><ol class="exlist">${s.items.map((it) => `<li data-ex="${it.id}" role="button" tabindex="0"><b>${esc(XBY[it.id].name)}</b> <span class="muted small">${it.sets} × ${it.reps}${suggestWeight(it.id) ? ` · ${suggestWeight(it.id)} kg` : ""}</span></li>`).join("")}</ol><button class="btn sm" data-sk="${k}">${ico("play")} Start now</button></section>`; }).join("")}</div>
      <details class="card"><summary>Weekly sets per muscle</summary><p class="small muted">Hard sets a week. Helper muscles count half.</p>${Object.entries(window.MUSCLES).map(([m, l]) => { const v = Math.round(P.volume[m] * 2) / 2, t = P.targetFor(m); return `<div class="vrow"><span>${l}</span><div class="bar"><div style="width:${Math.min(100, (v / (t * 1.5)) * 100)}%;background:${v >= t * 0.8 ? "var(--green)" : "var(--amber)"}"></div></div><span class="small"><b>${v}</b> of ${t}</span></div>`; }).join("")}</details>
      <details class="card"><summary>Equipment you’ll use</summary><div class="chips">${P.equipNeeded.map((q) => `<span class="chip">${esc(q)}</span>`).join("")}</div>${w.equip === "gym" ? "" : `<p class="small muted">Rough prices: ${["dumbbell", "band", "pullup bar", "bench"].map((q) => esc(window.EQUIP_COST[q] || q)).join(", ")}.</p>`}</details>` : `<div class="empty"><p>No training days yet.</p><a class="btn primary" href="#you?v=schedule">Choose workouts a week</a></div>`}
    <p class="small">Cardio: ${C.total} minutes a week (WHO recommends 150 to 300)${C.commuteTotal ? `, ${C.commuteTotal} of them from your commute` : ""}. ${esc(C.opt.note)}</p><div class="acts"><a class="btn" href="#explore?type=exercises">${ico("dumbbell")} All exercises</a><a class="btn" href="#explore?type=stretches">${ico("stretch")} Stretches</a></div>`;
  bindTrain(redraw); bindPlanBtns(); $$("[data-ex]").forEach((b) => b.onclick = () => openExercise(b.dataset.ex)); $$("[data-sk]").forEach((b) => b.onclick = () => startWorkoutMode(P.week[+b.dataset.sk]));
  if ($("#nb")) $("#nb").onclick = () => { w.blockStart = ymd(mondayOf(new Date())); save(); redraw(); };
}
function renderJournal() {
  const L = [...state.journal].filter((j) => BY_ID[j.recipeId]).sort((a, b) => b.date.localeCompare(a.date)), cc = new Set(L.map((j) => BY_ID[j.recipeId].country)), all = Object.keys(window.FLAGS).filter((c) => c !== "Basics");
  $("#view").innerHTML = `${youHead("Cooking journal", `${L.length} cook${L.length === 1 ? "" : "s"}, ${cookedIds().size} dishes, ${all.filter((c) => cc.has(c)).length} of ${all.length} countries`)}
    ${L.length ? `<ul class="list">${L.map((j) => { const r = BY_ID[j.recipeId]; return `<li class="it"><span class="flagbox">${r.flag}</span><button class="b" data-open="${r.id}"><b>${esc(r.name)}</b><small>${dayName(j.date)}${j.rating ? ` · <span class="stars">${"★".repeat(j.rating)}</span>` : ""}</small>${j.good ? `<small>Went well: ${esc(j.good)}</small>` : ""}${j.next ? `<small>Next time: ${esc(j.next)}</small>` : ""}</button><button class="btn round" data-jd="${j.id}" aria-label="Delete entry">${ico("trash")}</button></li>`; }).join("")}</ul>` : `<div class="empty"><p>Dishes you cook show up here with your notes.</p><a class="btn primary" href="#explore">Find something to cook</a></div>`}
    <h2>Culinary passport</h2><div class="stamps">${all.map((c) => `<div class="stamp ${cc.has(c) ? "on" : ""}"><div><span class="f fl">${window.FLAGS[c]}</span>${c}</div></div>`).join("")}</div>`;
  bindRecipes(); $$("[data-jd]").forEach((b) => b.onclick = () => change("Entry deleted", () => (state.journal = state.journal.filter((j) => j.id !== b.dataset.jd))));
}

// ───────────── backup, restore, app ─────────────
function download(name, data) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function renderData() {
  const old = store.get("backup_v1", null);
  $("#view").innerHTML = `${youHead("Backup and app")}<section class="card"><h2>Your data</h2><p>Everything is stored only in this browser, on this device. Save a backup to keep it safe or to move it to your phone.</p><div class="acts"><button class="btn primary" id="bk-export">${ico("save")} Save a backup</button><label class="btn">${ico("undo")} Restore a backup<input type="file" id="bk-import" accept=".json,application/json" class="vh"></label></div>${old ? `<p class="small muted">A copy of your data from before the redesign is kept too. <button class="link" id="bk-old">Download it</button></p>` : ""}</section>
    <section class="card"><h2>App</h2><p>${navigator.serviceWorker?.controller ? "Works offline on this device." : "Offline mode is getting ready. Reload once to finish."}</p><div class="acts">${installPrompt ? `<button class="btn" id="inst">${ico("save")} Install the app</button>` : ""}<a class="btn" href="#setup">${ico("spark")} Go through setup again</a></div></section>`;
  $("#bk-export").onclick = () => download(`world-kitchen-backup-${ymd(new Date())}.json`, { app: "world-kitchen", version: 2, exported: new Date().toISOString(), ...Object.fromEntries(STATE_KEYS.map((k) => [k, state[k]])) });
  if ($("#bk-old")) $("#bk-old").onclick = () => download("world-kitchen-before-redesign.json", old);
  if ($("#inst")) $("#inst").onclick = async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; redraw(); };
  $("#bk-import").onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return; let d; try { d = JSON.parse(await file.text()); } catch { return toast("That file isn’t a valid backup."); }
    if (d?.app !== "world-kitchen") return toast("That file isn’t a World Kitchen backup.");
    openModal(`<h2 class="sheet-h">Restore this backup?</h2><p>Saved ${esc(String(d.exported).slice(0, 10))}, with ${(d.journal || []).length} cooks and ${Object.keys(d.pantry || {}).length} ingredients. It replaces what’s on this device now.</p><button class="btn primary wide" id="rs">Restore it</button>`, true);
    $("#rs").onclick = () => { closeModal(); change("Backup restored", () => restore(d)); };
  };
}
function restore(d) {
  const old = !d.days, blank = { journal: [], extras: [], settings: { household: 1 }, pantry: {}, favorites: [], workout: { equip: "gym", level: "beginner", log: {} }, goals: null, cooked: [], planInfo: null };
  for (const [k, v] of Object.entries(blank)) state[k] = d[k] ?? v; state.days = d.days || {};
  goals(); W(); if (old) migrate(d);
}

// ───────────── SETUP: four short steps ─────────────
let setupPlan = null;
function renderSetup(q) {
  const n = Math.min(4, Math.max(1, +q?.get("s") || 1)), T = ["About you", "Your goal", "Your week", "Your plan"], G = goals();
  if (n === 4 && !setupPlan) { try { setupPlan = makePlan(); save(); } catch (e) { console.error(e); } }
  const body = [
    () => `${bodyFields()}${activityField()}<h3>Training</h3>${trainFields()}`,
    () => { const c = calcTargets(); return `${goalCards()}<div class="strip">${ico("target")}<span>That’s about <b>${c.target.toLocaleString()} kcal</b> and <b>${c.protein} g protein</b> a day, plus what you burn training.</span></div><h3>Food</h3>${foodFields()}`; },
    () => scheduleEditor(),
    () => { const R = setupPlan; if (!R) return `<div class="box amber">Something went wrong while planning. Go back a step and try again.</div>`; const cooks = R.days.reduce((t, d) => t + d.items.filter((x) => x.kind === "cook").length, 0), tr = R.days.reduce((t, d) => t + d.items.filter((x) => x.kind === "train").length, 0);
      return `<div class="facts big"><div><dt>Cooking</dt><dd>${cooks}×<small>in 7 days</small></dd></div><div><dt>Workouts</dt><dd>${tr}<small>in your free time</small></dd></div><div><dt>Food</dt><dd>${fmtMoney(R.cost)}<small>estimated</small></dd></div></div>
        ${R.notes.length ? `<div class="box amber small"><ul class="notes">${R.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
        <ul class="list">${R.days.map((d) => `<li class="it"><span class="t">${dayName(d.date).split(",")[0].replace("Tomorrow", "Tmrw")}</span><span class="b">${d.items.filter((x) => ["cook", "train"].includes(x.kind)).map((x) => `<b>${ico(itemIcon(x))} ${hhmm(x.time)} ${esc(itemTitle(x))}</b>`).join("")}<small>${MEALS.map((m) => d.items.find((x) => x.kind === m)).filter(Boolean).map((x) => esc(itemTitle(x))).join(" · ") || "Rest of the day only"}</small></span><span class="small muted">${d.o ? `${d.kcal} kcal` : ""}</span></li>`).join("")}</ul><button class="btn sm" id="su-again">${ico("spark")} Try other dishes</button>`; },
  ][n - 1]();
  $("#view").innerHTML = `<div class="setup"><div class="row"><span class="small muted grow">Step ${n} of 4</span><a class="btn sm ghost" href="#today" id="su-x">Finish later</a></div><div class="progress"><div style="width:${n * 25}%"></div></div><h1>${T[n - 1]}</h1>${body}
    <div class="setupnav">${n > 1 ? `<a class="btn" href="#setup?s=${n - 1}">Back</a>` : "<span></span>"}${n < 4 ? `<button class="btn primary" id="su-next">${n === 3 ? "Plan my week" : "Continue"}</button>` : `<button class="btn primary" id="su-done" ${setupPlan ? "" : "disabled"}>Use this plan</button>`}</div></div>`;
  if (n === 1) { bindGoalInputs(redraw); bindTrain(redraw); } if (n === 2) { bindGoalInputs(redraw); bindGoalCards(redraw); bindFood(); } if (n === 3) bindSchedule(redraw);
  if ($("#su-next")) $("#su-next").onclick = () => { if (n === 1 && !G.profileSet) { G.profileSet = true; G.profile.goal = trainingProfile().surplus; } setupPlan = null; save(); location.hash = `#setup?s=${n + 1}`; };
  if ($("#su-again")) $("#su-again").onclick = () => { setupPlan = null; redraw(); };
  if ($("#su-done")) $("#su-done").onclick = () => { commitPlan(setupPlan); setupPlan = null; location.hash = "#today"; toast("Your week is ready. Groceries are in Shop."); };
  $("#su-x").onclick = () => { setupPlan = null; if (!Object.keys(state.days).length) storedDay(todayS()); G.setupDone = true; save(); };
}

// ───────────── start ─────────────
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; if (CUR.page === "you") redraw(); });
window.addEventListener("appinstalled", () => (installPrompt = null));
function updateNet() { $("#net").classList.toggle("hidden", navigator.onLine); }
window.addEventListener("online", updateNet); window.addEventListener("offline", updateNet); updateNet();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Offline mode is off:", e));
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (!had) return; const b = $("#update"); b.classList.remove("hidden"); b.onclick = () => location.reload(); });
}
$("#tabs").innerHTML = TABS.map(([k, i, l]) => `<a href="#${k}" data-tab="${k}">${ico(i)}<span>${l}</span></a>`).join("");
$("#you-btn").innerHTML = ico("user") + "<span>You</span>";
loadState(); pruneDays(); W(); save();
window.addEventListener("hashchange", () => { closeModal(); route(); });
// keep "now" fresh, but never redraw under your fingers
setInterval(() => { if (CUR.page === "today" && !document.hidden && $("#modal").classList.contains("hidden") && $("#cookmode").classList.contains("hidden")) redraw(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && CUR.page === "today" && $("#modal").classList.contains("hidden") && $("#cookmode").classList.contains("hidden")) redraw(); });
route(); drawTimers();
