// Модель чуть поворачивается туда и обратно, пока её не повернули рукой: видно, что это не снимок.
// Двигаем камеру, а не модель: свет остаётся на месте, и сувенир не мигает.
import { Spherical } from 'three';

const ANGLE = 0.35; // в каждую сторону, около 20°
const PERIOD = 6; // секунд туда и обратно
const DELAY = 0.8; // сначала показываем прямо
const FOLLOW = 5; // чем больше, тем резче камера догоняет нужный угол
const SLACK = 6; // px: указатель сдвинулся меньше — модель ещё не повернули

/** onSway получает поворот от −1 до 1. Возвращает { step, dispose }. */
export function createSway(camera, canvas, onSway = () => {}) {
  const front = new Spherical().setFromVector3(camera.position);
  const place = new Spherical();
  const listening = new AbortController();
  let time = -DELAY;
  let press = null; // где нажали
  let moved = false;
  let turned = false; // повернули рукой: дальше модель слушается только человека

  const listen = (target, type, action) => {
    target.addEventListener(type, (event) => event.isPrimary && action(event), { signal: listening.signal });
  };
  listen(canvas, 'pointerdown', (event) => {
    press = event;
    moved = false;
  });
  listen(window, 'pointermove', ({ clientX, clientY }) => {
    if (press && Math.hypot(clientX - press.clientX, clientY - press.clientY) > SLACK) moved = true;
  });
  listen(window, 'pointerup', () => {
    if (press && moved) turned = true;
    press = null;
  });
  listen(window, 'pointercancel', () => { press = null; }); // палец листал страницу, а не крутил модель

  return {
    step(seconds) {
      if (press || turned) return;
      const passed = Math.min(seconds, 0.1);
      time += passed;
      const turn = time > 0 ? Math.sin((time / PERIOD) * Math.PI * 2) : 0;
      const part = 1 - Math.exp(-FOLLOW * passed);
      place.setFromVector3(camera.position);
      place.theta += (front.theta - turn * ANGLE - place.theta) * part; // камера влево — сувенир вправо
      place.phi += (front.phi - place.phi) * part;
      camera.position.setFromSpherical(place);
      onSway((front.theta - place.theta) / ANGLE);
    },
    dispose: () => listening.abort(),
  };
}
