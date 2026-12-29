// Телефон-линза: сам переезжает от сувенира к сувениру, и в его экране сувенир оживает.
import { clamp, isPhoneLayout, reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';
import { inStage, raisedShift, sizesOf, spotsOf, spring } from './lens-math.js';
import { TALL, clipElement, copyScene, createLensView } from './lens-view.js';

const STAY = 6400; // мс у одного сувенира
const STAY_AFTER_TOUCH = 9000;
const PARKED = 1900; // мс рядом с единственным сувениром, прежде чем вернуться к нему
const CALM = { pull: 120, drag: 21 }; // пружина: долетает за полсекунды и не качается
const HELD = { pull: 2500, drag: 100 }; // под пальцем телефон не отстаёт

export class Lens {
  /** onFind — линза поехала к сувениру, onShown — показала достаточно; true значит, что раздел сменили. */
  constructor(stage, { onFind, onShown }) {
    Object.assign(this, createLensView(), { stage, onFind, onShown });
    this.still = reducedMotion();
    this.moving = { x: 0, y: 0, vx: 0, vy: 0, near: 0, vnear: 0 }; // near: 0 — лежит, 1 — поднят к глазам
    this.shift = [0, 0]; // сдвиг поднятого телефона внутрь сцены
    this.goal = { x: 0, y: 0, index: null, held: false };
    this.scene = null;
    stage.append(this.body);
    new ResizeObserver(() => this.measure()).observe(stage);
  }

  /** Открыли раздел с живыми сувенирами. tiles — их фотографии на сцене. */
  open(scene, products, tiles) {
    this.close();
    this.scene = scene;
    this.tiles = tiles;
    this.copies = copyScene(this.world, scene, products);
    this.clipElements = [];
    this.visits = 0;
    this.goal.index = null;
    this.measure();
    this.body.classList.remove('is-off');
    if (tiles.length === 1) this.park();
    else this.schedule();
  }

  close() {
    clearTimeout(this.timer);
    if (!this.scene) return;
    this.sleep();
    this.putDown();
    this.clips.replaceChildren();
    this.body.classList.add('is-off');
    this.scene = null;
    this.onFind(null);
  }

  measure() {
    if (!this.scene || !this.stage.clientWidth) return;
    const layout = isPhoneLayout() ? 'phone' : 'wide';
    const firstTime = !this.size;
    this.size = sizesOf(this.stage, layout);
    this.spots = spotsOf(this.scene.alive, layout, this.size);
    if (firstTime) Object.assign(this.moving, { x: this.size.width / 2, y: this.size.height * 0.8 });
    if (this.goal.index !== null) this.travel(this.spots[this.goal.index] ? this.goal.index : 0);
  }

  /** Телефон ждёт сбоку: видно, что сувенир под ним обычный. */
  park() {
    const [x, y] = isPhoneLayout() ? [0.775, 0.68] : [0.85, 0.5];
    this.aim(x * this.size.width, y * this.size.height, null);
  }

  /** Ехать к сувениру с этим номером. */
  travel(index) {
    const spot = this.spots?.[index];
    if (spot) this.aim(spot.x, spot.y, index);
  }

  /** Идти за точкой. held — телефон держат пальцем. */
  follow(x, y, held = false) {
    this.aim(...inStage(x, y, this.size), null, held);
  }

  aim(x, y, index, held = false) {
    Object.assign(this.goal, { x, y, held });
    if (index !== this.goal.index) {
      this.sleep();
      this.goal.index = index;
      this.find(index);
    }
    this.run();
  }

  find(index) {
    this.onFind(index);
    this.schedule();
    if (index === null) return;
    const { ratio, fit, shot = fit } = this.scene.alive[index];
    const frame = Math.min(shot, 0.9) * 100;
    this.marks.style.width = `${frame}%`;
    this.marks.style.height = `${frame / ratio / TALL}%`;
    this.link.href = this.tiles[index].querySelector('a').href;
    this.clip(index); // ролик начинает загружаться, пока линза едет
  }

  clip(index) {
    if (!this.clipElements[index]) {
      this.clipElements[index] = clipElement(this.scene.alive[index].clip, this.still || savesData());
      this.clips.append(this.clipElements[index]);
    }
    return this.clipElements[index];
  }

  /** Линза приехала: ролик играет с начала, телефон с сувениром приближаются. */
  async wake() {
    const { index } = this.goal;
    const clip = this.clip(index);
    this.awake = true;
    if (clip.play) {
      clip.currentTime = 0;
      if (this.visible && !this.paused) await clip.play().catch(() => {});
      if (!this.awake || this.goal.index !== index || clip.readyState < 2) return;
    }
    for (const element of this.clips.children) element.classList.toggle('is-shown', element === clip);
    this.body.classList.add('is-alive');
    if (this.raised !== index) this.putDown();
    this.raised = index;
    this.shift = raisedShift(this.spots[index], this.size);
    this.up = true;
    this.schedule();
    this.run();
  }

  sleep() {
    this.awake = false;
    this.up = false;
    this.body.classList.remove('is-alive');
    for (const clip of this.clips.children) clip.pause?.();
  }

  /** Поднятый сувенир вернулся на своё место. */
  putDown() {
    if (this.raised === undefined) return;
    for (const thing of [this.tiles[this.raised], this.copies[this.raised]]) thing.style.transform = '';
    this.tiles[this.raised].style.zIndex = '';
    this.raised = undefined;
    this.shift = [0, 0];
  }

  setPlaying(visible, paused) {
    Object.assign(this, { visible, paused });
    if (!this.scene) return;
    const clip = this.awake && this.clip(this.goal.index);
    if (clip?.play) {
      if (visible && !paused) clip.play().then(() => !this.up && this.wake()).catch(() => {});
      else clip.pause();
    }
    this.schedule();
  }

  /** Человек взял линзу сам: пока держит, она никуда не уезжает. */
  hold(held) {
    this.held = held;
    this.touched = true;
    this.schedule();
  }

  schedule() {
    clearTimeout(this.timer);
    if (!this.scene || !this.visible || this.paused || this.held) return;
    if (this.goal.index === null) {
      this.timer = setTimeout(() => this.travel(0), this.spots.length === 1 && !this.still ? PARKED : 0);
    } else if (!this.still) {
      this.timer = setTimeout(() => this.next(), this.touched ? STAY_AFTER_TOUCH : STAY);
    }
  }

  next() {
    this.touched = false;
    this.visits += 1;
    if (this.visits === Math.min(2, this.spots.length) && this.onShown()) return;
    if (this.spots.length === 1) {
      this.park();
      return;
    }
    const order = this.spots.map((spot, index) => index).filter((index) => this.spots[index]);
    this.travel(order[(order.indexOf(this.goal.index) + 1) % order.length]);
  }

  /** Где сейчас виден центр телефона: поднятый сдвинут внутрь сцены. */
  centre() {
    const { x, y, near } = this.moving;
    return [x + this.shift[0] * near, y + this.shift[1] * near];
  }

  run() {
    if (this.still) {
      Object.assign(this.moving, { x: this.goal.x, y: this.goal.y });
      this.paint();
      if (this.goal.index !== null && !this.awake) this.wake();
    } else if (!this.frame) {
      this.before = performance.now();
      this.frame = requestAnimationFrame((now) => this.tick(now));
    }
  }

  tick(now) {
    this.frame = 0;
    if (!this.scene) return;
    const { moving, goal } = this;
    const time = Math.min((now - this.before) / 1000, 0.05);
    const nearGoal = this.up ? 1 : 0;
    const force = goal.held ? HELD : CALM;
    let left = 0;
    for (let i = 0; i < 4; i++) { // четыре мелких шага: пружина не раскачается на медленном экране
      const back = goal.held ? moving.near : 0; // за пальцем идёт видимый центр
      const [toX, toY] = [goal.x - this.shift[0] * back, goal.y - this.shift[1] * back];
      [moving.x, moving.vx] = spring(moving.x, moving.vx, toX, time / 4, force);
      [moving.y, moving.vy] = spring(moving.y, moving.vy, toY, time / 4, force);
      [moving.near, moving.vnear] = spring(moving.near, moving.vnear, nearGoal, time / 4, CALM);
      left = Math.hypot(toX - moving.x, toY - moving.y);
    }
    if (goal.index !== null && left < 5 && !this.awake) this.wake();
    this.paint();
    if (!this.up && moving.near < 0.001) this.putDown();
    const settled = left < 0.2 && Math.hypot(moving.vx, moving.vy) < 2 && Math.abs(nearGoal - moving.near) < 0.001;
    if (!settled) this.run();
    this.before = now;
  }

  paint() {
    const { moving, raised, size: { screen, raise } } = this;
    const scale = 1 + (raise - 1) * moving.near;
    const [x, y] = this.centre();
    const sway = clamp(moving.vx * 0.006, -7, 7);
    this.body.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${sway}deg) scale(${scale})`;

    const { fit, shot = fit } = this.scene.alive[0];
    const inside = shot / fit / scale;
    this.world.style.transform = `translate(${screen / 2 - x * inside}px, ${(screen * TALL) / 2 - y * inside}px) scale(${inside})`;
    if (raised === undefined) return;
    const { near } = moving;
    for (const thing of [this.tiles[raised], this.copies[raised]]) {
      thing.style.transform = `translate(${this.shift[0] * near}px, ${this.shift[1] * near}px) scale(${scale})`;
    }
    this.tiles[raised].style.zIndex = '1';
  }
}
