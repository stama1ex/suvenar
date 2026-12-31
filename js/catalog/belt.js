// Движение ленты под пальцем на айфоне. Она идёт трещоткой: на быстром смахе уходит вперёд пальца,
// каждый взятый сувенир щёлкает сразу, а потом лента встаёт на последнем взятом.
// Сколько сувениров прошло, столько и щелчков. Медленно лента идёт ровно за пальцем.
import { tick } from '../lib/haptics.js';
import { clamp, lerp, progress } from '../lib/motion.js';

const AHEAD = 2.6; // на сколько пальцев лента уходит вперёд за каждый палец, если вести быстро
const FAST = [0.5, 2]; // px/мс: от какой скорости уходит и с какой в полную силу
const LAG = 70; // мс: за сколько лента догоняет этот уход
const TAKE = [0.5, 0.05]; // какую часть шага пройти, чтобы взять соседа: медленно и смахом
const TAKE_SPEED = [0.3, 0.9]; // px/мс
const GAP = 55; // мс: щелчки чаще этого айфон глотает (проверено на телефоне), поэтому чаще не берём
const HOLD = 90; // мс: столько палец лежит на едущей ленте, и она встаёт
const STIFF = 0.011; // 1/мс: как быстро лента встаёт на место
const TURN = 6; // px назад: палец развернулся

export class Belt {
  at = 0; // место ленты в пикселях, без учёта круга
  speed = 0; // px/мс
  taken = 0; // номер взятого сувенира
  #finger = 0; // куда привёл палец
  #ahead = 0; // сколько к этому добавил уход вперёд
  #shown = 0; // и сколько из него лента уже прошла
  #side = 1; // куда ведут: 1 — вперёд, -1 — назад
  #far = 0; // самая дальняя точка в эту сторону
  #tickedAt = 0;
  #touchedAt = 0; // 0 — пальца нет
  #isLed = false;
  #frame = 0;
  #time = 0;

  /** step() — шаг ленты в пикселях, count — сколько сувениров в круге. */
  constructor(track, step, count) {
    Object.assign(this, { track, step, count });
  }

  get isMoving() {
    return this.#frame !== 0;
  }

  /** Палец лёг, но ещё не решил, куда вести. */
  touch() {
    this.#touchedAt = performance.now();
  }

  /** Палец повёл ленту. Она ещё едет туда же — новый смах добавляется к прежнему. */
  lead(side) {
    const size = this.step();
    if (!this.isMoving) {
      this.at = this.track.scrollLeft;
      this.speed = 0;
      this.taken = Math.round(this.at / size);
    }
    const left = this.taken * size - this.at;
    const isAdded = this.speed !== 0 && left * side > 0;
    if (!isAdded) this.taken = Math.round(this.at / size);
    this.#finger = this.at;
    this.#shown = 0;
    this.#ahead = isAdded ? left : 0;
    this.#side = side;
    this.#far = this.#finger + this.#ahead;
    this.#isLed = true;
    this.track.classList.add('is-dragged');
    if (this.isMoving) return;
    this.#time = performance.now();
    this.#frame = requestAnimationFrame(this.#run);
  }

  /** Палец прошёл ещё by пикселей со скоростью pace. */
  pull(by, pace) {
    const size = this.step();
    const extra = by * AHEAD * progress(pace, ...FAST);
    this.#finger += by;
    this.#ahead += extra;
    if ((this.#far - this.#finger - this.#ahead) * this.#side > TURN) this.#turnBack(size);

    const goal = this.#finger + this.#ahead;
    const part = lerp(...TAKE, progress(pace, ...TAKE_SPEED));
    // Номер в сторону движения: и вперёд, и назад считаем одинаково.
    const isNext = Math.ceil((goal * this.#side) / size - part) > this.taken * this.#side;
    const now = performance.now();
    if (isNext && now - this.#tickedAt >= GAP) {
      this.#tickedAt = now;
      this.taken += this.#side;
      tick();
    }

    // Дальше взятого сувенира лента не уходит, иначе потом ей пришлось бы вернуться.
    const over = (goal - this.taken * size) * this.#side - size * (part + 0.03);
    const made = (by + extra) * this.#side;
    const share = made > 0 ? clamp(over / made, 0, 1) : 0;
    this.#finger -= by * share;
    this.#ahead -= extra * share;
    const reached = this.#finger + this.#ahead;
    if ((reached - this.#far) * this.#side > 0) this.#far = reached;
  }

  /** Развернулись: до чего лента не доехала, того и не было. */
  #turnBack(size) {
    this.#ahead = this.#shown;
    this.#far = this.#finger + this.#ahead;
    const nearest = Math.round(this.#far / size);
    if ((this.taken - nearest) * this.#side > 0) this.taken = nearest;
    this.#side = -this.#side;
  }

  /** Палец поднялся. */
  leave() {
    // Сувенир уже под пальцем или позади: с разгона лента проскочила бы его и вернулась.
    if (this.#isLed && this.speed * (this.taken * this.step() - this.at) <= 0) this.speed = 0;
    this.#isLed = false;
    this.#touchedAt = 0;
  }

  /** Сразу ставит ленту на взятый сувенир. */
  stop() {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.speed = 0;
    this.at = this.taken * this.step();
    this.#show();
    this.track.classList.remove('is-dragged'); // только теперь: раньше лента прыгнула бы к ближайшему
  }

  #run = (now) => {
    const time = clamp(now - this.#time, 0, 40);
    this.#time = now;
    if (this.#isLed) this.#follow(time);
    else if (this.#touchedAt && now - this.#touchedAt > HOLD) this.speed = 0;
    else if (this.#settle(time)) {
      this.stop();
      return;
    }
    this.#show();
    this.#frame = requestAnimationFrame(this.#run);
  };

  #follow(time) {
    const before = this.at;
    this.#shown += (this.#ahead - this.#shown) * (1 - Math.exp(-time / LAG));
    this.at = this.#finger + this.#shown;
    if (time) this.speed = lerp(this.speed, (this.at - before) / time, 0.5);
  }

  /** Пружина без качания тянет к взятому сувениру. Отвечает true, когда лента встала. */
  #settle(time) {
    const goal = this.taken * this.step();
    const left = goal - this.at;
    const stiff = Math.max(STIFF, this.speed * left > 0 ? this.speed / left : 0); // быстрой ленте жёстче
    const push = this.speed - stiff * left;
    const fade = Math.exp(-stiff * time);
    this.at = goal - (left - push * time) * fade;
    this.speed = (stiff * left + push * (1 - stiff * time)) * fade;
    return Math.abs(goal - this.at) < 0.4 && Math.abs(this.speed) < 0.02;
  }

  /** Список повторён трижды, показываем всегда средний повтор. */
  #show() {
    const circle = this.count * this.step();
    const from = this.at - circle / 2;
    this.track.scrollLeft = circle / 2 + (((from % circle) + circle) % circle);
  }
}
