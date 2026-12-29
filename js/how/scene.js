// 3D-сцена блока «Как это работает»: модели, свет, камера и рисование кадра.
// Кадр рисуется, только когда что-то движется: при неподвижной странице видеокарта отдыхает.
import * as THREE from 'three';
import { shownTheme } from '../lib/theme.js';
import { freeCanvas } from '../lib/webgl.js';
import { addStudioLight, disposeScene, loadModels, materialsOf } from '../three/models.js';
import { createLivingPrint } from './living-print.js';
import { CODE, createOverlay } from './overlay.js';
import { FIELD, magnetPose, neighbourPose, placeCamera, viewAt } from './poses.js';
import { createSparks } from './sparks.js';
import { part, restAt, slotAt } from './timeline.js';

const MAX_PIXELS = 2_600_000;
const SHORT_SCREEN = 760; // низкий экран ноутбука, то же число в css/how.css

/**
 * view — что сейчас на странице: { s, wide, reduced, near }, его меняет js/home/how.js.
 * paint(s) двигает подписи вместе со сценой.
 */
export async function createScene(stage, view, paint) {
  const isWeak = (navigator.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !isWeak, powerPreference: 'high-performance' });
  const canvas = renderer.domElement;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.debug.checkShaderErrors = false; // иначе видеодрайвер пишет замечания в консоль
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD);

  let models;
  try {
    [models] = await Promise.all([loadModels('models/m01.glb', 'models/how-trio.glb'), addStudioLight(scene)]);
  } catch (error) {
    disposeScene(scene);
    renderer.dispose();
    freeCanvas(canvas);
    throw error;
  }

  const [magnet, trio] = models;
  const neighbours = ['plate', 'card'].map((name) => {
    const model = trio.getObjectByName(name.toUpperCase());
    const materials = materialsOf(model);
    for (const material of materials) material.transparent = true;
    return { name, model, materials };
  });
  const print = createLivingPrint(materialsOf(magnet).find(({ name }) => name === 'Web_print'), wake);
  const sparks = createSparks();
  const overlay = createOverlay(stage);
  scene.add(magnet, trio, sparks.points);
  await renderer.compileAsync(scene, camera); // шейдеры готовы заранее, первый кадр без рывка

  let s = null; // где сцена сейчас: она плавно догоняет прокрутку view.s
  let last = 0;
  let request = 0;
  let width = 0;
  let height = 0;

  function draw(now) {
    request = 0;
    if (!width || !height) return;
    const time = Math.min((now - last) / 1000, 0.1);
    last = now;
    const goal = view.reduced ? restAt(view.s) : view.s;
    s = s === null || view.reduced ? goal : s + (goal - s) * (1 - Math.exp(-time * 7));
    if (Math.abs(goal - s) < 0.0004) s = goal;

    moveSouvenirs();
    const slot = slotAt(s, view.wide, height <= SHORT_SCREEN);
    const code = new THREE.Vector3(CODE.x, CODE.y, CODE.z).applyMatrix4(magnet.matrixWorld);
    placeCamera(camera, viewAt(s, view.wide, code), slot, width, height);
    const theme = shownTheme();
    print.update(s, time, { ...view, mono: theme === 'mono' });
    const shine = view.reduced ? 0 : part(s, 'sparks') * print.share();
    sparks.update(shine, time, { wide: view.wide, density: renderer.getPixelRatio(), theme });
    overlay.update(s, { ...view, magnet, camera, slot, width, height, alive: print.share(), late: print.isLate(s) });
    paint(s);
    renderer.render(scene, camera);
    if (s !== goal || print.isMoving() || print.isLate(s)) wake();
  }

  function moveSouvenirs() {
    setPose(magnet, magnetPose(s, view.wide));
    for (const { name, model, materials } of neighbours) {
      const pose = neighbourPose(name, s, view.wide);
      setPose(model, pose);
      model.visible = pose.opacity > 0.002;
      for (const material of materials) material.opacity = pose.opacity;
    }
  }

  function wake() {
    request ||= requestAnimationFrame(draw);
  }

  const resize = new ResizeObserver(() => {
    ({ clientWidth: width, clientHeight: height } = stage);
    if (!width || !height) return;
    const sharpness = Math.min(devicePixelRatio, 1.5, Math.sqrt(MAX_PIXELS / (width * height)));
    renderer.setPixelRatio(isWeak ? 1 : sharpness);
    renderer.setSize(width, height);
    wake();
  });
  resize.observe(stage);
  document.addEventListener('themechange', wake);
  stage.querySelector('.how__canvas').append(canvas);

  return {
    wake,
    dispose() {
      cancelAnimationFrame(request);
      resize.disconnect();
      document.removeEventListener('themechange', wake);
      print.dispose();
      disposeScene(scene);
      renderer.dispose();
      freeCanvas(canvas);
    },
  };
}

function setPose(model, pose) {
  model.position.set(pose.x, pose.y, pose.z);
  model.rotation.set(pose.turnX, pose.turnY, pose.turnZ);
  model.updateMatrixWorld();
}
