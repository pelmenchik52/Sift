import { getPlan } from "./plans.js";
export const SYNONYMS = []; // словник користувач заповнює сам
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
    // лише цілі слова, щоб «авто» не знаходилось усередині «автокран»
    const re = t => new RegExp("(?<![\\p{L}\\p{N}])" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\p{N}])", "iu");
    const hit = g.find(t => re(t).test(q));
    if (!hit) continue;
    q = q.replace(re(hit), () => "(" + g.map(t => `"${t}"`).join(" OR ") + ")");
  }
  const parts = [q, TYPES[o.type] || "", SITES[o.sites] || ""];
  const own = (o.domains || "").split(/[,\s]+/).map(s => s.replace(/^https?:\/\/|\/.*$/g, "")).filter(Boolean);
  if (own.length) parts.push("(" + own.map(s => "site:" + s).join(" OR ") + ")");
  if (o.file) parts.push("filetype:" + o.file);
  for (const w of (o.exclude || "").split(/[,\s]+/).filter(Boolean)) parts.push("-" + w);
  if (o.noShops) parts.push(...SHOPS.map(s => "-site:" + s));
  if (o.noSales) parts.push("-купити", "-ціна", "-купить", "-цена");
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
// якщо відкрита вкладка з Google, пошук іде в ній, інакше в новій
export async function open(target) {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (/^https:\/\/www\.google\.com(\.ua)?\/search/.test(tab?.url || "")) await chrome.tabs.update(tab.id, { url: target });
  else await chrome.tabs.create({ url: target });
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
