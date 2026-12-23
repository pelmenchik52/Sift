import { build, SYNONYMS } from "../shared/query.js";
import { run } from "../shared/search.js";
import { saveItem } from "../shared/storage.js";
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "find", title: "Шукати в Sift: «%s»", contexts: ["selection"] });
  chrome.contextMenus.create({ id: "save", title: "Зберегти в колекцію Sift", contexts: ["page", "link", "selection"] });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== "save") return chrome.storage.local.set({ pending: info.selectionText }).then(openPopup);
  const url = info.linkUrl || info.pageUrl;
  const item = { url, title: info.selectionText || (!info.linkUrl && tab.title) || url, ...(info.selectionText && { kind: "text" }) };
  savePicker(tab.id, item);
});
chrome.omnibox.onInputEntered.addListener(async text => {
  const { groups = SYNONYMS, blocked } = await chrome.storage.local.get(["groups", "blocked"]);
  await run(build({ text, blocked }, groups));
});

async function savePicker(tabId, item) {
  const { folders = [] } = await chrome.storage.local.get("folders");
  try {
    await chrome.scripting.executeScript({ target: { tabId }, func: showPicker, args: [item, [...new Set(["Загальна", ...folders])]] });
  } catch {
    // службові сторінки Chrome і вбудований PDF не дозволяють вставити вікно
    await chrome.storage.local.set({ pendingSave: item });
    openPopup();
  }
}
// виконується на самій сторінці, тому вікно по центру браузера
function showPicker(item, names) {
  const d = document.createElement("dialog");
  d.style.cssText = "max-width:360px;padding:18px;border:1px solid #2b485d;border-radius:12px;background:#132533;color:#e4eef5;font:14px system-ui;overflow-wrap:anywhere";
  const p = document.createElement("p"); p.textContent = "Куди зберегти «" + item.title.slice(0, 80) + "»?"; d.append(p);
  const button = (label, fn) => {
    const b = document.createElement("button"); b.textContent = label; b.onclick = fn;
    b.style.cssText = "display:block;width:100%;margin:6px 0;padding:8px;border:1px solid #2b485d;border-radius:8px;background:#0b1721;color:#e4eef5;cursor:pointer";
    d.append(b);
  };
  for (const folder of names) button(folder, async () => {
    const ok = await chrome.runtime.sendMessage({ save: { ...item, folder } });
    p.textContent = ok ? "✓ Збережено в «" + folder + "»" : "У колекціях немає місця";
    d.querySelectorAll("button").forEach(b => b.remove());
    setTimeout(() => d.close(), 1500);
  });
  button("Скасувати", () => d.close());
  d.onclose = () => d.remove();
  document.body.append(d); d.showModal();
}
// скрипти на сторінці зберігають через фоновий скрипт
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg?.save) return;
  saveItem(msg.save).then(reply);
  return true;
});

// openPopup є не в усіх версіях Chrome; тоді вікно відкриють значком
const openPopup = () => chrome.action.openPopup?.().catch(() => {});
