// Ожидание. В фоне телефон не даёт странице ни камеру, ни сеть, а после возвращения они оживают не сразу.
const NETWORK_PAUSES = [500, 1500];

/** Ждёт, пока на страницу не посмотрят столько миллисекунд подряд. */
export const whenVisible = (pause) => new Promise((resolve) => {
  let timer = 0;
  function check() {
    clearTimeout(timer);
    if (!document.hidden) timer = setTimeout(finish, pause);
  }
  function finish() {
    document.removeEventListener('visibilitychange', check);
    resolve();
  }
  document.addEventListener('visibilitychange', check);
  check();
});

/** Загрузка оборвалась — пробуем ещё два раза. */
export async function retry(load) {
  for (const pause of NETWORK_PAUSES) {
    try {
      return await load();
    } catch {
      await whenVisible(pause);
    }
  }
  return load();
}
