// Палец на ленте соседних товаров, только для айфона. Чтобы он щёлкал, поверх ленты лежит рельс
// (js/lib/haptic-rail.js), а рельс забирает касание себе, и Safari здесь ничего не листает.
// Поэтому листаем сами: вбок — ленту, вверх и вниз — страницу.
import { hapticRail } from '../lib/haptic-rail.js';
import { reducedMotion } from '../lib/motion.js';
import { Belt } from './belt.js';

const SLACK = 6; // px: палец сдвинулся меньше — направление ещё не выбрано
const SLOWING = 0.998; // доля скорости, что остаётся через миллисекунду: так гаснет прокрутка на айфоне
const PAUSED = 80; // мс: палец сначала остановился, а потом поднялся — страница дальше не катится

export function swipeRibbon(view, track, step, count) {
  const belt = new Belt(track, step, count);
  let finger = null; // { id, start, last, page, speed, way }: way — 'belt', 'page' или пусто
  let isStopping = false; // нажали на едущую ленту: остановили её, а не открыли товар
  let coasting = 0;

  hapticRail(view, {
    warm: true,
    onTap(x, y) {
      if (isStopping) return;
      const links = document.elementsFromPoint(x, y).map((element) => element.closest('a'));
      links.find((link) => link && track.contains(link))?.click();
    },
  });

  const find = (event) => [...event.changedTouches].find(({ identifier }) => identifier === finger?.id);
  const point = ({ clientX, clientY }, event) => ({ x: clientX, y: clientY, time: event.timeStamp });

  view.addEventListener('touchstart', (event) => {
    if (finger) return;
    const [touch] = event.changedTouches;
    isStopping = belt.isMoving && Math.abs(belt.speed) > 0.1;
    belt.touch();
    const start = point(touch, event);
    finger = { id: touch.identifier, start, last: start, page: scrollY, speed: { x: 0, y: 0 }, way: '' };
  }, { passive: true });

  view.addEventListener('touchmove', (event) => {
    const touch = find(event);
    if (!touch) return;
    const { start, last, speed } = finger;
    const now = point(touch, event);
    const time = Math.max(now.time - last.time, 1);
    for (const axis of ['x', 'y']) speed[axis] = speed[axis] * 0.4 + ((now[axis] - last[axis]) / time) * 0.6;
    finger.last = now;

    const [byX, byY] = [now.x - start.x, now.y - start.y];
    let step = now.x - last.x;
    if (!finger.way) {
      if (Math.max(Math.abs(byX), Math.abs(byY)) < SLACK) return;
      finger.way = Math.abs(byX) > Math.abs(byY) ? 'belt' : 'page';
      if (finger.way === 'belt') belt.lead(-Math.sign(byX));
      step = byX; // всё, что палец уже прошёл
    }
    if (finger.way === 'belt') belt.pull(-step, Math.abs(speed.x)); // палец влево — лента вперёд
    else scrollTo({ top: finger.page - byY, behavior: 'instant' });
  }, { passive: true });

  function onEnd(event) {
    if (!find(event)) return;
    const { way, speed, last } = finger;
    finger = null;
    belt.leave();
    const isFlick = event.type === 'touchend' && event.timeStamp - last.time < PAUSED && Math.abs(speed.y) > 0.05;
    if (way === 'page' && isFlick) coast(-speed.y);
    if (belt.isMoving && reducedMotion()) belt.stop();
  }
  view.addEventListener('touchend', onEnd, { passive: true });
  view.addEventListener('touchcancel', onEnd, { passive: true });

  /** Страница катится дальше сама, как после обычного смаха. */
  function coast(speed) {
    let before = performance.now();
    let top = scrollY;
    const next = (now) => {
      const time = Math.min(Math.max(now - before, 0), 40);
      before = now;
      top += speed * time;
      speed *= SLOWING ** time;
      scrollTo({ top, behavior: 'instant' });
      const end = document.documentElement.scrollHeight - innerHeight;
      if (Math.abs(speed) > 0.02 && top > 0 && top < end) coasting = requestAnimationFrame(next);
    };
    coasting = requestAnimationFrame(next);
  }

  // Коснулись экрана где угодно — страница останавливается. А кнопке со стрелкой лента нужна уже стоящей.
  addEventListener('touchstart', ({ target }) => {
    cancelAnimationFrame(coasting);
    if (belt.isMoving && !finger && target.closest('button')) belt.stop();
  }, { capture: true, passive: true });
}
