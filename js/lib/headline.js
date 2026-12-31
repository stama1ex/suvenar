// Плакатный заголовок занимает всю ширину колонки на любом языке. CSS делит ширину колонки
// на --word-em: сколько em занимает самое длинное слово. Здесь мы его измеряем.
import { lang } from './i18n.js';

const FONT = '900 100px "Sofia Sans Extra Condensed"';
const TRACKING = -0.01; // letter-spacing у .headline
const LETTERS = { ro: 'AĂȘȚ', ru: 'AЯ', en: 'A' };

const context = document.createElement('canvas').getContext('2d');
context.fontKerning = 'none'; // пары букв стоят чуть теснее: без них у строки остаётся маленький запас

export function loadHeadlineFont() {
  return document.fonts.load(FONT, LETTERS[lang]).catch(() => {});
}

/** Ширина строки в em, набранной заглавными. */
export function lineEm(text) {
  context.font = `${FONT}, "Arial Narrow", sans-serif`;
  const letters = text.trim().toLocaleUpperCase(lang);
  return context.measureText(letters).width / 100 + letters.length * TRACKING;
}

export const wordEm = (text) => Math.max(...text.trim().split(/\s+/).map(lineEm));

/** Ширина при самом удачном переносе на две строки. */
export function twoLinesEm(text) {
  const words = text.trim().split(/\s+/);
  const breaks = words.slice(1).map((_, i) => Math.max(
    lineEm(words.slice(0, i + 1).join(' ')),
    lineEm(words.slice(i + 1).join(' ')),
  ));
  return Math.min(lineEm(text), ...breaks);
}

/** Округляем вверх: лучше чуть мельче, чем обрезанная буква. */
export const emValue = (width) => (Math.ceil(width * 100 + 1) / 100).toFixed(2);

/** Строки уже разбиты в переводе: берём самую длинную. */
const linesEm = (text) => Math.max(...text.trim().split('\n').map(lineEm));

const MEASURES = { word: wordEm, line: lineEm, lines: linesEm, 'two-lines': twoLinesEm };

/** Ставит --word-em всем заголовкам с data-fit="word | line | lines | two-lines". */
export function fitHeadlines(root = document) {
  for (const element of root.querySelectorAll('[data-fit]')) {
    const measure = MEASURES[element.dataset.fit];
    element.style.setProperty('--word-em', emValue(measure(element.textContent)));
  }
}
