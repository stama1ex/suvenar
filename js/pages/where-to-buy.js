import { ready } from '../app.js';
import { h, icon, outerLink } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { loadCities } from '../shops/cities.js';
import { shopMap } from '../shops/map.js';
import { prepareNearest } from '../shops/nearest.js';

await ready;

try {
  const cities = await loadCities();
  renderStats(cities);
  renderIndex(cities);
  document.querySelector('.shops').append(...cities.map(citySection));
  document.querySelector('.page-head').append(await shopMap());
  prepareNearest(document.querySelector('.nearest'), cities);
  // Городов ещё не было, когда браузер искал якорь из адреса.
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
} catch (error) {
  console.error(error);
  document.querySelector('.shops').append(h('p', { class: 'split__text' }, t('Site.shops.error')));
}

/** «26 городов» → крупное «26» и подпись «городов». */
function renderStats(cities) {
  const total = (key) => cities.reduce((sum, city) => sum + city[key].length, 0);
  const lines = [
    t('WhereToBuy.stat_cities', { count: cities.length }),
    t('WhereToBuy.stat_shops', { count: total('shops') }),
    t('WhereToBuy.stat_librarius', { count: total('librarius') }),
  ];
  document.querySelector('.stats').append(...lines.map((line) => {
    const space = line.search(/\s/);
    return h('div', {}, h('dt', {}, line.slice(space + 1)), h('dd', { class: 'headline tabular' }, line.slice(0, space)));
  }));
}

function shopCount({ shops, librarius }) {
  return shops.length + librarius.length;
}

function renderIndex(cities) {
  document.querySelector('.city-index ul').append(...cities.map((city) => h('li', {},
    h('a', { href: `#${city.id}`, lang: city.nameLang },
      city.name,
      shopCount(city) > 1 && h('span', { class: 'tabular' }, shopCount(city))))));
}

function citySection(city) {
  return h('section', { class: 'split', id: city.id, 'aria-labelledby': `${city.id}-title` },
    h('div', { class: 'split__head' },
      h('h2', { class: 'headline split__title', id: `${city.id}-title`, lang: city.nameLang }, city.name),
      h('p', { class: 'split__note' }, t('WhereToBuy.city_count', { count: shopCount(city) }))),
    h('div', {},
      city.shops.length > 0 && h('ul', { class: 'shop-list' }, city.shops.map(shopRow)),
      city.librarius.length > 0 && h('h3', { class: 'librarius-title' }, t('WhereToBuy.librarius_title')),
      city.librarius.length > 0 && h('ul', { class: 'librarius' }, city.librarius.map(librariusRow))));
}

function shopRow(shop) {
  return h('li', {}, outerLink(shop.map, { class: 'shop' },
    h('span', { class: 'shop__name' }, shop.name),
    h('span', { class: 'shop__place' }, shop.address, shop.note && h('span', { class: 'muted' }, shop.note)),
    h('span', { class: 'shop__map' }, h('span', {}, t('WhereToBuy.on_map')), icon('arrow-out'))));
}

function librariusRow(shop) {
  return h('li', {},
    outerLink(shop.map, { class: 'librarius__place', title: t('WhereToBuy.on_map') },
      shop.address, shop.note && h('span', { class: 'muted' }, shop.note)),
    outerLink(shop.hours, {
      class: 'icon-button muted',
      title: t('WhereToBuy.librarius_hours'),
      'aria-label': `${t('WhereToBuy.librarius_hours')}: ${shop.address}`,
    }, icon('clock')));
}
