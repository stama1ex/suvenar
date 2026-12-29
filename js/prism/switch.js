// Смена раздела на витрине: линза один раз проезжает по ней, и за линзой уже новые сувениры.
import { PrismCanvas, createLoop, createSheets } from './canvas.js';
import { phonePicture } from './phone-picture.js';
import { createPictures } from './pictures.js';

const LENSES = 4; // столько линз могут ехать друг за другом, если нажимают быстро
const SECONDS = 0.62;
const CLEAR = 0.6; // с этой доли пути новые вещи видны, и телефон может возвращаться
const KEEP = 4000; // мс: столько держим снимки после смены, вдруг нажмут ещё раз

const SWITCH = `
uniform sampler2DArray sheets;
uniform float ground;         // лист под первой линзой
uniform float count;
uniform vec4 lens[${LENSES}]; // путь от 0 до 1, лист за линзой, сторона
const float READS = 14.0;

vec4 look(vec2 p, float sheet, float blur) {
  float points = float(textureSize(sheets, 0).x) * max(blur, 1.0 / (size.x * density));
  return textureLod(sheets, vec3(p, sheet), max(log2(points), 0.0));
}

void main() {
  vec2 p = gl_FragCoord.xy / (size * density);
  p.y = 1.0 - p.y;
  vec2 bent = p;
  float edge[${LENSES}];
  float trail = 0.0, crest = 0.0, most = 0.0;
  // От новой линзы к старой: сквозь новую видно, как едет прежняя.
  for (int i = int(count) - 1; i >= 0; i--) {
    float way = lens[i].z;
    float part = lens[i].x;
    float x = way > 0.0 ? 1.0 - bent.x : bent.x;
    edge[i] = x - mix(-0.14, 1.14, part) + 0.035 * sin(bent.y * 7.0 + part * 5.0);
    float power = smoothstep(0.0, 0.1, part) * (1.0 - smoothstep(0.9, 1.0, part));
    float band = exp(-edge[i] * edge[i] / 0.034) * power;
    bent.x += way * edge[i] * band * 0.8;
    bent.y = 0.5 + (bent.y - 0.5) * (1.0 - 0.22 * band) + 0.02 * band * sin(bent.x * 9.0 + part * 6.0);
    trail = max(trail, band * 0.2);
    crest = max(crest, exp(-edge[i] * edge[i] / 0.0025) * power);
    most = max(most, band);
  }

  float reads = trail * size.x < 0.7 ? 1.0 : READS;
  float start = reads > 1.0 ? mix(0.5, noise(), 0.5) : 0.5;
  float blur = reads > 1.0 ? trail / reads * 0.8 : 0.0;
  vec3 sum = vec3(0.0), solid = vec3(0.0), total = vec3(0.0);
  for (float i = 0.0; i < reads; i++) {
    float place = (i + start) / reads;
    float shift = (place - 0.5) * trail;
    vec2 at = bent + vec2(shift, 0.0);
    vec3 share = rainbow(place);
    total += share;
    if (at != clamp(at, 0.0, 1.0)) continue;
    vec4 color = look(at, ground, blur);
    for (int k = 0; k < int(count); k++) {
      float behind = 1.0 - smoothstep(-0.06, 0.06, edge[k] - lens[k].z * shift);
      if (behind > 0.0) color = mix(color, look(at, lens[k].y, blur), behind);
    }
    sum += color.rgb * share;
    solid += color.a * share; // у трёх цветов она своя: у края шлейфа они расходятся
  }
  solid /= total;
  vec3 color = glint(sum / total + paper * (1.0 - solid), crest * 0.3);
  float alpha = max(solid.r, max(solid.g, solid.b));
  float rim = 1.0 - smoothstep(0.4, 0.5, abs(p.y - 0.5)) * most; // сверху и снизу шлейф тает
  result = vec4(clamp(color - paper * (1.0 - alpha), 0.0, 1.0), alpha) * rim;
}`;

const visibleImages = (scene) => [...scene.querySelectorAll('img')].filter((image) => image.offsetWidth > 0);
const depthOf = (image) => Number(image.closest('.thing')?.style.zIndex || 0); // поднятый сувенир лежит поверх

/**
 * stage — витрина, count — сколько в ней разделов.
 * onClear — новые вещи уже видны, onLost — браузер забрал видеокарту.
 */
export async function openSwitch(stage, count, { onClear, onLost }) {
  const prism = await PrismCanvas.open(stage, 'make__prism', SWITCH, () => {
    onLost();
    finish();
  });
  const { gl, canvas } = prism;
  const pictures = await createPictures(gl);
  const lenses = []; // { part, sheet, way }
  const taken = new Set(); // какие листы уже нарисованы
  const LEFT = count; // отдельный лист для раздела, с которого уходим: на нём ещё и телефон
  let sheets = null;
  let left = 0;
  let ground = 0;
  let goal = 0;
  let waiting = false;
  let hasPhone = false;
  let told = true;
  let forget = 0;

  const add = ({ target }) => target.matches?.('.scene img') && pictures.add(target);
  stage.addEventListener('load', add, true);
  for (const image of stage.querySelectorAll('.scene img')) pictures.add(image);

  const isReady = (scene) => visibleImages(scene).every(pictures.has);

  function dropSheets() {
    gl.deleteTexture(sheets);
    sheets = null;
    taken.clear();
  }

  function finish() {
    loop.stop();
    lenses.length = 0;
    waiting = false;
    stage.classList.remove('is-switching');
    clearTimeout(forget);
    forget = setTimeout(dropSheets, KEEP);
    clear();
  }

  function clear() {
    if (told) return;
    told = true;
    onClear();
  }

  /** Новая линза к выбранному разделу. Едет уже четыре — подождёт, пока одна доедет. */
  function send() {
    const last = lenses.at(-1)?.sheet ?? ground;
    waiting = lenses.length === LENSES;
    if (waiting || goal === last) return;
    lenses.push({ part: 0, sheet: goal, way: goal > (last === LEFT ? left : last) ? 1 : -1 });
    told = false;
  }

  function paint() {
    prism.use();
    const values = lenses.flatMap(({ part, sheet, way }) => [1 - (1 - part) ** 1.6, sheet, way, 0]); // к краю тормозит
    gl.uniform4fv(gl.getUniformLocation(prism.program, 'lens'), values);
    prism.set({ ground, count: lenses.length });
    prism.draw();
  }

  const loop = createLoop((seconds) => {
    for (const lens of lenses) lens.part = Math.min(1, lens.part + seconds / SECONDS);
    while (lenses[0]?.part === 1) ground = lenses.shift().sheet;
    if (waiting) send();
    const moving = lenses.length > 0;
    if (moving && lenses.length === 1 && lenses[0].part >= CLEAR) clear();
    if (moving) paint();
    else finish();
    return moving;
  });

  function take(scene, sheet, phone) {
    const { left: x, top: y, width, height } = canvas.getBoundingClientRect();
    const images = visibleImages(scene).sort((a, b) => depthOf(a) - depthOf(b));
    pictures.compose(sheets, sheet, images, phone, { left: x, top: y, width, height, density: prism.density });
    taken.add(sheet);
  }

  // Витрина сменила размер — снимки больше не годятся, показываем её как есть.
  const observer = new ResizeObserver(() => {
    if (!lenses.length || !prism.fit()) return;
    dropSheets();
    finish();
  });
  observer.observe(stage);

  return {
    /** Унесла ли линза телефон: он нарисован на листе уходящего раздела. */
    get hasPhone() { return hasPhone; },
    /** До смены раздела: снимает прежний вместе с телефоном. false — картинки ещё не готовы, линзы не будет. */
    leave(scene, index, lens) {
      clearTimeout(forget);
      if (lenses.length) { // линза ещё едет, этот раздел уже снят, но без телефона: тот погаснет сам
        hasPhone = false;
        return true;
      }
      if (!isReady(scene)) return false;
      taken.clear();
      if (prism.fit() || !sheets) {
        dropSheets();
        sheets = createSheets(gl, canvas.width, canvas.height, count + 1);
      }
      left = index;
      ground = LEFT;
      const phone = phonePicture(lens, prism.density);
      hasPhone = Boolean(phone);
      take(scene, LEFT, phone);
      return true;
    },
    /** Сразу после смены: новый раздел уже разложен, но человек его ещё не видел. */
    enter(scene, index) {
      if (!taken.has(ground) || !isReady(scene)) {
        finish();
        return false;
      }
      if (!taken.has(index)) take(scene, index, null);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      goal = index;
      send();
      stage.classList.add('is-switching');
      paint();
      loop.start();
      return true;
    },
    close() {
      finish();
      clearTimeout(forget);
      observer.disconnect();
      stage.removeEventListener('load', add, true);
      prism.close();
    },
  };
}
