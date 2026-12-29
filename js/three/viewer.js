// Место для 3D-модели: пока она грузится, видны её снимок и бегущая полоса, при ошибке — текст.
import { h, icon } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { freeCanvas, hasWebGL } from '../lib/webgl.js';

/** view — как модель стоит в кадре, см. createMagnetViewer. */
export function createViewer({ picture, failed = t('HomePage.ar_demo_failed'), ...view }) {
  const element = h('div', { class: 'viewer' },
    h('img', { class: 'viewer__picture', src: picture, alt: '', width: 640, height: 580, loading: 'lazy' }),
    h('div', { class: 'viewer__loading', role: 'status' }, t('HomePage.ar_demo_loading'), h('i')),
    h('p', { class: 'viewer__failed', role: 'status' }, icon('turn-3d'), failed));
  let viewer = null;
  let canvas = null;
  let running = true;
  let attempt = 0;

  /** loading — грузится, ready — можно крутить, failed — не получилось, пусто — только снимок. */
  function setState(state) {
    element.dataset.state = state;
    element.dispatchEvent(new Event('statechange'));
  }

  return {
    element,

    async start() {
      if (canvas) return;
      if (!hasWebGL()) {
        setState('failed');
        return;
      }
      const current = ++attempt;
      const own = h('canvas');
      canvas = own;
      element.append(own);
      setState('loading');
      try {
        const { createMagnetViewer } = await import('./magnet-viewer.js');
        const created = await createMagnetViewer(own, view);
        if (current !== attempt) {
          created.dispose();
          freeCanvas(own);
          return;
        }
        viewer = created;
        viewer.setRunning(running);
        setState('ready');
      } catch (error) {
        console.error(error);
        if (current === attempt) setState('failed');
      }
    },

    /** Освобождает память. Модель загрузится снова при следующем start(). */
    stop() {
      if (!canvas) return;
      attempt++;
      viewer?.dispose();
      if (viewer) freeCanvas(canvas);
      else canvas.remove();
      viewer = null;
      canvas = null;
      setState('');
    },

    setRunning(value) {
      running = value;
      viewer?.setRunning(value);
    },
  };
}
