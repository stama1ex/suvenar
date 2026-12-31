// Нижнее меню телефона. Разметка и ссылки лежат в HTML, здесь — счётчик списка, переходы и стекло.
import { isPhoneLayout, reducedMotion } from '../lib/motion.js';
import { requestCount } from './header.js';

const nav = document.querySelector('.bottom-nav');
const tabs = [...nav.querySelectorAll('.bottom-nav__tab')];
const openTab = tabs.find((tab) => tab.ariaCurrent);

export function startBottomNav() {
  nav.querySelector('[data-icon="cart"] .bottom-nav__icon').append(requestCount());
  nav.addEventListener('click', onClick);
  // «Назад» возвращает страницу такой, какой её оставили: снова зажигаем её вкладку.
  addEventListener('pageshow', ({ persisted }) => persisted && light(openTab));
  whenQuiet(startGlass);
}

function onClick(event) {
  const tab = event.target.closest('.bottom-nav__tab');
  if (!tab || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (tab.ariaCurrent === 'page') { // мы уже здесь: возвращаемся наверх
    event.preventDefault();
    scrollTo({ top: 0 });
  } else {
    light(tab); // вкладка загорается сразу, не дожидаясь новой страницы
  }
}

function light(tab) {
  for (const other of tabs) other.toggleAttribute('data-active', other === tab);
}

/** Стекло — украшение: ждём, пока страница загрузится и освободится. */
function whenQuiet(action) {
  const wait = () => (window.requestIdleCallback ? requestIdleCallback(action, { timeout: 2000 }) : setTimeout(action, 300));
  if (document.readyState === 'complete') wait();
  else addEventListener('load', wait, { once: true });
}

/** Без WebGL2, с отключённой анимацией или на широком экране остаются обычные ссылки. */
async function startGlass() {
  if (!window.WebGL2RenderingContext || reducedMotion()) return;
  if (!isPhoneLayout()) {
    matchMedia('(max-width: 1023.98px)').addEventListener('change', startGlass, { once: true });
    return;
  }
  try {
    const { startNavGlass } = await import('../glass/nav-glass.js');
    await startNavGlass(nav);
  } catch (error) {
    console.warn('Стекло меню:', error);
  }
}
