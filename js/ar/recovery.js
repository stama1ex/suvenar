// Если видеопамяти не хватает, телефон отбирает её у страницы, и холст гаснет. Тогда AR собираем заново.
import { easeGraphics } from './quality.js';

const MAX_LOSSES = 2;
const LOSS_WINDOW = 60_000;
const PAUSE = 400; // за это время телефон освобождает камеру и память

let losses = [];

export const isLost = (canvas) => Boolean(canvas?.getContext('webgl2')?.isContextLost());

/** Стоит ли пробовать ещё: третья потеря за минуту значит, что телефон не тянет. */
export function canRecover() {
  const now = Date.now();
  losses = losses.filter((time) => now - time < LOSS_WINDOW);
  if (losses.length >= MAX_LOSSES) return false;
  losses.push(now);
  if (!document.hidden) easeGraphics(); // у страницы в фоне память отбирают не за тяжесть
  return true;
}

/** Зовёт callback, когда на страницу смотрят: в фоне камеру не дадут. */
export function whenVisible(signal, callback) {
  let timer = 0;
  const wait = () => {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(callback, PAUSE);
  };
  document.addEventListener('visibilitychange', wait, { signal });
  signal.addEventListener('abort', () => clearTimeout(timer));
  wait();
}
