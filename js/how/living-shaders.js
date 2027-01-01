// Дополнения к шейдерам three.js: светящаяся линия идёт по печати снизу вверх, перед ней магнит, за ней живая сцена.
// Высота точки (up) меряется по печати: 0 — низ, 1 — верх. Все материалы читают одни и те же uniforms.
import { Color, Matrix4 } from 'three';

const HEIGHT = '0.898'; // высота печати, если ширина 1

const LINE = /* glsl */ `
uniform float uReveal;
uniform float uLine;
uniform vec3 uLineColor;
vec3 lineLight(float up) {
  float away = abs(uReveal - up);
  float core = pow(max(0.0, 1.0 - away / 0.012), 2.0) * 2.5;
  float halo = pow(max(0.0, 1.0 - away / 0.08), 2.0) * 0.45;
  return uLineColor * (core + halo) * uLine;
}`;

// За линией рельеф магнита уходит вглубь: иначе из-под живых танцоров выглядывали бы такие же, но неподвижные.
const SINK = {
  '#include <common>': /* glsl */ `
uniform float uReveal;
uniform float uHasScene;`,
  '#include <begin_vertex>': /* glsl */ `
float passed = smoothstep(0.0, 0.03, uReveal - (position.y / ${HEIGHT} + 0.5)) * uHasScene;
transformed.z = mix(transformed.z, min(transformed.z, -0.004), passed);`,
};

const GLOWING_PRINT = {
  '#include <common>': LINE,
  '#include <emissivemap_fragment>': 'totalEmissiveRadiance += lineLight(1.0 - vMapUv.y);',
};

// Фигуры живой сцены вырастают из печати на свою высоту, а выше линии их нет.
const RISE = {
  '#include <common>': /* glsl */ `
uniform float uReveal;
uniform float uRisen;
uniform mat4 uPrint;
uniform mat4 uPrintInverse;
varying float vUp;`,
  '#include <project_vertex>': /* glsl */ `
vec4 onPrint = uPrintInverse * modelMatrix * vec4(transformed, 1.0);
vUp = onPrint.y / ${HEIGHT} + 0.5;
onPrint.z *= mix(0.3, 1.0, smoothstep(0.0, 0.35, uReveal - vUp + uRisen * 0.4));
gl_Position = projectionMatrix * viewMatrix * uPrint * onPrint;`,
};

const CUT = {
  '#include <common>': `varying float vUp;${LINE}`,
  '#include <clipping_planes_fragment>': 'if (vUp > uReveal) discard;',
};

const CUT_AND_GLOW = { ...CUT, '#include <envmap_fragment>': 'outgoingLight += lineLight(vUp);' };

export const createUniforms = () => ({
  uReveal: { value: 0 }, // где линия
  uLine: { value: 0 }, // её яркость
  uLineColor: { value: new Color() },
  uHasScene: { value: 0 }, // есть ли что показать за линией
  uRisen: { value: 0 }, // 1 — фигуры поднялись на полную высоту
  uPrint: { value: new Matrix4() }, // где сейчас магнит
  uPrintInverse: { value: new Matrix4() },
});

export const addToPrint = (material, uniforms) => extend(material, uniforms, 'living-print', SINK, GLOWING_PRINT);
export const addToEdge = (material, uniforms) => extend(material, uniforms, 'living-edge', SINK);

/** Стекло и лучи солнца прозрачные, линия на них не светится. */
export function addToScene(material, uniforms) {
  if (material.transparent) extend(material, uniforms, 'living-glass', RISE, CUT);
  else extend(material, uniforms, 'living-figure', RISE, CUT_AND_GLOW);
}

/** Дописывает код после названных кусков шейдера. По name three.js отличает наши программы друг от друга. */
function extend(material, uniforms, name, vertex, fragment = {}) {
  const insert = (shader, additions) => Object.entries(additions)
    .reduce((text, [place, code]) => text.replace(place, `${place}\n${code}`), shader);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = insert(shader.vertexShader, vertex);
    shader.fragmentShader = insert(shader.fragmentShader, fragment);
  };
  material.customProgramCacheKey = () => name;
}
