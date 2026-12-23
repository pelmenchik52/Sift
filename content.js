let blocked = [];
const isBlocked = h => blocked.some(d => h === d || h.endsWith("." + d));
function scan() {
  if (!document.body) return;
  let hidden = 0;
  for (const h3 of document.querySelectorAll("#search a h3")) {
    const a = h3.closest("a"), box = h3.closest("div.MjjYud") || h3.closest("[data-hveid]");
    if (!box) continue;
    const host = new URL(a.href).hostname.replace(/^www\./, "");
    box.classList.toggle("tp-blocked", isBlocked(host));
    if (box.querySelector(".tp-act")) continue;
    const row = document.createElement("div"); row.className = "tp-act";
    const btn = (label, fn) => { const b = document.createElement("button"); b.textContent = label; b.onclick = () => fn(b); row.append(b); };
    btn("Зберегти", async b => {
      const { saved = [] } = await chrome.storage.local.get("saved");
      if (saved.some(s => s.url === a.href)) return void (b.textContent = "Уже збережено");
      if (saved.length >= 25) return void (b.textContent = "Колекція повна (25)");
      await chrome.storage.local.set({ saved: [{ url: a.href, title: h3.textContent }, ...saved] });
      b.textContent = "Збережено";
    });
    btn("Сховати сайт", async b => {
      if (blocked.length >= 30) return void (b.textContent = "Список повний (30)");
      await chrome.storage.local.set({ blocked: [...new Set([...blocked, host])] });
    });
    box.prepend(row);
  }
  hidden = document.querySelectorAll(".tp-blocked, #tads [data-text-ad], #bottomads [data-text-ad]").length;
  let bar = document.querySelector(".tp-bar");
  if (!bar) {
    bar = document.createElement("div"); bar.className = "tp-bar";
    bar.append(document.createElement("span"), document.createElement("button"));
    bar.lastChild.onclick = () => { document.documentElement.classList.toggle("tp-show"); scan(); };
    document.body.append(bar);
  }
  const text = "Приховано: " + hidden;
  const label = document.documentElement.classList.contains("tp-show") ? "Сховати" : "Показати";
  if (bar.firstChild.textContent !== text) bar.firstChild.textContent = text;
  if (bar.lastChild.textContent !== label) bar.lastChild.textContent = label;
  bar.hidden = !hidden;
}
let timer;
const later = () => { if (!timer) timer = setTimeout(() => { timer = 0; scan(); }, 150); };
chrome.storage.local.get("blocked").then(r => { blocked = r.blocked || []; later(); });
chrome.storage.onChanged.addListener(c => { if (c.blocked) { blocked = c.blocked.newValue || []; scan(); } });
new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
