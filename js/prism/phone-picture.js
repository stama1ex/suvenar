// Снимок телефона-линзы: призма уносит его вместе с сувенирами. Рисуем на обычном холсте
// теми же размерами, что в css/lens.css. Единица — ширина экрана телефона.
import { h } from '../lib/dom.js';

const SKY = [[0, '#f8dca8'], [0.42, '#f2b184'], [0.74, '#df7f6b'], [1, '#b9505c']];
const REM = 16;

/** Телефон, как он виден сейчас: { canvas, left, top, width, height } в пикселях окна. null — его нет. */
export function phonePicture(lens, density) {
  if (!lens.scene) return null;
  const { body, world, clips } = lens;
  const turn = new DOMMatrix(getComputedStyle(body).transform);
  const scale = Math.hypot(turn.a, turn.b);
  const screen = (body.offsetWidth / 1.08) * scale;
  const view = body.getBoundingClientRect();
  const [centreX, centreY] = [view.left + view.width / 2, view.top + view.height / 2];
  const [width, height] = [screen * 1.3 + REM * 12, screen * 2.3 + REM * 17]; // с запасом под тень
  const canvas = h('canvas', { width: Math.round(width * density), height: Math.round(height * density) });
  const context = canvas.getContext('2d');

  /** Скруглённый прямоугольник с центром в (x, y). */
  const box = (x, y, w, tall, radius, color) => {
    context.beginPath();
    if (context.roundRect) context.roundRect(x - w / 2, y - tall / 2, w, tall, radius);
    else context.rect(x - w / 2, y - tall / 2, w, tall);
    context.fillStyle = color;
    context.fill();
  };
  const shadow = (offset, blur, spread, alpha) => {
    const inset = (spread * REM * 2) / body.offsetWidth;
    Object.assign(context, {
      shadowColor: `rgb(0 0 0 / ${alpha})`, shadowBlur: blur * REM * density * scale, shadowOffsetY: offset * REM * density * scale,
    });
    box(0, 0, 1.08 - inset, 2.08 - inset, 0.2, '#0b090f');
    context.shadowColor = 'transparent';
  };

  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(Math.atan2(turn.b, turn.a));
  context.scale(screen * density, screen * density);
  shadow(3.5, 5, 1.5, 0.6);
  shadow(1.2, 2, 0.6, 0.5);
  box(0, 0, 1.114, 2.114, 0.217, '#37333f');
  box(0, 0, 1.104, 2.104, 0.212, '#8d8799');
  for (const [x, y, tall] of [[-0.559, -0.468, 0.27], [-0.559, -0.628, 0.27], [0.559, -0.406, 0.229]]) box(x, y, 0.014, tall, 0.004, '#6d6879');
  box(0, 0, 1.08, 2.08, 0.2, '#2b2734');
  box(0, 0, 1.072, 2.072, 0.196, '#0b090f');

  context.save();
  const sky = context.createLinearGradient(0, -1, 0, 1);
  for (const [place, color] of SKY) sky.addColorStop(place, color);
  box(0, 0, 1, 2, 0.16, sky);
  context.clip();
  const film = clips.current;
  if (film) {
    context.drawImage(film, -0.5, -1, 1, 2);
  } else {
    const sun = context.createRadialGradient(0, -0.2, 0, 0, -0.2, 0.95);
    sun.addColorStop(0, 'rgb(255 240 205 / 0.55)');
    sun.addColorStop(1, 'rgb(255 240 205 / 0)');
    box(0, 0, 1, 2, 0, sun);
    for (const image of world.querySelectorAll('img')) {
      const place = image.getBoundingClientRect();
      if (!place.width || !image.complete || !image.naturalWidth) continue;
      context.globalAlpha = Number(getComputedStyle(image).opacity);
      context.drawImage(image, (place.left - centreX) / screen, (place.top - centreY) / screen, place.width / screen, place.height / screen);
    }
  }
  context.restore();
  box(0, -0.916, 0.27, 0.0794, 0.04, '#0b090f');

  return { canvas, left: centreX - width / 2, top: centreY - height / 2, width, height };
}
