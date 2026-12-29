// Блок YouTube-канала в подвале. Видео спрятано в контуре знака «play», при подходе он раскрывается, как дверь.
import { CONTACTS } from '../config.js';
import { h, icon, outerLink } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { addSources, playQuietly, watchVisible } from '../lib/video.js';

const FILM = { address: 'https://www.youtube.com/watch?v=rKH_13XkzWY', title: 'This Magnet Is a Door', length: '1:07' };
const OPEN_AT = 0.55; // дверь открывается, когда видна эта доля блока

export function channelBlock() {
  const video = h('video', { muted: true, loop: true, playsinline: true, preload: 'none', tabindex: '-1', 'aria-hidden': 'true' });
  video.muted = true; // атрибут у созданного скриптом элемента звук не выключает
  const door = outerLink(FILM.address, {
    class: 'channel__door',
    'aria-label': t('Footer.channel_watch', { title: FILM.title }),
  },
  h('span', { class: 'channel__view' },
    h('img', { src: 'img/channel/door-loop.webp', alt: '', width: 960, height: 540, loading: 'lazy', decoding: 'async' }),
    video),
  h('span', { class: 'channel__eye' }),
  h('span', { class: 'channel__play' }, icon('play')));

  return h('section', { class: 'channel', 'aria-labelledby': 'channel-title' },
    h('div', { class: 'channel__copy' },
      h('h2', { id: 'channel-title', class: 'site-footer__heading' }, t('Footer.channel')),
      outerLink(CONTACTS.youtube, { class: 'poster-link channel__name' }, '@suvenar_com'),
      h('p', { class: 'channel__text' }, t('Footer.channel_text')),
      outerLink(`${CONTACTS.youtube}?sub_confirmation=1`, { class: 'text-link' }, t('Footer.channel_subscribe'))),
    h('div', { class: 'channel__film' },
      door,
      h('div', { class: 'channel__caption' },
        h('p', {}, h('b', { lang: 'en' }, FILM.title), ' ', h('span', { class: 'tabular' }, FILM.length)),
        pauseButton(video, door))));
}

function pauseButton(video, door) {
  let paused = reducedMotion() || savesData();
  let visible = false;
  const button = h('button', { type: 'button', class: 'icon-button' });

  const update = () => {
    button.replaceChildren(icon(paused ? 'play' : 'pause'));
    button.setAttribute('aria-label', t(paused ? 'Footer.channel_play' : 'Footer.channel_pause'));
    if (visible && !paused) playQuietly(video);
    else video.pause();
  };
  const load = () => addSources(video, 'video/channel/door-loop', ['.webm', '.hevc.mp4', '.mp4']);

  button.addEventListener('click', () => {
    paused = !paused;
    load();
    update();
  });
  watchVisible(door, (near) => {
    if (near && !paused) load();
  }, '60% 0px');
  watchVisible(door, (onScreen) => {
    visible = onScreen;
    update();
  });
  if (!reducedMotion()) openWhenSeen(door);
  update();
  return button;
}

function openWhenSeen(door) {
  const observer = new IntersectionObserver((entries) => {
    const entry = entries.at(-1); // записей бывает несколько, верна последняя
    if (entry.intersectionRatio < OPEN_AT) return;
    door.classList.remove('is-closed');
    observer.disconnect();
  }, { threshold: OPEN_AT });
  door.classList.add('is-closed');
  observer.observe(door);
}
