import * as THREE from "three";
import { CAMERA } from "../config";
import type { BandUpdate, BandView, HeroBand } from "../types";

const SKY_URL = "/scrollsky/ScrollSky.jpg";
const SKY_ASPECT = 0.25; // 1600 × 6400 panorama

/** Draws the Kaalpurusha placeholder silhouette on a transparent canvas. */
function createSilhouetteTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");

  if (context) {
    context.clearRect(0, 0, 512, 512);
    context.fillStyle = "rgba(7, 22, 38, 0.82)";

    // Head
    context.beginPath();
    context.arc(256, 108, 52, 0, Math.PI * 2);
    context.fill();

    // Torso
    context.beginPath();
    context.moveTo(196, 158);
    context.quadraticCurveTo(162, 268, 192, 330);
    context.quadraticCurveTo(256, 356, 320, 330);
    context.quadraticCurveTo(350, 268, 316, 158);
    context.quadraticCurveTo(256, 136, 196, 158);
    context.fill();

    // Crossed legs
    context.beginPath();
    context.ellipse(256, 350, 152, 62, 0, 0, Math.PI * 2);
    context.fill();

    // Arms resting on the knees
    context.strokeStyle = "rgba(7, 22, 38, 0.82)";
    context.lineWidth = 34;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(202, 186);
    context.quadraticCurveTo(150, 294, 204, 340);
    context.stroke();
    context.beginPath();
    context.moveTo(310, 186);
    context.quadraticCurveTo(362, 294, 308, 340);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Band 01 — the abstract plane.
 *
 * Deep-space panorama, the meditating Kaalpurusha silhouette (placeholder
 * canvas art, replaceable with real illustration) and drifting birds.
 */
export function createAbstractBand(loader: THREE.TextureLoader): HeroBand {
  const group = new THREE.Group();
  group.name = "band:abstract";

  const skyTexture = loader.load(SKY_URL);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  skyTexture.wrapS = THREE.ClampToEdgeWrapping;
  skyTexture.wrapT = THREE.ClampToEdgeWrapping;

  const skyGeometry = new THREE.PlaneGeometry(1, 1);
  const skyMaterial = new THREE.MeshBasicMaterial({ map: skyTexture });
  const sky = new THREE.Mesh(skyGeometry, skyMaterial);
  sky.position.z = CAMERA.skyZ;
  group.add(sky);

  // ── Kaalpurusha placeholder ──────────────────────────────────────────
  const figure = new THREE.Group();
  figure.name = "kaalpurusha:placeholder";

  const haloGeometry = new THREE.TorusGeometry(0.66, 0.008, 8, 96);
  const haloMaterial = new THREE.MeshBasicMaterial({
    color: 0xbcd6e2,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(haloGeometry, haloMaterial);
  halo.rotation.x = Math.PI / 2.8;
  halo.position.y = 0.12;
  figure.add(halo);

  const silhouetteTexture = createSilhouetteTexture();
  const silhouetteGeometry = new THREE.PlaneGeometry(1, 1);
  const silhouetteMaterial = new THREE.MeshBasicMaterial({
    map: silhouetteTexture,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const silhouette = new THREE.Mesh(silhouetteGeometry, silhouetteMaterial);
  figure.add(silhouette);

  figure.position.z = CAMERA.bandZ - 6;
  group.add(figure);

  // ── Birds ────────────────────────────────────────────────────────────
  const birdCount = 14;
  const birdPositions = new Float32Array(birdCount * 3);
  const birdSeeds = Array.from({ length: birdCount }, (_, index) => ({
    x: (index / birdCount) * 2 - 1,
    y: ((index * 37) % 100) / 100 - 0.5,
    speed: 0.012 + ((index * 17) % 9) * 0.002,
    phase: index * 0.7,
  }));

  const birdGeometry = new THREE.BufferGeometry();
  birdGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(birdPositions, 3),
  );
  const birdMaterial = new THREE.PointsMaterial({
    color: 0x08131f,
    size: 0.18,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const birds = new THREE.Points(birdGeometry, birdMaterial);
  birds.position.z = CAMERA.bandZ - 4;
  group.add(birds);

  let view: BandView = { width: 1, height: 1, aspect: 1 };
  let skyBaseY = 0;
  let skyTravel = 0;

  const resize = (next: BandView) => {
    view = next;

    const skyVisibleHeight =
      2 * Math.tan((CAMERA.fov * Math.PI) / 360) * Math.abs(CAMERA.skyZ);
    const skyVisibleWidth = skyVisibleHeight * next.aspect;
    const skyWidth = skyVisibleWidth * 1.02;
    const skyHeight = skyWidth / SKY_ASPECT;

    sky.scale.set(skyWidth, skyHeight, 1);
    skyBaseY = skyVisibleHeight / 2 - skyHeight / 2;
    skyTravel = Math.max(0, skyHeight - skyVisibleHeight);
    sky.position.y = skyBaseY;

    figure.scale.setScalar(next.height * 0.42);
    figure.position.y = -next.height * 0.02;

    const birdWidth = next.width * 1.1;
    const birdHeight = next.height * 0.55;
    const attribute = birds.geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    for (let index = 0; index < birdCount; index += 1) {
      const seed = birdSeeds[index]!;
      attribute.setXYZ(
        index,
        seed.x * birdWidth,
        seed.y * birdHeight + next.height * 0.18,
        0,
      );
    }
    attribute.needsUpdate = true;
  };

  const update = ({ time, local }: BandUpdate) => {
    sky.position.y = skyBaseY + local * skyTravel;

    figure.position.y =
      -view.height * 0.02 + Math.sin(time * 0.6) * view.height * 0.006;
    halo.rotation.z = time * 0.08;

    const attribute = birds.geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    const birdWidth = view.width * 1.1;
    for (let index = 0; index < birdCount; index += 1) {
      const seed = birdSeeds[index]!;
      const x = ((seed.x + time * seed.speed + seed.phase * 0.001) % 1.2) - 0.6;
      attribute.setX(index, x * birdWidth);
      attribute.setY(
        index,
        seed.y * view.height * 0.55 +
          view.height * 0.18 +
          Math.sin(time * 0.5 + seed.phase) * 0.25,
      );
    }
    attribute.needsUpdate = true;
  };

  const dispose = () => {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        const material = object.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material.dispose();
      }
    });
    skyTexture.dispose();
    silhouetteTexture.dispose();
  };

  return { group, resize, update, dispose };
}
