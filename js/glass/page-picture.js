// Рисует кусок страницы на холсте: фон, картинки, ролики и слова. Прочитать готовую страницу
// браузер не даёт, поэтому обходим её элементы и повторяем их сами. Чего холст не умеет
// (градиент, значок, рамка), пропускаем: сквозь дымку меню этого не видно.

const PORTION = 3; // мс за кадр: разом вся работа подвесила бы прокрутку
const SKIP = 'script, style, noscript, template, iframe, svg, dialog';

const isClear = (color) => color === 'transparent' || /[,/] ?0\)$/.test(color);
const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(resolve); });

/**
 * area — границы куска от начала документа, skip — элемент, который не рисуем.
 * Отвечает true, если в куске играет ролик.
 */
export async function paintPage(context, area, { skip, pictures, signal }) {
  let hasFilm = false;
  let portionEnd = performance.now() + PORTION;
  const range = document.createRange();

  /** Место на странице. Пока рисуем, её прокручивают, поэтому считаем от начала документа. */
  const placeOf = (thing) => {
    const { left, right, top, width, height } = thing.getBoundingClientRect();
    return { left, right, top: top + scrollY, bottom: top + scrollY + height, width, height };
  };
  const isInside = (box) => box.bottom > area.top && box.top < area.bottom && box.right > area.left && box.left < area.right;

  function outline(box, style) {
    const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, box.width / 2, box.height / 2);
    context.beginPath();
    context.roundRect(box.left, box.top, box.width, box.height, radius);
  }

  function paintWords(node, style) {
    range.selectNodeContents(node);
    if (!isInside(placeOf(range))) return;
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    context.fillStyle = style.color;
    for (const { 0: word, index } of node.data.matchAll(/\S+/g)) {
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const box = placeOf(range);
      if (!box.width || !isInside(box)) continue;
      const text = style.textTransform === 'uppercase' ? word.toLocaleUpperCase(document.documentElement.lang) : word;
      const { fontBoundingBoxAscent: above, fontBoundingBoxDescent: below } = context.measureText(text);
      context.fillText(text, box.left, box.top + (box.height * above) / (above + below), box.width);
    }
  }

  /** Картинка в своей рамке: cover — заполняет её с обрезкой, contain — видна целиком. */
  function paintPicture(source, width, height, box, fit) {
    if (!width || !height) return;
    const [byWidth, byHeight] = [box.width / width, box.height / height];
    const scale = fit === 'cover' ? Math.max(byWidth, byHeight) : Math.min(byWidth, byHeight);
    const [wide, tall] = fit === 'fill' ? [box.width, box.height] : [width * scale, height * scale];
    context.save();
    context.beginPath();
    context.rect(box.left, box.top, box.width, box.height);
    context.clip();
    context.drawImage(source, box.left + (box.width - wide) / 2, box.top + (box.height - tall) / 2, wide, tall);
    context.restore();
  }

  /** Картинка, ролик или холст. Отвечает false, если это обычный элемент. */
  function paintMedia(element, style, box) {
    if (element instanceof HTMLImageElement) {
      const small = pictures.get(element, box.width);
      if (small) paintPicture(small, small.width, small.height, box, style.objectFit);
    } else if (element instanceof HTMLVideoElement) {
      if (element.readyState >= 2) paintPicture(element, element.videoWidth, element.videoHeight, box, style.objectFit);
      hasFilm ||= !element.paused;
    } else if (element instanceof HTMLCanvasElement) {
      paintPicture(element, element.width, element.height, box, 'fill');
    } else {
      return false;
    }
    return true;
  }

  /** Что лежит внутри элемента: в порядке разметки, а слои с z-index — в своём. */
  function childrenOf(element) {
    const found = [];
    for (const node of element.childNodes) {
      if (node instanceof Text && node.data.trim()) found.push({ node, level: 0 });
      if (!(node instanceof Element) || node === skip || node.matches(SKIP)) continue;
      const box = placeOf(node); // место узнать дешевле, чем стили, и почти всё отсеивается здесь
      if (box.width && box.height && !isInside(box)) continue;
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.position === 'fixed') continue;
      found.push({ node, box, style, level: Number(style.zIndex) || 0 });
    }
    return found.sort((a, b) => a.level - b.level);
  }

  async function paintElement({ node, box, style }, parentAlpha) {
    if (performance.now() > portionEnd) {
      await nextFrame();
      signal.throwIfAborted(); // за это время могла понадобиться другая полоса
      portionEnd = performance.now() + PORTION;
    }
    const alpha = parentAlpha * style.opacity;
    if (alpha < 0.02 || style.visibility === 'hidden') return;
    context.globalAlpha = alpha;
    if (!isClear(style.backgroundColor)) {
      context.fillStyle = style.backgroundColor;
      outline(box, style);
      context.fill();
    }
    if (paintMedia(node, style, box)) return;

    const isCut = style.overflowX !== 'visible' && box.width > 0;
    if (isCut) {
      context.save();
      outline(box, style);
      context.clip();
    }
    for (const child of childrenOf(node)) {
      context.globalAlpha = alpha;
      if (child.box) await paintElement(child, alpha);
      else paintWords(child.node, style);
    }
    if (isCut) context.restore();
  }

  const { body } = document;
  const style = getComputedStyle(body);
  context.globalAlpha = 1;
  context.fillStyle = style.getPropertyValue('--background');
  context.fillRect(area.left, area.top, area.right - area.left, area.bottom - area.top);
  await paintElement({ node: body, box: placeOf(body), style }, 1);
  return hasFilm;
}

/** Уменьшенные копии картинок: раскодировать большую прямо при рисовании — десятки миллисекунд. */
export function createPictures(onReady) {
  const copies = new Map(); // картинка → { address, bitmap, turn }
  let turn = 0;

  const forget = (image) => {
    copies.get(image)?.bitmap?.close();
    copies.delete(image);
  };

  async function copy(image, entry, width) {
    const resizeWidth = Math.max(1, Math.min(image.naturalWidth, Math.round(width)));
    const resizeHeight = Math.max(1, Math.round((resizeWidth * image.naturalHeight) / image.naturalWidth));
    try {
      const bitmap = await createImageBitmap(image, { resizeWidth, resizeHeight });
      if (copies.get(image) !== entry) {
        bitmap.close();
        return;
      }
      entry.bitmap = bitmap;
      onReady();
    } catch {
      // такую картинку браузер копировать не умеет: на её месте останется фон
    }
  }

  return {
    /** Готовая копия. Нет её — null, а onReady позовём, когда появится. */
    get(image, width) {
      if (!image.complete || !image.naturalWidth) return null;
      const address = image.currentSrc;
      if (copies.get(image)?.address !== address) {
        forget(image);
        const entry = { address, bitmap: null };
        copies.set(image, entry);
        copy(image, entry, width);
      }
      const entry = copies.get(image);
      entry.turn = turn;
      return entry.bitmap;
    },

    /** Началась новая полоса: чего не было в двух прошлых, больше не держим. */
    nextTurn() {
      turn += 1;
      for (const [image, entry] of copies) {
        if (entry.turn < turn - 2) forget(image);
      }
    },

    clear: () => [...copies.keys()].forEach(forget),
  };
}
