// Подписи к ролику: точка на предмете, линия и слова. Стоят по кадру ролика, а не по экрану.
import { h } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { isPhoneLayout } from '../lib/motion.js';

const WIDE = { width: 1440, height: 1200 };
const TALL = { width: 1080, height: 1350 };

// from и to — секунды ролика; x и y — точка в долях широкого кадра, tallY — её высота в высоком кадре,
// labelY — где кончается подпись над точкой.
const CALLOUTS = [
  { from: 1.6, to: 3.5, x: 0.5, y: 0.55, tallY: 0.36, side: 'right', small: 'hero_video_magnet', big: 'hero_video_relief' },
  { from: 9.7, to: 13.3, x: 0.47, y: 0.45, side: 'left', accent: true, small: 'hero_video_on_screen', big: 'hero_video_alive' },
  { from: 11.3, to: 13.3, x: 0.68, y: 0.3, side: 'above', small: 'hero_video_in_hand', big: 'hero_video_souvenir' },
  { from: 18.3, to: 21.2, x: 0.57, y: 0.3, labelY: 0.19, side: 'above', accent: true, small: 'hero_video_from_print', big: 'hero_video_3d' },
];

/** В высоком кадре сцена та же, но сам кадр уже, и сюжет в нём стоит по центру. */
const tallX = (x) => {
  const fromCentre = ((x - 0.5) * WIDE.width) / WIDE.height - 0.06;
  return 0.5 + (fromCentre * TALL.height) / TALL.width;
};

/** Возвращает show(time): какие подписи видны на этой секунде. */
export function createCallouts(frame, title, isTall) {
  const callouts = CALLOUTS.map((data) => ({ ...data, element: calloutElement(data), start: data.side }));
  frame.append(...callouts.map(({ element }) => element));
  let box = frame.getBoundingClientRect();

  function place(callout) {
    const film = isTall() ? TALL : WIDE;
    const scale = Math.max(box.width / film.width, box.height / film.height); // кадр закрывает рамку, как cover
    const [width, height] = [film.width * scale, film.height * scale];
    const x = isTall() ? tallX(callout.x) : callout.x;
    const y = (isTall() && callout.tallY) || callout.y;
    const { element, side, labelY } = callout;
    element.className = `callout callout--${side}${callout.accent ? ' callout--accent' : ''}${callout.visible ? ' is-visible' : ''}`;
    element.style.left = `${(box.width - width) / 2 + x * width}px`;
    element.style.top = `${(box.height - height) / 2 + y * height}px`;
    const own = isPhoneLayout() ? 20 : 34; // точка и отступы линии, см. css/hero-callouts.css
    const line = labelY && side === 'above' ? `${Math.max(12, (y - labelY) * height - own)}px` : '';
    element.querySelector('.callout__line').style.height = line;
  }

  /** Подписи тесно: сбоку мешает край или заголовок — встаём над точкой, а сверху не помещается — под неё. */
  function betterSide({ element, side, start }) {
    const own = element.getBoundingClientRect();
    if (side === 'below' || (side === 'right' && start === 'left')) return side;
    if (side !== 'above') {
      const tight = own.right > box.right - 16 || own.left < box.left + box.width * 0.12;
      return tight || onTitle(own) ? 'above' : side;
    }
    const label = element.querySelector('.callout__label').getBoundingClientRect();
    const roomRight = box.right - (own.left + own.width / 2) > own.width + 128;
    if (start === 'left' && !isPhoneLayout() && roomRight && onTitle(label)) return 'right';
    return own.top < box.top + 12 ? 'below' : side;
  }

  function onTitle(rect) {
    const text = document.createRange();
    text.selectNodeContents(title);
    return [...text.getClientRects()].some((word) => rect.left < word.right + 12 && rect.right > word.left
      && rect.top < word.bottom && rect.bottom > word.top);
  }

  function settle(callout) {
    for (let turns = 0; turns < 3; turns += 1) { // сбоку → над точкой → под ней
      place(callout);
      const side = betterSide(callout);
      if (side === callout.side) return;
      callout.side = side;
    }
  }

  function layout() {
    box = frame.getBoundingClientRect();
    for (const callout of callouts) {
      callout.side = callout.start;
      settle(callout);
    }
  }
  new ResizeObserver(layout).observe(frame);

  return (time) => {
    for (const callout of callouts) {
      const visible = time >= callout.from && time < callout.to;
      if (visible === Boolean(callout.visible)) continue;
      callout.visible = visible;
      if (visible) {
        box = frame.getBoundingClientRect(); // страницу могли прокрутить
        settle(callout);
      }
      callout.element.classList.toggle('is-visible', visible);
    }
  };
}

function calloutElement({ small, big }) {
  return h('div', {},
    h('span', { class: 'callout__dot' }),
    h('span', { class: 'callout__line' }),
    h('span', { class: 'callout__label' }, h('small', {}, t(`HomePage.${small}`)), t(`HomePage.${big}`)));
}
