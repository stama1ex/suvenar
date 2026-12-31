// Соседи по коллекции лентой. Это обычный прокручиваемый список ссылок, а линзу поверх него рисует js/prism/ribbon.js.
import { h, icon } from '../lib/dom.js';
import { hapticTap, hasSwitch, tick } from '../lib/haptics.js';
import { pick, t } from '../lib/i18n.js';
import { reducedMotion } from '../lib/motion.js';
import { watchVisible } from '../lib/video.js';
import { whenPrismAllowed } from '../prism/canvas.js';
import { productLabel, productLink } from './product-cell.js';

const STEP = 3200; // мс: лента шагает сама, пока её не тронули, один круг
const SLACK = 6; // px: мышь сдвинулась меньше — это нажатие, а не перетаскивание
const THUMB = 480;

export function createRibbon(products) {
  const count = products.length;
  const track = h('ul', { class: 'ribbon__track' }, products.map((product) => cell(product)));
  const view = h('div', { class: 'ribbon__view' }, track);
  const number = h('span', { class: 'headline' });
  const name = h('span');
  const arrow = (iconName, label, by) => hapticTap(
    h('button', { type: 'button', class: 'ribbon__arrow', 'aria-label': t(label), onclick: () => go(by) }, icon(iconName)),
    { onlyIphone: true }, // на Android щёлкает сама лента
  );
  const element = h('div', { class: 'ribbon' }, view,
    h('div', { class: 'ribbon__foot' },
      arrow('arrow-left', 'ProductPage.related_prev', -1),
      h('p', { 'aria-hidden': 'true' }, number, name), // название уже есть у каждой ссылки
      arrow('arrow-right', 'ProductPage.related_next', 1)));

  let size = 0; // шаг ленты в пикселях
  let touched = false;
  let prism = null;
  let shown = 0; // номер сувенира посередине
  const place = () => Math.round(track.scrollLeft / size);

  function go(by) {
    track.scrollTo({ left: (place() + by) * size, behavior: reducedMotion() ? 'instant' : 'smooth' });
  }

  function showCaption() {
    const middle = size ? ((place() % count) + count) % count : 0;
    if (middle !== shown && touched && !hasSwitch) tick(); // пока лента шагает сама, телефон молчит; на айфоне щёлкает belt.js
    shown = middle;
    const product = products[middle];
    number.textContent = product.number;
    name.textContent = pick(product.name);
  }

  /** Список повторён трижды. Остановились в крайнем повторе — незаметно возвращаемся в средний. */
  function backToMiddle() {
    const circle = count * size;
    if (track.scrollLeft < circle * 0.5) track.scrollLeft += circle;
    else if (track.scrollLeft > circle * 1.9) track.scrollLeft -= circle;
  }

  function closeCircle() {
    const copies = () => products.map((product) => cell(product, true));
    track.prepend(...copies());
    track.append(...copies());
    size = track.firstElementChild.getBoundingClientRect().width;
    track.scrollLeft = count * size;
    let timer = 0;
    track.addEventListener('scroll', () => {
      showCaption();
      if ('onscrollend' in window) return;
      clearTimeout(timer); // старый Safari не говорит, что прокрутка закончилась
      timer = setTimeout(backToMiddle, 180);
    }, { passive: true });
    track.addEventListener('scrollend', backToMiddle);
    new ResizeObserver(() => { // экран повернули — посередине тот же сувенир
      const current = place();
      size = track.firstElementChild.getBoundingClientRect().width;
      track.scrollLeft = current * size;
    }).observe(track);
    dragWithMouse(track, () => size);
    if (hasSwitch) {
      import('./ribbon-swipe.js')
        .then(({ swipeRibbon }) => swipeRibbon(view, track, () => size, count))
        .catch((error) => console.warn(error)); // листать будет сам Safari, только без щелчков
    }
  }

  async function openPrism(attempt = 0) {
    if (attempt > 2) return;
    // Сувенир посередине крупнее. Миниатюры хватает обычному экрану, на плотном нужна большая картинка.
    const shown = track.querySelector('img').getBoundingClientRect().width * 1.24 * Math.min(devicePixelRatio, 1.7);
    const sharp = shown > THUMB * 1.2;
    const pictures = products.map(({ image }) => (sharp ? image.src : image.thumb));
    try {
      const { openRibbon } = await import('../prism/ribbon.js');
      prism = await openRibbon(view, track, pictures, sharp ? 800 : THUMB, () => { // браузер забрал видеокарту
        element.classList.remove('is-prism');
        prism?.close();
        openPrism(attempt + 1);
      });
      element.classList.add('is-prism');
    } catch (error) {
      console.warn(error); // останется обычный список с картинками
    }
  }

  function walk() {
    let visible = false;
    let left = count;
    new IntersectionObserver((entries) => { visible = entries.at(-1).isIntersecting; }, { threshold: 0.6 }).observe(view);
    const timer = setInterval(() => {
      if (touched || left === 0) clearInterval(timer);
      else if (visible && !document.hidden) {
        left -= 1;
        go(1);
      }
    }, STEP);
  }

  const touch = () => { touched = true; };
  for (const type of ['pointerdown', 'click', 'keydown', 'focusin']) element.addEventListener(type, touch);
  element.addEventListener('wheel', touch, { passive: true });
  element.addEventListener('pointerenter', ({ pointerType }) => pointerType === 'mouse' && touch());
  track.addEventListener('focusin', ({ target }) => {
    if (target.matches(':focus-visible')) target.scrollIntoView({ inline: 'center', block: 'nearest' });
  });

  showCaption();
  const stopWatching = watchVisible(view, (near) => {
    if (!near) return;
    stopWatching();
    closeCircle();
    whenPrismAllowed(async () => {
      await openPrism();
      if (prism) walk();
    });
  }, '60% 0px');
  return element;
}

/** repeated — повтор для круга: читалке и клавиатуре он не нужен. */
function cell(product, repeated = false) {
  return h('li', { 'aria-hidden': repeated ? 'true' : null },
    h('a', {
      href: productLink(product.number), 'aria-label': productLabel(product), draggable: 'false', tabindex: repeated ? -1 : null,
    }, h('img', { src: product.image.thumb, alt: '', width: THUMB, height: THUMB, loading: 'lazy', decoding: 'async', draggable: 'false' })));
}

function dragWithMouse(track, step) {
  let grab = null;
  let dragged = false;
  let release = 0;
  track.addEventListener('pointerdown', ({ pointerType, button, clientX }) => {
    if (pointerType !== 'mouse' || button !== 0) return;
    clearTimeout(release);
    dragged = false;
    grab = { x: clientX, from: track.scrollLeft };
  });
  addEventListener('pointermove', ({ clientX }) => {
    if (!grab || (!dragged && Math.abs(clientX - grab.x) < SLACK)) return;
    dragged = true;
    track.classList.add('is-dragged');
    track.scrollLeft = grab.from - (clientX - grab.x) * 1.25;
  });
  const drop = () => {
    if (grab && dragged) {
      track.scrollTo({ left: Math.round(track.scrollLeft / step()) * step(), behavior: 'smooth' });
      release = setTimeout(() => track.classList.remove('is-dragged'), 450); // раньше лента прыгнула бы к ближайшему
    }
    grab = null;
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  track.addEventListener('click', (event) => { // после перетаскивания ссылка не открывается
    if (!dragged) return;
    dragged = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}
