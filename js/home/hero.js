// Первый экран: ролик, подписи к нему по времени, три шага внизу и свет от кадра.
import { h, icon } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { isPhoneLayout, progress, reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { addSources, playQuietly, watchVisible } from '../lib/video.js';

const TICK = 120; // мс между обновлениями подписей и света
const PORTRAIT = '(max-width: 767.98px)';

// Подписи: когда видны (секунды ролика) и куда показывают (проценты кадра, широкого и высокого).
const CALLOUTS = [
  { from: 1.6, to: 3.5, wide: [50, 55], tall: [42.5, 36], side: 'right', small: 'hero_video_magnet', big: 'hero_video_relief' },
  { from: 9.7, to: 13.3, wide: [47, 45], tall: [38, 45], accent: true, small: 'hero_video_on_screen', big: 'hero_video_alive' },
  { from: 11.3, to: 13.3, wide: [68, 30], tall: [69.5, 30], small: 'hero_video_in_hand', big: 'hero_video_souvenir' },
  { from: 18.3, to: 21.2, wide: [57, 30], tall: [53, 30], accent: true, small: 'hero_video_from_print', big: 'hero_video_3d' },
];

// Какой шаг подсвечен в каждую часть ролика.
const PHASES = [
  { step: 0, from: 6.7, to: 7.4 },
  { step: 1, from: 7.4, to: 9.4 },
  { step: 2, from: 9.4, to: 13.3 },
  { step: 0, from: 13.3, to: 16 },
  { step: 1, from: 16, to: 17.3 },
  { step: 2, from: 17.3, to: 26.3 },
];

const isNow = ({ from, to }, time) => time >= from && time < to;

export function startHero(hero) {
  const video = hero.querySelector('video');
  const poster = hero.querySelector('.hero__film img');
  const callouts = CALLOUTS.map(calloutElement);
  const steps = [...hero.querySelectorAll('.hero__step')];
  const paintGlow = createGlow(hero.querySelector('.hero__glow'));
  hero.querySelector('.hero__film').append(...callouts);
  poster.decode().then(() => paintGlow(poster, 1)).catch(() => {});

  if (reducedMotion()) return; // остаётся постер, кнопка паузы не нужна

  let visible = false;
  let paused = savesData();
  let timer = 0;
  const button = h('button', { type: 'button', class: 'hero__toggle' });
  hero.append(button);

  function showMoment() {
    const time = video.currentTime;
    CALLOUTS.forEach((callout, index) => callouts[index].classList.toggle('is-visible', isNow(callout, time)));
    const phase = PHASES.find((item) => isNow(item, time));
    steps.forEach((step, index) => {
      step.classList.toggle('is-active', phase?.step === index);
      if (phase?.step === index) step.style.setProperty('--done', progress(time, phase.from, phase.to));
    });
    if (video.readyState >= 2) paintGlow(video, 0.3);
  }

  function update() {
    button.replaceChildren(icon(paused ? 'play' : 'pause'));
    button.setAttribute('aria-label', t(paused ? 'HomePage.hero_video_play' : 'HomePage.hero_video_pause'));
    clearInterval(timer);
    if (!visible || paused) return video.pause();
    timer = setInterval(showMoment, TICK);
    return playQuietly(video);
  }

  function load() {
    const name = matchMedia(PORTRAIT).matches ? 'hero-loop-portrait' : 'hero-loop';
    addSources(video, `video/hero/${name}`, ['.webm', '.hevc.mp4', '.mp4']);
  }

  button.addEventListener('click', () => {
    paused = !paused;
    load();
    update();
  });
  // Экран повернули или окно растянули: у другой раскладки свой ролик.
  matchMedia(PORTRAIT).addEventListener('change', () => {
    if (!video.childElementCount) return;
    video.replaceChildren();
    load();
    update();
  });
  watchVisible(hero, (onScreen) => {
    visible = onScreen;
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

function calloutElement({ wide, tall, side = 'above', accent, small, big }) {
  return h('div', {
    class: `callout callout--${side}${accent ? ' callout--accent' : ''}`,
    style: { '--x': wide[0], '--y': wide[1], '--tall-x': tall[0], '--tall-y': tall[1] },
  },
  h('span', { class: 'callout__dot' }),
  h('span', { class: 'callout__line' }),
  h('span', { class: 'callout__label' }, h('small', {}, t(`HomePage.${small}`)), t(`HomePage.${big}`)));
}

/** Свет за роликом: кадр сжимается до 24×20 точек и растягивается обратно, получается мягкое пятно. */
function createGlow(canvas) {
  const context = canvas.getContext('2d');
  const tiny = h('canvas', { width: 24, height: 20 });
  const tinyContext = tiny.getContext('2d');

  return (source, mix) => {
    if (isPhoneLayout()) return;
    const width = source.videoWidth || source.naturalWidth;
    const height = source.videoHeight || source.naturalHeight;
    tinyContext.globalAlpha = mix; // новый кадр подмешивается к прошлым, свет меняется плавно
    tinyContext.drawImage(source, width * 0.25, height * 0.2, width * 0.5, height * 0.6, 0, 0, tiny.width, tiny.height);
    context.imageSmoothingQuality = 'high';
    context.globalCompositeOperation = 'copy';
    context.drawImage(tiny, 0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'lighter';
    context.drawImage(tiny, 0, 0, canvas.width, canvas.height);
  };
}
