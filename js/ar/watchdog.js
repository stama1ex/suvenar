// Сторож камеры. Доступ разрешён, а картинки нет: так бывает на части телефонов.
// Сначала запускаем видео сами, потом просим человека нажать кнопку, а если не помогло — сдаёмся.
import { isAndroid } from './device.js';

const TICK = 250;
const HELP_AFTER = 3000;
const GIVE_UP_AFTER = 10_000;
const NO_FRAMES_AFTER = isAndroid ? 5000 : GIVE_UP_AFTER; // там пустая камера сама не оживает, ждать незачем

const DOT = { display: 'block', position: 'fixed', left: 0, bottom: 0, width: '2px', height: '2px', opacity: 0.01 };

const HAS_NOTHING = 0; // video.readyState: ни размера, ни кадра
const HAS_FRAME = 2;

/**
 * askTap(start) просит показать кнопку; start надо вызвать прямо из нажатия.
 * onStall(canRetry) — камера не пошла; canRetry: есть ли смысл запускать её заново.
 * Возвращает функцию, которая снимает сторожа.
 */
export function watchCamera({ askTap, onStall }) {
  let waited = 0;
  let withoutFrames = 0;
  let isHelped = false;
  let waitsForTap = false;
  const timer = setInterval(check, TICK);

  function check() {
    if (document.hidden || waitsForTap) return; // время идёт, только пока ждёт человек, а не мы
    waited += TICK;
    const video = [...document.querySelectorAll('video')].find((element) => element.srcObject);
    if (video) {
      const hasFrame = video.readyState >= HAS_FRAME;
      if (!hasFrame) withoutFrames += TICK;
      if (!isHelped && ((hasFrame && video.paused) || waited >= HELP_AFTER)) help(video);
    }
    if (waited >= GIVE_UP_AFTER || withoutFrames >= NO_FRAMES_AFTER) onStall(true);
  }

  function help(video) {
    isHelped = true;
    if (video.readyState === HAS_NOTHING) { // камера открыта, а видео о ней не знает: подключаем ещё раз
      if (isAndroid) Object.assign(video.style, DOT); // спрятанному видео телефон может не слать кадры
      const stream = video.srcObject;
      video.srcObject = null;
      video.srcObject = stream;
    }
    start(video).catch(({ name }) => {
      if (name !== 'NotAllowedError') return;
      waitsForTap = true;
      askTap(() => startFromTap(video));
    });
  }

  function startFromTap(video) {
    waitsForTap = false;
    waited = 0;
    // Некоторые приложения показывают видео только на весь экран: вместо AR была бы голая камера.
    video.addEventListener('webkitbeginfullscreen', () => {
      video.webkitExitFullscreen();
      onStall(false);
    }, { once: true });
    start(video).catch(({ name }) => name === 'NotAllowedError' && onStall(false));
  }

  function start(video) {
    video.muted = true;
    video.playsInline = true;
    return video.play();
  }

  return () => clearInterval(timer);
}
