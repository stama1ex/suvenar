// Расчёты линзы: где лежат сувениры, какой ближе и как движется пружина.
import { clamp } from '../lib/motion.js';
import { BEZEL, TALL } from './lens-view.js';

const SCREEN = { wide: 0.27, phone: 0.4 }; // ширина экрана линзы в долях сцены
const RAISE = { wide: 1.35, phone: 1.28 }; // во столько раз оживший сувенир ближе
const EDGE = 0.14; // выше и ниже этой доли сцены телефон не уходит

/** Размеры сцены и линзы в пикселях. */
export function sizesOf(stage, layout) {
  const width = stage.clientWidth;
  return { width, height: stage.clientHeight, screen: width * SCREEN[layout], raise: RAISE[layout] };
}

/** Центры и размеры сувениров. На телефоне часть сувениров не помещается, у них null. */
export function spotsOf(items, layout, { width, height, screen }) {
  return items.map(({ at, atPhone, fit, ratio }) => {
    const place = layout === 'phone' ? atPhone : at;
    if (!place) return null;
    return { x: (place[0] / 100) * width, y: (place[1] / 100) * height, w: fit * screen, h: (fit * screen) / ratio };
  });
}

/** Номер сувенира под точкой. reach расширяет границы, Infinity найдёт ближайший. */
export function spotAt(spots, x, y, reach, current) {
  let best = null;
  let shortest = Infinity;
  spots.forEach((spot, index) => {
    if (!spot) return;
    const far = Math.max(Math.abs(x - spot.x) / (spot.w / 2), Math.abs(y - spot.y) / (spot.h / 2));
    const limit = index === current ? reach * 1.15 : reach; // текущий отпускаем неохотнее
    if (far > limit || far >= shortest) return;
    best = index;
    shortest = far;
  });
  return best;
}

/** Точка, в которую телефону можно: он не вылезает за края сцены. */
export function inStage(x, y, { width, height, screen }) {
  const side = (screen * (1 + BEZEL * 2)) / 2;
  return [clamp(x, side, width - side), clamp(y, height * EDGE, height * (1 - EDGE))];
}

/** Насколько сдвинуть поднятый телефон, чтобы он целиком остался на сцене. */
export function raisedShift({ x, y }, { width, height, screen, raise }) {
  const shift = (value, part, full) => {
    const half = (screen * (part + BEZEL * 2) * raise) / 2;
    return (half * 2 > full ? full / 2 : clamp(value, half, full - half)) - value;
  };
  return [shift(x, 1, width), shift(y, TALL, height)];
}

/** Один шаг пружины: новое положение и скорость. */
export function spring(value, speed, goal, time, { pull, drag }) {
  const next = speed + ((goal - value) * pull - speed * drag) * time;
  return [value + next * time, next];
}
