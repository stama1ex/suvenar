import { h, icon } from '../lib/dom.js';
import { hapticTap } from '../lib/haptics.js';
import { t } from '../lib/i18n.js';
import { addItem, clampQty, quantityOf } from '../lib/store.js';

/** Поле количества с кнопками «меньше» и «больше». onChange получает число от 1 до 999. */
export function quantityField(value, onChange) {
  const input = h('input', {
    class: 'quantity__input tabular',
    type: 'number',
    inputmode: 'numeric',
    min: 1,
    max: 999,
    value,
    'aria-label': t('Catalog.qty_label'),
  });
  const change = (next) => {
    input.value = clampQty(next);
    onChange(Number(input.value));
  };
  const step = (iconName, label, delta) => hapticTap(h('button', {
    type: 'button',
    class: 'quantity__step',
    'aria-label': t(label),
    onclick: () => change(Number(input.value) + delta),
  }, icon(iconName)));

  input.addEventListener('change', () => change(input.value));
  return h('div', { class: 'quantity' },
    step('minus', 'Catalog.qty_decrease', -1),
    input,
    step('plus', 'Catalog.qty_increase', 1));
}

/** Количество, кнопка «Добавить в корзину» и строка о том, сколько уже добавлено. */
export function addToCart(product) {
  let quantity = 1;
  const label = h('span');
  const button = hapticTap(h('button', { type: 'button', class: 'button add-to-cart__button' }, label));
  const status = h('p', { class: 'add-to-cart__status', role: 'status' });

  const update = () => {
    const listed = quantityOf(product.number);
    label.textContent = t(listed ? 'Site.product.add_more' : 'Site.product.add');
    status.replaceChildren(...(listed ? [
      icon('check'),
      h('span', {}, t('Site.product.in_list', { qty: listed })),
      h('a', { class: 'text-link', href: 'request.html' }, t('Site.product.open_list')),
    ] : []));
  };

  button.addEventListener('click', () => {
    addItem(product.number, quantity);
    update();
  });
  update();
  return h('div', { class: 'add-to-cart' },
    quantityField(quantity, (value) => { quantity = value; }),
    button,
    status);
}
