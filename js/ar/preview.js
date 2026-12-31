// Просмотр без камеры: снимок сувенира лежит на плоскости, над ним то же содержимое, что и в AR.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { hasAnyWebGL } from '../lib/webgl.js';
import { addLight, buildContent } from './content.js';
import { asset, loadTargets } from './engine.js';
import { quality } from './quality.js';

const ANGLE = 40; // угол зрения камеры, градусы
const TILT_MODEL = THREE.MathUtils.degToRad(38);
const TILT_VIDEO = THREE.MathUtils.degToRad(78); // на видео смотрим почти сверху

/** События те же, что у камеры: progress, shown, rendered, failed. Останавливается по signal. */
export async function startPreview({ canvas, item, signal, onEvent }) {
  if (signal.aborted) return; // экран закрыли раньше, чем загрузился этот файл
  if (!hasAnyWebGL()) {
    onEvent('failed', 'webgl');
    return;
  }
  try {
    const [target] = await loadTargets([item]);
    const [photo, content] = await Promise.all([
      photoPlane(item, target.layout),
      buildContent(item, target.layout, (part) => {
        if (!signal.aborted) onEvent('progress', part);
      }),
    ]);
    if (signal.aborted) content.dispose();
    else show({ canvas, item, photo, content, signal, onEvent });
  } catch (error) {
    if (signal.aborted) return;
    console.warn('AR:', error);
    onEvent('failed', 'asset');
  }
}

async function photoPlane(item, print) {
  const map = await new THREE.TextureLoader().loadAsync(asset(item.photo));
  map.colorSpace = THREE.SRGBColorSpace;
  // Глубину не пишем: часть моделей чуть утоплена в метку, и снимок их бы закрыл.
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(print.width, print.height), material);
  plane.position.set(print.x, print.y, 0);
  plane.renderOrder = -1;
  return plane;
}

function show({ canvas, item, photo, content, signal, onEvent }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality.density));
  const scene = new THREE.Scene();
  scene.add(photo, content.group);
  addLight(scene);
  const camera = new THREE.PerspectiveCamera(ANGLE, 1, 0.005, 50);
  camera.up.set(0, 0, 1); // у сувенира, лежащего на столе, вверх смотрит Z

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const orbit = placeCamera(camera, canvas, scene, item.model ? TILT_MODEL : TILT_VIDEO);

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    content.update(Math.min(clock.getDelta(), 0.1)); // после паузы вкладки клип не должен прыгать
    orbit.update();
    renderer.render(scene, camera);
    onEvent('rendered');
  });
  signal.addEventListener('abort', () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    orbit.dispose();
    content.dispose();
    photo.geometry.dispose();
    photo.material.map.dispose();
    photo.material.dispose();
    renderer.dispose();
  });
  content.play();
  onEvent('shown', item, content);
}

/** Ставит камеру так, чтобы сувенир целиком помещался и в высоком, и в широком окне. */
function placeCamera(camera, canvas, scene, tilt) {
  const box = new THREE.Box3().setFromObject(scene);
  const center = box.getCenter(new THREE.Vector3());
  const radius = box.getSize(new THREE.Vector3()).length() / 2;
  const half = THREE.MathUtils.degToRad(ANGLE / 2);
  const narrow = Math.atan(Math.tan(half) * Math.min(1, camera.aspect));
  const distance = (radius / Math.sin(narrow)) * 0.85;
  camera.position.set(center.x, center.y - distance * Math.cos(tilt), center.z + distance * Math.sin(tilt));

  const orbit = new OrbitControls(camera, canvas);
  orbit.target.copy(center);
  orbit.enableDamping = true;
  orbit.enablePan = false;
  orbit.minDistance = distance * 0.35;
  orbit.maxDistance = distance * 2.5;
  orbit.maxPolarAngle = THREE.MathUtils.degToRad(88); // под сувениром смотреть не на что
  return orbit;
}
