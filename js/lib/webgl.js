let answer = null;

/** Есть ли у браузера видеокарта для 3D. Программная отрисовка не годится: будут рывки. */
export function hasWebGL() {
  if (answer === null) {
    const canvas = document.createElement('canvas');
    answer = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) !== null;
    freeCanvas(canvas);
  }
  return answer;
}

/** Сразу отдаёт память видеокарты: браузер держит не больше шестнадцати таких холстов. */
export function freeCanvas(canvas) {
  canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  canvas.remove();
}
