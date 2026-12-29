// Окно товара в каталоге. Оно одно на страницу: при переходе к соседу меняется содержимое.
import { closeButton, prepareDialog } from '../lib/dialog.js';
import { h } from '../lib/dom.js';
import { pick, t } from '../lib/i18n.js';
import { reducedMotion } from '../lib/motion.js';
import { addToList } from './add-to-list.js';
import { flipPicture } from './flip.js';
import { productLabel, productLink } from './product-cell.js';

const SWIPE = 60; // пикселей в сторону, чтобы перейти к соседнему сувениру

/** onStep(1 | -1) просит показать следующий или предыдущий товар. */
export function createProductWindow(onStep) {
  const content = h('div', { class: 'dialog__scroll product-window__grid' });
  const dialog = h('dialog', {
    class: 'window product-window', 'aria-labelledby': 'product-title', autofocus: true, tabindex: '-1',
  }, content);
  dialog.append(closeButton(dialog));
  prepareDialog(dialog, { swipe: 'down' });
  listenForSteps(dialog, onStep);
  document.body.append(dialog);

  const show = (product, groupName, direction = 0) => {
    if (content.contains(document.activeElement)) dialog.focus(); // ссылка под фокусом сейчас исчезнет
    content.replaceChildren(...windowContent(product, groupName));
    content.scrollTop = 0;
    if (direction && !reducedMotion()) {
      content.animate([{ opacity: 0, translate: `${direction * 4}rem 0` }, {}], { duration: 260, easing: 'ease-out' });
    }
  };
  return { dialog, show };
}

function windowContent(product, groupName) {
  const { picture, thumbs } = product.back ? flipPicture(product) : { picture: tiltPicture(product) };
  return [
    h('div', { class: 'product-window__head' },
      h('h2', { id: 'product-title' },
        h('span', { class: 'visually-hidden' }, `${t('Catalog.article')} `),
        h('span', { class: 'headline product-window__number tabular' }, product.number),
        h('span', { class: 'product-window__name' }, pick(product.name))),
      h('p', { class: 'muted' }, t('ProductPage.collection', { name: groupName })),
      h('a', { class: 'text-link', href: productLink(product.number) }, t('Catalog.product_page'))),
    h('div', { class: 'product-window__art' }, picture),
    h('div', { class: 'product-window__body' },
      thumbs,
      h('div', { class: 'product-window__block' }, addToList(product)),
      h('div', { class: 'product-window__block' },
        h('h3', {}, t('Catalog.buy_title')),
        h('p', { class: 'muted product-window__hint' }, t('Catalog.buy_text')),
        h('a', { class: 'text-link', href: 'where-to-buy.html' }, t('Catalog.buy_cta')))),
  ];
}

/** Фото слегка наклоняется вслед за мышью. */
function tiltPicture(product) {
  const { src, thumb, w, h: height } = product.image;
  // Пока грузится большое фото, видна миниатюра из сетки.
  const image = h('img', {
    class: 'product-window__photo', src, alt: productLabel(product), width: w, height,
    style: { 'background-image': `url("${thumb}")` },
  });
  image.addEventListener('load', () => image.style.removeProperty('background-image'));
  const frame = h('div', { class: 'product-window__tilt' }, image);
  frame.addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
    if (pointerType !== 'mouse' || reducedMotion()) return;
    const box = frame.getBoundingClientRect();
    const x = (clientX - box.left) / box.width - 0.5;
    const y = (clientY - box.top) / box.height - 0.5;
    image.style.transform = `perspective(1000px) rotateX(${-y * 24}deg) rotateY(${x * 24}deg) scale(1.05)`;
  });
  frame.addEventListener('pointerleave', () => image.style.removeProperty('transform'));
  return frame;
}

/** Стрелки на клавиатуре и свайп вбок листают товары. */
function listenForSteps(dialog, onStep) {
  dialog.addEventListener('keydown', ({ key, target }) => {
    if (target.matches('input')) return;
    if (key === 'ArrowRight') onStep(1);
    if (key === 'ArrowLeft') onStep(-1);
  });
  let start = null;
  dialog.addEventListener('touchstart', ({ touches }) => {
    start = touches.length === 1 ? touches[0] : null;
  }, { passive: true });
  dialog.addEventListener('touchend', ({ changedTouches: [end] }) => {
    if (!start) return;
    const x = end.clientX - start.clientX;
    const y = end.clientY - start.clientY;
    if (Math.abs(x) > SWIPE && Math.abs(x) > 2 * Math.abs(y)) onStep(x < 0 ? 1 : -1);
    start = null;
  });
}
