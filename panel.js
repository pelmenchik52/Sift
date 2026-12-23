import { build, run, open, left, SYNONYMS } from "./lib.js";
import { getPlan } from "./plans.js";
const $ = id => document.getElementById(id);
const store = chrome.storage.local;
let groups = SYNONYMS, blocked = [];
const options = () => Object.fromEntries(["text","type","sites","file","lang","period","domains","exclude","exact","noShops"]
  .map(id => [id, $(id).type === "checkbox" ? $(id).checked : $(id).value]));
const refresh = () => { $("query").value = $("text").value.trim() ? build({ ...options(), blocked }, groups) : ""; };
for (const id of ["text","type","sites","file","lang","period","domains","exclude","exact","noShops"]) $(id).addEventListener("input", refresh);
let timer;
function toast(text) {
  $("toast").textContent = text; $("toast").hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { $("toast").hidden = true; }, 3000);
}
async function search() {
  if (await run($("query").value, options())) return toast("✓ Пошук відкрито");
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
    if (remove) { const b = document.createElement("button"); b.textContent = "Видалити"; b.onclick = async () => { await store.set({ [id]: items.filter((_, j) => j !== i) }); toast("✓ Видалено"); }; li.append(" ", b); }
    return li;
  }));
}
const opened = new Set();
function collections(saved, folders, max) {
  const names = [...new Set(["Загальна", ...folders, ...saved.map(s => s.folder).filter(Boolean)])];
  $("total").textContent = `${saved.length} з ${max === Infinity ? "∞" : max}`;
  $("saved").replaceChildren(...names.map(name => {
    const items = saved.filter(s => (s.folder || "Загальна") === name);
    const box = document.createElement("details"), head = document.createElement("summary"), ul = document.createElement("ul");
    head.textContent = `${name} (${items.length})`;
    box.open = opened.has(name);
    box.ontoggle = () => box.open ? opened.add(name) : opened.delete(name);
    ul.append(...items.map(item => {
      const li = document.createElement("li"), a = document.createElement("a"), b = document.createElement("button");
      a.textContent = item.title; a.href = item.url; a.onclick = e => { e.preventDefault(); open(item.url); };
      b.textContent = "Видалити";
      b.onclick = async () => { await store.set({ saved: saved.filter(s => s !== item) }); toast("✓ Видалено з колекції"); };
      li.append(a, b); return li;
    }));
    box.append(head, ul);
    if (!items.length && name !== "Загальна") {
      const b = document.createElement("button"); b.textContent = "Видалити колекцію";
      b.onclick = () => store.set({ folders: folders.filter(f => f !== name) });
      box.append(b);
    }
    return box;
  }));
}
$("add").onclick = async () => {
  const name = $("folder").value.trim();
  if (!name) return toast("Введіть назву колекції");
  const { folders = [] } = await store.get("folders");
  await store.set({ folders: [...new Set([...folders, name])] });
  $("folder").value = ""; toast(`✓ Колекція «${name}» готова`);
};
$("reset").onclick = async () => { await store.remove("groups"); toast("✓ Словник відновлено"); };
async function render() {
  const d = await store.get(["saved","history","blocked","groups","pending","folders"]);
  groups = d.groups?.length ? d.groups : SYNONYMS;
  if (document.activeElement !== $("groups")) $("groups").value = groups.map(g => g.join(", ")).join("\n");
  const changed = String(blocked) !== String(d.blocked || []);
  blocked = d.blocked || [];
  if (changed) refresh();
  const plan = await getPlan();
  collections(d.saved || [], d.folders || [], plan.saved);
  list("history", d.history || [], h => h.query, h => h.url);
  list("blocked", d.blocked || [], b => b, null, true);
  const n = await left();
  $("status").textContent = `${plan.name}: ` + (n === Infinity ? "без обмежень" : `залишилось сьогодні ${n} з ${plan.daily}`);
  if (d.pending) { $("text").value = d.pending; refresh(); store.remove("pending"); }
}
$("groups").onchange = () => { toast("✓ Словник збережено"); store.set({ groups: $("groups").value.split("\n").map(l => l.split(",").map(s => s.trim()).filter(Boolean)).filter(g => g.length) }); };
chrome.storage.onChanged.addListener(render);
render();
