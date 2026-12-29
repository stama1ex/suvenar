// Заголовок вкладки и описание страниц, содержимое которых зависит от адреса.
const setAttribute = (selector, name, value) => document.querySelector(selector)?.setAttribute(name, value);

export function setPageInfo({ title, description, canonical }) {
  document.title = `${title} | Suvenar`;
  setAttribute('meta[name="description"]', 'content', description);
  setAttribute('meta[property="og:title"]', 'content', document.title);
  setAttribute('meta[property="og:description"]', 'content', description);
  setAttribute('link[rel="canonical"]', 'href', `https://www.suvenar.com/ro/${canonical}`);
}
