import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { reducedMotion } from '../lib/motion.js';
import { createSway } from './sway.js';
import { warmUp } from './warm-up.js';

const asset = (path) => new URL(`../../${path}`, import.meta.url).href;
const DISTANCE = 5;
const STILL_AT = 12; // секунда, на которой оживление открытки собрано целиком

/**
 * Сувенир, который крутят мышью или пальцем. Возвращает { setRunning, dispose }.
 * from — откуда смотрим сначала, tilt — пределы наклона в долях π, light — яркость света,
 * portraitFit — сколько места по ширине нужно модели в узком окне,
 * onSway — модель покачивается сама, пока её не повернут, и сообщает свой поворот.
 */
export async function createMagnetViewer(canvas, {
  model = 'models/m01.glb', scale = 3.2, zoom = false, from = [0, 0, 1], tilt = [0.3, 0.7], portraitFit = 3.9, light = 1, onSway = null,
} = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.debug.checkShaderErrors = false; // иначе видеодрайвер пишет замечания в консоль

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(...from).setLength(DISTANCE);
  const key = new THREE.DirectionalLight(0xffffff, 2.2 * light);
  key.position.set(-4, 5, 4);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5 * light);
  fill.position.set(5, 1, 3);
  scene.add(key, fill);

  const draco = new DRACOLoader().setDecoderPath(asset('vendor/draco/'));
  const [gltf, studio] = await Promise.all([
    new GLTFLoader().setDRACOLoader(draco).loadAsync(asset(model)),
    new HDRLoader().loadAsync(asset('models/studio-256.hdr')),
  ]);
  draco.dispose();
  studio.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = studio;
  scene.environmentIntensity = 0.7 * light;
  scene.environmentRotation.set(0.35, -1.1, 0);
  gltf.scene.scale.setScalar(scale);
  scene.add(gltf.scene);
  const mixer = playAnimations(gltf);

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enablePan: false,
    enableZoom: zoom,
    enableDamping: true,
    rotateSpeed: 0.7,
    minDistance: 3,
    maxDistance: 8,
    minPolarAngle: Math.PI * tilt[0],
    maxPolarAngle: Math.PI * tilt[1],
  });
  if (!zoom) canvas.style.touchAction = 'pan-y'; // страница под магнитом должна листаться

  const observer = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    const distance = Math.max(DISTANCE, portraitFit / camera.aspect);
    camera.position.setLength(distance);
    controls.maxDistance = Math.max(8, distance + 1);
    camera.updateProjectionMatrix();
  });
  observer.observe(canvas);

  const sway = onSway && !reducedMotion() && createSway(camera, canvas, onSway);
  const clock = new THREE.Timer();
  const draw = (now) => {
    clock.update(now);
    const seconds = clock.getDelta();
    if (!reducedMotion()) mixer.update(seconds);
    if (sway) sway.step(seconds);
    controls.update();
    renderer.render(scene, camera);
  };
  const setRunning = (running) => renderer.setAnimationLoop(running ? draw : null);
  await warmUp(renderer, scene, camera);
  setRunning(true);

  return {
    setRunning,
    dispose() {
      setRunning(false);
      observer.disconnect();
      if (sway) sway.dispose();
      controls.dispose();
      studio.dispose();
      gltf.scene.traverse((node) => {
        node.geometry?.dispose();
        for (const material of [node.material].flat().filter(Boolean)) {
          for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
          material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}

/** Анимации модели по кругу: над открыткой так собирается её оживление. */
function playAnimations({ scene, animations }) {
  const mixer = new THREE.AnimationMixer(scene);
  for (const clip of animations) mixer.clipAction(clip).play();
  if (reducedMotion()) mixer.setTime(STILL_AT);
  return mixer;
}
