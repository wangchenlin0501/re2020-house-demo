"use strict";

window.createHouse = function createHouse(container, labelLayer, northArrow, motionPreference) {
  const T = window.THREE;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.append(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !motionPreference.matches;
  controls.enablePan = false;
  controls.minPolarAngle = 0.1;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minZoom = 0.6;
  controls.maxZoom = 3;
  scene.add(new T.HemisphereLight(0xffffff, 0xaeaeae, 1.00));
  const sunlight = new T.DirectionalLight(0xffffff, 0.55);
  sunlight.position.set(-5, 11, 8);
  scene.add(sunlight);

  const width = 12.30;
  const depth = 8.40;
  const left = -width / 2;
  const right = width / 2;
  const north = -depth / 2;
  const south = depth / 2;
  const mainY = 0.50;
  const ceiling = mainY + 2.50;
  const basementY = mainY - 2.495;
  const split = left + 4.50;
  const roofRise = 1.50;
  const roofRun = south + 0.22;
  const roofAngle = Math.atan2(roofRise, roofRun);
  const roofSpan = Math.hypot(roofRun, roofRise);
  const wallThickness = 0.16;
  const slabThickness = 0.17;
  const slabBottom = mainY - slabThickness;
  const basementWallHeight = slabBottom - basementY;
  const vector = (coords) => new T.Vector3(...coords);
  const asLinear = (color) => new T.Color(color).convertSRGBToLinear();
  const material = (color, surface = {}) => new T.MeshStandardMaterial({
    color: asLinear(color), roughness: 0.94, ...surface,
  });

  function surfaceTexture(seed, density, brush = false) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const context = canvas.getContext("2d");
    const textureData = context.createImageData(canvas.width, canvas.height);
    let randomSeed = seed;
    for (let row = 0; row < canvas.height; row += 1) {
      for (let column = 0; column < canvas.width; column += 1) {
        randomSeed = (1664525 * randomSeed + 1013904223) >>> 0;
        const noise = randomSeed / 4294967296 - 0.5;
        const ripple = Math.sin(column * 0.29 + Math.cos(row * 0.06) * 1.65);
        const height = 223 + noise * density + ripple * (brush ? 9 : 2);
        const offset = (row * canvas.width + column) * 4;
        textureData.data[offset] = height;
        textureData.data[offset + 1] = height;
        textureData.data[offset + 2] = height;
        textureData.data[offset + 3] = 255;
      }
    }
    context.putImageData(textureData, 0, 0);
    return new T.CanvasTexture(canvas);
  }

  const plaster = surfaceTexture(83, 24);
  const concrete = surfaceTexture(71, 44);
  const soilGrain = surfaceTexture(39, 67);
  const woodGrain = surfaceTexture(23, 12, true);
  const colors = {
    wall: material(0xf5f4f2, { bumpMap: plaster, bumpScale: 0.010 }),
    foundation: material(0xcdccca, { bumpMap: concrete, bumpScale: 0.021 }),
    slab: material(0xe8e7e5, { bumpMap: concrete, bumpScale: 0.012 }),
    roof: material(0xa6a39f, { bumpMap: plaster, bumpScale: 0.019 }),
    glass: material(0x849196, { roughness: 0.29, metalness: 0.06 }),
    frame: material(0xf7f6f3, { roughness: 0.56 }),
    door: material(0xb3a18e, { bumpMap: woodGrain, bumpScale: 0.023, roughness: 0.71 }),
    shutter: material(0x346694, { roughness: 0.46 }), shutterSlat: material(0x24496e),
    insulation: material(0xdeae57), solar: material(0x38517b),
    solarLine: material(0x6982a1), machine: material(0xe3e3e1), fan: material(0x545454),
    heated: material(0xeed8c9), cold: material(0xdadada),
    earth: material(0xb2aaa0, { bumpMap: soilGrain, bumpScale: 0.045 }),
    ground: material(0xdedbd5, { bumpMap: soilGrain, bumpScale: 0.021 }),
    screed: material(0xd9d7d4, { bumpMap: concrete, bumpScale: 0.032 }),
    paving: material(0xa6a6a4, { bumpMap: concrete, bumpScale: 0.022 }),
    garageDoor: material(0x606468, { roughness: 0.55 }),
    doorGroove: material(0x3e454c),
  };
  const edgeMaterial = new T.LineBasicMaterial({ color: asLinear(0x555555), transparent: true, opacity: 0.31 });
  const strongEdge = new T.LineBasicMaterial({ color: asLinear(0x5c5c5c), transparent: true, opacity: 0.48 });
  const roofLine = new T.LineBasicMaterial({ color: asLinear(0x62615f), transparent: true, opacity: 0.34 });
  const group = (parent) => {
    const object = new T.Group();
    parent.add(object);
    return object;
  };
  const mesh = (parent, geometry, paint, outline = edgeMaterial) => {
    const item = new T.Mesh(geometry, paint);
    if (outline) item.add(new T.LineSegments(new T.EdgesGeometry(geometry), outline));
    parent.add(item);
    return item;
  };
  const box = (parent, sizes, center, paint, outline = edgeMaterial) => {
    const item = mesh(parent, new T.BoxGeometry(...sizes), paint, outline);
    item.position.set(...center);
    return item;
  };
  const line = (parent, points, paint) => {
    const item = new T.Line(new T.BufferGeometry().setFromPoints(points.map(vector)), paint);
    parent.add(item);
    return item;
  };
  const removeContents = (layer) => {
    layer.traverse((item) => item.geometry?.dispose());
    layer.clear();
  };

  const neighbors = group(scene);
  const terrain = group(scene);
  const fullGrade = group(terrain);
  const sectionGrade = group(terrain);
  const base = group(scene);
  const rooms = group(scene);
  const shell = group(scene);
  const roof = group(scene);
  const glazing = group(scene);
  const shutters = group(scene);
  const insulation = group(scene);
  const solar = group(scene);
  const heating = group(scene);
  const daylight = group(scene);
  const coldZones = group(scene);
  const warmZones = group(scene);
  const shutterPanels = [];
  const markers = [];

  function ridge(parent, center, length, eave, rise, run, paint, outline = edgeMaterial) {
    const shape = new T.Shape();
    shape.moveTo(-run, 0);
    shape.lineTo(run, 0);
    shape.lineTo(0, rise);
    shape.closePath();
    const geometry = new T.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
    const wedge = mesh(parent, geometry, paint, outline);
    wedge.position.set(center - length / 2, eave, 0);
    wedge.rotation.y = Math.PI / 2;
    return wedge;
  }

  const site = { west: left - 4.35, east: right + 1.65, back: north - 5.8, front: south + 1.55 };
  const access = { left: -1.11, right: 1.84, landing: north - 1.24, level: basementY + 0.024 };
  const well = { center: 4.28, width: 1.60, depth: 0.70, level: -1.055 };
  const wellLeft = well.center - well.width / 2;
  const wellRight = well.center + well.width / 2;
  const earthBottom = basementY - 0.22;
  const plotWidth = site.east - site.west, plotDepth = site.front - site.back;
  const plotX = (site.east + site.west) / 2, plotZ = (site.front + site.back) / 2;
  box(terrain, [plotWidth + 0.10, 0.18, plotDepth + 0.10], [plotX, earthBottom - 0.09, plotZ], colors.screed, strongEdge);

  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const shadowContext = shadowCanvas.getContext("2d");
  const shadowGradient = shadowContext.createRadialGradient(64, 64, 25, 64, 64, 63);
  shadowGradient.addColorStop(0, "rgba(60, 60, 60, .21)");
  shadowGradient.addColorStop(0.65, "rgba(60, 60, 60, .10)");
  shadowGradient.addColorStop(1, "rgba(60, 60, 60, 0)");
  shadowContext.fillStyle = shadowGradient;
  shadowContext.fillRect(0, 0, 128, 128);
  const shadow = new T.Mesh(new T.PlaneGeometry(plotWidth + 7, plotDepth + 6),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(plotX + 0.35, earthBottom - 0.195, plotZ + 0.17);
  terrain.add(shadow);

  function soil(layer, minX, maxX, minZ, maxZ, top = 0) {
    const soilWidth = maxX - minX, soilDepth = maxZ - minZ;
    const centerX = (minX + maxX) / 2, centerZ = (minZ + maxZ) / 2;
    const cap = 0.036;
    box(layer, [soilWidth, top - cap - earthBottom, soilDepth], [centerX, (earthBottom + top - cap) / 2, centerZ], colors.earth, null);
    box(layer, [soilWidth, cap, soilDepth], [centerX, top - cap / 2, centerZ], colors.ground, null);
  }

  soil(terrain, site.west, left, site.back, site.front);
  soil(terrain, left, split, north, south);
  soil(terrain, left, access.left, site.back, north);
  soil(terrain, access.right, wellLeft, site.back, north);
  soil(terrain, wellRight, site.east, site.back, north);
  soil(terrain, wellLeft, wellRight, site.back, north - well.depth);
  soil(terrain, wellLeft, wellRight, north - well.depth, north, well.level);
  soil(fullGrade, left, site.east, south, site.front);
  soil(fullGrade, right, site.east, north, south);
  soil(sectionGrade, left, split, south, site.front);
  soil(sectionGrade, right, site.east, north, north + 0.56);

  const rampShape = new T.Shape();
  rampShape.moveTo(-site.back, earthBottom);
  rampShape.lineTo(-north, earthBottom);
  rampShape.lineTo(-north, access.level);
  rampShape.lineTo(-access.landing, access.level);
  rampShape.lineTo(-site.back, 0);
  rampShape.closePath();
  const ramp = mesh(terrain, new T.ExtrudeGeometry(rampShape, { depth: access.right - access.left, bevelEnabled: false }), colors.paving, null);
  ramp.position.x = access.left;
  ramp.rotation.y = Math.PI / 2;

  const retainingProfile = new T.Shape();
  retainingProfile.moveTo(-site.back, 0);
  retainingProfile.lineTo(-access.landing, access.level - 0.06);
  retainingProfile.lineTo(-north, access.level - 0.06);
  retainingProfile.lineTo(-north, 0);
  retainingProfile.closePath();
  for (const edge of [access.left, access.right - 0.13]) {
    const side = mesh(terrain, new T.ExtrudeGeometry(retainingProfile, { depth: 0.13, bevelEnabled: false }), colors.foundation);
    side.rotation.y = Math.PI / 2;
    side.position.x = edge;
  }
  const roofOfWell = 0.055;
  const wellSideHeight = roofOfWell - well.level;
  const wellSideY = (roofOfWell + well.level) / 2;
  for (const jamb of [wellLeft + 0.056, wellRight - 0.056]) {
    box(terrain, [0.11, wellSideHeight, well.depth], [jamb, wellSideY, north - well.depth / 2], colors.foundation);
  }
  box(terrain, [well.width, wellSideHeight, 0.09], [well.center, wellSideY, north - well.depth + 0.045], colors.foundation);
  box(terrain, [well.width - 0.18, 0.025, well.depth - 0.08], [well.center, well.level + 0.012, north - well.depth / 2], colors.screed, null);

  const grade = new T.LineDashedMaterial({ color: asLinear(0x686868), dashSize: 0.19, gapSize: 0.115 });
  line(sectionGrade, [[left, 0.012, site.front + 0.02], [split + 0.03, 0.012, site.front + 0.02],
    [split + 0.03, 0.012, south + 0.045], [right + 0.055, 0.012, south + 0.045],
    [right + 0.055, 0.012, north + 0.56]], grade).computeLineDistances();
  const hatchPaint = new T.LineBasicMaterial({ color: asLinear(0x77716a), transparent: true, opacity: 0.44 });
  for (let height = earthBottom + 0.26; height < -0.2; height += 0.26) {
    for (let along = south + 0.10; along < site.front - 0.23; along += 0.27) {
      line(sectionGrade, [[split + 0.004, height, along], [split + 0.004, height + 0.16, along + 0.17]], hatchPaint);
    }
  }

  const neighborPaint = new T.MeshStandardMaterial({ color: asLinear(0xe0e0e0), transparent: true, opacity: 0.43, depthWrite: false });
  const neighborEdge = new T.LineBasicMaterial({ color: asLinear(0x808080), transparent: true, opacity: 0.49, depthWrite: false });
  box(neighbors, [4.1, ceiling, 7.72], [left - 2.13, ceiling / 2, -0.08], neighborPaint, neighborEdge);
  ridge(neighbors, left - 2.13, 4.1, ceiling, 1.23, 3.86, neighborPaint, neighborEdge);

  box(base, [width + wallThickness, slabThickness, depth + wallThickness], [0, mainY - slabThickness / 2, 0], colors.slab, null);
  box(base, [right - split + wallThickness, 0.16, depth + wallThickness], [(right + split) / 2, basementY - 0.08, 0], colors.foundation, null);
  box(base, [split - left, 0.50, 0.14], [(left + split) / 2, 0.25, north], colors.foundation);
  const crawlFront = box(base, [split - left, 0.50, 0.14], [(left + split) / 2, 0.25, south], colors.foundation);
  box(base, [0.14, 0.50, depth], [left, 0.25, 0], colors.foundation);
  const basementWallY = basementY + basementWallHeight / 2;
  box(base, [wallThickness, basementWallHeight, depth], [split, basementWallY, 0], colors.foundation, null);

  const basementSouth = box(base, [right - split, basementWallHeight, wallThickness], [(right + split) / 2, basementWallY, south], colors.foundation, null);
  const basementEast = box(base, [wallThickness, basementWallHeight, depth], [right, basementWallY, 0], colors.foundation, null);
  const walls = {
    south: { axis: "x", fixed: south, sign: 1, low: left, high: right, bottom: mainY, height: 2.50 },
    north: { axis: "x", fixed: north, sign: -1, low: left, high: right, bottom: mainY, height: 2.50 },
    east: { axis: "z", fixed: right, sign: 1, low: north, high: south, bottom: mainY, height: 2.50 },
    west: { axis: "z", fixed: left, sign: -1, low: north, high: south, bottom: mainY, height: 2.50 },
    basement: { axis: "x", fixed: north, sign: -1, low: split, high: right, bottom: basementY, height: basementWallHeight },
  };
  const openings = {
    south: [
      { center: -4.25, width: 1.30, bottom: 0, height: 2.15, living: true },
      { center: -0.98, width: 0.95, bottom: 0, height: 2.15, door: true },
      { center: 1.43, width: 0.63, bottom: 1.18, height: 0.70 },
      { center: 4.40, width: 1.20, bottom: 0, height: 2.15 },
    ],
    north: [
      { center: -3.88, width: 1.80, bottom: 0.96, height: 1.15 },
      { center: -0.46, width: 0.90, bottom: 0.96, height: 1.15 },
      { center: 2.04, width: 1.20, bottom: 0.96, height: 1.15 },
    ],
    east: [
      { center: -2.40, width: 0.90, bottom: 0, height: 2.15 },
      { center: 3.03, width: 0.90, bottom: 0, height: 2.15 },
    ],
    west: [],
    basement: [
      { center: 0.37, width: 2.50, bottom: 0, height: 2.00, door: true, garage: true },
      { center: 4.28, width: 0.90, bottom: 1.05, height: 1.15 },
    ],
  };
  const facade = Object.fromEntries(Object.keys(walls).map((side) => [side, {
    wall: group(shell), glass: group(glazing), shutter: group(shutters), panels: [],
  }]));
  const world = (wall, along, vertical, offset = 0) => wall.axis === "x"
    ? [along, wall.bottom + vertical, wall.fixed + wall.sign * offset]
    : [wall.fixed + wall.sign * offset, wall.bottom + vertical, along];
  const facadeBox = (layer, wall, span, height, thickness, along, vertical, offset, paint, outline = edgeMaterial) =>
    box(layer, wall.axis === "x" ? [span, height, thickness] : [thickness, height, span],
      world(wall, along, vertical, offset), paint, outline);

  function buildFacade(side, livingWidth) {
    const wall = walls[side];
    const layers = facade[side];
    [layers.wall, layers.glass, layers.shutter].forEach(removeContents);
    layers.panels.length = 0;
    const wallPaint = side === "basement" ? colors.foundation : colors.wall;
    const wallPart = (start, end, bottom, top) => {
      if (end - start > 0.001 && top - bottom > 0.001) {
        facadeBox(layers.wall, wall, end - start, top - bottom, wallThickness,
          (start + end) / 2, (bottom + top) / 2, 0, wallPaint, null);
      }
    };
    let cursor = wall.low;
    for (const opening of openings[side]) {
      const span = opening.living ? livingWidth : opening.width;
      const start = opening.center - span / 2;
      const end = opening.center + span / 2;
      const top = opening.bottom + opening.height;
      wallPart(cursor, start, 0, wall.height);
      wallPart(start, end, 0, opening.bottom);
      wallPart(start, end, top, wall.height);
      cursor = end;

      const insert = opening.door ? (opening.garage ? colors.garageDoor : colors.door) : colors.glass;
      facadeBox(layers.glass, wall, span, opening.height, 0.08, opening.center,
        opening.bottom + opening.height / 2, 0.013, insert);
      for (const jamb of [start + 0.023, end - 0.023]) {
        facadeBox(layers.glass, wall, 0.046, opening.height, 0.055, jamb,
          opening.bottom + opening.height / 2, 0.064, colors.frame, null);
      }
      for (const sill of [opening.bottom + 0.024, top - 0.024]) {
        facadeBox(layers.glass, wall, span, 0.048, 0.055, opening.center, sill, 0.064, colors.frame, null);
      }
      if (opening.garage) {
        for (let joint = 1; joint < 5; joint += 1) {
          facadeBox(layers.glass, wall, span - 0.10, 0.018, 0.008, opening.center,
            opening.bottom + (opening.height * joint) / 5, 0.056, colors.doorGroove, null);
        }
        facadeBox(layers.glass, wall, 0.19, 0.037, 0.036, opening.center,
          opening.bottom + 0.60, 0.063, colors.frame, null);
      }
      if (!opening.door && span >= 1.15) {
        facadeBox(layers.glass, wall, 0.033, opening.height, 0.045, opening.center,
          opening.bottom + opening.height / 2, 0.066, colors.frame, null);
      }
      if (opening.door) continue;

      facadeBox(layers.shutter, wall, span + 0.12, 0.16, 0.17, opening.center, top + 0.085, 0.15, colors.shutter);
      const panel = group(layers.shutter);
      panel.position.set(...world(wall, opening.center, top, 0.157));
      const panelSizes = wall.axis === "x" ? [span - 0.065, opening.height, 0.04] : [0.04, opening.height, span - 0.065];
      box(panel, panelSizes, [0, -opening.height / 2, 0], colors.shutter);
      const step = opening.height / Math.round(opening.height / 0.13);
      for (let height = step; height < opening.height - 0.02; height += step) {
        const sizes = wall.axis === "x" ? [span - 0.076, 0.012, 0.045] : [0.045, 0.012, span - 0.076];
        box(panel, sizes, [0, -height, 0], colors.shutterSlat, null);
      }
      layers.panels.push(panel);
    }
    wallPart(cursor, wall.high, 0, wall.height);
    line(layers.wall, [
      world(wall, wall.low, 0, wallThickness / 2), world(wall, wall.low, wall.height, wallThickness / 2),
      world(wall, wall.high, wall.height, wallThickness / 2), world(wall, wall.high, 0, wallThickness / 2),
    ], edgeMaterial);
  }

  for (const side of Object.keys(walls)) buildFacade(side, 1.30);
  const basementRoomLayer = group(rooms);
  const partitions = group(rooms);
  const partition = (layer, start, end, floor, height, paint = colors.wall) => {
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const piece = box(layer, [length, height, 0.09], [(start[0] + end[0]) / 2, floor + height / 2, (start[1] + end[1]) / 2], paint);
    piece.rotation.y = -Math.atan2(end[1] - start[1], end[0] - start[0]);
    return piece;
  };
  const groundPartitions = [
    [[split, north], [split, south]], [[0.7, north], [0.7, -0.16]], [[3.46, north], [3.46, -0.16]],
    [[split, -0.16], [4.35, -0.16]], [[4.35, -0.65], [right, -0.65]],
    [[4.35, -0.65], [4.35, 1.66]], [[0.40, -0.16], [0.40, 1.66]], [[-0.23, 1.66], [right, 1.66]],
    [[-0.23, 1.66], [-0.23, 2.65]], [[-0.23, 2.65], [1.40, 2.65]],
    [[1.40, 1.66], [1.40, 2.65]], [[2.34, 1.66], [2.34, south]], [[0.40, 2.65], [0.40, south]],
  ];
  groundPartitions.forEach(([start, end]) => partition(partitions, start, end, mainY, 1.34));
  partition(basementRoomLayer, [2.42, north], [2.42, 1.21], basementY, 1.22, colors.foundation);
  partition(basementRoomLayer, [2.42, -0.62], [right, -0.62], basementY, 1.22, colors.foundation);
  partition(basementRoomLayer, [split, 1.21], [right, 1.21], basementY, 1.22, colors.foundation);
  for (let step = 0; step < 7; step += 1) {
    box(rooms, [0.78, 0.12, 0.24], [5.24, mainY - step * 0.16, 1.32 - step * 0.25], colors.slab);
  }

  const roofAttic = group(roof);
  box(roofAttic, [width, 0.12, depth], [0, ceiling - 0.06, 0], colors.slab);
  ridge(roofAttic, 0, width - 0.04, ceiling, roofRise, south, colors.wall);
  for (const direction of [-1, 1]) {
    const panel = box(roof, [width + 0.40, 0.14, roofSpan], [0, ceiling + roofRise / 2, direction * roofRun / 2], colors.roof, strongEdge);
    panel.rotation.x = direction * roofAngle;
    const courses = 13;
    const course = (roofSpan - 0.06) / courses;
    const tileWidth = 0.34;
    const tileEdges = [];
    for (let row = 0; row < courses; row += 1) {
      const start = -roofSpan / 2 + 0.03 + row * course;
      if (row > 0) {
        tileEdges.push(vector([-width / 2 - 0.15, 0.074, start]), vector([width / 2 + 0.15, 0.074, start]));
      }
      for (let column = -width / 2 - (row % 2) * tileWidth / 2; column < width / 2 + 0.12; column += tileWidth) {
        tileEdges.push(vector([column, 0.074, start]), vector([column, 0.074, start + course]));
      }
    }
    panel.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(tileEdges), roofLine));
  }
  box(roof, [width + 0.44, 0.09, 0.17], [0, ceiling + roofRise + 0.10, 0], colors.roof, strongEdge);
  const roofPaints = new Map();
  roof.traverse((surface) => {
    if (!surface.material) return;
    const original = surface.material;
    if (!roofPaints.has(original)) {
      const movable = original.clone();
      movable.transparent = true;
      roofPaints.set(original, movable);
    }
    surface.material = roofPaints.get(original);
  });

  const insulationParts = [];
  function insulationBox(key, sizes, center, axis, proportion) {
    const part = box(insulation, sizes, center, colors.insulation);
    insulationParts.push({ part, key, axis, proportion });
  }

  function insulatedFacade(key, side, from, to, top, baseline) {
    const wall = walls[side];
    const upright = wall.axis === "x" ? "z" : "x";
    const wallPiece = (start, end, lower, upper) => {
      if (end - start < 0.012 || upper - lower < 0.012) return;
      const part = facadeBox(insulation, wall, end - start, upper - lower, 0.20,
        (start + end) / 2, (upper + lower) / 2, -0.18, colors.insulation);
      insulationParts.push({ part, key, axis: upright, proportion: baseline });
    };
    let cursor = from;
    for (const opening of openings[side]) {
      const start = Math.max(from, opening.center - opening.width / 2);
      const end = Math.min(to, opening.center + opening.width / 2);
      if (start >= end || opening.bottom >= top) continue;
      wallPiece(cursor, start, 0, top);
      wallPiece(start, end, 0, opening.bottom);
      wallPiece(start, end, opening.bottom + opening.height, top);
      cursor = end;
    }
    wallPiece(cursor, to, 0, top);
  }

  insulatedFacade("facade", "north", left + 0.19, right - 0.10, 2.26, 0.40);
  insulatedFacade("facade", "south", left + 0.19, right - 0.10, 0.20, 0.40);
  insulatedFacade("facade", "east", north + 0.18, south - 0.17, 0.20, 0.40);
  insulatedFacade("leisure", "basement", 2.50, right - 0.09, 2.24, 0.20);
  insulationBox("leisure", [0.20, 0.22, 3.37], [right - 0.18, basementY + 0.17, -2.37], "x", 0.20);
  insulationBox("basement", [0.10, 1.10, 3.42], [2.50, basementY + 0.56, -2.36], "x", 0.40);
  insulationBox("basement", [3.56, 1.10, 0.10], [4.34, basementY + 0.56, -0.70], "z", 0.40);
  insulationBox("stairs", [0.10, 1.18, 2.31], [4.27, mainY + 0.60, 0.51], "x", 0.04);
  insulationBox("stairs", [1.66, 1.18, 0.10], [5.26, mainY + 0.60, -0.74], "z", 0.04);
  insulationBox("stairs", [1.66, 1.18, 0.10], [5.26, mainY + 0.60, 1.76], "z", 0.04);
  insulationBox("attic", [width - 0.42, 0.40, 0.82], [0.10, ceiling - 0.18, north + 0.54], "y", 0.2025);
  const floorInsulationY = slabBottom - 0.08;
  insulationBox("floor", [split - left - 0.19, 0.16, depth], [(left + split) / 2 + 0.02, floorInsulationY, 0], "y", 0.375);
  insulationBox("floor", [right - split - 0.18, 0.16, south + 0.56], [(right + split) / 2, floorInsulationY, (south - 0.56) / 2], "y", 0.375);
  insulationBox("floor", [2.35 - split, 0.16, 3.46], [(2.35 + split) / 2, floorInsulationY, -2.38], "y", 0.375);

  const panelAngle = Math.PI * 18 / 180;
  const panelWidth = 1.0;
  const panelLength = 32.28 / 18;
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 9; column += 1) {
      const positionZ = 1.05 + row * 1.79;
      const panel = box(solar, [panelWidth, 0.055, panelLength], [(column - 4) * 1.05,
        ceiling + roofRise - Math.tan(roofAngle) * positionZ + 0.17, positionZ], colors.solar, strongEdge);
      panel.rotation.x = panelAngle;
      for (const divider of [-0.61, -0.31, 0, 0.31, 0.61]) {
        box(panel, [0.97, 0.006, 0.012], [0, 0.029, divider], colors.solarLine, null);
      }
      box(panel, [0.011, 0.006, panelLength - 0.04], [0, 0.029, 0], colors.solarLine, null);
    }
  }
  const sunGlint = new T.MeshBasicMaterial({ color: 0x94c5ff, transparent: true, opacity: 0.52, depthWrite: false });
  const solarFlow = box(solar, [9.44, 0.013, 0.08], [0, 3.8, 1.0], sunGlint, null);

  const heatIdle = asLinear(0xb95039);
  const heatGlow = asLinear(0xe87350);
  const loopPaint = new T.MeshBasicMaterial({ color: heatIdle });
  const heatZones = [
    [left + 0.12, split - 0.08, north + 0.12, south - 0.12, mainY, "Living room"],
    [split + 0.08, 0.68, north + 0.12, -0.18, mainY, "Kitchen"],
    [0.74, 3.42, north + 0.12, -0.18, mainY, "Bedroom 1"],
    [3.50, right - 0.12, north + 0.12, -0.72, mainY, "Bedroom 2"],
    [2.39, right - 0.12, 1.71, south - 0.12, mainY, "Bedroom 3"],
    [0.44, 2.28, 2.70, south - 0.12, mainY, "Bathroom"],
    [split + 0.08, 0.32, -0.10, 1.59, mainY, "Entrance"],
    [0.47, 4.26, -0.10, 1.59, mainY, "Hall"],
    [-0.17, 1.34, 1.70, 2.60, mainY, "WC"],
    [2.47, right - 0.12, north + 0.12, -0.68, basementY, "Leisure room"],
  ];
  const coldRooms = [
    [split + 0.08, 2.37, north + 0.12, 1.15, basementY, "Garage"],
    [split + 0.08, right - 0.12, 1.27, south - 0.12, basementY, "Cellar"],
    [2.47, right - 0.12, -0.57, 1.15, basementY, "Basement stairs"],
  ];
  function addZone(bounds, warm) {
    const [minX, maxX, minZ, maxZ, height, name] = bounds;
    const center = [(minX + maxX) / 2, height + 0.018, (minZ + maxZ) / 2];
    const label = height === basementY ? `${name} · ${warm ? "heated" : "unheated"}` : name;
    markers.push({ label, coords: [center[0], height + (height === basementY ? 0.55 : 0.65), center[2]], lower: height === basementY });
    box(warm ? warmZones : coldZones, [maxX - minX - 0.06, 0.026, maxZ - minZ - 0.06], center,
      warm ? colors.heated : colors.cold, null);
    if (!warm) return;
    const innerMinX = minX + 0.24, innerMaxX = maxX - 0.24;
    const innerMinZ = minZ + 0.25, innerMaxZ = maxZ - 0.25;
    const rows = Math.max(2, Math.floor((innerMaxZ - innerMinZ) / 0.34));
    const spacing = (innerMaxZ - innerMinZ) / (rows - 1);
    const points = [];
    for (let row = 0; row < rows; row += 1) {
      const positionZ = innerMinZ + row * spacing;
      const from = row % 2 === 0 ? innerMinX : innerMaxX;
      const to = row % 2 === 0 ? innerMaxX : innerMinX;
      points.push([from, height + 0.056, positionZ], [to, height + 0.056, positionZ]);
      if (row + 1 < rows) {
        const direction = row % 2 === 0 ? 1 : -1;
        const bend = Math.min(0.13, spacing / 2);
        points.push([to + direction * bend, height + 0.056, positionZ + bend],
          [to + direction * bend, height + 0.056, positionZ + spacing - bend]);
      }
    }
    const path = new T.CurvePath();
    for (let index = 1; index < points.length; index += 1) {
      path.add(new T.LineCurve3(vector(points[index - 1]), vector(points[index])));
    }
    mesh(heating, new T.TubeGeometry(path, points.length * 5, 0.030, 5, false), loopPaint, null);
  }
  heatZones.forEach((zone) => addZone(zone, true));
  coldRooms.forEach((zone) => addZone(zone, false));
  markers.push({ label: "Crawl space", coords: [(left + split) / 2, 0.22, south - 0.08], lower: true });

  const pump = group(heating);
  pump.position.set(right + 0.68, 0.51, 2.60);
  box(heating, [0.98, 0.13, 1.35], [right + 0.68, -0.02, 2.60], colors.foundation);
  const pumpEarth = group(heating);
  soil(pumpEarth, right + 0.16, site.east, 1.83, site.front);
  box(pump, [0.64, 0.94, 1.08], [0, 0, 0], colors.machine, strongEdge);
  const fan = group(pump);
  fan.position.set(0.34, 0.01, 0);
  fan.rotation.y = Math.PI / 2;
  const grille = mesh(fan, new T.RingGeometry(0.30, 0.34, 32), colors.fan, null);
  grille.position.z = 0.025;
  const blades = group(fan);
  for (let blade = 0; blade < 5; blade += 1) {
    const arm = group(blades);
    arm.rotation.z = blade * 2 * Math.PI / 5;
    const vane = box(arm, [0.12, 0.23, 0.025], [0.065, 0.135, 0], colors.fan, null);
    vane.rotation.z = -0.48;
  }
  mesh(fan, new T.CircleGeometry(0.07, 18), colors.fan, null).position.z = 0.02;
  line(heating, [[right + 0.54, 0.30, 2.22], [right + 0.42, 0.30, 2.22],
    [right + 0.42, mainY + 0.04, 2.22], [right - 0.1, mainY + 0.04, 2.22]], new T.LineBasicMaterial({ color: asLinear(0xa64a35) }));

  const rayMaterial = new T.MeshBasicMaterial({ color: 0xe7a344, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide });
  const rayPoints = new Float32Array([-5.08, mainY + 1.64, south + 0.1, -3.42, mainY + 1.64, south + 0.1,
    -2.78, mainY + 0.04, south - 2.8, -4.44, mainY + 0.04, south - 2.8]);
  const rayGeometry = new T.BufferGeometry();
  rayGeometry.setAttribute("position", new T.BufferAttribute(rayPoints, 3));
  rayGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  mesh(daylight, rayGeometry, rayMaterial, null);
  const highlightOpening = box(daylight, [1.80, 2.15, 0.02], [-4.25, mainY + 1.075, south + 0.095],
    new T.MeshBasicMaterial({ color: 0xe5b051, transparent: true, opacity: 0.28, depthWrite: false }), null);

  markers.push(
    { label: "Garage ramp", coords: [0.37, -0.85, north - 3.17], site: true },
    { label: "Leisure-room window well", coords: [well.center, 0.86, north - well.depth], site: true },
  );
  for (const marker of markers) {
    const tag = document.createElement("span");
    tag.className = "room-label";
    tag.textContent = marker.label;
    if (marker.site) tag.dataset.level = "site";
    else if (marker.lower) tag.dataset.level = "lower";
    labelLayer.append(tag);
    marker.tag = tag;
  }

  const presets = {
    exterior: { view: "exterior", camera: [14, 12, 20], focus: [-1.35, 0.94, -1.02], size: 16.0 },
    cutaway: { view: "cutaway", camera: [15, 11.3, 22], focus: [-1.4, 0.85, -0.13], size: 14.6 },
    thermal: { view: "thermal", camera: [14, 16, 17], focus: [-1.1, 0.55, -0.19], size: 14.6 },
    north: { view: "north", camera: [-5.5, 15, -24], focus: [0.38, 0.74, -5.2], size: 14.45 },
  };
  let currentVersion = 0;
  let detailKey = null;
  let growInsulation = false;
  let activeView = "exterior";
  let currentWidth = 1.30;
  let frameWidth = 1;
  let frameHeight = 1;
  let viewSize = 13;
  let labelsVisible = false;
  let stateStart = 0;
  let featureDelay = 0;
  let cutAmount = 0;
  let openingMove;
  let shutterDrop = 0.02;
  let initialDrop = 0.02;
  let cameraMove = null;
  let frameRequest = 0;
  let anchor = 0;

  function updateProjection() {
    const aspect = frameWidth / frameHeight;
    const height = viewSize * Math.max(1, 1.47 / aspect);
    camera.left = -height * aspect / 2;
    camera.right = height * aspect / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  }

  const resize = new ResizeObserver(() => {
    frameWidth = Math.max(1, container.clientWidth);
    frameHeight = Math.max(1, container.clientHeight);
    renderer.setSize(frameWidth, frameHeight, false);
    updateProjection();
    schedule();
  });
  resize.observe(container);

  function updateVisibility() {
    const cut = activeView === "cutaway" || activeView === "thermal";
    neighbors.visible = activeView !== "south" && activeView !== "north";
    partitions.scale.y = activeView === "thermal" ? 0.32 : 1;
    partitions.position.y = mainY * (1 - partitions.scale.y);
    shutters.visible = currentVersion >= 2;
    const demonstratingShutters = currentVersion === 2;
    colors.shutter.color.copy(asLinear(demonstratingShutters ? 0x1e6cc5 : 0x346694));
    colors.shutterSlat.color.copy(asLinear(demonstratingShutters ? 0x104580 : 0x24496e));
    for (const { part, key } of insulationParts) {
      part.material = currentVersion === 1 && (!detailKey || detailKey === key) ? colors.insulation : colors.foundation;
    }
    daylight.visible = currentVersion === 3 && !cut;
  }

  const clamp = (value) => Math.min(1, Math.max(0, value));
  const easeOut = (value) => 1 - (1 - value) ** 3;
  const easeInOut = (value) => value * value * (3 - 2 * value);

  function setView(presentation, version, preset, animate, detail) {
    growInsulation = version === 1 && (currentVersion !== 1 || detailKey !== (detail?.key || null));
    currentVersion = version;
    detailKey = detail?.key || null;
    const destination = detail ? { ...detail, view: "cutaway" } : presets[preset] || presentation;
    activeView = destination.view;
    const now = performance.now();
    const moving = animate && !motionPreference.matches;
    const cutTarget = activeView === "cutaway" || activeView === "thermal" ? 1 : 0;
    const structureMoves = Math.abs(cutTarget - cutAmount) > 0.001;
    stateStart = moving ? now : now - 4000;
    featureDelay = moving ? (structureMoves ? 670 : 300) : 0;
    openingMove = { from: cutAmount, to: cutTarget, duration: moving && structureMoves ? 710 : 0 };
    anchor = currentWidth;
    initialDrop = shutterDrop;
    updateVisibility();
    const destinationFocus = vector(destination.focus);
    const from = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const to = new T.Spherical().setFromVector3(vector(destination.camera).sub(destinationFocus));
    to.theta = from.theta + Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
    const cameraDelay = moving && structureMoves && cutTarget ? 155 : 0;
    cameraMove = {
      start: now + cameraDelay, duration: moving ? 670 : 0, from, to,
      fromFocus: controls.target.clone(), toFocus: destinationFocus,
      fromSize: viewSize, toSize: destination.size, fromZoom: camera.zoom,
    };
    schedule();
    return activeView;
  }

  function updateOpening(elapsed) {
    const progress = openingMove.duration ? clamp(elapsed / openingMove.duration) : 1;
    cutAmount = openingMove.from + (openingMove.to - openingMove.from) * easeInOut(progress);
    const roofFade = 1 - easeInOut(clamp((cutAmount - 0.4) / 0.54));
    roof.visible = roofFade > 0.005;
    roof.position.set(-1.0 * cutAmount, 2.95 * cutAmount, -2.0 * cutAmount);
    for (const [original, paint] of roofPaints) {
      paint.opacity = original.opacity * roofFade;
      paint.depthWrite = original.depthWrite && roofFade > 0.99;
    }

    const lifted = easeInOut(clamp((cutAmount - 0.16) / 0.70));
    const wallScale = 1 - lifted;
    for (const side of ["south", "east"]) {
      for (const layer of [facade[side].wall, facade[side].glass, facade[side].shutter]) {
        layer.visible = wallScale > 0.01;
        layer.scale.y = Math.max(0.01, wallScale);
        layer.position.y = mainY * lifted;
      }
    }
    for (const piece of [basementSouth, basementEast]) {
      piece.visible = wallScale > 0.03;
      piece.scale.y = Math.max(0.02, wallScale);
      piece.position.y = basementY + basementWallHeight * wallScale / 2;
    }
    crawlFront.visible = wallScale > 0.03;
    crawlFront.scale.y = Math.max(0.02, wallScale);
    crawlFront.position.y = mainY * wallScale / 2;
    const revealBasement = cutAmount >= 0.51;
    fullGrade.visible = !revealBasement;
    sectionGrade.visible = revealBasement;
    rooms.visible = cutAmount > 0.24;
    insulation.visible = currentVersion >= 1 && revealBasement && (!growInsulation || elapsed > featureDelay);
    solar.visible = currentVersion >= 4 && cutAmount < 0.27;
    pumpEarth.visible = revealBasement;
    warmZones.visible = activeView === "thermal" && revealBasement;
    coldZones.visible = warmZones.visible;
  }

  function updateFeatures(elapsed) {
    const featureTime = Math.max(0, elapsed - featureDelay);
    const stage = easeOut(clamp(featureTime / 760));
    const targetWidth = currentVersion >= 3 ? 1.80 : 1.30;
    const widthNow = currentVersion === 3 ? anchor + (targetWidth - anchor) * stage : targetWidth;
    if (Math.abs(widthNow - currentWidth) > 0.007 || (stage === 1 && widthNow !== currentWidth)) {
      currentWidth = widthNow;
      buildFacade("south", currentWidth);
    }
    shutterPanels.length = 0;
    for (const layer of Object.values(facade)) shutterPanels.push(...layer.panels);
    const targetDrop = currentVersion === 2 ? 0.86 : currentVersion >= 3 ? 0.12 : 0.02;
    shutterDrop = initialDrop + (targetDrop - initialDrop) * stage;
    shutterPanels.forEach((panel) => { panel.scale.y = shutterDrop; });
    for (const { part, key, axis, proportion } of insulationParts) {
      const selected = growInsulation && (!detailKey || key === detailKey);
      part.scale[axis] = selected ? proportion + (1 - proportion) * stage : 1;
    }
    solar.position.y = currentVersion === 4 ? (1 - stage) * 1.0 : 0;
    solarFlow.visible = currentVersion === 4 && featureTime > 620 && featureTime < 2100 && !motionPreference.matches;
    if (solarFlow.visible) {
      const positionZ = 0.22 + ((featureTime - 620) / 1480) * 3.46;
      solarFlow.position.set(0, ceiling + roofRise - Math.tan(roofAngle) * positionZ + 0.214, positionZ);
      sunGlint.opacity = 0.45 * Math.sin(Math.PI * (featureTime - 620) / 1480);
    }
    highlightOpening.scale.x = currentWidth / 1.8;
    rayMaterial.opacity = 0.26 * stage;
    blades.rotation.z = -Math.min(featureTime, 2000) * 0.008;
    heating.visible = currentVersion >= 5 && (activeView !== "thermal" || cutAmount > 0.65);
    loopPaint.color.copy(heatIdle).lerp(heatGlow, Math.sin(Math.PI * stage) * 0.88);
  }

  function updateLabels() {
    const origin = vector([0, 0, 0]).project(camera);
    const northPoint = vector([0, 0, -2]).project(camera);
    const direction = Math.atan2((northPoint.x - origin.x) * frameWidth, (northPoint.y - origin.y) * frameHeight);
    northArrow.style.transform = `rotate(${direction}rad)`;
    const rear = activeView === "north" && camera.position.z < north - 1;
    labelLayer.hidden = !labelsVisible && !rear;
    if (labelLayer.hidden) return;
    const spots = [];
    const cut = activeView === "cutaway" || activeView === "thermal";
    for (const marker of markers) {
      const point = vector(marker.coords).project(camera);
      const x = (point.x + 1) * frameWidth / 2;
      const y = (1 - point.y) * frameHeight / 2;
      const halfWidth = marker.tag.textContent.length * (document.documentElement.lang === "zh-Hans" ? 5.9 : 3.5) + 10;
      const overlaps = spots.some(([otherX, otherY, otherWidth]) => Math.abs(x - otherX) < halfWidth + otherWidth && Math.abs(y - otherY) < 22);
      const show = marker.site ? rear : cut && labelsVisible && cutAmount > 0.80;
      marker.tag.hidden = !show || overlaps || x < halfWidth || x > frameWidth - halfWidth || y < 48 || y > frameHeight - 59;
      if (!marker.tag.hidden) {
        marker.tag.style.left = `${x}px`;
        marker.tag.style.top = `${y}px`;
        spots.push([x, y, halfWidth]);
      }
    }
  }

  function render(now) {
    frameRequest = 0;
    if (cameraMove) {
      const progress = cameraMove.duration === 0 || motionPreference.matches ? 1 : clamp((now - cameraMove.start) / cameraMove.duration);
      const eased = easeInOut(progress);
      controls.target.lerpVectors(cameraMove.fromFocus, cameraMove.toFocus, eased);
      const from = cameraMove.from;
      const to = cameraMove.to;
      camera.position.setFromSpherical(new T.Spherical(
        T.MathUtils.lerp(from.radius, to.radius, eased),
        T.MathUtils.lerp(from.phi, to.phi, eased),
        T.MathUtils.lerp(from.theta, to.theta, eased),
      )).add(controls.target);
      viewSize = cameraMove.fromSize + (cameraMove.toSize - cameraMove.fromSize) * eased;
      camera.zoom = cameraMove.fromZoom + (1 - cameraMove.fromZoom) * eased;
      updateProjection();
      if (progress === 1) cameraMove = null;
    }
    const elapsed = motionPreference.matches ? 4000 : Math.max(0, now - stateStart);
    updateOpening(elapsed);
    updateFeatures(elapsed);
    controls.update();
    camera.updateMatrixWorld();
    updateLabels();
    renderer.render(scene, camera);
    if (cameraMove || elapsed < featureDelay + 2150) schedule();
  }

  function schedule() {
    if (!frameRequest) frameRequest = requestAnimationFrame(render);
  }
  controls.addEventListener("change", schedule);
  controls.addEventListener("start", () => { cameraMove = null; });
  motionPreference.addEventListener("change", () => {
    controls.enableDamping = !motionPreference.matches;
    schedule();
  });

  return {
    setView,
    localize(translate) {
      for (const marker of markers) marker.tag.textContent = translate(marker.label);
      schedule();
    },
    showLabels(enabled) {
      labelsVisible = enabled;
      labelLayer.hidden = !enabled;
      schedule();
    },
  };
};
