/** Не даёт экрану погаснуть, пока человек смотрит на сувенир и не трогает телефон. */
export function keepAwake(signal) {
  if (!navigator.wakeLock) return;
  let lock = null;
  const request = async () => {
    if (document.hidden || signal.aborted) return;
    try {
      lock = await navigator.wakeLock.request('screen');
      if (signal.aborted) lock.release();
    } catch {
      // батарея садится или браузер запретил: экран просто погаснет как обычно
    }
  };
  request();
  document.addEventListener('visibilitychange', request, { signal }); // скрытая вкладка теряет блокировку
  signal.addEventListener('abort', () => lock?.release());
}
