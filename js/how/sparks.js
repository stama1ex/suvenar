// Искры вокруг ожившего магнита: маленькие четырёхлучевые звёзды вылетают из-за его края.
// Движение считает видеокарта, у каждой искры только четыре случайных числа.
import * as THREE from 'three';

const COUNT = { wide: 230, narrow: 120 };
const SCALE = { wide: 1, narrow: 0.74 };
const COLORS = {
  dark: ['#c585ed', '#8b8aff', '#ee84d6'],
  light: ['#7a2fa6', '#5a55dc', '#c0419f'],
  mono: ['#ffffff', '#c8c8c8', '#9a9a9a'],
};

const VERTEX = /* glsl */ `
attribute vec4 aRandom; // направление, срок жизни, дальность, размер
uniform float uTime;
uniform float uShow;
uniform float uSpread;
uniform float uScale;
uniform vec2 uText;
uniform vec3 uColors[3];
varying vec4 vColor;
void main() {
  float life = uTime / mix(3.5, 7.0, aRandom.y) + aRandom.z * 5.0;
  float age = fract(life); // 0 — вылетела, 1 — погасла и вылетит снова
  float angle = 6.28318 * aRandom.x + floor(life) * 2.4;
  vec2 way = vec2(cos(angle), sin(angle));
  float edge = 0.43 / max(abs(way.x), abs(way.y) / 0.9); // чуть глубже края магнита
  float calm = 1.0 - 0.5 * max(0.0, dot(way, uText)); // в сторону текста летят вдвое ближе
  float far = edge + mix(0.18, 0.62, aRandom.z) * calm * age * uSpread;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(way * far, 0.0, 1.0);
  gl_Position.z = gl_Position.w * 0.9999; // всегда за магнитом
  gl_PointSize = uScale * mix(9.0, 36.0, aRandom.w * aRandom.w) * mix(0.7, 1.15, age);
  float seen = smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.55, 1.0, age));
  float twinkle = 0.8 + 0.2 * sin(uTime * 2.0 + aRandom.x * 40.0);
  vColor = vec4(uColors[int(aRandom.y * 2.999)], seen * twinkle * uShow);
}`;

const FRAGMENT = /* glsl */ `
varying vec4 vColor;
// Луч звезды: у середины толще, к концу сходит на нет.
float ray(float along, float across, float soft) {
  float thick = 0.2 * pow(max(0.0, 1.0 - along), 1.8);
  return min(1.0, thick / soft) * smoothstep(thick + soft, thick, across);
}
void main() {
  vec2 at = abs(gl_PointCoord * 2.0 - 1.0);
  float soft = fwidth(gl_PointCoord.x) * 2.0; // одна точка экрана
  float star = max(ray(at.x, at.y, soft), ray(at.y, at.x, soft));
  gl_FragColor = vec4(vColor.rgb, vColor.a * star);
}`;

export function createSparks() {
  const random = Float32Array.from({ length: COUNT.wide * 4 }, Math.random);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT.wide * 3), 3));
  geometry.setAttribute('aRandom', new THREE.BufferAttribute(random, 4));
  const uniforms = {
    uTime: { value: 0 },
    uShow: { value: 0 },
    uSpread: { value: 0 },
    uScale: { value: 1 },
    uText: { value: new THREE.Vector2() },
    uColors: { value: COLORS.dark.map(() => new THREE.Color()) },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.position.z = 0.15;

  return {
    points,
    /** show от 0 до 1 — насколько искры видны, time — секунды с прошлого кадра. */
    update(show, time, { wide, density, theme }) {
      const layout = wide ? 'wide' : 'narrow';
      points.visible = show > 0;
      uniforms.uShow.value = show;
      if (!points.visible) {
        uniforms.uSpread.value = 0;
        return;
      }
      uniforms.uTime.value += time;
      uniforms.uSpread.value += (1 - uniforms.uSpread.value) * (1 - Math.exp(-time * 2.6));
      uniforms.uScale.value = SCALE[layout] * density;
      uniforms.uText.value.set(wide ? 1 : 0, wide ? 0 : -1);
      geometry.setDrawRange(0, COUNT[layout]);
      // Шейдер пишет цвет прямо на экран, а Color хранит его для расчёта света.
      COLORS[theme].forEach((color, index) => uniforms.uColors.value[index].set(color).convertLinearToSRGB());
    },
  };
}
