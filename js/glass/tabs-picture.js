// Снимок вкладок: значки и подписи белым на прозрачном холсте. Из него шейдер берёт то, что видно сквозь каплю.
import { h } from '../lib/dom.js';

/** Контуры значков из img/icons.svg: { home: [Path2D], … }. */
export async function loadShapes(names) {
  const response = await fetch(new URL('../../img/icons.svg', import.meta.url));
  if (!response.ok) throw new Error(`img/icons.svg: ${response.status}`);
  const file = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
  return Object.fromEntries(names.map((name) => [
    name, [...file.querySelectorAll(`#${name} path`)].map((path) => new Path2D(path.getAttribute('d'))),
  ]));
}

export function drawTabs(bar, links, shapes, density) {
  const canvas = h('canvas', { width: Math.round(bar.offsetWidth * density), height: Math.round(bar.offsetHeight * density) });
  const context = canvas.getContext('2d');
  const home = bar.getBoundingClientRect();
  const placeOf = (element) => {
    const box = element.getBoundingClientRect();
    return { x: box.left - home.left, y: box.top - home.top, width: box.width, height: box.height };
  };
  context.scale(density, density);
  Object.assign(context, { lineCap: 'round', lineJoin: 'round', lineWidth: 2, textAlign: 'center', textBaseline: 'middle' });

  const write = (element, down = 0) => {
    const { x, y, width, height } = placeOf(element);
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(element);
    context.font = `${fontWeight} ${fontSize} ${fontFamily}`;
    context.fillText(element.textContent, x + width / 2, y + height / 2 + down, width + 2);
  };

  for (const link of links) {
    const { x, y, width } = placeOf(link.querySelector('.icon'));
    context.save();
    context.translate(x, y);
    context.scale(width / 24, width / 24); // значки нарисованы на поле 24×24
    for (const shape of shapes[link.dataset.icon]) context.stroke(shape);
    context.restore();
    write(link.querySelector('.bottom-nav__label'));

    const badge = link.querySelector('.count-badge');
    if (!badge?.offsetWidth) continue;
    const pill = placeOf(badge);
    context.beginPath();
    context.roundRect(pill.x, pill.y, pill.width, pill.height, pill.height / 2);
    context.fill();
    context.globalCompositeOperation = 'destination-out'; // число вырезано в кружке
    write(badge, 0.5);
    context.globalCompositeOperation = 'source-over';
  }
  return canvas;
}
