// Раскадровка блока «Как это работает». Время здесь — прокрутка: s = 0, когда дорожка
// показалась снизу, s = 1, когда сцена прилипла к верху, s = LENGTH — дорожка кончилась.
import { lerp, progress, smooth } from '../lib/motion.js';

export const LENGTH = 3.2; // длина дорожки в экранах, то же число в css/how.css

// Начало и конец каждого движения.
export const TIMES = {
  enter: [0.3, 1], // снизу вылетают магнит, тарелка и открытка
  turnTrio: [0.9, 1.5], // тройка медленно поворачивается
  select: [1.2, 1.55], // магнит выходит вперёд и вправо, соседи уходят
  handIn: [1.42, 1.58], // появляется рука
  zoom: [1.66, 2.02], // камера подлетает к QR-коду
  scan: [1.92, 2.15], // рамка сжимается, по коду идёт луч
  found: [2.15, 2.31], // плашка со ссылкой
  scanOut: [2.28, 2.38],
  handOut: [2.35, 2.47],
  cross: [2.36, 2.76], // магнит переезжает справа налево
  reveal: [2.7, 3], // снизу вверх печать превращается в видео
  sparks: [2.88, 2.94],
  turn: [2.9, 3.2], // ожившего магнита медленно поворачивает
};
export const LOAD_VIDEO_AT = 1.1;
export const PLAY_AT = 2.5;

// Подписи шагов: когда появляются и когда уходят.
const CAPTIONS = [
  { enter: [0.7, 0.95], leave: [1.2, 1.34] },
  { enter: [1.5, 1.64], leave: [2.24, 2.36] },
  { enter: [2.74, 2.88], leave: [99, 100] },
];

const REST = [1.1, 2.18, 3.1]; // «меньше движения»: сцена сразу встаёт в позу шага

// Где стоит сувенир: центр и размер в долях сцены.
const SLOTS = {
  wide: {
    trio: { x: 0.5, y: 0.4, width: 0.84, height: 0.5 },
    right: { x: 0.7, y: 0.5, width: 0.44, height: 0.7 },
    left: { x: 0.3, y: 0.5, width: 0.44, height: 0.7 },
  },
  narrow: {
    trio: { x: 0.5, y: 0.33, width: 0.94, height: 0.4 },
    right: { x: 0.53, y: 0.33, width: 0.86, height: 0.42 },
    left: { x: 0.47, y: 0.33, width: 0.86, height: 0.42 },
  },
};
const SHORT_TRIO = { x: 0.5, y: 0.36, width: 0.8, height: 0.42 }; // низкий экран ноутбука

/** Плавный ход движения с этим именем: 0 — не началось, 1 — закончилось. */
export const part = (s, name) => smooth(s, ...TIMES[name]);

export function stepAt(s) {
  return CAPTIONS.findLastIndex(({ enter }, index) => index === 0 || s >= enter[0] - 0.02);
}

/** Поза для тех, кто просил меньше движения. */
export const restAt = (s) => REST[stepAt(s)];

/** Видимость подписи и её сдвиг: 1 — ещё снизу, 0 — на месте, −1 — ушла вверх. */
export function captionAt(s, index) {
  const come = smooth(s, ...CAPTIONS[index].enter);
  const gone = smooth(s, ...CAPTIONS[index].leave);
  return { opacity: come * (1 - gone), shift: 1 - come - gone };
}

/** Насколько заполнен отрезок полосы шагов. */
export function railAt(s, index) {
  const next = CAPTIONS[index + 1]?.enter[0] ?? TIMES.turn[0];
  return progress(s, CAPTIONS[index].enter[0], next);
}

export const hintAt = (s) => 1 - smooth(s, 0.6, 0.8);

/** Смешивает два набора чисел с одинаковыми именами. */
export function blend(from, to, share) {
  return Object.fromEntries(Object.keys(from).map((key) => [key, lerp(from[key], to[key], share)]));
}

export function slotAt(s, wide, short) {
  const { trio, right, left } = SLOTS[wide ? 'wide' : 'narrow'];
  const start = wide && short ? SHORT_TRIO : trio;
  return blend(blend(start, right, part(s, 'select')), left, part(s, 'cross'));
}
