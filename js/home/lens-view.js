// Из чего сделан телефон-линза. Движение считает lens.js, ролики показывает lens-clips.js.
import { h } from '../lib/dom.js';
import { sceneImage, thingElement } from './scene.js';

export const TALL = 2; // экран телефона вдвое выше своей ширины
export const BEZEL = 0.04; // рамка вокруг экрана, в долях ширины экрана

export function createLensView() {
  const world = h('ul', { class: 'lens__world' });
  const films = h('div', { class: 'lens__clips' });
  const marks = h('span', { class: 'lens__marks' }, h('i'), h('i'), h('i'), h('i'));
  const link = h('a', { class: 'lens__link', tabindex: '-1', draggable: 'false' });
  const body = h('div', { class: 'lens is-off', 'aria-hidden': 'true' },
    h('div', { class: 'lens__screen' }, world, films, marks, link));
  return { body, world, films, marks, link };
}

/** Те же фотографии ещё раз, внутри экрана: линза показывает то, что под ней. */
export function copyScene(world, scene, products) {
  const copies = scene.alive.map((item) => thingElement(item, 'thing--alive', sceneImage(products.get(item.number))));
  const dim = (scene.dim ?? []).map((item) => thingElement(item, 'thing--dim', sceneImage(products.get(item.number))));
  world.replaceChildren(...dim, ...copies);
  return copies;
}
