// єдине місце, де ресурс додається в колекцію
import { getPlan } from "./plans.js";

export async function saveItem(item) {
  const { saved = [], folders = [] } = await chrome.storage.local.get(["saved", "folders"]);
  const rest = saved.filter(s => s.url !== item.url || (s.folder || "Загальна") !== item.folder);
  if (rest.length >= (await getPlan()).saved) return false;
  await chrome.storage.local.set({ saved: [item, ...rest], folders: [...new Set([...folders, item.folder])] });
  return true;
}
