import { getPlan } from "./plans.js";
import { url } from "./query.js";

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
