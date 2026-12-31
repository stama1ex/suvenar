// Телефон над картинкой: сам не спеша ходит над ней, идёт за мышью, палец ведёт его вбок.
// Экран телефона — окно в ту же картинку: телефон сдвинулся вправо, картинка внутри на столько же влево.
import { clamp, reducedMotion } from '../lib/motion.js';

const FOLLOW = { pull: 90, friction: 18 }; // пружина, когда телефон ведут
const WALK = { pull: 11, friction: 6.5 }; // и мягче, когда он гуляет сам
const WALK_TIME = 13; // секунд уходит на путь туда и обратно
const WALK_PART = { x: 0.86, y: 0.6 }; // до самого края сам не доходит
const REST = 5000; // мс: отпустили — столько телефон ждёт на месте
const STEPS = 4; // пружину считаем частыми шагами, иначе на медленном телефоне она дрожит

/** reach — насколько телефон отходит от своего места: { x, y } в долях картинки. Отвечает { walk(включить) }. */
export function createPhone(scene, reach) {
  const body = scene.querySelector('.alive__phone');
  const world = scene.querySelector('.alive__screen > .alive__world');
  const place = { x: 0, y: 0 }; // всё в долях картинки: окно изменили — телефон остался над тем же местом
  const speed = { x: 0, y: 0 };
  let size = { width: 1, height: 1 };
  let goal = null; // куда ведут мышь или палец
  let grip = null; // палец на телефоне
  let walking = false;
  let turn = 0; // где телефон на своём круге, в радианах
  let restUntil = 0;
  let frame = 0;
  let before = 0;

  function draw() {
    const x = place.x * size.width;
    const y = place.y * size.height;
    body.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    world.style.transform = `translate3d(${-x}px, ${-y}px, 0)`;
  }

  function step(now) {
    const seconds = Math.min((now - before) / 1000, 0.05); // после паузы вкладки телефон не должен прыгать
    before = now;
    const strolls = walking && !goal && now > restUntil;
    if (strolls) turn += (seconds / WALK_TIME) * Math.PI * 2;
    const target = goal ?? (strolls ? strollPoint() : place);
    const spring = strolls ? WALK : FOLLOW;
    for (let i = 0; i < STEPS; i += 1) {
      for (const axis of ['x', 'y']) {
        speed[axis] += ((target[axis] - place[axis]) * spring.pull - speed[axis] * spring.friction) * (seconds / STEPS);
        place[axis] = clamp(place[axis] + speed[axis] * (seconds / STEPS), -reach[axis], reach[axis]);
      }
    }
    draw();
    const left = Math.hypot(target.x - place.x, target.y - place.y) + Math.hypot(speed.x, speed.y);
    frame = walking || left > 0.001 ? requestAnimationFrame(step) : 0;
  }

  /** Восьмёрка: вбок один раз за круг, вверх и вниз — два. */
  const strollPoint = () => ({
    x: Math.sin(turn) * reach.x * WALK_PART.x,
    y: Math.sin(turn * 2) * reach.y * WALK_PART.y,
  });

  function wake() {
    if (frame) return;
    before = performance.now();
    frame = requestAnimationFrame(step);
  }

  function lead(x, y) {
    goal = { x: clamp(x, -reach.x, reach.x), y: clamp(y, -reach.y, reach.y) };
    if (reducedMotion()) {
      Object.assign(place, goal); // без разгона: телефон сразу под рукой
      draw();
    } else {
      wake();
    }
  }

  function release() {
    if (!goal) return;
    goal = null;
    restUntil = performance.now() + REST;
    turn = Math.asin(clamp(place.x / (reach.x * WALK_PART.x), -1, 1)); // пойдёт с того места, где оставили
  }

  function followMouse({ clientX, clientY }) {
    const box = scene.getBoundingClientRect();
    const x = (clientX - box.left - body.offsetLeft) / size.width;
    const y = (clientY - box.top - body.offsetTop) / size.height;
    const isNear = Math.abs(x) < reach.x + body.offsetWidth / size.width / 2;
    if (isNear) lead(x, y);
    else release(); // мышь ушла к тексту
  }

  scene.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') followMouse(event);
    else if (grip?.id === event.pointerId) lead(grip.x + event.clientX / size.width, grip.y + event.clientY / size.height);
  });
  scene.addEventListener('pointerleave', ({ pointerType }) => pointerType === 'mouse' && release());
  body.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    body.setPointerCapture(event.pointerId);
    grip = { id: event.pointerId, x: place.x - event.clientX / size.width, y: place.y - event.clientY / size.height };
  });
  for (const name of ['pointerup', 'pointercancel']) {
    body.addEventListener(name, ({ pointerId }) => {
      if (grip?.id !== pointerId) return;
      grip = null;
      release();
    });
  }
  // Долгое нажатие открыло бы меню картинки и вырвало телефон из-под пальца.
  body.addEventListener('contextmenu', (event) => grip && event.preventDefault());

  new ResizeObserver(() => {
    size = { width: world.offsetWidth, height: world.offsetHeight };
    draw();
  }).observe(world);

  return {
    walk(on) {
      walking = on;
      if (on) wake();
    },
  };
}
