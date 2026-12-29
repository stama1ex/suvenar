// «Ближайшие к вам»: расстояния считаются здесь же, координаты никуда не отправляются.
import { h, outerLink } from '../lib/dom.js';
import { lang, t } from '../lib/i18n.js';

const SHOWN = 3;
const FAR = 50000; // метров: посетитель, скорее всего, не в Молдове

export function prepareNearest(section, cities) {
  const button = section.querySelector('button');
  const answer = section.querySelector('.nearest__answer');
  const points = cities.flatMap((city) => [
    ...city.shops,
    ...city.librarius.map((shop) => ({ ...shop, note: [t('WhereToBuy.bookshop'), shop.note].filter(Boolean).join(' · ') })),
  ].map((shop) => ({ ...shop, city: city.name })));

  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = t('WhereToBuy.nearest_locating');
    try {
      const { coords } = await currentPosition();
      const here = [coords.latitude, coords.longitude];
      const nearest = points
        .map((point) => ({ ...point, distance: distance(here, point.at) }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, SHOWN);
      answer.replaceChildren(...result(nearest));
      button.textContent = t('WhereToBuy.nearest_again');
    } catch (error) {
      answer.replaceChildren(note(t(`WhereToBuy.nearest_${reason(error)}`)));
      button.textContent = t('WhereToBuy.nearest_button');
    } finally {
      button.disabled = false;
    }
  });
}

function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation || !isSecureContext) throw new Error('unsupported');
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 15000, maximumAge: 300000 });
  });
}

function reason({ code, message }) {
  if (message === 'unsupported') return 'unsupported';
  return code === 1 ? 'denied' : 'unavailable';
}

/** Расстояние по поверхности Земли в метрах, формула гаверсинуса. */
function distance([lat1, lng1], [lat2, lng2]) {
  const rad = Math.PI / 180;
  const part = Math.sin(((lat2 - lat1) * rad) / 2) ** 2
    + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(part));
}

function formatDistance(meters) {
  const format = (value, unit, digits = 0) => new Intl.NumberFormat(lang, {
    style: 'unit', unit, maximumFractionDigits: digits,
  }).format(value);
  if (meters < 1000) return format(Math.max(10, Math.round(meters / 10) * 10), 'meter');
  return format(meters / 1000, 'kilometer', meters < 10000 ? 1 : 0);
}

const note = (text) => h('p', { class: 'nearest__note' }, text);

function result(nearest) {
  const far = nearest[0].distance > FAR;
  return [
    ...(far ? [note(t('WhereToBuy.nearest_far', { distance: formatDistance(nearest[0].distance) }))] : []),
    h('ol', { class: 'nearest__list' }, nearest.map((shop) => {
      const place = [shop.address, shop.city].filter(Boolean).join(', ');
      return h('li', {},
        h('p', { class: 'headline nearest__distance' }, formatDistance(shop.distance)),
        h('p', { class: 'nearest__name' }, shop.name),
        shop.note && h('p', { class: 'muted' }, shop.note),
        h('p', { class: 'muted' }, place),
        h('p', { class: 'nearest__links' },
          outerLink(`https://www.google.com/maps/dir/?api=1&destination=${shop.at}`,
            { class: 'text-link', 'aria-label': `${t('WhereToBuy.route')}: ${shop.name}, ${place}` }, t('WhereToBuy.route')),
          outerLink(shop.map,
            { class: 'text-link', 'aria-label': `${t('WhereToBuy.on_map')}: ${shop.name}, ${place}` }, t('WhereToBuy.on_map'))));
    })),
  ];
}
