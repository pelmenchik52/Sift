import { build, run, SYNONYMS } from "./lib.js";
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  chrome.contextMenus.create({ id: "find", title: "Sift: «%s»", contexts: ["selection"] });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
  chrome.storage.local.set({ pending: info.selectionText });
});
chrome.omnibox.onInputEntered.addListener(async text => {
  const { groups = SYNONYMS, blocked } = await chrome.storage.local.get(["groups", "blocked"]);
  await run(build({ text, blocked }, groups));
});
