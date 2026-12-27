import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Batch, nightCity, paintTexture, wear } from './kit';
import { bakePose, createRobot } from './robot';

export type Mark = 'PRESENT' | 'ABSENT' | 'LATE';
const GLOW: Record<Mark, THREE.Color> = {
  PRESENT: new THREE.Color(0.2, 2.0, 1.05), LATE: new THREE.Color(3.4, 1.75, 0.2), ABSENT: new THREE.Color(3.4, 0.35, 0.3),
};
const OFF = new THREE.Color(0.25, 0.5, 0.75);
const GAP_X = 1.95;
const GAP_Z = 1.95;

/** `open` leaves the ceiling off, to look in from above.
 * A real classroom after dark. Robot students face the camera; an empty chair is an absent student. */
export function buildClassroom(count: number, columns: number, title: string, open = false) {
  const group = new THREE.Group();
  const rows = Math.ceil(count / columns);
  const W = columns * GAP_X + 3.2;
  const back = (rows - 1) * GAP_Z + 2.6;
  const front = -7;
  const depth = back - front;
  const mid = (back + front) / 2;
  const H = 3.5;

  const wearMap = wear();
  const wall = new THREE.MeshStandardMaterial({ color: 0x333c4a, roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.55, metalness: 0.6, roughnessMap: wearMap });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a96a6, roughness: 0.4, metalness: 0.85, roughnessMap: wearMap });
  const oak = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.42, roughnessMap: wearMap,
    map: paintTexture(256, 256, (c) => {
      c.fillStyle = '#8a5a34'; c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 260; i += 1) { c.strokeStyle = `rgba(${Math.random() < 0.5 ? '50,26,10' : '190,134,84'},${Math.random() * 0.22})`; c.lineWidth = 0.5 + Math.random() * 2; const y = Math.random() * 256; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(80, y + Math.random() * 8, 170, y - Math.random() * 8, 256, y); c.stroke(); }
    }),
  });
  oak.userData.tile = 1.6;
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.8, 2.1) });
  const city = new THREE.MeshBasicMaterial({ map: nightCity(), color: new THREE.Color(1.25, 1.25, 1.4) });
  const board = new THREE.MeshBasicMaterial({
    map: paintTexture(1024, 384, (c) => {
      const g = c.createLinearGradient(0, 0, 1024, 384); g.addColorStop(0, '#0a2947'); g.addColorStop(1, '#0d1c3c');
      c.fillStyle = g; c.fillRect(0, 0, 1024, 384);
      c.strokeStyle = 'rgba(120,210,255,.16)'; c.lineWidth = 2;
      for (let x = 0; x < 1024; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 384); c.stroke(); }
      for (let y = 0; y < 384; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke(); }
      c.fillStyle = '#e4f6ff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '800 128px "Anybody Variable", sans-serif';
      const wide = c.measureText(title).width;
      if (wide > 900) c.font = `800 ${Math.floor((128 * 900) / wide)}px "Anybody Variable", sans-serif`;
      c.fillText(title, 512, 200);
    }),
    color: new THREE.Color(1.35, 1.35, 1.35),
  });

  const b = new Batch();
  const soft = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.02) => b.put(m, new RoundedBoxGeometry(w, h, d, 1, r), x, y, z);
  // Shell
  b.box(wall, W, H, 0.1, 0, H / 2, back + 0.05);
  b.box(wall, 0.1, H, depth, -W / 2, H / 2, mid);
  b.box(wall, 0.12, 0.8, depth, W / 2, 0.4, mid);
  b.box(wall, 0.12, 0.4, depth, W / 2, H - 0.2, mid);
  if (!open) {
    b.box(dark, W, 0.1, depth, 0, H + 0.05, mid);
    for (let z = front + 1; z < back; z += 2.4) soft(dark, W, 0.2, 0.18, 0, H - 0.1, z);
  }
  if (!open) for (let z = -1.6; z < back; z += GAP_Z * 1.5) for (const x of [-W / 4, W / 4]) { soft(dark, W / 2.6, 0.07, 0.2, x, H - 0.42, z); b.box(lamp, W / 2.7, 0.015, 0.13, x, H - 0.46, z); }
  // Windows over the city
  const panes = Math.max(2, Math.floor(depth / 2.6));
  const step = depth / panes;
  for (let i = 0; i < panes; i += 1) {
    const z = front + (i + 0.5) * step;
    const pane = new THREE.PlaneGeometry(step, 2.35);
    const uv = pane.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k += 1) uv.setX(k, (i + uv.getX(k)) / panes);
    b.put(city, pane, W / 2 + 0.25, 1.95, z, -Math.PI / 2);
    soft(dark, 0.16, 2.4, 0.12, W / 2, 1.95, z + step / 2);
    b.box(dark, 0.06, 2.35, 0.05, W / 2, 1.95, z);
    b.box(dark, 0.06, 0.05, step, W / 2, 2.45, z);
  }
  soft(oak, 0.34, 0.06, depth, W / 2 - 0.12, 0.83, mid);
  // Back wall: smart board between oak shelves
  const boardWidth = Math.min(4.6, W * 0.42);
  soft(dark, boardWidth + 0.16, boardWidth * 0.375 + 0.16, 0.1, 0, 1.95, back - 0.06);
  b.put(board, new THREE.PlaneGeometry(boardWidth, boardWidth * 0.375), 0, 1.95, back - 0.13, Math.PI);
  const shelf = (W - boardWidth) / 2 - 0.5;
  const spines = [0x7d2f2a, 0x2c4a68, 0x8a6a2f, 0x35563f, 0x4d3659, 0xa39a8a].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
  for (const s of [-1, 1]) {
    const cx = s * (boardWidth / 2 + 0.3 + shelf / 2);
    soft(oak, shelf, 2.3, 0.05, cx, 1.2, back - 0.02);
    for (let y = 0; y <= 4; y += 1) soft(oak, shelf, 0.04, 0.32, cx, 0.08 + y * 0.56, back - 0.18, 0.01);
    for (const e of [-1, 1]) soft(oak, 0.05, 2.3, 0.32, cx + e * shelf / 2, 1.2, back - 0.18, 0.01);
    for (let y = 0; y < 4; y += 1) for (let x = -shelf / 2 + 0.08; x < shelf / 2 - 0.1;) {
      const w = 0.03 + Math.random() * 0.035;
      const h = 0.26 + Math.random() * 0.16;
      if (Math.random() < 0.86) b.box(spines[Math.floor(Math.random() * 6)], w, h, 0.2, cx + x, 0.1 + y * 0.56 + h / 2, back - 0.2);
      x += w + 0.004;
    }
  }
  b.box(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.95, 1.4) }), 0.02, 0.025, depth, -W / 2 + 0.07, 0.06, mid);
  // Oak panelling on the near wall
  for (let z = front + 0.4; z < back - 0.3; z += 0.8) soft(oak, 0.06, 1.25, 0.74, -W / 2 + 0.08, 0.72, z, 0.01);

  // Desks and chairs
  // Seen from the front, the first student sits top left, so the room reads like the list.
  const seats = Array.from({ length: count }, (_, i) => new THREE.Vector3(((Math.min(columns, count) - 1) / 2 - (i % columns)) * GAP_X, 0, (rows - 1 - Math.floor(i / columns)) * GAP_Z));
  for (const { x, z } of seats) {
    soft(oak, 1.3, 0.05, 0.66, x, 0.76, z - 0.52, 0.02);
    soft(dark, 1.16, 0.3, 0.03, x, 0.57, z - 0.72, 0.01);
    for (const s of [-1, 1]) { soft(steel, 0.05, 0.74, 0.05, x + s * 0.57, 0.37, z - 0.52); soft(steel, 0.05, 0.04, 0.6, x + s * 0.57, 0.03, z - 0.52); }
    soft(oak, 0.46, 0.04, 0.44, x, 0.46, z + 0.08); soft(oak, 0.46, 0.28, 0.035, x, 0.86, z + 0.32);
    for (const s of [-1, 1]) { b.box(steel, 0.03, 0.46, 0.03, x + s * 0.19, 0.23, z - 0.1); b.box(steel, 0.03, 0.96, 0.03, x + s * 0.19, 0.48, z + 0.29); }
    soft(dark, 0.36, 0.015, 0.25, x + 0.22, 0.795, z - 0.5, 0.006);
  }
  b.into(group);

  // Status light along the front of each desk
  const strips = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.045, 0.02), new THREE.MeshBasicMaterial(), count);
  const tablets = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.31, 0.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(), count);
  const m = new THREE.Matrix4();
  seats.forEach(({ x, z }, i) => {
    strips.setMatrixAt(i, m.makeTranslation(x, 0.68, z - 0.86));
    tablets.setMatrixAt(i, m.makeTranslation(x + 0.22, 0.806, z - 0.5));
    strips.setColorAt(i, OFF);
    tablets.setColorAt(i, OFF);
  });
  group.add(strips, tablets);

  // Students
  const robot = createRobot(count > 24 ? 0.4 : 0.55);
  robot.hips.position.y = 0.62;
  robot.waist.rotation.x = -0.1;
  robot.head.rotation.x = -0.02;
  robot.legs.forEach(({ hip, knee }) => { hip.rotation.x = 1.5; knee.rotation.x = -1.5; });
  robot.arms.forEach(({ shoulder, elbow, s }) => { shoulder.rotation.set(0.55, 0, s * 0.12); elbow.rotation.set(1.05, 0, 0); });
  const crowd = bakePose(robot).map(({ geometry, material }) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });

  // Light
  const key = new THREE.PointLight(0xffd9ae, 17, 14, 1.8);
  key.position.set(-W * 0.18, 3, 0.6);
  const fill = new THREE.PointLight(0xffd9ae, 11, 12, 1.8);
  fill.position.set(W * 0.2, 2.9, back - 1.6);
  const face = new THREE.PointLight(0x9fd0ff, 8, 12, 1.6);
  face.position.set(W * 0.16, 2.2, -4.4);
  group.add(key, fill, face);

  const ray = new THREE.Raycaster();
  const box = new THREE.Box3();
  const hit = new THREE.Vector3();
  const state = seats.map(() => ({ size: 0, lean: 0, glow: OFF.clone(), mark: null as Mark | null }));
  const pose = new THREE.Object3D();

  return {
    group, seats, width: W, back, front,
    set(marks: Array<Mark | null>) { state.forEach((s, i) => { s.mark = marks[i] ?? null; }); },
    /** Returns true while anything is still moving. */
    update(dt: number, time: number, hovered = -1, instant = false) {
      let busy = false;
      state.forEach((s, i) => {
        const size = s.mark === 'ABSENT' ? 0 : 1;
        const lean = s.mark === 'LATE' ? 1 : 0;
        const k = instant ? 1 : 1 - Math.exp(-9 * dt);
        if (Math.abs(s.size - size) + Math.abs(s.lean - lean) > 0.01) busy = true;
        s.size += (size - s.size) * k;
        s.lean += (lean - s.lean) * k;
        s.glow.lerp(s.mark ? GLOW[s.mark] : OFF, k);
        const { x, z } = seats[i];
        // Rises out of the chair a little on arrival, with a slight, uneven breathing.
        pose.position.set(x + s.lean * 0.16, (1 - s.size) * 0.5 + (instant ? 0 : Math.sin(time * 1.3 + i * 1.9) * 0.004), z + 0.06 + s.lean * 0.12);
        pose.rotation.set(0, Math.sin(i * 2.4) * 0.16 + s.lean * 0.5, 0);
        pose.scale.setScalar(Math.max(0.0001, s.size));
        pose.updateMatrix();
        crowd.forEach((c) => c.setMatrixAt(i, pose.matrix));
        const lift = hovered === i ? 2 : 1;
        strips.instanceColor!.setXYZ(i, s.glow.r * lift, s.glow.g * lift, s.glow.b * lift);
        tablets.instanceColor!.setXYZ(i, s.glow.r * 0.3, s.glow.g * 0.3, s.glow.b * 0.3);
      });
      crowd.forEach((c) => { c.instanceMatrix.needsUpdate = true; });
      strips.instanceColor!.needsUpdate = tablets.instanceColor!.needsUpdate = true;
      return busy;
    },
    pick(pointer: THREE.Vector2, camera: THREE.Camera) {
      ray.setFromCamera(pointer, camera);
      let best = -1;
      let near = Infinity;
      seats.forEach(({ x, z }, i) => {
        box.min.set(x - 0.66, 0.1, z - 0.88);
        box.max.set(x + 0.66, 1.5, z + 0.4);
        box.translate(group.position);
        if (ray.ray.intersectBox(box, hit) && hit.distanceTo(ray.ray.origin) < near) { near = hit.distanceTo(ray.ray.origin); best = i; }
      });
      return best;
    },
  };
}
