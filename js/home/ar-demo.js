// «Посмотреть без камеры» на главной: магнит оживает в окне, не уводя со страницы.
import { loadItems } from '../ar/items.js';
import { createScreen } from '../ar/screen.js';
import { AR_ENABLED } from '../config.js';
import { closeButton, openDialog, prepareDialog } from '../lib/dialog.js';
import { h } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { hasAnyWebGL } from '../lib/webgl.js';

/** Без AR ссылки остаются обычными: они ведут на ar.html, там есть ролики. */
export function startArDemo(links) {
  if (!AR_ENABLED || !hasAnyWebGL()) return;
  let demo = null;
  for (const link of links) {
    link.addEventListener('click', async (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return; // открывают в новой вкладке
      event.preventDefault();
      try {
        const [item] = await loadItems(); // первый в списке — магнит M01, он же на главной
        demo ??= createDemo(item);
        openDialog(demo.dialog);
        demo.screen.openPreview(item);
      } catch {
        location.href = link.href;
      }
    });
  }
}

function createDemo(item) {
  const screen = createScreen([item]);
  const dialog = prepareDialog(h('dialog', { class: 'window ar-demo', 'aria-labelledby': 'ar-demo-title', autofocus: true, tabindex: -1 },
    h('h2', { class: 'headline', id: 'ar-demo-title' }, t('HomePage.how_preview_title')),
    h('p', { class: 'muted' }, t('HomePage.how_preview_description')),
    h('div', { class: 'ar-demo__view' }, screen.element)));
  dialog.append(closeButton(dialog));
  dialog.addEventListener('close', screen.stop);
  document.body.append(dialog);
  return { screen, dialog };
}
