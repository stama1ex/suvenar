import { loadAr, loadProducts } from '../lib/data.js';
import { pick } from '../lib/i18n.js';

/** Десять сувениров для AR вместе с названиями и снимками из каталога. */
export async function loadItems() {
  const [items, { items: products }] = await Promise.all([loadAr(), loadProducts()]);
  return items.map((item) => {
    const { name, image } = products.find(({ number }) => number === item.number);
    return { ...item, name: pick(name), photo: image.src, thumb: image.thumb };
  });
}
