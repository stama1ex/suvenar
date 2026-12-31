import { ready } from '../app.js';
import { LANGUAGES } from '../config.js';
import { h, icon } from '../lib/dom.js';
import { changeLanguage, lang, t } from '../lib/i18n.js';
import { THEMES, currentTheme, setTheme } from '../lib/theme.js';

await ready;
document.querySelector('.menu-settings').append(
  choiceRow('globe', t('Header.language'), LANGUAGES, lang, changeLanguage),
  choiceRow('contrast', t('Header.menu_theme'), themeNames(), currentTheme(), setTheme),
);

function themeNames() {
  return Object.fromEntries(THEMES.map(({ name }) => [name, t(`ThemeToggle.${name}`)]));
}

/** Строка с выбором. Поверх неё лежит прозрачный системный список: телефон открывает своё привычное окно. */
function choiceRow(iconName, name, options, value, onPick) {
  const shown = h('span', {}, options[value]);
  const select = h('select', { 'aria-label': name },
    Object.entries(options).map(([key, label]) => h('option', { value: key, selected: key === value }, label)));
  select.addEventListener('change', () => {
    shown.textContent = options[select.value];
    onPick(select.value);
  });
  return h('label', { class: 'menu-row' },
    h('span', { class: 'menu-row__icon' }, icon(iconName)),
    h('span', { class: 'menu-row__name' }, name),
    h('span', { class: 'menu-row__value' }, shown, icon('chevron-right', 'icon menu-row__arrow')),
    select);
}
