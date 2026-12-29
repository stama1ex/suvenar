// Волна, за которой сувенир оживает в телефоне: перед ней первый кадр ролика, за ней сам ролик.
import { PrismCanvas, createLoop, smoothTexture } from './canvas.js';

const SCREEN = [240, 480, 2]; // ролики сняты в 480×960, больше точек холсту не нужно
const SECONDS = 1.35;

const WAVE = `
uniform sampler2D before, after;
uniform float time;  // 0 — волна вышла, 1 — ушла за край
uniform float reach; // докуда ей идти
uniform vec2 centre; // откуда идёт, в долях экрана
const float READS = 12.0;

// Экран вдвое выше своей ширины: x от 0 до 1, y от 0 до 2 сверху вниз.
vec3 look(vec2 p, float alive) {
  vec2 at = vec2(p.x, p.y / 2.0);
  return mix(texture(before, at).rgb, texture(after, at).rgb, alive);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * density - gl_FragCoord.y) / (size.x * density);
  vec2 ray = p - centre * vec2(1.0, 2.0);
  float far = length(ray);
  float angle = atan(-ray.y, ray.x);
  float ripple = 0.018 * sin(angle * 3.0 + time * 4.0) + 0.01 * sin(angle * 7.0 - time * 6.0);
  float edge = far + min(1.0, far * 1.5) * ripple - time * reach; // меньше нуля — волна уже прошла
  float life = smoothstep(0.0, 0.08, time) * (1.0 - smoothstep(0.82, 1.0, time));
  float band = exp(-edge * edge / 0.018) * life;
  float trail = band * 0.17;
  if (trail * size.x < 0.7) {
    result = vec4(look(p, step(edge, 0.0)), 1.0);
    return;
  }

  vec2 along = ray / max(far, 0.0001);
  vec2 bent = p - along * band * (0.09 + edge * 0.55);
  float start = mix(0.5, noise(), 0.5);
  vec3 sum = vec3(0.0), total = vec3(0.0);
  for (float i = 0.0; i < READS; i++) {
    float place = (i + start) / READS;
    float shift = (place - 0.5) * trail;
    vec3 share = rainbow(place);
    sum += look(bent + along * shift, 1.0 - smoothstep(-0.04, 0.04, edge + shift)) * share;
    total += share;
  }
  float crest = exp(-edge * edge / 0.001225) * 0.15 * life;
  result = vec4(sum / total + mix(ink, vec3(1.0), 0.45) * crest, 1.0);
}`;

export async function openWave(host, onLost) {
  const prism = await PrismCanvas.open(host, 'lens__wave', WAVE, onLost);
  const { gl, canvas } = prism;
  prism.resize(...SCREEN);
  const textures = ['before', 'after'].map((name, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    smoothTexture(gl, gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(prism.program, name), unit);
    return (picture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    };
  });
  const [setBefore, setAfter] = textures;

  let film = null;
  let part = 0;
  const paint = () => {
    prism.set({ time: 1 - (1 - part) ** 1.7 }); // быстро вышла, к краю замедлилась
    prism.draw();
  };
  const loop = createLoop((seconds) => {
    part = Math.min(1, part + seconds / SECONDS);
    if (film.readyState >= 2 && !film.seeking) setAfter(film);
    paint();
    canvas.hidden = part === 1; // дальше виден обычный ролик
    return part < 1;
  });

  return {
    hide() {
      loop.stop();
      canvas.hidden = true;
    },
    /** Закрывает экран первым кадром. */
    hold(picture) {
      loop.stop();
      setBefore(picture);
      setAfter(picture);
      part = 0;
      paint();
      canvas.hidden = false;
    },
    /** Пускает волну из точки [x, y] в долях экрана. */
    run(video, [x, y]) {
      film = video;
      const reach = Math.hypot(Math.max(x, 1 - x), 2 * Math.max(y, 1 - y)) * 1.18; // до дальнего угла и чуть за него
      prism.set({ centre: [x, y], reach });
      loop.start();
    },
  };
}
