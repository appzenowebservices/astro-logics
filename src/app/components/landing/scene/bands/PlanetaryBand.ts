import * as THREE from "three";
import { CAMERA, PLANETS, ASPECTS } from "../config";
import { planetaryPan } from "../timeline";
import type { BandUpdate, BandView, HeroBand } from "../types";

const BACKGROUND_URL = "/scrollsky/atmosphere.jpg";

/**
 * Band 02 — the planetary plane.
 *
 * Planets, orbit rings and relationship lines over the atmosphere. The unit
 * pans horizontally while the band is in view, revealing the aspects.
 */
export function createPlanetaryBand(loader: THREE.TextureLoader): HeroBand {
  const group = new THREE.Group();
  group.name = "band:planetary";

  const backgroundTexture = loader.load(BACKGROUND_URL);
  backgroundTexture.colorSpace = THREE.SRGBColorSpace;
  backgroundTexture.wrapS = THREE.ClampToEdgeWrapping;
  backgroundTexture.wrapT = THREE.ClampToEdgeWrapping;

  const backgroundGeometry = new THREE.PlaneGeometry(1, 1);
  const backgroundMaterial = new THREE.MeshBasicMaterial({
    map: backgroundTexture,
  });
  const background = new THREE.Mesh(backgroundGeometry, backgroundMaterial);
  background.position.z = CAMERA.bandZ;
  group.add(background);

  // Everything below pans horizontally as one constellation.
  const content = new THREE.Group();
  content.name = "planetary:content";
  group.add(content);

  // ── Orbits ───────────────────────────────────────────────────────────
  const orbitMaterial = new THREE.LineBasicMaterial({
    color: 0x0b2534,
    transparent: true,
    opacity: 0.55,
  });
  const orbitGeometry = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 160 }, (_, index) => {
      const angle = (index / 160) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0);
    }),
  );

  const orbits = [0.46, 0.34, 0.24].map((scale, index) => {
    const ring = new THREE.LineLoop(orbitGeometry, orbitMaterial);
    ring.position.z = CAMERA.bandZ + 1;
    ring.userData.baseScale = scale + index * 0.02;
    content.add(ring);
    return ring;
  });

  // ── Planets ──────────────────────────────────────────────────────────
  const planetGeometry = new THREE.SphereGeometry(1, 32, 24);
  const planets = PLANETS.map((spec) => {
    const material = new THREE.MeshBasicMaterial({ color: spec.color });
    const mesh = new THREE.Mesh(planetGeometry, material);
    mesh.name = `planet:${spec.name}`;
    mesh.position.z = CAMERA.bandZ + 3;
    mesh.userData.spec = spec;
    content.add(mesh);
    return mesh;
  });

  // ── Relationships ────────────────────────────────────────────────────
  const aspectPositions = new Float32Array(ASPECTS.length * 6);
  const aspectGeometry = new THREE.BufferGeometry();
  aspectGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(aspectPositions, 3),
  );
  const aspectMaterial = new THREE.LineBasicMaterial({
    color: 0xf4efe2,
    transparent: true,
    opacity: 0.75,
  });
  const aspects = new THREE.LineSegments(aspectGeometry, aspectMaterial);
  aspects.position.z = CAMERA.bandZ + 2;
  content.add(aspects);

  let view: BandView = { width: 1, height: 1, aspect: 1 };
  const basePositions: Array<[number, number]> = PLANETS.map(() => [0, 0]);

  const resize = (next: BandView) => {
    view = next;

    const backgroundHeight = next.height;
    const backgroundWidth = next.width;
    const imageAspect = 16 / 9;
    const width = Math.max(backgroundWidth, backgroundHeight * imageAspect);
    background.scale.set(width, next.height, 1);

    for (const ring of orbits) {
      const scale = (ring.userData.baseScale as number) * next.height;
      ring.scale.set(scale * 1.55, scale, 1);
    }

    PLANETS.forEach((spec, index) => {
      const x = spec.x * next.width;
      const y = spec.y * next.height;
      basePositions[index] = [x, y];

      const mesh = planets[index]!;
      const radius = Math.max(0.28, spec.radius * next.height * 0.72);
      mesh.scale.setScalar(radius);
      mesh.position.x = x;
      mesh.position.y = y;
    });

    const positions = aspects.geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    ASPECTS.forEach(([from, to], line) => {
      const start = basePositions[from]!;
      const end = basePositions[to]!;
      positions.setXYZ(line * 2, start[0], start[1], 0);
      positions.setXYZ(line * 2 + 1, end[0], end[1], 0);
    });
    positions.needsUpdate = true;
  };

  const update = ({ time, progress }: BandUpdate) => {
    content.position.x = planetaryPan(progress) * view.width * 2;

    planets.forEach((planet, index) => {
      const [x, y] = basePositions[index]!;
      planet.position.x = x;
      planet.position.y = y + Math.sin(time * 0.45 + index * 1.4) * 0.18;
    });

    for (const ring of orbits) {
      ring.rotation.z = time * 0.01;
    }

    const positions = aspects.geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    ASPECTS.forEach(([from, to], line) => {
      const start = planets[from]!;
      const end = planets[to]!;
      positions.setXYZ(line * 2, start.position.x, start.position.y, 0);
      positions.setXYZ(line * 2 + 1, end.position.x, end.position.y, 0);
    });
    positions.needsUpdate = true;
  };

  const dispose = () => {
    backgroundGeometry.dispose();
    backgroundMaterial.dispose();
    backgroundTexture.dispose();
    orbitGeometry.dispose();
    orbitMaterial.dispose();
    planetGeometry.dispose();
    planets.forEach((planet) => (planet.material as THREE.Material).dispose());
    aspectGeometry.dispose();
    aspectMaterial.dispose();
  };

  return { group, resize, update, dispose };
}
