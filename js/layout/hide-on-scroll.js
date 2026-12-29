const THRESHOLD = 16; // столько пикселей пути в одну сторону, чтобы это было намерением

/** Прячет нижнюю панель при прокрутке вниз и возвращает при прокрутке вверх. */
export function hideOnScroll(bar) {
  let lastY = scrollY;
  let travel = 0;

  addEventListener('scroll', () => {
    const y = Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight));
    const step = y - lastY;
    lastY = y;
    if (Math.abs(step) > innerHeight * 0.6) return; // прыжок по ссылке, а не прокрутка
    travel = Math.sign(step) === Math.sign(travel) ? travel + step : step;
    if (y < 60 || travel < -THRESHOLD) bar.classList.remove('is-hidden');
    else if (travel > THRESHOLD && !isBusy()) bar.classList.add('is-hidden');
  }, { passive: true });

  document.addEventListener('focusin', () => {
    if (isBusy()) bar.classList.remove('is-hidden');
  });
}

/** Панель остаётся на месте, пока открыто окно или человек печатает. */
function isBusy() {
  return Boolean(document.querySelector('dialog[open]')) || document.activeElement.matches('input, textarea, select');
}
