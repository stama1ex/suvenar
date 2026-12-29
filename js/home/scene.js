// Сцены раздела «Что мы делаем»: где какой сувенир стоит. Числа лежат в data/showcase.json.
import { catalogLink } from '../config.js';
import { h } from '../lib/dom.js';
import { productLabel, productLink } from '../catalog/product-cell.js';

/** Место сувенира: центр в процентах сцены, ширина в ширинах экрана телефона-линзы. */
export function thingElement({ at, atPhone, fit, fitPhone = fit, ratio }, className, ...children) {
  return h('li', {
    class: `thing ${className}${atPhone ? '' : ' thing--wide-only'}`,
    style: {
      '--x': at[0], '--y': at[1], '--phone-x': atPhone?.[0], '--phone-y': atPhone?.[1],
      '--fit': fit, '--fit-phone': fitPhone, '--ratio': ratio,
    },
  }, ...children);
}

export function sceneImage(product, alt = '') {
  const { thumb, w, h: height } = product.image;
  return h('img', { src: thumb, alt, width: w, height, loading: 'lazy', decoding: 'async', draggable: 'false' });
}

/** Одна сцена: либо сувениры для линзы, либо слои брелоков и статуэтки. */
export function sceneElement(type, name, scene, products) {
  const items = scene.layers ? layers(type, name, scene) : [
    ...(scene.dim ?? []).map((item) => thingElement(item, 'thing--dim', sceneImage(products.get(item.number)))),
    ...scene.alive.map((item, index) => {
      const product = products.get(item.number);
      return thingElement(item, 'thing--alive',
        h('a', { href: productLink(product.number), draggable: 'false', style: { '--i': index } }, sceneImage(product, productLabel(product))));
    }),
  ];
  return h('ul', { class: `scene scene--${type}`, 'aria-label': name }, items);
}

function layers(type, name, { ratio, box = [0, 0, 100, 100], photo, layers: list }) {
  const place = ([x, y, width, height]) => ({ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` });
  const pictures = list.map((layer, index) => h('a', {
    class: 'layer',
    href: catalogLink(type) + (layer.number ? `&item=${layer.number}` : ''),
    draggable: 'false',
    style: { ...place(layer.box), '--depth': layer.depth, '--drift': layer.drift ?? 0, '--i': index },
  }, h('img', { src: layer.image, alt: `${name} ${layer.number ?? ''}`.trim(), loading: 'lazy', draggable: 'false' })));
  return [h('li', { class: `layers${photo ? ' layers--photo' : ''}`, style: place(box) }, h('div', { style: { '--ratio': ratio } }, pictures))];
}
