import { NAVIGATION } from '../config.js';
import { h, icon } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { watchItems } from '../lib/store.js';
import { languageMenu, themeMenu } from './menus.js';
import { souvenirTiles } from './souvenir-tiles.js';

export const currentPage = document.body.dataset.page;

/** Знак и надпись бренда, ведут на главную. */
export function brandLink() {
  const word = icon('brand-word', 'brand__word');
  word.removeAttribute('aria-hidden');
  word.setAttribute('role', 'img');
  word.setAttribute('aria-label', t('Header.logo'));
  return h('a', { href: 'index.html', class: 'brand' }, icon('brand-mark', 'brand__mark'), word);
}

/** Счётчик списка: обновляется сам, при пустом списке не виден. */
export function requestCount() {
  const badge = h('span', { class: 'count-badge tabular' });
  watchItems((items) => {
    badge.textContent = items.length > 99 ? '99+' : items.length;
    badge.hidden = items.length === 0;
  });
  return badge;
}

export function renderHeader(header) {
  const { button, panel, scrim } = souvenirsMenu(header);
  const links = NAVIGATION.map(({ page, href, key }) => h('li', {},
    h('a', { href, class: 'site-nav__link', 'aria-current': page === currentPage && 'page' }, t(key))));

  header.replaceChildren(
    h('div', { class: 'container site-header__bar' },
      brandLink(),
      h('div', { class: 'site-header__tools' },
        h('nav', { class: 'site-nav', 'aria-label': t('Header.menu') }, h('ul', {}, h('li', {}, button), links)),
        h('span', { class: 'site-header__divider', 'aria-hidden': 'true' }),
        h('a', {
          href: 'request.html',
          class: 'bar-button',
          title: t('Site.nav.request'),
          'aria-current': currentPage === 'request' && 'page',
        }, icon('cart'), h('span', { class: 'bar-button__label' }, t('Site.nav.request')), requestCount()),
        themeMenu(),
        languageMenu())),
    panel,
  );
  header.after(scrim);
}

/** Меню «Сувениры» на всю ширину. Открывается нажатием, а не наведением. */
function souvenirsMenu(header) {
  const panel = h('div', { id: 'souvenirs-panel', class: 'souvenirs-panel', hidden: true });
  const scrim = h('div', { class: 'scrim', 'aria-hidden': 'true' });
  const button = h('button', {
    type: 'button',
    class: 'site-nav__link',
    'aria-expanded': 'false',
    'aria-controls': 'souvenirs-panel',
    'aria-current': ['souvenirs', 'catalog'].includes(currentPage) && 'true',
  }, t('Header.categories'), icon('chevron-down', 'icon site-nav__arrow'));

  const toggle = (open) => {
    if (open && !panel.hasChildNodes()) panel.append(h('div', { class: 'container' }, souvenirTiles()));
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    header.classList.toggle('has-open-menu', open);
    scrim.classList.toggle('is-visible', open);
  };

  button.addEventListener('click', () => toggle(panel.hidden));
  scrim.addEventListener('click', () => toggle(false));
  header.addEventListener('focusout', ({ relatedTarget }) => {
    if (relatedTarget && !header.contains(relatedTarget)) toggle(false);
  });
  document.addEventListener('pointerdown', ({ target }) => {
    if (!panel.hidden && !header.contains(target)) toggle(false);
  });
  document.addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape' || panel.hidden) return;
    toggle(false);
    button.focus();
  });
  return { button, panel, scrim };
}
