"use strict";

window.createHouseTextures = function createHouseTextures(T, anisotropy) {
  const wrap = (index, count) => (index + count) % count;

  function surface(seed, meters, sample, size = 256) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    const pixels = context.createImageData(size, size);
    const random = () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    };
    const bands = [4, 16, 48].map((count) => ({
      count, values: Float32Array.from({ length: count * count }, random),
    }));
    const cells = Float32Array.from({ length: 64 }, random);
    function noise({ count, values }, u, v) {
      const col = u * count, row = v * count;
      const x = Math.floor(col), y = Math.floor(row);
      const fx = col - x, fy = row - y;
      const tx = fx * fx * (3 - 2 * fx), ty = fy * fy * (3 - 2 * fy);
      const start = y * count, next = wrap(y + 1, count) * count;
      const right = wrap(x + 1, count);
      return T.MathUtils.lerp(
        T.MathUtils.lerp(values[start + x], values[start + right], tx),
        T.MathUtils.lerp(values[next + x], values[next + right], tx), ty,
      );
    }
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const u = x / size, v = y / size;
        const uneven = noise(bands[0], u, v);
        const grain = noise(bands[1], u, v);
        const grit = noise(bands[2], u, v);
        const offset = (y * size + x) * 4;
        const [lightness, red = 0, blue = 0] = sample(u, v, uneven, grain, grit, random(), cells);
        pixels.data[offset] = lightness + red;
        pixels.data[offset + 1] = lightness;
        pixels.data[offset + 2] = lightness + blue;
        pixels.data[offset + 3] = 255;
      }
    }
    context.putImageData(pixels, 0, 0);
    const texture = new T.CanvasTexture(canvas);
    texture.anisotropy = anisotropy;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(1 / meters[0], 1 / meters[1]);
    return texture;
  }

  return {
    stucco: surface(83, [2.4, 2.4], (_u, _v, cloud, grain, grit, fleck) =>
      [236 + 14 * cloud + 12 * grain + 10 * grit + 9 * fleck, 2, -3]),
    concrete: surface(71, [2.2, 2.2], (_u, _v, cloud, grain, grit, fleck) =>
      [228 + 22 * cloud + 15 * grain + 13 * grit + (fleck < -0.46 ? -24 : 9 * fleck), 2, -1]),
    soil: surface(39, [3, 1.65], (_u, v, cloud, grain, grit, fleck) =>
      [216 + 20 * cloud + 22 * grain + 19 * grit + 16 * fleck
        + (grit > 0.29 ? 15 : 0) + 2.5 * Math.sin((v * 7 + cloud * 0.55) * Math.PI * 2), 5, -7]),
    grass: surface(53, [3.8, 3.8], (_u, _v, cloud, grain, grit, fleck) =>
      [207 + 31 * cloud + 26 * grain + 30 * grit + 22 * fleck, -10 + 16 * cloud, -18]),
    oak: surface(23, [0.85, 2], (u, v, cloud, grain, grit, fleck) => {
      const growth = (u * 20 + 0.33 * Math.sin(v * Math.PI * 2) + cloud * 0.9) * Math.PI * 2;
      return [231 + 10 * grain + 8 * grit + 5 * fleck + 10 * Math.sin(growth) + 4 * Math.cos(growth * 2), 5, -7];
    }),
    clay: surface(19, [2.72, 2.84], (u, v, cloud, grain, grit, fleck, cells) => {
      const row = Math.floor(v * 8);
      const offset = u * 8 + (row % 2) / 2;
      const x = offset % 1, y = (v * 8) % 1;
      const overlap = y < 0.055 ? -34 : 18 * Math.exp(-12 * (y - 0.055));
      const channel = Math.min(x, 1 - x) < 0.049 ? -20 : 10 * Math.sin(2 * Math.PI * (x - 0.09));
      const firing = cells[row * 8 + (Math.floor(offset) % 8)];
      return [218 + 31 * firing + overlap + channel + 11 * cloud + 11 * grain + 12 * grit + 7 * fleck,
        9 + 8 * firing, -8 - 5 * firing];
    }, 512),
    foam: surface(31, [1.5, 1.5], (_u, _v, cloud, grain, grit, fleck) =>
      [234 + 5 * cloud + 13 * grain + 27 * grit + 10 * fleck]),
  };
};
