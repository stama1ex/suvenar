// «Попробуйте»: метка для камеры телефона и тот же магнит, который можно крутить.
import { AR_ENABLED, MODELS_ENABLED } from '../config.js';
import { watchVisible } from '../lib/video.js';
import { hasWebGL } from '../lib/webgl.js';
import { createViewer } from '../three/viewer.js';

const FREE_AFTER = 2500; // блок ушёл с экрана — через столько мс освобождаем память
const HINT_TIME = 9000; // сколько показывать, что магнит можно тянуть

export function startTry(section) {
  const hasModel = MODELS_ENABLED && hasWebGL();
  if (!AR_ENABLED && !hasModel) {
    section.remove();
    return;
  }
  const stage = section.querySelector('.try__stage');
  const tabs = [...section.querySelectorAll('[role="tab"]')];
  const hasMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const nudge = section.querySelector('.try__nudge');
  const viewer = createViewer({
    picture: 'img/examples/m01-front.webp',
    model: 'models/m01.glb',
    onSway: (turn) => nudge.style.setProperty('--turn', turn.toFixed(3)), // курсор ходит вместе с магнитом
  });
  section.querySelector('#try-model').prepend(viewer.element);
  let mode = '';
  let near = false;
  let timer = 0;

  function show(next) {
    mode = next;
    for (const tab of tabs) {
      const isOpen = tab.dataset.mode === mode;
      tab.setAttribute('aria-selected', isOpen);
      tab.tabIndex = isOpen ? 0 : -1;
      section.querySelector(`#${tab.getAttribute('aria-controls')}`).inert = !isOpen;
    }
    section.classList.toggle('is-model', mode === 'model');
    loadIfNeeded();
  }

  function loadIfNeeded() {
    if (near && mode === 'model') viewer.start();
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => show(tab.dataset.mode));
    tab.addEventListener('keydown', ({ key }) => {
      if (key !== 'ArrowLeft' && key !== 'ArrowRight') return;
      const other = tabs.find((item) => item !== tab);
      show(other.dataset.mode);
      other.focus();
    });
  }
  section.querySelector('.try__show').addEventListener('click', () => show('marker'));

  // С телефона свой экран не отсканировать, поэтому там сразу открыта модель.
  if (!hasModel) show('marker');
  else show(AR_ENABLED && hasMouse ? 'marker' : 'model');
  section.classList.toggle('is-single', !AR_ENABLED || !hasModel);
  section.classList.toggle('is-model-only', !AR_ENABLED);

  watchVisible(stage, (isNear) => {
    near = isNear;
    clearTimeout(timer);
    if (isNear) loadIfNeeded();
    else timer = setTimeout(viewer.stop, FREE_AFTER);
  }, '100% 0px');
  watchVisible(stage, (visible) => {
    viewer.setRunning(visible);
    stage.classList.toggle('is-active', visible);
  });
  if (hasMouse) showNudge(viewer.element, nudge);
}

/** Дуга с курсором: один раз подсказывает, что магнит можно тянуть. Уходит после касания. */
function showNudge(element, nudge) {
  const hide = () => nudge.classList.remove('is-shown');
  const show = () => {
    if (element.dataset.state !== 'ready') return;
    element.removeEventListener('statechange', show);
    nudge.classList.add('is-shown');
    setTimeout(hide, HINT_TIME);
  };
  element.addEventListener('statechange', show);
  element.addEventListener('pointerdown', hide);
}
