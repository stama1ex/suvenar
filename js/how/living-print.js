// Финал блока: рисунок на магните оживает. Здесь решается, где сейчас линия и играет ли сцена за ней.
import { lerp, progress, smooth } from '../lib/motion.js';
import { materialsOf } from '../three/models.js';
import { addToEdge, addToPrint, createUniforms } from './living-shaders.js';
import { TIMES } from './timeline.js';

const BELOW = -0.05; // линия ещё под печатью
const ABOVE = 1.2; // линия уже над печатью
const NO_LINE = 9; // вино и листья взлетают выше печати, обрезать их больше не надо
const LEAST_TIME = 1.1; // секунды: быстрее линия не бежит, как бы резко ни прокрутили
const STILL_MOMENT = 25; // «меньше движения»: сцена стоит на секунде, где вино рисует сердце

/** prepare(root) готовит сцену к показу, wake() просит нарисовать кадр. */
export function createLivingPrint(magnet, { prepare, wake }) {
  const uniforms = createUniforms();
  const byName = (name) => materialsOf(magnet).find((material) => material.name === name);
  addToPrint(byName('Web_print'), uniforms);
  addToEdge(byName('Web_edge'), uniforms);
  let living = null;
  let state = 'waiting'; // → loading → ready или failed; gone — блок уже убрали
  let share = 0; // какая доля печати ожила
  let goal = 0;

  async function load() {
    state = 'loading';
    try {
      const { loadLivingScene } = await import('./living-scene.js');
      const loaded = await loadLivingScene(uniforms);
      if (state === 'gone') return;
      magnet.add(loaded.root);
      await prepare(loaded.root);
      living = loaded;
      state = 'ready';
    } catch (error) {
      console.error(error); // магнит останется просто магнитом
      state = 'failed';
    }
    wake();
  }

  return {
    share: () => share,
    /** Линии уже пора идти, а сцена ещё загружается. */
    isLate: (s) => s > TIMES.reveal[0] && state === 'loading',
    isOpening: () => share !== goal,
    isPlaying: () => share > 0,
    dispose: () => { state = 'gone'; },

    update(s, time, { near, reduced, mono }) {
      if (near && state === 'waiting') load();
      const wasPlaying = share > 0;
      goal = living ? progress(s, ...TIMES.reveal) : 0;
      share = reduced ? goal : Math.min(goal, share + time / LEAST_TIME);
      if (living && share > 0) {
        if (!wasPlaying) living.showAt(reduced ? STILL_MOMENT : 0);
        else if (near && !reduced) living.play(time);
      }
      if (living) living.root.visible = share > 0;

      uniforms.uHasScene.value = Number(share > 0);
      uniforms.uReveal.value = share === 1 ? NO_LINE : lerp(BELOW, ABOVE, share);
      uniforms.uRisen.value = smooth(share, 0.6, 1);
      uniforms.uLine.value = smooth(share, 0, 0.125) * (1 - smooth(share, 0.76, 0.96));
      uniforms.uLineColor.value.set(mono ? '#ffffff' : '#c585ed').multiplyScalar(2.4);
      uniforms.uPrint.value.copy(magnet.matrixWorld);
      uniforms.uPrintInverse.value.copy(magnet.matrixWorld).invert();
    },
  };
}
