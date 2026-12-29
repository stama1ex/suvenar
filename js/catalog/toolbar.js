import { h, icon } from '../lib/dom.js';
import { pick, t } from '../lib/i18n.js';

/** Панель каталога: группы со счётчиками и поиск. Возвращает update({ group, counts }). */
export function renderToolbar(toolbar, { groups, query, onGroup, onSearch }) {
  const tabs = groups.map(({ id, name }) => {
    const count = h('sup', { class: 'catalog-tab__count tabular' });
    const button = h('button', { type: 'button', class: 'catalog-tab', onclick: () => onGroup(id) }, pick(name), count);
    return { id, button, count };
  });
  const list = h('div', { class: 'catalog-tabs', role: 'group', 'aria-label': t('Site.catalog.groups') },
    tabs.map(({ button }) => button));

  const input = h('input', {
    type: 'search',
    class: 'catalog-search__input',
    placeholder: t('Catalog.search_placeholder'),
    'aria-label': t('Catalog.search_placeholder'),
    value: query,
    enterkeyhint: 'search',
    oninput: () => onSearch(input.value),
  });

  toolbar.replaceChildren(h('div', { class: 'container catalog-toolbar__row' },
    scrollable(list),
    h('label', { class: 'catalog-search' }, icon('search'), input)));

  return {
    clearSearch() {
      input.value = '';
      input.focus();
    },
    update({ group, counts }) {
      for (const { id, button, count } of tabs) {
        button.setAttribute('aria-pressed', String(id === group));
        count.textContent = counts.get(id);
        if (id === group) reveal(list, button);
      }
    },
  };
}

/** Если группы не помещаются, край тает и появляется стрелка. */
function scrollable(list) {
  const arrow = (direction) => h('button', {
    type: 'button',
    class: `catalog-tabs__arrow catalog-tabs__arrow--${direction}`,
    tabindex: '-1',
    'aria-hidden': 'true',
    onclick: () => list.scrollBy({ left: (direction === 'left' ? -0.7 : 0.7) * list.clientWidth, behavior: 'smooth' }),
  }, icon(`chevron-${direction}`));

  const frame = h('div', { class: 'catalog-tabs__frame' }, list, arrow('left'), arrow('right'));
  const update = () => {
    frame.classList.toggle('has-left', list.scrollLeft > 2);
    frame.classList.toggle('has-right', list.scrollLeft < list.scrollWidth - list.clientWidth - 2);
  };
  list.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(list);
  return frame;
}

function reveal(list, button) {
  const left = button.offsetLeft - (list.clientWidth - button.offsetWidth) / 2;
  if (button.offsetLeft < list.scrollLeft || button.offsetLeft + button.offsetWidth > list.scrollLeft + list.clientWidth) {
    list.scrollTo({ left, behavior: 'smooth' });
  }
}
