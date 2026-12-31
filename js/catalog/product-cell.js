import { h, icon } from '../lib/dom.js';
import { pick, t } from '../lib/i18n.js';
import { quantityOf } from '../lib/store.js';

export const productLabel = (product) => `${product.number} ${pick(product.name)}`;
export const productLink = (number) => `product.html?id=${encodeURIComponent(number)}`;

/** Клетка сетки. Если передан onOpen, обычное нажатие открывает окно вместо страницы товара. */
export function productCell(product, onOpen) {
  const link = h('a', {
    class: 'product-cell__link',
    href: productLink(product.number),
    'aria-label': productLabel(product),
  });
  if (onOpen) {
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return; // открывают в новой вкладке
      event.preventDefault();
      onOpen(product);
    });
  }
  return h('li', { class: 'product-cell', dataset: { number: product.number } },
    link,
    h('span', { class: 'product-cell__number tabular' }, product.number),
    h('span', { class: 'product-cell__quantity tabular', hidden: true }),
    h('div', { class: 'product-cell__art' }, product.back ? bothSides(product) : photo(product.image, 'product-cell__photo')),
    h('p', { class: 'product-cell__name' }, pick(product.name)));
}

const photo = ({ thumb, w, h: height }, className) => h('img', {
  class: className,
  src: thumb,
  alt: '',
  width: w,
  height,
  loading: 'lazy',
  decoding: 'async',
});

/** Большое фото. Сначала на его месте миниатюра: она легче и появляется раньше. */
export function largePhoto(product, className) {
  const { src, thumb, w, h: height } = product.image;
  const image = h('img', { class: className, src: thumb, alt: productLabel(product), width: w, height, fetchpriority: 'high' });
  image.addEventListener('load', async () => {
    try {
      await h('img', { src }).decode();
      image.src = src;
    } catch {
      // большое фото не загрузилось — остаётся миниатюра
    }
  }, { once: true });
  return image;
}

/** У брелока видны сразу обе стороны, как у настоящего на кольце. */
const bothSides = ({ image, back }) => h('div', { class: 'product-sides' },
  photo(back, 'product-sides__back'),
  photo(image, 'product-sides__front'));

/** Показывает на клетках, сколько штук уже в корзине. */
export function showQuantities(grid) {
  for (const cell of grid.querySelectorAll('.product-cell')) {
    const quantity = quantityOf(cell.dataset.number);
    const badge = cell.querySelector('.product-cell__quantity');
    cell.classList.toggle('is-listed', quantity > 0);
    badge.hidden = quantity === 0;
    badge.title = t('Site.product.in_list', { qty: quantity });
    badge.replaceChildren(icon('check'), String(quantity));
  }
}

/** Пятно света следует за мышью внутри клетки. */
export function followPointer(grid) {
  grid.addEventListener('pointermove', ({ target, clientX, clientY, pointerType }) => {
    const cell = target.closest('.product-cell');
    if (!cell || pointerType !== 'mouse') return;
    const box = cell.getBoundingClientRect();
    cell.style.setProperty('--spot-x', `${clientX - box.left}px`);
    cell.style.setProperty('--spot-y', `${clientY - box.top}px`);
  });
}
