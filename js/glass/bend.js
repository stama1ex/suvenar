// Как стекло меню искажает картинку у своего края. Эти числа общие для холста края и для шейдера капли.
import { clamp } from '../lib/motion.js';

// width — ширина искажённой полосы, shift — у самой кромки видно то, что лежит на столько px глубже.
export const BAR_GLASS = { width: 15, shift: 24 };
export const DROP_GLASS = { width: 19, shift: 12 };

// Капля выше панели вдавливает её рамку внутрь на depth px (целиком, если выше хотя бы на full px).
// Рамка ровная почти до углов капли и поднимается к её краю на последних ends долях.
export const DENT = { depth: 3.2, full: 3, ends: 0.4 };

/** Сдвиг взгляда внутрь на глубине depth px от кромки. */
export const bendAt = (depth, { width, shift }) => shift * (1 - clamp(depth / width, 0, 1)) ** 3;

/** Доля вдавливания. over — насколько край капли выше панели здесь, most — насколько посередине. */
export function dentShare(over, most) {
  const end = 1 - clamp(over / most / DENT.ends, 0, 1);
  return Math.sqrt(1 - end * end);
}
