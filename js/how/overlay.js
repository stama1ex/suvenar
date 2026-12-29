// Обычные элементы страницы поверх 3D: рука, рамка сканера, плашка со ссылкой и свет.
import { Vector3 } from 'three';
import { clamp, lerp, progress, smooth } from '../lib/motion.js';
import { TIMES, part } from './timeline.js';

export const CODE = { x: -0.362, y: -0.333, z: 0.05, half: 0.0525 }; // QR-код на печати M01
const HAND_SIZE = 200;
const HAND = {
  wide: { angle: 50, least: 140, most: 230 },
  narrow: { angle: 44, least: 92, most: 130 },
};

export function createOverlay(stage) {
  const find = (name) => stage.querySelector(`.how__${name}`);
  const [hand, scan, found, glow, loading] = ['hand', 'scan', 'found', 'glow', 'loading'].map(find);

  return {
    update(s, { magnet, camera, slot, width, height, wide, reduced, alive, late }) {
      const code = codeOnScreen(magnet, camera, width, height);
      moveHand(hand, s, code, wide, reduced);
      moveScan(scan, found, s, code);
      stage.style.setProperty('--center-x', `${slot.x * width}px`);
      stage.style.setProperty('--center-y', `${slot.y * height}px`);
      stage.style.setProperty('--half', `${(slot.height * height) / 2}px`);
      glow.style.opacity = smooth(alive, 0, 1);
      loading.classList.toggle('is-shown', late);
    },
  };
}

/** Центр и сторона QR-кода в пикселях сцены. */
function codeOnScreen(magnet, camera, width, height) {
  const corner = (side) => {
    const point = new Vector3(CODE.x + CODE.half * side, CODE.y - CODE.half * side, CODE.z);
    point.applyMatrix4(magnet.matrixWorld).project(camera);
    return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height];
  };
  const [[x0, y0], [x1, y1]] = [corner(-1), corner(1)];
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, side: Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) };
}

/** Рука подходит к коду пальцем и чуть доворачивается вместе с наездом камеры. */
function moveHand(hand, s, code, wide, reduced) {
  const shown = reduced ? 0 : part(s, 'handIn') * (1 - part(s, 'handOut'));
  hand.classList.toggle('is-shown', shown > 0.001);
  if (shown <= 0.001) return;
  const { angle: start, least, most } = HAND[wide ? 'wide' : 'narrow'];
  const zoom = part(s, 'zoom');
  const angle = lerp(start, 80, zoom);
  const turn = (angle * Math.PI) / 180;
  const scale = clamp(code.side * 2.1, least, most) / HAND_SIZE;
  const edge = ((code.side / 2) * lerp(1.26, 1.62, zoom)) / Math.max(Math.sin(turn), Math.cos(turn)) + 8;
  const away = edge + (1 - part(s, 'handIn') + part(s, 'handOut')) * HAND_SIZE * scale * 0.8;
  hand.style.transform = `translate(${code.x}px, ${code.y}px) rotate(${angle}deg) translateY(${away}px) scale(${scale})`;
  hand.style.opacity = shown;
}

function moveScan(scan, found, s, code) {
  const [start] = TIMES.scan;
  const enter = smooth(s, start, start + 0.12);
  const isFound = s >= TIMES.found[0] && s < TIMES.found[1];
  const box = code.side * 1.62;
  Object.assign(scan.style, {
    opacity: enter * (1 - part(s, 'scanOut')),
    width: `${box}px`,
    height: `${box}px`,
    transform: `translate(${code.x - box / 2}px, ${code.y - box / 2}px) scale(${lerp(1.5, 1, enter)})`,
  });
  scan.style.setProperty('--beam', progress(s, start + 0.08, TIMES.found[0]));
  scan.classList.toggle('is-locked', isFound);
  found.classList.toggle('is-shown', isFound);
  found.style.transform = `translate(${code.x}px, ${code.y + box / 2 + 14}px)`;
}
