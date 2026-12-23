const EN = {
  "Пошук":"Search","Колекції":"Collections","Історія":"History","Приховані сайти":"Hidden sites","Словник синонімів":"Synonyms","Налаштування":"Settings",
  "Шукати":"Search","Що шукаємо?":"What are you looking for?","Фільтри":"Filters","Готовий запит":"Final query","Тут з’явиться запит, його можна виправити":"Your query appears here, you can edit it",
  "Будь-що":"Anything","Пояснення":"Explanations","Креслення та схеми":"Drawings and diagrams","Стандарти":"Standards","Підручники й курсові":"Textbooks and coursework","Відео":"Video","Зображення":"Images",
  "Усі сайти":"All sites","Навчання":"Study","Техніка":"Engineering","Наука":"Science","Будь-який формат":"Any format","За весь час":"Any time","Тиждень":"Week","Місяць":"Month","Рік":"Year",
  "Лише ці сайти: kpi.ua, uz.gov.ua":"Only these sites: kpi.ua, uz.gov.ua","Виключити слова":"Exclude words","Точний збіг (без синонімів)":"Exact match (no synonyms)",
  "Без сторінок зі словами «купити», «ціна»":"No pages with “buy” or “price” words","Без великих магазинів (Rozetka, Prom, OLX…)":"No big stores (Rozetka, Prom, OLX…)",
  "Нова колекція, напр. Навчання":"New collection, e.g. Study","Очистити історію":"Clear history","Очистити словник":"Clear synonyms",
  "Сайти, які ви не хочете бачити. Додаються кнопкою «Сховати сайт» на вкладці All у Google.":"Sites you don’t want to see. Add them with the hide button on Google’s All tab.",
  "Щоб знаходити сторінки, де те саме названо інакше. Один рядок на групу, через кому.":"Finds pages that name the same thing differently. One group per line, comma-separated.",
  "авто, автомобіль, машина":"car, auto, automobile","Тема":"Theme","Як у браузері":"Same as browser","Світла":"Light","Темна":"Dark","Мова":"Language"
};
export const { lang = "uk" } = await chrome.storage.local.get("lang");
export const L = (uk, en) => lang === "en" ? en : uk;
export function translatePage() {
  if (lang !== "en") return;
  document.documentElement.lang = "en";
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) { const k = n.textContent.trim(); if (EN[k]) n.textContent = n.textContent.replace(k, EN[k]); }
  for (const el of document.querySelectorAll("[placeholder],[title]"))
    for (const a of ["placeholder", "title"]) { const v = EN[el.getAttribute(a)]; if (v) el.setAttribute(a, v); }
}
