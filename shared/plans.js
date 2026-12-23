// Категорії користувачів і їхні ліміти. Цифри міняти тут.
export const PLANS = {
  developer: { name: "Розробник", daily: Infinity, saved: Infinity },
  premium:   { name: "Преміум",   daily: 100,      saved: 500 },
  free:      { name: "Безкоштовний", daily: 15,    saved: 25 },
};

// Тут пізніше буде запит до сервісу оплати. Поки що ніхто не платив.
async function isPaid() {
  return false;
}

export async function getPlan() {
  if ((await chrome.management.getSelf()).installType === "development") {
    // розробник може тимчасово "стати" іншим користувачем для тестів
    const { testPlan } = await chrome.storage.local.get("testPlan");
    return PLANS[testPlan] || PLANS.developer;
  }
  return (await isPaid()) ? PLANS.premium : PLANS.free;
}
