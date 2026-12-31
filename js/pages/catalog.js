// Каталог: раздел, группа, поиск и открытый товар живут в адресе, поэтому ссылка повторяет то же самое.
import { ready } from '../app.js';
import { MODELS_ENABLED, SECTIONS, catalogLink } from '../config.js';
import { loadProducts } from '../lib/data.js';
import { openDialog } from '../lib/dialog.js';
import { h, icon } from '../lib/dom.js';
import { emValue, lineEm } from '../lib/headline.js';
import { pick, t } from '../lib/i18n.js';
import { setPageInfo } from '../lib/page-info.js';
import { searchText } from '../lib/search-text.js';
import { keepKnown, watchItems } from '../lib/store.js';
import { followPointer, productCell, showQuantities } from '../catalog/product-cell.js';
import { createModelWindow } from '../catalog/model-window.js';
import { createProductWindow } from '../catalog/product-window.js';
import { renderToolbar } from '../catalog/toolbar.js';

const address = new URLSearchParams(location.search);
const section = SECTIONS.find(({ type }) => type === address.get('type')) ?? SECTIONS[0];
const state = { group: address.get('group'), query: address.get('q') ?? '' };
const results = document.querySelector('.catalog-results');
document.body.dataset.section = section.type; // по нему css/catalog-extra.css меняет вид раздела

await ready;
renderHead();
renderNeighbours();
await start();

function renderHead() {
  const name = t(`Categories.${section.key}.name`);
  const title = document.querySelector('.catalog-head__title');
  const description = t(`Catalog.meta.description${section.type === 'magnets' ? '' : `_${section.type}`}`);
  title.firstElementChild.textContent = name;
  title.style.setProperty('--word-em', emValue(lineEm(name)));
  document.querySelector('.catalog-head__text').textContent = description;
  document.querySelector('.catalog-head').classList.toggle('has-example', Boolean(section.example));
  if (section.example) renderExample(section.example);
  setPageInfo({ title: t(`Catalog.${section.type}_title`), description, canonical: `${section.type}/catalog` });
}

/** Сувенир справа от названия раздела. Нажатие открывает его 3D-модель. */
function renderExample(example) {
  const picture = h('img', { class: 'catalog-example__picture', src: example.picture, alt: '', width: 600, height: 600 });
  const grid = document.querySelector('.catalog-head__grid');
  if (!MODELS_ENABLED) {
    grid.append(h('div', { class: 'catalog-example' }, picture));
    return;
  }
  let modelWindow = null;
  const open = () => {
    modelWindow ??= createModelWindow(example);
    openDialog(modelWindow.dialog);
    modelWindow.start();
  };
  grid.append(h('button', { type: 'button', class: 'catalog-example', onclick: open }, picture,
    h('span', { class: 'button button--ghost' }, icon('turn-3d'), t('ExampleBlock.try_product'))));
}

/** Крупные ссылки внизу: предыдущий и следующий раздел. */
function renderNeighbours() {
  const index = SECTIONS.indexOf(section);
  const link = (neighbour, step, iconName, label) => {
    if (!neighbour) return null;
    const name = t(`Categories.${neighbour.key}.name`);
    return h('a', {
      class: `catalog-next__link catalog-next__link--${step}`,
      href: catalogLink(neighbour.type),
      'aria-label': t(label, { name }),
      style: { '--word-em': emValue(lineEm(name)) },
    }, icon(iconName), h('span', { class: 'headline' }, name));
  };
  document.querySelector('.catalog-next .container').append(...[
    link(SECTIONS[index - 1], 'previous', 'arrow-left', 'Catalog.prev_category'),
    link(SECTIONS[index + 1], 'next', 'arrow-right', 'Catalog.next_category'),
  ].filter(Boolean));
}

async function start() {
  results.replaceChildren(h('p', { class: 'catalog-message muted', role: 'status' }, t('Site.catalog.loading')));
  try {
    const { items, groups } = await loadProducts();
    keepKnown(items);
    showCatalog(items.filter((item) => item.section === section.type), groups);
  } catch (error) {
    console.error(error);
    results.replaceChildren(message(t('Site.catalog.error'), t('Site.catalog.retry'), start));
  }
}

function message(text, action, onclick) {
  return h('div', { class: 'catalog-message', role: 'status' },
    h('p', { class: 'muted' }, text),
    h('button', { type: 'button', class: 'button button--ghost', onclick }, action));
}

function showCatalog(products, groupData) {
  const groups = Object.entries(groupData)
    .filter(([, group]) => group.section === section.type)
    .map(([id, group]) => ({ id: Number(id), name: group.name }))
    .sort((a, b) => a.id - b.id);
  const groupIds = groups.map(({ id }) => id);
  let grid = null;
  let current = null; // товар в открытом окне
  state.group = groupIds.includes(Number(state.group)) ? Number(state.group) : groupIds[0];

  const found = (group) => products.filter((product) => product.group === group && matches(product));
  const toolbar = renderToolbar(document.querySelector('.catalog-toolbar'), {
    groups, query: state.query, onGroup: openGroup, onSearch: search,
  });
  const productWindow = createProductWindow((step) => {
    const shown = found(state.group);
    const next = shown[shown.indexOf(current) + step];
    if (!next) return;
    showInWindow(next, step);
    history.replaceState(history.state, '', pageAddress(next.number));
  });

  function render(direction = 0) {
    const shown = found(state.group);
    grid = h('ul', { class: `product-grid${direction ? ` product-grid--${direction > 0 ? 'forward' : 'back'}` : ''}` },
      shown.map((product) => productCell(product, openProduct)));
    followPointer(grid);
    showQuantities(grid);
    results.replaceChildren(shown.length ? grid : message(t('Site.catalog.empty'), t('Site.catalog.reset'), () => {
      toolbar.clearSearch();
      search('');
    }));
    toolbar.update({ group: state.group, counts: new Map(groupIds.map((id) => [id, found(id).length])) });
  }

  function openGroup(group) {
    const direction = groupIds.indexOf(group) - groupIds.indexOf(state.group);
    state.group = group;
    render(direction);
    if (results.getBoundingClientRect().top < 0) results.scrollIntoView({ behavior: 'instant' });
    history.replaceState(history.state, '', pageAddress());
  }

  function search(query) {
    state.query = query;
    // В этой группе пусто, а в другой нашлось: показываем ту, где есть.
    if (!found(state.group).length) state.group = groupIds.find((id) => found(id).length) ?? state.group;
    render();
    history.replaceState(history.state, '', pageAddress());
  }

  function showInWindow(product, direction) {
    current = product;
    productWindow.show(product, pick(groupData[product.group].name), direction);
  }

  function openProduct(product) {
    showInWindow(product);
    openDialog(productWindow.dialog, { address: pageAddress(product.number) });
  }

  function pageAddress(item) {
    const next = new URLSearchParams({ type: section.type });
    if (state.group !== groupIds[0]) next.set('group', state.group);
    if (state.query.trim()) next.set('q', state.query.trim());
    if (item) next.set('item', item);
    return `?${next}`;
  }

  document.querySelector('.catalog-head__count').textContent = products.length;
  const asked = products.find((product) => product.number === address.get('item'));
  if (asked) state.group = asked.group;
  render();
  watchItems(() => showQuantities(grid));
  history.replaceState(null, '', pageAddress());
  if (asked) {
    grid.querySelector(`[data-number="${CSS.escape(asked.number)}"]`)?.scrollIntoView({ block: 'center', behavior: 'instant' });
    openProduct(asked);
  }
}

function matches(product) {
  return searchText(`${product.number} ${pick(product.name)}`).includes(searchText(state.query.trim()));
}
