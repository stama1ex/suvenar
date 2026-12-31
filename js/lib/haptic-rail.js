// Рельс: щелчки айфона, пока палец ведут по экрану. Поверх блока лежит невидимый переключатель
// длиннее экрана. Палец стоит в первой его четверти, tick() сдвигает переключатель, и палец
// оказывается в третьей. Для айфона это значит, что ручку провели через середину, и он щёлкает.
import { h } from './dom.js';
import { hasSwitch, hush, makeSwitch, useRail } from './haptics.js';

const LENGTH = 4000; // px: палец не должен дойти до конца
const SLACK = 6; // px: палец сдвинулся меньше — это нажатие
const NOTICE = 200; // мс после касания: только тогда айфон начинает следить за переключателем
const WARM = 30_000; // мс: сколько рельс остаётся тёплым после смаха

/**
 * Страница под пальцем здесь не листается, поэтому у area должно быть touch-action: none.
 * onTap(x, y) — просто нажали.
 * warm — для коротких смахов: они кончаются раньше, чем айфон начнёт следить. Перестаёт он, когда
 * палец поднялся, поэтому после смаха мы это событие отменяем: рельс «тёплый», и следующий смах
 * щёлкает сразу. Коснулись другого места — рельс остужаем, иначе он забрал бы чужое нажатие.
 */
export function hapticRail(area, { onTap, warm = false } = {}) {
  if (!hasSwitch) return;
  const input = makeSwitch();
  const rail = h('span', { class: 'haptic haptic--rail', 'aria-hidden': 'true' }, input);
  let quarter = 0.25;
  let isWarm = false;
  let isMoved = false;
  let start = { clientX: 0, clientY: 0 };
  let noticing = 0;
  let cooling = 0;

  function place(part) {
    quarter = part;
    input.style.left = `calc(50% - ${LENGTH * quarter}px)`;
    input.getBoundingClientRect(); // айфон должен узнать новое место сразу
  }

  function coolDown() {
    clearTimeout(noticing);
    clearTimeout(cooling);
    noticing = 0;
    input.checked = true; // переключили из кода — айфон перестаёт следить
    input.checked = false;
    isWarm = false;
    place(0.25);
  }

  function onStart({ touches }) {
    if (!isWarm) {
      input.checked = false;
      place(0.25);
    }
    useRail(() => place(1 - quarter));
    if (!warm) return;
    [start] = touches;
    isMoved = false;
    clearTimeout(noticing);
    clearTimeout(cooling);
    noticing = setTimeout(() => {
      noticing = 0;
      isWarm = true;
      place(0.25);
    }, NOTICE);
  }

  function onMove({ touches: [{ clientX, clientY }] }) {
    if (Math.hypot(clientX - start.clientX, clientY - start.clientY) > SLACK) isMoved = true;
  }

  function onEnd(event) {
    useRail(null);
    if (!warm) return;
    if (event.type === 'touchcancel') isMoved = true; // касание отобрала система, это не нажатие
    if (event.type === 'touchend' && isMoved && event.cancelable) {
      event.preventDefault();
      cooling = setTimeout(coolDown, WARM);
    } else {
      coolDown();
    }
  }

  function onTouchElsewhere({ target }) {
    if (rail.contains(target) || !(isWarm || noticing)) return;
    const isEarly = noticing !== 0;
    coolDown();
    if (isEarly) cooling = setTimeout(coolDown, NOTICE); // айфон ещё только собирался следить
  }

  input.style.width = `${LENGTH}px`;
  place(0.25);
  const early = { capture: true, passive: !warm }; // раньше самого переключателя; не passive — чтобы отменить
  rail.addEventListener('touchstart', onStart, early);
  rail.addEventListener('touchend', onEnd, early);
  rail.addEventListener('touchcancel', onEnd, early);
  if (warm) {
    rail.addEventListener('touchmove', onMove, { passive: true });
    addEventListener('touchstart', onTouchElsewhere, { capture: true, passive: true });
  }
  rail.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!isMoved) onTap?.(start.clientX, start.clientY);
  });
  rail.addEventListener('input', hush);
  rail.addEventListener('change', hush);
  area.append(rail);
}
