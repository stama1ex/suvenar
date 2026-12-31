// «Что мы делаем»: слева разделы каталога, справа сцена выбранного раздела.
import { SECTIONS } from '../config.js';
import { loadCounts, loadProducts, loadShowcase } from '../lib/data.js';
import { h, icon } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { watchVisible } from '../lib/video.js';
import { productLabel } from '../catalog/product-cell.js';
import { whenPrismAllowed } from '../prism/canvas.js';
import { Lens } from './lens.js';
import { controlLens } from './lens-pointer.js';
import { sceneElement } from './scene.js';
import { sectionList } from './sections.js';

const TOUR_STEP = 2600; // мс у раздела без линзы, пока никто ничего не трогал

export async function startShowcase(root) {
  const [counts, { items }, layouts] = await Promise.all([loadCounts(), loadProducts(), loadShowcase()]);
  const products = new Map(items.map((item) => [item.number, item]));
  const sections = SECTIONS.map(({ type, key }) => ({ type, name: t(`Categories.${key}.name`), count: counts[type] }));
  const types = sections.map(({ type }) => type);
  const still = reducedMotion() || savesData();

  const list = sectionList(sections, show);
  const scenes = Object.fromEntries(sections.map(({ type, name }) => [type, sceneElement(type, name, layouts[type], products)]));
  const stage = h('div', { class: 'make__stage' }, Object.values(scenes));
  const caption = h('span', { class: 'make__caption' });
  const hint = h('span', { class: 'make__hint' }, t('HomePage.lens_hint'));
  const pause = h('button', { type: 'button', class: 'make__pause' });
  const soon = `${t('Categories.ball.name')} — ${t('Site.soon')}`;
  root.replaceChildren(
    h('div', { class: 'make__pick' }, list.element, h('p', { class: 'make__soon' }, soon)),
    h('div', { class: 'make__showcase' }, stage, h('div', { class: 'make__foot' }, h('p', { 'aria-hidden': 'true' }, caption, hint), pause)),
  );

  let active = null;
  let visible = false;
  let paused = false;
  let touched = false;
  let tourTimer = 0;
  let toured = 0;
  let prism = null;

  const lens = new Lens(stage, {
    onFind(index) {
      const item = index !== null && layouts[active].alive[index];
      caption.textContent = item ? productLabel(products.get(item.number)) : '';
    },
    onShown: nextInTour,
    onTouch: () => { hint.hidden = true; }, // подсказка своё дело сделала
  });
  controlLens(lens, stage);

  /** Меняет раздел. Если призма готова, по сцене проезжает линза, а телефон возвращается уже к новым вещам. */
  function show(type) {
    if (type === active) return;
    const leaving = active && prism?.leave(scenes[active], types.indexOf(active), lens);
    active = type;
    list.select(type);
    for (const [name, scene] of Object.entries(scenes)) {
      scene.classList.toggle('is-active', name === type);
      scene.classList.toggle('is-still', Boolean(leaving));
    }
    const switching = leaving && prism.enter(scenes[type], types.indexOf(type));
    if (!switching) scenes[type].classList.remove('is-still');
    stage.parentElement.classList.toggle('has-lens', Boolean(layouts[type].alive));
    lens.close(switching && prism.hasPhone);
    if (!switching) openLens();
    play();
  }

  function openLens() {
    const { alive } = layouts[active];
    if (alive) lens.open(layouts[active], products, [...scenes[active].querySelectorAll('.thing--alive')]);
  }

  function play() {
    pause.replaceChildren(icon(paused ? 'play' : 'pause'));
    pause.setAttribute('aria-label', t(paused ? 'HomePage.lens_play' : 'HomePage.lens_pause'));
    lens.setPlaying(visible, paused);
    clearTimeout(tourTimer);
    if (visible && !layouts[active].alive) tourTimer = setTimeout(nextInTour, TOUR_STEP);
  }

  /** Один раз показывает все разделы по очереди. Любое касание останавливает показ. */
  function nextInTour() {
    if (touched || paused || still || toured >= types.length) return false;
    toured += 1;
    show(types[toured % types.length]);
    return true;
  }

  const touch = () => { touched = true; };
  root.addEventListener('pointerdown', touch);
  root.addEventListener('focusin', touch);
  root.addEventListener('pointerenter', ({ pointerType }) => pointerType === 'mouse' && touch());
  if (!still) {
    addEventListener('pointermove', ({ clientX, clientY, pointerType }) => { // брелоки чуть отстают от мыши, каждый по-своему
      if (!visible || pointerType !== 'mouse') return;
      stage.style.setProperty('--mouse-x', (clientX / innerWidth) * 2 - 1);
      stage.style.setProperty('--mouse-y', (clientY / innerHeight) * 2 - 1);
    }, { passive: true });
  }
  pause.addEventListener('click', () => {
    paused = !paused;
    play();
  });

  const seen = new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    // Картинки остальных разделов нужны, только когда до сцены дошли.
    if (visible && !savesData()) for (const image of stage.querySelectorAll('img')) image.loading = 'eager';
    play();
  }, { threshold: 0.5 });

  let near = false;
  let allowed = false;
  watchVisible(stage, (isNear) => { // шейдеры собираем заранее, вдали от сцены память видеокарты отдаём
    near = isNear;
    if (near) {
      preparePrism();
    } else {
      prism?.close();
      prism = null;
    }
  }, '60% 0px');
  whenPrismAllowed(() => {
    allowed = true;
    preparePrism();
  });

  async function preparePrism() {
    if (!near || !allowed || prism) return;
    const opened = await openPrism();
    if (near && !prism) prism = opened;
    else opened?.close();
  }

  async function openPrism() {
    try {
      const { openSwitch } = await import('../prism/switch.js');
      return await openSwitch(stage, types.length, { onClear: openLens, onLost: () => { prism = null; } });
    } catch (error) {
      console.warn(error); // разделы будут сменяться без линзы
      return null;
    }
  }

  show(types[0]);
  seen.observe(stage);
}
