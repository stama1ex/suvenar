// Лента соседних товаров под линзой: посередине сувенир крупный и резкий, к краям экрана линза тянет его и раскладывает на цвета.
import { PrismCanvas, breathe, createLoop, createSheets } from './canvas.js';

const FAST = 2600; // px в секунду: с такой скоростью ленты шлейф самый длинный

const RIBBON = `
uniform sampler2DArray sheets;
uniform float count;   // сколько сувениров в круге
uniform float side;    // сторона листа в точках
uniform float scroll;  // насколько прокручена лента
uniform float stride;  // расстояние между сувенирами
uniform float item;    // ширина сувенира
uniform float speed;   // от 0 до 1

const float READS = 12.0;

// Лента без линзы. p — точка от середины холста, y вверх. blur — сколько пикселей закрывает одно чтение.
vec4 ribbon(vec2 p, float blur) {
  float number = round((p.x + scroll) / stride);
  float centre = number * stride - scroll;
  float away = clamp(centre / (size.x / 2.0), -1.5, 1.5);
  float height = item * (1.0 + 0.24 * smoothstep(0.0, 1.0, 1.0 - min(1.0, abs(centre) / (stride * 1.1))));
  // Боковые сувениры развёрнуты к середине: из точки экрана находим точку на повёрнутой картинке.
  float angle = -sign(away) * pow(min(abs(away), 1.0), 1.3) * 0.95;
  float eye = height * 2.6;
  float x = p.x - centre;
  float onItem = x * eye / (eye * cos(angle) + x * sin(angle));
  vec2 at = vec2(onItem, -p.y * (eye - onItem * sin(angle)) / eye) / height + 0.5;
  if (at != clamp(at, 0.0, 1.0)) return vec4(0.0);
  float detail = log2(side / height * max(blur, 1.0 / density));
  return textureLod(sheets, vec3(at, mod(number, count)), max(detail, 0.0));
}

vec3 onPaper(vec4 color) {
  return color.rgb + paper * (1.0 - color.a);
}

void main() {
  vec2 p = gl_FragCoord.xy / density - size / 2.0;
  float middle = size.x / 2.0;
  float far = length(vec2(p.x / middle, p.y / (size.y * 1.35)));
  float bend = smoothstep(0.52, 1.0, far);
  float strong = bend * bend;
  float force = 1.0 + speed * 0.7;
  float reach = max(middle, 210.0); // на телефоне края близко, иначе линзы было бы не видно
  vec2 outward = normalize(vec2(p.x, p.y * 0.4) + 0.0001);

  // У края картинка тянется наружу и расходится вверх и вниз, а волны не дают ей быть ровной.
  vec2 q = p - outward * strong * reach * 0.2 * force;
  float waves = 0.5 * sin(p.x * 0.011 + scroll * 0.004) + 0.3 * sin(p.x * 0.023 - scroll * 0.007);
  q.y = q.y * (1.0 - bend * (0.2 + 0.12 * waves)) + strong * waves * item * 0.07;
  if (abs(q.y) > item * 0.68) {
    result = vec4(paper, 1.0);
    return;
  }

  float trail = strong * reach * 0.14 * force + speed * 9.0;
  if (trail * density < 1.0) {
    result = vec4(onPaper(ribbon(q, 0.0)), 1.0);
    return;
  }
  float reads = clamp(ceil(trail * density * 0.45), 5.0, READS); // короткому шлейфу хватает пяти чтений
  float start = mix(0.5, noise(), 0.45);
  vec3 sum = vec3(0.0), total = vec3(0.0);
  for (float i = 0.0; i < reads; i++) {
    float place = (i + start) / reads;
    vec3 share = rainbow(place);
    sum += onPaper(ribbon(q + outward * trail * (place - 0.5), trail / reads * 0.8)) * share;
    total += share;
  }
  float rim = (far - 0.9) / 0.07;
  vec3 color = glint(sum / total, exp(-rim * rim) * 0.42);
  float fade = max(smoothstep(0.86, 1.0, abs(p.x) / middle), smoothstep(0.4, 0.5, abs(p.y) / size.y));
  result = vec4(mix(color, paper, fade), 1.0);
}`;

/**
 * host — место ленты, track — её прокручиваемый список, pictures — картинки сувениров, side — сторона листа.
 * Прокрутку, шаг и размер берём у списка: ссылки, инерция и клавиатура остаются браузерными.
 */
export async function openRibbon(host, track, pictures, side, onLost) {
  const [prism, bitmaps] = await Promise.all([
    PrismCanvas.open(host, 'ribbon__prism', RIBBON, onLost),
    Promise.all(pictures.map((picture) => toBitmap(picture, side))),
  ]);
  const { gl, canvas } = prism;
  createSheets(gl, side, side, bitmaps.length);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (const [index, bitmap] of bitmaps.entries()) {
    const { width, height } = bitmap;
    const [x, y] = [Math.floor((side - width) / 2), Math.floor((side - height) / 2)];
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, x, y, index, width, height, 1, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    bitmap.close();
    await breathe();
  }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  prism.set({ count: bitmaps.length, side });

  let speed = 0;
  let last = track.scrollLeft;
  const loop = createLoop((seconds) => {
    const scroll = track.scrollLeft;
    const moved = Math.abs(scroll - last);
    last = scroll;
    if (moved < prism.width) { // дальше экрана за кадр — это список перескочил на круг назад
      const now = Math.min(1, moved / seconds / FAST);
      speed += (now - speed) * (now > speed ? 0.3 : 0.1);
    }
    if (speed < 0.003) speed = 0;
    prism.set({ scroll, speed });
    prism.draw();
    return speed > 0;
  });
  const measure = () => {
    const cell = track.querySelector('li');
    prism.fit();
    prism.set({ stride: cell.getBoundingClientRect().width, item: cell.querySelector('img').getBoundingClientRect().width });
    loop.start();
  };
  measure();
  prism.onTheme = loop.start;
  new ResizeObserver(measure).observe(canvas);
  track.addEventListener('scroll', loop.start, { passive: true });

  return {
    close() {
      loop.stop();
      track.removeEventListener('scroll', loop.start);
      prism.close();
    },
  };
}

/** Картинка, вписанная в квадрат side. */
async function toBitmap(source, side) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const scale = side / Math.max(image.naturalWidth, image.naturalHeight);
  return createImageBitmap(image, {
    resizeWidth: Math.max(1, Math.round(image.naturalWidth * scale)),
    resizeHeight: Math.max(1, Math.round(image.naturalHeight * scale)),
    resizeQuality: 'high',
    premultiplyAlpha: 'premultiply',
  });
}
