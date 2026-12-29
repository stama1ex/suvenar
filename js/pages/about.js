import { ready } from '../app.js';
import { SECTIONS } from '../config.js';
import { loadProducts, loadShops } from '../lib/data.js';
import { reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { addSources, playQuietly, watchVisible } from '../lib/video.js';

await ready;
prepareVideo(document.querySelector('.about-alive video'));

// Числа считаем по данным, чтобы они не устарели вместе с каталогом.
const [{ items }, { shops, librarius, cities }] = await Promise.all([loadProducts(), loadShops()]);
const counts = {
  models: items.length,
  sections: SECTIONS.length,
  shops: shops.length + librarius.length,
  cities: Object.keys(cities).length,
};
for (const [name, value] of Object.entries(counts)) {
  document.querySelector(`[data-count="${name}"]`).textContent = value;
}

/** Ролик грузится, когда до него долистали, и стоит на паузе вне экрана. */
function prepareVideo(video) {
  if (reducedMotion() || savesData()) {
    video.controls = true;
    addSources(video, 'video/alive/m01');
    return;
  }
  watchVisible(video, (visible) => {
    if (!visible) return video.pause();
    addSources(video, 'video/alive/m01');
    return playQuietly(video);
  }, '200px');
}
