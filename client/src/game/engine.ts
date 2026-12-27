import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FinalShader, nightCity, paintTexture, softDot, wear } from '../scene/kit';
import { createRobot, node, part } from '../scene/robot';
import { START_SPEED, TOP_SPEED, type Tally } from './rules';

/**
 * Beat the bell: a night run through the school corridor.
 * Everything is made in code. The runner stays near z = 0 and the corridor moves towards the camera.
 */
export type Move = 'left' | 'right' | 'jump' | 'slide';
export interface Hud extends Tally { speed: number }
export interface Run {
  /** Starts a new run. Before that, the runner plays itself behind the menu. */
  start: () => void;
  move: (move: Move) => void;
  pause: (paused: boolean) => void;
  dispose: () => void;
}
interface Options {
  canvas: HTMLCanvasElement;
  calm: boolean;
  onHud: (hud: Hud) => void;
  onEvent: (event: 'star' | 'close' | 'jump' | 'slide' | 'crash') => void;
  onOver: (result: Tally) => void;
}

const LANE = 2;
const HALF = 3.6;
const CEIL = 4.2;
const BLOCK = 24;
const BLOCKS = 5;
const GRAVITY = 25;

type Kind = 'low' | 'high' | 'full';
interface Row { z: number; lanes: Array<Kind | null>; items: Array<{ mesh: THREE.Group; kind: Kind }>; passed: boolean }
interface Star { x: number; y: number; z: number }

const roomSign = (text: string) => paintTexture(256, 128, (c) => {
  c.fillStyle = '#04111c'; c.fillRect(0, 0, 256, 128);
  c.fillStyle = '#9fe8ff'; c.font = '800 84px "Anybody Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, 128, 70);
});

/** Polished terrazzo: a real mirror image, broken up by tile joints, wear and wet patches. */
const FloorShader = {
  vertexShader: 'uniform mat4 mirror; varying vec4 vMirror; varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; vMirror = mirror * w; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `
    uniform sampler2D tMirror; uniform float scroll, near; uniform vec3 fog; uniform vec4 blobs[10];
    varying vec4 vMirror; varying vec3 vWorld;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.31, 289.17))) * 45758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 p = vec2(vWorld.x, vWorld.z - scroll);
      vec3 toEye = cameraPosition - vWorld;
      float dist = length(toEye);
      float wet = smoothstep(.48, .66, noise(p * .32) * .7 + noise(p * 1.1) * .3);
      vec2 g = abs(fract(p / 1.2) - .5);
      float joint = smoothstep(.488, .496, max(g.x, g.y)) * (1. - smoothstep(16., 34., dist));
      vec2 cell = floor(p * 34.);
      float chip = step(.8, hash(cell)) * (1. - smoothstep(5., 13., dist));
      vec3 base = mix(vec3(.03, .036, .048), vec3(.045, .052, .066), noise(p * 2.6));
      base += chip * vec3(.05, .055, .06) * hash(cell + 7.);
      float rough = mix(.62, .08, wet) + noise(p * 9.) * .12;
      vec2 bump = (vec2(noise(p * 7.), noise(p * 7. + 31.)) - .5) * mix(.006, .0022, wet) + joint * .005;
      vec2 uv = vMirror.xy / vMirror.w + bump;
      vec3 img = vec3(0.);
      for (int i = 0; i < 7; i++) {
        float k = (float(i) - 3.) / 3.;
        img += texture2D(tMirror, uv + vec2(k * .008, k * .075) * rough).rgb * (1. - abs(k) * .5);
      }
      img /= 5.;
      float facing = clamp(toEye.y / dist, 0., 1.);
      float shine = mix(.14, .9, pow(1. - facing, 2.4)) * mix(.72, 1.1, wet) * (1. - joint * .7);
      vec3 col = base * (1. - joint * .75) + img * shine;
      // Light pooling under the ceiling strips and beside the wall lines.
      float pool = exp(-pow(abs(abs(vWorld.x) - 1.25), 2.) * 1.6) * (.6 + .4 * cos((p.y) * .7854));
      col += vec3(.008, .013, .02) * pool + vec3(.0, .03, .046) * exp(-(3.55 - abs(vWorld.x)) * 5.);
      for (int i = 0; i < 10; i++) {
        vec2 q = (vWorld.xz - blobs[i].xy) / max(blobs[i].zw, vec2(.001));
        col *= 1. - .8 * exp(-dot(q, q) * 1.6) * step(.01, blobs[i].z);
      }
      col = mix(col, fog, smoothstep(26., near, dist));
      gl_FragColor = vec4(col, 1.);
    }`,
};

export function createRun({ canvas, calm, onHud, onEvent, onOver }: Options): Run {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping;
  const gl = renderer.getContext();
  const chip = String(gl.getExtension('WEBGL_debug_renderer_info') ? gl.getParameter(0x9246) : '');
  let quality = /nvidia|geforce|radeon (rx|pro)|apple m/i.test(chip) ? 2 : 1;

  const scene = new THREE.Scene();
  const fogColor = new THREE.Color(0x050b16);
  const FOG_FAR = 92;
  scene.background = fogColor;
  scene.fog = new THREE.Fog(fogColor, 26, FOG_FAR);
  const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 140);

  // ---- Reflections come from a small studio of light strips.
  {
    const studio = new THREE.Scene();
    studio.background = new THREE.Color(0x060a12);
    const bar = (color: THREE.Color, w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z);
      studio.add(m);
    };
    for (const x of [-1.5, 1.5]) bar(new THREE.Color(9, 13, 18), 0.35, 0.05, 16, x, 4, 0);
    bar(new THREE.Color(0.5, 2.6, 3.6), 0.05, 0.12, 18, -5, 0.4, 0);
    bar(new THREE.Color(0.5, 2.6, 3.6), 0.05, 0.12, 18, 5, 0.4, 0);
    bar(new THREE.Color(4, 1.6, 0.5), 0.1, 1.8, 1.6, 5, 1.6, -5);
    bar(new THREE.Color(1.2, 1.8, 3.4), 0.1, 2.4, 4, -5, 2, 4);
    bar(new THREE.Color(0.1, 0.14, 0.2), 12, 0.1, 20, 0, -1.2, 0);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(studio, 0.02).texture;
    scene.environmentIntensity = 0.62;
    pmrem.dispose();
  }

  // ---- Materials
  const wearMap = wear();
  const metal = (color: number, roughness: number, metalness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness, metalness, roughnessMap: wearMap });
  const M = {
    locker: metal(0x1b5f86, 0.5, 0.72),
    lockerAlt: metal(0x17496b, 0.55, 0.72),
    steel: metal(0x8d99a8, 0.42),
    dark: metal(0x171d26, 0.55, 0.7),
    wall: new THREE.MeshStandardMaterial({ color: 0x35404f, roughness: 0.82, metalness: 0.05 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0x151b24, roughness: 0.92 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffbf47, roughness: 0.2, metalness: 1, envMapIntensity: 2 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x57331f, roughness: 0.5, metalness: 0.05 }),
    white: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3.4, 4.2) }),
    cyan: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 1.25, 1.9) }),
    amber: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.15, 0.35) }),
    warmGlass: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.72, 0.34) }),
    city: new THREE.MeshBasicMaterial({ map: nightCity(), color: new THREE.Color(1.7, 1.7, 1.9), side: THREE.DoubleSide }),
    signA: new THREE.MeshBasicMaterial({ map: roomSign('6A'), color: new THREE.Color(1.8, 1.8, 1.8) }),
    signB: new THREE.MeshBasicMaterial({ map: roomSign('8B'), color: new THREE.Color(1.8, 1.8, 1.8) }),
    shaft: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.028, 0.05, 0.1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  };
  M.shaft.alphaMap = paintTexture(64, 128, (c) => {
    // Brightest at the window, fading along the beam and towards both edges.
    const along = c.createLinearGradient(0, 0, 64, 0);
    along.addColorStop(0, '#fff'); along.addColorStop(1, '#000');
    c.fillStyle = along; c.fillRect(0, 0, 64, 128);
    const edges = c.createLinearGradient(0, 0, 0, 128);
    edges.addColorStop(0, 'rgba(0,0,0,1)'); edges.addColorStop(0.5, 'rgba(0,0,0,0)'); edges.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = edges; c.fillRect(0, 0, 64, 128);
  }, false);

  // ---- One stretch of corridor, merged by material and repeated.
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (material: THREE.Material, geometry: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rz = 0) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz)).setPosition(x, y, z));
    parts.set(material, [...(parts.get(material) ?? []), g]);
  };
  const cube = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rz = 0) => put(m, new THREE.BoxGeometry(w, h, d), x, y, z, 0, rz);
  const soft = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.03) => put(m, new RoundedBoxGeometry(w, h, d, 1, r), x, y, z);

  cube(M.ceiling, HALF * 2, 0.1, BLOCK, 0, CEIL + 0.05, -BLOCK / 2);
  for (const s of [-1, 1]) {
    const lockerStart = s < 0 ? 0 : 14;
    const x = s * HALF;
    // Lockers, two high, with vents, handles and a kick plate
    for (let i = 0; i < 15; i += 1) {
      const z = -(lockerStart + 0.35 + i * 0.64);
      for (const row of [0, 1]) {
        soft(i % 5 === 2 ? M.lockerAlt : M.locker, 0.5, 1.02, 0.6, x - s * 0.22, 0.68 + row * 1.06, z, 0.025);
        for (let v = 0; v < 3; v += 1) cube(M.dark, 0.012, 0.018, 0.32, x - s * 0.475, 1.03 + row * 1.06 - v * 0.05, z);
        soft(M.steel, 0.035, 0.17, 0.045, x - s * 0.49, 0.62 + row * 1.06, z + 0.2, 0.01);
      }
    }
    cube(M.dark, 0.5, 0.15, 9.8, x - s * 0.22, 0.075, -(lockerStart + 4.85));
    cube(M.dark, 0.56, 0.07, 9.8, x - s * 0.22, 2.3, -(lockerStart + 4.85));
    cube(M.cyan, 0.03, 0.03, 9.6, x - s * 0.5, 2.33, -(lockerStart + 4.85));
    cube(M.wall, 0.1, CEIL - 2.3, 9.8, x, 3.25, -(lockerStart + 4.85));

    // Classroom door with the light left on
    const dz = -12;
    cube(M.wall, 0.1, CEIL, 4.4, x + s * 0.05, CEIL / 2, dz);
    soft(M.dark, 0.16, 2.55, 1.5, x - s * 0.04, 1.27, dz, 0.03);
    soft(M.wood, 0.1, 2.38, 1.26, x - s * 0.1, 1.2, dz, 0.02);
    cube(M.warmGlass, 0.02, 1.0, 0.7, x - s * 0.16, 1.62, dz);
    cube(M.dark, 0.03, 1.0, 0.03, x - s * 0.165, 1.62, dz);
    soft(M.steel, 0.07, 0.04, 0.2, x - s * 0.19, 1.02, dz + 0.45, 0.015);
    put(s < 0 ? M.signA : M.signB, new THREE.PlaneGeometry(0.72, 0.36), x - s * 0.02, 2.95, dz, -s * Math.PI / 2);
    // Noticeboard frames either side
    for (const o of [-1.45, 1.45]) { soft(M.steel, 0.05, 1.0, 0.8, x - s * 0.02, 1.7, dz + o, 0.02); cube(M.dark, 0.02, 0.88, 0.68, x - s * 0.05, 1.7, dz + o); }
  }
  // Left: tall windows over the city, with moonlight falling in
  for (let i = 0; i < 3; i += 1) {
    const z = -(15.7 + i * 3.3);
    const pane = new THREE.PlaneGeometry(2.7, 3.1);
    const uv = pane.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k += 1) uv.setX(k, (i + uv.getX(k)) / 3);
    put(M.city, pane, -HALF - 0.1, 2.1, z, Math.PI / 2);
    for (const o of [-1.42, 1.42]) soft(M.dark, 0.3, 3.5, 0.16, -HALF, 2.1, z + o, 0.02);
    cube(M.dark, 0.1, 0.05, 2.8, -HALF - 0.04, 2.5, z);
    cube(M.dark, 0.1, 3.1, 0.05, -HALF - 0.04, 2.1, z);
    put(M.shaft, new THREE.PlaneGeometry(4.6, 2.4), -1.75, 1.75, z, 0, -0.62);
  }
  cube(M.wall, 0.4, 0.5, 10, -HALF, 0.25, -19);
  cube(M.wall, 0.4, 0.5, 10, -HALF, CEIL - 0.2, -19);
  // Right: trophy cabinet
  cube(M.wall, 0.1, CEIL, 9.9, HALF + 0.05, CEIL / 2, -4.9);
  soft(M.dark, 0.5, 0.55, 7.4, HALF - 0.2, 0.28, -4.8, 0.03);
  soft(M.dark, 0.5, 0.12, 7.4, HALF - 0.2, 2.6, -4.8, 0.03);
  cube(M.amber, 0.05, 0.035, 7.1, HALF - 0.12, 2.52, -4.8);
  cube(M.wood, 0.04, 2, 7.2, HALF - 0.01, 1.55, -4.8);
  cube(M.steel, 0.36, 0.025, 7.1, HALF - 0.2, 1.5, -4.8);
  const cup = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.13, 0.05], [0.035, 0.09], [0.03, 0.2], [0.1, 0.27], [0.15, 0.38], [0.16, 0.5], [0.14, 0.5], [0.1, 0.34], [0, 0.3]].map(([a, b]) => new THREE.Vector2(a, b)), 18);
  for (let i = 0; i < 9; i += 1) {
    const big = 0.85 + (i % 3) * 0.28;
    put(M.gold, cup.clone().scale(big, big, big), HALF - 0.22, i % 2 ? 0.56 : 1.52, -1.7 - i * 0.78);
  }
  for (let i = 0; i <= 5; i += 1) soft(M.steel, 0.03, 2, 0.03, HALF - 0.44, 1.55, -1.12 - i * 1.47, 0.01);
  // Ceiling: portal frames, pipes and light strips
  for (let i = 0; i < 3; i += 1) {
    const z = -4 - i * 8;
    for (const s of [-1, 1]) {
      soft(M.dark, 0.26, CEIL, 0.34, s * (HALF - 0.02), CEIL / 2, z, 0.04);
      cube(M.dark, 1.1, 0.24, 0.34, s * (HALF - 0.5), CEIL - 0.42, z, -s * 0.75);
      cube(M.cyan, 0.02, 2.9, 0.035, s * (HALF - 0.17), 1.7, z);
    }
    soft(M.dark, HALF * 2, 0.26, 0.34, 0, CEIL - 0.1, z, 0.04);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) { soft(M.dark, 0.3, 0.08, 2.9, s * 1.25, CEIL - 0.13, -2 - i * 4, 0.02); cube(M.white, 0.13, 0.02, 2.7, s * 1.25, CEIL - 0.18, -2 - i * 4); }
    put(M.steel, new THREE.CylinderGeometry(0.075, 0.075, BLOCK, 10).rotateX(Math.PI / 2), s * 2.55, CEIL - 0.32, -BLOCK / 2);
    put(M.dark, new THREE.CylinderGeometry(0.045, 0.045, BLOCK, 8).rotateX(Math.PI / 2), s * 2.75, CEIL - 0.36, -BLOCK / 2);
    cube(M.cyan, 0.02, 0.025, BLOCK, s * (HALF - 0.52), 0.03, -BLOCK / 2);
  }
  const corridor = new THREE.Group();
  scene.add(corridor);
  const matrix = new THREE.Matrix4();
  for (const [material, list] of parts) {
    const merged = mergeGeometries(list)!;
    list.forEach((g) => g.dispose());
    const mesh = new THREE.InstancedMesh(merged, material, BLOCKS);
    mesh.frustumCulled = false;
    for (let b = 0; b < BLOCKS; b += 1) mesh.setMatrixAt(b, matrix.makeTranslation(0, 0, BLOCK - b * BLOCK));
    corridor.add(mesh);
  }

  scene.add(new THREE.HemisphereLight(0x9cc8ff, 0x141a26, 0.2));
  const lamps = [0, 1].map(() => {
    const lamp = new THREE.PointLight(0xcfe6ff, 13, 14, 1.7);
    scene.add(lamp);
    return lamp;
  });
  const rim = new THREE.SpotLight(0x8fd8ff, 42, 14, 0.6, 0.8, 1.6);
  const key = new THREE.PointLight(0xffb070, 9, 8, 1.8);
  scene.add(rim, rim.target, key);

  // ---- Floor mirror
  const mirrorTarget = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const mirrorCamera = new THREE.PerspectiveCamera();
  const blobs = Array.from({ length: 10 }, () => new THREE.Vector4());
  const floorMaterial = new THREE.ShaderMaterial({
    ...FloorShader,
    uniforms: { tMirror: { value: mirrorTarget.texture }, mirror: { value: new THREE.Matrix4() }, scroll: { value: 0 }, near: { value: FOG_FAR }, fog: { value: fogColor }, blobs: { value: blobs } },
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 130).rotateX(-Math.PI / 2), floorMaterial);
  floor.position.z = -52;
  scene.add(floor);

  // ---- The runner
  const { robot, hips, waist, bag, head, arms, legs } = createRobot();
  scene.add(robot);

  // Light streaks from the bag's strips
  const TRAIL = 16;
  const taps = [-1, 1].map((s) => node(bag, s * 0.115, 0.02, 0.09));
  const trails = [-1, 1].map(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    const colors = new Float32Array(TRAIL * 6);
    for (let i = 0; i < TRAIL; i += 1) for (const o of [0, 3]) { const f = (1 - i / TRAIL) ** 2 * 0.9; colors.set([0.03 * f, 0.36 * f, 0.6 * f], i * 6 + o); }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const index: number[] = [];
    for (let i = 0; i < TRAIL - 1; i += 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, points: Array.from({ length: TRAIL }, () => new THREE.Vector3(0, 1.2, 0)) };
  });

  // ---- Obstacles
  const hazard = paintTexture(256, 32, (c) => {
    c.fillStyle = '#150a02'; c.fillRect(0, 0, 256, 32);
    c.fillStyle = '#ff9a1f';
    for (let x = -32; x < 256; x += 32) { c.beginPath(); c.moveTo(x, 32); c.lineTo(x + 16, 32); c.lineTo(x + 32, 0); c.lineTo(x + 16, 0); c.fill(); }
  });
  const H = {
    stripe: new THREE.MeshBasicMaterial({ map: hazard, color: new THREE.Color(1.9, 1.9, 1.9) }),
    red: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.5, 0.25) }),
    crate: metal(0x5b6676, 0.42, 0.8),
    orange: metal(0xc9521a, 0.45, 0.35),
  };
  const bar = (g: THREE.Group, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z = 0, r = 0.03) => part(g, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z);
  /** Merge a prop's meshes by material so each costs a handful of draws. */
  const fuse = (g: THREE.Group) => {
    const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const child of [...g.children] as THREE.Mesh[]) {
      child.updateMatrix();
      const geo = (child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()).applyMatrix4(child.matrix);
      by.set(child.material as THREE.Material, [...(by.get(child.material as THREE.Material) ?? []), geo]);
      child.geometry.dispose();
      g.remove(child);
    }
    for (const [m, list] of by) g.add(new THREE.Mesh(mergeGeometries(list)!, m));
    return g;
  };
  const makeLow = () => {
    const g = new THREE.Group();
    for (const s of [-1, 1]) { bar(g, 0.1, 0.82, 0.12, H.crate, s * 0.82, 0.41); bar(g, 0.3, 0.05, 0.5, M.dark, s * 0.82, 0.03); bar(g, 0.06, 0.05, 0.06, H.red, s * 0.82, 0.85, 0, 0.01); }
    bar(g, 1.6, 0.2, 0.06, H.stripe, 0, 0.66, 0, 0.01);
    bar(g, 1.6, 0.2, 0.06, H.stripe, 0, 0.3, 0, 0.01);
    return fuse(g);
  };
  const makeHigh = () => {
    const g = new THREE.Group();
    bar(g, 1.94, 1.0, 0.24, M.dark, 0, 2.05, 0, 0.04);
    bar(g, 1.7, 0.6, 0.04, H.crate, 0, 2.12, 0.12, 0.02);
    for (let i = 0; i < 4; i += 1) bar(g, 1.55, 0.03, 0.03, M.dark, 0, 1.92 + i * 0.13, 0.15, 0.01);
    bar(g, 1.94, 0.16, 0.26, H.stripe, 0, 1.5, 0, 0.01);
    bar(g, 1.86, 0.035, 0.05, H.red, 0, 1.4, 0, 0.01);
    for (const s of [-1, 1]) bar(g, 0.09, 1.75, 0.1, H.crate, s * 0.85, 3.4);
    return fuse(g);
  };
  const makeFull = (variant: number) => {
    const g = new THREE.Group();
    if (variant === 0) {
      // Cleaning machine, parked in the wrong place
      bar(g, 1.35, 0.75, 1.2, H.orange, 0, 0.55, 0, 0.13);
      bar(g, 1.2, 0.5, 0.8, M.dark, 0, 1.12, -0.12, 0.12);
      bar(g, 1.45, 0.16, 1.35, M.dark, 0, 0.14, 0, 0.06);
      bar(g, 1.0, 0.05, 0.03, M.white, 0, 0.62, 0.61, 0.01);
      bar(g, 0.12, 0.5, 0.12, H.crate, 0, 1.6, -0.12);
      part(g, new THREE.CylinderGeometry(0.1, 0.12, 0.16, 18), H.red, 0, 1.92, -0.12);
      for (const s of [-1, 1]) part(g, new THREE.CylinderGeometry(0.2, 0.2, 0.14, 20).rotateZ(Math.PI / 2), M.dark, s * 0.68, 0.2, 0.3);
    } else {
      // Stacked flight cases
      bar(g, 1.5, 0.8, 1.05, H.crate, 0, 0.45, 0, 0.05);
      bar(g, 1.3, 0.68, 0.95, M.locker, 0.05, 1.2, 0, 0.05);
      bar(g, 0.85, 0.42, 0.8, H.crate, -0.12, 1.76, 0, 0.05);
      for (const y of [0.45, 1.2]) { bar(g, 1.52, 0.05, 0.03, M.dark, 0, y, 0.53, 0.01); for (const s of [-1, 1]) bar(g, 0.14, 0.11, 0.04, M.steel, s * 0.45, y, 0.54, 0.01); }
      bar(g, 1.42, 0.04, 0.03, H.red, 0, 0.1, 0.52, 0.01);
      for (const s of [-1, 1]) for (const y of [0.09, 0.82]) bar(g, 0.1, 0.1, 0.1, M.steel, s * 0.72, y, 0.49, 0.02);
    }
    return fuse(g);
  };
  const pools: Record<Kind, THREE.Group[]> = {
    low: Array.from({ length: 12 }, makeLow),
    high: Array.from({ length: 12 }, makeHigh),
    full: Array.from({ length: 12 }, (_, i) => makeFull(i % 2)),
  };
  Object.values(pools).flat().forEach((g) => { g.visible = false; scene.add(g); });

  // ---- Stars and particles
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) { const a = (i * Math.PI) / 5; const r = i % 2 ? 0.125 : 0.27; starShape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  starShape.closePath();
  const starMaterial = new THREE.MeshStandardMaterial({ color: 0xffc23a, emissive: 0xff8a00, emissiveIntensity: 0.75, metalness: 1, roughness: 0.18, envMapIntensity: 2 });
  const starMesh = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(starShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.04, bevelSegments: 2 }).center(), starMaterial, 60);
  starMesh.frustumCulled = false;
  scene.add(starMesh);

  const dotMap = softDot();
  const particles = (count: number, size: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ map: dotMap, size, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    p.frustumCulled = false;
    scene.add(p);
    return { position: g.attributes.position as THREE.BufferAttribute, color: g.attributes.color as THREE.BufferAttribute, points: p };
  };
  const DUST = 170;
  const dust = particles(DUST, 0.05);
  for (let i = 0; i < DUST; i += 1) {
    dust.position.setXYZ(i, (Math.random() - 0.5) * 7, Math.random() * 4, -Math.random() * 40 + 5);
    const v = 0.15 + Math.random() * 0.5;
    dust.color.setXYZ(i, v * 0.7, v * 0.9, v * 1.2);
  }
  const SPARKS = 220;
  const sparks = particles(SPARKS, 0.11);
  const sparkState = Array.from({ length: SPARKS }, () => ({ v: new THREE.Vector3(), life: 0, max: 1, color: new THREE.Color() }));
  let sparkNext = 0;
  const burst = (x: number, y: number, z: number, count: number, force: number, color: THREE.Color, life: number) => {
    for (let i = 0; i < count; i += 1) {
      const s = sparkState[sparkNext];
      sparks.position.setXYZ(sparkNext, x, y, z);
      s.v.set(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() - 0.5).normalize().multiplyScalar(force * (0.3 + Math.random()));
      s.max = s.life = life * (0.5 + Math.random() * 0.7);
      s.color.copy(color);
      sparkNext = (sparkNext + 1) % SPARKS;
    }
  };
  const STAR_SPARK = new THREE.Color(3, 1.6, 0.35);
  const HIT_SPARK = new THREE.Color(5, 1.6, 0.4);
  const CLOSE_SPARK = new THREE.Color(0.4, 2.4, 3.4);

  // ---- Image pipeline
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality === 2 ? 4 : 2 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.36, 0.55, 1.25);
  composer.addPass(bloom);
  const lens = new ShaderPass(FinalShader);
  composer.addPass(lens);

  // ---- Run state
  let mode: 'demo' | 'play' | 'crash' = 'demo';
  let paused = false;
  let speed = START_SPEED;
  let travelled = 0;
  let sinceStart = 0;
  let tally: Tally = { distance: 0, stars: 0, close: 0 };
  let lane = 0;
  let laneChangedAt = -9;
  let leftLane = 0;
  let px = 0;
  let py = 0;
  let vy = 0;
  let slide = 0;
  let queued: Move | null = null;
  let phase = 0;
  let nextRow = 40;
  let rows: Row[] = [];
  let stars: Star[] = [];
  let crashTime = 0;
  let shake = 0;
  let clock = 0;
  let menu = 1;
  let aside = 1;
  const pose = { air: 0, slide: 0, fall: 0 };

  const release = (row: Row) => row.items.forEach(({ mesh, kind }) => { mesh.visible = false; pools[kind].push(mesh); });
  function reset(next: 'demo' | 'play') {
    rows.forEach(release);
    rows = [];
    stars = [];
    mode = next;
    speed = START_SPEED;
    sinceStart = 0;
    tally = { distance: 0, stars: 0, close: 0 };
    lane = 0; px = 0; py = 0; vy = 0; slide = 0; queued = null; crashTime = 0;
    laneChangedAt = -9;
    nextRow = 34;
    pose.fall = 0;
  }

  function spawnRow(z: number) {
    const heat = Math.min(1, sinceStart / 70);
    const roll = Math.random();
    const lanes: Array<Kind | null> = [null, null, null];
    const at = Math.floor(Math.random() * 3);
    const pass = (): Kind => (Math.random() < 0.55 ? 'low' : 'high');
    if (roll < 0.32) lanes[at] = 'full';
    else if (roll < 0.62) { lanes.fill('full'); lanes[at] = Math.random() < 0.25 + heat * 0.45 ? pass() : null; }
    else if (roll < 0.8) lanes.fill(pass());
    else { lanes[at] = 'full'; lanes[(at + 1) % 3] = pass(); }
    const row: Row = { z, lanes, items: [], passed: false };
    lanes.forEach((kind, i) => {
      const mesh = kind && pools[kind].pop();
      if (!kind || !mesh) { row.lanes[i] = null; return; }
      mesh.position.set((i - 1) * LANE, 0, z);
      mesh.rotation.y = kind === 'full' ? (Math.random() - 0.5) * 0.3 : 0;
      mesh.visible = true;
      row.items.push({ mesh, kind });
    });
    rows.push(row);
    // Stars mark a way through.
    if (Math.random() < 0.72) {
      const open = [0, 1, 2].filter((i) => row.lanes[i] !== 'full');
      const l = open[Math.floor(Math.random() * open.length)];
      const over = row.lanes[l] === 'low';
      for (let i = 0; i < 5 && stars.length < 60; i += 1) {
        const o = (i - 2) * 1.7;
        stars.push({ x: (l - 1) * LANE, y: over ? 0.9 + Math.max(0, 1.15 - (o * o) / 9) : row.lanes[l] === 'high' ? 0.55 : 0.95, z: z + o });
      }
    }
  }

  function act(move: Move) {
    if (mode === 'crash') return;
    if (move === 'left' || move === 'right') {
      const to = THREE.MathUtils.clamp(lane + (move === 'left' ? -1 : 1), -1, 1);
      if (to !== lane) { leftLane = lane; lane = to; laneChangedAt = clock; }
    } else if (move === 'jump') {
      if (py <= 0.01) { vy = 8.7; slide = 0; if (mode === 'play') onEvent('jump'); } else queued = 'jump';
    } else if (py > 0.01) { vy = -14; queued = 'slide'; } else { slide = 0.68; if (mode === 'play') onEvent('slide'); }
  }

  /** Plays behind the menu. */
  function autopilot() {
    const row = rows.find((r) => r.z < 0.4);
    if (!row) return;
    const open = [0, 1, 2].filter((i) => row.lanes[i] !== 'full').sort((a, b) => Math.abs(a - 1 - lane) - Math.abs(b - 1 - lane));
    if (-row.z < speed * 0.9 && !open.includes(lane + 1)) act(open[0] - 1 < lane ? 'left' : 'right');
    const kind = row.lanes[lane + 1];
    if (kind === 'low' && py === 0 && -row.z < speed * 0.32) act('jump');
    if (kind === 'high' && slide <= 0 && -row.z < speed * 0.3) act('slide');
  }

  function crash() {
    mode = 'crash';
    crashTime = 0;
    shake = 1;
    burst(px, py + 1, -0.4, 120, 7, HIT_SPARK, 0.9);
    onEvent('crash');
  }

  function simulate(dt: number) {
    clock += dt;
    if (mode === 'demo') autopilot();
    if (mode === 'crash') speed = THREE.MathUtils.damp(speed, 0, 5, dt);
    else { sinceStart += dt; speed = mode === 'demo' ? 14 : START_SPEED + (TOP_SPEED - START_SPEED) * (1 - Math.exp(-sinceStart / 60)); }
    const step = speed * dt;
    travelled += step;
    if (mode === 'play') tally.distance += step;

    // Runner
    px = THREE.MathUtils.damp(px, lane * LANE, 13, dt);
    if (py > 0 || vy > 0) {
      vy -= GRAVITY * dt;
      py += vy * dt;
      if (py <= 0) {
        py = 0; vy = 0;
        burst(px, 0.05, 0.1, 6, 1.4, CLOSE_SPARK, 0.3);
        if (queued) { const q = queued; queued = null; act(q); }
      }
    }
    slide = Math.max(0, slide - dt);
    phase += step * 1.02;

    // World
    nextRow -= step;
    if (nextRow <= 0) {
      const gap = speed * (1.32 - 0.28 * Math.min(1, sinceStart / 80)) + 2 + Math.random() * 6;
      spawnRow(-78);
      nextRow = gap;
    }
    for (const row of rows) {
      row.z += step;
      // After a crash, nothing may drift in front of the camera.
      row.items.forEach(({ mesh }) => { mesh.position.z = row.z; mesh.visible = mode !== 'crash' || row.z < 1.2; });
      if (mode === 'play') {
        if (Math.abs(row.z) < 0.5 + step * 0.5) {
          const hit = row.lanes.some((kind, i) => kind && Math.abs(px - (i - 1) * LANE) < 1.05
            && (kind === 'full' ? py < 1.7 : kind === 'low' ? py < 0.62 : slide <= 0 || py > 0.35));
          if (hit) { crash(); break; }
        } else if (!row.passed && row.z > 0.5) {
          row.passed = true;
          // Slipping out of a blocked lane at the last moment
          if (clock - laneChangedAt < 0.42 && row.lanes[leftLane + 1] === 'full') {
            tally.close += 1;
            burst(px, 1, 0, 24, 4, CLOSE_SPARK, 0.5);
            onEvent('close');
          }
        }
      }
    }
    rows = rows.filter((row) => { if (row.z > 9) { release(row); return false; } return true; });
    stars = stars.filter((s) => {
      s.z += step;
      if (mode !== 'crash' && Math.abs(s.z) < 0.6 + step && Math.abs(s.x - px) < 0.85 && Math.abs(s.y - (py + (slide > 0 ? 0.5 : 0.95))) < 0.85) {
        burst(s.x, s.y, 0, 14, 3.4, STAR_SPARK, 0.45);
        if (mode === 'play') { tally.stars += 1; onEvent('star'); }
        return false;
      }
      return s.z < (mode === 'crash' ? 1.2 : 7);
    });
  }

  function animate(dt: number, real: number) {
    const offset = travelled % BLOCK;
    corridor.position.z = offset;
    floorMaterial.uniforms.scroll.value = travelled % 1200;
    lamps.forEach((lamp, i) => {
      const z = -6 - i * 12 + (travelled % 12);
      lamp.position.set(0, 3.7, z);
      // Fade at the ends so the hand-over is never seen.
      lamp.intensity = 17 * THREE.MathUtils.smoothstep(6 - z, 0, 6) * THREE.MathUtils.smoothstep(z + 18, 0, 6);
    });

    // Pose
    const airborne = py > 0.02 ? 1 : 0;
    pose.air = THREE.MathUtils.damp(pose.air, airborne, 14, dt);
    pose.slide = THREE.MathUtils.damp(pose.slide, slide > 0 ? 1 : 0, 16, dt);
    if (mode === 'crash') pose.fall = THREE.MathUtils.damp(pose.fall, 1, 5, dt);
    const { air, slide: low, fall } = pose;
    const ground = (1 - air) * (1 - low) * (1 - fall);
    const stride = THREE.MathUtils.lerp(0.85, 1.12, (speed - START_SPEED) / (TOP_SPEED - START_SPEED));
    const bob = Math.abs(Math.sin(phase)) * 0.085 * ground;
    robot.position.set(px, py + bob - low * 0.52 + fall * 0.13, -fall * 0.5);
    robot.rotation.set(low * 1.02 - fall * 1.42, 0, (px - lane * LANE) * 0.17);
    robot.rotation.y = (px - lane * LANE) * -0.22;
    hips.rotation.y = Math.sin(phase) * 0.14 * ground;
    waist.rotation.set(-0.24 * ground - 0.12 * air - 0.55 * low, -Math.sin(phase) * 0.3 * ground, 0);
    head.rotation.set(0.17 * ground - low * 0.42, Math.sin(phase) * 0.12 * ground, 0);
    legs.forEach(({ hip, knee, foot, s }) => {
      const p = phase + (s > 0 ? Math.PI : 0);
      const run = { hip: 0.28 + Math.sin(p) * stride, knee: -(0.32 + Math.max(0, Math.cos(p + 0.45)) * 1.6), foot: -0.1 + Math.max(0, Math.sin(p)) * 0.35 };
      const jump = s > 0 ? { hip: 1.25, knee: -1.75, foot: -0.3 } : { hip: -0.35, knee: -0.8, foot: -0.7 };
      const down = s > 0 ? { hip: 0.62, knee: -0.2, foot: 0.2 } : { hip: 0.95, knee: -1.2, foot: 0.1 };
      const mix = (k: 'hip' | 'knee' | 'foot') => run[k] * ground + jump[k] * air * (1 - low) + down[k] * low + (k === 'knee' ? -0.9 : 0.3) * fall;
      hip.rotation.x = mix('hip'); knee.rotation.x = mix('knee'); foot.rotation.x = mix('foot');
    });
    arms.forEach(({ shoulder, elbow, s }) => {
      const p = phase + (s > 0 ? 0 : Math.PI);
      shoulder.rotation.set((Math.sin(p) * 0.95 - 0.12) * ground + (s > 0 ? -0.9 : 1.5) * air - 0.7 * low + 2.5 * fall, 0, s * (0.1 + air * 0.55 + low * 0.5 + fall * 0.5));
      elbow.rotation.x = (1.5 + Math.sin(p) * 0.35) * ground + 0.8 * air + 0.5 * low + 0.7 * fall;
    });
    robot.updateMatrixWorld(true);

    trails.forEach(({ mesh, points }, i) => {
      points.forEach((p) => { p.z += speed * dt * 0.4; });
      const tip = points.pop()!;
      taps[i].getWorldPosition(tip);
      points.unshift(tip);
      const position = mesh.geometry.attributes.position as THREE.BufferAttribute;
      points.forEach((p, k) => { const w = 0.1 * (1 - k / TRAIL); position.setXYZ(k * 2, p.x, p.y - w, p.z); position.setXYZ(k * 2 + 1, p.x, p.y + w, p.z); });
      position.needsUpdate = true;
      mesh.visible = mode !== 'crash';
    });

    // Stars
    stars.forEach((s, i) => {
      matrix.makeRotationY(clock * 3 + s.z * 0.25).setPosition(s.x, s.y + Math.sin(clock * 4 + s.z) * 0.05, s.z);
      starMesh.setMatrixAt(i, matrix);
    });
    starMesh.count = stars.length;
    starMesh.instanceMatrix.needsUpdate = true;

    // Air
    for (let i = 0; i < DUST; i += 1) {
      let z = dust.position.getZ(i) + speed * dt * 0.9;
      if (z > 6) z -= 44;
      dust.position.setZ(i, z);
      dust.position.setY(i, (dust.position.getY(i) + dt * 0.05) % 4);
    }
    dust.position.needsUpdate = true;
    sparkState.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.y -= 7 * dt;
        const y = sparks.position.getY(i) + s.v.y * dt;
        if (y < 0.03) { s.v.y *= -0.45; s.v.x *= 0.7; }
        sparks.position.setXYZ(i, sparks.position.getX(i) + s.v.x * dt, Math.max(0.03, y), sparks.position.getZ(i) + (s.v.z + speed * 0.35) * dt);
      }
      const f = Math.max(0, s.life / s.max) ** 1.5;
      sparks.color.setXYZ(i, s.color.r * f, s.color.g * f, s.color.b * f);
    });
    sparks.position.needsUpdate = sparks.color.needsUpdate = true;

    // Contact shadows
    blobs.forEach((b) => b.set(0, 0, 0, 0));
    blobs[0].set(px, 0.05, 0.42 + py * 0.25, 0.55 + low * 0.5);
    let n = 1;
    for (const row of rows) for (const { mesh, kind } of row.items) if (kind !== 'high' && n < 10 && row.z > -45) blobs[n++].set(mesh.position.x, row.z, kind === 'full' ? 1.05 : 0.9, kind === 'full' ? 0.95 : 0.35);

    // Lights that follow the runner
    rim.position.set(px * 0.5 + 1.6, 3.6, -4.5);
    rim.target.position.set(px, 1.1, 0);
    // The warm fill light turns into the alarm when the run ends.
    const alarm = mode === 'crash';
    key.position.set(alarm ? 0 : px - 1.7, alarm ? 3 : 2.1, alarm ? -2.5 : 2.6);
    key.color.set(alarm ? 0xff3018 : 0xffb070);
    key.distance = alarm ? 22 : 8;
    key.intensity = alarm ? (calm ? 40 : 50 + Math.sin(real * 9) * 40) : 9;

    // Camera
    menu = THREE.MathUtils.damp(menu, mode === 'demo' ? 1 : 0, 2.6, dt);
    aside = THREE.MathUtils.damp(aside, mode === 'demo' || crashTime > 90 ? 1 : 0, 3, dt);
    const fast = (speed - START_SPEED) / (TOP_SPEED - START_SPEED);
    const tall = THREE.MathUtils.clamp((1 - camera.aspect) / 0.5, 0, 1);
    const orbit = menu * (0.55 + Math.sin(real * 0.22) * 0.3);
    const back = 4.7 + tall * 1.9 - menu * 0.9 - fall * 0.9;
    const wobble = calm ? 0 : shake * 0.16;
    shake = THREE.MathUtils.damp(shake, 0, 5, dt);
    const follow = px * THREE.MathUtils.lerp(0.72 - tall * 0.1, 0.95, fall);
    camera.position.set(
      // Never let the camera swing into the walls.
      THREE.MathUtils.clamp(follow * (1 - menu) + (px + Math.sin(orbit) * back) * menu, -2.7, 2.7) + (Math.random() - 0.5) * wobble,
      THREE.MathUtils.lerp(2.35 + tall * 0.4 + py * 0.22, 1.25, menu) - low * 0.25 - fall * 0.7 + (calm ? 0 : Math.sin(phase * 2) * 0.012) + (Math.random() - 0.5) * wobble,
      Math.cos(orbit) * back,
    );
    camera.lookAt(THREE.MathUtils.lerp(px * 0.8, px * 0.6, menu), THREE.MathUtils.lerp(1.25 + py * 0.25, 1.15, menu) - fall * 0.5, THREE.MathUtils.lerp(-5, -1.4, menu));
    if (!calm) camera.rotateZ((lane * LANE - px) * -0.022);
    const fov = 56 + (calm ? 0 : fast * 15) + tall * 8 - menu * 10;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; }
    // The menu sits on the left on wide screens, so the runner stands on the right.
    if (aside > 0.01 && !tall) camera.setViewOffset(1000, 1000 / camera.aspect, -190 * aside, 0, 1000, 1000 / camera.aspect);
    else if (aside > 0.01 && tall) camera.setViewOffset(1000 * camera.aspect, 1000, 0, 210 * aside, 1000 * camera.aspect, 1000);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    lens.uniforms.time.value = real % 100;
    lens.uniforms.rush.value = calm ? 0 : THREE.MathUtils.clamp(0.25 + fast * 1.1, 0, 1.4) * (1 - menu);
    lens.uniforms.hit.value = THREE.MathUtils.damp(lens.uniforms.hit.value, mode === 'crash' ? (calm ? 0.12 : 0.35) : 0, 6, dt);
  }

  const look = new THREE.Vector3();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function drawMirror() {
    camera.getWorldDirection(look).add(camera.position);
    mirrorCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
    mirrorCamera.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    mirrorCamera.up.y *= -1;
    mirrorCamera.lookAt(look.x, -look.y, look.z);
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    floorMaterial.uniforms.mirror.value.copy(bias).multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
    floor.visible = false;
    renderer.setRenderTarget(mirrorTarget);
    renderer.clear();
    renderer.render(scene, mirrorCamera);
    renderer.setRenderTarget(null);
    floor.visible = true;
  }

  // ---- Loop
  let frame = 0;
  let last = 0;
  let slow = 0;
  let disposed = false;
  function resize() {
    const w = Math.max(2, canvas.clientWidth);
    const h = Math.max(2, canvas.clientHeight);
    // Aim for a pixel count the graphics chip can fill, whatever the screen size.
    const ratio = Math.min(devicePixelRatio, Math.sqrt([360_000, 640_000, 3_200_000][quality] / (w * h)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    // Bloom is soft, so it does not need every pixel.
    const b = quality === 2 ? 0.5 : 0.36;
    bloom.setSize(w * ratio * b, h * ratio * b);
    const m = [0.4, 0.45, 0.6][quality] * ratio;
    mirrorTarget.setSize(Math.max(2, Math.round(w * m)), Math.max(2, Math.round(h * m)));
    camera.aspect = w / h;
  }
  function loop(now: number) {
    frame = 0;
    if (disposed || paused || document.hidden) return;
    const raw = last ? now - last : 16;
    last = now;
    const real = now / 1000;
    let dt = Math.min(raw / 1000, 0.05);
    if (mode === 'crash') {
      crashTime += dt;
      dt *= calm ? 1 : THREE.MathUtils.lerp(0.22, 1, THREE.MathUtils.smoothstep(crashTime, 0.25, 1));
      if (crashTime > 1.5 && crashTime < 90) {
        crashTime = 99;
        onOver({ ...tally, distance: Math.floor(tally.distance) });
      }
    }
    // Small steps keep collisions honest when frames are slow.
    for (let left = dt; left > 0.0001; left -= 1 / 60) simulate(Math.min(left, 1 / 60));
    animate(dt, real);
    if (mode === 'play') onHud({ ...tally, distance: Math.floor(tally.distance), speed });
    drawMirror();
    composer.render();
    if (raw < 250) slow = Math.max(0, slow + (raw > 27 ? 1 : -1.5));
    if (slow > 40 && quality) { slow = 0; quality -= 1; resize(); }
    request();
  }
  function request() { if (!frame && !disposed) frame = requestAnimationFrame(loop); }
  const wake = () => { last = 0; request(); };
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', wake);
  reset('demo');
  resize();
  request();

  return {
    start() { reset('play'); },
    move(m) { if (mode === 'play') act(m); },
    pause(p) { paused = p; if (!p) wake(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', wake);
      scene.traverse((o) => {
        const { geometry, material } = o as THREE.Mesh;
        geometry?.dispose();
        for (const m of Array.isArray(material) ? material : material ? [material] : []) { (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); }
      });
      wearMap.dispose();
      M.shaft.alphaMap?.dispose();
      scene.environment?.dispose();
      mirrorTarget.dispose();
      composer.dispose();
      bloom.dispose();
      renderer.dispose();
    },
  };
}
