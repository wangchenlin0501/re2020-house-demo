"use strict";

window.createAmbientOcclusion = function createAmbientOcclusion(T, renderer, scene, options = {}) {
  const settings = { radius: 0.52, strength: 0.85, samples: 16, ...options };
  const depthTexture = new T.DepthTexture();
  depthTexture.type = T.UnsignedIntType;
  const sharp = { minFilter: T.NearestFilter, magFilter: T.NearestFilter, format: T.RGBAFormat };
  const geometryTarget = new T.WebGLRenderTarget(1, 1, { ...sharp, depthTexture });
  const smooth = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, depthBuffer: false };
  const occlusionTarget = new T.WebGLRenderTarget(1, 1, smooth);
  const blurTarget = new T.WebGLRenderTarget(1, 1, smooth);
  const normals = new T.MeshNormalMaterial({ side: T.DoubleSide });
  normals.blending = T.NoBlending;

  // A fixed disk of taps in view space. Shared by the two comparison cameras.
  const kernel = Array.from({ length: settings.samples }, (_, i) => {
    const angle = i * 2.39996323;
    const r = Math.pow((i + 1) / settings.samples, 1.35);
    return new T.Vector2(Math.cos(angle) * r, Math.sin(angle) * r);
  });

  const vertexShader = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const occlusion = new T.ShaderMaterial({
    defines: { KERNEL_SIZE: settings.samples },
    uniforms: {
      tNormal: { value: geometryTarget.texture }, tDepth: { value: depthTexture },
      kernel: { value: kernel }, resolution: { value: new T.Vector2() },
      viewSize: { value: new T.Vector3() }, radius: { value: settings.radius },
    },
    vertexShader,
    fragmentShader: `
      uniform sampler2D tNormal, tDepth;
      uniform vec2 kernel[KERNEL_SIZE], resolution;
      uniform vec3 viewSize;
      uniform float radius;
      varying vec2 vUv;
      void main() {
        float depth = texture2D(tDepth, vUv).x;
        if (depth >= 0.9999) { gl_FragColor = vec4(1.0); return; }
        vec3 n = normalize(texture2D(tNormal, vUv).xyz * 2.0 - 1.0);
        // Foreshortened surfaces have too little depth information for SSAO.
        float facing = smoothstep(0.06, 0.30, abs(n.z));
        if (facing == 0.0) { gl_FragColor = vec4(1.0); return; }
        vec2 pixelSize = viewSize.xy / resolution;
        vec2 base = floor(gl_FragCoord.xy);
        float rotation = mod(base.x + 2.0 * base.y, 4.0) * 1.57079633;
        float c = cos(rotation), s = sin(rotation);
        mat2 spin = mat2(c, s, -s, c);
        float hidden = 0.0;
        for (int i = 0; i < KERNEL_SIZE; i++) {
          // Snap both position and depth to the same texel. Orthographic
          // projection makes their displacement linear in metres.
          vec2 offset = floor(spin * kernel[i] * radius / pixelSize + 0.5);
          vec2 uv = (base + offset + 0.5) / resolution;
          if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) continue;
          float d = texture2D(tDepth, uv).x;
          vec3 delta = vec3(offset * pixelSize, (depth - d) * viewSize.z);
          float dist = max(length(delta), 0.001);
          // Coplanar samples and distant surfaces contribute no shadow.
          float horizon = max(0.0, (dot(n, delta) - 0.006) / dist - 0.035);
          hidden += horizon * (1.0 - smoothstep(0.07, radius, dist));
        }
        float shade = min(0.32, 1.45 * hidden / float(KERNEL_SIZE));
        gl_FragColor = vec4(vec3(1.0 - facing * shade), 1.0);
      }`,
  });
  const blur = new T.ShaderMaterial({
    uniforms: { tSource: { value: occlusionTarget.texture }, tDepth: { value: depthTexture }, texel: { value: new T.Vector2() } },
    vertexShader,
    fragmentShader: `
      uniform sampler2D tSource; uniform sampler2D tDepth; uniform vec2 texel; varying vec2 vUv;
      void main() {
        float centre = texture2D(tDepth, vUv).x;
        float total = 0.0, weight = 0.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 stepXY = vec2(float(x), float(y));
          vec2 uv = vUv + stepXY * texel;
          float dz = abs(texture2D(tDepth, uv).x - centre);
          float w = (1.0 - smoothstep(0.0002, 0.0013, dz)) / (1.0 + dot(stepXY, stepXY));
          total += texture2D(tSource, uv).x * w;
          weight += w;
        }
        gl_FragColor = vec4(vec3(total / max(1.0, weight)), 1.0);
      }`,
  });
  const composite = new T.ShaderMaterial({
    uniforms: { tSource: { value: blurTarget.texture }, strength: { value: settings.strength } },
    vertexShader,
    fragmentShader: `
      uniform sampler2D tSource; uniform float strength; varying vec2 vUv;
      void main() {
        float shade = (1.0 - texture2D(tSource, vUv).x) * strength;
        gl_FragColor = vec4(vec3(1.0 - clamp(shade, 0.0, 0.26)), 1.0);
      }`,
    blending: T.MultiplyBlending, depthTest: false, depthWrite: false, transparent: true,
  });
  const quadCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new T.Scene();
  quadScene.add(quad);
  const hidden = [];
  const clearColor = new T.Color();
  let width = 0;
  let height = 0;

  function excluded(object) {
    if (object.isLine || object.isPoints || object.isSprite) return true;
    if (!object.isMesh) return false;
    const paint = Array.isArray(object.material) ? object.material[0] : object.material;
    return paint.depthWrite === false || paint.colorWrite === false || (paint.transparent && paint.opacity < 0.9);
  }
  function pass(paint, target) {
    quad.material = paint;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCamera);
  }

  return {
    strength(value) { composite.uniforms.strength.value = value; },
    apply(camera, frameWidth, frameHeight) {
      if (composite.uniforms.strength.value <= 0.001) return;
      if (frameWidth !== width || frameHeight !== height) {
        width = frameWidth;
        height = frameHeight;
        for (const target of [geometryTarget, occlusionTarget, blurTarget]) target.setSize(width, height);
        occlusion.uniforms.resolution.value.set(width, height);
        blur.uniforms.texel.value.set(1 / width, 1 / height);
      }
      occlusion.uniforms.viewSize.value.set(
        (camera.right - camera.left) / camera.zoom,
        (camera.top - camera.bottom) / camera.zoom,
        camera.far - camera.near,
      );

      const autoClear = renderer.autoClear;
      const clearAlpha = renderer.getClearAlpha();
      renderer.getClearColor(clearColor);
      scene.traverseVisible(object => { if (excluded(object)) hidden.push(object); });
      for (const object of hidden) object.visible = false;
      scene.overrideMaterial = normals;
      renderer.setRenderTarget(geometryTarget);
      renderer.setClearColor(0x7777ff, 1);
      renderer.autoClear = true;
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      for (const object of hidden) object.visible = true;
      hidden.length = 0;

      pass(occlusion, occlusionTarget);
      pass(blur, blurTarget);
      renderer.autoClear = false;
      pass(composite, null);
      renderer.autoClear = autoClear;
      renderer.setClearColor(clearColor, clearAlpha);
    },
  };
};
