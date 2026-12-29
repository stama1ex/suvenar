// Окно AR во весь экран. Закрыли окно — камера, звук и память видеокарты освобождаются.
import { closeButton, closeDialog, openDialog, prepareDialog } from '../lib/dialog.js';
import { h } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { createScreen } from './screen.js';

export function createArWindow(items) {
  const screen = createScreen(items);
  screen.element.classList.add('has-camera');
  const dialog = prepareDialog(h('dialog', { class: 'ar-window', 'aria-label': t('Site.ar.title'), autofocus: true, tabindex: -1 }));
  dialog.append(screen.element, closeButton(dialog));
  dialog.addEventListener('close', screen.stop);
  document.body.append(dialog);

  // Ушли со страницы: камеру выключаем сразу. Вернулись кнопкой «Назад» — закрываем пустое окно.
  addEventListener('pagehide', screen.stop);
  addEventListener('pageshow', ({ persisted }) => {
    if (persisted) closeDialog(dialog);
  });

  return {
    openCamera() {
      openDialog(dialog);
      screen.openCamera();
    },
    openPreview(item) {
      openDialog(dialog);
      screen.openPreview(item);
    },
  };
}
