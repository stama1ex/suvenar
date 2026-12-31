// Сцена «Услуг»: картинка лежит на столе, над ней телефон, и в его экране она ожила.
// Разметка сцены уже есть в HTML. Снимок и ролик сняты с одной точки, поэтому совпадают до пикселя.
import { h, icon } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { addSources, watchVisible } from '../lib/video.js';
import { createPhone } from './phone.js';

// reach — насколько телефон отходит от своего места; from — секунда ролика, с которой снят живой стоп-кадр.
const SCENES = {
  drawing: { reach: { x: 0.105, y: 0.03 }, from: 136 / 30 },
  invite: { reach: { x: 0.13, y: 0.03 }, from: 160 / 30 },
  card: { reach: { x: 0.13, y: 0.03 }, from: 171 / 30 },
};

/** Без ролика: телефон стоит на месте и идёт только за мышью или пальцем. */
export function startStillScene(element) {
  return createPhone(element, SCENES[element.dataset.scene].reach);
}

/** С роликом, кнопкой паузы и подсказкой рядом с ней. */
export function startScene(element, hint = '') {
  const name = element.dataset.scene;
  const phone = startStillScene(element);
  const video = createClip(element, SCENES[name].from);
  const button = h('button', { type: 'button', class: 'alive__button' });
  let paused = reducedMotion() || savesData();
  let visible = false;

  const load = () => addSources(video, `video/services/${name}`);
  function update() {
    button.replaceChildren(icon(paused ? 'play' : 'pause'));
    button.setAttribute('aria-label', t(paused ? 'Services.play' : 'Services.pause'));
    const runs = visible && !paused;
    phone.walk(runs);
    if (!runs) {
      video.pause();
      return;
    }
    load();
    video.play().catch(({ name: reason }) => {
      if (reason !== 'NotAllowedError') return;
      paused = true; // айфон бережёт заряд и без нажатия видео не пускает: остаётся стоп-кадр
      update();
    });
  }

  button.addEventListener('click', () => {
    paused = !paused;
    update();
  });
  watchVisible(element, (near) => {
    if (near && !paused) load();
  }, '40% 0px');
  watchVisible(element, (onScreen) => {
    visible = onScreen;
    update();
  });
  element.append(h('div', { class: 'alive__control' }, button, hint && h('span', {}, hint)));
  update();
}

/** Ролик ложится поверх стоп-кадра. Виден он только с той же секунды, поэтому подмена незаметна. */
function createClip(element, from) {
  const video = h('video', { class: 'alive__clip', loop: true, playsinline: true, preload: 'none', disablepictureinpicture: true, tabindex: -1 });
  video.muted = true;
  video.addEventListener('loadedmetadata', () => { video.currentTime = from; });
  const reveal = () => {
    if (video.seeking || video.currentTime < from) return;
    video.classList.add('is-live');
    video.removeEventListener('timeupdate', reveal);
  };
  video.addEventListener('timeupdate', reveal);
  element.querySelector('.alive__screen > .alive__world').append(video);
  return video;
}
