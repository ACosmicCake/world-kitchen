/* World Kitchen: shared helpers and the recipe/ingredient data, prepared once. Classic scripts, loaded in order (see index.html). */
"use strict";

// ───────────── utilities ─────────────
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem("wk_" + k)); return v ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem("wk_" + k, JSON.stringify(v)); },
};
const uid = () => Math.random().toString(36).slice(2, 10);
const DIFF = ["", "Beginner", "Intermediate", "Advanced"];
const MEALS = ["lunch", "dinner"];
const FRESH_AISLES = ["produce", "meat", "seafood", "dairy", "bakery", "frozen"];
const AISLE_LABEL = { produce: "Produce", meat: "Meat", seafood: "Seafood", dairy: "Dairy, Eggs & Tofu", bakery: "Bakery", frozen: "Frozen", intl: "International / Asian aisle", pantry: "Pantry staples", spice: "Spices" };

function fmtMin(m) {
  m = Math.round(m);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}
function parseQty(s) {
  if (!s) return null;
  s = s.trim();
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/); // "1 1/2"
  if (mixed) return +mixed[1] + mixed[2] / mixed[3];
  if (s.includes("/")) { const [a, b] = s.split("/"); return +a / +b; }
  const range = s.match(/^([\d.]+)\s*[-–]\s*([\d.]+)$/); // "2-3" → 2.5
  if (range) return (+range[1] + +range[2]) / 2;
  return +s;
}
function fmtQty(x, unit) {
  if (x == null || isNaN(x)) return "";
  if ((unit === "g" || unit === "ml") && x >= 20) return String(Math.round(x / 5) * 5);
  if (x >= 10) return String(Math.round(x));
  const whole = Math.floor(x), frac = x - whole;
  const fracs = [[0, ""], [0.25, "¼"], [0.33, "⅓"], [0.5, "½"], [0.67, "⅔"], [0.75, "¾"], [1, ""]];
  let best = fracs[0];
  for (const f of fracs) if (Math.abs(frac - f[0]) < Math.abs(frac - best[0])) best = f;
  const w = best[0] === 1 ? whole + 1 : whole;
  if (!best[1]) return String(w || (x > 0 ? Math.round(x * 10) / 10 : 0));
  return (w ? w : "") + best[1];
}
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); };
const dayLabel = (d) => d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

// ───────────── data prep ─────────────
const RECIPES = window.RECIPES.concat(window.EXTRA_RECIPES || []);

// ───────────── ingredient guide lookup ─────────────
const GUIDE = window.INGREDIENTS || [];
const GUIDE_BY_ID = Object.fromEntries(GUIDE.map((g) => [g.id, g]));
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const GUIDE_PATTERNS = GUIDE.flatMap((g) => g.m.map((m) => ({ g, len: m.length, re: new RegExp(`(^|[^a-zà-ỹ])${reEsc(m.toLowerCase())}(s|es)?([^a-zà-ỹ]|$)`) })));
// longest matching word wins: "fermented black beans" → douchi, not black beans
function guideFor(name) {
  const n = name.toLowerCase();
  let best = null;
  for (const p of GUIDE_PATTERNS) if (p.re.test(n) && (!best || p.len > best.len)) best = p;
  return best ? best.g : null;
}
// ───────────── nutrition estimate (per serving, ±15%) ─────────────
const NUT = (window.NUTRITION || []).flatMap(([names, k, p, c, f, pc, d]) => names.map((n) => ({ n, k, p, c, f, pc: pc || 0, d: d || 1 })));
const PRODUCE_DEFAULT = { k: 30, p: 1.5, c: 6, f: 0.2, pc: 100, d: 1 };
const SIDES = { rice: { label: "cup of rice", kcal: 260, p: 5 }, bread: { label: "bread / injera / tortillas", kcal: 220, p: 7 } };
// grams of an ingredient line + its nutrition row (null if unknown)
function gramsFor(i) {
  const n = i.n.toLowerCase().replace(/\(.*?\)/g, "");
  let best = null;
  for (const e of NUT) if (n.includes(e.n) && (!best || e.n.length > best.n.length)) best = e;
  if (!best && i.a === "produce") best = PRODUCE_DEFAULT;
  const b = best || { pc: 100, d: 1 };
  const g = i.q == null || isNaN(i.q) ? 0 : !i.u ? i.q * (b.pc || 100) : i.q * (window.UNIT_GRAMS[i.u] ?? 50) * (window.LIQUID_UNITS.includes(i.u) ? b.d : 1);
  return { g, best };
}
function estimateNutrition(r) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const i of r.ing) {
    const { g: grams, best } = gramsFor(i);
    i.grams = grams;
    if (!grams || i.a === "spice" || !best) continue;
    let g = grams;
    for (const [re, fr] of window.EATEN_FRACTION || []) if (re.test(i.n)) { g *= fr; break; }
    t.kcal += best.k * g / 100; t.p += best.p * g / 100; t.c += best.c * g / 100; t.f += best.f * g / 100;
  }
  for (const k in t) t[k] = Math.round(t[k] / r.servings);
  return t;
}

// ───────────── cost estimate (local currency) ─────────────
const PRICE_ROWS = (window.PRICES || []).flatMap(([names, usd]) => names.map((n) => ({ n, usd })));
function usdPerKg(name) {
  const n = name.toLowerCase().replace(/\(.*?\)/g, "");
  let best = null;
  for (const e of PRICE_ROWS) if (n.includes(e.n) && (!best || e.n.length > best.n.length)) best = e;
  return best ? best.usd : null;
}
const priceLevel = () => +(state.settings.priceLevel || 1);
const currency = () => state.settings.currency || "$";
function fmtMoney(x) { x = +x || 0; return `${currency()}${x >= 100 ? Math.round(x).toLocaleString() : x.toFixed(2)}`; }
// local price per kg for an ingredient key/name (your override wins)
function pricePerKg(k, name, aisle) {
  const o = state.settings.prices?.[k];
  if (o != null && o !== "") return +o;
  return (usdPerKg(name) ?? window.AISLE_PRICE?.[aisle] ?? 4) * priceLevel();
}
function lineCost(i, grams) {
  if (i.a === "spice") return (window.SPICE_LINE_COST || 0.15) * priceLevel();
  return pricePerKg(i.k, i.n, i.a) * (grams ?? i.grams ?? 0) / 1000;
}
const recipeCost = (r) => r.ing.reduce((a, i) => a + lineCost(i), 0) / r.servings;   // per serving
const sideCost = (r) => (r.side === "rice" ? 0.3 : r.side === "bread" ? 0.5 : 0) * priceLevel();
const addonCost = (id) => (SHAKE_BY_ID[id] ? recipeCost(SHAKE_BY_ID[id]) : (window.ADDON_COST?.[id] ?? 0.5) * priceLevel());

const BY_ID = {};
for (const r of RECIPES) {
  r.ing = r.ingredients.map((line) => { const [q, u, n, a] = line.split("|"); return { q: parseQty(q), u: u || "", n, a: a || "pantry" }; });
  r.st = r.steps.map((line) => {
    const i1 = line.indexOf("|"), i2 = line.indexOf("|", i1 + 1);
    return { active: line.slice(0, i1) === "A", min: +line.slice(i1 + 1, i2), t: line.slice(i2 + 1) };
  });
  // steps of 4h+ (overnight soaks) are "advance prep" and not counted in the cooking time
  r.advance = r.st.filter((s) => s.min >= 240);
  const main = r.st.filter((s) => s.min < 240);
  r.activeMin = main.filter((s) => s.active).reduce((a, s) => a + s.min, 0);
  r.totalMin = main.reduce((a, s) => a + s.min, 0);
  r.flag = `<span class="fl">${window.FLAGS[r.country] || "🍽️"}</span>`;
  for (const i of r.ing) i.g = guideFor(i.n);
  r.nut = estimateNutrition(r);
  // starch served alongside but not in the ingredient amounts (e.g. "steamed rice (to serve)")
  const served = r.ing.filter((i) => i.q == null).map((i) => i.n.toLowerCase()).join(" ");
  r.side = /rice/.test(served) ? "rice" : /injera|bread|khobz|tortilla|baguette/.test(served) ? "bread" : null;
  r.sourced = Array.isArray(r.sources) && r.sources.length > 0;
  if (r.sourced && !r.tags.includes("sourced")) r.tags.push("sourced");
  BY_ID[r.id] = r;
}
const SKILL_BY_ID = Object.fromEntries(window.SKILLS.map((s) => [s.id, s]));

// ───────────── ingredient identity (shared by pantry + shopping) ─────────────
// "Onions, grated" / "onion" / "onions (large)" all map to the same key: "onion"
const ingKey = (n) => n.toLowerCase().replace(/\(.*?\)/g, "").replace(/,.*$/, "").replace(/\+.*$/, "").trim().replace(/leaves$/, "leaf").replace(/(es|s)$/, "");
const ALWAYS_HAVE = new Set(["water", "ice water"]);
// every distinct ingredient in the library: key -> {name, aisle}
const ALL_INGS = {};
for (const r of RECIPES) for (const i of r.ing) {
  i.k = ingKey(i.n);
  if (!ALL_INGS[i.k]) ALL_INGS[i.k] = { name: i.n.replace(/\s*\(.*?\)/g, "").replace(/,.*$/, "").replace(/\s*\+.*$/, ""), aisle: i.a };
}
// Protein shakes: parsed like mini-recipes so nutrition and cost come from their ingredients
const SHAKES = (window.SHAKES || []).map((s) => {
  const r = { ...s, servings: 1 };
  r.ing = s.ingredients.map((line) => { const [q, u, n, a] = line.split("|"); return { q: parseQty(q), u: u || "", n, a: a || "pantry", k: ingKey(n) }; });
  r.nut = estimateNutrition(r);
  return r;
});
const SHAKE_BY_ID = Object.fromEntries(SHAKES.map((s) => [s.id, s]));
// Starter kits: one click to stock the pantry with typical staples (matched against ingredient keys)
const KITS = {
  "Basics": ["salt", "sugar", "oil", "black pepper", "olive oil", "flour", "butter", "egg", "onion", "garlic", "tomato paste", "jasmine or short-grain rice", "brown sugar"],
  "East & SE Asian": ["soy sauce", "light soy sauce", "dark soy sauce", "fish sauce", "oyster sauce", "sesame oil", "rice vinegar", "mirin", "sake", "shaoxing wine", "star anise", "rock sugar", "gochujang", "gochugaru", "toasted sesame seed", "miso", "kombu", "cornstarch", "ginger", "scallion"],
  "Indian spice box": ["cumin seed", "coriander powder", "turmeric", "kashmiri chili powder", "garam masala", "ghee", "asafoetida", "dried red chili", "kasuri methi", "ginger-garlic paste"],
  "Mediterranean": ["olive oil", "dried oregano", "bay leaf", "red wine vinegar", "tomato passata", "tahini", "ground cumin", "sweet pimentón"],
  "Mexican": ["dried mexican oregano", "chipotles in adobo", "dried pinto or black bean", "bay leaf"],
};
const inPantry = (k) => ALWAYS_HAVE.has(k) || !!stockOf(k);
function coverage(r) {
  const missing = r.ing.filter((i) => !inPantry(i.k));
  return { have: r.ing.length - missing.length, total: r.ing.length, missing, pct: (r.ing.length - missing.length) / r.ing.length };
}
function addToPantry(k, name, aisle) {
  const base = ALL_INGS[k] || { name: name || k, aisle: aisle || "pantry" };
  state.pantry[k] = { ...(state.pantry[k] || {}), name: base.name, aisle: base.aisle, added: ymd(new Date()) };
}

