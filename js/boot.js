// Выполняется в <head> до первой отрисовки: ставит тему и язык, чтобы страница не мигала.
(() => {
  const root = document.documentElement;
  const read = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null; // хранилище бывает закрыто настройками браузера
    }
  };

  let theme = read('theme');
  if (!['light', 'dark', 'mono', 'system'].includes(theme)) theme = 'dark';
  if (theme === 'system') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.classList.add(theme);

  const languages = ['ro', 'ru', 'en', 'de', 'tr'];
  const asked = new URLSearchParams(location.search).get('lang');
  const lang = [asked, read('lang'), 'ro'].find((code) => languages.includes(code));
  root.lang = lang;
  // Каталог и товар зависят от адреса, поэтому готовая румынская разметка подходит не всегда.
  if (lang !== 'ro' || /[?&](type|id)=/.test(location.search)) {
    root.classList.add('is-translating');
    setTimeout(() => root.classList.remove('is-translating'), 4000); // если перевод так и не пришёл
  }
})();
