// Виброотклик телефона: короткий щелчок, когда под пальцем что-то переключилось.
// Android вибрирует по команде. Айфон сайтам вибрацию не даёт, но сам щёлкает, когда палец
// двигает системный переключатель <input type="checkbox" switch>. Поэтому на айфоне
// невидимый переключатель лежит прямо под пальцем, поверх нашей кнопки. Щелчки по ходу
// движения пальца — в haptic-rail.js.
import { h } from './dom.js';

const TICK = 20; // мс: короче рука почти не чувствует
const GAP = 35; // мс: чаще щелчки сливаются в гул

const isTouch = matchMedia('(pointer: coarse)').matches;
const canVibrate = isTouch && 'vibrate' in navigator;
export const hasSwitch = isTouch && !canVibrate && 'switch' in HTMLInputElement.prototype && CSS.supports('-webkit-touch-callout', 'none');

let last = 0;
let flipRail = null; // есть, пока палец ведут по длинному переключателю

/** Палец на рельсе: теперь щёлкает он. null — палец поднялся. */
export const useRail = (flip) => { flipRail = flip; };

/** Один щелчок. */
export function tick() {
  if (flipRail) {
    flipRail();
    return;
  }
  const now = performance.now();
  if (!canVibrate || now - last < GAP) return;
  if (navigator.userActivation?.hasBeenActive === false) return; // до первого нажатия браузер вибрировать не даёт
  last = now;
  navigator.vibrate(TICK);
}

/** Готово: заявка ушла. Два щелчка, второй длиннее. */
export function doneTick() {
  if (canVibrate) navigator.vibrate([20, 70, 40]);
}

export const makeSwitch = () => h('input', { type: 'checkbox', switch: true, tabindex: -1 });
/** Свои события переключателя странице не нужны. */
export const hush = (event) => event.stopPropagation();

/**
 * Щелчок по нажатию на кнопку, у которой есть position: relative. Раскрытая кнопка (aria-expanded)
 * молчит: нажатие уже ничего не меняет. На айфоне поверх кнопки лежит подпись переключателя.
 */
export function hapticTap(button, { onlyIphone = false } = {}) {
  if (canVibrate && !onlyIphone) {
    button.addEventListener('click', () => button.ariaExpanded !== 'true' && tick(), { capture: true });
  }
  if (!hasSwitch) return button;

  const label = h('label', { class: 'haptic haptic--tap', 'aria-hidden': 'true' }, makeSwitch());
  label.addEventListener('click', (event) => {
    event.stopPropagation(); // иначе кнопка сработала бы дважды
    if (event.target !== label) return; // второе нажатие подпись сама шлёт переключателю
    if (button.disabled) event.preventDefault();
    else button.click();
  });
  label.addEventListener('input', hush);
  label.addEventListener('change', hush);
  button.append(label);
  return button;
}
