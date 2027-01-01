// Экран AR. В каждый момент виден один слой: loading, scanning, shown или error.
// Камера и просмотр без камеры сообщают о себе одинаковыми событиями, поэтому экран у них общий.
// Их файлы и three.js загружаются только по нажатию.
import { h } from '../lib/dom.js';
import { tick } from '../lib/haptics.js';
import { t } from '../lib/i18n.js';
import { freeCanvas } from '../lib/webgl.js';
import { keepAwake } from './awake.js';
import { errorLayer, loadingLayer, scanLayer, showLayer } from './layers.js';
import { savePhoto } from './photo.js';
import { canRecover, isLost } from './recovery.js';
import { createVoice } from './sound.js';
import { whenVisible } from './wait.js';

const TIPS_AFTER = 8000; // столько ищем молча, потом даём советы
const ROTATE_HINT = 4500;
const CHECK_EVERY = 250; // как часто сверяем голос с клипом
const RECOVER_PAUSE = 400; // за это время телефон освобождает камеру и память

export function createScreen(items) {
  const voice = createVoice(() => refresh());
  const loading = loadingLayer();
  const scan = scanLayer(items, { onPreview: () => openPreview(items[0]) });
  const show = showLayer(items, {
    onPick: openPreview,
    onReplay: () => shown.content.restart(),
    onCamera: openCamera,
    onSound: toggleSound,
    onLanguage: changeVoice,
    onPhoto: () => { wantsPhoto = true; },
  });
  const failure = errorLayer({ onRetry: () => again(), onPreview: () => openPreview(items[0]) });
  const view = h('div', { class: 'ar-view' });
  const element = h('div', { class: 'ar-screen' }, view, loading.element, scan.element, show.element, failure.element);

  let session = null; // AbortController запущенной камеры или просмотра
  let shown = null; // { item, content } на экране
  let again = openCamera; // что повторить по кнопке «Ещё раз»
  let message = '';
  let wantsPhoto = false;
  let isAway = false; // страницу свернули, и камера ещё не вернулась
  const seen = new Set(); // какие сувениры камера уже находила
  let timers = [];

  /** Останавливает прошлый показ, готовит чистый холст и запускает новый. */
  async function begin(mode, firstMessage, start) {
    stop();
    session = new AbortController();
    isAway = false;
    const canvas = h('canvas');
    view.replaceChildren(canvas);
    element.dataset.mode = mode;
    message = firstMessage;
    setState('loading');
    loading.show(message, 0);
    keepAwake(session.signal);
    document.addEventListener('visibilitychange', onVisibility, { signal: session.signal });
    timers.push(setInterval(check, CHECK_EVERY));
    const { signal } = session;
    canvas.addEventListener('webglcontextlost', () => onEvent('failed', 'unknown'), { signal });
    try {
      await start({ canvas, signal, onEvent });
    } catch (error) {
      console.warn('AR:', error); // файлы не загрузились: пропала сеть
      if (!signal.aborted) onEvent('failed', 'engine');
    }
  }

  function stop() {
    if (!session) return;
    session.abort();
    session = null;
    shown = null;
    voice.pause();
    timers.forEach(clearTimeout);
    timers = [];
    element.querySelector('.ar-photo')?.remove();
    view.querySelectorAll('canvas').forEach(freeCanvas);
  }

  /** Холст погас: закрываем показ и начинаем его заново, как только на страницу смотрят. */
  function recover() {
    stop();
    session = new AbortController(); // закроют окно, пока ждём, — stop() отменит и это
    setState('loading');
    loading.show(message, 0);
    const { signal } = session;
    whenVisible(RECOVER_PAUSE).then(() => signal.aborted || again());
  }

  function openCamera() {
    again = openCamera;
    voice.unlock();
    return begin('camera', t('ARViewer.loading.camera'), async (options) => {
      const { startCamera } = await import('./camera.js');
      await startCamera({ ...options, items });
    });
  }

  function openPreview(item) {
    again = () => openPreview(item);
    return begin('preview', item.name, async (options) => {
      const { startPreview } = await import('./preview.js');
      await startPreview({ ...options, item });
    });
  }

  function onEvent(name, detail, content) {
    if (name === 'progress') loading.show(message, detail);
    if (name === 'tap') {
      loading.askTap(() => {
        loading.show(message, 0.7);
        detail();
      });
    }
    if (name === 'started' || name === 'lost') search();
    if (name === 'loading') {
      message = detail.name;
      loading.show(message, 0);
      setState('loading');
    }
    if (name === 'shown') {
      shown = { item: detail, content };
      if (document.hidden || isAway) content.pause(); // загрузился, пока страницу свернули
      refresh();
      setState('shown');
      if (element.dataset.mode === 'preview') hintRotation();
      else feel(detail);
    }
    if (name === 'away') isAway = true;
    if (name === 'resumed') {
      isAway = false;
      onVisibility();
    }
    if (name === 'rendered' && wantsPhoto) {
      wantsPhoto = false; // холст можно прочитать только сразу после отрисовки
      savePhoto(view.firstChild, element);
    }
    if (name === 'failed' && isLost(view.firstChild) && canRecover()) {
      recover();
    } else if (name === 'failed') {
      const isCamera = element.dataset.mode === 'camera';
      stop();
      failure.show(detail, isCamera && detail !== 'webgl');
      setState('error');
    }
  }

  /** Ожил — щелчок, но раз на сувенир: рука дрогнет, и камера находит его снова и снова. */
  function feel(item) {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    tick();
  }

  function search() {
    shown = null;
    voice.pause();
    setState('scanning');
    timers.push(setTimeout(() => {
      if (element.dataset.state === 'scanning') scan.tips.hidden = false;
    }, TIPS_AFTER));
  }

  function setState(state) {
    element.dataset.state = state;
    scan.tips.hidden = true;
    show.replay.hidden = true;
  }

  function hintRotation() {
    element.classList.add('is-rotate-hint');
    timers.push(setTimeout(() => element.classList.remove('is-rotate-hint'), ROTATE_HINT));
  }

  /** Держит голос вместе с клипом и показывает «Ещё раз», когда рассказ кончился. */
  function check() {
    if (!shown || document.hidden || isAway) return;
    voice.follow(shown.item, shown.content);
    show.replay.hidden = !shown.content.ended;
  }

  function refresh() {
    if (shown) show.update(shown.item, voice);
  }

  function toggleSound() {
    voice.isOn = !voice.isOn;
    refresh();
    check(); // звук включается прямо в нажатии, иначе телефон его не разрешит
  }

  function changeVoice(code) {
    voice.language = code;
    voice.isOn = true;
    refresh();
    check();
  }

  function onVisibility() {
    if (!shown) return;
    if (document.hidden) {
      shown.content.pause();
      voice.pause();
    } else if (!isAway) {
      shown.content.play();
    }
  }

  return { element, openCamera, openPreview, stop };
}
