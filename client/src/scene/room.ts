import * as THREE from 'three';
import { buildClassroom, type Mark } from './classroom';
import { createGround, createPipeline, disposeScene, studioLight } from './kit';

export interface Room { setMarks: (marks: Mark[]) => void; dispose: () => void }

/** The teacher's classroom. It draws only when something changes, so it costs nothing while they read. */
export function createRoom({ canvas, reduced, count, title, onSeat, onPlace }: {
  canvas: HTMLCanvasElement; reduced: boolean; count: number; title: string;
  onSeat: (index: number) => void;
  /** Screen position of each desk front, for the name buttons. */
  onPlace: (points: Array<{ x: number; y: number }>) => void;
}): Room {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const fog = new THREE.Color(0x070d18);
  scene.background = fog;
  scene.environment = studioLight(renderer, [
    { color: [6, 4.8, 3.6], size: [7, 0.1, 0.5], at: [0, 5, 0] }, { color: [1.4, 2.4, 4.4], size: [0.1, 3, 7], at: [7, 2, 0] }, { color: [2, 1.2, 0.6], size: [0.1, 2, 7], at: [-7, 1, 0] },
  ], 0x0a111d);
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xa9c6ff, 0x33261a, 0.55));
  const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 120);
  const film = createPipeline(renderer, scene, camera, { strength: 0.26, radius: 0.55, threshold: 1.5 });
  film.lens.exposure.value = 0.95;
  const columns = canvas.clientWidth < 600 ? Math.min(3, Math.max(count, 2)) : count <= 4 ? Math.max(count, 2) : count <= 15 ? 5 : count <= 24 ? 6 : 7;
  const rows = Math.ceil(count / columns);
  const room = buildClassroom(count, columns, title, true);
  scene.add(room.group);
  const ground = createGround([90, 90], { fog, tint: 0x4a5261, glow: [1.6, 1.2, 0.8], slab: 0.9, wet: 0.9, fogRange: [26, 60] });
  ground.pools.forEach((p, i) => p.set(((i % 3) - 1) * room.width * 0.3, -3 + Math.floor(i / 3) * ((room.back + 3) / 3), 2.4, 0.22));
  scene.add(ground.mesh);

  const pointer = new THREE.Vector2(0, 0);
  const tilt = new THREE.Vector2(0, 0);
  const middle = new THREE.Vector3(0, 0.55, (rows - 1) * 0.82);
  const spot = new THREE.Vector3();
  let hovered = -1;
  let width = 1;
  let height = 1;
  let frame = 0;
  let last = 0;
  let disposed = false;

  function render(now: number) {
    frame = 0;
    if (disposed) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
    last = now;
    const busy = room.update(dt, 0, hovered, reduced);
    if (!reduced) tilt.lerp(pointer, 1 - Math.exp(-5 * dt));
    // Stand back far enough to see every desk.
    const need = Math.max((columns * 1.95 + 0.7) / Math.max(camera.aspect, 0.4), rows * 1.8 + 1.5);
    const distance = need / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) + rows * 0.55;
    const el = 0.74 + rows * 0.016 + tilt.y * 0.05;
    const az = tilt.x * 0.16;
    camera.position.set(middle.x + Math.sin(az) * distance, middle.y + Math.sin(el) * distance, middle.z - Math.cos(az) * Math.cos(el) * distance);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    film.lens.time.value = (now / 1000) % 100;
    ground.render(renderer, scene, camera);
    film.render();
    onPlace(room.seats.map(({ x, z }) => { spot.set(x, 0.3, z - 0.95).project(camera); return { x: (spot.x * 0.5 + 0.5) * width, y: (0.5 - spot.y * 0.5) * height }; }));
    if (busy || tilt.distanceTo(pointer) > 0.004) request(); else last = 0;
  }
  function request() { if (!frame && !disposed) frame = requestAnimationFrame(render); }
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    ground.resize(...film.resize(width, height));
    request();
  }
  const place = (e: PointerEvent | MouseEvent) => { const b = canvas.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const p = place(e);
    if (!reduced) pointer.copy(p);
    hovered = e.target === canvas ? room.pick(p, camera) : -1;
    canvas.style.cursor = hovered >= 0 ? 'pointer' : '';
    request();
  };
  const onLeave = () => { pointer.set(0, 0); hovered = -1; request(); };
  const onClick = (e: MouseEvent) => { const i = room.pick(place(e), camera); if (i >= 0) onSeat(i); };
  const parent = canvas.parentElement!;
  const observer = new ResizeObserver(resize);
  observer.observe(parent);
  parent.addEventListener('pointermove', onMove);
  parent.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('click', onClick);
  resize();

  return {
    setMarks(marks) { room.set(marks); request(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      parent.removeEventListener('pointermove', onMove);
      parent.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
      disposeScene(scene);
      ground.dispose();
      film.dispose();
      renderer.dispose();
    },
  };
}
