export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isPhoneLayout = () => matchMedia('(max-width: 1023.98px)').matches;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const lerp = (from, to, part) => from + (to - from) * part;

/** Доля пути от from до to, от 0 до 1. */
export const progress = (value, from, to) => clamp((value - from) / (to - from), 0, 1);

/** Плавный переход: начинается и заканчивается без рывка. */
export const smooth = (value, from, to) => {
  const part = progress(value, from, to);
  return part ** 3 * (part * (6 * part - 15) + 10);
};
