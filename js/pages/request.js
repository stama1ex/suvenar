// «Корзина»: выбранные сувениры и форма заявки.
import { ready } from '../app.js';
import { loadProducts } from '../lib/data.js';
import { h, icon } from '../lib/dom.js';
import { fitHeadlines } from '../lib/headline.js';
import { pick, t } from '../lib/i18n.js';
import { clearItems, getItems, keepKnown, setQuantity, watchItems } from '../lib/store.js';
import { quantityField } from '../catalog/add-to-cart.js';
import { productLink } from '../catalog/product-cell.js';
import { prepareForm, showSent } from '../request/form.js';

const main = document.querySelector('main');
const list = document.querySelector('.request-list');
const rows = new Map(); // артикул → строка корзины
let products = new Map();
let sent = false;

await ready;
prepareForm(document.querySelector('.form'), {
  kind: 'order',
  getItems,
  onSent() {
    sent = true;
    clearItems(); // корзина очищается только после ответа базы
    showSent(main, t('Site.request.sent'));
    fitHeadlines(main);
  },
});
await start();

async function start() {
  try {
    const { items } = await loadProducts();
    products = new Map(items.map((item) => [item.number, item]));
    keepKnown(items);
  } catch (error) {
    console.error(error); // без каталога корзину показываем артикулами
  }
  watchItems(render);
}

function render(items) {
  if (sent) return;
  document.querySelector('.request').hidden = items.length === 0;
  document.querySelector('.request-empty').hidden = items.length > 0;

  const numbers = new Set(items.map(({ number }) => number));
  for (const [number, row] of rows) {
    if (numbers.has(number)) continue;
    row.remove();
    rows.delete(number);
  }
  for (const { number, qty } of items) {
    if (!rows.has(number)) {
      rows.set(number, itemRow(number, qty));
      list.append(rows.get(number));
    }
    rows.get(number).querySelector('.quantity__input').value = qty;
  }
  document.querySelector('.request-total').textContent = [
    t('Header.models_count', { count: items.length }),
    t('Site.request.pieces', { count: items.reduce((sum, { qty }) => sum + qty, 0) }),
  ].join(' · ');
}

function itemRow(number, qty) {
  const product = products.get(number);
  const name = pick(product?.name);
  return h('li', { class: 'request-item' },
    h('a', { class: 'request-item__link', href: productLink(number) },
      product && h('img', { src: product.image.thumb, alt: '', width: product.image.w, height: product.image.h }),
      h('span', {},
        h('span', { class: 'headline request-item__number tabular' }, number),
        h('span', { class: 'request-item__name muted' }, name))),
    quantityField(qty, (value) => setQuantity(number, value)),
    h('button', {
      type: 'button',
      class: 'icon-button request-item__remove',
      'aria-label': `${t('Site.request.remove')}: ${number} ${name}`,
      onclick: () => {
        setQuantity(number, 0);
        document.querySelector('.request-total').focus();
      },
    }, icon('trash')));
}
