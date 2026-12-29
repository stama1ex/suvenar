// Нижняя панель телефона и окна, которые она открывает: выбор сувениров и меню.
import { h, icon } from '../lib/dom.js';
import { closeDialog, openDialog, prepareDialog } from '../lib/dialog.js';
import { emValue, lineEm } from '../lib/headline.js';
import { t } from '../lib/i18n.js';
import { currentPage, requestCount } from './header.js';
import { hideOnScroll } from './hide-on-scroll.js';
import { mobileMenu } from './mobile-menu.js';
import { souvenirTiles } from './souvenir-tiles.js';

export function renderBottomNav() {
  const nav = h('nav', { class: 'bottom-nav', 'aria-label': t('Header.bottom_nav') },
    h('div', { class: 'bottom-nav__tabs' },
      tabLink('index.html', 'home', t('Header.tab_home'), currentPage === 'home'),
      tabButton('grid', t('Header.categories'), souvenirPicker, currentPage === 'catalog'),
      tabLink('where-to-buy.html', 'pin', t('Header.tab_where'), currentPage === 'where-to-buy'),
      tabLink('request.html', 'list', t('Site.nav.list'), currentPage === 'request', requestCount()),
      tabButton('menu', t('Header.menu'), mobileMenu)));
  document.body.append(nav);
  hideOnScroll(nav);
}

const tabFace = (iconName, label, badge) => [
  h('span', { class: 'bottom-nav__icon' }, icon(iconName), badge),
  h('span', { class: 'bottom-nav__label' }, label),
];

function tabLink(href, iconName, label, active, badge) {
  const link = h('a', { href, class: 'bottom-nav__tab', 'aria-current': active && 'page' }, tabFace(iconName, label, badge));
  link.addEventListener('click', (event) => {
    if (!active) return;
    event.preventDefault(); // мы уже здесь: возвращаемся наверх
    scrollTo({ top: 0 });
  });
  return link;
}

/** Окно строится при первом нажатии. */
function tabButton(iconName, label, build, active = false) {
  let dialog = null;
  const button = h('button', {
    type: 'button',
    class: 'bottom-nav__tab',
    'aria-haspopup': 'dialog',
    'aria-current': active && 'true',
  }, tabFace(iconName, label));
  button.addEventListener('click', () => {
    if (!dialog) {
      dialog = build();
      document.body.append(dialog);
    }
    openDialog(dialog);
  });
  return button;
}

function souvenirPicker() {
  const title = t('Header.picker_title');
  const dialog = h('dialog', { class: 'sheet', 'aria-labelledby': 'picker-title', autofocus: true, tabindex: -1, style: { '--title-em': emValue(lineEm(title)) } });
  dialog.append(
    h('button', { type: 'button', class: 'sheet__handle', 'aria-label': t('ARViewer.close'), onclick: () => closeDialog(dialog) }),
    h('h2', { id: 'picker-title', class: 'headline sheet__title' }, title),
    h('div', { class: 'dialog__scroll' }, souvenirTiles()),
  );
  return prepareDialog(dialog, { swipe: 'down' });
}
