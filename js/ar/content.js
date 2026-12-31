import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { firstFrame } from '../lib/video.js';
import { asset } from './engine.js';

/** Свет для моделей. Один и тот же с камерой и без неё, чтобы сувенир выглядел одинаково. */
export function addLight(scene) {
  const sky = new THREE.HemisphereLight(0xffffff, 0xbbc4d4, 2.3);
  const key = new THREE.DirectionalLight(0xffffff, 3);
  key.position.set(0.6, 1.2, 1.4);
  const fill = new THREE.DirectionalLight(0xffffff, 1.2);
  fill.position.set(-0.8, -0.4, 0.9);
  scene.add(sky, key, fill);
}

/**
 * Собирает содержимое сувенира: { group, play, pause, restart, update, dispose, time, ended }.
 * onProgress получает долю загруженной модели от 0 до 1.
 */
export async function buildContent(item, print, onProgress = () => {}) {
  const group = new THREE.Group();
  const parts = await Promise.all([
    item.video && buildVideo(item, print, group),
    item.model && buildModel(item, print, group, onProgress),
  ]);
  const active = parts.filter(Boolean);
  const story = active.at(-1); // время и конец рассказа берём у модели, если она есть
  return {
    group,
    play: () => active.forEach((part) => part.play()),
    pause: () => active.forEach((part) => part.pause()),
    restart: () => active.forEach((part) => part.restart()),
    update: (delta) => active.forEach((part) => part.update(delta)),
    dispose: () => active.forEach((part) => part.dispose()),
    get time() {
      return story.time();
    },
    get ended() {
      return story.ended() || active.some((part) => part.needsTap?.());
    },
  };
}

async function buildVideo(item, print, group) {
  const video = document.createElement('video');
  Object.assign(video, { src: asset(item.video), loop: true, muted: true, playsInline: true, preload: 'auto' });
  if (!await firstFrame(video) && !video.videoWidth) { // запуск запретили, но размер кадра узнать надо
    await new Promise((resolve) => { video.onloadedmetadata = resolve; });
  }
  video.currentTime = 0;
  let needsTap = false; // телефон бережёт заряд: ролик пойдёт только по нажатию «Ещё раз»
  const play = () => video.play().then(
    () => { needsTap = false; },
    ({ name }) => { needsTap = name === 'NotAllowedError'; },
  );

  const width = print.width * item.videoScale;
  const height = print.height * item.videoScale;
  const map = new THREE.VideoTexture(video);
  map.colorSpace = THREE.SRGBColorSpace;
  // Кадр заполняет печать без растяжения, лишнее срезается по краям.
  const plane = width / height;
  const frame = video.videoWidth / video.videoHeight;
  map.repeat.set(Math.min(1, plane / frame), Math.min(1, frame / plane));
  map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2);

  const alphaMap = item.mask ? await silhouette(asset(item.mask)) : null;
  const geometry = new THREE.PlaneGeometry(width, height);
  const material = new THREE.MeshBasicMaterial({ map, alphaMap, transparent: Boolean(alphaMap), toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(print.x, print.y, 0);
  group.add(mesh);

  return {
    play,
    needsTap: () => needsTap,
    pause: () => video.pause(),
    restart() {
      video.currentTime = 0;
      play();
    },
    time: () => video.currentTime,
    ended: () => video.ended,
    update() {},
    dispose() {
      video.pause();
      video.removeAttribute('src');
      video.load();
      for (const resource of [geometry, material, map, alphaMap]) resource?.dispose();
    },
  };
}

/** three читает alphaMap из зелёного канала, а контур сувенира лежит в альфе: переносим. */
async function silhouette(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  let transparent = false;
  for (let i = 0; i < pixels.data.length; i += 4) {
    const alpha = pixels.data[i + 3];
    if (alpha < 250) transparent = true;
    pixels.data.fill(alpha, i, i + 3);
    pixels.data[i + 3] = 255;
  }
  if (!transparent) return null;
  context.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

async function buildModel(item, print, group, onProgress) {
  const load = () => new GLTFLoader().loadAsync(asset(item.model), ({ loaded, total }) => {
    if (total) onProgress(loaded / total);
  });
  const gltf = await load().catch(load); // мобильная сеть моргнула — качаем ещё раз
  const model = gltf.scene;
  model.traverse((node) => {
    if (node.isMesh) node.frustumCulled = false; // коробка скелетной модели врёт, части пропадали бы
  });

  const [clip] = gltf.animations;
  const mixer = clip ? new THREE.AnimationMixer(model) : null;
  const action = clip ? mixer.clipAction(clip) : null;

  // Размер меряем с запущенным клипом: в позе покоя модель меньше настоящей.
  // Числа scale в data/ar.json подобраны именно под этот способ.
  const box = new THREE.Box3();
  action?.play();
  for (const phase of clip ? [0, 0.25, 0.5, 0.75] : [0]) {
    mixer?.setTime(clip.duration * phase);
    model.updateMatrixWorld(true);
    box.union(new THREE.Box3().setFromObject(model));
  }
  if (action) {
    mixer.setTime(0);
    action.stop();
    action.reset();
    action.setLoop(item.loop ? THREE.LoopRepeat : THREE.LoopOnce, item.loop ? Infinity : 1);
    action.clampWhenFinished = !item.loop;
  }

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const scale = (print.width * item.scale) / Math.max(size.x, size.y, size.z);

  // Масштаб — на обёртке: клип может двигать корень модели и стёр бы его.
  const fit = new THREE.Group();
  fit.scale.setScalar(scale);
  fit.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  fit.add(model);
  // В glTF верх — это Y, а от метки наружу смотрит Z.
  const stand = new THREE.Group();
  stand.rotation.x = Math.PI / 2;
  stand.add(fit);
  const holder = new THREE.Group();
  holder.rotation.set(...item.rotation);
  holder.position.set(print.x + item.offset[0], print.y + item.offset[1], item.offset[2]);
  holder.add(stand);
  group.add(holder);

  let playing = false;
  return {
    play() {
      if (action && !action.isRunning() && action.time === 0) action.play();
      playing = true;
    },
    pause() {
      playing = false;
    },
    restart() {
      action?.reset().play();
      playing = true;
    },
    time: () => action?.time ?? 0,
    ended: () => Boolean(action) && !item.loop && action.time >= clip.duration,
    update(delta) {
      if (playing) mixer?.update(delta);
    },
    dispose() {
      mixer?.stopAllAction();
      model.traverse((node) => {
        node.geometry?.dispose();
        for (const material of [node.material].flat().filter(Boolean)) {
          for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
          material.dispose();
        }
      });
    },
  };
}
