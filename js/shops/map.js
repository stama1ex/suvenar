import { loadShops } from '../lib/data.js';
import { h, svg } from '../lib/dom.js';
import { lang } from '../lib/i18n.js';
import { cityLang } from './cities.js';

// Четырёхлучевая звезда из логотипа.
const STAR = 'M0 -1C.16 -.36 .36 -.16 1 0C.36 .16 .16 .36 0 1C-.16 .36 -.36 .16 -1 0C-.36 -.16 -.16 -.36 0 -1Z';

/** Карта-созвездие: граница Молдовы, города-звёзды и подписи. Без label это украшение, с ним — навигация. */
export async function shopMap(label) {
  const { map, cities } = await loadShops();
  const labels = map.labels[lang];
  const percent = (value, size) => `${((value / size) * 100).toFixed(2)}%`;

  const sky = svg('svg', { class: 'shop-map__sky', viewBox: `0 0 ${map.width} ${map.height}`, 'aria-hidden': 'true' },
    svg('defs', {},
      svg('pattern', { id: 'map-dots', width: 12, height: 12, patternUnits: 'userSpaceOnUse' },
        svg('circle', { cx: 6, cy: 6, r: 1 }))),
    svg('path', { d: map.border, fill: 'url(#map-dots)' }),
    svg('path', { d: map.border, class: 'shop-map__border', pathLength: 1 }),
    map.lines.map(([x1, y1, x2, y2]) => svg('line', { x1, y1, x2, y2, 'vector-effect': 'non-scaling-stroke' })),
    labels.map(({ x, y, r }) => svg('path', {
      d: STAR, class: 'shop-map__star', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${r.toFixed(1)})`,
    })));

  const names = h('ul', {}, labels.map((city) => h('li', {
    class: `shop-map__city shop-map__city--${city.side}${city.count === 1 ? ' is-small' : ''}`,
    style: {
      left: percent(city.x, map.width),
      top: percent(city.y, map.height),
      '--gap': ((city.gap / map.width) * 100).toFixed(2),
      '--font': ((city.font / map.width) * 100).toFixed(2),
      '--shift': city.shift,
    },
  }, h('a', { href: `where-to-buy.html#${city.id}`, tabindex: label ? null : '-1', lang: cityLang(cities[city.id]) },
    city.name,
    city.count > 1 && h('span', { class: 'tabular' }, city.count)))));

  return h(label ? 'nav' : 'div', { class: 'shop-map', 'aria-label': label, 'aria-hidden': label ? null : 'true' }, sky, names);
}
