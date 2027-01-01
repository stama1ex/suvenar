// Камера для AR: проверки до запуска, понятные причины отказа и повторный запуск, если камера молчит.
import { h } from '../lib/dom.js';
import { hasAnyWebGL } from '../lib/webgl.js';
import { onBackground, releaseInBackground } from './background.js';
import { loadEngine } from './engine.js';
import { useSmallerFrame } from './quality.js';
import { canReopen, reopenPage } from './reopen.js';
import { sharpenCamera } from './sharp-camera.js';
import { startStage } from './stage.js';
import { watchCamera } from './watchdog.js';

const RESTART_PAUSE = 500; // камера освобождается не сразу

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
 * onEvent получает события из stage.js, tap (нужна кнопка, см. watchdog.js), away (страницу свернули, камеру
 * отпустили до события resumed) и failed с причиной отказа.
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
    const camera = sharpenCamera(signal);
    focusOnTap(canvas, camera);
    const options = { canvas, items, signal, camera, onEvent, fail };
    let outcome = await launchOnScreen(options);
    if (outcome === 'again') {
      useSmallerFrame();
      outcome = await launchOnScreen(options);
    }
    if (outcome === 'started') return;
    if (!camera.error && canReopen()) reopenPage();
    else fail(REASONS[camera.error?.name] ?? 'cameraStall', camera.error);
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

/** Страницу свернули раньше, чем пошла камера, — это не отказ: вернутся, и запустим снова. */
async function launchOnScreen(options) {
  let outcome;
  do outcome = await launch(options);
  while (outcome === 'hidden');
  return outcome;
}

/**
 * Одна попытка: started — камера пошла или уже не нужна, again — стоит повторить, stuck — повторять незачем,
 * hidden — страницу свернули.
 */
async function launch({ canvas, items, signal, camera, onEvent, fail }) {
  let answer;
  let onResumed = () => {};
  const result = new Promise((resolve) => { answer = resolve; });
  onEvent('progress', 0.7);
  const stage = await startStage({
    canvas,
    items,
    signal,
    onEvent(name, detail, content) {
      if (signal.aborted) return;
      if (name === 'lost' || (name === 'camera' && detail === 'hasVideo')) camera.focus();
      if (name === 'started') answer('started');
      if (name === 'resumed') onResumed();
      if (name === 'camera' && detail === 'failed') answer('again');
      if (name === 'error') fail(detail.item ? 'asset' : 'unknown', detail.error);
      onEvent(name, detail, content);
    },
  });
  if (signal.aborted) { // пока всё загружалось, экран закрыли
    stage?.stop();
    return 'started';
  }
  const dismiss = watchCamera({
    askTap: (start) => onEvent('tap', start),
    onStall: (canRetry) => answer(canRetry ? 'again' : 'stuck'),
  });
  signal.addEventListener('abort', () => answer('started'));
  onBackground(signal, () => answer('hidden'));

  const outcome = await result;
  dismiss();
  if (signal.aborted) {
    stage.stop();
  } else if (outcome === 'started') {
    signal.addEventListener('abort', stage.stop);
    onResumed = releaseInBackground({ stage, signal, onAway: () => onEvent('away'), onStall: () => fail('cameraStall') });
  } else {
    stage.stop();
    await new Promise((resolve) => { setTimeout(resolve, RESTART_PAUSE); });
  }
  return outcome;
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
