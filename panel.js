import { build, run, open, left, LIMIT, SYNONYMS } from "./lib.js";
const $ = id => document.getElementById(id);
const store = chrome.storage.local;
let groups = SYNONYMS, blocked = [];
const options = () => Object.fromEntries(["text","type","sites","file","lang","period","exclude","exact","noShops"]
  .map(id => [id, $(id).type === "checkbox" ? $(id).checked : $(id).value]));
const refresh = () => { $("query").value = $("text").value.trim() ? build({ ...options(), blocked }, groups) : ""; };
for (const id of ["text","type","sites","file","lang","period","exclude","exact","noShops"]) $(id).addEventListener("input", refresh);
async function search() {
  if (await run($("query").value, options())) return;
  $("status").textContent = (await left()) <= 0 ? "Ліміт на сьогодні вичерпано. Оновиться опівночі." : "Введіть, що шукати.";
}
$("go").onclick = search;
$("text").onkeydown = e => { if (e.key === "Enter") search(); };
function list(id, items, label, href, remove) {
  $(id).replaceChildren(...items.map((item, i) => {
    const li = document.createElement("li"), el = document.createElement(href ? "a" : "span");
    el.textContent = label(item);
    if (href) { el.href = href(item); el.onclick = e => { e.preventDefault(); open(el.href); }; }
    li.append(el);
    if (remove) { const b = document.createElement("button"); b.textContent = "Видалити"; b.onclick = () => store.set({ [id]: items.filter((_, j) => j !== i) }); li.append(" ", b); }
    return li;
  }));
}
async function render() {
  const d = await store.get(["saved","history","blocked","groups","pending"]);
  groups = d.groups || SYNONYMS;
  if (document.activeElement !== $("groups")) $("groups").value = groups.map(g => g.join(", ")).join("\n");
  const changed = String(blocked) !== String(d.blocked || []);
  blocked = d.blocked || [];
  if (changed) refresh();
  list("saved", d.saved || [], s => s.title, s => s.url, true);
  list("history", d.history || [], h => h.query, h => h.url);
  list("blocked", d.blocked || [], b => b, null, true);
  $("status").textContent = `Залишилось сьогодні: ${await left()} з ${LIMIT}`;
  if (d.pending) { $("text").value = d.pending; refresh(); store.remove("pending"); }
}
$("groups").onchange = () => store.set({ groups: $("groups").value.split("\n").map(l => l.split(",").map(s => s.trim()).filter(Boolean)).filter(g => g.length) });
chrome.storage.onChanged.addListener(render);
render();
