import { ready } from '../app.js';
import { SECTIONS } from '../config.js';
import { loadCounts, loadProducts } from '../lib/data.js';
import { h } from '../lib/dom.js';
import { emValue, lineEm, twoLinesEm, wordEm } from '../lib/headline.js';
import { formatNumber, t } from '../lib/i18n.js';
import { startArDemo } from '../home/ar-demo.js';
import { startHero } from '../home/hero.js';
import { startHow } from '../home/how.js';
import { startInstall } from '../home/install.js';
import { startShowcase } from '../home/showcase.js';
import { startTry } from '../home/try.js';
import { startStillScene } from '../services/alive-scene.js';
import { loadCities } from '../shops/cities.js';
import { shopMap } from '../shops/map.js';

await ready;

fitTitles();
showCameraLink();
startHero(document.querySelector('.hero'));
startHow(document.querySelector('#how'));
startTry(document.querySelector('#try'));
startArDemo(document.querySelectorAll('a[href="ar.html?show=m01"]'));
startStillScene(document.querySelector('.services-band .alive'));
startInstall(document.querySelector('#install'));
// Части страницы независимы: если одна не загрузилась, остальные работают.
for (const part of [renderNumbers(), startShowcase(document.querySelector('.make__core')), renderShops()]) {
  part.catch((error) => console.error(error));
}

/** Адрес страницы с камерой: его показывают рядом с QR-кодом. */
function showCameraLink() {
  const address = new URL('ar.html', location.href).href.replace(/^https?:\/\//, '');
  for (const element of document.querySelectorAll('.camera-link')) element.textContent = address;
}

/** Заголовок первого экрана: две строки и ещё строка в рамке, все одной величины. Партнёрам — одна строка. */
function fitTitles() {
  const width = Math.max(twoLinesEm(t('HomePage.hero_title')), lineEm(t('HomePage.hero_title_accent')));
  document.querySelector('.hero__title').style.setProperty('--word-em', emValue(width));
  const partner = document.querySelector('.partner-band__title');
  partner.style.setProperty('--line-em', emValue(lineEm(partner.textContent)));
}

async function renderNumbers() {
  const [counts, { items }] = await Promise.all([loadCounts(), loadProducts()]);
  const live = SECTIONS.filter(({ type }) => counts[type] > 0).length;
  const collections = new Set(items.map((item) => `${item.section} ${item.group}`)).size;
  const numbers = [
    [items.length, 'stat_products'],
    [collections, 'stat_collections'],
    [live, 'stat_categories'],
  ];
  document.querySelector('.make__live').textContent = t('HomePage.categories_subtitle', { live, soon: 1 }); // готовятся стеклянные шары
  document.querySelector('.make .stats').replaceChildren(...numbers.map(([count, key]) => h('div', {},
    h('dt', {}, t(`HomePage.${key}`, { count })),
    h('dd', { class: 'headline tabular' }, formatNumber(count)))));
}

async function renderShops() {
  const cities = await loadCities();
  const shops = cities.reduce((sum, city) => sum + city.shops.length + city.librarius.length, 0);
  const title = document.querySelector('.shops-band .section-title');
  title.textContent = t('WhereToBuy.home_title', { shops, cities: cities.length });
  title.style.setProperty('--word-em', emValue(wordEm(title.textContent)));
  document.querySelector('.shops-band .container').append(await shopMap(t('WhereToBuy.cities_label')));
}
