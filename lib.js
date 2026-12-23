import { getPlan } from "./plans.js";
export const SYNONYMS = [
 ["принцип Діріхле","принцип Дирихле","pigeonhole principle"],
 ["контактна опора","опора контактної мережі","опора контактной сети"],
 ["контактна мережа","контактна підвіска","контактная сеть"],
 ["анкерно-кутова опора","анкерно-угловая опора","анкерно-кутової опори"],
 ["креслення","чертеж","схема"],
 ["підстанція","подстанция","substation"]
];
const TYPES = {
 any:"", explain:'(пояснення OR доведення OR "приклади задач" OR лекція)', drawing:"(креслення OR схема OR чертеж)",
 standard:"(ДСТУ OR ГОСТ OR норми OR правила)", book:"(підручник OR посібник OR курсова OR конспект)", video:"", image:""
};
const SITES = { any:"", study:"(site:edu.ua OR site:wikipedia.org)", tech:"(site:edu.ua OR site:gov.ua OR site:kpi.ua)", science:"(site:edu.ua OR site:arxiv.org OR site:nbuv.gov.ua)" };
const SHOPS = ["rozetka.com.ua","prom.ua","olx.ua","aliexpress.com","epicentrk.ua","hotline.ua","mmodels.com.ua"];

export function build(o, groups = SYNONYMS) {
  let q = (o.text || "").trim().replace(/\s+/g, " ");
  // 3 кВ у тягових мережах часто пишуть як 3,3 кВ
  q = q.replace(/(\d+(?:[.,]\d+)?)\s*(?:кв|kv)(?![a-zа-яіїєґ])/gi, (m, n) => n === "3" ? '("3 кВ" OR "3кВ" OR "3,3 кВ")' : `("${n} кВ" OR "${n}кВ")`);
  if (!o.exact) for (const g of groups) {
    const hit = g.find(t => q.toLowerCase().includes(t.toLowerCase()));
    if (!hit) continue;
    const i = q.toLowerCase().indexOf(hit.toLowerCase());
    q = q.slice(0, i) + "(" + g.map(t => `"${t}"`).join(" OR ") + ")" + q.slice(i + hit.length);
  }
  const parts = [q, TYPES[o.type] || "", SITES[o.sites] || ""];
  const own = (o.domains || "").split(/[,\s]+/).map(s => s.replace(/^https?:\/\/|\/.*$/g, "")).filter(Boolean);
  if (own.length) parts.push("(" + own.map(s => "site:" + s).join(" OR ") + ")");
  if (o.file) parts.push("filetype:" + o.file);
  for (const w of (o.exclude || "").split(/[,\s]+/).filter(Boolean)) parts.push("-" + w);
  if (o.noShops) parts.push(...SHOPS.map(s => "-site:" + s));
  // не більше 10, щоб не перевищити обмеження Google на довжину запиту
  parts.push(...(o.blocked || []).slice(-10).map(s => "-site:" + s));
  return parts.filter(Boolean).join(" ");
}
export function url(query, o = {}) {
  const p = new URLSearchParams({ q: query });
  const tbs = [o.exact && "li:1", o.period && "qdr:" + o.period].filter(Boolean).join(",");
  if (tbs) p.set("tbs", tbs);
  if (o.lang) p.set("lr", "lang_" + o.lang);
  if (o.type === "image") p.set("udm", "2");
  if (o.type === "video") p.set("udm", "7");
  return "https://www.google.com/search?" + p;
}
// одна вкладка для всіх пошуків; якщо її закрили, відкриваємо нову
export async function open(target) {
  const { tabId } = await chrome.storage.session.get("tabId");
  if (tabId !== undefined) {
    try { await chrome.tabs.update(tabId, { url: target, active: true }); return; } catch {}
  }
  const tab = await chrome.tabs.create({ url: target });
  await chrome.storage.session.set({ tabId: tab.id });
}
const today = () => new Date().toLocaleDateString("sv");
export async function left() {
  const { daily } = await getPlan();
  const { usage } = await chrome.storage.local.get("usage");
  return Math.max(0, daily - (usage?.day === today() ? usage.count : 0));
}
export async function run(query, o = {}) {
  const n = await left();
  if (!query.trim() || n <= 0) return false;
  const target = url(query, o);
  const { history = [], usage } = await chrome.storage.local.get(["history", "usage"]);
  const used = usage?.day === today() ? usage.count : 0;
  await chrome.storage.local.set({ usage: { day: today(), count: used + 1 }, history: [{ query, url: target }, ...history].slice(0, 20) });
  await open(target);
  return true;
}
