import { h } from './dom.js';

// Браузер берёт первый формат, который умеет: AV1 легче всех, H.264 понимают все.
const FORMATS = {
  '.webm': 'video/webm; codecs="av01.0.08M.10"',
  '.hevc.mp4': 'video/mp4; codecs="hvc1.2.4.L120.B0"',
  '.mp4': 'video/mp4',
};

/** Добавляет ролику источники: addSources(video, 'video/hero/hero-loop', ['.webm', '.mp4']). */
export function addSources(video, path, extensions = ['.webm', '.mp4']) {
  if (video.childElementCount > 0) return;
  video.append(...extensions.map((extension) => h('source', { src: path + extension, type: FORMATS[extension] })));
  video.load();
}

export const playQuietly = (video) => video.play().catch(() => {}); // браузер вправе отказать, это не ошибка

/** Следит за блоком: callback(true), когда он подошёл к экрану, callback(false), когда ушёл. */
export function watchVisible(element, callback, rootMargin = '0px') {
  // Занятый браузер присылает несколько записей сразу, верна последняя.
  const observer = new IntersectionObserver((entries) => callback(entries.at(-1).isIntersecting), { rootMargin });
  observer.observe(element);
  return () => observer.disconnect();
}
