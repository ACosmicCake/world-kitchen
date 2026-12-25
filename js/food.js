/* Food: ingredient guide, skills, recommendations. */
"use strict";

// ───────────── INGREDIENT GUIDE ─────────────
// Photos and encyclopedia intros come from Wikipedia / Wikimedia Commons (credited on screen).
// Results are cached in localStorage and the images by the service worker, so the guide works offline after a visit.
const WIKI_API = "https://en.wikipedia.org/w/api.php?format=json&origin=*&redirects=1&action=query";
const CAT_LABEL = { aromatic: "🧄 Aromatics", herb: "🌿 Herbs", spice: "🌶️ Spices", sauce: "🍶 Sauces, pastes & ferments", produce: "🥬 Produce", grain: "🍚 Rice, noodles & legumes", protein: "🥩 Meat & seafood", dairy: "🥚 Eggs, dairy & tofu", pantry: "🥫 Pantry", bakery: "🌮 Breads & tortillas" };
const catIcon = (c) => (CAT_LABEL[c] || "🍽️ Other").split(" ")[0];
const catLabel = (c) => CAT_LABEL[c] || "🍽️ Other";
let thumbs = store.get("thumbs", {});           // wiki title -> thumbnail url
const wikiCache = store.get("wiki", {});        // wiki title -> {extract, url, img, file}

async function wikiQuery(titles, extra) {
  const res = await fetch(`${WIKI_API}&titles=${encodeURIComponent(titles.join("|"))}${extra}`);
  const j = await res.json();
  const map = {};
  const norm = {}; for (const n of j.query.normalized || []) norm[n.from] = n.to;
  const red = {}; for (const r of j.query.redirects || []) red[r.from] = r.to;
  const pages = {}; for (const p of Object.values(j.query.pages || {})) pages[p.title] = p;
  for (const t of titles) { let x = norm[t] || t; x = red[x] || x; map[t] = pages[x]; }
  return map;
}
async function loadThumbs() {
  const titles = [...new Set(GUIDE.map((g) => g.imgWiki || g.wiki))].filter((t) => !(t in thumbs));
  for (let i = 0; i < titles.length; i += 50) {
    try {
      const map = await wikiQuery(titles.slice(i, i + 50), "&prop=pageimages&piprop=thumbnail&pithumbsize=320");
      for (const [t, p] of Object.entries(map)) thumbs[t] = p?.thumbnail?.source || "";
    } catch { return; } // offline: keep whatever we have
  }
  store.set("thumbs", thumbs);
}
async function loadWiki(g) {
  if (wikiCache[g.wiki]) return wikiCache[g.wiki];
  const info = (await wikiQuery([g.wiki], "&prop=extracts|pageimages|info&exintro=1&explaintext=1&exsentences=4&piprop=thumbnail|name&pithumbsize=640&inprop=url"))[g.wiki] || {};
  let imgPage = info;
  if (g.imgWiki) imgPage = (await wikiQuery([g.imgWiki], "&prop=pageimages&piprop=thumbnail|name&pithumbsize=640"))[g.imgWiki] || {};
  const data = { extract: info.extract || "", url: info.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(g.wiki)}`, title: info.title || g.wiki.replace(/_/g, " "),
    img: imgPage.thumbnail?.source || "", file: imgPage.pageimage || "" };
  wikiCache[g.wiki] = data; store.set("wiki", wikiCache);
  return data;
}
const recipesUsing = (g) => RECIPES.filter((r) => r.ing.some((i) => i.g === g));
const guideKeys = (g) => [...new Set(RECIPES.flatMap((r) => r.ing.filter((i) => i.g === g).map((i) => i.k)))];

async function openIngredient(id, back) {
  const g = GUIDE_BY_ID[id];
  const used = recipesUsing(g), keys = guideKeys(g);
  const owned = keys.some((k) => stockOf(k));
  const section = (icon, title, text) => text ? `<div class="box"><b>${icon} ${title}</b><div class="small" style="margin-top:4px">${esc(text)}</div></div>` : "";
  openModal(`
    ${back ? `<button class="btn sm" id="ig-back">← Back to ${esc(BY_ID[back.recipe].name)}</button>` : ""}
    <div class="ing-hero"><div class="ing-img" id="ig-img"><span class="muted small">Loading photo…</span></div>
      <div><h1>${esc(g.name)}</h1><div class="muted">${esc(g.native)}</div>
        <div style="margin-top:8px"><span class="chip">${catLabel(g.cat)}</span><span class="chip">📍 ${esc(g.origin)}</span></div>
        <div class="row" style="margin-top:12px">${keys.length ? `<button class="btn ${owned ? "" : "primary"}" id="ig-pantry">${owned ? "✓ In my pantry — remove" : "🏠 I have this"}</button>` : ""}</div></div></div>
    <div class="box amber"><b>📜 History</b><div style="margin-top:4px">${esc(g.hist)}</div></div>
    <div class="box blue" id="ig-wiki"><b>📖 From Wikipedia</b><div class="small muted" style="margin-top:4px">Loading…</div></div>
    <div class="two even" style="margin-top:4px">
      <div>${section("👅", "Taste", g.taste)}${section("🍳", "How to use it", g.use)}</div>
      <div>${section("🧺", "Buying & storing", g.keep)}${section("🔄", "Substitutes", g.subs)}</div>
    </div>
    <h2>Recipes that use it (${used.length})</h2>
    <div>${used.map((r) => `<span class="chip click" data-open="${r.id}">${r.flag} ${r.name}</span>`).join("") || "<span class='muted'>None yet.</span>"}</div>`);
  if ($("#ig-back")) $("#ig-back").onclick = () => openRecipe(back.recipe, back.servings);
  if ($("#ig-pantry")) $("#ig-pantry").onclick = () => {
    if (owned) keys.forEach((k) => delete state.pantry[k]); else keys.forEach((k) => addToPantry(k));
    save(); openIngredient(id, back);
  };
  $$("#modal-card [data-open]").forEach((c) => c.onclick = () => openRecipe(c.dataset.open));
  try {
    const w = await loadWiki(g);
    if (!$("#ig-wiki") || $("#modal").classList.contains("hidden")) return;
    $("#ig-img").innerHTML = w.img
      ? `<img src="${esc(w.img)}" alt="${esc(g.name)}"><a class="credit" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(w.file)}" target="_blank" rel="noopener">Photo: Wikimedia Commons ↗</a>`
      : `<span style="font-size:48px">${catIcon(g.cat)}</span>`;
    $("#ig-wiki").innerHTML = `<b>📖 From Wikipedia</b><div class="small" style="margin-top:4px">${esc(w.extract.replace(/\s*\([\s;,]*\)/g, "")) || "No summary available."}</div>
      <div class="small" style="margin-top:6px"><a href="${esc(w.url)}" target="_blank" rel="noopener">Read “${esc(w.title)}” on Wikipedia ↗</a> <span class="muted">· text CC BY-SA 4.0</span></div>`;
  } catch {
    if ($("#ig-wiki")) $("#ig-wiki").innerHTML = `<b>📖 From Wikipedia</b><div class="small muted">You're offline — the photo and encyclopedia summary load once you're online (then they're saved for offline use).</div>`;
    if ($("#ig-img")) $("#ig-img").innerHTML = `<span style="font-size:48px">${catIcon(g.cat)}</span>`;
  }
}

function recommend() {
  const cooked = cookedIds();
  const counts = skillCounts();
  const level = Math.min(3, 1 + Math.floor(cooked.size / 4));
  return RECIPES.filter((r) => !cooked.has(r.id) && r.difficulty <= level + (cooked.size >= 2 ? 1 : 0))
    .map((r) => {
      const newSkills = r.skills.filter((s) => !counts[s]);
      const practice = r.skills.filter((s) => counts[s] && counts[s] < 5);
      let score = practice.length * 2 + (newSkills.length === 1 ? 3 : newSkills.length === 0 ? 1 : 0) - Math.abs(r.difficulty - level);
      if (r.tags.includes("batch")) score += 1;
      return { r, score, newSkills, practice };
    })
    .sort((a, b) => b.score - a.score).slice(0, 3);
}

function sourceLinks(r) {
  const srcs = window.SOURCES[r.country] || [];
  const nativeName = r.native.split(/ (?=[A-Za-z])/)[0]; // e.g. "親子丼 Oyakodon" -> "親子丼"
  return srcs.map((s) => {
    const q = encodeURIComponent(`site:${s.domain} ${nativeName}`);
    return `<a href="https://www.google.com/search?q=${q}" target="_blank" rel="noopener">${esc(s.name)}</a> <span class="muted small">(${s.domain}, ${s.lang})</span>`;
  }).join("<br>");
}

function renderSkills() {
  const counts = skillCounts(), cooked = cookedIds();
  $("#view").innerHTML = `
    ${youHead("Cooking skills")}
    <p class="sub">Every recipe trains specific techniques. Cook 5 dishes that use a skill to reach “Confident”. Start with the level-1 skills.</p>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))">
    ${[...window.SKILLS].sort((a, b) => a.level - b.level).map((s) => {
      const n = counts[s.id] || 0;
      const rs = RECIPES.filter((r) => r.skills.includes(s.id)).sort((a, b) => a.difficulty - b.difficulty);
      return `<div class="card">
        <div class="row"><h3 style="margin:0">${s.name}</h3><span class="spacer"></span><span class="chip diff-${s.level}">Lv ${s.level}</span></div>
        <div class="small muted">${skillLevel(n)} · ${n}/5 dishes</div>
        <div class="bar"><div style="width:${Math.min(100, n * 20)}%"></div></div>
        <p class="small">${s.why}</p>
        <b class="small">How</b><ul class="small">${s.how.map((h) => `<li>${h}</li>`).join("")}</ul>
        <b class="small">Common mistakes</b><ul class="small">${s.mistakes.map((h) => `<li>${h}</li>`).join("")}</ul>
        <b class="small">Practice with</b><div>${rs.map((r) => `<span class="chip click ${cooked.has(r.id) ? "diff-1" : ""}" data-open="${r.id}">${cooked.has(r.id) ? "✓ " : ""}${r.flag} ${r.name}</span>`).join("")}</div>
      </div>`; }).join("")}
    </div>`;
  $$("[data-open]").forEach((b) => b.onclick = () => openRecipe(b.dataset.open));
}

