// Подписи к ролику: точка на предмете, линия и слова. Стоят по кадру ролика, а не по экрану.
import { h } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { isPhoneLayout } from '../lib/motion.js';

const WIDE = { width: 1440, height: 1200 };
const TALL = { width: 1080, height: 1350 };

// from и to — секунды ролика. Место точки в долях кадра: wide — широкий кадр, tall — высокий, для телефона,
// mid — широкий на планшете, где низ закрывает заголовок. side — с какой стороны от точки подпись,
// labelY — где кончается подпись над точкой.
const CALLOUTS = [
  {
    from: 1.2, to: 2.8, small: 'hero_video_magnet', big: 'hero_video_relief',
    wide: { x: 0.5, y: 0.55, side: 'right' },
    tall: { x: 0.37, y: 0.41, side: 'right' },
  },
  {
    from: 5.5, to: 7, small: 'hero_video_in_hand', big: 'hero_video_souvenir',
    wide: { x: 0.53, y: 0.34, side: 'above' },
    tall: { x: 0.42, y: 0.29, side: 'above' },
  },
  {
    from: 8.2, to: 9.5, accent: true, small: 'hero_video_on_screen', big: 'hero_video_alive',
    wide: { x: 0.695, y: 0.45, side: 'right' },
    tall: { x: 0.67, y: 0.3, side: 'above', labelY: 0.165 },
  },
  {
    from: 14.9, to: 16.4, accent: true, small: 'hero_video_from_print', big: 'hero_video_3d',
    wide: { x: 0.415, y: 0.72, side: 'above', labelY: 0.34 },
    tall: { x: 0.43, y: 0.5, side: 'above', labelY: 0.28 },
    mid: { x: 0.67, y: 0.6, side: 'above', labelY: 0.2 },
  },
];

/** Возвращает show(time): какие подписи видны на этой секунде. */
export function createCallouts(frame, title, isTall) {
  const callouts = CALLOUTS.map((data) => ({ ...data, element: calloutElement(data) }));
  frame.append(...callouts.map(({ element }) => element));
  let box = frame.getBoundingClientRect();

  function spotOf({ wide, mid, tall }) {
    if (isTall()) return tall;
    return (isPhoneLayout() && mid) || wide;
  }

  function place(callout) {
    const film = isTall() ? TALL : WIDE;
    const scale = Math.max(box.width / film.width, box.height / film.height); // кадр закрывает рамку, как cover
    const [width, height] = [film.width * scale, film.height * scale];
    const { x, y, labelY } = spotOf(callout);
    const { element, side } = callout;
    element.className = `callout callout--${side}${callout.accent ? ' callout--accent' : ''}${callout.visible ? ' is-visible' : ''}`;
    element.style.left = `${(box.width - width) / 2 + x * width}px`;
    element.style.top = `${(box.height - height) / 2 + y * height}px`;
    const own = isPhoneLayout() ? 20 : 34; // точка и отступы линии, см. css/hero-callouts.css
    const line = labelY && side === 'above' ? `${Math.max(12, (y - labelY) * height - own)}px` : '';
    element.querySelector('.callout__line').style.height = line;
  }

  /** Подписи тесно: сбоку мешает край или заголовок — встаём над точкой, а сверху не помещается — под неё. */
  function betterSide({ element, side }) {
    const own = element.getBoundingClientRect();
    if (side === 'below') return side;
    if (side !== 'above') {
      const tight = own.right > box.right - 16 || own.left < box.left + box.width * 0.12;
      return tight || onTitle(own) ? 'above' : side;
    }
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
      callout.side = spotOf(callout).side;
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
