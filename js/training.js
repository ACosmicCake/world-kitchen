/* Training: personalised program, workout mode, stretching, progress, science. */
"use strict";

const XLIB = window.EXERCISE_LIB || [];
const XBY = Object.fromEntries(XLIB.map((e) => [e.id, e]));
const LEVELS = { beginner: 1, intermediate: 2, advanced: 3 };
function W() {
  const w = state.workout;
  if (w.equip === "dumbbell") w.equip = "home"; // older setting name
  const d = { equip: "gym", pullupBar: true, level: "beginner", wgoal: "gain", sessionMin: 60, limits: [], cardio: "walk", autoKcal: true, favs: [], log: {}, sessions: [], blockStart: ymd(mondayOf(new Date())) };
  for (const k in d) if (w[k] === undefined) w[k] = d[k];
  w.autoKcal = true;
  return w;
}
function availableEquip() {
  const w = W(), set = new Set(window.EQUIP_SETS[w.equip] || ["bodyweight"]);
  if (w.equip !== "gym" && w.pullupBar) set.add("pullup bar");
  return set;
}
const canDo = (e) => e.equip.some((q) => availableEquip().has(q)) && !e.stress.some((s) => W().limits.includes(s));
const trainingDays = () => goals().schedule.map((s, i) => (s.train ? i : -1)).filter((i) => i >= 0);
const repTop = (range) => +String(range).split(/[–-]/).pop();

// Personalisation from your profile (age, sex, height, weight) + training settings, using the evidence in data/workouts.js
function trainingProfile() {
  const w = W(), p = goals().profile, age = +p.age, lvl = LEVELS[w.level] || 1;
  const bmi = p.weight / Math.pow(p.height / 100, 2);
  const older = age >= 65, mid = age >= 50;
  let weeklySets = [10, 14, 18][lvl - 1];                       // ≥10 sets/muscle/week (Schoenfeld 2017)
  if (mid) weeklySets -= 2;                                     // a bit less volume, more recovery after 50
  if (older) weeklySets = Math.min(weeklySets, 10);
  if (w.wgoal === "health") weeklySets = Math.min(weeklySets, 10);
  const rir = older || lvl === 1 ? "2–3" : lvl === 2 ? "1–2" : "0–2";  // reps left in reserve
  const reps = w.wgoal === "strength" ? { compound: "3–6", isolation: "8–12" }
    : w.wgoal === "health" || older ? { compound: "8–12", isolation: "10–15" }
    : w.equip === "bodyweight" ? { compound: "8–20", isolation: "12–25" }   // can’t add load → use higher reps, still effective near failure
    : { compound: lvl === 1 ? "8–12" : "6–10", isolation: "10–15" };         // ACSM 2009; similar growth 6–30 reps (Schoenfeld 2017)
  const rest = { compound: w.wgoal === "strength" ? 180 : 150, isolation: 75 };   // longer rest for big lifts (Schoenfeld 2016)
  // healthy rate of gain: ~0.25–0.5% of body weight per week (Iraki 2019); faster for beginners/underweight, slower if BMI ≥ 25
  const ratePct = bmi < 18.5 ? 0.5 : bmi >= 25 ? 0.25 : [0.5, 0.35, 0.25][lvl - 1];
  const surplus = w.wgoal === "health" ? 0 : Math.round((ratePct / 100 * p.weight * 7700 / 7) / 50) * 50;
  const protein = older ? 1.6 : w.wgoal === "health" ? 1.6 : 1.8;      // 1.6 plateau (Morton 2018), 1.4–2.0 (ISSN 2017), ≥1.2 older (PROT-AGE)
  return { age, bmi, lvl, older, mid, youth: age < 18, weeklySets, rir, reps, rest, ratePct, surplus, protein, days: trainingDays().length };
}

// Fill the split's movement slots with the best exercises for you, then size sets to hit weekly volume within your session time.
function buildProgram() {
  const w = W(), T = trainingProfile(), td = trainingDays();
  if (!td.length) return null;
  const split = window.SPLITS[Math.min(td.length, 6)];
  const used = {};
  const pick = (pattern) => {
    const c = XLIB.filter((e) => e.pattern === pattern && canDo(e));
    if (!c.length) return null;
    const score = (e) => (w.favs.includes(e.id) ? 6 : 0) - Math.abs(e.level - Math.min(T.lvl, 2)) * 2 - ((used[pattern] || []).includes(e.id) ? 3 : 0) - (T.older && e.level > 1 ? 3 : 0) - (e.unilateral && T.lvl === 1 ? 0.5 : 0);
    const best = c.map((e) => [e, score(e)]).sort((a, b) => b[1] - a[1])[0][0];
    (used[pattern] = used[pattern] || []).push(best.id);
    return best;
  };
  const sessions = split.sessions.map((s) => {
    const items = s.slots.map(pick).filter(Boolean).map((e) => ({ id: e.id, sets: T.older ? 2 : 3 }));
    if (T.older) { const b = pick("balance"); if (b) items.push({ id: b.id, sets: 2, balance: true }); }
    return { name: s.name, items };
  });
  const week = td.map((_, k) => sessions[k % sessions.length]);
  const BIG = ["chest", "back", "shoulders", "quads", "glutes", "hamstrings"], SMALL = ["biceps", "triceps", "rearDelts", "calves", "core"];
  const targetFor = (m) => (BIG.includes(m) ? T.weeklySets : Math.round(T.weeklySets * 0.6));
  const volume = () => {
    const v = {}; for (const m in window.MUSCLES) v[m] = 0;
    for (const s of week) for (const it of s.items) { const e = XBY[it.id]; for (const m of e.muscles) v[m] += it.sets; for (const m of e.sec) v[m] += it.sets / 2; }
    return v;
  };
  // adjust sets (2–5 per exercise) toward each muscle's target
  for (let pass = 0; pass < 6; pass++) {
    const v = volume();
    for (const s of sessions) for (const it of s.items) {
      if (it.balance) continue;
      const e = XBY[it.id], m = e.muscles[0]; if (!m) continue;
      if (v[m] < targetFor(m) - 1 && it.sets < 5) it.sets++;
      else if (v[m] > targetFor(m) * 1.5 && it.sets > 2) it.sets--;
    }
  }
  // fit each session into your time: trim isolation sets, then drop the last isolation exercise
  const minutesOf = (s) => Math.round(8 + s.items.reduce((t, it) => { const e = XBY[it.id]; return t + it.sets * ((e.kind === "compound" ? T.rest.compound : T.rest.isolation) + 45) / 60; }, 0));
  for (const s of sessions) {
    let guard = 0;
    while (minutesOf(s) > w.sessionMin && guard++ < 30) {
      const iso = s.items.filter((it) => XBY[it.id].kind === "isolation" && it.sets > 2).pop();
      if (iso) { iso.sets--; continue; }
      const cmp = s.items.filter((it) => it.sets > 2).pop();
      if (cmp) { cmp.sets--; continue; }
      const dropIdx = s.items.map((it) => XBY[it.id].kind).lastIndexOf("isolation");
      if (dropIdx >= 0 && s.items.length > 3) s.items.splice(dropIdx, 1); else break;
    }
    s.minutes = minutesOf(s);
    for (const it of s.items) {
      const e = XBY[it.id];
      it.reps = e.unit === "seconds" ? "20–45 s" : e.kind === "compound" ? T.reps.compound : T.reps.isolation;
      it.rest = e.kind === "compound" ? T.rest.compound : T.rest.isolation;
    }
  }
  const v = volume();
  const equipNeeded = [...new Set(sessions.flatMap((s) => s.items.flatMap((it) => XBY[it.id].equip.filter((q) => availableEquip().has(q)).slice(0, 1))))];
  return { split, sessions, week, volume: v, targetFor, T, equipNeeded };
}
const sessionKcal = (minutes) => Math.round((5.0 - 1) * goals().profile.weight * minutes / 60);   // net MET ≈ 5 (Ainsworth 2011)
function workoutForDay(i) {
  const td = trainingDays(), k = td.indexOf(i);
  if (k < 0) return null;
  const P = buildProgram(); if (!P) return null;
  const s = P.week[k];
  return { name: s.name, minutes: s.minutes, kcal: sessionKcal(s.minutes), session: s };
}
// WHO: 150+ min moderate cardio per week. Put brisk walks/rides on rest days; extra minutes after lifting.
function cardioPlan() {
  const w = W(), td = trainingDays(), opt = window.CARDIO_OPTIONS[w.cardio] || window.CARDIO_OPTIONS.walk;
  // a walking/cycling commute already counts toward the 150 minutes
  const commuteDays = {}; let commuteTotal = 0;
  for (let i = 0; i < 7; i++) { const m = activeCommuteMin(i); if (m) { commuteDays[i] = m; commuteTotal += m; } }
  const need = Math.max(0, 150 - commuteTotal);
  const rest = [0, 1, 2, 3, 4, 5, 6].filter((i) => !td.includes(i));
  const perRest = rest.length && need ? Math.min(45, Math.max(10, Math.ceil(need / rest.length / 5) * 5)) : 0;
  const days = {};
  if (perRest) rest.forEach((i) => (days[i] = perRest));
  let total = perRest * rest.length;
  if (total < need && td.length) { const extra = Math.max(10, Math.ceil((need - total) / td.length / 5) * 5); td.forEach((i) => (days[i] = extra)); total += extra * td.length; }
  const kcalFor = (min) => Math.round((opt.met - 1) * goals().profile.weight * min / 60);
  return { opt, days, total: total + commuteTotal, planned: total, commuteDays, commuteTotal, kcalFor };
}
// calories your training adds to a given weekday (used by Goals when auto is on)
function exerciseKcalForDay(i) {
  const wo = workoutForDay(i), c = cardioPlan(), cm = activeCommuteMin(i);
  const commuteKcal = cm ? Math.round((window.CARDIO_OPTIONS[cmt().mode === "bike" ? "cycle" : "walk"].met - 1) * goals().profile.weight * cm / 60) : 0;
  return (wo ? wo.kcal : 0) + c.kcalFor(c.days[i] || 0) + commuteKcal;
}

// ───── favourites for exercises (same heart as recipes) ─────
const isXFav = (id) => W().favs.includes(id);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-xfav]"); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const w = W(), id = b.dataset.xfav;
  w.favs = isXFav(id) ? w.favs.filter((x) => x !== id) : [...w.favs, id];
  save(); b.classList.toggle("on", isXFav(id)); b.textContent = isXFav(id) ? "♥" : "♡";
}, true);
const xheart = (id) => `<button class="fav-btn ${isXFav(id) ? "on" : ""}" data-xfav="${id}" title="Favorite exercise">${isXFav(id) ? "♥" : "♡"}</button>`;

// ───── progress helpers ─────
const e1rm = (w, r) => (w > 0 && r > 0 ? w * (1 + Math.min(r, 12) / 30) : 0);   // Epley estimate
function bestE1rm(id) { return Math.max(0, ...(W().log[id] || []).map((l) => Math.max(0, ...String(l.reps).split(/[\s,/]+/).map(Number).map((r) => e1rm(+l.weight, r))))); }
function suggestWeight(id) {
  const log = W().log[id] || [], last = log[log.length - 1];
  if (!last) return "";
  const e = XBY[id], top = repTop(e.kind === "compound" ? trainingProfile().reps.compound : trainingProfile().reps.isolation);
  const reps = String(last.reps).split(/[\s,/]+/).map(Number).filter((x) => x > 0);
  if (+last.weight && reps.length && reps.every((r) => r >= top)) return +last.weight + (e.lower ? (W().equip === "gym" ? 5 : 4) : W().equip === "gym" ? 2.5 : 2);
  return +last.weight || "";
}
function nextTarget(id) {
  const log = W().log[id] || [], e = XBY[id];
  if (!log.length) return "First time: pick a weight you could lift for the top of the rep range with 2–3 reps to spare. Log it and the app tells you what to do next time.";
  const sw = suggestWeight(id), last = log[log.length - 1];
  if (sw && +sw > +last.weight) return `You hit the top of the range on every set — next time use ${sw} kg (progressive overload, ACSM 2009).`;
  if (!+last.weight) return `Next time: aim for 1–2 more reps per set; when every set hits the top of the range, move to a harder version${e.harder ? ` (${XBY[e.harder].name})` : ""}.`;
  return `Next time: stay at ${last.weight} kg and aim for 1 more rep on each set (last: ${last.reps}).`;
}
function sparkline(vals, w = 160, h = 36) {
  if (vals.length < 2) return "";
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * (w - 4) + 2},${h - 2 - ((v - min) / span) * (h - 4)}`).join(" ");
  return `<svg width="${w}" height="${h}" class="spark"><polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2"/></svg>`;
}

let WM = null;
function startWorkoutMode(session, item = null) {
  const steps = [{ type: "warmup", min: 8 }];
  for (const it of session.items) for (let k = 1; k <= it.sets; k++) steps.push({ type: "set", it, k });
  WM = { session, steps, item, i: 0, done: [], started: Date.now(), restEnd: 0, timer: null };
  if (navigator.wakeLock && !wakeLock) navigator.wakeLock.request("screen").then((x) => (wakeLock = x)).catch(() => {});
  drawWM();
}
function drawWM() {
  const el = $("#cookmode"); el.classList.remove("hidden");
  clearInterval(WM.timer);
  keepLive("workout", WM);
  const s = WM.steps[WM.i], prog = `<div class="progress"><div style="width:${(WM.i / WM.steps.length) * 100}%"></div></div>`;
  const top = `<div class="top"><b>${esc(WM.session.name)}</b><span class="spacer"></span><span class="muted">${fmtMin((Date.now() - WM.started) / 60000)}</span><button class="btn" id="wm-pause">Pause</button><button class="btn" id="wm-exit">End</button></div>`;
  if (WM.restEnd > Date.now()) {
    const next = WM.steps[WM.i];
    el.innerHTML = `${top}<div class="stepbig" style="text-align:center">${prog}
      <div class="stepnum" style="margin-top:24px">REST</div><div class="resttime" id="wm-rest"></div>
      <div class="muted">Next: ${next ? esc(next.type === "set" ? `${XBY[next.it.id].name} — set ${next.k}/${next.it.sets}` : "Done!") : "Finish"}</div>
      <div class="row" style="justify-content:center;margin-top:24px"><button class="btn" id="wm-plus">+30 s</button><button class="btn primary" id="wm-skip">Skip rest →</button></div></div>`;
    const tick = () => { const left = Math.max(0, Math.round((WM.restEnd - Date.now()) / 1000)); const r = $("#wm-rest"); if (r) r.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`; if (!left) { beep(); WM.restEnd = 0; drawWM(); } };
    tick(); WM.timer = setInterval(tick, 500);
    $("#wm-skip").onclick = () => { WM.restEnd = 0; drawWM(); };
    $("#wm-plus").onclick = () => { WM.restEnd += 30000; keepLive("workout", WM); };
  } else if (!s) {
    finishWorkout(); return;
  } else if (s.type === "warmup") {
    el.innerHTML = `${top}<div class="stepbig">${prog}<div class="stepnum" style="margin-top:20px">WARM-UP · ${s.min} MIN</div>
      <div class="steptext">3 minutes of easy cardio, the dynamic warm-up, then 1–2 light sets of your first exercise: ${esc(XBY[WM.session.items[0].id].name)}.</div>
      <div class="muted" style="color:#c9b8ae">${routineItems(STR_ROUT.warmup).map((x) => esc(x.name)).join(" · ")}</div>
      <div class="row" style="margin-top:18px"><button class="btn" id="wm-timer">${s.min}-min timer</button><button class="btn" id="wm-guided">Guided warm-up (${Math.round(routineSec(routineItems(STR_ROUT.warmup)) / 60)} min)</button><span class="spacer"></span><button class="btn primary" id="wm-next">Start lifting →</button></div></div>`;
    $("#wm-timer").onclick = () => startTimer("Warm-up", s.min);
    $("#wm-guided").onclick = () => startStretchMode("Dynamic warm-up", routineItems(STR_ROUT.warmup), () => { WM.i++; drawWM(); });
    $("#wm-next").onclick = () => { WM.i++; drawWM(); };
  } else {
    const e = XBY[s.it.id], prev = [...WM.done].reverse().find((d) => d.ex === e.id), sw = prev ? prev.w : suggestWeight(e.id);
    el.innerHTML = `${top}<div class="stepbig">${prog}
      <div class="stepnum" style="margin-top:20px">SET ${s.k} OF ${s.it.sets} · target ${esc(s.it.reps)} · ${esc(trainingProfile().rir)} reps in reserve</div>
      <div class="steptext">${esc(e.name)}</div>
      <div class="muted" style="color:#c9b8ae">${esc(e.cues.join(" · "))}</div>
      <div class="row wm-inputs" style="margin-top:22px">
        <label>Weight (kg)<input type="number" step="0.5" id="wm-w" value="${sw}" placeholder="${e.equip.includes("bodyweight") ? "0" : ""}"></label>
        <label>${e.unit === "seconds" ? "Seconds" : "Reps done"}<input type="number" id="wm-r" value="${repTop(s.it.reps) || ""}"></label>
      </div>
      <div class="row" style="margin-top:22px"><button class="btn" id="wm-back" ${WM.i <= 1 ? "disabled" : ""}>← Back</button><button class="btn" id="wm-how">How to</button><span class="spacer"></span><button class="btn primary" id="wm-done">✓ Set done</button></div>
      <div id="wm-howbox" class="ingpanel" style="display:none;margin-top:14px">${e.how.map((h, k) => `${k + 1}. ${esc(h)}`).join("<br>")}</div></div>`;
    $("#wm-how").onclick = () => { const b = $("#wm-howbox"); b.style.display = b.style.display === "none" ? "block" : "none"; };
    $("#wm-back").onclick = () => { WM.i--; WM.done.pop(); WM.restEnd = 0; drawWM(); };
    $("#wm-done").onclick = () => {
      WM.done.push({ ex: e.id, w: +$("#wm-w").value || 0, r: +$("#wm-r").value || 0 });
      WM.i++;
      const next = WM.steps[WM.i];
      if (next) WM.restEnd = Date.now() + s.it.rest * 1000;
      drawWM();
    };
  }
  $("#wm-pause").onclick = pauseLive;
  $("#wm-exit").onclick = () => { if (!WM.done.length || confirm("End workout? Sets you did will be saved.")) finishWorkout(true); };
}
// ───── Stretching: routines, cool-downs for what you trained, guided hold timer ─────
const STR = window.STRETCHES || [], STR_BY = Object.fromEntries(STR.map((s) => [s.id, s]));
const STR_ROUT = Object.fromEntries((window.STRETCH_ROUTINES || []).map((r) => [r.id, r]));
const holdFor = (st) => (st.type === "static" && trainingProfile().older ? Math.max(st.sec, 45) : st.sec);   // 30–60 s for older adults (ACSM)
const okStretch = (st) => !(st.kneel && W().limits.includes("knee"));
const routineItems = (r) => r.items.map((id) => STR_BY[id]).filter((s) => s && okStretch(s));
const routineSec = (items) => items.reduce((t, s) => t + holdFor(s) * (s.sides ? 2 : 1) + 5, 0);
function cooldownFor(session) {
  const trained = [...new Set(session.items.flatMap((it) => XBY[it.id].muscles))];
  const pool = STR.filter((s) => s.type === "static" && okStretch(s)), out = [];
  for (const m of trained) { const st = pool.find((s) => s.area.includes(m) && !out.includes(s)); if (st && out.length < 6) out.push(st); }
  if (out.length < 3) for (const id of ["hamstring-stretch", "chest-doorway", "childs-pose"]) if (out.length < 4 && STR_BY[id] && okStretch(STR_BY[id]) && !out.includes(STR_BY[id])) out.push(STR_BY[id]);
  return out;
}
let SM = null;
function startStretchMode(name, items, onDone, item = null) {
  const steps = [];
  for (const st of items) for (const side of st.sides ? ["left side", "right side"] : [""]) steps.push({ st, side, sec: holdFor(st) });
  if (!steps.length) return;
  SM = { name, steps, i: 0, phase: "ready", end: Date.now() + 5000, left: 0, paused: false, started: Date.now(), timer: null, onDone, item };
  if (navigator.wakeLock && !wakeLock) navigator.wakeLock.request("screen").then((x) => (wakeLock = x)).catch(() => {});
  drawSM();
}
function drawSM() {
  const el = $("#cookmode"); el.classList.remove("hidden"); clearInterval(SM.timer);
  const s = SM.steps[SM.i];
  if (!s) return finishStretch();
  const next = SM.steps[SM.i + 1];
  el.innerHTML = `<div class="top"><b>${esc(SM.name)}</b><span class="spacer"></span><span class="muted">${SM.i + 1} / ${SM.steps.length}</span><button class="btn" id="sm-exit">✕ ${SM.onDone ? "Skip" : "End"}</button></div>
    <div class="stepbig" style="text-align:center"><div class="progress"><div style="width:${(SM.i / SM.steps.length) * 100}%"></div></div>
      <div class="stepnum" style="margin-top:22px">${SM.phase === "ready" ? "GET READY" : s.st.type === "dynamic" ? "KEEP MOVING" : s.st.type === "relax" ? "BREATHE" : "HOLD — RELAX INTO IT"}</div>
      <div class="steptext">${esc(s.st.name)}${s.side ? ` <span style="color:#f0a58f">· ${s.side}</span>` : ""}</div>
      <div class="resttime" id="sm-t"></div>
      <div class="muted" style="color:#c9b8ae;max-width:640px;margin:0 auto">${s.st.how.map(esc).join(" ")}<br><b>${esc(s.st.cue)}</b></div>
      <div class="muted small" style="margin-top:10px">Next: ${next ? esc(next.st.name + (next.side ? ` (${next.side})` : "")) : "done"}</div>
      <div class="row" style="justify-content:center;margin-top:20px"><button class="btn" id="sm-back" ${SM.i ? "" : "disabled"}>←</button><button class="btn" id="sm-pause">${SM.paused ? "▶ Resume" : "⏸ Pause"}</button><button class="btn primary" id="sm-skip">Next →</button></div></div>`;
  const go = (k) => { SM.i = k; SM.phase = "ready"; SM.end = Date.now() + (SM.steps[k] && SM.steps[k].st === s.st ? 2000 : 5000); SM.paused = false; drawSM(); };
  const tick = () => {
    if (SM.paused) return;
    const left = Math.max(0, Math.ceil((SM.end - Date.now()) / 1000)), t = $("#sm-t");
    if (t) t.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    if (!left) { beep(); if (SM.phase === "ready") { SM.phase = "hold"; SM.end = Date.now() + s.sec * 1000; drawSM(); } else go(SM.i + 1); }
  };
  if (SM.paused) { const t = $("#sm-t"); if (t) t.textContent = `${Math.floor(SM.left / 60)}:${String(SM.left % 60).padStart(2, "0")}`; } else { tick(); SM.timer = setInterval(tick, 250); }
  $("#sm-pause").onclick = () => { if (SM.paused) { SM.end = Date.now() + SM.left * 1000; SM.paused = false; } else { SM.left = Math.max(0, Math.ceil((SM.end - Date.now()) / 1000)); SM.paused = true; } drawSM(); };
  $("#sm-skip").onclick = () => go(SM.i + 1);
  $("#sm-back").onclick = () => go(Math.max(0, SM.i - 1));
  $("#sm-exit").onclick = () => finishStretch(true);
}
function openExercise(id) {
  const e = XBY[id], w = W(), log = w.log[id] || [], T = trainingProfile();
  const reps = e.unit === "seconds" ? "20–45 s" : e.kind === "compound" ? T.reps.compound : T.reps.isolation;
  const q = encodeURIComponent(`${e.name} proper form`);
  const trend = log.map((l) => Math.max(0, ...String(l.reps).split(/[\s,/]+/).map(Number).map((r) => e1rm(+l.weight, r)))).filter((x) => x > 0);
  openModal(`
    <div class="row"><h1 style="margin:0">${esc(e.name)}</h1><span class="spacer"></span><span style="position:relative;width:36px;height:36px">${xheart(id)}</span></div>
    <div style="margin:6px 0">${e.muscles.map((m) => `<span class="chip skill-chip">${window.MUSCLES[m]}</span>`).join("")}${e.sec.map((m) => `<span class="chip">${window.MUSCLES[m]} (helper)</span>`).join("")}<span class="chip diff-${e.level}">${DIFF[e.level]}</span></div>
    <div class="stats">
      <div class="stat"><div class="k">For you</div><div class="v">${reps}</div><div class="small muted">${T.rir} reps in reserve</div></div>
      <div class="stat"><div class="k">Rest</div><div class="v">${e.kind === "compound" ? `${T.rest.compound / 60} min` : `${T.rest.isolation} s`}</div></div>
      <div class="stat"><div class="k">Equipment</div><div class="v">${esc(e.equip.join(" / "))}</div></div>
      ${trend.length ? `<div class="stat"><div class="k">Est. 1-rep max</div><div class="v">${Math.round(trend[trend.length - 1])} kg</div>${sparkline(trend, 110, 28)}</div>` : ""}
    </div>
    ${e.stress.length ? `<div class="box amber small">Loads your ${e.stress.join(" & ")}. If it hurts (sharp pain, not effort), switch to ${e.easier ? `<a href="#" data-xopen="${e.easier}">${esc(XBY[e.easier].name)}</a>` : "an easier version"}.</div>` : ""}
    <div class="two">
      <div><h2>How to do it</h2><ol class="steps">${e.how.map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div>
      <div><h2>Cues</h2><ul>${e.cues.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
        <h2>Common mistakes</h2><ul>${e.mistakes.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
        <div class="row">${e.easier ? `<a class="btn sm" href="#" data-xopen="${e.easier}">⬇ Easier: ${esc(XBY[e.easier].name)}</a>` : ""}${e.harder ? `<a class="btn sm" href="#" data-xopen="${e.harder}">⬆ Harder: ${esc(XBY[e.harder].name)}</a>` : ""}</div>
        <p><a href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">▶ Watch form videos (YouTube search) ↗</a></p></div>
    </div>
    <div class="box green"><b>🎯 ${esc(nextTarget(id))}</b></div>
    <h2>Log it</h2>
    <div class="row"><input type="date" id="ex-date" value="${ymd(new Date())}">
      <label class="small">Weight (kg) <input type="number" step="0.5" id="ex-w" style="width:80px" value="${suggestWeight(id)}"></label>
      <label class="small">${e.unit === "seconds" ? "Seconds" : "Reps"} per set <input id="ex-reps" placeholder="e.g. 10, 9, 8" style="width:120px"></label>
      <button class="btn primary" id="ex-save">Save</button></div>
    ${log.length ? `<table class="sched" style="margin-top:10px">${log.slice(-8).reverse().map((l, k) => `<tr><td>${l.date}</td><td>${+l.weight ? l.weight + " kg" : "bodyweight"}</td><td>${esc(l.reps)}</td><td><button class="btn sm ghost" data-del-log="${log.length - 1 - k}">Delete</button></td></tr>`).join("")}</table>` : ""}`);
  $("#ex-save").onclick = () => {
    const reps = $("#ex-reps").value.trim(); if (!reps) return toast("Enter what you did for each set, e.g. 10, 9, 8");
    (w.log[id] = w.log[id] || []).push({ date: $("#ex-date").value, weight: +$("#ex-w").value || 0, reps });
    w.log[id].sort((a, b) => a.date.localeCompare(b.date)); save(); openExercise(id);
  };
  $$("[data-del-log]").forEach((b) => b.onclick = () => { w.log[id].splice(+b.dataset.delLog, 1); save(); openExercise(id); });
  $$("[data-xopen]").forEach((a) => a.onclick = (ev) => { ev.preventDefault(); openExercise(a.dataset.xopen); });
}

function renderProgress() {
  const w = W(), S = [...w.sessions].sort((a, b) => b.date.localeCompare(a.date));
  const weekKey = (d) => ymd(mondayOf(parseYmd(d)));
  const weeks = {}; for (const s of w.sessions) weeks[weekKey(s.date)] = (weeks[weekKey(s.date)] || 0) + 1;
  const last8 = Array.from({ length: 8 }, (_, k) => ymd(addDays(mondayOf(new Date()), -7 * (7 - k))));
  let streak = 0; for (let k = 7; k >= 0; k--) { if (weeks[last8[k]]) streak++; else if (k < 7) break; }
  const planned = trainingDays().length, thisWeek = weeks[last8[7]] || 0;
  const maxW = Math.max(1, ...last8.map((k) => weeks[k] || 0), planned);
  const exs = Object.keys(w.log).filter((id) => XBY[id] && w.log[id].length);
  const badges = [["🥇 First workout", S.length >= 1], ["🔟 10 workouts", S.length >= 10], ["🏅 25 workouts", S.length >= 25], ["💯 100 workouts", S.length >= 100],
    ["🔥 4-week streak", streak >= 4], ["🏆 First PR", S.some((s) => s.prs?.length)], ["✅ WHO strength week (2+ sessions)", Object.values(weeks).some((n) => n >= 2)], ["📚 Tried 15 exercises", exs.length >= 15],
    ["🧘 First stretch session", (w.stretchLog || []).length >= 1], ["🤸 Stretched 3× in a week", Object.values((w.stretchLog || []).reduce((m, l) => ((m[weekKey(l.date)] = (m[weekKey(l.date)] || 0) + 1), m), {})).some((n) => n >= 3)]];
  const stretchWeek = (w.stretchLog || []).filter((l) => weekKey(l.date) === last8[7]).length;
  $("#view").innerHTML = `${youHead("Progress")}
    ${weighCard()}
    <h2>Training</h2>
    <div class="summary">
      <div class="stat"><div class="k">This week</div><div class="v">${thisWeek} / ${planned || "–"} sessions</div></div>
      <div class="stat"><div class="k">Streak</div><div class="v">${streak} week${streak === 1 ? "" : "s"}</div></div>
      <div class="stat"><div class="k">Total workouts</div><div class="v">${S.length}</div></div>
      <div class="stat"><div class="k">Stretching this week</div><div class="v">${stretchWeek} / 3+</div></div>
      <div class="stat"><div class="k">Lifted (all time)</div><div class="v">${Math.round(S.reduce((t, s) => t + (s.volume || 0), 0)).toLocaleString()} kg</div></div>
    </div>
    <h2>Sessions per week</h2>
    <div class="card weekbars">${last8.map((k) => `<div class="wb"><div class="wbbar" style="height:${((weeks[k] || 0) / maxW) * 100}%"></div><span>${k.slice(5)}</span></div>`).join("")}</div>
    <h2>Badges</h2>
    <div class="stamps">${badges.map(([l, on]) => `<div class="stamp ${on ? "on" : ""}"><div>${l}</div></div>`).join("")}</div>
    <h2>Strength</h2>
    ${exs.length ? `<div class="scrollx"><table class="sched">${exs.map((id) => { const tr = w.log[id].map((l) => Math.max(0, ...String(l.reps).split(/[\s,/]+/).map(Number).map((r) => e1rm(+l.weight, r)))).filter((x) => x > 0); const last = w.log[id][w.log[id].length - 1];
      return `<tr data-ex="${id}" style="cursor:pointer"><td><b>${esc(XBY[id].name)}</b></td><td>${tr.length ? `${Math.round(Math.max(...tr))} kg best est. 1RM` : "bodyweight"}</td><td>${sparkline(tr)}</td><td class="muted small">last ${last.date}: ${+last.weight ? last.weight + " kg × " : ""}${esc(last.reps)}</td></tr>`; }).join("")}</table></div>`
      : `<p class="muted">No lifts logged yet. Start a workout from Today and every set you finish is saved here.</p>`}
    <h2>Past workouts</h2>
    ${S.length ? S.slice(0, 30).map((s) => `<div class="card" style="margin-bottom:8px"><div class="row"><b>${esc(s.name)}</b><span class="muted small">${s.date} · ${fmtMin(s.minutes)} · ${s.sets} sets · ${Math.round(s.volume).toLocaleString()} kg</span><span class="spacer"></span><button class="btn sm ghost" data-del-s="${s.id}">Delete</button></div>${s.prs?.length ? `<div class="small">🏆 ${s.prs.map(esc).join(" · ")}</div>` : ""}</div>`).join("") : `<p class="muted">Nothing yet.</p>`}`;
  bindWeigh(renderProgress);
  $$("[data-ex]").forEach((r) => r.onclick = () => openExercise(r.dataset.ex));
  $$("[data-del-s]").forEach((b) => b.onclick = () => { change("Workout deleted", () => { W().sessions = W().sessions.filter((s) => s.id !== b.dataset.delS); }); });
}

function renderScience() {
  const T = trainingProfile(), p = goals().profile, C = calcTargets(), w = W();
  const E = Object.fromEntries((window.TRAINING_EVIDENCE || []).map((e) => [e.key, e]));
  const link = (k) => { const e = E[k]; return e ? `<a href="${e.url || `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(e.q)}`}" target="_blank" rel="noopener">${esc(e.cite.split(" (")[0])} ${e.cite.match(/\((\d{4})\)/)?.[1] || ""} ↗</a>` : ""; };
  const rows = [
    ["Maintenance calories", `${C.tdee} kcal/day`, `Your resting energy from age, sex, height and weight, × how active your day is outside workouts.`, ["mifflin"]],
    ["Calorie surplus to gain", T.surplus ? `+${T.surplus} kcal/day → ≈ ${(T.ratePct / 100 * p.weight).toFixed(2)} kg/week` : "none (maintain)", `Slow gain (${T.ratePct}% of body weight/week) builds muscle with less fat. ${T.bmi < 18.5 ? "Your BMI is under 18.5, so gaining is also a health win." : T.bmi >= 25 ? "Your BMI is 25+, so a smaller surplus is used." : ""}`, ["surplus"]],
    ["Protein", `${T.protein} g/kg → ${Math.round(T.protein * p.weight)} g/day, in 4 meals of ~${Math.round(T.protein * p.weight / 4)} g`, `Muscle-gain benefits level off around 1.6 g/kg; spread over the day every 3–4 h.${T.older ? " Older adults need more." : ""}`, ["protein", "issn", ...(T.older ? ["older"] : [])]],
    ["Training days", `${T.days || "none set"} per week, each muscle ~2×/week`, `Twice a week per muscle beats once a week. WHO: strength training on 2+ days.`, ["frequency", "who"]],
    ["Weekly sets per muscle", `${T.weeklySets} hard sets`, `More weekly sets → more growth, with 10+ clearly better than a few. ${T.mid ? "Slightly fewer after 50 for recovery." : ""}`, ["volume"]],
    ["Reps & effort", `${T.reps.compound} reps (big lifts), ${T.reps.isolation} (small), ${T.rir} reps in reserve`, `Growth is similar from about 6 to 30 reps if sets are hard; heavier sets build more strength. Stopping 1–3 reps short of failure keeps form safe.`, ["load", "progression"]],
    ["Rest between sets", `${T.rest.compound / 60} min (big lifts), ${T.rest.isolation} s (small)`, `Longer rest on big lifts lets you lift more, which built more muscle and strength.`, ["rest"]],
    ["Progression", `Add weight when every set hits the top of the rep range`, `Increase load about 2–10% when you exceed the target reps.`, ["progression"]],
    ["Cardio", `${cardioPlan().total} min/week of ${cardioPlan().opt.name.toLowerCase()}`, `Healthy heart & longevity: 150–300 min/week. Walking or cycling barely interferes with muscle gain; long running does more.`, ["who", "concurrent"]],
    ["Calories burned training", `≈ ${sessionKcal(w.sessionMin)} kcal per ${w.sessionMin}-min session`, `Estimated from MET values; added to your food target on those days, unless you set a fixed calorie number.`, ["met"]],
    ...(T.older ? [["Balance", "2 balance exercises in each session", "Adults 65+ should add balance and strength work 3+ days a week to prevent falls.", ["who"]]] : []),
    ["Stretching", `Dynamic warm-up before lifting; ${T.older ? 45 : 30}-s static holds after or any time, 2–3+ days/week`, `Static holds under ~60 s per muscle barely affect strength, so long holds go after training. Stretching improves flexibility but doesn’t prevent soreness.`, ["flex", "behm", "doms"]],
    ["Best time to train", "Whenever you can be consistent — late afternoon if free; ends 1+ h before bed", `Morning and evening training build muscle and strength equally; strength is a little higher later in the day. Only hard exercise right before bed disturbs sleep. Planning picks your times around classes and commute.`, ["tod", "sleepex"]],
    ["Meal timing", "Protein every 3–4 h; a meal or shake within ~2 h after training", `Total daily protein matters most; there’s no narrow “anabolic window”, but eating protein around training is an easy win.`, ["timing", "issn"]],
    ["Sleep", "7–9 hours a night", "Recovery, hormones and appetite all depend on it.", ["sleep"]],
  ];
  $("#view").innerHTML = `${youHead("The science")}
    <p class="sub">Every number in your program and food targets, for you (${p.age} y, ${p.sex}, ${p.height} cm, ${p.weight} kg, ${w.level}), and the research behind it.</p>
    <table class="sci">${rows.map(([what, yours, why, keys]) => `<tr><td><b>${what}</b></td><td class="yours">${esc(yours)}</td><td>${esc(why)}<div class="small">${keys.map(link).join(" · ")}</div></td></tr>`).join("")}</table>
    <h2>Sources</h2>
    <ol class="small">${(window.TRAINING_EVIDENCE || []).map((e) => `<li>${esc(e.cite)} — <i>${esc(e.finding)}</i> <a href="${e.url || `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(e.q)}`}" target="_blank" rel="noopener">${e.url ? "WHO ↗" : "PubMed ↗"}</a></li>`).join("")}</ol>
    <div class="box amber small">This is general, evidence-based guidance — not medical advice. Formulas give estimates; your weekly weigh-ins and logs are the real feedback. If you have a medical condition, an injury, are pregnant, or are under 18 or over 65 and new to exercise, check with a doctor or qualified coach first.</div>`;
}

