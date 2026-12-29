// «Что мы делаем»: слева разделы каталога, справа сцена выбранного раздела.
import { SECTIONS, catalogLink } from '../config.js';
import { loadCounts, loadProducts, loadShowcase } from '../lib/data.js';
import { h, icon } from '../lib/dom.js';
import { emValue, lineEm } from '../lib/headline.js';
import { t } from '../lib/i18n.js';
import { reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { watchVisible } from '../lib/video.js';
import { productLabel } from '../catalog/product-cell.js';
import { Lens } from './lens.js';
import { controlLens } from './lens-pointer.js';
import { sceneElement } from './scene.js';

const TOUR_STEP = 2600; // мс у раздела без линзы, пока никто ничего не трогал
// Где переносить длинные названия на маленьких плитках.
const BREAKS = ['Schlüssel|anhänger', 'Anahtar|lıklar', 'Kart|postallar', 'Heykel|cikler'];

export async function startShowcase(root) {
  const [counts, { items }, scenes] = await Promise.all([loadCounts(), loadProducts(), loadShowcase()]);
  const products = new Map(items.map((item) => [item.number, item]));
  const names = Object.fromEntries(SECTIONS.map(({ type, key }) => [type, t(`Categories.${key}.name`)]));
  const order = SECTIONS.map(({ type }) => type); // первый открыт, остальные стоят плитками
  const still = reducedMotion() || savesData();

  const now = h('div', { class: 'make__now' });
  const tiles = h('ul', { class: 'make__tiles' });
  const stage = h('div', { class: 'make__stage' }, order.map((type) => sceneElement(type, names[type], scenes[type], products)));
  const caption = h('span', { class: 'make__caption' });
  const hint = h('span', { class: 'make__hint' }, t('HomePage.lens_hint'));
  const pause = h('button', { type: 'button', class: 'icon-button' });
  const status = h('p', { class: 'visually-hidden', role: 'status' });

  root.replaceChildren(
    h('div', { class: 'make__pick' }, now, tiles, status, h('p', { class: 'make__soon' }, soonLine())),
    h('div', {}, stage, h('div', { class: 'make__foot' }, h('p', { 'aria-hidden': 'true' }, caption, ' ', hint), pause)),
  );
  root.style.setProperty('--word-em', emValue(Math.max(...Object.values(names).map(lineEm))));
  root.style.setProperty('--label-em', emValue(Math.max(...Object.values(names).map(tileEm))));

  let visible = false;
  let paused = false;
  let touched = false;
  let tourTimer = 0;
  let toured = 0;
  const lens = new Lens(stage, {
    onFind(index) {
      const item = index !== null && scenes[order[0]].alive[index];
      caption.textContent = item ? productLabel(products.get(item.number)) : '';
    },
    onShown: nextInTour,
  });
  controlLens(lens, stage);

  function show(type) {
    const place = order.indexOf(type);
    [order[0], order[place]] = [order[place], order[0]];
    now.replaceChildren(sectionTitle(type, names[type], counts[type]));
    tiles.replaceChildren(...order.slice(1).map((other) => tile(other, names[other], () => {
      touched = true;
      show(other);
      status.textContent = names[other];
      now.querySelector('a').focus({ preventScroll: true });
    })));
    for (const scene of stage.querySelectorAll('.scene')) scene.hidden = !scene.classList.contains(`scene--${type}`);

    const alive = scenes[type].alive;
    if (alive) lens.open(scenes[type], products, [...stage.querySelectorAll('.scene:not([hidden]) .thing--alive')]);
    else lens.close();
    stage.parentElement.classList.toggle('has-lens', Boolean(alive));
    play();
  }

  function play() {
    pause.replaceChildren(icon(paused ? 'play' : 'pause'));
    pause.setAttribute('aria-label', t(paused ? 'HomePage.lens_play' : 'HomePage.lens_pause'));
    lens.setPlaying(visible, paused);
    clearTimeout(tourTimer);
    if (visible && !scenes[order[0]].alive) tourTimer = setTimeout(nextInTour, TOUR_STEP);
  }

  /** Один раз показывает все разделы по очереди. Любое касание останавливает показ. */
  function nextInTour() {
    if (touched || paused || still || toured >= SECTIONS.length) return false;
    toured += 1;
    show(SECTIONS[toured % SECTIONS.length].type);
    return true;
  }

  const touch = () => { touched = true; };
  root.addEventListener('pointerdown', touch);
  root.addEventListener('focusin', touch);
  root.addEventListener('pointerenter', ({ pointerType }) => pointerType === 'mouse' && touch());
  stage.addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
    hint.hidden = Boolean(lens.touched); // подсказка своё дело сделала
    if (pointerType !== 'mouse' || still) return; // брелоки чуть отстают от мыши, каждый по-своему
    stage.style.setProperty('--mouse-x', (clientX / innerWidth) * 2 - 1);
    stage.style.setProperty('--mouse-y', (clientY / innerHeight) * 2 - 1);
  });
  pause.addEventListener('click', () => {
    paused = !paused;
    play();
  });
  watchVisible(stage, (onScreen) => {
    visible = onScreen;
    play();
  }, '-15% 0px');

  show(order[0]);
}

function sectionTitle(type, name, count) {
  return h('div', { class: 'make__section' },
    h('h3', { class: 'headline make__name' }, h('span', { class: 'finder' }, name, h('i'), h('i'), h('i'), h('i'))),
    h('p', { class: 'make__go' },
      h('a', { class: 'button', href: catalogLink(type), 'aria-label': `${name}: ${t('HomePage.category_go')}` },
        t('HomePage.category_go'), icon('arrow-right')),
      h('span', { class: 'tabular' }, t('Header.models_count', { count }))));
}

function tile(type, name, onClick) {
  const { cover } = SECTIONS.find((section) => section.type === type);
  return h('li', {}, h('button', { type: 'button', class: `make-tile make-tile--${type}`, onClick },
    h('span', { class: 'headline make-tile__name' }, withBreak(name)),
    h('img', { src: cover, alt: '', loading: 'lazy' })));
}

function withBreak(name) {
  const found = BREAKS.find((word) => word.replace('|', '') === name);
  return found ? found.replace('|', '\u00AD') : name;
}

/** Ширина самой длинной части названия, если его можно перенести. */
function tileEm(name) {
  const parts = withBreak(name).split('\u00AD');
  return Math.max(...parts.map((part, index) => lineEm(index < parts.length - 1 ? `${part}-` : part)));
}

const soonLine = () => `${t('Categories.ball.name')} — ${t('Site.soon')}`;
