// Раздел витрины одной картинкой: видеокарта складывает снимки сувениров так, как их разложил браузер.
import { breathe, compile, smoothTexture } from './canvas.js';

const PLACE = `#version 300 es
uniform vec4 place; // слева, сверху, ширина, высота в долях листа
out vec2 at;
void main() {
  at = vec2(gl_VertexID % 2, gl_VertexID / 2);
  gl_Position = vec4((place.xy + at * place.zw) * 2.0 - 1.0, 0.0, 1.0);
}`;

const PICTURE = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec2 cover;  // размер картинки в долях её места
uniform vec2 box;    // место в точках листа
uniform float alpha, gray, corner;
in vec2 at;
out vec4 result;

void main() {
  vec2 p = (at - 0.5) / cover + 0.5;
  if (p != clamp(p, 0.0, 1.0)) discard;
  vec4 color = texture(picture, p, -0.4); // чуть резче, как рисует сам браузер
  color.rgb = mix(color.rgb, vec3(dot(color.rgb, vec3(0.2126, 0.7152, 0.0722))), gray);
  vec2 outside = max(abs(at - 0.5) * box - box * 0.5 + corner, 0.0);
  float round = corner > 0.0 ? clamp(corner + 0.5 - length(outside), 0.0, 1.0) : 1.0;
  result = color * alpha * round;
}`;

export async function createPictures(gl) {
  const program = await compile(gl, PLACE, PICTURE);
  const uniform = Object.fromEntries(['place', 'cover', 'box', 'alpha', 'gray', 'corner', 'picture']
    .map((name) => [name, gl.getUniformLocation(program, name)]));
  const frame = gl.createFramebuffer();
  const textures = new Map(); // адрес картинки → текстура
  const queue = new Set();
  let working = false;

  gl.useProgram(program);
  gl.uniform1i(uniform.picture, 1);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  function toTexture(source) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    smoothTexture(gl, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    return texture;
  }

  /** По одной картинке за раз: все сразу подвесили бы страницу. */
  async function work() {
    working = true;
    for (const image of queue) {
      queue.delete(image);
      if (textures.has(image.currentSrc) || gl.isContextLost()) continue;
      const bitmap = await createImageBitmap(image, { premultiplyAlpha: 'premultiply' }).catch(() => null);
      if (!bitmap) continue; // раздел с этой картинкой сменится без линзы
      textures.set(image.currentSrc, toTexture(bitmap));
      bitmap.close();
      await breathe(16);
    }
    working = false;
  }

  function put(texture, { left, top, width, height }, { cover = [1, 1], alpha = 1, gray = 0, corner = 0 }, area) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform4f(uniform.place, (left - area.left) / area.width, (top - area.top) / area.height, width / area.width, height / area.height);
    gl.uniform2f(uniform.cover, ...cover);
    gl.uniform2f(uniform.box, width * area.density, height * area.density);
    gl.uniform1f(uniform.alpha, alpha);
    gl.uniform1f(uniform.gray, gray);
    gl.uniform1f(uniform.corner, corner * area.density);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function putImage(image, area) {
    const place = image.getBoundingClientRect();
    const style = getComputedStyle(image);
    const [x, y] = [place.width / image.naturalWidth, place.height / image.naturalHeight];
    const covers = style.objectFit === 'cover';
    const scale = covers ? Math.max(x, y) : Math.min(x, y);
    put(textures.get(image.currentSrc), place, {
      cover: [scale / x, scale / y],
      alpha: Number(style.opacity),
      gray: Number(style.filter.match(/^grayscale\(([\d.]+)/)?.[1] ?? 0),
      corner: covers ? parseFloat(getComputedStyle(image.parentElement).borderTopLeftRadius) || 0 : 0,
    }, area);
  }

  return {
    /** Готовит картинку заранее, чтобы к нажатию она уже лежала в видеокарте. */
    add(image) {
      if (!image.complete || !image.naturalWidth) return;
      queue.add(image);
      if (!working) work();
    },
    has: (image) => textures.has(image.currentSrc),
    /** Рисует на лист номер index картинки images, поверх них phone — готовый холст со своим местом. */
    compose(sheets, index, images, phone, area) {
      gl.useProgram(program);
      gl.viewport(0, 0, Math.round(area.width * area.density), Math.round(area.height * area.density));
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, sheets, 0, index);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      for (const image of images) putImage(image, area);
      if (phone) {
        const texture = toTexture(phone.canvas);
        put(texture, phone, {}, area);
        gl.deleteTexture(texture);
      }
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
    },
  };
}
