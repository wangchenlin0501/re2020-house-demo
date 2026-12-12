"use strict";

window.createWorkshop = function createWorkshop(THREE, colors, layer) {
  const plaster = ["Plaster", 1, "interior"];
  const brick = ["Light brick", 20, "brick"];
  const lining = ["EPS", 20, "insulation"];
  const wall = [brick, lining, plaster];
  const partition = [plaster, ["Light brick", 8, "brick"], ["EPS", 10, "insulation"], plaster];
  const assemblies = {
    facade: wall, leisure: wall, basement: partition, stairs: partition,
    floor: [["Screed", 3, "topping"], ["EPS", 16, "insulation"], ["Concrete slab", 18, "aggregate"]],
    attic: [["Rock wool", 40, "wool"], plaster],
  };
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  const sun = new THREE.DirectionalLight(0xfff5e9, 0.85);
  sun.position.set(-4, 8, 6);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xb9ada1, 0.95));
  const edges = new THREE.LineBasicMaterial({ color: 0x574833, transparent: true, opacity: 0.26 });
  const samples = new THREE.Group();
  scene.add(samples);
  let horizontal, parts, start, translate;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  function show(key, localize, animate) {
    samples.traverse(piece => piece.geometry?.dispose());
    samples.clear();
    layer.replaceChildren(svg);
    svg.replaceChildren();
    layer.hidden = !key;
    if (!key) return;
    translate = localize;
    start = animate ? performance.now() : -Infinity;
    horizontal = key === "attic" || key === "floor";
    camera.position.set(...(horizontal ? [4, 4, 7] : [6, 3.2, 5]));
    camera.lookAt(0, 0, 0);
    const structure = assemblies[key];
    let cursor = structure.reduce((sum, item) => sum + item[1] / 200, 0);
    parts = structure.map(([name, cm, paint], index) => {
      const thickness = cm / 100;
      const shape = horizontal ? [1.65, thickness, 1.22] : [thickness, 1.62, 1.36];
      const piece = new THREE.Mesh(new THREE.BoxGeometry(...shape), colors[paint]);
      piece.add(new THREE.LineSegments(new THREE.EdgesGeometry(piece.geometry), edges));
      samples.add(piece);
      const label = document.createElement("span");
      label.textContent = translate(name) + " · " + cm + " cm";
      const leader = document.createElementNS(svg.namespaceURI, "path");
      svg.append(leader);
      layer.append(label);
      const position = cursor - thickness / 2;
      cursor -= thickness;
      return { piece, label, leader, position, index };
    });
  }
  function draw(renderer, width, height, now, motion) {
    const compact = width < 500;
    const span = width < 360 ? 4.65 : compact ? 3.95 : 3.6;
    const extent = Math.max(span, span * height / width * (compact ? 1.38 : 1.18));
    const half = extent * width / height / 2;
    const shift = half * (width < 360 ? 0.46 : compact ? 0.39 : 0.25);
    Object.assign(camera, { left: -half + shift, right: half + shift, top: extent * 0.54, bottom: -extent * 0.46 });
    camera.updateProjectionMatrix();
    const progress = motion ? 1 : Math.min(1, Math.max(0, (now - start) / 720));
    const spread = 1 - (1 - progress) ** 3;
    const gap = horizontal ? 0.56 : 0.52;
    for (const { piece, position, index } of parts) {
      const offset = position + ((parts.length - 1) / 2 - index) * gap * spread;
      piece.position[horizontal ? "y" : "x"] = horizontal ? offset : -offset;
    }
    renderer.render(scene, camera);
    const labelX = width - Math.max(...parts.map(part => part.label.offsetWidth)) - (compact ? 9 : 26);
    for (const { label, leader, piece, index } of parts) {
      const point = new THREE.Vector3(...(horizontal ? [0.74, 0, -0.22] : [0, 0.56 - index * 0.31, -0.52]));
      point.add(piece.position).project(camera);
      const left = (point.x + 1) * width / 2;
      const top = (1 - point.y) * height / 2;
      const labelY = height * (compact ? 0.53 : 0.50) + (index - (parts.length - 1) / 2) * Math.min(61, (height - 110) / parts.length);
      label.style.left = labelX + "px";
      label.style.top = labelY + "px";
      leader.setAttribute("d", "M" + left + " " + top + " L" + (labelX - 18) + " " + labelY + " h12");
    }
    return progress < 1;
  }
  return { show, draw };
};
