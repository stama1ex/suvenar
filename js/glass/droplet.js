// Как движутся капля и панель под ней. Каждая величина висит на своей пружине:
// чем она дальше от цели, тем сильнее её тянет, а трение не даёт качаться вечно.
// Числа подобраны по записи экрана iPhone с iOS 26.
import { clamp, lerp } from '../lib/motion.js';

export const SPREAD = 6; // px: подложка вкладки шире самой вкладки с каждой стороны
const GROW = { width: 10, height: 9 }; // px: капля под пальцем шире подложки и выше панели
const PILL = 8; // px: в покое капля ниже панели на столько
const FLAT = 6; // px: и на столько — на лету

// Панель под пальцем: растёт, тянется за ним вбок, вверх и вниз.
const SWELL = 0.04;
const LEAN = 4;
const TALLER = 0.13;
const NARROWER = 0.05;
const LIFT = 7;
const FAR = 110; // px: за столько от панели она вытянется на две трети возможного

const STRETCH = { held: 0.1, free: 0.33 }; // капля на скорости вытягивается
const SQUEEZE = 7.6e-5; // и мнётся, когда тормозит у вкладки
const SQUEEZE_MOST = 0.26;
const SQUEEZE_SHIFT = 0.7; // мнётся задний край, поэтому капля сдвигается к переднему

const HOP = { near: 78, time: 185, height: 0.95 }; // у вкладки капля подскакивает выше панели
const HELD_TIME = 180; // мс: держат дольше — капля встаёт выше панели
const GRIP_TIME = 0.3; // с: за столько капля догоняет палец и дальше едет вместе с ним

// Пружины: [сила, трение].
const FLY = [210, 26];
const FOLLOW = [640, 46];
const STRETCH_FREE = [330, 24];
const STRETCH_HELD = [420, 15];
const CRUSH = [45, 10];
const HOP_UP = [118, 19.6];
const STAND = [220, 21];
const SWELLING = [190, 20];
const LEANING = [150, 17];
const RISING = [170, 17];
const WAKING = [200, 24];
const SLEEPING = [130, 21];

class Spring {
  value = 0;
  speed = 0;

  /** Один шаг к цели. Возвращает ускорение. */
  pull(goal, [force, drag], time) {
    const push = (goal - this.value) * force - this.speed * drag;
    this.speed += push * time;
    this.value += this.speed * time;
    return push;
  }

  rests(goal, near, slow) {
    return Math.abs(goal - this.value) < near && Math.abs(this.speed) < slow;
  }

  reset(value = 0) {
    this.value = value;
    this.speed = 0;
  }
}

const mix = (from, to, part) => from.map((value, i) => lerp(value, to[i], part));

export class Droplet {
  place = new Spring(); // середина капли, px от левого края панели
  wake = new Spring(); // 0 — подложка вкладки, 1 — стеклянная капля
  height = new Spring(); // 1 — выше панели
  stretch = new Spring();
  crush = new Spring(); // смятие; знак — куда летела
  swell = new Spring(); // панель выросла под пальцем
  lean = new Spring(); // панель сдвинулась вбок, px
  rise = new Spring(); // панель тянется вверх (−1) или вниз (1)

  goal = 0;
  held = false;
  moved = false; // палец повёл каплю
  landing = false; // отпустили, капля ещё летит к вкладке
  landedAt = 0;

  /** Проснулась на вкладке с этой серединой. */
  start(x) {
    this.reset();
    this.place.reset(x);
  }

  reset() {
    for (const spring of [this.wake, this.height, this.stretch, this.crush, this.swell, this.lean, this.rise]) spring.reset();
    this.place.speed = 0;
  }

  grab(now) {
    Object.assign(this, { held: true, moved: false, landing: false, heldAt: now, grip: 0, fastest: 0, hopAt: 0, side: 0, above: 0 });
    this.stretch.speed -= 0.5; // от нажатия капля чуть сжимается
  }

  /** Палец ведёт: goal — куда каплю, x и y — где он относительно середины панели, в её половинах и в px. */
  lead(goal, x, y, panel) {
    this.goal = goal;
    const beyond = Math.max(0, Math.abs(x) - 1); // за краем панель тянется всё туже, как резинка
    this.side = Math.sign(x) * (Math.min(1, Math.abs(x)) + beyond / 2);
    this.above = Math.sign(y) * (1 - Math.exp(-Math.max(0, Math.abs(y) - panel.height / 2) / FAR));
  }

  release(goal) {
    Object.assign(this, { held: false, landing: true, goal });
  }

  /** Двигает всё на один кадр. Отвечает false, когда всё замерло. */
  step(now, seconds) {
    const { place, goal, held } = this;
    this.grip = held && this.moved ? Math.min(1, this.grip + seconds / GRIP_TIME) : 0;
    const left = Math.abs(goal - place.value);
    if (this.landing && left < 10) {
      this.landing = false;
      this.landedAt = now;
    }
    if (!this.hopAt && this.fastest > 150 && left < HOP.near) this.hopAt = now;

    const active = held || this.landing;
    const stands = held && (this.moved || now - this.heldAt > HELD_TIME);
    const hops = this.hopAt > 0 && now - this.hopAt < HOP.time;
    const height = stands ? 1 : hops ? HOP.height : 0;
    const flying = mix(FLY, FOLLOW, this.grip);
    const stretching = mix(STRETCH_FREE, STRETCH_HELD, this.grip);
    const most = lerp(STRETCH.free, STRETCH.held, this.grip);
    const time = seconds / 4;
    for (let i = 0; i < 4; i++) { // четыре мелких шага: пружина не раскачается на медленном экране
      const push = place.pull(goal, flying, time);
      const speed = Math.abs(place.speed);
      const brakes = push * place.speed < 0 ? -push : 0;
      this.fastest = Math.max(this.fastest, speed);
      this.stretch.pull((1 - Math.exp(-speed / 700)) * most, stretching, time);
      this.crush.pull(brakes * SQUEEZE * (1 - this.grip), CRUSH, time);
      this.swell.pull(active ? 1 : 0, SWELLING, time);
      this.lean.pull(active ? this.side * LEAN : 0, LEANING, time);
      this.rise.pull(held ? this.above : 0, RISING, time);
      this.wake.pull(active ? 1 : 0, active ? WAKING : SLEEPING, time);
      this.height.pull(height, stands ? STAND : HOP_UP, time);
    }
    return active || !this.rests();
  }

  rests() {
    return this.place.rests(this.goal, 0.1, 2) && this.wake.rests(0, 0.003, 0.05) && this.height.rests(0, 0.004, 0.05)
      && this.stretch.rests(0, 0.002, 0.05) && this.crush.rests(0, 0.002, 0.03) && this.swell.rests(0, 0.004, 0.05)
      && this.lean.rests(0, 0.05, 1) && this.rise.rests(0, 0.004, 0.05);
  }

  /** Во сколько раз панель сейчас шире обычного. */
  get breadth() {
    return 1 + SWELL * this.swell.value - NARROWER * Math.abs(this.rise.value);
  }

  /**
   * Что рисовать. half — полуразмеры капли без растяжения, scale — её растяжение,
   * bar — растяжение и сдвиг панели. rest — ширина подложки в этом месте.
   */
  shape(panel, size, rest) {
    const wake = Math.max(0, this.wake.value);
    const squeezed = Math.min(SQUEEZE_MOST, Math.abs(this.crush.value));
    const form = this.stretch.value - squeezed;
    const scaleX = lerp(rest / size.width, 1, wake) * (1 + form);
    // Быстрая капля сплющена и вся внутри панели, остановилась — встаёт выше её.
    const low = panel.height - lerp(PILL, FLAT, wake);
    const up = Math.max(0, this.height.value) * clamp(1 - form / STRETCH.held, 0, 1.2);
    const scaleY = lerp(low, size.height, up) / size.height;
    const reach = (size.width / 2) * scaleX - 1;
    const hurry = Math.min(0.02, Math.abs(this.lean.speed) / 9000);
    return {
      x: clamp(this.place.value + (SQUEEZE_SHIFT * rest * this.crush.value) / 2, reach, panel.width - reach),
      y: panel.height / 2,
      half: [size.width / 2, size.height / 2],
      scale: [scaleX, scaleY],
      bar: {
        scale: [this.breadth + hurry, 1 + SWELL * this.swell.value + TALLER * Math.abs(this.rise.value) - hurry],
        shift: [this.lean.value, LIFT * this.rise.value],
      },
      wake: Math.min(1, wake),
      speed: clamp(this.place.speed / 1800, -1, 1),
      lit: clamp(this.swell.value, 0, 1),
    };
  }
}

/** Размер капли под пальцем: одинаковый для всех вкладок. */
export const dropletSize = (widest, panel) => ({
  width: Math.round(widest + SPREAD * 2 + GROW.width),
  height: panel.height + GROW.height,
});
