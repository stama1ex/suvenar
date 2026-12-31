// Слои экрана AR: загрузка, поиск, показ, ошибка. Здесь только разметка, поведение — в screen.js.
import { LANGUAGES } from '../config.js';
import { h, icon } from '../lib/dom.js';
import { hapticTap } from '../lib/haptics.js';
import { t } from '../lib/i18n.js';
import { isInsideApp } from './device.js';

// Причины, в которых чаще виновато приложение, открывшее ссылку, чем сам телефон.
const APP_REASONS = ['permission', 'cameraStall', 'unsupported', 'noCamera', 'unknown'];

const text = (key, values) => t(`ARViewer.${key}`, values);

const thumbs = (items) => h('span', { class: 'ar-thumbs', 'aria-hidden': 'true' },
  items.map((item) => h('img', { src: item.thumb, alt: '' })));

function pill(iconName, label, onclick, extra = '') {
  return h('button', { type: 'button', class: `pill ${extra}`, onclick }, iconName && icon(iconName), h('span', {}, label));
}

function roundButton(iconName, label, onclick) {
  return h('button', { type: 'button', class: 'ar-round', 'aria-label': label, onclick }, icon(iconName));
}

export function loadingLayer() {
  const label = h('p', { id: 'ar-loading', role: 'status' });
  const bar = h('div', { class: 'ar-bar', role: 'progressbar', 'aria-labelledby': 'ar-loading', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i'));
  const spinner = h('span', { class: 'ar-spinner', 'aria-hidden': 'true' });
  const button = pill('camera', text('loading.tapButton'), null);
  const waitForTap = (waits) => {
    spinner.hidden = bar.hidden = waits;
    button.hidden = !waits;
  };
  return {
    element: h('div', { class: 'ar-layer ar-loading' }, spinner, label, bar, button),
    /** Видео камеры телефон пускает только по нажатию: вместо полосы — просьба и кнопка. */
    askTap(onTap) {
      label.textContent = text('loading.tap');
      button.onclick = onTap;
      waitForTap(true);
    },
    show(message, part) {
      waitForTap(false);
      label.textContent = message;
      bar.setAttribute('aria-valuenow', Math.round(part * 100));
      bar.style.setProperty('--part', Math.max(0.08, part)); // пустая полоса выглядит как поломка
    },
  };
}

/** Поиск: что делать, уголки видоискателя и советы, если сувенир долго не находится. */
export function scanLayer(items, { onPreview }) {
  const tips = h('div', { class: 'ar-tips', hidden: true },
    h('div', { class: 'ar-tips__head' },
      thumbs(items.slice(0, 4)),
      h('div', {},
        h('p', { class: 'ar-tips__title' }, text('hint.titleGroup')),
        h('ul', {}, ['whole', 'distance', 'light'].map((key) => h('li', {}, text(`hint.${key}`)))))),
    pill('', text('preview.button'), onPreview, 'pill--small'),
    h('button', { type: 'button', class: 'ar-tips__close', 'aria-label': text('hint.close'), onclick: () => { tips.hidden = true; } }, icon('close')));
  return {
    element: h('div', { class: 'ar-layer ar-scan' },
      h('p', { class: 'ar-note', role: 'status' }, thumbs(items.slice(0, 3)), text('scanning.targetGroup')),
      h('div', { class: 'ar-frame', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('b')),
      tips),
    tips,
  };
}

/** Показ: название, выбор сувенира (без камеры), звук, язык озвучки, снимок и повтор. */
export function showLayer(items, actions) {
  const title = h('p', { class: 'ar-name', role: 'status' });
  const picker = h('div', { class: 'ar-picker', role: 'group', 'aria-label': text('hint.titleGroup') },
    items.map((item) => h('button', { type: 'button', 'aria-label': item.name, dataset: { id: item.id }, onclick: () => actions.onPick(item) },
      h('img', { src: item.thumb, alt: '' }))));
  const rotate = h('p', { class: 'ar-note ar-rotate' }, text('preview.rotate'));
  const replay = pill('replay', text('end.replay'), actions.onReplay, 'ar-replay');
  const camera = pill('camera', text('preview.camera'), actions.onCamera, 'pill--dark ar-to-camera');
  const sound = roundButton('sound-off', text('sound.on'), actions.onSound);
  const speech = h('button', { type: 'button', class: 'ar-round ar-speech', 'aria-expanded': 'false', onclick: () => toggleLanguages() }, icon('speech'), h('span'));
  const languages = h('div', { class: 'ar-languages', role: 'group', 'aria-label': text('audio.language'), hidden: true },
    Object.entries(LANGUAGES).map(([code, name]) => h('button', {
      type: 'button', lang: code, dataset: { code },
      onclick: () => {
        actions.onLanguage(code);
        toggleLanguages();
      },
    }, name)));
  const shutter = hapticTap(h('button', { type: 'button', class: 'ar-shutter', 'aria-label': text('capture.photo'), onclick: actions.onPhoto }));

  function toggleLanguages(open = languages.hidden) {
    languages.hidden = !open;
    speech.setAttribute('aria-expanded', String(open));
  }

  return {
    element: h('div', { class: 'ar-layer ar-show' },
      h('div', { class: 'ar-show__top' }, items.length > 1 && picker, title, rotate),
      h('div', { class: 'ar-show__bottom' },
        replay, camera, languages,
        h('div', { class: 'ar-bottom' }, h('span'), shutter, h('span', {}, sound, speech)))),
    replay,
    /** Подписи и кнопки под сувенир, который сейчас на экране. */
    update(item, voice) {
      title.textContent = item.name;
      for (const button of picker.children) {
        const isPicked = button.dataset.id === item.id;
        button.setAttribute('aria-pressed', String(isPicked));
        if (isPicked) picker.scrollLeft = button.offsetLeft - picker.clientWidth / 2;
      }
      sound.hidden = !item.voice;
      speech.hidden = !item.voice;
      if (!item.voice) toggleLanguages(false);
      sound.replaceChildren(icon(voice.isOn ? 'sound-on' : 'sound-off'));
      sound.setAttribute('aria-label', text(voice.isOn ? 'sound.off' : 'sound.on'));
      speech.lastChild.textContent = voice.language.toUpperCase();
      speech.setAttribute('aria-label', `${text('audio.language')}: ${LANGUAGES[voice.language]}`);
      for (const button of languages.children) button.setAttribute('aria-pressed', String(button.dataset.code === voice.language));
    },
  };
}

export function errorLayer({ onRetry, onPreview }) {
  const reason = h('p');
  const retry = pill('replay', text('error.retry'), onRetry);
  const preview = pill('', text('preview.button'), onPreview, 'pill--dark');
  const app = h('div', { class: 'ar-error__app' }, h('b', {}, text('inapp.titleUnknown')), h('p', {}, text('inapp.text')));
  return {
    element: h('div', { class: 'ar-layer ar-error', role: 'alert' },
      h('span', { class: 'ar-error__icon' }, icon('camera')),
      h('p', { class: 'ar-error__title' }, text('error.title')),
      reason, retry, preview, app),
    show(key, canPreview) {
      reason.textContent = text(`error.${key}`);
      preview.hidden = !canPreview;
      app.hidden = !isInsideApp || !APP_REASONS.includes(key);
    },
  };
}
