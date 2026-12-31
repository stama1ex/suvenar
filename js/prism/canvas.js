// «Призма»: линза, которая размывает картинку и раскладывает её на цвета. Рисует видеокарта, без three.js.
// Точка холста читает картинку не в одном месте, а в нескольких подряд, и красный, зелёный и синий берут
// разные концы этого отрезка. Короткий отрезок — картинка резкая, длинный — радужный шлейф.
// Холст только украшает: в покое он не рисует ни кадра, а без WebGL2 страница работает как обычная.
import { h } from '../lib/dom.js';
import { reducedMotion } from '../lib/motion.js';
import { savesData } from '../lib/network.js';

const MAX_POINTS = 2.2e6; // на огромном экране размытому краю лишняя резкость ни к чему

/** Один треугольник, который накрывает весь холст. */
export const WHOLE_CANVAS = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

/** Общее начало всех шейдеров призмы. */
const COMMON = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform vec2 size;     // холст в пикселях страницы
uniform float density; // точек экрана на один такой пиксель
uniform vec3 paper;    // фон страницы
uniform vec3 ink;      // главный цвет темы
uniform float night;   // 1 — тема тёмная
out vec4 result;

// Сколько красного, зелёного и синего даёт место на отрезке от 0 до 1.
vec3 rainbow(float place) {
  vec3 away = (vec3(0.0, 0.5, 1.0) - place) / 0.34;
  return exp(-away * away);
}

// Мелкий шум: без него в шлейфе видны ступени.
float noise() {
  return fract(52.98 * fract(0.0671 * gl_FragCoord.x + 0.00584 * gl_FragCoord.y));
}

// Блик на кромке линзы. Пустой фон не светится.
vec3 glint(vec3 color, float power) {
  vec3 other = abs(color - paper);
  power *= smoothstep(0.04, 0.4, max(other.r, max(other.g, other.b)));
  return mix(mix(color, ink, power * 0.55), color + ink * power, night);
}
`;

const prismAllowed = () => Boolean(window.WebGL2RenderingContext) && !reducedMotion() && !savesData();

/**
 * Зовёт callback, когда призму можно включать. Первые секунды браузер иногда считает сеть слабой,
 * поэтому при отказе ждём его новой оценки. Включённую призму обратно не выключаем.
 */
export function whenPrismAllowed(callback) {
  if (prismAllowed()) {
    callback();
    return;
  }
  const { connection } = navigator;
  const check = () => {
    if (!prismAllowed()) return;
    connection.removeEventListener('change', check);
    callback();
  };
  connection?.addEventListener?.('change', check);
}

/** Уступает место странице: долгая работа с видеокартой идёт кусочками. */
export const breathe = (ms = 0) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Собирает программу видеокарты. Ждёт в стороне: на Windows сборка идёт десятки миллисекунд. */
export async function compile(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  const waiting = gl.getExtension('KHR_parallel_shader_compile');
  while (waiting && !gl.isContextLost() && !gl.getProgramParameter(program, waiting.COMPLETION_STATUS_KHR)) await breathe(30);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Призма: ${gl.getProgramInfoLog(program)}`);
  return program;
}

/** Холст внутри host с одним шейдером. */
export class PrismCanvas {
  static async open(host, className, shader, onLost) {
    const canvas = h('canvas', { class: className, 'aria-hidden': 'true' });
    const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('Призма: нет WebGL2');
    const program = await compile(gl, WHOLE_CANVAS, COMMON + shader);
    host.append(canvas);
    return new PrismCanvas(canvas, gl, program, onLost);
  }

  constructor(canvas, gl, program, onLost) {
    Object.assign(this, { canvas, gl, program, onLost, width: 0, height: 0, density: 1 });
    this.use();
    this.readTheme();
    this.theme = new MutationObserver(() => {
      this.use();
      this.readTheme();
      this.onTheme?.();
    });
    this.theme.observe(document.documentElement, { attributeFilter: ['class'] });
    canvas.addEventListener('webglcontextlost', onLost); // браузер вправе забрать видеокарту
  }

  /** Числа и векторы для шейдера: set({ time: 0.5, centre: [0.1, 0.9] }). */
  set(values) {
    for (const [name, value] of Object.entries(values)) {
      const place = this.gl.getUniformLocation(this.program, name);
      const list = [value].flat();
      this.gl[`uniform${list.length}f`](place, ...list);
    }
  }

  readTheme() {
    const style = getComputedStyle(this.canvas);
    const paper = colorOf(style.getPropertyValue('--background')).slice(0, 3);
    const ink = colorOf(style.getPropertyValue('--primary')).slice(0, 3);
    this.set({ paper, ink, night: paper[0] + paper[1] + paper[2] < 1.5 ? 1 : 0 });
  }

  /** Холст по размеру своего места на странице. Отвечает true, если размер изменился. */
  fit() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const density = Math.min(devicePixelRatio, 2, Math.sqrt(MAX_POINTS / (width * height || 1)));
    if (!width || !height || (width === this.width && height === this.height && density === this.density)) return false;
    this.resize(width, height, density);
    return true;
  }

  resize(width, height, density) {
    Object.assign(this, { width, height, density });
    this.canvas.width = Math.round(width * density);
    this.canvas.height = Math.round(height * density);
    this.use();
    this.set({ size: [width, height], density });
  }

  /** Снова наш шейдер на весь холст: рядом могла работать другая программа. */
  use() {
    this.gl.useProgram(this.program);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  draw() {
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  close() {
    this.theme.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext(); // память видеокарты отдаём сразу
    this.canvas.remove();
  }
}

/** Цвет из CSS в четыре числа от 0 до 1. Любую запись, и oklch тоже, понимает сам холст. */
export function colorOf(color) {
  const context = h('canvas', { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  return [...context.getImageData(0, 0, 1, 1).data].map((value) => value / 255);
}

/** Пачка картинок одной текстурой: номер картинки — третья координата. */
export function createSheets(gl, width, height, count) {
  const sheets = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, sheets);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.RGBA8, width, height, count);
  smoothTexture(gl, gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR);
  return sheets;
}

export function smoothTexture(gl, target, filter = gl.LINEAR) {
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/** Кадры, пока step отвечает true. Дальше тишина до следующего start. */
export function createLoop(step) {
  let frame = 0;
  let before = 0;
  const tick = (now) => {
    const seconds = Math.min(Math.max((now - before) / 1000, 0.001), 0.05);
    before = now;
    frame = step(seconds) ? requestAnimationFrame(tick) : 0;
  };
  return {
    start() {
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}
