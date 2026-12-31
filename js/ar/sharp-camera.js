import { quality } from './quality.js';

// Резкая картинка камеры. Движок просит у телефона всего 960×720, и на большом экране кадр выглядит мыльным.
// Пока открыт экран AR, запрос идёт через нас: просим больше, а при отказе просим мягче.
const BUSY_PAUSE = 400; // мс: после прошлого запуска камера освобождается не сразу
const CENTRE = [{ x: 0.5, y: 0.5 }]; // сувенир держат посередине кадра

const isDenied = ({ name }) => name === 'NotAllowedError' || name === 'SecurityError';
const isBusy = ({ name }) => name === 'NotReadableError' || name === 'AbortError';
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Возвращает { error, canFocus, focus }: последний отказ камеры и наводку на резкость. По signal всё как было. */
export function sharpenCamera(signal) {
  const media = navigator.mediaDevices;
  const original = media.getUserMedia;
  const camera = { error: null, canFocus, focus };
  let track = null;
  let request = null;

  async function open(video, constraints) {
    try {
      const stream = await original.call(media, { ...constraints, video });
      [track] = stream.getVideoTracks();
      request = video;
      camera.error = null;
      return stream;
    } catch (error) {
      camera.error = error;
      throw error;
    }
  }

  media.getUserMedia = async (constraints) => {
    const asked = constraints?.video;
    if (typeof asked !== 'object') return original.call(media, constraints);
    const { width, height, aspectRatio, ...rest } = asked;
    // ideal: не умеет столько — возьмёт ближайшее.
    const video = { ...rest, width: { ideal: quality.frame.width }, height: { ideal: quality.frame.height } };
    try {
      return await open(video, constraints);
    } catch (error) {
      if (isDenied(error)) throw error;
      if (isBusy(error)) await pause(BUSY_PAUSE);
      // Движок называет камеру строго, а часть телефонов на это отвечает отказом: просим просто заднюю.
      const { deviceId, ...soft } = video;
      return open({ ...soft, facingMode: { ideal: 'environment' } }, constraints);
    }
  };
  signal.addEventListener('abort', () => { media.getUserMedia = original; });

  /** Наводить на резкость странице даёт только Chrome на Android. */
  function canFocus(mode) {
    return Boolean(track?.getCapabilities?.().focusMode?.includes(mode));
  }

  /** Наводит на середину кадра: continuous — следит всё время, single-shot — один раз по касанию. */
  function focus(mode = 'continuous') {
    if (!canFocus(mode)) return;
    // Новые условия заменяют старые целиком, поэтому повторяем и размер кадра.
    track.applyConstraints({ ...request, advanced: [{ focusMode: mode, pointsOfInterest: CENTRE }] }).catch(() => {});
  }

  return camera;
}
