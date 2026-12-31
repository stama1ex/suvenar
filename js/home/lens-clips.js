// Ролики в телефоне-линзе: загрузка, первый кадр, волна оживания и петля.
import { h } from '../lib/dom.js';
import { reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { addSources, firstFrame, playQuietly } from '../lib/video.js';
import { whenPrismAllowed } from '../prism/canvas.js';

const LOOP_FROM = 2.2; // секунда ролика, с которой повторяется петля: сувенир уже ожил
const WAVE_FROM = 1.36; // до неё в ролике своё кольцо от QR-кода, с волной оно лишнее
const TALL = 2;

export class LensClips {
  constructor(element) {
    this.element = element;
    this.clips = [];
    this.wave = null;
  }

  /** Волна нужна, только когда витрину увидели: её код и шейдер ждут до этого. */
  loadWave() {
    if (this.waveAsked) return;
    this.waveAsked = true;
    whenPrismAllowed(async () => {
      try {
        const { openWave } = await import('../prism/wave.js');
        this.wave = await openWave(this.element, () => { this.wave = null; });
      } catch (error) {
        console.warn(error); // останется кольцо из самого ролика
      }
    });
  }

  open(items) {
    for (const clip of this.clips) clip?.element.remove(); // до части сувениров телефон не доехал
    this.items = items;
    this.clips = [];
    this.active = null;
  }

  /** Начинает загружать ролик. Второй раз отдаёт тот же. */
  prepare(index) {
    this.clips[index] ??= this.create(this.items[index]);
    return this.clips[index];
  }

  create(item) {
    if (reducedMotion() || savesData() || this.refused) return this.snapshot(item);
    const element = h('video', { playsinline: true, preload: 'auto', disablepictureinpicture: true });
    element.muted = true;
    element.addEventListener('ended', () => {
      element.currentTime = LOOP_FROM;
      playQuietly(element);
    });
    addSources(element, `video/alive/${item.clip}`);
    this.element.prepend(element);
    const clip = { item, element, first: null };
    clip.ready = this.takeFirstFrame(clip);
    return clip;
  }

  /** Движение или трафик надо беречь: вместо ролика снимок. */
  snapshot(item) {
    const element = h('img', { src: `img/alive/${item.clip}.webp`, alt: '' });
    this.element.prepend(element);
    return { item, element, isImage: true, ready: element.decode().then(() => true, () => false) };
  }

  async takeFirstFrame(clip) {
    const video = clip.element;
    try {
      if (!await firstFrame(video)) {
        this.refused = true; // телефон бережёт заряд и роликов без нажатия не пускает
        return false;
      }
    } catch {
      return false;
    }
    if (video.currentTime > 0.1) await seek(video, 0); // пока ждали кадр, ролик мог уйти вперёд
    clip.first = h('canvas', { width: video.videoWidth, height: video.videoHeight });
    clip.first.getContext('2d').drawImage(video, 0, 0);
    return true;
  }

  /** Показывает ролик сначала. Отвечает false, если он ещё не готов. */
  async show(index) {
    let clip = this.prepare(index);
    if (!await clip.ready) {
      if (!this.refused || clip.isImage) return false;
      clip.element.remove();
      clip = this.clips[index] = this.snapshot(clip.item);
      if (!await clip.ready) return false;
    }
    this.active = clip;
    this.waved = false;
    for (const { element } of this.clips.filter(Boolean)) element.classList.toggle('is-shown', element === clip.element);
    if (clip.isImage) {
      this.wave?.hide();
      return true;
    }
    this.wave?.hold(clip.first);
    clip.element.currentTime = this.wave ? WAVE_FROM : 0;
    return true;
  }

  /** Пускает ролик, в первый раз — с волной от QR-кода сувенира. */
  start() {
    const clip = this.active;
    if (!clip || clip.isImage) return;
    playQuietly(clip.element);
    if (!this.wave || this.waved) return;
    this.waved = true;
    const { qr, ratio, fit, shot = fit } = clip.item;
    this.wave.run(clip.element, [0.5 + (qr[0] - 0.5) * shot, 0.5 + ((qr[1] - 0.5) * shot) / ratio / TALL]);
  }

  pause() {
    this.active?.element.pause?.();
  }

  /** Сувенир погас. Кадр ещё виден, пока экран гаснет. */
  hide() {
    this.pause();
    this.active = null;
  }

  /** Что сейчас на экране: кадр ролика или снимок. */
  get current() {
    const { active } = this;
    if (!active || !this.element.parentElement.parentElement.classList.contains('is-alive')) return null;
    return active.isImage || active.element.readyState >= 2 ? active.element : active.first;
  }

  /** После нажатия телефон ролики разрешает, пробуем снова. */
  retry() {
    if (!this.refused) return;
    this.refused = false;
    this.open(this.items);
  }
}

function seek(video, time) {
  return new Promise((resolve) => {
    video.addEventListener('seeked', resolve, { once: true });
    setTimeout(resolve, 1500);
    video.currentTime = time;
  });
}
