// Камера для AR: проверки до запуска, понятные причины отказа и сторож зависшей камеры.
import { h } from '../lib/dom.js';
import { hasAnyWebGL } from '../lib/webgl.js';
import { loadEngine } from './engine.js';
import { sharpenCamera } from './sharp-camera.js';
import { startStage } from './stage.js';

const NUDGE_AFTER = 3000; // кадров нет — запускаем видео сами
const RESTART_AFTER = 10_000; // всё ещё нет — начинаем заново
const RESTART_PAUSE = 500;

// Ошибка браузера → ключ текста в разделе ARViewer.error.
const REASONS = {
  NotAllowedError: 'permission',
  SecurityError: 'permission',
  NotFoundError: 'noCamera',
  OverconstrainedError: 'noCamera',
  NotReadableError: 'cameraBusy',
};

/**
 * Открывает камеру и распознавание, выключает их по signal.
 * onEvent получает события из stage.js и ещё failed с причиной отказа.
 */
export async function startCamera({ canvas, items, signal, onEvent }) {
  if (signal.aborted) return; // экран закрыли раньше, чем загрузился этот файл
  const fail = (reason, error) => {
    if (signal.aborted) return;
    if (error) console.warn('AR:', error);
    onEvent('failed', reason);
  };

  const problem = findProblem();
  if (problem) return fail(problem);
  try {
    await askPermission();
  } catch (error) {
    return fail(REASONS[error.name] ?? 'unknown', error);
  }
  if (signal.aborted) return;
  onEvent('progress', 0.2);
  try {
    await loadEngine();
    if (signal.aborted) return;
    onEvent('progress', 0.7);
    const camera = sharpenCamera(signal);
    focusOnTap(canvas, camera);
    const options = { canvas, items, signal, camera, onEvent, fail };
    const works = await launch(options) || await launch(options);
    if (!works) fail(REASONS[camera.error?.name] ?? 'cameraStall', camera.error);
  } catch (error) {
    fail('engine', error);
  }
}

function findProblem() {
  if (!isSecureContext) return 'insecure';
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  return hasAnyWebGL() ? '' : 'webgl';
}

/** Спрашиваем разрешение сами: движок не объясняет, почему камера не открылась. */
async function askPermission() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
  stream.getTracks().forEach((track) => track.stop());
}

/** Одна попытка запуска. Отвечает true, если камера пошла или запуск уже не нужен. */
async function launch({ canvas, items, signal, camera, onEvent, fail }) {
  let answer;
  const result = new Promise((resolve) => { answer = resolve; });
  const stop = await startStage({
    canvas,
    items,
    signal,
    onEvent(name, detail, content) {
      if (signal.aborted) return;
      if (name === 'lost' || (name === 'camera' && detail === 'hasVideo')) camera.focus();
      if (name === 'started') answer(true);
      if (name === 'camera' && detail === 'failed') answer(false);
      if (name === 'error') fail(detail.item ? 'asset' : 'unknown', detail.error);
      onEvent(name, detail, content);
    },
  });
  if (signal.aborted) { // пока всё загружалось, экран закрыли
    stop();
    return true;
  }
  const nudge = setTimeout(nudgeVideo, NUDGE_AFTER);
  const giveUp = setTimeout(answer, RESTART_AFTER, false);
  signal.addEventListener('abort', () => answer(true));

  const works = await result;
  clearTimeout(nudge);
  clearTimeout(giveUp);
  if (signal.aborted) {
    stop();
  } else if (works) {
    signal.addEventListener('abort', stop);
  } else {
    stop();
    await new Promise((resolve) => { setTimeout(resolve, RESTART_PAUSE); });
  }
  return works;
}

/** Коснулись экрана — камера наводится ещё раз, посередине мелькает кольцо. */
function focusOnTap(canvas, camera) {
  canvas.addEventListener('click', () => {
    if (!camera.canFocus('single-shot')) return;
    camera.focus('single-shot');
    canvas.parentElement.querySelector('.ar-focus')?.remove();
    canvas.after(h('i', { class: 'ar-focus' }));
  });
}

/** Поток есть, а кадров нет: браузер не начал видео сам. */
function nudgeVideo() {
  const video = [...document.querySelectorAll('video')].find((element) => element.srcObject);
  video?.play().catch(() => {});
}
