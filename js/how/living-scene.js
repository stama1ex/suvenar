// Живая сцена магнита M01: пара танцует, льётся вино, пролетает аист. Это облегчённая копия модели из AR.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { asset } from '../three/models.js';
import { addToScene } from './living-shaders.js';

/** Загружает модель. Возвращает { root, play, showAt }: root надо положить внутрь магнита. */
export async function loadLivingScene(uniforms) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene: model, animations: [clip] } = await loader.loadAsync(asset('models/m01-alive.glb'));
  prepareMaterials(model, uniforms);
  const root = new THREE.Group().add(model);
  root.rotation.x = Math.PI / 2; // в AR модель лежит на столе, а здесь магнит стоит
  root.visible = false;

  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(clip).play();
  // Листья, капли и аист ждут своей очереди в нулевом размере. Их больше половины, и рисовать их пока незачем.
  const waiting = clip.tracks
    .filter(({ name }) => name.endsWith('.scale'))
    .map(({ name }) => model.getObjectByName(name.slice(0, -'.scale'.length)))
    .filter(Boolean);
  const hideWaiting = () => waiting.forEach((node) => { node.visible = Math.abs(node.scale.x) > 1e-4; });

  return {
    root,
    play(seconds) {
      mixer.update(seconds);
      hideWaiting();
    },
    /** Ставит сцену на эту секунду. Нулевая совпадает с рисунком на магните. */
    showAt(second) {
      mixer.setTime(second);
      hideWaiting();
    },
  };
}

/**
 * Один материал на фигуры с костями и без них заставил бы three.js десятки раз за кадр менять программу.
 * Поэтому у каждого вида фигур своя копия материала.
 */
function prepareMaterials(model, uniforms) {
  const copies = new Map();
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false; // кости уводят фигуру за её расчётные границы
    const kind = [mesh.material.uuid, mesh.isSkinnedMesh, mesh.morphTargetInfluences?.length].join();
    if (!copies.has(kind)) {
      const copy = mesh.material.clone();
      copy.forceSinglePass = true; // иначе прозрачное с двух сторон рисуется дважды
      addToScene(copy, uniforms);
      copies.set(kind, copy);
    }
    mesh.material = copies.get(kind);
  });
}
