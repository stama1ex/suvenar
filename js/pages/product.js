// Страница одного сувенира: product.html?id=M01.
import { ready } from '../app.js';
import { SECTIONS, catalogLink } from '../config.js';
import { loadProducts } from '../lib/data.js';
import { h } from '../lib/dom.js';
import { fitHeadlines } from '../lib/headline.js';
import { pick, t } from '../lib/i18n.js';
import { setPageInfo } from '../lib/page-info.js';
import { watchItems } from '../lib/store.js';
import { addToList } from '../catalog/add-to-list.js';
import { createRibbon } from '../catalog/ribbon.js';
import { followPointer, largePhoto, productCell, showQuantities } from '../catalog/product-cell.js';

const RELATED = 10;
const RIBBON_FROM = 5; // меньше соседей в круг не собрать, они стоят сеткой
const main = document.querySelector('main');
const number = new URLSearchParams(location.search).get('id');
const findProduct = (items) => items.find((item) => item.number === number);

// Миниатюру просим сразу, не дожидаясь переводов: так фото появляется раньше.
loadProducts().then(({ items }) => {
  const product = findProduct(items);
  if (product) new Image().src = product.image.thumb;
}).catch(() => {}); // об ошибке посетителю скажет start()

await ready;
await start();

async function start() {
  try {
    const { items, groups } = await loadProducts();
    const product = findProduct(items);
    if (product) showProduct(product, groups[product.group], items);
    else showMessage(t('Site.product.missing_title'), t('Site.product.missing_text'));
  } catch (error) {
    console.error(error);
    showMessage(t('Site.product.error_title'), t('Site.catalog.error'));
  }
  fitHeadlines(main);
}

function showProduct(product, group, items) {
  const section = SECTIONS.find(({ type }) => type === product.section);
  const name = pick(product.name);
  const kind = t(`ProductPage.kind_${section.key}`);
  const values = { kind, name, article: product.number };
  document.body.dataset.section = section.type;
  setPageInfo({
    title: t('ProductPage.meta_title', values),
    description: t('ProductPage.meta_description', values),
    canonical: `${section.type}/${encodeURIComponent(product.number)}`,
  });

  main.replaceChildren(
    h('div', { class: 'product-top' },
      h('div', { class: 'backdrop', 'aria-hidden': 'true' }),
      h('div', { class: 'container' }, breadcrumbs(section, product), hero(product, kind, pick(group.name)))),
    related(product, group, section, items));
}

function breadcrumbs(section, product) {
  return h('nav', { class: 'breadcrumbs', 'aria-label': t('ProductPage.breadcrumbs') },
    h('ol', {},
      h('li', {}, h('a', { href: 'index.html' }, t('ProductPage.home'))),
      h('li', {}, h('a', { href: catalogLink(section.type) }, t(`Categories.${section.key}.name`))),
      h('li', { 'aria-current': 'page' }, product.number)));
}

function hero(product, kind, collection) {
  const alive = product.section !== 'statues';
  return h('div', { class: 'product-hero' },
    h('p', { class: 'headline product-hero__number', 'aria-hidden': 'true', dataset: { fit: 'line' } }, product.number),
    h('div', { class: 'product-hero__art' },
      h('img', { class: 'product-hero__shadow', src: product.image.thumb, alt: '' }),
      largePhoto(product, 'product-hero__photo')),
    h('div', { class: 'product-hero__copy' },
      h('h1', { class: 'headline product-hero__name', dataset: { fit: 'word' } },
        h('span', { class: 'visually-hidden' }, `${product.number} `), pick(product.name)),
      h('p', { class: 'product-hero__kind muted' }, `${kind}, ${t('ProductPage.collection', { name: collection })}`),
      alive && h('p', { class: 'product-hero__alive' }, t('ProductPage.alive')),
      addToList(product),
      h('div', { class: 'button-row' },
        h('a', { class: 'button button--ghost', href: 'where-to-buy.html' }, t('ProductPage.buy_cta')),
        h('a', { class: 'button button--ghost', href: `${catalogLink(product.section)}&item=${encodeURIComponent(product.number)}` },
          t('ProductPage.catalog_cta'))),
      h('p', { class: 'product-hero__partner muted' },
        h('span', {}, h('strong', {}, t('ProductPage.partner_title')), ' ', t('Site.product.partner_text')),
        h('a', { class: 'text-link', href: 'partnership.html' }, t('ProductPage.partner_cta')))));
}

function related(product, group, section, items) {
  const others = items.filter((item) => item.group === product.group && item !== product).slice(0, RELATED);
  if (!others.length) return '';
  const neighbours = others.length < RIBBON_FROM ? relatedGrid(others) : createRibbon(others);
  return h('section', { class: 'product-related', 'aria-labelledby': 'related-title' },
    h('div', { class: 'container product-related__head' },
      h('h2', { id: 'related-title', class: 'headline', dataset: { fit: 'word' } }, t('ProductPage.related', { name: pick(group.name) })),
      h('a', { class: 'text-link', href: catalogLink(section.type) },
        t('ProductPage.all_link', { category: t(`Categories.${section.key}.name`) }))),
    neighbours);
}

function relatedGrid(products) {
  const grid = h('ul', { class: 'product-grid' }, products.map((product) => productCell(product)));
  followPointer(grid);
  watchItems(() => showQuantities(grid));
  return h('div', { class: 'container product-grid-frame' }, grid);
}

function showMessage(title, text) {
  main.replaceChildren(h('div', { class: 'product-top' },
    h('div', { class: 'backdrop', 'aria-hidden': 'true' }),
    h('div', { class: 'container page-head' },
      h('div', { class: 'page-head__copy' },
        h('h1', { class: 'headline page-title', dataset: { fit: 'word' } }, title),
        h('p', { class: 'page-text' }, text),
        h('a', { class: 'button', href: 'catalog.html' }, t('Site.lost_catalog'))))));
}
