// Чёткость AR. Сначала просим лучшую, а если телефон не справился — до конца визита берём полегче.
const SHARP = { width: 1920, height: 1440 };
const LIGHT = { width: 1280, height: 960 };

export const quality = {
  frame: SHARP, // какой кадр просим у камеры
  density: 2, // точек холста на точку экрана; плотнее незачем: в кадре камеры столько деталей нет
};

/** Камера открылась, но не прислала ни кадра. Тот же запрос дал бы то же самое. */
export function useSmallerFrame() {
  quality.frame = LIGHT;
}

/** Телефону не хватило видеопамяти: и холст рисуем реже. */
export function easeGraphics() {
  useSmallerFrame();
  quality.density = 1.5;
}
