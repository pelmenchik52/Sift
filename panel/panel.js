import { L, lang, translatePage } from "../shared/i18n.js";
import { run, open, left } from "../shared/search.js";
import { build, SYNONYMS } from "../shared/query.js";
import { saveItem } from "../shared/storage.js";
import { getPlan } from "../shared/plans.js";
const $ = id => document.getElementById(id);
const store = chrome.storage.local;
let groups = SYNONYMS, blocked = [];
const options = () => Object.fromEntries(["text","type","sites","file","period","domains","exclude","exact","noShops","noSales"]
  .map(id => [id, $(id).type === "checkbox" ? $(id).checked : $(id).value]));
const refresh = () => { $("query").value = $("text").value.trim() ? build({ ...options(), blocked }, groups) : ""; chrome.storage.session.set({ form: options() }); };
for (const id of ["text","type","sites","file","period","domains","exclude","exact","noShops","noSales"]) $(id).addEventListener("input", refresh);
let timer;
function toast(text, bad) {
  $("toast").classList.toggle("bad", !!bad);
  $("toast").textContent = text; $("toast").hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { $("toast").hidden = true; }, 3000);
}
// popup закривається від кліку повз нього, тому пам’ятаємо введене й фільтри
const { form } = await chrome.storage.session.get("form");
for (const [id, v] of Object.entries(form || {})) $(id)[$(id).type === "checkbox" ? "checked" : "value"] = v;
async function search() {
  if (await run($("query").value, options())) return toast(L("✓ Пошук відкрито", "✓ Search opened"));
  if ((await left()) <= 0) return toast(L("Ліміт на сьогодні вичерпано", "Daily limit reached"), true);
  toast(L("Поле пошуку не заповнене", "The search field is empty"), true); $("text").focus();
}
$("go").onclick = search;
$("text").onkeydown = e => { if (e.key === "Enter") search(); };
function list(id, items, label, href, remove) {
  $(id).replaceChildren(...items.map((item, i) => {
    const li = document.createElement("li"), el = document.createElement(href ? "a" : "span");
    el.textContent = label(item);
    if (href) { el.href = href(item); el.onclick = e => { e.preventDefault(); open(el.href); }; }
    li.append(el);
    if (remove) { const b = document.createElement("button"); b.textContent = "✕"; b.className = "del"; b.title = L("Видалити", "Delete"); b.onclick = async () => { if (!await ask(L(`Видалити «${label(item)}» зі списку?`, `Remove “${label(item)}” from the list?`))) return; await store.set({ [id]: items.filter((_, j) => j !== i) }); toast(L("Видалено", "Deleted"), true); }; li.append(" ", b); }
    return li;
  }));
}
const opened = new Set();
const ICONS = {
  trash: "M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7M14 10v7",
  video: "M3 5h18v14H3zM10 9l5 3-5 3z", file: "M6 2h8l5 5v15H6zM14 2v6h5",
  text: "M4 6h16M4 12h16M4 18h10", site: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"
};
function icon(name) {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
  s.setAttribute("viewBox", "0 0 24 24"); p.setAttribute("d", ICONS[name]); s.append(p); return s;
}
Object.assign(ICONS, {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5", collections: "M3 6h6l2 2h10v11H3z",
  past: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l4 2", hidden: "M3 3l18 18M10 6c6-1 10 4 11 6l-3 4M6 7l-3 5c2 4 6 7 11 6",
  words: "M5 4h14v16H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12",
  settings: "M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4M16 4v4M8 10v4M14 16v4"
});
function show(tab) {
  for (const b of document.querySelectorAll("nav button")) {
    const on = b.dataset.tab === tab;
    $(b.dataset.tab).hidden = !on;
    b.toggleAttribute("aria-current", on);
    if (on) $("title").textContent = b.title;
  }
}
for (const b of document.querySelectorAll("nav button")) { b.append(icon(b.dataset.tab)); b.onclick = () => show(b.dataset.tab); }
translatePage();
$("lang").value = lang;
$("lang").onchange = async () => { await store.set({ lang: $("lang").value }); location.reload(); };
show("search");
const kind = i => i.kind || (/youtube\.com|youtu\.be|vimeo\.com/.test(i.url) ? "video" : /\.(pdf|docx?|pptx?)($|\?)/i.test(i.url) ? "file" : "site");
function ask(text, ok = L("Видалити", "Delete")) {
  return new Promise(done => {
    const d = document.createElement("dialog"), p = document.createElement("p");
    p.textContent = text; d.append(p);
    const btn = (label, value) => { const b = document.createElement("button"); b.textContent = label; b.onclick = () => d.close(value); d.append(b, " "); };
    btn(L("Скасувати", "Cancel"), ""); btn(ok, "yes"); d.lastElementChild?.classList.add("del");
    d.onclose = () => { d.remove(); done(d.returnValue === "yes"); };
    document.body.append(d); d.showModal();
  });
}
function collections(saved, folders, max) {
  const names = [...new Set(["Загальна", ...folders, ...saved.map(s => s.folder).filter(Boolean)])];
  $("total").textContent = `${saved.length} ${L("з", "of")} ${max === Infinity ? "∞" : max}`;
  $("saved").replaceChildren(...names.map(name => {
    const items = saved.filter(s => (s.folder || "Загальна") === name);
    const box = document.createElement("details"), head = document.createElement("summary"), ul = document.createElement("ul");
    head.textContent = `${name === "Загальна" ? L(name, "General") : name} (${items.length})`;
    box.open = opened.has(name);
    box.ontoggle = () => box.open ? opened.add(name) : opened.delete(name);
    ul.append(...items.map(item => {
      const li = document.createElement("li"), a = document.createElement("a"), b = document.createElement("button");
      a.textContent = item.title; a.href = item.url; a.onclick = e => { e.preventDefault(); open(item.url); };
      b.textContent = "✕"; b.className = "del"; b.title = L("Видалити", "Delete");
      b.onclick = async () => { if (!await ask(L(`Видалити «${item.title}» з колекції?`, `Remove “${item.title}” from the collection?`))) return; await store.set({ saved: saved.filter(s => s !== item) }); toast(L("Видалено з колекції", "Removed from collection"), true); };
      li.append(icon(kind(item)), a, b); return li;
    }));
    box.append(head, ul);
    if (name !== "Загальна") {
      const b = document.createElement("button"); b.append(icon("trash")); b.className = "del"; b.title = L("Видалити колекцію", "Delete collection");
      b.onclick = async () => { if (!await ask(L(`Видалити колекцію «${name}»? Ресурсів у ній: ${items.length}, вони теж видаляться.`, `Delete collection “${name}”? Its ${items.length} saved items will be deleted too.`))) return; await store.set({ folders: folders.filter(f => f !== name), saved: saved.filter(s => s.folder !== name) }); toast(L("Колекцію видалено", "Collection deleted"), true); };
      box.append(b);
    }
    return box;
  }));
}
$("add").onclick = async () => {
  const name = $("folder").value.trim();
  if (!name) return toast(L("Введіть назву колекції", "Enter a collection name"));
  const { folders = [] } = await store.get("folders");
  await store.set({ folders: [...new Set([...folders, name])] });
  $("folder").value = ""; toast(L(`✓ Колекція «${name}» готова`, `✓ Collection “${name}” created`));
};
$("reset").onclick = async () => { if (!await ask(L("Очистити весь словник синонімів?", "Clear all synonyms?"), L("Очистити", "Clear"))) return; await store.remove("groups"); $("groups").value = ""; refresh(); toast(L("✓ Словник очищено", "✓ Synonyms cleared")); };
const theme = t => { document.documentElement.dataset.theme = t || ""; $("theme").value = t || ""; };
$("theme").onchange = () => store.set({ theme: $("theme").value });
async function pick(item) {
  const { folders = [] } = await store.get("folders");
  const d = document.createElement("dialog"), p = document.createElement("p");
  p.textContent = L(`Куди зберегти «${item.title}»?`, `Where to save “${item.title}”?`); d.append(p);
  for (const name of new Set(["Загальна", ...folders])) {
    const b = document.createElement("button"); b.textContent = name === "Загальна" ? L(name, "General") : name;
    b.onclick = async () => {
      d.close();
      if (!await saveItem({ ...item, folder: name })) return toast(L("У колекціях немає місця", "Collections are full"), true);
      toast(L(`✓ Збережено в «${name}»`, `✓ Saved to “${name}”`));
    };
    d.append(b, " ");
  }
  const x = document.createElement("button"); x.textContent = L("Скасувати", "Cancel"); x.onclick = () => d.close(); d.append(x);
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
$("clear").onclick = async () => { if (!await ask(L("Очистити всю історію пошуків?", "Clear all search history?"), L("Очистити", "Clear"))) return; await store.remove("history"); toast(L("Історію очищено", "History cleared"), true); };
async function render() {
  const d = await store.get(["saved","history","blocked","groups","pending","folders","theme","pendingSave"]);
  theme(d.theme);
  if (d.pendingSave) { await store.remove("pendingSave"); pick(d.pendingSave); }
  groups = d.groups?.length ? d.groups : SYNONYMS;
  if (document.activeElement !== $("groups")) $("groups").value = groups.map(g => g.join(", ")).join("\n");
  const changed = String(blocked) !== String(d.blocked || []);
  blocked = d.blocked || [];
  if (changed) refresh();
  const plan = await getPlan();
  collections(d.saved || [], d.folders || [], plan.saved);
  list("history", d.history || [], h => h.query.replace(/\s*-site:\S+/g, ""), h => h.url, true);
  $("clear").hidden = !d.history?.length;
  list("blocked", d.blocked || [], b => b, null, true);
  const n = await left();
  $("status").textContent = `${plan.name}: ` + (n === Infinity ? L("без обмежень", "unlimited") : L(`залишилось сьогодні ${n} з ${plan.daily}`, `${n} of ${plan.daily} left today`));
  if (d.pending) { show("search"); $("text").value = d.pending; refresh(); store.remove("pending"); }
}
$("groups").onchange = () => { toast(L("✓ Словник збережено", "✓ Synonyms saved")); store.set({ groups: $("groups").value.split("\n").map(l => l.split(",").map(s => s.trim()).filter(Boolean)).filter(g => g.length) }); };
store.onChanged.addListener(render);
render().then(() => { if ($("text").value) refresh(); });
