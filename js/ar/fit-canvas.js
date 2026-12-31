import { quality } from './quality.js';

/**
 * Держит у холста столько точек, сколько нужно его месту на экране, и следит за поворотом телефона.
 * Пропорции холста и места обязаны совпадать, иначе картинка камеры вытянется.
 */
export function fitCanvas(canvas, signal) {
  const density = Math.min(devicePixelRatio, quality.density);
  const fit = () => {
    const width = Math.round(canvas.clientWidth * density);
    const height = Math.round(canvas.clientHeight * density);
    if (!width || !height || (canvas.width === width && canvas.height === height)) return;
    Object.assign(canvas, { width, height });
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(canvas);
  signal.addEventListener('abort', () => observer.disconnect());
}
