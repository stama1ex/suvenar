// Где в каждый момент стоят сувениры и камера. Только числа: сцену по ним двигает scene.js.
import { Vector3 } from 'three';
import { lerp, progress, smooth } from '../lib/motion.js';
import { TIMES, blend, part } from './timeline.js';

export const FIELD = 30; // угол камеры в градусах
const HALF_FIELD = Math.tan((FIELD / 2) * (Math.PI / 180));

const pose = (x, y, z, turnX = 0, turnY = 0, turnZ = 0) => ({ x, y, z, turnX, turnY, turnZ });

const TRIO = {
  wide: {
    magnet: pose(0, -0.03, 0.1),
    plate: pose(-1, 0.02, -0.25, -0.34, 0.8, 0.06),
    card: pose(1, 0.02, -0.25, -0.2, -0.78, -0.06),
  },
  narrow: {
    magnet: pose(0, -0.2, 0.12),
    plate: pose(-0.46, 0.38, -0.6, -0.34, 0.85, 0.06),
    card: pose(0.48, 0.42, -0.6, -0.2, -0.85, -0.1),
  },
};
const SIDES = { plate: { turn: 1, delay: 0.04 }, card: { turn: -1, delay: 0.08 } };

// Кадр камеры: куда смотрит, с какой стороны и сколько вокруг цели должно поместиться.
const view = (x, y, z, yaw, pitch, halfWidth, halfHeight) => ({ x, y, z, yaw, pitch, halfWidth, halfHeight });
const VIEWS = {
  wide: view(0, 0, 0, 0, 0.05, 1.72, 0.58),
  narrow: view(0, 0.08, 0, 0, 0.05, 0.98, 0.8),
  single: view(0, 0, 0.15, 0, 0.04, 0.6, 0.52),
  alive: view(0, 0, 0.15, 0, 0.05, 0.62, 0.56),
};

const trioTurn = (s) => lerp(0.1, -0.06, part(s, 'turnTrio'));

export function magnetPose(s, wide) {
  const enter = smooth(s, TIMES.enter[0], TIMES.enter[1] - 0.15);
  const select = part(s, 'select');
  let now = blend(pose(0, -1.5, -0.6, -1.25, 0.55, 0.12), TRIO[wide ? 'wide' : 'narrow'].magnet, enter);
  now.turnY += trioTurn(s) * enter;
  now = blend(now, pose(0, 0, 0.15, 0, now.turnY, 0), select);
  now.y += 0.06 * Math.sin(Math.PI * select);

  for (const [name, turnY] of [['select', -0.45], ['zoom', 0.3], ['cross', -0.28], ['turn', 0.14]]) {
    now.turnY = lerp(now.turnY, turnY, part(s, name));
  }
  now.turnX = lerp(now.turnX, -0.05, part(s, 'cross'));
  now.turnX = lerp(now.turnX, 0.02, part(s, 'turn'));
  return now;
}

/** Тарелка и открытка: вылетают чуть позже магнита и уходят, когда выбран он. */
export function neighbourPose(name, s, wide) {
  const rest = TRIO[wide ? 'wide' : 'narrow'][name];
  const { turn, delay } = SIDES[name];
  const [start, end] = TIMES.enter;
  const enter = smooth(s, start + delay, end - 0.1 + delay);
  const leave = smooth(s, TIMES.select[0], TIMES.select[1] + 0.05);
  let now = blend(pose(rest.x * 1.8, -1.5, -0.8, -1, 0.9 * turn), rest, enter);
  now.turnY += trioTurn(s) * enter;
  now = blend(now, pose(rest.x * 2.1, rest.y - 0.25, -1.7, 0, 1.15 * turn, rest.turnZ), leave);
  const opacity = Math.min(
    progress(s, start + delay, start + delay + 0.25),
    1 - progress(s, TIMES.select[0] + 0.05, TIMES.select[1]),
  );
  return { ...now, opacity };
}

/** Кадр камеры. code — где сейчас QR-код магнита. */
export function viewAt(s, wide, code) {
  const close = view(code.x, code.y, code.z, 0.3, 0, 0.3, 0.3);
  let now = blendViews(wide ? VIEWS.wide : VIEWS.narrow, VIEWS.single, part(s, 'select'));
  now = blendViews(now, close, part(s, 'zoom'));
  return blendViews(now, VIEWS.alive, part(s, 'cross'));
}

/** Размер кадра меняется в разы, а не на величину: так наезд идёт ровно. */
function blendViews(from, to, share) {
  const halves = {};
  for (const key of ['halfWidth', 'halfHeight']) halves[key] = from[key] * (to[key] / from[key]) ** share;
  return { ...blend(from, to, share), ...halves };
}

/** Ставит камеру так, чтобы цель попала в своё место на экране (slot). */
export function placeCamera(camera, look, slot, width, height) {
  const aspect = width / height;
  const distance = Math.max(
    look.halfHeight / (HALF_FIELD * slot.height),
    look.halfWidth / (HALF_FIELD * aspect * slot.width),
  );
  const target = new Vector3(look.x, look.y, look.z);
  const direction = new Vector3(
    Math.sin(look.yaw) * Math.cos(look.pitch),
    Math.sin(look.pitch),
    Math.cos(look.yaw) * Math.cos(look.pitch),
  );
  camera.position.copy(target).addScaledVector(direction, distance);
  camera.lookAt(target);
  Object.assign(camera, { aspect, near: Math.max(0.02, distance * 0.05), far: distance + 20 });
  camera.updateProjectionMatrix();
  // Сдвигаем кадр, а не камеру: сувенир стоит сбоку, но перспектива не перекашивается.
  camera.projectionMatrix.elements[8] = 1 - slot.x * 2;
  camera.projectionMatrix.elements[9] = slot.y * 2 - 1;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}
