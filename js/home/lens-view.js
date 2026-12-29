// Из чего сделан телефон-линза и как он рисуется. Движение считает lens.js.
import { h } from '../lib/dom.js';
import { addSources } from '../lib/video.js';
import { sceneImage, thingElement } from './scene.js';

export const TALL = 2; // экран телефона вдвое выше своей ширины
export const BEZEL = 0.04; // рамка вокруг экрана, в долях ширины экрана
const LOOP_FROM = 2.2; // секунда ролика, с которой повторяется петля: сувенир уже ожил

export function createLensView() {
  const world = h('ul', { class: 'lens__world' });
  const clips = h('div', { class: 'lens__clips' });
  const marks = h('span', { class: 'lens__marks' }, h('i'), h('i'), h('i'), h('i'));
  const link = h('a', { class: 'lens__link', tabindex: '-1', draggable: 'false' });
  const body = h('div', { class: 'lens', 'aria-hidden': 'true' },
    h('div', { class: 'lens__screen' }, world, clips, marks, link));
  return { body, world, clips, marks, link };
}

/** Те же фотографии ещё раз, внутри экрана: линза показывает то, что под ней. */
export function copyScene(world, scene, products) {
  const copies = scene.alive.map((item) => thingElement(item, 'thing--alive', sceneImage(products.get(item.number))));
  const dim = (scene.dim ?? []).map((item) => thingElement(item, 'thing--dim', sceneImage(products.get(item.number))));
  world.replaceChildren(...dim, ...copies);
  return copies;
}

/** Ролик оживления. Если движение или трафик надо беречь, вместо него снимок. */
export function clipElement(name, still) {
  if (still) return h('img', { src: `img/alive/${name}.webp`, alt: '' });
  const video = h('video', { muted: true, playsinline: true, preload: 'auto', disablepictureinpicture: true });
  video.muted = true;
  addSources(video, `video/alive/${name}`);
  video.addEventListener('ended', () => {
    video.currentTime = LOOP_FROM;
    video.play().catch(() => {});
  });
  return video;
}
