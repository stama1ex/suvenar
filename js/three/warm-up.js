// Готовит 3D к показу заранее. Каждый материал рисует своя маленькая программа видеокарты (шейдер).
// Если собирать их в первом же кадре, страница замрёт посреди прокрутки, на слабом компьютере на секунду.
import * as THREE from 'three';
import { breathe } from '../prism/canvas.js';
import { materialsOf } from './models.js';

const PATIENCE = 6000; // мс: дольше не ждём, пусть лучше дёрнется первый кадр

/** Собирает всё, что нужно сцене: сначала отражения, потом материалы, потом картинки. */
export async function warmUp(renderer, scene, camera) {
  const release = await warmReflections(renderer, scene.environment);
  const materials = renderer.compile(scene, camera);
  release();
  await finish(renderer, scene, materials);
}

/** То же для модели, которую добавили в готовую сцену позже. */
export const warmUpModel = (renderer, model, camera, scene) => finish(renderer, model, renderer.compile(model, camera, scene));

async function finish(renderer, root, materials) {
  await whenBuilt(renderer, [...materials]);
  const textures = materialsOf(root).flatMap((material) => Object.values(material)).filter((value) => value?.isTexture);
  for (const texture of new Set(textures)) {
    await breathe(); // по одной: между ними страница успевает прокрутиться
    renderer.initTexture(texture);
  }
}

/** Ждёт, пока видеокарта соберёт программы. Она делает это в стороне, мы только спрашиваем. */
async function whenBuilt(renderer, materials) {
  const isBuilt = (material) => renderer.properties.get(material).currentProgram?.isReady() ?? true;
  const until = performance.now() + PATIENCE;
  while (!materials.every(isBuilt) && performance.now() < until) await breathe(30);
}

/**
 * Для отражений three.js размывает снимок студии. Его шейдеры самые тяжёлые, поэтому просим
 * собрать их раньше: потом three.js возьмёт готовые. Они лежат в его внутренних полях (с «_»):
 * если в новой версии поля переименуют, этот шаг пропустится, и всё будет работать как без него.
 * Возвращает уборку, её зовут, когда сцена уже взяла готовые программы.
 */
async function warmReflections(renderer, studio) {
  const generator = new THREE.PMREMGenerator(renderer);
  let target = null;
  try {
    generator._setSize(studio.image.width / 4);
    target = generator._allocateTargets();
    generator.compileEquirectangularShader();
    const materials = [generator._equirectMaterial, generator._ggxMaterial];
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target); // программа для картинки отличается от программы для экрана
    for (const material of materials) renderer.compile(new THREE.Mesh(new THREE.BufferGeometry(), material), new THREE.OrthographicCamera());
    renderer.setRenderTarget(before);
    await whenBuilt(renderer, materials);
  } catch (error) {
    console.info('Отражения соберутся на ходу:', error);
  }
  return () => {
    target?.dispose();
    generator.dispose();
  };
}
