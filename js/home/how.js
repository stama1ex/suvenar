// «Как это работает»: дорожка в три экрана, по которой прокрутка ведёт 3D-сцену и подписи.
// Нет видеокарты или 3D выключено — остаются три шага с картинками и роликом.
import { MODELS_ENABLED } from '../config.js';
import { reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { addSources, playQuietly, watchVisible } from '../lib/video.js';
import { hasWebGL } from '../lib/webgl.js';
import { LENGTH, captionAt, hintAt, railAt, restAt, stepAt } from '../how/timeline.js';

export function startHow(section) {
  if (MODELS_ENABLED && !savesData() && hasWebGL()) startScene(section);
  else startFilm(section.querySelector('video'));
}

/** Запасной вид: ролик оживления играет, пока он на экране. */
function startFilm(video) {
  if (savesData()) return; // вместо ролика останется его первый кадр
  watchVisible(video, (visible) => {
    if (visible) addSources(video, 'video/how/m01-alive');
    if (visible && !reducedMotion()) playQuietly(video);
    else video.pause();
  });
}

function startScene(section) {
  section.classList.add('is-scene');
  const track = section.querySelector('.how__track');
  const stage = section.querySelector('.how__stage');
  const hint = section.querySelector('.how__hint');
  const captions = [...section.querySelectorAll('.how__step')];
  const bars = [...section.querySelectorAll('.how__rail i')];
  const wide = matchMedia('(min-width: 1024px)');
  const view = { s: 0, wide: true, reduced: false, near: false };
  let scene = null;
  let attempt = 0;
  let request = 0;

  function paint(s) {
    stage.dataset.step = stepAt(s) + 1;
    captions.forEach((caption, index) => {
      const { opacity, shift } = captionAt(s, index);
      caption.style.opacity = opacity;
      caption.style.translate = `0 ${shift * 2.5}rem`;
      caption.classList.toggle('is-on', opacity > 0.5);
    });
    bars.forEach((bar, index) => bar.style.setProperty('--fill', railAt(s, index)));
  }

  function measure() {
    request = 0;
    const height = stage.clientHeight;
    view.s = (height - track.getBoundingClientRect().top) / height;
    view.wide = wide.matches;
    view.reduced = reducedMotion();
    view.near = view.s > -0.5 && view.s < LENGTH + 0.5;
    hint.style.opacity = hintAt(view.s);
    if (scene) scene.wake();
    else paint(view.reduced ? restAt(view.s) : view.s);
  }

  async function show() {
    const current = ++attempt;
    stage.classList.add('is-loading');
    try {
      const { createScene } = await import('../how/scene.js');
      const created = await createScene(stage, view, paint);
      if (current !== attempt) return created.dispose(); // пока грузилось, человек ушёл далеко
      scene = created;
      stage.classList.add('is-ready');
    } catch (error) {
      console.error(error); // на месте сцены остаётся снимок магнита, подписи двигает страница
    }
    if (current === attempt) stage.classList.remove('is-loading');
  }

  function hide() {
    attempt++;
    scene?.dispose();
    scene = null;
    stage.classList.remove('is-ready', 'is-loading');
  }

  const plan = () => { request ||= requestAnimationFrame(measure); };
  for (const name of ['scroll', 'resize']) window.addEventListener(name, plan, { passive: true });
  measure();
  // Собираем сцену чуть раньше, чем она понадобится, убираем, когда блок далеко.
  watchVisible(track, (near) => { if (near && !scene) show(); }, '130% 0px');
  watchVisible(track, (near) => { if (!near) hide(); }, '250% 0px');
}
