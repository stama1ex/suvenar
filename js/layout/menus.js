// Маленькие выпадающие меню: тема и язык. Построены на popover, поэтому нажатие мимо и Esc закрывают их сами.
import { LANGUAGES } from '../config.js';
import { h, icon } from '../lib/dom.js';
import { changeLanguage, lang, t } from '../lib/i18n.js';
import { THEMES, currentTheme, setTheme, shownTheme } from '../lib/theme.js';

let menuCount = 0;

/** Кнопка и список под ней. renderItems вызывается при каждом открытии: отметка всегда верная. */
function dropdown({ label, face, renderItems }) {
  const id = `menu-${++menuCount}`;
  const list = h('div', { id, class: 'dropdown', popover: 'auto', role: 'group', 'aria-label': label });
  const button = h('button', {
    type: 'button',
    class: 'icon-button',
    title: label,
    'aria-label': label,
    'aria-expanded': 'false',
    popovertarget: id,
  }, face);

  list.addEventListener('beforetoggle', ({ newState }) => {
    button.setAttribute('aria-expanded', String(newState === 'open'));
    if (newState === 'open') list.replaceChildren(...renderItems(() => list.hidePopover()));
  });
  list.addEventListener('toggle', ({ newState }) => {
    if (newState === 'open') placeUnder(button, list);
  });
  return h('span', {}, button, list);
}

/** Ставит список под кнопкой, а если внизу нет места — над ней. */
function placeUnder(button, list) {
  const box = button.getBoundingClientRect();
  const left = Math.max(8, box.right - list.offsetWidth);
  const fitsBelow = box.bottom + list.offsetHeight + 8 < innerHeight;
  list.style.left = `${left}px`;
  list.style.top = `${fitsBelow ? box.bottom + 4 : box.top - list.offsetHeight - 4}px`;
}

function dropdownItem({ selected, onPick, attributes }, ...content) {
  return h('button', {
    type: 'button',
    class: 'dropdown__item',
    'aria-pressed': String(selected),
    onclick: onPick,
    ...attributes,
  }, ...content, selected && icon('check', 'icon dropdown__check'));
}

export function themeMenu() {
  const shownIcon = () => icon(THEMES.find(({ name }) => name === shownTheme()).icon);
  const face = h('span', {}, shownIcon());
  document.addEventListener('themechange', () => face.replaceChildren(shownIcon()));

  return dropdown({
    label: t('ThemeToggle.toggle'),
    face,
    renderItems: (close) => THEMES.map((theme) => dropdownItem({
      selected: theme.name === currentTheme(),
      onPick: () => {
        setTheme(theme.name);
        close();
      },
    }, icon(theme.icon), t(`ThemeToggle.${theme.name}`))),
  });
}

export function languageMenu() {
  return dropdown({
    label: `${lang.toUpperCase()} — ${t('Header.language')}`,
    face: h('span', { class: 'language-code', lang: 'en' }, lang),
    renderItems: () => Object.entries(LANGUAGES).map(([code, name]) => dropdownItem({
      selected: code === lang,
      onPick: () => changeLanguage(code),
      attributes: { lang: code },
    }, h('span', { class: 'dropdown__code', lang: 'en' }, code), name)),
  });
}
