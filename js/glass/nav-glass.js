// Стеклянное нижнее меню. Здесь палец и сборка: движение считает droplet.js, стекло капли рисует
// lens.js, край панели — page-edge.js. Пока меню не трогают, капля не рисуется.
import { h } from '../lib/dom.js';
import { hapticRail } from '../lib/haptic-rail.js';
import { tick } from '../lib/haptics.js';
import { clamp, lerp } from '../lib/motion.js';
import { createLoop } from '../prism/canvas.js';
import { Droplet, SPREAD, dropletSize } from './droplet.js';
import { openLens } from './lens.js';
import { createPageEdge } from './page-edge.js';
import { drawTabs, loadShapes } from './tabs-picture.js';

const MARGIN = 26; // px: капля выше панели, поэтому у холста есть поля
const MOVED = 8; // px вбок: каплю повели
const LED_AWAY = 24; // px вверх или вниз: и это уже не нажатие
const OPEN_AFTER = 70; // мс: капля долетела — открываем страницу
const OWN_CLICK = 500; // мс: столько после касания не слушаем нажатие самого браузера

export async function startNavGlass(bar) {
  const part = (name) => bar.querySelector(`.bottom-nav__${name}`);
  const links = [...bar.querySelectorAll('.bottom-nav__tab')];
  const [glass, stage, list] = [part('glass'), part('stage'), part('tabs')];
  const canvas = h('canvas', { class: 'bottom-nav__canvas' });
  const [shapes, lens] = await Promise.all([loadShapes(links.map(({ dataset }) => dataset.icon)), openLens(canvas, MARGIN)]);

  const light = h('div', { class: 'bottom-nav__light' });
  const drop = h('div', { class: 'bottom-nav__drop' });
  stage.append(light, drop);
  const listening = new AbortController();
  const edge = createPageEdge({ bar, glass, stage }, MARGIN, listening.signal);
  stage.append(canvas);

  const droplet = new Droplet();
  const loop = createLoop(step);
  let panel = null; // { width, height, left, top }
  let size = null; // капля под пальцем
  let tabs = []; // [{ link, middle, width }]
  let isAwake = false;
  let finger = null; // { id, x, y }
  let under = null; // вкладка под пальцем
  let chosen = null; // ссылка, которую нажмём, когда капля долетит
  let quietUntil = 0;

  const listen = (type, action, options) => bar.addEventListener(type, action, { ...options, signal: listening.signal });
  listen('pointerdown', onDown);
  listen('pointermove', onMove);
  listen('pointerup', onUp);
  listen('pointercancel', onUp);
  listen('click', (event) => {
    if (!event.isTrusted || event.detail === 0 || event.timeStamp > quietUntil) return;
    event.preventDefault(); // страницу откроет капля, когда долетит
    event.stopPropagation();
  }, { capture: true });
  listen('contextmenu', (event) => finger && event.preventDefault()); // долгое нажатие на ссылку на Android
  canvas.addEventListener('webglcontextlost', stop, { once: true });
  hapticRail(bar);
  const watching = new ResizeObserver(() => {
    if (isAwake) return;
    if (!bar.offsetWidth) { // окно расширили, меню спряталось
      edge.measure({ width: 0, height: 0, left: 0, top: 0 });
      return;
    }
    const isFirst = !panel;
    measure();
    if (!isFirst) return;
    bar.classList.add('has-glass');
    wakeUp(tabs[0].middle); // первый кадр рисуем вхолостую: видеокарта соберёт всё до того, как меню тронут
    draw();
    sleep();
  });
  watching.observe(bar);

  function measure() {
    panel = { width: bar.offsetWidth, height: bar.offsetHeight, left: bar.offsetLeft, top: bar.offsetTop };
    tabs = links.map((link) => ({ link, middle: link.offsetLeft + link.offsetWidth / 2, width: link.offsetWidth }));
    size = dropletSize(Math.max(...tabs.map(({ width }) => width)), panel);
    Object.assign(drop.style, { width: `${size.width}px`, height: `${size.height}px`, borderRadius: `${size.height / 2}px` });
    lens.resize(panel.width, panel.height, Math.min(2.25, devicePixelRatio));
    edge.measure(panel);
  }

  const activeTab = () => tabs.find(({ link }) => link.hasAttribute('data-active'));
  const nearestTab = (x) => tabs.reduce((best, tab) => (Math.abs(tab.middle - x) < Math.abs(best.middle - x) ? tab : best));

  /** Ширина подложки в этом месте: у соседних вкладок она разная. */
  function restWidth(x) {
    const next = clamp(tabs.findIndex(({ middle }) => middle >= x), 0, tabs.length - 1);
    const [to, from] = [tabs[next], tabs[Math.max(0, next - 1)]];
    const way = to === from ? 1 : clamp((x - from.middle) / (to.middle - from.middle), 0, 1);
    return lerp(from.width, to.width, way) + SPREAD * 2;
  }

  function wakeUp(x) {
    isAwake = true;
    lens.load(drawTabs(bar, links, shapes, Math.min(2.25, devicePixelRatio)), tabs, bar);
    droplet.start(x);
    bar.classList.add('is-awake');
  }

  function sleep() {
    isAwake = false;
    droplet.reset();
    bar.classList.remove('is-awake');
    bar.style.removeProperty('transform');
    list.style.removeProperty('clip-path');
    edge.drawAround(null);
  }

  function step(seconds) {
    const now = performance.now();
    const moves = droplet.step(now, seconds);
    if (chosen && !droplet.landing && now - droplet.landedAt >= OPEN_AFTER) {
      chosen.click();
      chosen = null;
    }
    if (!moves && !chosen) {
      sleep();
      return false;
    }
    draw();
    return true;
  }

  function draw() {
    const shape = droplet.shape(panel, size, restWidth(droplet.place.value));
    const { x, y, half, scale } = shape;
    bar.style.transform = `translate(${shape.bar.shift.map((value) => `${value}px`)}) scale(${shape.bar.scale})`;
    light.style.opacity = shape.lit;
    drop.style.transform = `translate(${x - half[0]}px, ${y - half[1]}px) scale(${scale})`;
    drop.style.setProperty('--wake', shape.wake);
    // Настоящие вкладки под каплей прячем: там их рисует стекло.
    const [width, height] = [half[0] * scale[0], half[1] * scale[1]];
    list.style.clipPath = `path(evenodd, "${holeUnder(x, y, width, height, half[1] * scale[0])}")`;
    lens.draw(shape, edge.drawAround(shape));
  }

  /** Прямоугольник больше меню с дыркой в форме капли. */
  function holeUnder(x, y, width, height, round) {
    const [left, right, top, bottom] = [x - width, x + width, y - height, y + height];
    const arc = (toX, toY) => `A${round} ${height} 0 0 1 ${toX} ${toY}`;
    return `M-99-99H${panel.width + 99}V${panel.height + 99}H-99Z
      M${left + round} ${top}H${right - round}${arc(right, y)}${arc(right - round, bottom)}
      H${left + round}${arc(left, y)}${arc(left + round, top)}Z`.replace(/\s+/g, ' ');
  }

  // Палец

  /** Где палец на меню: панель под ним уже выросла и сдвинулась. */
  const placeOn = ({ clientX }) => (clientX - panel.left - panel.width / 2 - droplet.lean.value) / droplet.breadth + panel.width / 2;

  function lead(event) {
    const x = clamp(placeOn(event), tabs[0].middle - 6, tabs.at(-1).middle + 6);
    const tab = nearestTab(x);
    if (under && tab !== under) tick();
    under = tab;
    const half = panel.width / 2;
    droplet.lead(x, (event.clientX - panel.left - half) / half, event.clientY - panel.top - panel.height / 2, panel);
    loop.start();
  }

  function onDown(event) {
    const { button, metaKey, ctrlKey, shiftKey, altKey } = event;
    if (!panel || !event.isPrimary || button || metaKey || ctrlKey || shiftKey || altKey) return;
    if (!isAwake) {
      measureTabs();
      wakeUp((activeTab() ?? nearestTab(event.clientX - panel.left)).middle);
    }
    bar.setPointerCapture(event.pointerId);
    finger = { id: event.pointerId, x: event.clientX, y: event.clientY };
    under = null;
    chosen = null;
    droplet.grab(performance.now());
    lead(event);
  }

  /** Место меню и ширина вкладок могли измениться: спряталась адресная строка, доехал шрифт. */
  function measureTabs() {
    const isSame = tabs.every(({ link, width }) => link.offsetWidth === width);
    if (isSame) Object.assign(panel, { left: bar.offsetLeft, top: bar.offsetTop });
    else measure();
  }

  function onMove(event) {
    if (event.pointerId !== finger?.id) return;
    if (Math.abs(event.clientX - finger.x) > MOVED) droplet.moved = true;
    lead(event);
  }

  /** Отпустить можно и мимо меню: откроется вкладка, на которой осталась капля. */
  function onUp(event) {
    if (event.pointerId !== finger?.id) return;
    const isLed = droplet.moved || Math.abs(event.clientY - finger.y) > LED_AWAY;
    finger = null;
    quietUntil = event.timeStamp + OWN_CLICK;
    const now = activeTab();
    const target = nearestTab(placeOn(event));
    if (event.type === 'pointercancel') { // касание отобрала система: возвращаем каплю
      droplet.release((now ?? target).middle);
    } else {
      if (!droplet.moved) tick(); // по дороге вкладки не менялись, щёлкнуть было нечему
      if (!(isLed && target === now)) chosen = target.link; // увели и вернули на ту же вкладку — не нажатие
      droplet.release(target.middle);
    }
    loop.start();
  }

  /** Браузер отобрал видеокарту: остаёмся обычным меню. */
  function stop() {
    listening.abort();
    watching.disconnect();
    loop.stop();
    chosen?.click();
    sleep();
    bar.classList.remove('has-glass');
    stage.replaceChildren();
  }
}
