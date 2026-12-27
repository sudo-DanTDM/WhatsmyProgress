import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The ceramic-shelled school robot: hero of the game, and the students in the 3D classrooms. */
export const node = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
export const part = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); parent.add(m); return m; };

/** detail below 1 uses fewer polygons, for crowds. */
export function createRobot(detail = 1) {
  const seg = (n: number) => Math.max(5, Math.round(n * detail));
  const turned = (points: number[][], flat = 1) => new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(seg(18)), seg(24)).scale(1, 1, flat);
  const pad = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, detail < 1 ? 1 : 3, r);
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xc6ced8, roughness: 0.26, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08 });
  const joint = new THREE.MeshStandardMaterial({ color: 0x12161d, roughness: 0.42, metalness: 0.75 });
  const accent = new THREE.MeshPhysicalMaterial({ color: 0xff6a1f, roughness: 0.38, metalness: 0.1, clearcoat: 0.8 });
  const suitGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.9, 2.8) });
  const soleGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.9, 1.35) });

  const robot = new THREE.Group();
  const hips = node(robot, 0, 0.98, 0);
  part(hips, turned([[0.001, -0.13], [0.11, -0.11], [0.155, -0.02], [0.13, 0.07], [0.001, 0.09]], 0.72), joint);
  for (const s of [-1, 1]) part(hips, turned([[0.001, -0.08], [0.075, -0.05], [0.085, 0.03], [0.001, 0.08]], 0.9), shell, s * 0.105, 0, 0.01);
  const waist = node(hips, 0, 0.08, 0);
  for (let i = 0; i < 4; i += 1) part(waist, new THREE.TorusGeometry(0.093 + i * 0.006, 0.021, seg(8), seg(24)).rotateX(Math.PI / 2).scale(1, 1, 0.8), joint, 0, i * 0.036, 0);
  const chest = node(waist, 0, 0.13, 0);
  part(chest, turned([[0.001, -0.02], [0.115, 0], [0.165, 0.12], [0.205, 0.27], [0.18, 0.37], [0.075, 0.42], [0.001, 0.43]], 0.66), shell);
  part(chest, pad(0.07, 0.1, 0.05, 0.02), suitGlow, 0, 0.27, -0.125);
  // School bag
  const bag = node(chest, 0, 0.2, 0.18);
  part(bag, pad(0.3, 0.37, 0.15, 0.055), accent);
  part(bag, pad(0.24, 0.17, 0.05, 0.025), joint, 0, -0.07, 0.075);
  part(bag, pad(0.2, 0.012, 0.012, 0.005), suitGlow, 0, 0.055, 0.079);
  for (const s of [-1, 1]) {
    part(bag, pad(0.018, 0.25, 0.018, 0.008), suitGlow, s * 0.115, 0.02, 0.071);
    const strap = part(chest, new THREE.TorusGeometry(0.15, 0.019, seg(8), seg(24), Math.PI).rotateY(Math.PI / 2).scale(1.1, 1, 1), joint, s * 0.115, 0.25, 0.02);
    strap.rotation.z = -s * 0.08;
  }
  const neck = node(chest, 0, 0.43, 0);
  part(neck, new THREE.CylinderGeometry(0.047, 0.058, 0.1, seg(18)), joint, 0, 0.02, 0);
  const head = node(neck, 0, 0.17, -0.01);
  part(head, new THREE.SphereGeometry(0.135, seg(40), seg(30)).scale(0.92, 1.1, 1.05), shell);
  part(head, new THREE.SphereGeometry(0.128, seg(36), seg(24), 0, Math.PI, 0.9, 1.05).rotateY(Math.PI).scale(0.95, 1.1, 1.13), new THREE.MeshPhysicalMaterial({ color: 0x05070b, roughness: 0.05, metalness: 0.4, clearcoat: 1 }));
  part(head, new THREE.TorusGeometry(0.072, 0.008, seg(10), seg(36)), suitGlow, 0, 0.01, 0.124);
  part(head, new THREE.CylinderGeometry(0.052, 0.052, 0.012, seg(28)).rotateX(Math.PI / 2), joint, 0, 0.01, 0.133);
  for (const s of [-1, 1]) {
    part(head, new THREE.CylinderGeometry(0.046, 0.055, 0.035, seg(26)).rotateZ(Math.PI / 2), joint, s * 0.127, 0, 0);
    part(head, new THREE.CylinderGeometry(0.03, 0.03, 0.042, seg(24)).rotateZ(Math.PI / 2), suitGlow, s * 0.129, 0, 0);
  }

  const arms = [-1, 1].map((s) => {
    const shoulder = node(chest, s * 0.225, 0.33, 0);
    part(shoulder, new THREE.SphereGeometry(0.066, seg(24), seg(18)), joint);
    part(shoulder, new THREE.SphereGeometry(0.089, seg(28), seg(18), 0, Math.PI * 2, 0, 1.5).rotateZ(-s * 0.55), shell, s * 0.014, 0.008, 0);
    part(shoulder, turned([[0.03, 0], [0.051, -0.06], [0.056, -0.14], [0.041, -0.23], [0.028, -0.26]]), shell, s * 0.02, 0, 0);
    const elbow = node(shoulder, s * 0.02, -0.285, 0);
    part(elbow, new THREE.SphereGeometry(0.043, seg(20), seg(14)), joint);
    part(elbow, turned([[0.028, -0.02], [0.05, -0.06], [0.052, -0.12], [0.034, -0.23], [0.026, -0.25]]), shell);
    part(elbow, new THREE.TorusGeometry(0.037, 0.007, seg(8), seg(24)).rotateX(Math.PI / 2), suitGlow, 0, -0.225, 0);
    part(elbow, pad(0.055, 0.1, 0.07, 0.024), joint, 0, -0.3, -0.005);
    return { shoulder, elbow, s };
  });
  const legs = [-1, 1].map((s) => {
    const hip = node(hips, s * 0.1, -0.05, 0);
    part(hip, new THREE.SphereGeometry(0.075, seg(22), seg(16)), joint);
    part(hip, turned([[0.05, -0.02], [0.084, -0.09], [0.083, -0.2], [0.058, -0.36], [0.042, -0.39]], 1.08), shell);
    const knee = node(hip, 0, -0.43, 0);
    part(knee, new THREE.SphereGeometry(0.056, seg(20), seg(14)), joint);
    part(knee, turned([[0.038, -0.03], [0.06, -0.08], [0.066, -0.15], [0.042, -0.31], [0.034, -0.36]], 1.12), shell);
    part(knee, pad(0.016, 0.17, 0.012, 0.005), suitGlow, 0, -0.17, 0.07);
    const foot = node(knee, 0, -0.41, 0);
    part(foot, new THREE.SphereGeometry(0.04, seg(16), seg(12)), joint);
    part(foot, pad(0.1, 0.075, 0.25, 0.034), accent, 0, -0.045, -0.055);
    part(foot, pad(0.104, 0.02, 0.256, 0.009), soleGlow, 0, -0.086, -0.055);
    return { hip, knee, foot, s };
  });

  // Eyes, seen when it faces you
  for (const s of [-1, 1]) part(head, pad(0.022, 0.05, 0.012, 0.005), suitGlow, s * 0.045, 0.012, -0.143);

  return { robot, hips, waist, chest, bag, head, arms, legs, materials: { shell, joint, accent, suitGlow, soleGlow } };
}
export type Robot = ReturnType<typeof createRobot>;

/** Freezes the current pose into one mesh per material, ready to repeat for a whole class. */
export function bakePose({ robot }: Robot) {
  robot.updateMatrixWorld(true);
  const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  robot.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()) as THREE.BufferGeometry;
    g.applyMatrix4(o.matrixWorld);
    groups.set(o.material, [...(groups.get(o.material) ?? []), g]);
    o.geometry.dispose();
  });
  return [...groups].map(([material, list]) => ({ material, geometry: mergeGeometries(list)! }));
}
