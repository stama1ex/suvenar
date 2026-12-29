import { loadShops } from '../lib/data.js';
import { lang, pick } from '../lib/i18n.js';

const mapSearch = (text) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
const LIBRARIUS_SITE = `https://librarius.md/${['ro', 'ru'].includes(lang) ? lang : 'en'}/point/`;

/** Города с магазинами: Кишинёв первым, остальные по алфавиту языка страницы. */
export async function loadCities() {
  const { cities, shops, librarius } = await loadShops();
  const groups = Object.entries(cities).map(([id, names]) => ({
    id,
    name: names[lang],
    nameLang: cityLang(names),
    shops: shops.filter(({ city }) => city === id).map((shop) => ({
      name: pick(shop.name),
      note: pick(shop.note),
      address: pick(shop.address),
      at: shop.at,
      map: shop.map ?? mapSearch(shop.query ?? [pick(shop.name), pick(shop.address), names.ro].filter(Boolean).join(', ')),
    })),
    librarius: librarius.filter(({ city }) => city === id).map((shop) => ({
      name: 'Librarius',
      note: pick(shop.note),
      address: shop.address,
      at: shop.at,
      map: mapSearch(`Librarius, ${shop.address}, ${names.ro}`),
      hours: LIBRARIUS_SITE + shop.point,
    })).sort(byStreet),
  }));
  return groups.sort((a, b) => (b.id === 'chisinau') - (a.id === 'chisinau') || a.name.localeCompare(b.name, lang));
}

/** По-турецки «i» становится «İ», а румынским названиям это не нужно. */
export const cityLang = (names) => (lang === 'tr' && names.tr === names.ro ? 'ro' : null);

const street = ({ address }) => address.replace(/^(str|bd)\.\s*/, '');
const byStreet = (a, b) => street(a).localeCompare(street(b), 'ro', { numeric: true });
