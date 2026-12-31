// Печать магнита оживает: снизу вверх идёт светящаяся линия, ниже неё вместо картинки видео.
import * as THREE from 'three';
import { clamp, lerp, progress, reducedMotion, smooth } from '../lib/motion.js';
import { addSources, playQuietly } from '../lib/video.js';
import { LOAD_VIDEO_AT, PLAY_AT, TIMES } from './timeline.js';

const VIDEO_START = 0.5; // первые полсекунды ролика ещё неподвижны
const STILL_FRAME = 1.7; // чёткий кадр для тех, кто просил меньше движения
const HIDDEN = -0.05; // линия ниже печати
const OPEN = 1.08; // линия выше печати

// Дополнение к обычному материалу three.js. howUp — высота точки на печати от 0 до 1.
const DECLARE = /* glsl */ `#include <common>
uniform sampler2D uVideo;
uniform float uReveal;
uniform float uLine;
uniform vec3 uLineColor;`;

const PAINT = /* glsl */ `#include <map_fragment>
float howUp = 1.0 - vMapUv.y;
float howEdge = uReveal - howUp;
float howAlive = smoothstep(0.0, 0.03, howEdge);
float howThin = pow(clamp(1.0 - abs(howEdge) / 0.012, 0.0, 1.0), 2.0) * 2.5;
float howWide = pow(clamp(1.0 - abs(howEdge) / 0.08, 0.0, 1.0), 2.0) * 0.45;
vec3 howVideo = sRGBTransferEOTF(texture2D(uVideo, vMapUv)).rgb;
diffuseColor.rgb *= 1.0 - howAlive;`;

// Видео светится само, иначе студийный свет исказил бы его цвета.
const GLOW = /* glsl */ `#include <emissivemap_fragment>
totalEmissiveRadiance += howVideo * howAlive + uLineColor * (howThin + howWide) * uLine;`;

const VARNISH = /* glsl */ `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat *= 1.0 - 0.85 * howAlive;
#endif`;

/** wake просит сцену нарисовать новый кадр. */
export function createLivingPrint(material, wake) {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto' });
  const texture = new THREE.VideoTexture(video);
  texture.flipY = false; // иначе картинка перевернётся
  texture.colorSpace = THREE.SRGBColorSpace;
  const uniforms = {
    uVideo: { value: texture },
    uReveal: { value: HIDDEN },
    uLine: { value: 0 },
    uLineColor: { value: new THREE.Color() },
  };
  let goal = HIDDEN;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', DECLARE)
      .replace('#include <map_fragment>', PAINT)
      .replace('#include <emissivemap_fragment>', GLOW)
      .replace('#include <lights_physical_fragment>', VARNISH);
  };
  video.addEventListener('loadeddata', () => {
    video.currentTime = reducedMotion() ? STILL_FRAME : VIDEO_START;
  }, { once: true });
  video.addEventListener('seeked', () => {
    texture.needsUpdate = true;
    wake();
  });

  return {
    /** Видео ещё грузится, а линии уже пора идти. */
    isLate: (s) => s > TIMES.reveal[0] && video.childElementCount > 0 && video.readyState < 2,
    isMoving: () => !video.paused || Math.abs(goal - uniforms.uReveal.value) > 0.001,
    /** Доля открытой печати. */
    share: () => clamp((uniforms.uReveal.value - HIDDEN) / (OPEN - HIDDEN), 0, 1),

    update(s, time, { near, reduced, mono }) {
      if (s > LOAD_VIDEO_AT && !video.childElementCount) addSources(video, 'video/how/m01-alive');
      const ready = video.readyState >= 2;
      const opened = progress(s, ...TIMES.reveal);
      const isWanted = near && !reduced && s > PLAY_AT;
      if (isWanted && ready && video.paused) {
        if (opened === 0) video.currentTime = VIDEO_START;
        playQuietly(video);
      }
      if (!isWanted) video.pause();
      goal = ready ? lerp(HIDDEN, OPEN, opened) : HIDDEN;
      const speed = reduced ? 1 : 1 - Math.exp(-time * 12); // опоздавшее видео откроется плавно
      uniforms.uReveal.value += (goal - uniforms.uReveal.value) * speed;
      const share = this.share();
      uniforms.uLine.value = smooth(share, 0, 0.125) * (1 - smooth(share, 0.82, 1));
      uniforms.uLineColor.value.set(mono ? '#ffffff' : '#c585ed').multiplyScalar(2.4);
    },

    dispose() {
      video.pause();
      video.replaceChildren();
      video.load(); // браузер бросает недокачанный ролик
      texture.dispose();
    },
  };
}
