import { h } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { productLabel } from './product-cell.js';

/** Брелок, который переворачивается нажатием. Возвращает картинку и кнопки «Лицевая» и «Оборот». */
export function flipPicture(product) {
  const side = (image, className, alt) => h('img', {
    class: `flip__side ${className}`, src: image.src, alt, width: image.w, height: image.h, decoding: 'async',
  });
  const picture = h('button', { type: 'button', class: 'flip', 'aria-label': t('Catalog.flip_side') },
    h('span', { class: 'flip__turn' },
      side(product.image, 'flip__side--front', productLabel(product)),
      side(product.back, 'flip__side--back', '')));

  const thumbs = [
    { image: product.image, label: 'Catalog.side_front', flipped: false },
    { image: product.back, label: 'Catalog.side_back', flipped: true },
  ].map(({ image, label, flipped }) => {
    const button = h('button', { type: 'button', class: 'flip-thumb' },
      h('img', { src: image.thumb, alt: '', width: image.w, height: image.h }),
      t(label));
    button.addEventListener('click', () => turn(flipped));
    return button;
  });

  const turn = (flipped) => {
    picture.classList.toggle('is-flipped', flipped);
    thumbs.forEach((thumb, index) => thumb.setAttribute('aria-pressed', String((index === 1) === flipped)));
  };
  picture.addEventListener('click', () => turn(!picture.classList.contains('is-flipped')));
  turn(false);
  return { picture, thumbs: h('div', { class: 'flip-thumbs' }, thumbs) };
}
