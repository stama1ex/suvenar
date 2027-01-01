// Общая работа с моделями: загрузка, студийный свет, уборка памяти видеокарты.
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

export const asset = (path) => new URL(`../../${path}`, import.meta.url).href;

/** Загружает модели, сжатые Draco. Возвращает их сцены в том же порядке. */
export async function loadModels(...paths) {
  const draco = new DRACOLoader().setDecoderPath(asset('vendor/draco/'));
  const loader = new GLTFLoader().setDRACOLoader(draco);
  try {
    const files = await Promise.all(paths.map((path) => loader.loadAsync(asset(path))));
    return files.map((file) => file.scene);
  } finally {
    draco.dispose();
  }
}

/** Свет как в фотостудии: снимок студии вокруг и два источника. */
export async function addStudioLight(scene) {
  const studio = await new HDRLoader().loadAsync(asset('models/studio-256.hdr'));
  studio.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = studio;
  scene.environmentIntensity = 0.7;
  scene.environmentRotation.set(0.35, -1.1, 0);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-4, 5, 4);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(5, 1, 3);
  scene.add(key, fill);
}

export function materialsOf(root) {
  const materials = [];
  root.traverse((node) => {
    if (node.material) materials.push(...[node.material].flat());
  });
  return materials;
}

/** Освобождает всё, что сцена заняла в видеокарте. */
export function disposeScene(scene) {
  scene.traverse((node) => {
    node.geometry?.dispose();
    node.skeleton?.dispose();
  });
  for (const material of materialsOf(scene)) {
    for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
    material.dispose();
  }
  scene.environment?.dispose();
}
