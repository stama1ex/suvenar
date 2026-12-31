import { LANGUAGES, SECTIONS } from '../config.js';
import { loadAr, loadProducts, loadShops } from './data.js';

// Числа считаем по данным, чтобы они не устарели вместе с каталогом. Ключ — то, что стоит в data-count.
const TOTALS = {
  models: async () => (await loadProducts()).items.length,
  sections: () => SECTIONS.length,
  shops: async () => {
    const { shops, librarius } = await loadShops();
    return shops.length + librarius.length;
  },
  cities: async () => Object.keys((await loadShops()).cities).length,
  alive: async () => (await loadAr()).length,
  languages: () => Object.keys(LANGUAGES).length,
};

/** Вписывает числа во все элементы с data-count. Файл не загрузился — остаётся число из HTML. */
export function showTotals() {
  for (const element of document.querySelectorAll('[data-count]')) {
    Promise.resolve(TOTALS[element.dataset.count]()).then((total) => { element.textContent = total; }, () => {});
  }
}
