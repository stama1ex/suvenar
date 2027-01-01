// Страницу свернули. Android отдаёт камеру приложению на экране, а странице об этом не говорит: вернувшись,
// она получала пустую картинку. Поэтому в фоне камеру отпускаем сами.
// На айфоне ничего не трогаем: Safari ставит камеру на паузу и включает её обратно сам.
import { isAndroid } from './device.js';
import { whenVisible } from './wait.js';

const CAMERA_PAUSE = 500; // камера телефона закрывается не сразу
const RETURN_LIMIT = 8000; // камера за это время не вернулась — сообщаем об ошибке

/** Открывать камеру из фона нельзя: ждём, когда на страницу снова посмотрят. */
export async function waitInBackground() {
  if (isAndroid && document.hidden) await whenVisible(CAMERA_PAUSE);
}

/** Зовёт callback, когда страницу сворачивают. */
export function onBackground(signal, callback) {
  if (!isAndroid) return;
  document.addEventListener('visibilitychange', () => document.hidden && callback(), { signal });
}

/**
 * Отпускает работающую камеру в фоне и включает снова. stage — { pause, resume } из stage.js.
 * Возвращает функцию, которую надо вызвать с первым кадром после паузы.
 */
export function releaseInBackground({ stage, signal, onAway, onStall }) {
  let isAway = false;
  let limit = 0;
  onBackground(signal, async () => {
    clearTimeout(limit);
    if (isAway) return; // свернули снова, пока камера возвращалась
    isAway = true;
    stage.pause();
    onAway();
    await whenVisible(CAMERA_PAUSE);
    isAway = false;
    if (signal.aborted) return;
    limit = setTimeout(onStall, RETURN_LIMIT);
    stage.resume();
  });
  signal.addEventListener('abort', () => clearTimeout(limit));
  return () => clearTimeout(limit);
}
