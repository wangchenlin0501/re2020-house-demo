"use strict";

window.createAmbientOcclusion = function createAmbientOcclusion(T, renderer, scene, options = {}) {
  const settings = { radius: 0.48, near: 0.00005, far: 0.0036, strength: 0.82, samples: 16, ...options };
  const depthTexture = new T.DepthTexture();
  depthTexture.type = T.UnsignedIntType;
  const sharp = { minFilter: T.NearestFilter, magFilter: T.NearestFilter, format: T.RGBAFormat };
  const geometryTarget = new T.WebGLRenderTarget(1, 1, { ...sharp, depthTexture });
  const smooth = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, depthBuffer: false };
  const occlusionTarget = new T.WebGLRenderTarget(1, 1, smooth);
  const blurTarget = new T.WebGLRenderTarget(1, 1, smooth);
  const normals = new T.MeshNormalMaterial({ side: T.DoubleSide });
  normals.blending = T.NoBlending;

  const kernel = [];
  for (let index = 0; index < settings.samples; index++) {
    const sample = new T.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random()).normalize();
    const scale = index / settings.samples;
    sample.multiplyScalar(Math.random() * T.MathUtils.lerp(0.1, 1, scale * scale));
    kernel.push(sample);
  }
  const noise = new Uint8Array(4 * 16);
  for (let index = 0; index < 16; index++) {
    const angle = Math.random() * Math.PI * 2;
    noise.set([Math.round((Math.cos(angle) * 0.5 + 0.5) * 255), Math.round((Math.sin(angle) * 0.5 + 0.5) * 255), 128, 255], index * 4);
  }
  const noiseTexture = new T.DataTexture(noise, 4, 4, T.RGBAFormat);
  noiseTexture.wrapS = noiseTexture.wrapT = T.RepeatWrapping;
  noiseTexture.needsUpdate = true;

  const vertexShader = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const occlusion = new T.ShaderMaterial({
    defines: { KERNEL_SIZE: settings.samples },
    uniforms: {
      tNormal: { value: geometryTarget.texture }, tDepth: { value: depthTexture }, tNoise: { value: noiseTexture },
      kernel: { value: kernel }, resolution: { value: new T.Vector2() },
      cameraNear: { value: 0.1 }, cameraFar: { value: 100 },
      projection: { value: new T.Matrix4() }, inverseProjection: { value: new T.Matrix4() },
      radius: { value: settings.radius }, near: { value: settings.near }, far: { value: settings.far },
    },
    vertexShader,
    fragmentShader: `
      #include <packing>
      uniform sampler2D tNormal; uniform sampler2D tDepth; uniform sampler2D tNoise;
      uniform vec3 kernel[KERNEL_SIZE]; uniform vec2 resolution;
      uniform float cameraNear; uniform float cameraFar; uniform mat4 projection; uniform mat4 inverseProjection;
      uniform float radius; uniform float near; uniform float far;
      varying vec2 vUv;
      vec3 viewPosition(vec2 uv, float depth) {
        vec4 clip = vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
        vec4 view = inverseProjection * clip;
        return view.xyz / view.w;
      }
      void main() {
        float depth = texture2D(tDepth, vUv).x;
        if (depth >= 0.9999) { gl_FragColor = vec4(1.0); return; }
        vec3 normal = unpackRGBToNormal(texture2D(tNormal, vUv).xyz);
        vec3 origin = viewPosition(vUv, depth) + normal * radius * 0.08;
        vec3 random = vec3(texture2D(tNoise, vUv * resolution / 4.0).xy * 2.0 - 1.0, 0.0);
        vec3 tangent = normalize(random - normal * dot(random, normal));
        mat3 basis = mat3(tangent, cross(normal, tangent), normal);
        float hidden = 0.0;
        for (int index = 0; index < KERNEL_SIZE; index++) {
          vec3 point = origin + basis * kernel[index] * radius;
          vec4 projected = projection * vec4(point, 1.0);
          vec2 uv = projected.xy / projected.w * 0.5 + 0.5;
          float scene = texture2D(tDepth, uv).x;
          float probe = projected.z / projected.w * 0.5 + 0.5;
          float delta = probe - scene;
          hidden += step(near, delta) * (1.0 - smoothstep(far * 0.5, far, delta));
        }
        gl_FragColor = vec4(vec3(1.0 - hidden / float(KERNEL_SIZE)), 1.0);
      }`,
  });
  const blur = new T.ShaderMaterial({
    uniforms: { tSource: { value: occlusionTarget.texture }, tDepth: { value: depthTexture }, texel: { value: new T.Vector2() } },
    vertexShader,
    fragmentShader: `
      uniform sampler2D tSource; uniform sampler2D tDepth; uniform vec2 texel; varying vec2 vUv;
      void main() {
        float centre = texture2D(tDepth, vUv).x;
        // At grazing angles all half-pixel neighbours may fail the depth test.
        // Keep the centre sample so an isolated pixel cannot resolve to black.
        float total = texture2D(tSource, vUv).x; float weight = 1.0;
        for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) {
          vec2 uv = vUv + (vec2(float(x), float(y)) + 0.5) * texel;
          float similar = 1.0 - smoothstep(0.0004, 0.0016, abs(texture2D(tDepth, uv).x - centre));
          total += texture2D(tSource, uv).x * similar; weight += similar;
        }
        gl_FragColor = vec4(vec3(total / weight), 1.0);
      }`,
  });
  const composite = new T.ShaderMaterial({
    uniforms: { tSource: { value: blurTarget.texture }, strength: { value: settings.strength } },
    vertexShader,
    fragmentShader: `
      uniform sampler2D tSource; uniform float strength; varying vec2 vUv;
      void main() { gl_FragColor = vec4(vec3(mix(1.0, texture2D(tSource, vUv).x, strength)), 1.0); }`,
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
      occlusion.uniforms.cameraNear.value = camera.near;
      occlusion.uniforms.cameraFar.value = camera.far;
      occlusion.uniforms.projection.value.copy(camera.projectionMatrix);
      occlusion.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);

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
