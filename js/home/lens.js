// Телефон-линза: сам переезжает от сувенира к сувениру, и в его экране сувенир оживает.
import { clamp, isPhoneLayout, reducedMotion } from '../lib/motion.js';
import { LensClips } from './lens-clips.js';
import { inStage, raisedShift, sizesOf, spotAt, spotsOf, spring } from './lens-math.js';
import { TALL, copyScene, createLensView } from './lens-view.js';

const STAY = 6400; // мс у одного сувенира
const STAY_AFTER_TOUCH = 9000;
const PARKED = 1900; // мс рядом с единственным сувениром, прежде чем вернуться к нему
const RISE = 0.34; // настолько ниже своего места телефон появляется, в долях сцены
const CALM = { pull: 120, drag: 21 }; // пружина: долетает за полсекунды и не качается
const HELD = { pull: 2500, drag: 100 }; // под пальцем телефон не отстаёт
const SHRINK = { pull: 360, drag: 36 }; // уменьшается резче, чем растёт

export class Lens {
  /**
   * onFind — над каким сувениром телефон, onTouch — его взяли,
   * onShown — показал достаточно; ответ true значит, что раздел сменили.
   */
  constructor(stage, { onFind, onShown, onTouch }) {
    Object.assign(this, createLensView(), { stage, onFind, onShown, onTouch });
    this.clips = new LensClips(this.films);
    this.still = reducedMotion();
    this.moving = { x: 0, y: 0, vx: 0, vy: 0, near: 0, vnear: 0, tiltX: 0, tiltY: 0 }; // near: 0 — лежит, 1 — поднят
    this.shift = [0, 0]; // сдвиг поднятого телефона внутрь сцены
    this.goal = { x: 0, y: 0, index: null, held: false, under: null, tiltX: 0, tiltY: 0 };
    this.scene = null;
    stage.append(this.body);
    new ResizeObserver(() => this.measure()).observe(stage);
  }

  /** Открыли раздел с живыми сувенирами. tiles — их фотографии на сцене. */
  open(scene, products, tiles) {
    this.scene = scene;
    this.tiles = tiles;
    this.copies = copyScene(this.world, scene, products);
    this.clips.open(scene.alive);
    this.visits = 0;
    this.found = null;
    this.goal.index = null;
    this.size = null;
    this.measure();
    this.body.classList.remove('is-off', 'is-taken');
    this.schedule();
  }

  /** taken — телефон унесла призма вместе с витриной, сам он уходит без анимации. */
  close(taken = false) {
    clearTimeout(this.timer);
    this.body.classList.toggle('is-taken', taken);
    if (!this.scene) return;
    this.sleep();
    this.putDown();
    this.body.classList.add('is-off');
    this.scene = null;
    this.onFind(null);
  }

  measure() {
    if (!this.scene || !this.stage.clientWidth) return;
    const layout = isPhoneLayout() ? 'phone' : 'wide';
    const appears = !this.size;
    this.size = sizesOf(this.stage, layout);
    this.spots = spotsOf(this.scene.alive, layout, this.size);
    this.shift = this.raised === undefined ? [0, 0] : raisedShift(this.spots[this.raised] ?? this.spots[0], this.size);
    if (this.goal.index === null && this.tiles.length === 1) this.park();
    else this.travel(this.spots[this.goal.index] ? this.goal.index : 0);
    if (!appears || this.still) return;
    // Въезжает снизу, чуть запрокинутый, и на ходу выпрямляется.
    const { x, y } = this.goal;
    Object.assign(this.moving, { x, y: y + this.size.height * RISE, vx: 0, vy: 0, near: 0, vnear: 0, tiltX: 18, tiltY: 0 });
    this.paint();
  }

  /** Телефон ждёт сбоку: видно, что сувенир под ним обычный. */
  park() {
    const [x, y] = isPhoneLayout() ? [0.775, 0.68] : [0.85, 0.5];
    this.aim({ x: x * this.size.width, y: y * this.size.height });
  }

  /** Едет к сувениру с этим номером. tiltX и tiltY — наклон к мыши в градусах. */
  travel(index, tiltX = 0, tiltY = 0) {
    const spot = this.spots?.[index];
    if (spot) this.aim({ x: spot.x, y: spot.y, index, tiltX, tiltY });
  }

  /** Идёт за точкой. held — телефон держат пальцем. */
  follow(x, y, held = false) {
    const [atX, atY] = inStage(x, y, this.size);
    this.aim({ x: atX, y: atY, held, under: held ? spotAt(this.spots, x, y, 1, null) : null });
  }

  aim(goal) {
    const next = { index: null, held: false, under: null, tiltX: 0, tiltY: 0, ...goal };
    if (next.index !== this.goal.index) this.sleep();
    if (next.index !== null && this.visible) this.clips.prepare(next.index); // ролик загружается, пока телефон едет
    this.goal = next;
    this.run();
  }

  /** Телефон подъехал к сувениру: рамка обхватывает его. null — под телефоном пусто. */
  find(index) {
    this.found = index;
    this.onFind(index);
    this.schedule();
    this.marks.removeAttribute('style');
    if (index === null) return;
    const { ratio, fit, shot = fit } = this.scene.alive[index];
    const frame = Math.min(shot, 0.9) * 100;
    this.marks.style.width = `${frame}%`;
    this.marks.style.height = `${frame / ratio / TALL}%`;
    this.link.href = this.tiles[index].querySelector('a').href;
  }

  /** Телефон сел на сувенир: в экране идёт ролик, вместе они приближаются. */
  async wake() {
    const { index } = this.goal;
    this.awake = true;
    const ready = await this.clips.show(index);
    if (!ready || !this.awake || this.goal.index !== index) return;
    this.body.classList.add('is-alive');
    if (this.visible && !this.paused) this.clips.start();
    if (this.raised !== index) this.putDown();
    this.raised = index;
    this.shift = raisedShift(this.spots[index], this.size);
    this.up = !this.still;
    this.clips.prepare(this.nextIndex()); // пока смотрят этот, загружается следующий
    this.schedule();
    this.run();
  }

  sleep() {
    this.awake = false;
    this.up = false;
    this.body.classList.remove('is-alive');
    this.clips.hide();
  }

  /** Поднятый сувенир вернулся на своё место. */
  putDown() {
    if (this.raised === undefined) return;
    for (const thing of [this.tiles[this.raised], this.copies[this.raised]]) {
      for (const name of ['transform', 'z-index', 'will-change']) thing.style.removeProperty(name);
    }
    this.raised = undefined;
    this.shift = [0, 0];
  }

  setPlaying(visible, paused) {
    Object.assign(this, { visible, paused });
    if (visible) this.clips.loadWave();
    if (!this.scene) return;
    if (visible && !paused) this.clips.start();
    else this.clips.pause();
    this.schedule();
    this.run(); // доехал, пока его не видели: оживёт сейчас
  }

  /** Человек взял телефон сам: пока держит, тот никуда не уезжает. */
  hold(held) {
    this.held = held;
    this.touched = true;
    this.onTouch();
    this.schedule();
  }

  schedule() {
    clearTimeout(this.timer);
    if (!this.scene || !this.visible || this.paused || this.held || this.still) return;
    if (this.goal.index === null) this.timer = setTimeout(() => this.travel(0), PARKED);
    else this.timer = setTimeout(() => this.next(), this.touched ? STAY_AFTER_TOUCH : STAY);
  }

  next() {
    this.touched = false;
    this.visits += 1;
    if (this.visits === Math.min(2, this.tiles.length) && this.onShown()) return;
    if (this.tiles.length === 1) {
      this.park();
      return;
    }
    this.travel(this.nextIndex());
  }

  nextIndex() {
    const order = this.spots.map((spot, index) => index).filter((index) => this.spots[index]);
    return order[(order.indexOf(this.goal.index) + 1) % order.length];
  }

  /** Где сейчас виден центр телефона: поднятый сдвинут внутрь сцены. */
  centre() {
    const { x, y, near } = this.moving;
    return [x + this.shift[0] * near, y + this.shift[1] * near];
  }

  run() {
    if (this.still) {
      const { x, y } = this.goal;
      Object.assign(this.moving, { x, y });
      this.paint();
      this.report(0);
    } else if (!this.frame) {
      this.sharpen(false);
      this.before = performance.now();
      this.frame = requestAnimationFrame((now) => this.tick(now));
    }
  }

  tick(now) {
    this.frame = 0;
    if (!this.scene) return;
    const { moving, goal } = this;
    const time = clamp((now - this.before) / 1000, 0, 0.05); // кадр мог начаться раньше, чем нас запустили
    const nearGoal = this.up ? 1 : 0;
    const force = goal.held ? HELD : CALM;
    let left = 0;
    for (let i = 0; i < 4; i++) { // четыре мелких шага: пружина не раскачается на медленном экране
      const back = goal.held ? moving.near : 0; // за пальцем идёт видимый центр
      const [toX, toY] = [goal.x - this.shift[0] * back, goal.y - this.shift[1] * back];
      [moving.x, moving.vx] = spring(moving.x, moving.vx, toX, time / 4, force);
      [moving.y, moving.vy] = spring(moving.y, moving.vy, toY, time / 4, force);
      [moving.near, moving.vnear] = spring(moving.near, moving.vnear, nearGoal, time / 4, this.up ? CALM : SHRINK);
      left = Math.hypot(toX - moving.x, toY - moving.y);
    }
    const turn = 1 - Math.exp(-time * 9);
    moving.tiltX += (goal.tiltX - moving.tiltX) * turn;
    moving.tiltY += (goal.tiltY - moving.tiltY) * turn;
    const settled = left < 0.2 && Math.hypot(moving.vx, moving.vy) < 2 && Math.abs(nearGoal - moving.near) < 0.001
      && Math.hypot(goal.tiltX - moving.tiltX, goal.tiltY - moving.tiltY) < 0.05;
    // Приехал: ставим ровно на место. Наклон даже в тысячную градуса размывает ролик на экране.
    if (settled) Object.assign(moving, { near: nearGoal, vx: 0, vy: 0, vnear: 0, tiltX: goal.tiltX, tiltY: goal.tiltY });
    this.paint();
    this.report(left);
    if (!this.up && moving.near < 0.001) this.putDown();
    if (settled && nearGoal === (this.up ? 1 : 0)) this.sharpen(true);
    else this.run();
    this.before = now;
  }

  /** Что под телефоном и сел ли он на сувенир. left — сколько пикселей до цели. */
  report(left) {
    const { goal, spots, moving, size } = this;
    const index = goal.index ?? goal.under;
    const far = index === null ? Infinity : Math.hypot(spots[index].x - moving.x, spots[index].y - moving.y);
    const found = far < size.screen * 0.4 ? index : null;
    if (found !== this.found) this.find(found);
    if (goal.index !== null && left < 5 && !this.awake && this.visible) this.wake();
  }

  /** Увеличенный слой браузер растягивает. Телефон встал — просим нарисовать его заново, резко. */
  sharpen(on) {
    const value = on && this.raised !== undefined ? 'auto' : '';
    this.body.style.willChange = value;
    if (this.raised === undefined) return;
    for (const thing of [this.tiles[this.raised], this.copies[this.raised]]) thing.style.willChange = value;
  }

  paint() {
    const { moving, raised, size: { screen, raise } } = this;
    const scale = 1 + (raise - 1) * moving.near;
    const [x, y] = this.centre();
    const sway = this.still ? 0 : clamp(moving.vx * 0.006, -7, 7);
    this.body.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) perspective(900px) `
      + `rotateX(${moving.tiltX}deg) rotateY(${moving.tiltY}deg) rotate(${sway}deg) scale(${scale})`;

    const { fit, shot = fit } = this.scene.alive[0];
    const inside = shot / fit / scale;
    this.world.style.transform = `translate(${screen / 2 - x * inside}px, ${(screen * TALL) / 2 - y * inside}px) scale(${inside})`;
    if (raised === undefined) return;
    const { near } = moving;
    for (const thing of [this.tiles[raised], this.copies[raised]]) {
      thing.style.transform = `translate(${this.shift[0] * near}px, ${this.shift[1] * near}px) scale(${scale})`;
      thing.style.zIndex = '1';
    }
  }
}
