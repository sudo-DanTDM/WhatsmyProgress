import * as THREE from 'three';
import { buildClassroom, type Mark } from './classroom';
import { Batch, createGround, createPipeline, disposeScene, paintTexture, softDot, stoneMaps, studioLight } from './kit';
import { createRobot } from './robot';

/**
 * The EduCore campus after dark, built entirely in code, in metres.
 *
 * Time runs from 0 to 5.5: each whole number is a chapter of the opening page
 * (arrival, admissions, classes, register, connected, home). Everything is a
 * function of that number, so scrolling back runs the film backwards.
 */
export type { Mark };
export const DESKS = 15;

export interface Campus {
  setTime: (t: number) => void;
  setMarks: (marks: Mark[]) => void;
  setDoor: (open: boolean) => void;
  /** Rests the scene while something covers it. */
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}
interface Options {
  canvas: HTMLCanvasElement;
  reduced: boolean;
  /** 'day' follows setTime; 'door' holds the camera at the front entrance. */
  view: 'day' | 'door';
  onDesk?: (index: number) => void;
}

const BAY = 3.1;
const CUT_IN = 2.74;
const CUT_OUT = 3.72;
const SET_X = 1000;

/** time, camera x y z, target x y z, lens, which side the picture sits on */
type Shot = [t: number, x: number, y: number, z: number, tx: number, ty: number, tz: number, fov: number, side: number];
const OUTSIDE_A: Shot[] = [
  [0, -15, 2.1, 38, 3.5, 11, 0, 45, 1], [0.5, -10, 2.2, 33, 3, 9.8, 0, 43, 1],
  [1, 2.9, 2.5, 20, 0, 4.4, 3, 40, -1], [1.5, 1.6, 2.4, 16.5, 0, 4.2, 2, 40, -1],
  [2, -19, 8.6, 21, -11.5, 7, 0, 42, 1], [2.45, -17, 7.8, 15, -12.4, 6.6, 0, 42, 1], [CUT_IN, -12.4, 6.4, 2.6, -12.4, 6.3, 0, 46, 0],
];
const INSIDE: Shot[] = [
  [CUT_IN, SET_X - 1.2, 2.3, -6.4, SET_X, 1.0, 1.4, 50, -0.4], [3, SET_X - 2.1, 2.45, -5.5, SET_X, 0.72, 1.3, 50, -1],
  [3.5, SET_X - 0.6, 2.35, -5.8, SET_X, 0.75, 1.3, 50, -1], [CUT_OUT, SET_X, 2.6, -6.6, SET_X, 1.1, 1.3, 52, -0.4],
];
const OUTSIDE_B: Shot[] = [
  [CUT_OUT, -14, 66, 92, 4, 6, -10, 40, 0.6], [4, -40, 34, 62, 6, 11, -8, 40, 1], [4.5, -30, 30, 62, 6, 11, -8, 40, 1],
  [5, -3, 3, 46, 0, 5.4, 0, 42, 0], [5.5, 0, 2.6, 40, 0, 5.2, 0, 42, 0],
];
const smooth = THREE.MathUtils.smootherstep;
function shotAt(list: Shot[], t: number, out: number[]) {
  let i = 1;
  while (i < list.length - 1 && t > list[i][0]) i += 1;
  const k = smooth(t, list[i - 1][0], list[i][0]);
  for (let n = 0; n < 8; n += 1) out[n] = THREE.MathUtils.lerp(list[i - 1][n + 1], list[i][n + 1], k);
}

function hologram(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  return paintTexture(w, h, (c) => {
    c.fillStyle = 'rgba(16,64,104,.62)'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#8fe6ff'; c.lineWidth = 5; c.strokeRect(4, 4, w - 8, h - 8);
    paint(c);
    c.fillStyle = 'rgba(2,12,24,.22)';
    for (let y = 0; y < h; y += 5) c.fillRect(0, y, w, 2);
  });
}
const applicationHolo = (stage: 0 | 1 | 2) => hologram(512, 700, (c) => {
  c.fillStyle = '#dff6ff'; c.font = '800 46px "Anybody Variable", sans-serif'; c.fillText('Application', 38, 78);
  ['Student name', 'Date of birth', 'Guardian phone', 'Home address'].forEach((label, i) => {
    const y = 118 + i * 112;
    const flagged = i === 2 && stage === 1;
    const fixed = i === 2 && stage === 2;
    c.fillStyle = flagged ? 'rgba(255,150,40,.5)' : fixed ? 'rgba(50,220,150,.42)' : 'rgba(120,215,255,.17)';
    c.fillRect(32, y, 448, 94);
    c.fillStyle = '#c5ecff'; c.font = '500 27px sans-serif'; c.fillText(label, 52, y + 36);
    c.fillStyle = flagged ? '#ffd9a0' : '#fff'; c.fillRect(52, y + 56, flagged ? 90 : 300 - i * 34, 15);
  });
  if (stage === 2) {
    c.strokeStyle = '#7dffc8'; c.lineWidth = 14; c.lineCap = 'round';
    c.beginPath(); c.arc(420, 630, 38, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(403, 631); c.lineTo(416, 644); c.lineTo(438, 616); c.stroke();
  }
});
const rosterHolo = () => hologram(420, 700, (c) => {
  c.fillStyle = '#dff6ff'; c.font = '800 58px "Anybody Variable", sans-serif'; c.fillText('Rollcall', 34, 88);
  for (let i = 0; i < 7; i += 1) {
    const y = 128 + i * 78;
    c.fillStyle = 'rgba(120,215,255,.17)'; c.fillRect(28, y, 364, 62);
    c.fillStyle = ['#7dffc8', '#ffd98a', '#8fe6ff'][i % 3]; c.beginPath(); c.arc(64, y + 31, 17, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.fillRect(98, y + 24, 230 - (i % 3) * 40, 14);
  }
});

/** Eight lit rooms, seen through glass from the street. */
const roomAtlas = () => paintTexture(1024, 1024, (c) => {
  for (let n = 0; n < 8; n += 1) {
    c.save();
    c.translate((n % 4) * 256, Math.floor(n / 4) * 512);
    c.beginPath(); c.rect(0, 0, 256, 512); c.clip();
    const warm = [29, 26, 31, 24, 208, 27, 30, 26][n];
    const level = [58, 46, 62, 30, 26, 52, 40, 12][n];
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, `hsl(${warm} 78% ${level + 14}%)`); g.addColorStop(0.55, `hsl(${warm} 66% ${level}%)`); g.addColorStop(1, `hsl(${warm} 60% ${level * 0.4}%)`);
    c.fillStyle = g; c.fillRect(0, 0, 256, 512);
    // Back wall in perspective
    c.fillStyle = `hsl(${warm} 50% ${level * 0.8}%)`; c.fillRect(48, 110, 160, 230);
    c.fillStyle = `hsl(${warm} 90% 88%)`;
    if (n !== 7) for (const x of [70, 128, 186]) { c.beginPath(); c.ellipse(x, 66 + (n % 3) * 10, 17, 6, 0, 0, 7); c.fill(); }
    c.fillStyle = `hsl(${warm} 45% ${level * 0.22}%)`;
    if (n % 3 === 0) for (let y = 130; y < 330; y += 42) { c.fillRect(56, y, 144, 5); for (let x = 60; x < 194; x += 7) if (Math.random() < 0.8) c.fillRect(x, y - 12 - Math.random() * 20, 5, 34); }
    if (n % 3 === 1) { c.fillRect(74, 140, 108, 74); for (let x = 30; x < 230; x += 52) { c.fillRect(x, 372, 40, 9); c.fillRect(x + 6, 380, 4, 70); c.fillRect(x + 30, 380, 4, 70); } }
    if (n % 3 === 2) { for (const x of [84, 160]) { c.beginPath(); c.arc(x, 268, 15, 0, 7); c.fill(); c.fillRect(x - 20, 283, 40, 130); } }
    if (n === 1 || n === 6) { c.fillStyle = 'rgba(30,20,12,.6)'; for (let y = 0; y < 190 + n * 12; y += 13) c.fillRect(0, y, 256, 8); }
    c.restore();
  }
});

const greatHall = () => paintTexture(768, 1024, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#6e3b12'); g.addColorStop(0.4, '#e29a45'); g.addColorStop(0.75, '#ffcf83'); g.addColorStop(1, '#a35d22');
  c.fillStyle = g; c.fillRect(0, 0, 768, 1024);
  // Vault ribs, columns and a stair
  c.strokeStyle = 'rgba(74,34,8,.55)'; c.lineWidth = 11;
  for (let i = 0; i < 5; i += 1) { c.beginPath(); c.arc(384, 470, 130 + i * 74, Math.PI, 0); c.stroke(); }
  for (const x of [60, 168, 566, 674]) { const k = c.createLinearGradient(x, 0, x + 40, 0); k.addColorStop(0, 'rgba(90,44,12,.75)'); k.addColorStop(0.5, 'rgba(255,214,150,.5)'); k.addColorStop(1, 'rgba(70,32,8,.8)'); c.fillStyle = k; c.fillRect(x, 420, 40, 560); }
  for (let i = 0; i < 16; i += 1) { c.fillStyle = i % 2 ? 'rgba(96,46,14,.55)' : 'rgba(255,220,160,.35)'; const w = 210 + i * 17; c.fillRect(384 - w / 2, 730 + i * 15, w, 15); }
  // Chandeliers
  for (const [x, y, r] of [[384, 330, 1.25], [214, 470, 0.7], [554, 470, 0.7]]) {
    const h = c.createRadialGradient(x, y, 0, x, y, 150 * r); h.addColorStop(0, 'rgba(255,248,224,1)'); h.addColorStop(0.18, 'rgba(255,226,160,.7)'); h.addColorStop(1, 'rgba(255,200,110,0)');
    c.fillStyle = h; c.fillRect(x - 170, y - 170, 340, 340);
    c.fillStyle = '#fffbea'; for (let i = -4; i <= 4; i += 1) { c.beginPath(); c.arc(x + i * 14 * r, y + Math.abs(i) * -3 * r, 5 * r, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(60,30,8,.7)'; c.fillRect(x - 1.5, 0, 3, y - 10);
  }
});

const clockFace = () => paintTexture(512, 512, (c) => {
  const g = c.createRadialGradient(256, 256, 20, 256, 256, 256); g.addColorStop(0, '#fff6dc'); g.addColorStop(1, '#f1c983');
  c.fillStyle = g; c.beginPath(); c.arc(256, 256, 254, 0, 7); c.fill();
  c.strokeStyle = '#1d140b'; c.lineWidth = 7; c.beginPath(); c.arc(256, 256, 240, 0, 7); c.stroke();
  for (let i = 0; i < 60; i += 1) { c.save(); c.translate(256, 256); c.rotate((i * Math.PI) / 30); c.fillStyle = '#1d140b'; if (i % 5) c.fillRect(-1.5, -234, 3, 12); else c.fillRect(-6, -234, 12, 46); c.restore(); }
});

const leafCard = () => paintTexture(128, 128, (c) => {
  c.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 13; i += 1) {
    c.save(); c.translate(22 + Math.random() * 84, 22 + Math.random() * 84); c.rotate(Math.random() * 7);
    c.fillStyle = `hsl(${350 + Math.random() * 16} ${60 + Math.random() * 25}% ${58 + Math.random() * 24}%)`;
    for (let p = 0; p < 5; p += 1) { c.rotate(1.2566); c.beginPath(); c.ellipse(0, -8, 5.4, 9, 0, 0, 7); c.fill(); }
    c.restore();
  }
});

function arch(width: number, height: number) {
  const r = width / 2;
  const s = new THREE.Shape();
  s.moveTo(-r, 0); s.lineTo(-r, height - r); s.absarc(0, height - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.closePath();
  return s;
}

const SkyShader = {
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
  fragmentShader: `
    uniform float time, dawn; uniform vec3 horizon; varying vec3 vDir;
    float hash(vec2 p){ return fract(fract(p.x * .1031 + p.y * .2137) * (fract(p.x * .0973 + p.y * .1739) + 33.33) * 7.13); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.; a *= .5; } return v; }
    void main(){
      vec3 d = normalize(vDir);
      float h = max(d.y, 0.);
      vec3 night = mix(horizon, vec3(.006, .012, .035), smoothstep(0., .5, h));
      vec3 day = mix(vec3(.95, .36, .15), mix(vec3(.3, .16, .3), vec3(.045, .08, .2), smoothstep(.12, .62, h)), smoothstep(-.02, .2, h));
      vec3 col = mix(night, day, dawn);
      vec2 s = d.xz / (h + .35) * 230.;
      vec2 c = floor(s);
      float star = step(.991, hash(c)) * smoothstep(.5, .0, length(fract(s) - .5)) * (.6 + .4 * sin(time * 2. + hash(c + 3.) * 40.));
      vec3 m = normalize(vec3(-.5, .47, -.73));
      float md = dot(d, m);
      vec2 q = d.xz / (h + .16);
      float cloud = smoothstep(.42, .85, fbm(q * 1.5 + time * .012)) * smoothstep(.02, .2, h);
      col += star * smoothstep(.06, .3, h) * (1. - cloud) * (1. - dawn) * vec3(.9, .95, 1.1);
      float moon = smoothstep(.99972, .9998, md);
      col += moon * vec3(3.4, 3.5, 3.4) * (.75 + .25 * noise(d.xy * 260.)) * (1. - dawn * .7) * (1. - cloud * .6);
      float halo = pow(max(md, 0.), 900.) * .5 + pow(max(md, 0.), 60.) * .12;
      col += halo * vec3(.55, .7, 1.) * (1. - dawn * .6);
      col = mix(col, mix(vec3(.05, .07, .12) + pow(max(md, 0.), 14.) * vec3(.24, .3, .42), vec3(.95, .42, .3) * (1.15 - h), dawn), cloud * .75);
      gl_FragColor = vec4(col, 1.);
    }`,
};

const CityShader = {
  vertexShader: `
    attribute float seed; varying vec3 vPos, vN; varying float vSeed;
    void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vPos = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vSeed = seed; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform vec3 fog; uniform float dawn; varying vec3 vPos, vN; varying float vSeed;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.71, 311.7))) * 43758.5453); }
    void main(){
      float dist = length(cameraPosition - vPos);
      vec3 col = mix(vec3(.016, .025, .05), vec3(.07, .045, .07), dawn) * (.7 + .5 * abs(vN.x));
      if (abs(vN.y) < .5) {
        vec2 u = vec2(abs(vN.x) > abs(vN.z) ? vPos.z : vPos.x, vPos.y) / vec2(1.25, 2.1);
        vec2 c = floor(u), f = fract(u);
        float k = hash(c + vSeed * 91.);
        float on = step(.62 + hash(vec2(vSeed * 40., 2.)) * .3, k);
        float shape = step(.2, f.x) * step(f.x, .8) * step(.25, f.y) * step(f.y, .78);
        float far = smoothstep(60., 130., dist);
        vec3 lamp = mix(vec3(1.5, .82, .34), vec3(.6, .95, 1.5), step(.92, k));
        float spread = smoothstep(130., 270., dist);
        col += lamp * mix(on * mix(shape, .3, far), .1 + .09 * hash(floor(u / 5.) + vSeed), spread) * (.34 + hash(c + 5.) * .75) * (1. - dawn * .55);
      }
      gl_FragColor = vec4(mix(col, fog, smoothstep(70., 330., dist) * .92), 1.);
    }`,
};

export function createCampus({ canvas, reduced, view, onDesk }: Options): Campus {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const fog = new THREE.Color(0x0d1930);
  const nightFog = fog.clone();
  const dawnFog = new THREE.Color(0x7a4a4c);
  scene.fog = new THREE.Fog(fog, 45, 260);
  scene.environment = studioLight(renderer, [
    { color: [0.5, 0.75, 1.5], size: [20, 0.1, 20], at: [0, 9, 0] },
    { color: [7, 3.8, 1.5], size: [7, 6, 0.1], at: [0, 2, 9] },
    { color: [2.4, 3.2, 5], size: [0.1, 3, 3], at: [-9, 6, -3] },
    { color: [3, 1.7, 0.7], size: [0.1, 1.4, 9], at: [9, 0.6, 0] },
  ], 0x070c16);
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 900);
  const film = createPipeline(renderer, scene, camera, { strength: 0.3, radius: 0.6, threshold: 1.7 });

  // ---- Materials
  const uniforms = { up: { value: 1 }, dawn: { value: 0 }, time: { value: 0 } };
  /** Warm lamps at the foot of every pilaster, worked out per pixel so the stone's relief catches them. */
  const uplit = (m: THREE.MeshStandardMaterial) => {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uUp = uniforms.up;
      shader.uniforms.uDawn = uniforms.dawn;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uUp, uDawn;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float dx = vAt.x - (floor(vAt.x / ${BAY}) + .5) * ${BAY};
        float foot = vAt.y > 17.8 ? 17.6 : .3;
        vec3 toLamp = vec3(-dx, foot - vAt.y, 1.15);
        float reach = dot(toLamp, toLamp);
        float lit = max(dot(wn, normalize(toLamp)), 0.) / (.5 + reach * .17);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(3.1, 1.5, .56) * lit * uUp;
        totalEmissiveRadiance += diffuseColor.rgb * uDawn * (max(dot(wn, normalize(vec3(.35, .25, .9))), 0.) * vec3(.62, .27, .17) + vec3(.05, .045, .08));`);
    };
    return m;
  };
  const stoneTextures = stoneMaps();
  const stone = uplit(new THREE.MeshStandardMaterial({ ...stoneTextures, roughness: 0.82, normalScale: new THREE.Vector2(1.1, 1.1) }));
  const trim = uplit(new THREE.MeshStandardMaterial({ ...stoneTextures, color: 0xd9d0c2, roughness: 0.7, normalScale: new THREE.Vector2(0.35, 0.35) }));
  stone.userData.tile = 4;
  trim.userData.tile = 7;
  const slate = new THREE.MeshStandardMaterial({ color: 0x27303f, roughness: 0.42, metalness: 0.25, normalMap: stoneTextures.normalMap, normalScale: new THREE.Vector2(0.7, 0.7) });
  slate.userData.tile = 2.2;
  const iron = new THREE.MeshStandardMaterial({ color: 0x12161d, roughness: 0.45, metalness: 0.8 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8a5a2c, roughness: 0.32, metalness: 0.95 });
  const copper = new THREE.MeshStandardMaterial({ color: 0x3f7a6c, roughness: 0.5, metalness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x080b10, roughness: 0.07, metalness: 0.2, emissive: 0xffffff, emissiveMap: roomAtlas(), emissiveIntensity: 1.15, envMapIntensity: 1.6 });
  const hallGlass = new THREE.MeshStandardMaterial({ color: 0x080b10, roughness: 0.08, emissive: 0xffffff, emissiveMap: greatHall(), emissiveIntensity: 1.55 });
  const lampGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.7, 1.35) });

  const campus = new THREE.Group();
  const setting = new THREE.Group();
  scene.add(setting);
  setting.add(campus);

  // ---- Architecture
  const b = new Batch();
  /** Works in a wall's own space: x along it, z out from it. */
  const wallAt = (x0: number, z0: number, turn = 0) => {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const put = (m: THREE.Material, g: THREE.BufferGeometry, x: number, y: number, z: number) => b.put(m, g, x0 + x * c + z * s, y, z0 - x * s + z * c, turn);
    return {
      box: (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => put(m, new THREE.BoxGeometry(w, h, d), x, y, z),
      window(x: number, y: number, w: number, h: number, room: number) {
        const pane = new THREE.PlaneGeometry(w, h);
        const uv = pane.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ((room % 4) + 0.03 + uv.getX(i) * 0.94) / 4, 1 - (Math.floor(room / 4) + 1 - uv.getY(i)) / 2);
        put(glass, pane, x, y, 0.03);
        for (const e of [-1, 1]) { this.box(iron, 0.09, h, 0.12, x + (e * w) / 2, y, 0.07); this.box(iron, w, 0.09, 0.12, x, y + (e * h) / 2, 0.07); this.box(trim, 0.22, h + 0.3, 0.36, x + e * (w / 2 + 0.14), y, 0.16); }
        this.box(iron, 0.05, h, 0.08, x, y, 0.07);
        for (const o of [-0.17, 0.17]) this.box(iron, w, 0.045, 0.08, x, y + o * h, 0.07);
        this.box(trim, w + 0.8, 0.2, 0.52, x, y - h / 2 - 0.12, 0.24);
        this.box(trim, w + 0.7, 0.34, 0.44, x, y + h / 2 + 0.2, 0.2);
      },
    };
  };
  const prism = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    // A pitched roof, ridge along x
    const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); s.closePath();
    b.put(m, new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), x, y, z, Math.PI / 2);
  };
  let room = 0;
  const nextRoom = () => { room = (room * 5 + 3) % 97; return room % 8; };

  for (const s of [-1, 1]) {
    // Wing: three floors, six bays
    const x0 = s * 2.5 * BAY;
    const x1 = s * 8.5 * BAY;
    const cx = (x0 + x1) / 2;
    const w = 6 * BAY;
    b.box(stone, w, 11.8, 11, cx, 5.9, -5.5);
    b.box(trim, w, 1, 0.5, cx, 0.5, 0.1);
    for (const y of [4.35, 7.8]) b.box(trim, w, 0.26, 0.42, cx, y, 0.1);
    b.box(trim, w + 0.3, 0.34, 0.95, cx, 11.55, 0.2);
    b.box(trim, w + 0.3, 0.3, 1.3, cx, 11.88, 0.25);
    b.box(stone, w, 0.8, 0.5, cx, 12.4, 0.1);
    prism(slate, w, 4.6, 11, cx, 12, -5.6);
    const face = wallAt(0, 0);
    for (let k = 3; k <= 8; k += 1) {
      for (let f = 0; f < 3; f += 1) face.window(s * k * BAY, 2.75 + f * 3.45, 1.75, 2.25, nextRoom());
      b.box(stone, 0.62, 11.2, 0.55, s * (k + 0.5) * BAY, 5.6, 0.25);
      b.box(trim, 0.8, 0.4, 0.75, s * (k + 0.5) * BAY, 11.1, 0.28);
      b.box(trim, 0.86, 1.1, 0.85, s * (k + 0.5) * BAY, 0.55, 0.3);
      // The lamps themselves
      b.box(iron, 0.34, 0.16, 0.24, s * (k + 0.5) * BAY, 0.1, 1.2);
    }
    for (let i = 0; i < 2; i += 1) { b.box(stone, 1.3, 3.4, 1.1, cx + (i ? 5 : -5), 16.2, -5.6); for (const o of [-0.3, 0.3]) b.put(iron, new THREE.CylinderGeometry(0.17, 0.2, 0.7, 10), cx + (i ? 5 : -5) + o, 18.2, -5.6); }

    // End pavilion
    const ex = s * 10 * BAY;
    b.box(stone, 3 * BAY, 14.4, 13, ex, 7.2, -5);
    b.box(trim, 3 * BAY + 0.6, 0.5, 13.7, ex, 14.4, -5);
    b.box(stone, 3 * BAY, 1, 13, ex, 15.1, -5);
    b.box(trim, 3 * BAY + 0.2, 1, 13.3, ex, 0.5, -5);
    const end = wallAt(0, 1.5);
    for (const k of [-0.5, 0.5]) for (let f = 0; f < 3; f += 1) end.window(ex + k * 3.6, 2.9 + f * 4, 1.8, 2.7, nextRoom());
    for (const k of [-1.5, -0, 1.5]) b.box(stone, 0.7, 14, 0.5, ex + k * BAY * 0.93, 7, 1.7);
    const flank = wallAt(ex + s * 1.5 * BAY, -5, (s * Math.PI) / 2);
    for (const x of [-4, 0, 4]) for (let f = 0; f < 3; f += 1) flank.window(x, 2.9 + f * 4, 1.8, 2.7, nextRoom());

    // Front hall flank
    const front = wallAt(0, 2.4);
    for (let f = 0; f < 3; f += 1) front.window(s * 2 * BAY, 4.1 + f * 4.4, 1.35, 3, nextRoom());
    for (const [k, h] of [[1.5, 19.4], [2.5, 17.6]]) {
      b.box(stone, 1, h, 1, s * k * BAY, h / 2, 2.6);
      b.box(trim, 1.25, 0.5, 1.25, s * k * BAY, h + 0.1, 2.6);
      b.box(stone, 0.7, 1.4, 0.7, s * k * BAY, h + 1, 2.6);
      b.put(trim, new THREE.ConeGeometry(0.5, 1.7, 4).rotateY(Math.PI / 4), s * k * BAY, h + 2.5, 2.6);
      b.box(trim, 1.3, 1.8, 1.3, s * k * BAY, 0.9, 2.7);
    }
  }
  // Front hall
  b.box(stone, 5 * BAY, 17, 14, 0, 8.5, -4.6);
  b.box(trim, 5 * BAY + 0.5, 0.45, 1, 0, 17, 2.4);
  [[4.4, 2.4], [3, 3.9], [1.6, 5.1]].forEach(([w, h], i) => { b.box(stone, w * 2, h, 1.1 - i * 0.12, 0, 17 + h / 2, 1.85); b.box(trim, w * 2 + 0.24, 0.24, 1.2, 0, 17 + h, 1.85); });
  prism(slate, 5 * BAY - 1, 4, 13, 0, 17, -5.4);
  // Great window, set back behind four stepped mouldings
  const floorY = 1.6;
  const W = 7;
  const top = 12.2;
  for (let i = 0; i < 4; i += 1) {
    const inner = arch(W + i * 0.44, top + i * 0.22);
    const ring = arch(W + (i + 1) * 0.44, top + (i + 1) * 0.22);
    ring.holes.push(inner);
    b.put(i % 2 ? stone : trim, new THREE.ExtrudeGeometry(ring, { depth: 0.5 + i * 0.2, bevelEnabled: false, curveSegments: 28 }), 0, floorY, 2.3);
  }
  const pane = new THREE.ShapeGeometry(arch(W, top), 28);
  { const { position, uv } = pane.attributes; for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i) / W + 0.5, position.getY(i) / top); }
  b.put(hallGlass, pane, 0, floorY, 2.45);
  const reach = (x: number) => top - W / 2 + Math.sqrt(Math.max(0, (W / 2) ** 2 - x * x));
  for (let x = -3; x <= 3; x += 1) b.box(x % 3 ? iron : bronze, x % 3 ? 0.07 : 0.16, reach(x), 0.16, x, floorY + reach(x) / 2, 2.55);
  for (const y of [4.1, 5.6, 7.1, 8.6]) b.box(y === 4.1 ? bronze : iron, W, y === 4.1 ? 0.3 : 0.07, 0.18, 0, floorY + y, 2.56);
  for (const r of [1.5, 2.6]) b.put(iron, new THREE.TorusGeometry(r, 0.045, 6, 36, Math.PI), 0, floorY + top - W / 2, 2.56);
  // Doorway
  b.box(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.1, 0.85) }), 3.1, 3.9, 0.02, 0, floorY + 1.95, 2.5);
  for (const s of [-1, 1]) b.box(bronze, 0.24, 4.1, 0.34, s * 1.67, floorY + 2.05, 2.66);
  b.box(bronze, 3.6, 0.28, 0.5, 0, floorY + 4.1, 2.7);
  // Steps, cheek walls and lanterns
  for (let i = 0; i < 9; i += 1) b.box(trim, 15 - 0.04 * i, floorY - i * 0.178, 0.52, 0, (floorY - i * 0.178) / 2, 3.2 + i * 0.5);
  for (const s of [-1, 1]) { b.box(stone, 1.1, 1.9, 5.4, s * 8.1, 0.95, 5.3); b.box(trim, 1.35, 0.2, 5.7, s * 8.1, 1.98, 5.3); }

  // Clock tower
  const TX = 4 * BAY;
  const TZ = -11;
  b.box(stone, 7.6, 30, 7.6, TX, 15, TZ);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(stone, 1.2, 31, 1.2, TX + sx * 3.6, 15.5, TZ + sz * 3.6); b.put(trim, new THREE.ConeGeometry(0.75, 3, 4).rotateY(Math.PI / 4), TX + sx * 3.6, 32.4, TZ + sz * 3.6); }
  for (const y of [17.6, 21.4, 28.8]) b.box(trim, 8.5, 0.4, 8.5, TX, y, TZ);
  b.box(trim, 8.7, 0.6, 8.7, TX, 30.2, TZ);
  b.box(stone, 5.6, 5, 5.6, TX, 33, TZ);
  b.box(trim, 6.2, 0.45, 6.2, TX, 35.6, TZ);
  b.put(copper, new THREE.ConeGeometry(4.1, 10.5, 4).rotateY(Math.PI / 4), TX, 41, TZ);
  b.put(bronze, new THREE.CylinderGeometry(0.06, 0.1, 3, 8), TX, 47.4, TZ);
  const belfry = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.45, 0.55) });
  const faceMaterial = new THREE.MeshBasicMaterial({ map: clockFace(), color: new THREE.Color(1.75, 1.6, 1.35) });
  const hands: Array<{ hour: THREE.Group; minute: THREE.Group }> = [];
  [[0, 3.8, 0], [-3.8, 0, -Math.PI / 2], [3.8, 0, Math.PI / 2]].forEach(([dx, dz, turn]) => {
    const n = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
    b.put(faceMaterial, new THREE.CircleGeometry(2.25, 48), TX + dx + n.x * 0.12, 25.1, TZ + dz + n.z * 0.12, turn);
    b.put(bronze, new THREE.TorusGeometry(2.35, 0.17, 10, 56), TX + dx + n.x * 0.12, 25.1, TZ + dz + n.z * 0.12, turn);
    const side = wallAt(TX + dx, TZ + dz, turn);
    for (const x of [-1.5, 1.5]) for (const y of [19.5]) side.box(belfry, 0.5, 2, 0.05, x, y, 0.03);
    const lantern = wallAt(TX + dx * 0.737, TZ + dz * 0.737, turn);
    for (const x of [-1.45, 0, 1.45]) { b.put(belfry, new THREE.ShapeGeometry(arch(0.95, 3.4), 10), TX + dx * 0.737 + n.x * 0.03 + x * n.z, 31.4, TZ + dz * 0.737 + n.z * 0.03 - x * n.x, turn); for (let y = 0; y < 8; y += 1) lantern.box(iron, 1, 0.07, 0.12, x, 31.7 + y * 0.36, 0.08); }
    const dial = new THREE.Group();
    dial.position.set(TX + dx + n.x * 0.2, 25.1, TZ + dz + n.z * 0.2);
    dial.rotation.y = turn;
    const hand = (w: number, l: number, z: number) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.05), iron); m.position.set(0, l / 2 - 0.25, z); g.add(m); dial.add(g); return g; };
    hands.push({ hour: hand(0.2, 1.5, 0), minute: hand(0.12, 2.15, 0.06) });
    campus.add(dial);
  });
  // Street furniture
  const lampSpots = [[-5.4, 10.5], [5.4, 10.5], [-5.4, 18.5], [5.4, 18.5], [-5.4, 27], [5.4, 27], [-17, 13], [17, 13], [-27, 15], [27, 15]];
  const haloMap = softDot();
  const halo = (x: number, y: number, z: number, size: number, color: THREE.Color, opacity = 1) => {
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }));
    h.position.set(x, y, z); h.scale.setScalar(size); campus.add(h);
    return h;
  };
  const warm = new THREE.Color(0.42, 0.2, 0.06);
  lampSpots.forEach(([x, z]) => {
    b.put(iron, new THREE.CylinderGeometry(0.055, 0.085, 4, 10), x, 2, z);
    b.put(iron, new THREE.CylinderGeometry(0.2, 0.26, 0.5, 10), x, 0.25, z);
    b.put(iron, new THREE.ConeGeometry(0.36, 0.34, 6), x, 4.85, z);
    b.put(lampGlow, new THREE.CylinderGeometry(0.2, 0.13, 0.56, 6), x, 4.36, z);
    for (let i = 0; i < 6; i += 1) b.box(iron, 0.025, 0.64, 0.025, x + Math.cos(i * 1.047) * 0.22, 4.37, z + Math.sin(i * 1.047) * 0.22);
    halo(x, 4.36, z, 4.4, warm);
  });
  for (const s of [-1, 1]) { b.box(iron, 0.5, 0.1, 0.5, s * 8.1, 2.15, 7.4); b.put(lampGlow, new THREE.SphereGeometry(0.3, 18, 12), s * 8.1, 2.5, 7.4); halo(s * 8.1, 2.5, 7.4, 3.4, warm); }
  // Low walls and planting along the path
  for (const s of [-1, 1]) { b.box(stone, 14, 0.8, 0.6, s * 15.5, 0.4, 9.4); b.box(trim, 14.2, 0.14, 0.8, s * 15.5, 0.86, 9.4); b.box(new THREE.MeshStandardMaterial({ color: 0x1c2a1f, roughness: 1 }), 14, 0.9, 5.5, s * 15.5, 0.3, 6.4); }

  // Doors
  const doors = [-1, 1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(s * 1.52, floorY, 2.75);
    const leaf = new Batch();
    leaf.box(new THREE.MeshStandardMaterial({ color: 0x4d2a14, roughness: 0.4 }), 1.5, 3.9, 0.12, -s * 0.76, 1.95, 0);
    leaf.box(new THREE.MeshStandardMaterial({ color: 0x120a04, roughness: 0.1, emissive: new THREE.Color(1.5, 0.82, 0.3) }), 0.92, 2.1, 0.14, -s * 0.76, 2.4, 0);
    for (const y of [1.9, 2.6, 3.0]) leaf.box(bronze, 0.96, 0.05, 0.17, -s * 0.76, y, 0);
    leaf.box(bronze, 0.05, 2.1, 0.17, -s * 0.76, 2.4, 0);
    leaf.box(bronze, 0.92, 0.75, 0.15, -s * 0.76, 0.65, 0);
    leaf.box(bronze, 0.06, 0.9, 0.3, -s * 1.38, 1.7, 0.08);
    leaf.into(hinge);
    campus.add(hinge);
    return { hinge, s };
  });
  b.into(campus);

  // ---- Trees: branches first, then thousands of small blossom cards
  const wood = new Batch();
  const bark = new THREE.MeshStandardMaterial({ color: 0x2c211b, roughness: 0.95 });
  const tips: Array<{ p: THREE.Vector3; ground: number }> = [];
  const up = new THREE.Vector3(0, 1, 0);
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, length: number, radius: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, length);
    const g = new THREE.CylinderGeometry(radius * 0.66, radius, length * 1.04, depth > 2 ? 9 : 5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
    const middle = from.clone().lerp(to, 0.5);
    wood.put(bark, g, middle.x, middle.y, middle.z);
    if (depth <= 2) tips.push({ p: to, ground: from.y }, { p: middle, ground: from.y });
    if (!depth) return;
    const n = depth > 3 ? 4 : 3;
    const spin = Math.random() * 6;
    for (let i = 0; i < n; i += 1) {
      const a = spin + (i / n) * Math.PI * 2;
      const d = dir.clone().multiplyScalar(0.8).add(new THREE.Vector3(Math.cos(a) * 0.72, 0.28, Math.sin(a) * 0.72)).normalize();
      grow(to, d, length * (0.7 + Math.random() * 0.14), radius * 0.6, depth - 1);
    }
  };
  [[-23.6, 7, 1.1], [12.4, 7.2, 1.05], [-29.5, 8, 1], [20.4, 7, 0.95], [-27, 21, 1.25], [23, 19, 1.15]].forEach(([x, z, k]) => grow(new THREE.Vector3(x, 0.4, z), new THREE.Vector3((Math.random() - 0.5) * 0.12, 1, 0.05).normalize(), 1.9 * k, 0.25 * k, 4));
  wood.into(campus);
  const LEAVES = 5200;
  const leafMaterial = new THREE.MeshStandardMaterial({ map: leafCard(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 });
  leafMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.time;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat w = instanceMatrix[3].x * .7 + instanceMatrix[3].z; transformed += vec3(sin(uTime * 1.3 + w), cos(uTime * 1.7 + w * 1.3), 0.) * .07;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .42;');
  };
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.62, 0.62), leafMaterial, LEAVES);
  const o = new THREE.Object3D();
  const tone = new THREE.Color();
  for (let i = 0; i < LEAVES; i += 1) {
    const { p } = tips[Math.floor(Math.random() * tips.length)];
    const r = 0.95 * Math.cbrt(Math.random());
    const a = Math.random() * 6.283;
    const e = Math.random() * 2 - 1;
    o.position.set(p.x + Math.cos(a) * r, p.y + e * 0.75, p.z + Math.sin(a) * r);
    o.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    o.scale.setScalar(0.6 + Math.random() * 0.75);
    o.updateMatrix();
    leaves.setMatrixAt(i, o.matrix);
    // Lit from the lamps below: warmer and brighter underneath, cool on top
    const low = THREE.MathUtils.clamp(1.5 - o.position.y / 7.5, 0.12, 1.15);
    leaves.setColorAt(i, tone.setRGB(0.24 + low * 1.05, 0.2 + low * 0.62, 0.34 + low * 0.5).multiplyScalar(0.6 + Math.random() * 0.6));
  }
  campus.add(leaves);

  // ---- Sky, city, mist
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({ ...SkyShader, side: THREE.BackSide, depthWrite: false, uniforms: { time: uniforms.time, dawn: uniforms.dawn, horizon: { value: fog } } }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  setting.add(sky);
  const CITY = 330;
  const cityBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  cityBox.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: CITY }, () => Math.random()), 1));
  const city = new THREE.InstancedMesh(cityBox, new THREE.ShaderMaterial({ ...CityShader, uniforms: { fog: { value: fog }, dawn: uniforms.dawn } }), CITY);
  city.frustumCulled = false;
  const roofs: THREE.Vector3[] = [];
  for (let i = 0; i < CITY; i += 1) {
    const a = (i / CITY) * Math.PI * 2 * 11.3;
    const r = 78 + (i / CITY) * 190;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 18;
    const inFront = z > 20 && Math.abs(x) < 60;
    const h = inFront ? 0.01 : 9 + Math.random() * 20 + Math.max(0, r - 110) * 0.34 * Math.random() * (z < 0 ? 1.7 : 0.7);
    o.position.set(x, 0, z); o.rotation.set(0, a + (Math.random() - 0.5) * 0.3, 0); o.scale.set(11 + Math.random() * 15, h, 11 + Math.random() * 15);
    o.updateMatrix();
    city.setMatrixAt(i, o.matrix);
    if (z < -10 && h > 26 && r < 190) roofs.push(new THREE.Vector3(x, h, z));
  }
  setting.add(city);
  const mist = Array.from({ length: 12 }, (_, i) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, color: 0x5d7fb4, transparent: true, opacity: 0.1, depthWrite: false, fog: false }));
    m.position.set(((i * 17) % 70) - 35, 1 + (i % 3) * 0.7, 6 + ((i * 11) % 26)); m.scale.set(26, 5 + (i % 3) * 2, 1); m.userData.x = m.position.x;
    setting.add(m);
    return m;
  });
  /** Light spilling from the open hall */
  const beamMap = paintTexture(128, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    const e = c.createLinearGradient(0, 0, 128, 0); e.addColorStop(0, '#000'); e.addColorStop(0.3, 'rgba(0,0,0,0)'); e.addColorStop(0.7, 'rgba(0,0,0,0)'); e.addColorStop(1, '#000'); c.fillStyle = e; c.fillRect(0, 0, 128, 128);
  }, false);
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(7, 15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.56, 0.2), alphaMap: beamMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  spill.position.set(0, 0.04, 14.6);
  campus.add(spill);

  // ---- Lights
  const moon = new THREE.DirectionalLight(0x9dbcff, 0.75);
  moon.position.set(-32, 40, 22);
  const hemi = new THREE.HemisphereLight(0x5a7ab8, 0x2a2018, 0.5);
  const doorLight = new THREE.PointLight(0xffa85c, 40, 20, 1.8);
  doorLight.position.set(0, 5, 7.5);
  setting.add(moon, hemi, doorLight);

  // ---- Ground
  const ground = createGround([300, 300], { fog, tint: 0x6b7384, glow: [2.1, 1.05, 0.4], slab: 1.15, wet: 0.85, fogRange: [50, 240] });
  scene.add(ground.mesh);
  const outdoorPools = [...lampSpots.map(([x, z]) => new THREE.Vector4(x, z, 2.6, 0.62)), new THREE.Vector4(0, 8.5, 4.5, 0.75), new THREE.Vector4(0, 2, 1, 0)];
  const indoorPools = Array.from({ length: 12 }, (_, i) => new THREE.Vector4(SET_X + (i % 3 - 1) * 3.4, -3 + Math.floor(i / 3) * 2.4, 2.4, 0.16));

  // ---- A student on the way in
  const walker = createRobot(0.8);
  campus.add(walker.robot);
  halo(0, 0, 0, 0.001, warm);

  // ---- Story props
  const sheets = ([0, 1, 2] as const).map(applicationHolo);
  const holoMaterial = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.25, 1.35, 1.45), transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 3.7), holoMaterial(sheets[0]));
  campus.add(sheet);
  const sheetPath = new THREE.CatmullRomCurve3([[11, 6.5, 18], [2.2, 3.6, 11.5], [0.2, 3.4, 10.2], [0, 3.6, 7.5], [0, 3.6, 2.9]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));

  const classRooms = [[4, 1, '7A'], [5, 2, '8A'], [3, 2, '8B'], [6, 1, '7B'], [5, 0, '6B'], [4, 0, '6A']] as const;
  const labels = classRooms.map(([k, f, text]) => {
    const g = new THREE.Group();
    g.position.set(-k * BAY, 2.75 + f * 3.45, 0.75);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.5, 2.1), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.position.z = -0.62;
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), holoMaterial(hologram(256, 128, (c) => { c.fillStyle = '#fff'; c.font = '800 82px "Anybody Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 128, 70); })));
    tag.position.set(0, 0.1, 0.25);
    g.add(glow, tag);
    campus.add(g);
    return { g, glow: glow.material, tag: tag.material };
  });
  const spark = halo(0, 0, 0, 2.6, new THREE.Color(1.6, 1.1, 0.35));
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 5, 2) }));
  spark.add(core);
  core.scale.setScalar(1 / 2.6);
  const sparkPath = new THREE.CatmullRomCurve3([[0, 3.2, 4], [-3, 3.4, 9], [-9, 8.8, 7], [-12.4, 6.6, 2.4], [-12.4, 6.3, 0.6]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));

  const tower = new THREE.Vector3(TX, 47.5, TZ);
  roofs.sort((p, q) => p.x - q.x);
  const links = Array.from({ length: 7 }, (_, i) => {
    const end = roofs[Math.floor(((i + 0.5) / 7) * roofs.length)] ?? new THREE.Vector3(-90 + i * 30, 30, -100);
    const curve = new THREE.QuadraticBezierCurve3(tower, tower.clone().lerp(end, 0.5).setY(66 + (i % 3) * 7), end);
    const color = [new THREE.Color(0.2, 1.5, 2.2), new THREE.Color(2.2, 1.2, 0.3), new THREE.Color(0.3, 1.9, 1.1)][i % 3];
    const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 70, 0.13, 6), new THREE.MeshBasicMaterial({ color, fog: false }));
    setting.add(line);
    const beads = [0, 0.5].map(() => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5, 5), fog: false })); setting.add(s); return s; });
    return { curve, line, beads, total: line.geometry.index!.count };
  });
  const beacon = halo(tower.x, tower.y + 1.5, tower.z, 9, new THREE.Color(0.4, 1.3, 1.8));
  const roster = new THREE.Mesh(new THREE.PlaneGeometry(13, 21.7), holoMaterial(rosterHolo()));
  roster.position.set(35, 27, 6);
  roster.rotation.y = -0.55;
  setting.add(roster);
  const ways = [[-20, 0x2f9fe0], [-7, 0xff6f6b], [7, 0xffc83a], [20, 0x35c296]].map(([x, hex]) => {
    const curve = new THREE.CatmullRomCurve3([[x * 0.05, 9], [x * 0.16, 16], [x * 0.55, 26], [x, 42]].map(([px, z]) => new THREE.Vector3(px, 0.05, z)));
    const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.06, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(3.4) }));
    campus.add(line);
    return { line, total: line.geometry.index!.count };
  });
  const reveal = ({ line, total }: { line: THREE.Mesh; total: number }, k: number) => { line.visible = k > 0.005; line.geometry.setDrawRange(0, Math.floor((total * k) / 36) * 36); };

  // ---- Petals
  const PETALS = 110;
  const petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.085, 6), new THREE.MeshStandardMaterial({ color: 0xff9ba0, emissive: 0x7a2a2e, side: THREE.DoubleSide, roughness: 0.7 }), PETALS);
  petals.frustumCulled = false;
  setting.add(petals);
  const drift = Array.from({ length: PETALS }, () => ({ p: new THREE.Vector3((Math.random() - 0.5) * 46, Math.random() * 12, 4 + Math.random() * 30), v: new THREE.Vector3(), s: Math.random() * 6.28 }));

  // ---- The classroom set, built only when it can be seen
  const room3d = view === 'day' ? buildClassroom(DESKS, 5, 'Class 6A') : null;
  if (room3d) { room3d.group.position.x = SET_X; room3d.group.visible = false; scene.add(room3d.group); }
  let marks: Mark[] = Array.from({ length: DESKS }, () => 'PRESENT');

  // ---- Interaction
  const pointer = new THREE.Vector2();
  const tilt = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const at = new THREE.Vector3();
  const push = new THREE.Vector3();
  let pointerActive = false;
  let paused = false;
  let hovered = -1;
  const toPointer = (e: MouseEvent) => new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  const deskUnder = (e: MouseEvent) => {
    if (paused || !onDesk || !room3d?.group.visible) return -1;
    if (e.target instanceof Element && e.target.closest('a, button, .chapter-card')) return -1;
    return room3d.pick(toPointer(e), camera);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointer.copy(toPointer(e));
    pointerActive = true;
    hovered = deskUnder(e);
    document.body.style.cursor = hovered >= 0 ? 'pointer' : '';
    if (reduced) request();
  };
  const onClick = (e: MouseEvent) => { const d = deskUnder(e); if (d >= 0) onDesk?.(d); };

  // ---- Frame
  let target = 0;
  let current = 0;
  let doorOpen = false;
  let doorAngle = 0;
  let intro = reduced ? 1 : 0;
  let frame = 0;
  let last = 0;
  let disposed = false;
  let width = 1;
  let height = 1;
  const shot = new Array<number>(8).fill(0);

  function resize() {
    width = canvas.clientWidth || innerWidth;
    height = canvas.clientHeight || innerHeight;
    ground.resize(...film.resize(width, height));
    camera.aspect = width / height;
    request();
  }

  function pose(t: number, dt: number, time: number) {
    intro = Math.min(1, intro + dt / (target > 0.4 ? 0.8 : 3.4));
    const arrive = 1 - (1 - intro) ** 3;
    const inside = !!room3d && t >= CUT_IN && t < CUT_OUT;
    setting.visible = !inside;
    if (room3d) room3d.group.visible = inside;
    ground.mesh.position.x = inside ? SET_X : 0;
    const look = (ground.mesh.material as THREE.ShaderMaterial).uniforms;
    (look.tint.value as THREE.Color).setHex(inside ? 0x4d5563 : 0x6b7384);
    (look.look.value as THREE.Vector4).set(...(inside ? [0.9, 0.9, 90, 200] : [1.15, 0.85, 50, 240]) as [number, number, number, number]);
    (look.pools.value as THREE.Vector4[]).forEach((p, i) => p.copy(inside ? indoorPools[i] : outdoorPools[i]));
    uniforms.time.value = time;
    const dawn = view === 'door' ? 0 : smooth(t, 4.55, 5.15);
    uniforms.dawn.value = dawn;
    // The building's own lights come up as you arrive.
    const lights = view === 'door' ? 1 : THREE.MathUtils.smoothstep(intro, 0.12, 0.8);
    uniforms.up.value = lights * (1 - dawn * 0.45);
    glass.emissiveIntensity = 1.15 * lights * (1 - dawn * 0.25);
    hallGlass.emissiveIntensity = 1.55 * lights;
    fog.lerpColors(nightFog, dawnFog, dawn);
    moon.color.setHex(dawn > 0.5 ? 0xffb48a : 0x9dbcff);
    moon.intensity = 0.75 + dawn * 0.7;
    hemi.intensity = 0.5 + dawn * 0.5;

    // The tower tells the real time.
    const now = new Date();
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    hands.forEach(({ hour, minute }) => { minute.rotation.z = -(minutes / 60) * Math.PI * 2; hour.rotation.z = -((now.getHours() % 12) + minutes / 60) / 12 * Math.PI * 2; });

    const wantDoor = doorOpen ? 1.55 : view === 'door' ? 0.16 : THREE.MathUtils.smoothstep(t, 1.1, 1.4) * 1.5;
    doorAngle = reduced ? wantDoor : THREE.MathUtils.damp(doorAngle, wantDoor, 3.2, dt);
    doors.forEach(({ hinge, s }) => { hinge.rotation.y = -s * doorAngle; });
    (spill.material as THREE.MeshBasicMaterial).opacity = 0.16 + (doorAngle / 1.5) * 0.5;
    doorLight.intensity = (30 + doorAngle * 34) * lights;

    // Student walking in
    const walk = view === 'door' ? 0 : THREE.MathUtils.clamp(t / 1.35, 0, 1);
    const wz = THREE.MathUtils.lerp(21, 8.7, walk);
    const pace = THREE.MathUtils.clamp(Math.abs(target - current) * 9, 0, 1) * (walk > 0 && walk < 1 ? 1 : 0);
    const step = wz * 2.3;
    const { robot, hips, waist, head, arms, legs } = walker;
    robot.visible = view === 'door' || t < 1.95;
    robot.position.set(view === 'door' ? -3.3 : THREE.MathUtils.lerp(-3.2, -2.6, walk), Math.abs(Math.sin(step)) * 0.03 * pace, view === 'door' ? 8.6 : wz);
    robot.rotation.y = view === 'door' ? Math.PI - 0.5 : -0.12;
    hips.rotation.y = Math.sin(step) * 0.1 * pace;
    waist.rotation.set(-0.05 * pace + Math.sin(time * 1.2) * 0.012, -Math.sin(step) * 0.14 * pace, 0);
    head.rotation.set(-0.12 - tilt.y * 0.18, (view === 'door' ? 0.35 : 0) - tilt.x * 0.5, 0);
    legs.forEach(({ hip, knee, foot, s }) => { const p = step + (s > 0 ? Math.PI : 0); hip.rotation.x = Math.sin(p) * 0.45 * pace; knee.rotation.x = -(0.04 + Math.max(0, Math.cos(p + 0.4)) * 0.8 * pace); foot.rotation.x = 0.04 * pace; });
    arms.forEach(({ shoulder, elbow, s }) => { const p = step + (s > 0 ? 0 : Math.PI); shoulder.rotation.set(Math.sin(p) * 0.4 * pace, 0, s * 0.1); elbow.rotation.x = 0.2 + 0.3 * pace; });

    // Application
    const travel = smooth(t, 0.68, 1.04) * 0.5 + smooth(t, 1.42, 1.74) * 0.5;
    sheet.visible = view === 'day' && travel > 0.002 && travel < 0.995 && !inside;
    if (sheet.visible) {
      sheetPath.getPoint(travel, sheet.position);
      sheet.position.y += Math.sin(time * 1.1) * 0.05;
      sheet.scale.setScalar(1 - THREE.MathUtils.smoothstep(travel, 0.62, 1) * 0.6);
      sheet.rotation.y = 0.22 + (1 - Math.min(travel * 2, 1)) * 2.4;
      const stage = t < 1.13 ? 0 : t < 1.32 ? 1 : 2;
      const m = sheet.material as THREE.MeshBasicMaterial;
      if (m.map !== sheets[stage]) m.map = sheets[stage];
      m.opacity = 1 - THREE.MathUtils.smoothstep(travel, 0.85, 1);
    }

    // Classes light up; the new student finds one
    labels.forEach(({ g, glow, tag }, i) => {
      const on = THREE.MathUtils.smoothstep(t, 1.72 + i * 0.045, 1.9 + i * 0.045) * (1 - THREE.MathUtils.smoothstep(t, 2.5, 2.66));
      g.visible = view === 'day' && on > 0.01;
      glow.opacity = on * (i ? 0.16 : 0.2 + THREE.MathUtils.smoothstep(t, 2.32, 2.42) * 0.65);
      tag.opacity = on;
    });
    const flight = smooth(t, 1.95, 2.38);
    spark.visible = view === 'day' && flight > 0 && flight < 1;
    if (spark.visible) sparkPath.getPoint(flight, spark.position);

    if (inside && room3d) {
      room3d.set(marks.map((m, i) => (t > 2.78 + i * 0.012 ? m : null)));
      room3d.update(dt, time, hovered, reduced);
    }

    // City links and the ways home
    const link = view === 'day' ? smooth(t, 3.76, 4.1) * (1 - smooth(t, 4.5, 4.75)) : 0;
    links.forEach((l, i) => {
      reveal(l, link);
      l.beads.forEach((s, n) => { s.visible = link > 0.95; l.curve.getPoint((time * 0.13 + n * 0.5 + i * 0.13) % 1, s.position); });
    });
    beacon.visible = link > 0.01;
    roster.visible = link > 0.01;
    (roster.material as THREE.MeshBasicMaterial).opacity = link;
    roster.position.y = 27 + Math.sin(time * 0.7) * 0.4;
    const home = view === 'day' ? smooth(t, 4.8, 5.2) : 0;
    ways.forEach((w) => reveal(w, home));

    // Air
    if (!reduced) mist.forEach((m, i) => { m.position.x = m.userData.x + Math.sin(time * 0.06 + i * 1.7) * 6; });
    ray.setFromCamera(pointer, camera);
    ray.ray.at(16, at);
    drift.forEach((d, i) => {
      if (!reduced) {
        if (pointerActive) { push.copy(d.p).sub(at); const l = push.length(); if (l < 4) d.v.addScaledVector(push.divideScalar(l + 0.01), (4 - l) * dt * 8); }
        d.v.multiplyScalar(Math.exp(-1.6 * dt));
        d.p.addScaledVector(d.v, dt);
        d.p.x += (0.5 + Math.sin(time + d.s) * 0.4) * dt;
        d.p.y -= (0.42 + Math.cos(d.s) * 0.14) * dt;
        if (d.p.y < 0) d.p.y = 12;
        if (d.p.x > 23) d.p.x = -23;
      }
      o.position.copy(d.p); o.rotation.set(d.s + time, d.s * 2 + time * 0.7, 0); o.scale.setScalar(1); o.updateMatrix();
      petals.setMatrixAt(i, o.matrix);
    });
    petals.instanceMatrix.needsUpdate = true;

    // Camera
    if (!reduced) tilt.lerp(pointer, 1 - Math.exp(-2.5 * dt));
    const tall = THREE.MathUtils.clamp((1.15 - camera.aspect) / 0.65, 0, 1);
    if (view === 'door') [-3.6, 2.5, 20.5, 0, 5, 2.4, 42, -1].forEach((v, i) => { shot[i] = v; });
    else shotAt(inside ? INSIDE : t < CUT_IN ? OUTSIDE_A : OUTSIDE_B, t, shot);
    const [x, y, z, tx, ty, tz, fov, side] = shot;
    const hold = view === 'door' ? 0 : 1 - arrive;
    const away = 1 + tall * (inside ? 0.12 : 0.42);
    camera.position.set(tx + (x - tx) * away + tilt.x * (inside ? 0.25 : 0.9) - hold * 7, Math.max(1.1, ty + (y - ty) * away + tilt.y * (inside ? 0.12 : 0.5) + hold * 9), tz + (z - tz) * away + hold * 16);
    camera.lookAt(tx, ty + hold * 3, tz);
    camera.fov = fov + tall * (inside ? 16 : 12);
    camera.setViewOffset(width, height, -side * 0.19 * width * (1 - tall), tall * height * (inside ? 0.2 : 0.22), width, height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const cut = Math.min(Math.abs(t - CUT_IN), Math.abs(t - CUT_OUT));
    film.lens.fade.value = Math.min(1, THREE.MathUtils.smoothstep(cut, 0, 0.035)) * (view === 'door' ? 1 : THREE.MathUtils.smoothstep(intro, 0, 0.18));
    film.lens.time.value = time % 100;
    film.lens.exposure.value = inside ? 0.72 : view === 'door' ? 0.62 : 0.86;
    film.lens.rush.value = reduced ? 0 : THREE.MathUtils.damp(film.lens.rush.value, Math.min(0.5, Math.abs(target - current) * 3), 6, dt);
  }

  function render(now: number) {
    frame = 0;
    if (disposed || paused) return;
    const raw = last ? now - last : 16;
    last = now;
    const dt = Math.min(raw / 1000, 0.05);
    current = reduced ? target : THREE.MathUtils.damp(current, target, 4.6, dt);
    pose(current, dt, reduced ? 0 : now / 1000);
    ground.render(renderer, scene, camera, mist);
    film.render();
    if (!reduced) {
      if (film.tooSlow(raw)) resize();
      request();
    }
  }
  function request() { if (!frame && !disposed && !paused && !document.hidden) frame = requestAnimationFrame(render); }
  const onVisible = () => { last = 0; request(); };
  const onLost = (e: Event) => { e.preventDefault(); canvas.style.opacity = '0'; };
  addEventListener('resize', resize);
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('click', onClick);
  document.addEventListener('visibilitychange', onVisible);
  canvas.addEventListener('webglcontextlost', onLost);
  resize();

  return {
    setTime(t) {
      // With motion off, step from one still view to the next.
      target = reduced ? Math.min(5.3, Math.floor(t + 0.35) + 0.35) : t;
      if (reduced) request();
    },
    setMarks(next) { marks = next; if (reduced) request(); },
    setDoor(open) { doorOpen = open; if (reduced) request(); },
    setPaused(next) { paused = next; if (!next) { last = 0; request(); } },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
      removeEventListener('pointermove', onMove);
      removeEventListener('click', onClick);
      document.removeEventListener('visibilitychange', onVisible);
      canvas.removeEventListener('webglcontextlost', onLost);
      document.body.style.cursor = '';
      sheets.forEach((s) => s.dispose());
      disposeScene(scene);
      ground.dispose();
      film.dispose();
      renderer.dispose();
    },
  };
}
