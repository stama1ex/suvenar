// Корзина: сувениры для заявки. Лежит в браузере посетителя: [{ number: 'M01', qty: 2 }].
const KEY = 'suvenar.request';
const MAX_QTY = 999;

const listeners = new Set();
let items = read();

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved.filter(isValid) : [];
  } catch {
    return [];
  }
}

function isValid(item) {
  return typeof item?.number === 'string' && Number.isInteger(item.qty) && item.qty >= 1 && item.qty <= MAX_QTY;
}

function save(next) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // память закрыта — корзина живёт до ухода со страницы
  }
  listeners.forEach((listener) => listener(items));
}

export const getItems = () => items;
export const quantityOf = (number) => items.find((item) => item.number === number)?.qty ?? 0;
export const clampQty = (value) => Math.min(MAX_QTY, Math.max(1, Math.round(Number(value)) || 1));

/** Ставит количество. Ноль убирает сувенир из корзины. */
export function setQuantity(number, qty) {
  if (qty < 1) return save(items.filter((item) => item.number !== number));
  const entry = { number, qty: clampQty(qty) };
  const known = items.some((item) => item.number === number);
  return save(known ? items.map((item) => (item.number === number ? entry : item)) : [...items, entry]);
}

export const addItem = (number, qty) => setQuantity(number, quantityOf(number) + qty);
export const clearItems = () => save([]);

/** Убирает артикулы, которых больше нет в каталоге. */
export function keepKnown(products) {
  const numbers = new Set(products.map((product) => product.number));
  const known = items.filter((item) => numbers.has(item.number));
  if (known.length !== items.length) save(known);
}

/** Вызывает listener сразу и при каждом изменении, в том числе из соседней вкладки. */
export function watchItems(listener) {
  listeners.add(listener);
  listener(items);
}

window.addEventListener('storage', ({ key }) => {
  if (key !== KEY && key !== null) return;
  items = read();
  listeners.forEach((listener) => listener(items));
});
