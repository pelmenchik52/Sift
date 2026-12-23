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
  chrome.storage.local.set({ pendingSave: { url, title: info.selectionText || (!info.linkUrl && tab.title) || url } });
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
