let blocked = [];
function toast(text) {
  document.querySelector(".tp-toast")?.remove();
  const t = document.createElement("div"); t.className = "tp-toast"; t.textContent = text;
  document.body.append(t); setTimeout(() => t.remove(), 3000);
}
async function pick(url, title) {
  const { saved = [], folders = [] } = await chrome.storage.local.get(["saved", "folders"]);
  const d = document.createElement("dialog"); d.className = "tp-pick";
  const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; d.append(e); return e; };
  const save = async name => {
    const rest = saved.filter(s => s.url !== url || (s.folder || "Загальна") !== name);
    const max = await chrome.runtime.sendMessage("savedLimit");
    if (max !== null && rest.length >= max) toast("Місця немає: збережено вже " + rest.length);
    else {
      await chrome.storage.local.set({ saved: [{ url, title, folder: name }, ...rest], folders: [...new Set([...folders, name])] });
      toast(`✓ Збережено в «${name}»`);
    }
    d.close();
  };
  add("b", "Куди зберегти?");
  for (const name of new Set(["Загальна", ...folders])) add("button", `${name} (${saved.filter(s => (s.folder || "Загальна") === name).length})`).onclick = () => save(name);
  const input = add("input", ""); input.placeholder = "Нова колекція";
  add("button", "Створити й зберегти").onclick = () => input.value.trim() && save(input.value.trim());
  add("button", "Скасувати").onclick = () => d.close();
  d.onclose = () => d.remove();
  document.body.append(d); d.showModal();
}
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
    btn("Зберегти", () => pick(a.href, h3.textContent));
    btn("Сховати сайт", async b => {
      if (blocked.length >= 30) return void (b.textContent = "Список повний (30)");
      await chrome.storage.local.set({ blocked: [...new Set([...blocked, host])] });
      toast("✓ Сайт приховано: " + host);
      // перезавантажуємо видачу без цього сайту, щоб на його місце прийшли інші
      const next = new URL(location.href);
      next.searchParams.set("q", next.searchParams.get("q") + " -site:" + host);
      setTimeout(() => location.replace(next), 800);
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
