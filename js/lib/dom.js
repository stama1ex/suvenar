/**
 * Создаёт элемент: h('a', { class: 'link', href: '#' }, 'Текст').
 * Текст всегда вставляется как текст, поэтому данные не могут стать разметкой.
 */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) setProperty(element, name, value);
  element.append(...children.flat().filter((child) => child || child === 0));
  return element;
}

function setProperty(element, name, value) {
  if (value === null || value === undefined || value === false) return;
  if (name.startsWith('on')) {
    element.addEventListener(name.slice(2).toLowerCase(), value);
  } else if (name === 'style') {
    for (const [key, item] of Object.entries(value)) element.style.setProperty(key, item);
  } else if (name === 'dataset') {
    Object.assign(element.dataset, value);
  } else {
    element.setAttribute(name, value === true ? '' : value);
  }
}

/** Иконка из общего файла img/icons.svg. */
export function icon(name, className = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `img/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

/** Ссылка на чужой сайт: новая вкладка, без передачи адреса нашей страницы. */
export function outerLink(href, props, ...children) {
  return h('a', { href, target: '_blank', rel: 'noopener noreferrer', ...props }, ...children);
}
