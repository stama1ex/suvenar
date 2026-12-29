import { CONTACTS, LANGUAGES, NAVIGATION, SECTIONS, catalogLink } from '../config.js';
import { loadCounts } from '../lib/data.js';
import { prepareDialog } from '../lib/dialog.js';
import { h, icon } from '../lib/dom.js';
import { emValue, lineEm } from '../lib/headline.js';
import { changeLanguage, lang, t } from '../lib/i18n.js';
import { currentPage } from './header.js';
import { themeMenu } from './menus.js';

/** Меню телефона: выезжает справа. */
export function mobileMenu() {
  const dialog = h('dialog', { class: 'drawer', 'aria-label': t('Header.menu'), autofocus: true, tabindex: -1 },
    h('nav', { class: 'drawer__nav' },
      sectionLinks(),
      h('p', { class: 'drawer__soon' }, `${t('Categories.ball.name')} — ${t('Site.soon')}`),
      h('ul', { class: 'drawer__pages' },
        h('li', {}, h('a', { href: 'index.html#how' }, t('Header.menu_how'))),
        NAVIGATION.map(pageLink))),
    h('div', { class: 'drawer__settings' }, languageRow(), themeMenu()));
  return prepareDialog(dialog, { swipe: 'right' });
}

function sectionLinks() {
  const names = SECTIONS.map(({ key }) => t(`Categories.${key}.name`));
  const counters = SECTIONS.map(() => h('sup', { class: 'drawer__count tabular' }));
  loadCounts()
    .then((counts) => SECTIONS.forEach(({ type }, i) => { counters[i].textContent = counts[type]; }))
    .catch(() => {});

  return h('ul', { class: 'drawer__sections', style: { '--word-em': emValue(Math.max(...names.map(lineEm))) } },
    SECTIONS.map(({ type, cover }, i) => h('li', {},
      h('a', { href: catalogLink(type), 'aria-current': document.body.dataset.section === type && 'page' },
        h('span', { class: 'headline' }, names[i], counters[i]),
        h('img', { src: cover, alt: '', decoding: 'async' })))));
}

function pageLink({ page, href, key }) {
  const link = h('a', { href, 'aria-current': page === currentPage && 'page' }, t(key));
  return h('li', {}, link, page === 'contacts' && quickContacts());
}

function quickContacts() {
  const contact = (href, label, iconName, outer) => h('a', {
    href,
    class: 'icon-button',
    title: label,
    'aria-label': label,
    ...(outer && { target: '_blank', rel: 'noopener noreferrer' }),
  }, icon(iconName));
  return [
    contact(CONTACTS.phoneLink, t('Header.contact_call'), 'phone'),
    contact(CONTACTS.telegram, t('Header.contact_telegram'), 'telegram', true),
    contact(CONTACTS.emailLink, t('Header.contact_email'), 'mail'),
  ];
}

function languageRow() {
  return h('div', { class: 'drawer__languages', role: 'group', 'aria-label': t('Header.language') },
    Object.entries(LANGUAGES).map(([code, name]) => h('button', {
      type: 'button',
      class: 'headline',
      lang: 'en',
      'aria-label': `${code.toUpperCase()} — ${name}`,
      'aria-pressed': String(code === lang),
      onclick: () => changeLanguage(code),
    }, code)));
}
