export const THEMES = [
  { name: 'light', icon: 'sun' },
  { name: 'dark', icon: 'moon' },
  { name: 'mono', icon: 'contrast' },
  { name: 'system', icon: 'monitor' },
];

const systemDark = matchMedia('(prefers-color-scheme: dark)');

export function currentTheme() {
  try {
    const saved = localStorage.getItem('theme');
    if (THEMES.some(({ name }) => name === saved)) return saved;
  } catch {
    // хранилище закрыто — работает тема по умолчанию
  }
  return 'dark';
}

/** Тема, которая сейчас на экране: «как в системе» превращается в светлую или тёмную. */
export function shownTheme(theme = currentTheme()) {
  if (theme !== 'system') return theme;
  return systemDark.matches ? 'dark' : 'light';
}

export function setTheme(theme) {
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // выбор просто не запомнится
  }
  applyTheme(theme);
}

function applyTheme(theme = currentTheme()) {
  const root = document.documentElement;
  root.classList.remove('light', 'dark', 'mono');
  root.classList.add(shownTheme(theme));
  document.dispatchEvent(new CustomEvent('themechange'));
}

systemDark.addEventListener('change', () => applyTheme());
window.addEventListener('storage', ({ key }) => {
  if (key === 'theme') applyTheme();
});
