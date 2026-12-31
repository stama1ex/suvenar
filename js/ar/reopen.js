// Часть телефонов на Android включает камеру, но кадров не шлёт, пока страницу не откроют заново.
// Делаем это сами, один раз. Метка в адресе напоминает новой странице, что камеру надо включить сразу.
import { isAndroid } from './device.js';

const MARK = '#camera-retry';
const address = location.pathname + location.search;
const isReload = performance.getEntriesByType('navigation')[0]?.type === 'reload';

/** Метка без перезагрузки — это чужая ссылка: камеру по ней не включаем. */
export const wasReopened = location.hash === MARK && isReload;
if (location.hash === MARK) history.replaceState(history.state, '', address);

export const canReopen = () => isAndroid && !wasReopened && navigator.onLine;

export function reopenPage() {
  history.replaceState(history.state, '', address + MARK);
  location.reload();
}
