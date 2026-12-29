/** Человек просил беречь трафик или сеть очень медленная: вместо видео показываем снимки. */
export function savesData() {
  const connection = navigator.connection;
  return Boolean(connection) && (connection.saveData === true || /^(slow-2g|2g|3g)$/.test(connection.effectiveType));
}
