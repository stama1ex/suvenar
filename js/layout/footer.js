import { CONTACTS, NAVIGATION, SECTIONS, catalogLink } from '../config.js';
import { h, icon, outerLink } from '../lib/dom.js';
import { lang, t } from '../lib/i18n.js';
import { channelBlock } from './channel.js';
import { brandLink } from './header.js';

// Обязательный текст конкурса: по-румынски и без изменений (регламент, статья 9 n).
const DISCLAIMER = 'Acest website a fost realizat în cadrul competiției „Tekwill Junior Ambassadors” organizată de '
  + 'proiectul „Tekwill în Fiecare Școală” și nu reflectă neapărat opinia proiectului.';

export function renderFooter(footer) {
  const wordmark = h('div', { class: 'site-footer__wordmark', 'aria-hidden': 'true' });
  wordmark.addEventListener('pointermove', ({ offsetX, offsetY }) => {
    wordmark.style.setProperty('--spot-x', `${offsetX}px`);
    wordmark.style.setProperty('--spot-y', `${offsetY}px`);
  });

  footer.replaceChildren(h('div', { class: 'container' },
    h('div', { class: 'site-footer__brand' }, brandLink()),
    h('div', { class: 'site-footer__grid' }, contactsColumn(), channelBlock(), catalogColumn(), companyColumn()),
    h('div', { class: 'site-footer__disclaimer' },
      h('p', { lang: 'ro' }, DISCLAIMER),
      lang !== 'ro' && h('p', { class: 'muted' }, t('Site.disclaimer'))),
    legalRow(),
    wordmark));
}

function contactsColumn() {
  return h('div', { class: 'site-footer__contacts' },
    h('h2', { class: 'site-footer__heading' }, t('Footer.contact')),
    h('a', { href: CONTACTS.phoneLink, class: 'poster-link tabular' }, CONTACTS.phone),
    h('a', { href: CONTACTS.emailLink, class: 'poster-link' }, CONTACTS.email),
    h('ul', { class: 'site-footer__socials' },
      h('li', {}, outerLink(CONTACTS.instagram, {}, icon('instagram'), 'Instagram')),
      h('li', {}, outerLink(CONTACTS.telegram, {}, icon('telegram'), 'Telegram'))));
}

function catalogColumn() {
  return column(t('Footer.catalog'), [
    ...SECTIONS.map(({ type, key }) => h('a', { href: catalogLink(type) }, t(`Categories.${key}.name`))),
    h('span', { class: 'muted' }, `${t('Categories.ball.name')} — ${t('Site.soon')}`),
  ]);
}

function companyColumn() {
  return column(t('Footer.company'), [
    h('a', { href: 'index.html#how' }, t('Footer.how')),
    ...NAVIGATION.map(({ href, key }) => h('a', { href }, t(key))),
    h('a', { href: 'project.html' }, t('Site.nav.project')),
  ]);
}

const column = (title, links) => h('nav', { 'aria-label': title },
  h('h2', { class: 'site-footer__heading' }, title),
  h('ul', { class: 'site-footer__list' }, links.map((link) => h('li', {}, link))));

function legalRow() {
  return h('div', { class: 'site-footer__legal' },
    h('p', {}, t('Footer.copyright', { year: new Date().getFullYear() })),
    h('p', { class: 'site-footer__tagline' }, t('Footer.tagline')),
    h('p', { class: 'site-footer__links' },
      h('a', { href: 'terms.html' }, t('Footer.terms')),
      h('a', { href: 'privacy.html' }, t('Footer.privacy')),
      h('button', { type: 'button', onclick: () => scrollTo({ top: 0 }) }, t('Footer.back_to_top'))));
}
