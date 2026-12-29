// Снимок экрана AR: показывает картинку и даёт сохранить её или отправить.
import { h, icon } from '../lib/dom.js';
import { t } from '../lib/i18n.js';

const NAME = 'suvenar.jpg';

/** Вызывать сразу после отрисовки кадра: позже браузер стирает холст. */
export async function savePhoto(canvas, parent) {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  const context = copy.getContext('2d');
  context.fillStyle = '#121217'; // без камеры фон холста прозрачный
  context.fillRect(0, 0, copy.width, copy.height);
  context.drawImage(canvas, 0, 0);
  const blob = await new Promise((resolve) => { copy.toBlob(resolve, 'image/jpeg', 0.9); });
  parent.append(photoSheet(new File([blob], NAME, { type: 'image/jpeg' })));
  parent.lastChild.querySelector('a').focus();
}

function photoSheet(file) {
  const url = URL.createObjectURL(file);
  const canShare = navigator.canShare?.({ files: [file] });
  const close = () => {
    sheet.remove();
    URL.revokeObjectURL(url);
  };
  const share = () => navigator.share({ files: [file] }).catch(() => {}); // человек передумал
  const sheet = h('div', { class: 'ar-photo' },
    h('img', { src: url, alt: '' }),
    h('div', { class: 'ar-photo__buttons' },
      h('a', { class: 'pill', href: url, download: NAME }, t('ARViewer.capture.save')),
      canShare && h('button', { type: 'button', class: 'pill pill--dark', onclick: share }, icon('share'), t('ARViewer.capture.share')),
      h('button', { type: 'button', class: 'pill pill--dark', onclick: close }, t('ARViewer.capture.close'))));
  return sheet;
}
