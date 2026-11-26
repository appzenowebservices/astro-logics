import * as THREE from "three";
import { CAMERA } from "../config";
import { planetaryPan } from "../timeline";
import type { BandUpdate, BandView, HeroBand } from "../types";
import type { SceneData } from "../data/types";

const BACKGROUND_URL = "/scrollsky/atmosphere.jpg";

export interface PlanetaryBand extends HeroBand {
  setData: (data: SceneData) => void;
}

/**
 * Band 02 — the planetary plane.
 *
 * Data-driven: planets, sizes and relationship lines come from the active sky
 * (mundane chart or the user's natal chart). The unit pans horizontally while
 * in view, revealing the aspects.
 */
export function createPlanetaryBand(
  loader: THREE.TextureLoader,
  initialData: SceneData,
): PlanetaryBand {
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

  const content = new THREE.Group();
  content.name = "planetary:content";
  group.add(content);

  // Orbit rings — pure decoration, replaced by data-driven orbits later.
  const orbitMaterial = new THREE.LineBasicMaterial({
    color: 0x0b2534,
    transparent: true,
    opacity: 0.5,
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

  const planetGeometry = new THREE.SphereGeometry(1, 32, 24);
  const planetLayer = new THREE.Group();
  planetLayer.position.z = CAMERA.bandZ + 3;
  content.add(planetLayer);

  let aspectGeometry = new THREE.BufferGeometry();
  let aspectMaterial = new THREE.LineBasicMaterial({
    color: 0xf4efe2,
    transparent: true,
    opacity: 0.75,
  });
  let aspects = new THREE.LineSegments(aspectGeometry, aspectMaterial);
  aspects.position.z = CAMERA.bandZ + 2;
  content.add(aspects);

  let data = initialData;
  let view: BandView = { width: 1, height: 1, aspect: 1 };
  const planetMeshes = new Map<string, THREE.Mesh>();
  const planetBaseY = new Map<string, number>();

  const disposePlanets = () => {
    for (const mesh of planetMeshes.values()) {
      planetLayer.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    planetMeshes.clear();
    planetBaseY.clear();
  };

  const disposeAspects = () => {
    content.remove(aspects);
    aspectGeometry.dispose();
    aspectMaterial.dispose();
  };

  const buildAspects = () => {
    disposeAspects();
    aspectGeometry = new THREE.BufferGeometry();
    aspectGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(data.aspects.length * 6), 3),
    );
    aspectMaterial = new THREE.LineBasicMaterial({
      color: 0xf4efe2,
      transparent: true,
      opacity: 0.75,
    });
    aspects = new THREE.LineSegments(aspectGeometry, aspectMaterial);
    aspects.position.z = CAMERA.bandZ + 2;
    content.add(aspects);
  };

  const buildPlanets = () => {
    disposePlanets();

    data.planets.forEach((planet) => {
      const material = new THREE.MeshBasicMaterial({ color: planet.color });
      const mesh = new THREE.Mesh(planetGeometry, material);
      mesh.name = `planet:${planet.name}`;
      planetLayer.add(mesh);
      planetMeshes.set(planet.name, mesh);
    });

    buildAspects();
  };

  const layout = () => {
    data.planets.forEach((planet, index) => {
      const mesh = planetMeshes.get(planet.name);
      if (!mesh) return;

      // Zodiac longitude → horizontal position across 1.5 screens.
      const x = (planet.longitude / 360 - 0.5) * view.width * 1.5;
      const band = index % 2 === 0 ? 1 : -1;
      const y = band * view.height * (0.12 + (index % 3) * 0.045);

      mesh.position.set(x, y, 0);
      mesh.scale.setScalar(
        Math.max(0.5, (0.028 + planet.strength * 0.034) * view.height),
      );
      planetBaseY.set(planet.name, y);
    });
  };

  const updateAspectGeometry = () => {
    if (data.aspects.length === 0) return;
    const positions = aspectGeometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;

    data.aspects.forEach((aspect, line) => {
      const from = planetMeshes.get(aspect.from);
      const to = planetMeshes.get(aspect.to);
      if (!from || !to) {
        positions.setXYZ(line * 2, 0, 0, 0);
        positions.setXYZ(line * 2 + 1, 0, 0, 0);
        return;
      }
      positions.setXYZ(line * 2, from.position.x, from.position.y, 0);
      positions.setXYZ(line * 2 + 1, to.position.x, to.position.y, 0);
    });
    positions.needsUpdate = true;
  };

  const resize = (next: BandView) => {
    view = next;

    const imageAspect = 16 / 9;
    const width = Math.max(next.width, next.height * imageAspect);
    background.scale.set(width, next.height, 1);

    for (const ring of orbits) {
      const scale = (ring.userData.baseScale as number) * next.height;
      ring.scale.set(scale * 1.55, scale, 1);
    }

    layout();
    updateAspectGeometry();
  };

  const update = ({ time, progress }: BandUpdate) => {
    content.position.x = planetaryPan(progress) * view.width * 2;

    data.planets.forEach((planet, index) => {
      const mesh = planetMeshes.get(planet.name);
      if (!mesh) return;
      const baseY = planetBaseY.get(planet.name) ?? 0;
      mesh.position.y = baseY + Math.sin(time * 0.45 + index * 1.4) * 0.16;
    });

    for (const ring of orbits) {
      ring.rotation.z = time * 0.01;
    }

    updateAspectGeometry();
  };

  const setData = (next: SceneData) => {
    data = next;
    buildPlanets();
    layout();
    updateAspectGeometry();
  };

  const dispose = () => {
    backgroundGeometry.dispose();
    backgroundMaterial.dispose();
    backgroundTexture.dispose();
    orbitGeometry.dispose();
    orbitMaterial.dispose();
    planetGeometry.dispose();
    disposePlanets();
    disposeAspects();
  };

  buildPlanets();

  return { group, resize, update, dispose, setData };
}
