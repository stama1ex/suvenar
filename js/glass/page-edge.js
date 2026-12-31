// Изогнутый край стекла. Обычный фильтр CSS умеет только размыть страницу под меню, а изогнуть её
// не может. Поэтому держим рисунок полосы страницы под меню и складываем из него край сами.
import { h } from '../lib/dom.js';
import { clamp } from '../lib/motion.js';
import { BAR_GLASS, DENT, bendAt, dentShare } from './bend.js';
import { createPictures, paintPage } from './page-picture.js';

// Полоса выше экрана меню: с запасом по ходу прокрутки и против него, px.
const AHEAD = 440;
const BEHIND = 120;
const ENOUGH = 260; // запаса осталось меньше — рисуем следующую полосу

const SETTLE = 180; // мс: ждём, пока правки страницы утихнут
const FILM_EVERY = 130; // мс: пока под меню играет ролик
const FILM_PAUSE = 400; // мс после прокрутки ролик подождёт

const ROW = 0.5; // px: толщина рядов вдоль прямых сторон
const RING = 1; // px: и колец на скруглениях
const FADE = 5; // px: к середине нарисованный край сходит на нет
const POINTS = 48; // точек в контуре капли

const newStrip = () => {
  const canvas = h('canvas');
  return { canvas, context: canvas.getContext('2d', { alpha: false }), top: 0, bottom: 0 };
};

/**
 * bar — меню, glass — его стекло, stage — слой капли. margin — поля холста вокруг панели.
 * signal — когда всё остановить.
 */
export function createPageEdge({ bar, glass, stage }, margin, signal) {
  const rim = h('canvas', { class: 'bottom-nav__rim' });
  const band = h('canvas', { class: 'bottom-nav__canvas' });
  const [rimContext, bandContext] = [rim.getContext('2d'), band.getContext('2d')];
  const pictures = createPictures(() => settle());
  let [shown, spare] = [newStrip(), newStrip()];
  let panel = { width: 0, height: 0, left: 0, top: 0 };
  let density = 1;
  let isReady = false;
  let isOld = true; // страница изменилась, рисунок устарел
  let hasFilm = false;
  let painting = null; // AbortController полосы, которую рисуем
  let goesDown = true;
  let lastScroll = scrollY;
  let scrolledAt = 0;
  let frame = 0;
  let timer = 0;

  glass.append(rim);
  stage.append(band);
  addEventListener('scroll', () => {
    scrolledAt = performance.now();
    refresh();
    settle();
  }, { passive: true, signal });
  for (const name of ['load', 'loadeddata', 'transitionend', 'animationend']) {
    document.addEventListener(name, () => settle(), { capture: true, passive: true, signal });
  }
  document.addEventListener('themechange', () => settle(), { signal });
  const changes = new MutationObserver((records) => {
    if (records.some(({ target }) => !bar.contains(target))) settle();
  });
  changes.observe(document.body, { childList: true, subtree: true });
  const film = setInterval(() => {
    if (hasFilm && !document.hidden && performance.now() - scrolledAt > FILM_PAUSE) repaint();
  }, FILM_EVERY);
  signal.addEventListener('abort', () => {
    changes.disconnect();
    clearInterval(film);
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    painting?.abort();
    pictures.clear();
    rim.remove();
  });

  /** Страница под меню поменялась: перерисуем, когда всё утихнет. */
  function settle() {
    clearTimeout(timer);
    timer = setTimeout(repaint, SETTLE);
  }

  function repaint() {
    isOld = true;
    refresh();
  }

  function refresh() {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      if (!panel.width || document.hidden) return;
      if (scrollY !== lastScroll) goesDown = scrollY > lastScroll;
      lastScroll = scrollY;
      const top = scrollY + panel.top;
      const room = goesDown ? shown.bottom - top - panel.height : top - shown.top;
      if (!painting && (isOld || room < ENOUGH)) paintStrip(top);
      if (isReady) drawRim();
    });
  }

  /** Рисует новую полосу на запасном холсте и меняет холсты местами. */
  async function paintStrip(top) {
    const session = new AbortController();
    painting = session;
    isOld = false;
    pictures.nextTurn();
    const { canvas, context } = spare;
    canvas.width = Math.round(panel.width * density); // новый размер заодно стирает прошлый рисунок
    spare.top = top - (goesDown ? BEHIND : AHEAD);
    spare.bottom = spare.top + canvas.height / density;
    context.setTransform(density, 0, 0, density, -panel.left * density, -spare.top * density);
    const area = { left: panel.left, right: panel.left + panel.width, top: spare.top, bottom: spare.bottom };
    try {
      hasFilm = await paintPage(context, area, { skip: bar, pictures, signal: session.signal });
    } catch (error) {
      if (!session.signal.aborted) console.warn('Край меню:', error);
      if (painting === session) painting = null;
      return;
    }
    if (painting !== session) return;
    painting = null;
    [shown, spare] = [spare, shown];
    isReady = true;
    refresh();
  }

  /** Копирует кусок страницы. Места — в пикселях от левого верхнего угла меню. */
  function copy(context, from, to) {
    const top = scrollY + panel.top - shown.top;
    context.drawImage(
      shown.canvas,
      from.x * density, (from.y + top) * density, from.width * density, from.height * density,
      to.x, to.y, to.width, to.height,
    );
  }

  /** Край панели: на глубине depth видно то, что лежит глубже на bendAt(depth). */
  function drawRim() {
    const { width, height } = panel;
    const radius = height / 2;
    rimContext.setTransform(density, 0, 0, density, 0, 0);
    rimContext.clearRect(0, 0, width, height);
    const strength = (depth) => Math.min(1, (BAR_GLASS.width - depth) / FADE);

    const row = { x: radius, width: width - height, height: ROW };
    for (let depth = 0; depth < BAR_GLASS.width; depth += ROW) {
      const deeper = depth + bendAt(depth, BAR_GLASS);
      rimContext.globalAlpha = strength(depth);
      copy(rimContext, { ...row, y: deeper }, { ...row, y: depth });
      copy(rimContext, { ...row, y: height - deeper - ROW }, { ...row, y: height - depth - ROW });
    }

    // На скруглении кольцо показывает другое кольцо, поменьше: увеличиваем его от центра.
    for (let depth = RING / 2; depth < BAR_GLASS.width; depth += RING) {
      const zoom = (radius - depth) / Math.max(1, radius - depth - bendAt(depth, BAR_GLASS));
      const reach = radius / zoom;
      rimContext.globalAlpha = strength(depth);
      for (const centre of [radius, width - radius]) {
        const isLeft = centre === radius;
        const half = { x: isLeft ? 0 : centre, y: 0, width: radius, height };
        rimContext.save();
        clipRing(rimContext, half, centre, radius, radius - depth);
        copy(rimContext, { x: isLeft ? centre - reach : centre, y: radius - reach, width: reach, height: reach * 2 }, half);
        rimContext.restore();
      }
    }
  }

  /**
   * Страница между краем капли и рамкой панели, которую капля вдавила внутрь.
   * Саму рамку рисует шейдер по тем же числам. Отвечает false, пока рисовать не из чего.
   */
  function drawAround(shape) {
    bandContext.setTransform(density, 0, 0, density, margin * density, margin * density);
    bandContext.clearRect(-margin, -margin, panel.width + margin * 2, panel.height + margin * 2);
    if (!shape || !isReady) return false;
    const radius = panel.height / 2;
    const tall = shape.half[1] * shape.scale[1];
    const most = tall - radius; // насколько капля выше панели
    if (most <= 0) return true;
    const dent = DENT.depth * Math.min(1, most / DENT.full);

    // Панель под пальцем выросла и сдвинулась, а страница под ней — нет.
    const { scale, shift } = shape.bar;
    const reach = shape.half[0] * shape.scale[0];
    const left = Math.max(0, shape.x - reach);
    const paint = (fromY, fromHeight, toY, toHeight) => copy(bandContext, {
      x: (left - panel.width / 2) * scale[0] + panel.width / 2 + shift[0],
      y: fromY * scale[1] + radius + shift[1],
      width: reach * 2 * scale[0],
      height: fromHeight * scale[1],
    }, { x: left, y: radius + toY, width: reach * 2, height: toHeight });

    bandContext.save();
    bandContext.clip(bandAround(shape, panel, most, dent), 'evenodd');
    paint(-radius, panel.height, -radius, panel.height);
    paint(-tall, most, -tall, most + dent); // у капли страница на месте, к рамке растянута
    paint(radius, most, radius - dent, most + dent);
    bandContext.restore();
    return true;
  }

  return {
    drawAround,

    /** place — где меню и какого размера. Меню спрятано — ширина 0, и рисовать нечего. */
    measure(place) {
      panel = place;
      density = Math.min(1.5, devicePixelRatio);
      for (const { canvas } of [shown, spare]) setSize(canvas, panel.width, panel.height + AHEAD + BEHIND);
      setSize(rim, panel.width, panel.height);
      setSize(band, panel.width + margin * 2, panel.height + margin * 2);
      painting?.abort();
      painting = null;
      isReady = false;
      repaint();
    },
  };

  function setSize(canvas, width, height) {
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
  }
}

function clipRing(context, half, centre, middle, radius) {
  context.beginPath();
  context.rect(half.x, half.y, half.width, half.height);
  context.clip();
  context.beginPath();
  context.arc(centre, middle, radius + RING * 0.7, 0, Math.PI * 2);
  context.arc(centre, middle, Math.max(0, radius - RING * 0.7), 0, Math.PI * 2, true);
  context.clip('evenodd');
}

/** Контур капли и внутри него контур вдавленной рамки: между ними видна страница. */
function bandAround({ x, y, half, scale }, panel, most, dent) {
  const radius = panel.height / 2;
  // Расстояние до края панели: внутри меньше нуля.
  const toPanel = ([px, py]) => Math.hypot(px - clamp(px, radius, panel.width - radius), py - radius) - radius;
  // Точка внутри капли: angle — где на контуре, depth — как глубоко.
  const pointAt = (angle, depth) => {
    const side = Math.cos(angle) < 0 ? half[1] - half[0] : half[0] - half[1];
    return [x + scale[0] * (side + Math.cos(angle) * (half[1] - depth)), y + scale[1] * Math.sin(angle) * (half[1] - depth)];
  };
  const [outer, inner] = [new Path2D(), new Path2D()];
  for (let i = 0; i < POINTS; i++) {
    const angle = ((i + 0.5) / POINTS) * Math.PI * 2; // со сдвигом на полшага: ровно сверху и снизу у контура прямая
    const over = toPanel(pointAt(angle, 0));
    const pushed = dent * dentShare(Math.max(0, over), most);
    let depth = 0; // идём внутрь, пока не окажемся под рамкой
    while (over > 0 && depth < half[1] && toPanel(pointAt(angle, depth)) + pushed > 0) depth += 0.25;
    outer.lineTo(...pointAt(angle, 0));
    inner.lineTo(...pointAt(angle, depth));
  }
  outer.closePath();
  inner.closePath();
  outer.addPath(inner);
  return outer;
}
