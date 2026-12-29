import { SECTIONS, catalogLink } from '../config.js';
import { loadCounts } from '../lib/data.js';
import { h } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { emValue, lineEm } from '../lib/headline.js';

/** Плитки разделов каталога: одни и те же в меню шапки и в окне «Сувениры» на телефоне. */
export function souvenirTiles() {
  const names = SECTIONS.map(({ key }) => t(`Categories.${key}.name`));
  const longest = emValue(Math.max(...names.map(lineEm)));
  const openType = document.body.dataset.section;

  const tiles = SECTIONS.map(({ type, picture }, index) => {
    const count = h('span', { class: 'souvenir-tile__count tabular' }, '\u00a0');
    loadCounts()
      .then((counts) => { count.textContent = t('Header.models_count', { count: counts[type] }); })
      .catch(() => {}); // меню работает и без чисел
    return h('li', { style: { '--order': index, '--name-em': emValue(lineEm(names[index])) } },
      h('a', {
        href: catalogLink(type),
        class: `souvenir-tile souvenir-tile--${type}`,
        'aria-current': type === openType && 'page',
      },
      h('span', { class: 'headline souvenir-tile__name' }, names[index]),
      count,
      h('img', { class: 'souvenir-tile__picture', src: picture, alt: '', decoding: 'async' })));
  });
  return h('ul', { class: 'souvenir-tiles', style: { '--word-em': longest } }, tiles);
}
