import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Shared by every 3D scene: textures painted in code, the camera lens, and reflections. */
export function paintTexture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Smudges and fine scratches: what makes metal look handled instead of computer-made. */
export const wear = () => paintTexture(512, 512, (c) => {
  c.fillStyle = 'rgb(150,150,150)';
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 130; i += 1) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 20 + Math.random() * 90;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const v = Math.random() < 0.5 ? 60 : 235;
    g.addColorStop(0, `rgba(${v},${v},${v},.16)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
  }
  for (let i = 0; i < 260; i += 1) {
    const v = Math.random() < 0.5 ? 90 : 220;
    c.strokeStyle = `rgba(${v},${v},${v},.25)`;
    c.lineWidth = Math.random() * 1.2;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (Math.random() - 0.5) * 70, y + (Math.random() - 0.5) * 24);
    c.stroke();
  }
}, false);

export const nightCity = () => paintTexture(1024, 512, (c) => {
  const sky = c.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#071027'); sky.addColorStop(0.6, '#1a2c57'); sky.addColorStop(1, '#40508a');
  c.fillStyle = sky;
  c.fillRect(0, 0, 1024, 512);
  const moon = c.createRadialGradient(690, 130, 26, 690, 130, 190);
  moon.addColorStop(0, 'rgba(225,238,255,1)'); moon.addColorStop(0.1, 'rgba(170,200,255,.5)'); moon.addColorStop(1, 'rgba(120,160,255,0)');
  c.fillStyle = moon;
  c.fillRect(0, 0, 1024, 512);
  for (let layer = 0; layer < 3; layer += 1) {
    for (let x = -20; x < 1024; x += 34 + Math.random() * 34) {
      const h = 70 + Math.random() * 170 - layer * 30;
      const w = 30 + Math.random() * 34;
      c.fillStyle = ['#152145', '#0e1836', '#080f25'][layer];
      c.fillRect(x, 512 - h, w, h);
      for (let wy = 512 - h + 8; wy < 505; wy += 11) for (let wx = x + 5; wx < x + w - 6; wx += 9) {
        if (Math.random() < 0.2) { c.fillStyle = Math.random() < 0.7 ? '#ffca7a' : '#a8d4ff'; c.fillRect(wx, wy, 4, 5); }
      }
    }
  }
});

export const softDot = () => paintTexture(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
});

/** Lens and grade: ACES tone curve, speed blur, colour fringing, vignette and grain. */
export const FinalShader = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, fade: { value: 1 }, exposure: { value: 1.12 }, time: { value: 0 }, rush: { value: 0 }, hit: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time, rush, hit, fade, exposure; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - vec2(.5, .47);
      float edge = dot(d, d);
      vec3 col = vec3(0.);
      float jitter = hash(vUv * 900. + time) * .24;
      for (int i = 0; i < 4; i++) {
        float k = (float(i) / 4. + jitter) * rush * edge * .27;
        float ca = (.0018 + rush * .001 + hit * .01) * edge * 4.;
        vec2 p = vUv - d * k;
        col += vec3(texture2D(tDiffuse, p - d * ca).r, texture2D(tDiffuse, p).g, texture2D(tDiffuse, p + d * ca).b);
      }
      col /= 4.;
      col += hit * vec3(.55, .07, .03) * (.25 + edge * 2.);
      col = aces(col * exposure);
      col = pow(col, vec3(1. / 2.2));
      col = mix(col, col * col * (3. - 2. * col), .28);
      col *= mix(vec3(.93, 1., 1.09), vec3(1.05, 1., .95), smoothstep(.1, .8, dot(col, vec3(.33))));
      col *= 1. - smoothstep(.16, .62, edge) * .62;
      col += (hash(vUv * 1200. + fract(time) * 17.) - .5) * .028;
      gl_FragColor = vec4(col * fade, 1.);
    }`,
};


/** Which quality step to start on: 2 for dedicated graphics, 1 for built-in graphics. */
export function startQuality(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext();
  const chip = String(gl.getExtension('WEBGL_debug_renderer_info') ? gl.getParameter(0x9246) : '');
  return /nvidia|geforce|radeon (rx|pro)|apple m/i.test(chip) ? 2 : 1;
}

/** Reflections on metal and glass come from a small set of light panels. */
export function studioLight(renderer: THREE.WebGLRenderer, panels: Array<{ color: [number, number, number]; size: [number, number, number]; at: [number, number, number] }>, ambient: number) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(ambient);
  for (const { color, size, at } of panels) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color) }));
    m.position.set(...at);
    studio.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(studio, 0.03);
  pmrem.dispose();
  return texture;
}

/** Height map to normal map, so flat walls catch the light like cut stone. */
export function reliefFrom(height: HTMLCanvasElement, strength: number) {
  const { width: w, height: h } = height;
  const src = height.getContext('2d')!.getImageData(0, 0, w, h).data;
  const at = (x: number, y: number) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  const texture = paintTexture(w, h, (c) => {
    const image = c.createImageData(w, h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      image.data.set([(dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * w + x) * 4);
    }
    c.putImageData(image, 0, 0);
  }, false);
  return texture;
}

/** Coursed stone: colour and relief, four metres to a tile. */
export function stoneMaps() {
  const size = 512;
  const rows = 8;
  const blocks: Array<[number, number, number, number, number]> = [];
  for (let r = 0; r < rows; r += 1) {
    const h = size / rows;
    const count = 4;
    const shift = r % 2 ? size / count / 2 : 0;
    for (let i = -1; i <= count; i += 1) blocks.push([i * (size / count) + shift, r * h, size / count, h, Math.random()]);
  }
  // Blocks that cross the edge need the same tone on both sides.
  blocks.forEach((b) => { if (b[0] < 0) { const twin = blocks.find((o) => o[1] === b[1] && Math.abs(o[0] - b[0] - size) < 1); if (twin) b[4] = twin[4]; } });
  const speck = (c: CanvasRenderingContext2D, n: number, a: number) => { for (let i = 0; i < n; i += 1) { const v = Math.random() < 0.5 ? 0 : 255; c.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`; const s = 1 + Math.random() * 3; c.fillRect(Math.random() * size, Math.random() * size, s, s); } };
  const height = document.createElement('canvas');
  height.width = height.height = size;
  const c = height.getContext('2d')!;
  c.fillStyle = '#333'; c.fillRect(0, 0, size, size);
  blocks.forEach(([x, y, w, h, t]) => { const v = 175 + t * 50; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x + 2.5, y + 2.5, w - 5, h - 5); });
  speck(c, 9000, 0.16);
  const map = paintTexture(size, size, (k) => {
    k.fillStyle = '#5d564c'; k.fillRect(0, 0, size, size);
    blocks.forEach(([x, y, w, h, t]) => { k.fillStyle = `hsl(${34 + t * 8} ${13 + t * 7}% ${56 + t * 13}%)`; k.fillRect(x + 2, y + 2, w - 4, h - 4); });
    for (let i = 0; i < 40; i += 1) { const x = Math.random() * size; const g = k.createLinearGradient(0, 0, 0, size); g.addColorStop(0, 'rgba(40,34,28,.16)'); g.addColorStop(1, 'rgba(40,34,28,0)'); k.fillStyle = g; k.fillRect(x, 0, 2 + Math.random() * 14, size); }
    speck(k, 7000, 0.1);
  });
  return { map, normalMap: reliefFrom(height, 2.2) };
}

const GroundShader = {
  vertexShader: 'uniform mat4 mirror; varying vec4 vMirror; varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; vMirror = mirror * w; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `
    uniform sampler2D tMirror; uniform vec3 fog, tint, glow; uniform vec4 look; uniform vec4 pools[12];
    varying vec4 vMirror; varying vec3 vWorld;
    // look: slab size, wetness, fog start, fog end
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 45758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 p = vWorld.xz;
      vec3 toEye = cameraPosition - vWorld;
      float dist = length(toEye);
      float row = floor(p.y / look.x);
      vec2 q = vec2(p.x / look.x + mod(row, 2.) * .5, p.y / look.x);
      vec2 g = abs(fract(q) - .5);
      float near = 1. - smoothstep(look.x * 14., look.x * 42., dist);
      float joint = smoothstep(.478, .492, max(g.x, g.y)) * near;
      float stone = hash(floor(q) + 3.);
      float wet = smoothstep(.62 - look.y * .4, .8 - look.y * .3, noise(p * .16) * .65 + noise(p * .7) * .35);
      vec3 base = tint * (.62 + stone * .5) * (.75 + noise(p * 7.) * .5) * mix(1., .55, wet);
      base *= 1. - joint * .75;
      float rough = mix(.75, .05, wet) + noise(p * 5.) * .1;
      vec2 bump = (vec2(noise(p * 3.1), noise(p * 3.1 + 31.)) - .5) * mix(.012, .0025, wet) + joint * .004;
      vec2 uv = vMirror.xy / vMirror.w + bump;
      vec3 img = vec3(0.);
      for (int i = 0; i < 7; i++) {
        float k = (float(i) - 3.) / 3.;
        img += texture2D(tMirror, uv + vec2(k * .008, k * .07) * rough).rgb * (1. - abs(k) * .5);
      }
      img /= 5.;
      float facing = clamp(toEye.y / dist, 0., 1.);
      float shine = mix(.07, .92, pow(1. - facing, 3.)) * mix(.45, 1.1, wet) * (1. - joint * .6) * (.45 + look.y * .55);
      vec3 lit = vec3(.035, .055, .1);
      for (int i = 0; i < 12; i++) { float d = length(p - pools[i].xy); lit += glow * pools[i].w / (1. + d * d / (pools[i].z * pools[i].z)) * exp(-d / (pools[i].z * 4.)); }
      vec3 col = base * lit + img * shine;
      gl_FragColor = vec4(mix(col, fog, smoothstep(look.z, look.w, dist)), 1.);
    }`,
};

/** Ground at y = 0 that shows a true mirror image of the scene, broken up by slabs and puddles. */
export function createGround(size: [number, number], options: { fog: THREE.Color; tint: number; glow: [number, number, number]; slab: number; wet: number; fogRange: [number, number] }) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const pools = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 1, 0));
  const material = new THREE.ShaderMaterial({
    ...GroundShader,
    uniforms: {
      tMirror: { value: target.texture }, mirror: { value: new THREE.Matrix4() }, fog: { value: options.fog }, tint: { value: new THREE.Color(options.tint) },
      glow: { value: new THREE.Vector3(...options.glow) }, look: { value: new THREE.Vector4(options.slab, options.wet, ...options.fogRange) }, pools: { value: pools },
    },
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size).rotateX(-Math.PI / 2), material);
  const eye = new THREE.PerspectiveCamera();
  const look = new THREE.Vector3();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  return {
    mesh,
    pools,
    resize(w: number, h: number) { target.setSize(Math.max(2, Math.round(w)), Math.max(2, Math.round(h))); },
    render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, hide: THREE.Object3D[] = []) {
      camera.getWorldDirection(look).add(camera.position);
      eye.position.set(camera.position.x, -camera.position.y, camera.position.z);
      eye.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      eye.up.y *= -1;
      eye.lookAt(look.x, -look.y, look.z);
      eye.updateMatrixWorld();
      eye.projectionMatrix.copy(camera.projectionMatrix);
      eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      material.uniforms.mirror.value.copy(bias).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      const was = hide.map((o) => o.visible);
      hide.forEach((o) => { o.visible = false; });
      mesh.visible = false;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, eye);
      renderer.setRenderTarget(null);
      mesh.visible = true;
      hide.forEach((o, i) => { o.visible = was[i]; });
    },
    dispose() { target.dispose(); material.dispose(); mesh.geometry.dispose(); },
  };
}

/** Film pipeline: glow, then the lens. Renders at a pixel count the graphics chip can fill. */
export function createPipeline(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, glow: { strength: number; radius: number; threshold: number }) {
  let quality = startQuality(renderer);
  renderer.toneMapping = THREE.NoToneMapping;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality === 2 ? 4 : 2 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), glow.strength, glow.radius, glow.threshold);
  const lens = new ShaderPass(FinalShader);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(lens);
  let slow = 0;
  return {
    lens: lens.uniforms as Record<'time' | 'rush' | 'hit' | 'fade' | 'exposure', { value: number }>,
    get quality() { return quality; },
    /** Returns the size of the mirror image to use. */
    resize(w: number, h: number): [number, number] {
      const ratio = Math.min(devicePixelRatio, Math.sqrt([380_000, 640_000, 3_200_000][quality] / (w * h)));
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
      const b = quality === 2 ? 0.5 : 0.36;
      bloom.setSize(w * ratio * b, h * ratio * b);
      const m = [0.35, 0.42, 0.6][quality] * ratio;
      return [w * m, h * m];
    },
    render() { composer.render(); },
    /** Feed it frame times; true means quality has just stepped down and sizes need refreshing. */
    tooSlow(ms: number) {
      if (ms < 250) slow = Math.max(0, slow + (ms > 27 ? 1 : -1.5));
      if (slow < 45 || !quality) return false;
      slow = 0;
      quality -= 1;
      return true;
    },
    dispose() { composer.dispose(); bloom.dispose(); },
  };
}

/** Collects geometry and joins it by material, so a whole building takes a few dozen draws. */
export class Batch {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  put(material: THREE.Material, geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0, rz = 0, rx = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    const tile = material.userData.tile as number | undefined;
    if (tile) {
      // Lay the texture out in metres instead of stretching it over each piece.
      const { position, normal, uv } = g.attributes;
      for (let i = 0; i < position.count; i += 1) {
        const flat = Math.abs(normal.getY(i)) > 0.7;
        const side = Math.abs(normal.getX(i)) > 0.7;
        uv.setXY(i, (side ? position.getZ(i) : position.getX(i)) / tile, (flat ? position.getZ(i) : position.getY(i)) / tile);
      }
    }
    const list = this.parts.get(material);
    if (list) list.push(g); else this.parts.set(material, [g]);
  }
  box(m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0) { this.put(m, new THREE.BoxGeometry(w, h, d), x, y, z, ry, rz); }
  into(parent: THREE.Object3D) {
    for (const [material, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list)!, material);
      list.forEach((g) => g.dispose());
      parent.add(mesh);
    }
    this.parts.clear();
  }
}

export function disposeScene(scene: THREE.Scene) {
  scene.traverse((o) => {
    const { geometry, material } = o as THREE.Mesh;
    geometry?.dispose();
    for (const m of Array.isArray(material) ? material : material ? [material] : []) {
      const s = m as THREE.MeshStandardMaterial;
      s.map?.dispose(); s.normalMap?.dispose(); s.emissiveMap?.dispose(); s.alphaMap?.dispose(); s.roughnessMap?.dispose();
      m.dispose();
    }
  });
  scene.environment?.dispose();
}
