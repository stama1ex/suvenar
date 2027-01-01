import * as THREE from 'three';
import { retry } from './wait.js';

export const asset = (path) => new URL(`../../${path}`, import.meta.url).href;

/** Подключает 8th Wall. window.THREE ставится до тега: движок берёт three оттуда. */
export function loadEngine() {
  if (window.XR8) return Promise.resolve(window.XR8);
  window.THREE = THREE;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('engine-timeout')), 60_000);
    window.addEventListener('xrloaded', () => {
      clearTimeout(timer);
      resolve(window.XR8);
    }, { once: true });
    const script = document.createElement('script');
    script.src = asset('vendor/ar-engine/xr.js');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-preload-chunks', 'slam'); // без него нет XR8.XrController
    script.onerror = () => reject(new Error('engine-script'));
    document.head.append(script);
  });
}

/** Картинки меток проверяем до движка: одна битая вешает всю очередь распознавания. */
export async function loadTargets(items) {
  const loaded = await Promise.all(items.map(async (item) => {
    try {
      return await retry(() => loadTarget(item));
    } catch (error) {
      console.warn('Метка пропущена:', item.id, error);
      return null;
    }
  }));
  return loaded.filter(Boolean);
}

async function loadTarget(item) {
  const { layout, target } = await (await fetch(asset(item.target))).json();
  const image = new Image();
  image.src = asset(target.imagePath);
  await image.decode();
  return { item, layout: printLayout(layout), target: { ...target, imagePath: image.src } };
}

/** Где печать лежит внутри метки 3:4. Единица измерения — длинная сторона метки. */
function printLayout(layout) {
  const longest = Math.max(layout.targetWidth, layout.targetHeight);
  const width = layout.targetWidth / longest;
  const height = layout.targetHeight / longest;
  return {
    width: width * layout.artworkWidth,
    height: height * layout.artworkHeight,
    x: (layout.artworkLeft + layout.artworkWidth / 2 - 0.5) * width,
    y: -(layout.artworkTop + layout.artworkHeight / 2 - 0.5) * height,
  };
}
