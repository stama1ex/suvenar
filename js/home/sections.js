// Гармошка разделов: пять полос в постоянном порядке, выбранная раскрыта на своём месте.
import { SECTIONS, catalogLink } from '../config.js';
import { h, icon } from '../lib/dom.js';
import { hapticTap } from '../lib/haptics.js';
import { emValue, lineEm } from '../lib/headline.js';
import { t } from '../lib/i18n.js';

/** sections — [{ type, name, count }], onPick — нажали на полосу. */
export function sectionList(sections, onPick) {
  const rows = sections.map((section, index) => row(section, index, () => onPick(section.type)));
  const style = {
    '--rows': rows.length,
    '--word-em': emValue(Math.max(...sections.map(({ name }) => lineEm(name)))), // кегль у всех один, по самому длинному названию
  };
  const element = h('ul', { class: 'make__list', style }, rows);
  return {
    element,
    select(type) {
      for (const item of rows) {
        const open = item.dataset.type === type;
        item.classList.toggle('is-open', open);
        item.querySelector('button').setAttribute('aria-expanded', open);
      }
    },
  };
}

function row({ type, name, count }, index, onClick) {
  const { cover, rowPicture = cover } = SECTIONS.find((section) => section.type === type);
  const id = `make-${type}`;
  const button = hapticTap(h('button', { type: 'button', class: 'make__row', 'aria-controls': id, onClick },
    h('span', { class: 'headline make__name' }, name),
    h('img', { src: rowPicture, alt: '', loading: 'lazy' })));
  return h('li', { class: 'make__item', 'data-type': type, style: { '--i': index } },
    h('h3', {}, button),
    h('div', { class: 'make__go', id },
      h('a', { class: 'make__link', href: catalogLink(type) },
        h('span', { class: 'visually-hidden' }, `${name}: `), t('HomePage.category_go'), icon('arrow-right')),
      h('span', { class: 'make__count' }, t('Header.models_count', { count }))));
}
