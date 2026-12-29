// Свет за роликом: экран телефона светит в страницу своими же цветами.
import { h } from '../lib/dom.js';

const FLOOR = [[0, 1], [0.25, 0.84], [0.5, 0.5], [0.75, 0.16], [1, 0]]; // как свет гаснет к низу

/** Кадр сжимается до 24×20 точек и растягивается обратно: получается мягкое пятно. */
export function createGlow(canvas) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  const tiny = h('canvas', { width: 24, height: 20 });
  const tinyContext = tiny.getContext('2d');
  const shades = [roundShade(), floorShade()];

  // Своей границы у света быть не должно: он гаснет кругом, а снизу ещё раз. Секция обрезает холст ниже,
  // и недогасший свет мерцал бы там полосой.
  function roundShade() {
    const shade = context.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, height / 2);
    shade.addColorStop(0, '#000');
    shade.addColorStop(0.45, 'rgb(0 0 0 / 0.55)');
    shade.addColorStop(1, 'rgb(0 0 0 / 0)');
    return shade;
  }

  function floorShade() {
    const shade = context.createLinearGradient(0, height * 0.42, 0, height * 0.87);
    for (const [place, alpha] of FLOOR) shade.addColorStop(place, `rgb(0 0 0 / ${alpha})`);
    return shade;
  }

  function draw(operation, paint) {
    context.globalCompositeOperation = operation;
    paint();
  }

  /** mix: сколько нового кадра подмешать к прошлым. Чем меньше, тем плавнее меняется свет. */
  return (source, mix) => {
    if (!canvas.clientWidth) return; // на телефоне и в чёрно-белой теме холст скрыт
    const [w, h] = [source.videoWidth || source.naturalWidth, source.videoHeight || source.naturalHeight];
    tinyContext.globalAlpha = mix;
    tinyContext.drawImage(source, w * 0.25, h * 0.2, w * 0.5, h * 0.6, 0, 0, tiny.width, tiny.height);
    context.imageSmoothingQuality = 'high';
    const spread = () => context.drawImage(tiny, 0, 0, width, height);
    draw('copy', spread);
    draw('lighter', spread); // кадр тёмный, сам с собой он вдвое ярче
    for (const shade of shades) {
      draw('destination-in', () => {
        context.fillStyle = shade;
        context.fillRect(0, 0, width, height);
      });
    }
  };
}
