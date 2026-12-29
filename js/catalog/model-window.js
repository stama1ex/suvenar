// Окно каталога, в котором сувенир из шапки осматривают в 3D.
import { closeButton, closeDialog, prepareDialog } from '../lib/dialog.js';
import { h, icon } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { createViewer } from '../three/viewer.js';

/** Возвращает окно и функцию, которую вызывают при открытии. */
export function createModelWindow(example) {
  const viewer = createViewer({ ...example, zoom: true, failed: t('ExampleBlock.model_failed') });
  const note = (iconName, key) => h('p', {}, icon(iconName), t(`ExampleBlock.${key}`));
  const dialog = prepareDialog(h('dialog', { class: 'window model-window', 'aria-labelledby': 'model-title', autofocus: true, tabindex: -1 }));
  dialog.append(
    h('div', { class: 'model-window__view' },
      viewer.element,
      h('div', { class: 'model-window__title' },
        h('h2', { class: 'headline', id: 'model-title' }, t('ExampleBlock.try_product')),
        h('p', { class: 'muted' }, t('ExampleBlock.try_hint')))),
    h('div', { class: 'model-window__notes muted' },
      note('hand', 'drag_hint'),
      example.still ? '' : note('qr', 'ar_note'), // без QR-кода сувенир не оживает
      h('button', { type: 'button', class: 'button button--ghost', onclick: () => closeDialog(dialog) }, t('ARViewer.close'))),
    closeButton(dialog),
  );
  dialog.addEventListener('close', viewer.stop); // закрытое окно не держит память видеокарты
  document.body.append(dialog);
  return { dialog, start: viewer.start };
}
