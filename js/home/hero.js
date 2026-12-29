// Первый экран: ролик, подписи к нему, три шага на линии и свет от кадра.
import { h, icon } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { progress, reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { addSources, playQuietly, watchVisible } from '../lib/video.js';
import { createCallouts } from './hero-callouts.js';
import { createGlow } from './hero-glow.js';

const TICK = 120; // мс между обновлениями подписей и света
const POSTER_TIME = 11.67; // секунда ролика, с которой снят постер
const TALL_FILM = '(max-width: 767.98px)';

// Какой шаг подсвечен в каждую часть ролика, в секундах.
const PHASES = [
  { step: 0, from: 6.7, to: 7.4 },
  { step: 1, from: 7.4, to: 9.4 },
  { step: 2, from: 9.4, to: 13.3 },
  { step: 0, from: 13.3, to: 16 },
  { step: 1, from: 16, to: 17.3 },
  { step: 2, from: 17.3, to: 26.3 },
];

export function startHero(hero) {
  const video = hero.querySelector('video');
  const poster = hero.querySelector('.hero__picture img');
  const steps = [...hero.querySelectorAll('.hero__step')];
  const tallFilm = matchMedia(TALL_FILM);
  const showCallouts = createCallouts(hero.querySelector('.hero__frame'), hero.querySelector('h1'), () => tallFilm.matches);
  const paintGlow = createGlow(hero.querySelector('.hero__glow'));
  poster.decode().then(() => paintGlow(poster, 1)).catch(() => {});
  watchStar(hero.querySelector('.hero__line'));

  if (reducedMotion()) { // остаётся постер, кнопка паузы не нужна
    showMoment(POSTER_TIME);
    return;
  }

  let visible = false;
  let paused = savesData();
  let timer = 0;
  const button = h('button', { type: 'button', class: 'hero__toggle' });
  hero.append(button);

  function showMoment(time) {
    showCallouts(time);
    const phase = PHASES.find(({ from, to }) => time >= from && time < to);
    steps.forEach((step, index) => {
      step.classList.toggle('is-active', phase?.step === index);
      if (phase?.step === index) step.style.setProperty('--done', progress(time, phase.from, phase.to));
    });
  }

  function tick() {
    if (video.readyState < 2) return;
    showMoment(video.currentTime);
    paintGlow(video, 0.3);
  }

  function update() {
    const name = t(paused ? 'HomePage.hero_video_play' : 'HomePage.hero_video_pause');
    button.replaceChildren(icon(paused ? 'play' : 'pause'));
    button.setAttribute('aria-label', name);
    button.title = name;
    clearInterval(timer);
    if (!visible || paused) return video.pause();
    timer = setInterval(tick, TICK);
    return playQuietly(video);
  }

  function load() {
    addSources(video, `video/hero/${tallFilm.matches ? 'hero-loop-portrait' : 'hero-loop'}`, ['.webm', '.hevc.mp4', '.mp4']);
  }

  button.addEventListener('click', () => {
    paused = !paused;
    load();
    update();
  });
  // Экран повернули или окно растянули: у другой раскладки свой ролик.
  tallFilm.addEventListener('change', () => {
    if (!video.childElementCount) return;
    video.replaceChildren();
    load();
    update();
  });
  watchVisible(hero, (onScreen) => {
    visible = onScreen;
    hero.classList.toggle('is-away', !onScreen); // за экраном рамка на слове не дышит
    update();
  });
  // Ролик тяжёлый, поэтому ждёт, пока загрузится сама страница.
  const loadWhenIdle = () => {
    if (!paused) load();
    update();
  };
  if (document.readyState === 'complete') loadWhenIdle();
  else addEventListener('load', loadWhenIdle, { once: true });
}

/** Линии сходятся в звезду, когда она сама попала на экран: на низком экране она ниже его края. */
function watchStar(line) {
  const stop = watchVisible(line.querySelector('.icon'), (onScreen) => {
    if (!onScreen) return;
    line.classList.add('is-lit');
    stop();
  });
}
