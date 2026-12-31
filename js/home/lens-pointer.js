// Как линзой управляют: мышь ведёт её за собой, палец тянет, нажатие на сувенир подзывает.
import { hapticRail } from '../lib/haptic-rail.js';
import { tick } from '../lib/haptics.js';
import { clamp } from '../lib/motion.js';
import { BEZEL, TALL } from './lens-view.js';
import { spotAt } from './lens-math.js';

const SLACK = 10; // px: палец сдвинулся меньше — он ещё нажимает, а не тянет
const PAUSE = 140; // мс: палец остановился — телефон садится на ближайший сувенир

export function controlLens(lens, stage) {
  let pointer = 'mouse';
  let dragged = false;
  let pause = 0;
  // Палец на телефоне: from — где встал, at — где был последний раз, dx и dy — от него до середины телефона.
  let grip = null;
  let felt = null; // сувенир под телефоном: сменился — щелчок

  const place = ({ clientX, clientY }) => {
    const box = stage.getBoundingClientRect();
    return [clientX - box.left, clientY - box.top];
  };
  const moved = (event, point) => Math.hypot(event.clientX - point.clientX, event.clientY - point.clientY);

  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    pointer = event.pointerType;
    dragged = false;
    if (pointer === 'mouse' || !lens.scene || !lens.body.contains(event.target)) return;
    grip = { id: event.pointerId, from: event, at: event, dx: 0, dy: 0 };
    lens.hold(true);
  });

  stage.addEventListener('pointermove', (event) => {
    if (!lens.scene) return;
    if (event.pointerType === 'mouse') {
      if (!lens.held) lens.hold(true);
      leadMouse(lens, ...place(event));
    } else if (grip?.id === event.pointerId) {
      drag(event);
    }
  });

  function drag(event) {
    const [x, y] = place(event);
    const starts = Boolean(grip.from);
    if (starts) {
      if (moved(event, grip.from) < SLACK) return;
      const [centreX, centreY] = lens.centre();
      Object.assign(grip, { from: null, dx: centreX - x, dy: centreY - y });
      felt = lens.found;
      if (!dragged) lens.body.setPointerCapture(event.pointerId);
      dragged = true;
    }
    const top = y + grip.dy;
    lens.follow(x + grip.dx, top, true);
    const { under } = lens.goal;
    if (under !== null && under !== felt) tick();
    felt = under;
    // Дальше края сцены палец листает страницу, иначе на телефоне в ней можно застрять.
    const beyond = Math.min(top, 0) + Math.max(top - lens.size.height, 0);
    if (beyond) scrollBy({ top: -beyond, behavior: 'instant' });
    if (!starts && moved(event, grip.at) < 4) return; // палец на месте всё равно дрожит
    grip.at = event;
    clearTimeout(pause);
    if (!beyond) pause = setTimeout(rest, PAUSE);
  }

  /** Палец остановился: садимся, но следующее движение снова потянет телефон. */
  function rest() {
    if (!grip) return;
    settle(lens);
    grip.from = grip.at;
  }

  function release() {
    if (!lens.held) return;
    settle(lens);
    lens.hold(false);
  }

  const lift = (event) => {
    if (grip?.id !== event.pointerId) return;
    grip = null;
    clearTimeout(pause);
    release();
  };
  stage.addEventListener('pointerup', lift);
  stage.addEventListener('pointercancel', lift);
  stage.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && release());
  // Долгое нажатие открыло бы меню ссылки и вырвало телефон из-под пальца.
  stage.addEventListener('contextmenu', (event) => {
    if (pointer !== 'mouse' && lens.body.contains(event.target)) event.preventDefault();
  });

  stage.addEventListener('click', (event) => {
    if (!lens.scene) return;
    const onLens = lens.body.contains(event.target);
    if (dragged || (onLens && lens.found === null)) { // тянули телефон или он ещё в пути: открывать нечего
      event.preventDefault();
      dragged = false;
      return;
    }
    const index = lens.tiles.indexOf(event.target.closest('.thing--alive'));
    if (pointer === 'mouse' || index < 0 || index === lens.goal.index) return;
    event.preventDefault(); // палец подозвал линзу, страницу откроет второе нажатие
    lens.clips.retry();
    tick();
    lens.travel(index);
    lens.hold(false);
  });

  // Клавиатура: линза приезжает к сувениру, на котором стоит фокус.
  stage.addEventListener('focusin', ({ target }) => {
    const index = lens.scene ? lens.tiles.indexOf(target.closest('.thing--alive')) : -1;
    if (index < 0 || !target.matches(':focus-visible')) return;
    lens.travel(index);
    lens.hold(true);
  });
  stage.addEventListener('focusout', release);

  hapticRail(lens.body, { onTap: () => lens.link.click() });
}

/** Остановились между сувенирами — на ближайший. */
function settle(lens) {
  if (lens.scene && lens.goal.index === null) lens.travel(spotAt(lens.spots, lens.goal.x, lens.goal.y, Infinity, null));
}

/** Мышь: под ней сувенир — линза садится на него и чуть наклоняется, нет — идёт следом. */
function leadMouse(lens, x, y) {
  const { spots, goal, size: { screen, raise } } = lens;
  const [centreX, centreY] = lens.centre();
  const onRaised = (width, height) => lens.up
    && Math.abs(x - centreX) * 2 < width * raise && Math.abs(y - centreY) * 2 < height * raise;
  const current = spots[goal.index];
  // Поднятый сувенир соседям под ним не уступает, а пустой край телефона вокруг него отдаёт.
  let index = current && onRaised(current.w, current.h) ? goal.index : spotAt(spots, x, y, 1, goal.index);
  if (index === null && onRaised(screen * (1 + BEZEL * 2), screen * (TALL + BEZEL * 2))) index = goal.index;
  if (index === null) {
    lens.follow(x, y);
    return;
  }
  const spot = spots[index];
  lens.travel(index, clamp(((spot.y - y) / spot.h) * 12, -6, 6), clamp(((x - spot.x) / spot.w) * 14, -7, 7));
}
