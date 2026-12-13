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

  const plasterFinish = size => surface(83, [2.4, 2.4], (_u, _v, cloud, grain, grit, fleck) =>
    [236 + 14 * cloud + 12 * grain + 10 * grit + 9 * fleck, 2, -3], size);
  const concreteFinish = size => surface(71, [2.2, 2.2], (_u, _v, cloud, grain, grit, fleck) =>
    [228 + 22 * cloud + 15 * grain + 13 * grit + (fleck < -0.46 ? -24 : 9 * fleck), 2, -1], size);
  // Two bays per repeat. Preserve a narrow saw cut and a lighter arris
  // at each joint without a separate, nearly coplanar floor mesh.
  const honed = surface(109, [4, 4], (u, v, cloud, grain, grit, fleck, cells) => {
    const x = (u * 2 + 0.18) % 1, y = (v * 2 + 0.37) % 1;
    const distance = Math.min(x, 1 - x, y, 1 - y);
    const joint = distance < 0.0025 ? -81 : distance < 0.006 ? 9 : 0;
    const panel = cells[Math.floor(u * 2 + 0.18) % 2 + 2 * (Math.floor(v * 2 + 0.37) % 2)];
    return [220 + 14 * panel + 20 * cloud + 9 * grain + 10 * grit + 12 * fleck + joint, 2, -2];
  }, 512);
  const boards = surface(48, [2.4, 2.4], (along, across, cloud, grain, grit, fleck, cells) => {
    const row = Math.floor(across * 12);
    const seam = (along * 2 + row * 0.41) % 1;
    const plank = (Math.floor(along * 2 + row * 0.41) % 2) + row * 2;
    const figure = across * 2 * Math.PI * 94 + cloud * 11 + grain * 2 + cells[plank] * 19;
    const ring = Math.sin(figure) + 0.45 * Math.sin(figure * 2 + cloud * 8);
    return [seam < 0.009 || across * 12 % 1 < 0.035 ? 161 :
      216 + 34 * cells[plank] + 10 * ring + 11 * grit + 10 * fleck, 8, -9];
  }, 512);
  const tile = surface(40, [1.2, 1.2], (along, across, cloud, grain, grit) =>
    [Math.min(along * 3 % 1, across * 3 % 1) < 0.019 ? 165 : 228 + 15 * cloud + 9 * grain + 6 * grit]);
  const brick = surface(52, [1.6, 1.2], (along, across, cloud, grain, grit) =>
    [(along * 4 + Math.floor(across * 6) / 2) % 1 < 0.03 || across * 6 % 1 < 0.06
      ? 244 : 189 + 23 * grain + 19 * grit + 12 * cloud, 16, -12]);
  return {
    boards, tile, brick, honed,
    stucco: plasterFinish(256), concrete: concreteFinish(256),
    closeUp: () => ({ stucco: plasterFinish(512), concrete: concreteFinish(512) }),
    soil: surface(39, [3, 1.65], (_u, v, cloud, grain, grit, fleck) =>
      [213 + 18 * cloud + 21 * grain + 19 * grit + 16 * fleck + 9 * Math.sin(19 * v + cloud + grain * 0.2)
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
