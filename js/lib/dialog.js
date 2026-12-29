// Окна на <dialog>: фокус внутри и Esc берёт на себя браузер. Здесь — плавное закрытие,
// закрытие нажатием мимо, кнопкой «Назад» и свайпом.
import { h, icon } from './dom.js';
import { t } from './i18n.js';

// После обновления страницы окно закрыто, а его шаг в истории остался: убираем пометку.
if (history.state?.dialog) history.replaceState(null, '', location.href);

/** Открывает окно и добавляет шаг в историю, чтобы «Назад» закрывала окно, а не страницу. */
export function openDialog(dialog, { address = location.href, keepHistory = false } = {}) {
  if (dialog.open) return;
  if (!keepHistory) history.pushState({ dialog: true }, '', address);
  dialog.showModal();
  if (dialog.hasAttribute('autofocus')) dialog.focus(); // фокус на само окно, а не на первую ссылку
  dialog.getBoundingClientRect(); // браузер запоминает начальное положение, иначе не будет движения
  dialog.classList.add('is-open');
}

export function closeDialog(dialog) {
  if (!dialog.open) return;
  if (history.state?.dialog) history.back(); // дальше сработает popstate
  else hide(dialog);
}

async function hide(dialog) {
  dialog.classList.remove('is-open');
  dialog.style.removeProperty('translate');
  dialog.style.removeProperty('transition');
  await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
  dialog.close();
}

window.addEventListener('popstate', ({ state }) => {
  if (state?.dialog) return;
  document.querySelectorAll('dialog[open]').forEach(hide);
});

/** Готовит окно. swipe: 'right' или 'down' — в какую сторону его смахивают. */
export function prepareDialog(dialog, { swipe } = {}) {
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeDialog(dialog);
  });
  dialog.addEventListener('close', () => {
    dialog.classList.remove('is-open');
    if (history.state?.dialog) history.back();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog(dialog);
    const link = event.target.closest('a[href]');
    const plainClick = event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey;
    if (!link || link.target || !plainClick || !link.protocol.startsWith('http')) return;
    // Шаг истории, который добавило окно, заменяем новой страницей.
    event.preventDefault();
    followLink(dialog, link.href);
  });
  if (swipe) addSwipe(dialog, swipe);
  return dialog;
}

function followLink(dialog, href) {
  const samePage = href.split('#')[0] === location.href.split('#')[0] && href.includes('#');
  if (!samePage) {
    location.replace(href);
    return;
  }
  closeDialog(dialog);
  dialog.addEventListener('close', () => {
    document.querySelector(new URL(href).hash)?.scrollIntoView();
  }, { once: true });
}

export function closeButton(dialog) {
  return h('button', {
    type: 'button',
    class: 'icon-button dialog__close',
    'aria-label': t('ARViewer.close'),
    onclick: () => closeDialog(dialog),
  }, icon('close'));
}

function addSwipe(dialog, direction) {
  const horizontal = direction === 'right';
  let start = null;

  dialog.addEventListener('touchstart', ({ touches }) => {
    const scrolled = !horizontal && dialog.querySelector('.dialog__scroll')?.scrollTop > 0;
    const free = touches.length === 1 && !scrolled && !touches[0].target.closest('canvas, input, textarea');
    start = free ? { x: touches[0].clientX, y: touches[0].clientY, time: Date.now(), active: false, travel: 0 } : null;
  }, { passive: true });

  dialog.addEventListener('touchmove', ({ touches }) => {
    if (!start) return;
    const dx = touches[0].clientX - start.x;
    const dy = touches[0].clientY - start.y;
    const [along, across] = horizontal ? [dx, dy] : [dy, dx];
    if (!start.active) {
      if (Math.abs(across) > 8 || along < -8) start = null; // это прокрутка, а не закрытие
      else if (along > 8) start.active = true;
      return;
    }
    start.travel = Math.max(0, along);
    dialog.style.transition = 'none';
    dialog.style.translate = horizontal ? `${start.travel}px 0` : `0 ${start.travel}px`;
  }, { passive: true });

  dialog.addEventListener('touchend', () => {
    if (!start?.active) return;
    const size = horizontal ? dialog.offsetWidth : dialog.offsetHeight;
    const quick = start.travel > 24 && start.travel / (Date.now() - start.time) > 0.35;
    dialog.style.removeProperty('transition');
    if (start.travel > size / 3 || quick) closeDialog(dialog);
    else dialog.style.removeProperty('translate');
    start = null;
  });
}
