// Общее начало каждой страницы: переводы, шапка, нижняя панель, подвал, размеры заголовков.
import { fitHeadlines, loadHeadlineFont } from './lib/headline.js';
import { loadTexts, translate } from './lib/i18n.js';
import { renderBottomNav } from './layout/bottom-nav.js';
import { renderFooter } from './layout/footer.js';
import { renderHeader } from './layout/header.js';

/** Скрипты страниц ждут этот промис: после него готовы переводы и каркас. */
export const ready = start();

async function start() {
  try {
    await Promise.all([loadTexts(), loadHeadlineFont()]);
    translate();
    renderHeader(document.querySelector('.site-header'));
    renderFooter(document.querySelector('.site-footer'));
    renderBottomNav();
    fitHeadlines();
  } finally {
    document.documentElement.classList.remove('is-translating');
  }
}
