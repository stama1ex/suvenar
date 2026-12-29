import { SECTIONS } from '../config.js';

const cache = new Map();

/** Читает JSON из папки data. Каждый файл загружается один раз за страницу. */
function load(name) {
  if (!cache.has(name)) {
    const request = fetch(new URL(`../../data/${name}.json`, import.meta.url)).then((response) => {
      if (!response.ok) throw new Error(`data/${name}.json: ${response.status}`);
      return response.json();
    });
    request.catch(() => cache.delete(name)); // после ошибки можно попробовать снова
    cache.set(name, request);
  }
  return cache.get(name);
}

export const loadProducts = () => load('products');
export const loadShops = () => load('shops');
export const loadShowcase = () => load('showcase');
export const loadAr = () => load('ar');

/** Сколько моделей в каждом разделе: { magnets: 85, … }. */
export async function loadCounts() {
  const { items } = await loadProducts();
  return Object.fromEntries(SECTIONS.map(({ type }) => [type, items.filter((item) => item.section === type).length]));
}
