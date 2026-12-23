import { build, run, SYNONYMS } from "./lib.js";
import { getPlan } from "./plans.js";
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  chrome.contextMenus.create({ id: "find", title: "Шукати в Sift: «%s»", contexts: ["selection"] });
  chrome.contextMenus.create({ id: "save", title: "Зберегти в колекцію Sift", contexts: ["page", "link", "selection"] });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
  if (info.menuItemId !== "save") return chrome.storage.local.set({ pending: info.selectionText });
  const url = info.linkUrl || info.pageUrl;
  const item = { url, title: info.selectionText || (!info.linkUrl && tab.title) || url, ...(info.selectionText && { kind: "text" }) };
  savePicker(tab.id, item);
});
chrome.omnibox.onInputEntered.addListener(async text => {
  const { groups = SYNONYMS, blocked } = await chrome.storage.local.get(["groups", "blocked"]);
  await run(build({ text, blocked }, groups));
});

// content.js не може імпортувати plans.js, тому питає ліміт тут (null = без обмежень)
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg !== "savedLimit") return;
  getPlan().then(p => reply(p.saved === Infinity ? null : p.saved));
  return true;
});

async function savePicker(tabId, item) {
  const { folders = [] } = await chrome.storage.local.get("folders");
  try {
    await chrome.scripting.executeScript({ target: { tabId }, func: showPicker, args: [item, [...new Set(["Загальна", ...folders])]] });
  } catch {
    // службові сторінки Chrome і вбудований PDF не дозволяють вставити вікно
    await chrome.storage.local.set({ pendingSave: item });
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
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg?.save) return;
  (async () => {
    const { saved = [] } = await chrome.storage.local.get("saved");
    const rest = saved.filter(s => s.url !== msg.save.url || (s.folder || "Загальна") !== msg.save.folder);
    if (rest.length >= (await getPlan()).saved) return reply(false);
    await chrome.storage.local.set({ saved: [msg.save, ...rest] });
    reply(true);
  })();
  return true;
});
