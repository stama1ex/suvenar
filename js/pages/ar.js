import { ready } from '../app.js';
import { loadItems } from '../ar/items.js';
import { wasReopened } from '../ar/reopen.js';
import { createArWindow } from '../ar/window.js';
import { AR_ENABLED } from '../config.js';
import { h } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { addSources, playQuietly } from '../lib/video.js';
import { hasAnyWebGL } from '../lib/webgl.js';

await ready;

const main = document.querySelector('#main');
const hasAr = AR_ENABLED && hasAnyWebGL();
main.classList.toggle('is-plain', !hasAr);
if (!hasAr) {
  for (const place of main.querySelectorAll('.ar-start__content > .ar-start__text, .ar-set__text')) place.textContent = t('Site.ar.plain_text');
}

// Кнопки работают сразу: если список сувениров ещё в пути, нажатие его дождётся.
const loading = loadItems().then((items) => ({ items, ar: hasAr ? createArWindow(items) : null }));
for (const button of main.querySelectorAll('[data-open]')) {
  button.addEventListener('click', async () => {
    const { items, ar } = await loading;
    if (button.dataset.open === 'camera') ar.openCamera();
    else ar.openPreview(items[0]);
  });
}

const grid = main.querySelector('.ar-set__grid');
try {
  const { items, ar } = await loading;
  grid.append(...items.map((item) => h('li', {}, card(item, ar))));
  if (ar && wasReopened) ar.openCamera();
  else if (ar) openFromLink(items, ar);
} catch (error) {
  console.error(error);
  grid.replaceWith(h('p', { class: 'page-text ar-set__text', role: 'alert' }, t('ARViewer.error.asset')));
}

/** ar.html?show=m01 сразу открывает просмотр без камеры. */
function openFromLink(items, ar) {
  const address = new URL(location.href);
  const item = items.find(({ id }) => id === address.searchParams.get('show'));
  if (!item) return;
  address.searchParams.delete('show');
  history.replaceState(null, '', address); // после обновления страницы окно само не откроется
  ar.openPreview(item);
}

function card(item, ar) {
  const picture = h('span', { class: 'ar-card__picture' }, h('img', { src: item.thumb, alt: '', loading: 'lazy' }));
  const element = h('button', { type: 'button', class: 'ar-card' },
    picture,
    h('span', {},
      h('span', { class: 'ar-card__name' }, item.name), h('br'),
      h('span', { class: 'ar-card__kind' }, `${item.number} · ${t(`Site.ar.${kindOf(item)}`)}`)));
  const clip = createClip(item, picture);
  element.addEventListener('click', () => (ar ? ar.openPreview(item) : clip.toggle()));
  element.addEventListener('pointerenter', ({ pointerType }) => pointerType === 'mouse' && clip.play());
  element.addEventListener('pointerleave', ({ pointerType }) => pointerType === 'mouse' && clip.stop());
  return element;
}

function kindOf({ video, model, voice }) {
  if (voice) return 'kind_story';
  if (video && model) return 'kind_both';
  return video ? 'kind_video' : 'kind_model';
}

/** Короткий ролик о том, как сувенир оживает. Грузится только перед показом. */
function createClip(item, parent) {
  const video = h('video', { muted: true, loop: true, playsinline: true, preload: 'none', tabindex: -1 });
  video.muted = true; // атрибут действует только в готовой разметке
  video.addEventListener('playing', () => video.classList.add('is-playing'));
  parent.append(video);
  const clip = {
    play() {
      addSources(video, `video/alive/${item.id}`);
      playQuietly(video);
    },
    stop() {
      video.pause();
      video.classList.remove('is-playing');
    },
    toggle: () => (video.paused ? clip.play() : clip.stop()),
  };
  return clip;
}
