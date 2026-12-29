// «Suvenar на экране телефона»: кнопка установки там, где браузер её даёт, и шаги для остальных.
import { h, icon } from '../lib/dom.js';
import { emValue, wordEm } from '../lib/headline.js';
import { t } from '../lib/i18n.js';

const TILES = 8;
const OUR_TILE = 5;

let offer = null; // событие браузера, через которое можно предложить установку
let section = null;

addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  offer = event;
  if (section) render(false);
});
addEventListener('appinstalled', () => {
  if (section) render(true);
});

export function startInstall(element) {
  if (!isPhone() || isInstalled()) return;
  section = element;
  section.hidden = false;
  render(false);
}

function isIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // новый iPad называет себя Mac
}

function isPhone() {
  return isIos() || /Android/.test(navigator.userAgent);
}

function isInstalled() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function render(done) {
  const title = t(done ? 'HomePage.install_done_title' : 'HomePage.install_title');
  section.replaceChildren(h('div', { class: 'container install reveal' },
    h('div', { class: 'install__text' },
      h('h2', { class: 'headline install__title', style: { '--word-em': emValue(wordEm(title)) } }, title),
      h('p', { class: 'page-text' }, t(done ? 'HomePage.install_done_text' : 'Site.home.install'))),
    phoneScreen(done),
    !done && (offer ? installButton() : steps())));
}

function phoneScreen(done) {
  const tiles = Array.from({ length: TILES }, (_, index) => (index === OUR_TILE
    ? h('span', { class: `install__app${done ? ' is-done' : ''}` },
      h('img', { src: 'img/icons/app.webp', alt: '', width: 180, height: 180, loading: 'lazy' }), 'Suvenar')
    : h('span', { class: 'install__tile' })));
  return h('div', { class: 'install__screen', 'aria-hidden': 'true' }, tiles);
}

function installButton() {
  const install = async () => {
    offer.prompt();
    const { outcome } = await offer.userChoice;
    offer = null; // браузер разрешает показать окно один раз
    render(outcome === 'accepted');
  };
  return h('div', { class: 'install__actions' },
    h('button', { type: 'button', class: 'button', onClick: install }, t('HomePage.install_cta')),
    h('p', { class: 'muted' }, t('HomePage.install_cta_note')));
}

function steps() {
  const icons = isIos() ? ['share', 'square-plus', 'check'] : ['more', 'square-plus', 'check'];
  const system = isIos() ? 'ios' : 'android';
  return h('ol', { class: 'install__actions install__steps' }, icons.map((name, index) => h('li', {},
    h('span', {}, t(`HomePage.install_${system}_${index + 1}`)),
    icon(name))));
}
