const answers = new Map();

/** Есть ли у браузера видеокарта для 3D. Программная отрисовка не годится: будут рывки. */
export const hasWebGL = () => check({ failIfMajorPerformanceCaveat: true });

/** Для AR, который человек открыл сам, годится и медленная отрисовка: рывки лучше отказа. */
export const hasAnyWebGL = () => check({ failIfMajorPerformanceCaveat: false });

function check(options) {
  const key = options.failIfMajorPerformanceCaveat;
  if (!answers.has(key)) {
    const canvas = document.createElement('canvas');
    answers.set(key, canvas.getContext('webgl2', options) !== null);
    freeCanvas(canvas);
  }
  return answers.get(key);
}

/** Сразу отдаёт память видеокарты: браузер держит не больше шестнадцати таких холстов. */
export function freeCanvas(canvas) {
  canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  canvas.remove();
}
