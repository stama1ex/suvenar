import { LANGUAGES } from '../config.js';
import { formatText } from './format.js';

// Язык уже выбран в js/boot.js: ?lang= в адресе, затем память браузера, затем румынский.
export const lang = document.documentElement.lang;

let texts = {};

export async function loadTexts() {
  const response = await fetch(new URL(`../../i18n/${lang}.json`, import.meta.url));
  if (!response.ok) throw new Error(`Переводы: ${response.status}`);
  texts = await response.json();
}

/** Строка перевода по пути: t('Header.menu') или t('Header.models_count', { count: 5 }). */
export function t(path, values = {}) {
  const text = path.split('.').reduce((branch, key) => branch?.[key], texts);
  if (typeof text !== 'string') {
    console.warn('Нет перевода:', path);
    return path;
  }
  return formatText(text, values, lang);
}

/** Значение из данных: строка для всех языков или объект { ro, ru, … }. */
export const pick = (value) => (typeof value === 'object' && value ? value[lang] || value.ro : value ?? '');

/** Переводит готовую разметку: data-i18n — текст, data-i18n-attr — «атрибут:ключ; атрибут:ключ». */
export function translate(root = document) {
  for (const element of root.querySelectorAll('[data-i18n]')) {
    element.textContent = t(element.dataset.i18n);
  }
  for (const element of root.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of element.dataset.i18nAttr.split(';')) {
      const [name, path] = pair.split(':').map((part) => part.trim());
      element.setAttribute(name, t(path));
    }
  }
}

/** Меняет язык: запоминает выбор и открывает эту же страницу заново. */
export function changeLanguage(next) {
  if (next === lang || !LANGUAGES[next]) return;
  const address = new URL(location.href);
  try {
    localStorage.setItem('lang', next);
    address.searchParams.delete('lang');
  } catch {
    address.searchParams.set('lang', next); // память закрыта — передаём язык в адресе
  }
  history.replaceState(history.state, '', address);
  location.reload();
}

export const formatNumber = (value) => new Intl.NumberFormat(lang).format(value);
