import { ready } from '../app.js';
import { ADDRESS } from '../config.js';
import { h, outerLink } from '../lib/dom.js';
import { t } from '../lib/i18n.js';

await ready;
if (ADDRESS) showAddress(ADDRESS);

/** Адрес и карта OpenStreetMap: ей не нужен ключ. Обычная ссылка остаётся, даже если карта не загрузится. */
function showAddress({ text, at: [lat, lng] }) {
  const box = [lng - 0.008, lat - 0.004, lng + 0.008, lat + 0.004].map((value) => value.toFixed(5)).join(',');
  const mapPage = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  document.querySelector('.contact-address').textContent = text;
  document.querySelector('.contact-map').append(
    h('iframe', {
      title: t('Site.contacts.map_title'),
      src: `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${lat},${lng}`,
      loading: 'lazy',
      referrerpolicy: 'no-referrer',
    }),
    outerLink(mapPage, { class: 'text-link' }, t('Site.contacts.open_map')));
  document.querySelector('.contact-place').hidden = false;
}
