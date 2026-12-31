// Стекло капли: видеокарта рисует значки под ней увеличенными, а у кромки — изогнутыми и с радугой.
import { WHOLE_CANVAS, colorOf, compile, smoothTexture } from '../prism/canvas.js';
import { DENT, DROP_GLASS } from './bend.js';

const MOST_TABS = 5;
const ZOOM = 1.14; // значки под каплей крупнее
const RAINBOW = 5; // px: на столько у кромки расходятся красный и синий

const float = (value) => value.toFixed(3); // в шейдере у дробного числа обязательно есть точка

const SHADER = `#version 300 es
precision highp float;
uniform sampler2D tabs;  // снимок вкладок
uniform vec2 margin;     // поля холста вокруг панели
uniform vec2 bar;        // размер панели
uniform float density, tall; // точек на пиксель и высота холста в точках
uniform vec2 centre, box, stretched; // капля: середина, полуразмеры, растяжение
uniform float wake, speed;
uniform float hasPage;   // 1 — страницу у рамки уже нарисовал page-edge.js
uniform vec2 places[${MOST_TABS}]; // вкладки: середина и полуширина
uniform float count;
uniform vec3 accent, paper;
uniform vec4 frameColor;
out vec4 result;

const int RAYS = 10;

// Цвет луча: 0 — красный, 0.5 — зелёный, 1 — синий.
vec3 ray(float part) {
  vec3 near = vec3(1.6, 1.35, 1.6) - abs(part - vec3(0.08, 0.5, 0.92)) * vec3(3.4, 3.6, 3.4);
  return clamp(near, 0.0, 1.0);
}

// Кладёт поверх нарисованного ещё один слой.
void cover(vec3 color, float alpha) {
  result = result * (1.0 - alpha) + vec4(color, alpha);
}

// Расстояние до края панели: внутри меньше нуля.
float toBar(vec2 p) {
  float r = bar.y / 2.0;
  return distance(p, vec2(clamp(p.x, r, bar.x - r), r)) - r;
}

// От прямой середины капли до точки: так капля — круг, вытянутый в стороны.
vec2 fromAxis(vec2 local) {
  float side = max(abs(local.x) - box.x + box.y, 0.0);
  return vec2(side * sign(local.x), local.y);
}

// То же для рамки панели, которую вдавила капля.
float toFrame(vec2 p, float most) {
  vec2 local = (p - centre) / stretched;
  vec2 across = fromAxis(local);
  vec2 rim = local - across + across / max(length(across), 0.001) * box.y;
  float end = 1.0 - clamp(toBar(centre + stretched * rim) / most / ${float(DENT.ends)}, 0.0, 1.0);
  return toBar(p) + ${float(DENT.depth)} * min(1.0, most / ${float(DENT.full)}) * sqrt(1.0 - end * end);
}

// Есть ли в этом месте значок или буква. Каждая вкладка увеличена вокруг своей середины.
float mark(vec2 p, float zoom, float blur) {
  float found = 0.0;
  for (int i = 0; i < int(count); i++) {
    vec2 middle = vec2(places[i].x, bar.y / 2.0);
    vec2 from = (p - middle) / zoom;
    if (abs(from.x) < places[i].y) found = max(found, textureLod(tabs, (middle + from) / bar, blur).a);
  }
  return found;
}

float brightest(vec3 color) {
  return max(color.r, max(color.g, color.b));
}

void main() {
  result = vec4(0.0);
  vec2 p = vec2(gl_FragCoord.x, tall - gl_FragCoord.y) / density - margin;
  vec2 away = fromAxis((p - centre) / stretched);
  float far = max(length(away), 0.001);
  vec2 normal = away / far;
  float depth = (box.y - far) * min(stretched.x, stretched.y); // глубина от кромки капли, px
  float inside = clamp(0.5 + depth * density, 0.0, 1.0);
  if (inside == 0.0) return;

  float day = dot(paper, vec3(1.0 / 3.0)); // 1 — светлая тема
  float slope = 1.0 - clamp(depth / ${float(DROP_GLASS.width)}, 0.0, 1.0);
  float edge = slope * slope * wake;
  vec2 bent = p - normal * slope * slope * slope * ${float(DROP_GLASS.shift)} * wake;
  float zoom = mix(1.0, ${float(ZOOM)}, wake);
  // Цвета расходятся не поперёк края, а накрест: сверху и снизу вбок, по бокам вверх и вниз.
  vec2 fan = -normal.yx * edge * ${float(RAINBOW * 2)};
  float corner = 2.0 * normal.x * normal.y; // на углах капли ±1

  float most = box.y * stretched.y - bar.y / 2.0; // насколько капля выше панели
  bool nearFrame = most > 0.0 && toFrame(p, most) < 12.0;
  bool plain = edge < 0.003 && !nearFrame && abs(speed) < 0.05; // в середине лучи не расходятся

  vec3 marks = vec3(0.0), outside = vec3(0.0), frame = vec3(0.0), glow = vec3(0.0), sum = vec3(0.0);
  for (int i = 0; i < RAYS; i++) {
    float shift = plain ? 0.0 : float(i) / float(RAYS - 1) - 0.5;
    vec3 light = plain ? vec3(1.0) : ray(shift + 0.5);
    marks += light * mark(bent + fan * shift - vec2(speed * shift * 3.0, 0.0), zoom, edge * 2.6);
    if (nearFrame) {
      float to = toFrame(p + fan * shift * 0.6, most);
      outside += light * smoothstep(-0.6, 0.6, to);
      frame += light * smoothstep(1.0, 0.1, abs(to + 0.4));
    }
    float thin = smoothstep(1.6, 0.0, abs(depth - 2.4 - shift * corner * 5.0));
    float wide = smoothstep(5.0, 0.0, abs(depth - 4.5 - shift * corner * 9.0));
    glow += light * (thin * 0.44 + wide * 0.22);
    sum += light;
    if (plain) break;
  }

  // Полоса страницы между краем капли и вдавленной рамкой: ровный цвет, пока её не нарисовал холст края.
  outside *= (1.0 - hasPage) / sum;
  result = vec4(paper * outside, mix(brightest(outside), dot(outside, vec3(1.0 / 3.0)), day));

  // Рамка панели. На светлой теме она темнее страницы, поэтому цвета не добавляет, а отнимает.
  frame *= frameColor.a * smoothstep(0.0, 1.5, most) / sum;
  float line = brightest(frame);
  cover(day > 0.5 ? line - frame * (1.0 - frameColor.rgb) : frame * frameColor.rgb, line);

  // Радужная кайма на углах.
  glow *= smoothstep(0.0, 1.0, abs(corner)) * wake * mix(1.0, 0.8, day) / sum;
  cover(glow, brightest(glow));

  // Значки: общая часть лучей в цвете вкладки, а там, где лучи разошлись, видна радуга.
  marks = min(marks / sum * (1.0 + edge * 1.2), 1.0);
  float strong = brightest(marks);
  marks = mix(marks, vec3(strong), 0.32); // чистые цвета резали бы глаз
  float white = min(marks.r, min(marks.g, marks.b));
  vec3 color = mix(accent, vec3(1.0), edge * 0.6 * (1.0 - day));
  cover(color * white + (marks - white) * mix(1.0, 0.75, day), strong);

  // Кромка: тонкая тёмная линия и свет внутри неё, сверху и снизу ярче.
  cover(vec3(0.0), smoothstep(1.1, 0.1, abs(depth - 0.5)) * mix(0.5, 0.2, day) * wake);
  float facing = dot(normal, normalize(vec2(-0.3, -0.95)));
  float shine = smoothstep(1.2, 0.1, abs(depth - 1.7)) * (0.05 + 0.2 * facing * facing) * mix(1.0, 1.6, day) * wake;
  cover(vec3(shine), shine);
  result *= inside;
}`;

/** canvas — холст поверх панели с полями margin px. */
export async function openLens(canvas, margin) {
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl) throw new Error('Стекло меню: нет WebGL2');
  const program = await compile(gl, WHOLE_CANVAS, SHADER);
  const places = new Map();
  const set = (name, ...values) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    gl[`uniform${values.length}f`](places.get(name), ...values);
  };
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  smoothTexture(gl, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR);
  gl.enable(gl.SCISSOR_TEST);

  let density = 1;
  return {
    resize(width, height, points) {
      density = points;
      canvas.width = Math.round((width + margin * 2) * density);
      canvas.height = Math.round((height + margin * 2) * density);
      gl.viewport(0, 0, canvas.width, canvas.height);
      set('margin', margin, margin);
      set('bar', width, height);
      set('density', density);
      set('tall', canvas.height);
    },

    /** picture — снимок вкладок, tabs — их места: [{ middle, width }]. */
    load(picture, tabs, bar) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D); // у кромки буквы берутся из уменьшенных, размытых копий
      const style = getComputedStyle(bar);
      const color = (name) => colorOf(style.getPropertyValue(name));
      set('accent', ...color('--nav-accent').slice(0, 3));
      set('paper', ...color('--background').slice(0, 3));
      set('frameColor', ...color('--nav-bent'));
      set('count', Math.min(tabs.length, MOST_TABS));
      tabs.slice(0, MOST_TABS).forEach(({ middle, width }, i) => set(`places[${i}]`, middle, width / 2));
    },

    draw({ x, y, half, scale, wake, speed }, hasPage) {
      gl.scissor(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // Считаем только саму каплю, а не весь холст.
      const [width, height] = [half[0] * scale[0] + 2, half[1] * scale[1] + 2];
      gl.scissor(
        Math.floor((x - width + margin) * density), Math.floor(canvas.height - (y + height + margin) * density),
        Math.ceil(width * 2 * density), Math.ceil(height * 2 * density),
      );
      set('centre', x, y);
      set('box', ...half);
      set('stretched', ...scale);
      set('wake', wake);
      set('speed', speed * wake);
      set('hasPage', hasPage ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    close: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
