import * as THREE from "three";
import { CAMERA, PALETTE } from "../config";
import type { BandUpdate, BandView, HeroBand } from "../types";

const EARTH_URL = "/layers/earth_layer.webp";
const GROUND_URL = "/layers/ground_layer.webp";

/**
 * Band 03 — the mundane plane.
 *
 * The earth rising behind dunes, with a vegetation strip in front. This is the
 * grounded end of the descent.
 */
export function createMundaneBand(loader: THREE.TextureLoader): HeroBand {
  const group = new THREE.Group();
  group.name = "band:mundane";

  // ── Warm ground gradient ─────────────────────────────────────────────
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, "#a4645a");
    gradient.addColorStop(0.55, PALETTE.maroon);
    gradient.addColorStop(1, "#5c2f2c");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 512, 512);
  }
  const backgroundTexture = new THREE.CanvasTexture(canvas);
  backgroundTexture.colorSpace = THREE.SRGBColorSpace;

  const backgroundGeometry = new THREE.PlaneGeometry(1, 1);
  const backgroundMaterial = new THREE.MeshBasicMaterial({
    map: backgroundTexture,
  });
  const background = new THREE.Mesh(backgroundGeometry, backgroundMaterial);
  background.position.z = CAMERA.bandZ;
  group.add(background);

  // ── Layers ───────────────────────────────────────────────────────────
  const earthTexture = loader.load(EARTH_URL);
  earthTexture.colorSpace = THREE.SRGBColorSpace;
  earthTexture.wrapS = THREE.ClampToEdgeWrapping;
  earthTexture.wrapT = THREE.ClampToEdgeWrapping;

  const earthGeometry = new THREE.PlaneGeometry(1, 1);
  const earthMaterial = new THREE.MeshBasicMaterial({
    map: earthTexture,
    transparent: true,
    depthWrite: false,
  });
  const earth = new THREE.Mesh(earthGeometry, earthMaterial);
  earth.position.z = -20;
  group.add(earth);

  const groundTexture = loader.load(GROUND_URL);
  groundTexture.colorSpace = THREE.SRGBColorSpace;
  groundTexture.wrapS = THREE.ClampToEdgeWrapping;
  groundTexture.wrapT = THREE.ClampToEdgeWrapping;

  const groundGeometry = new THREE.PlaneGeometry(1, 1);
  const groundMaterial = new THREE.MeshBasicMaterial({
    map: groundTexture,
    transparent: true,
    depthWrite: false,
  });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.position.z = -12;
  group.add(ground);

  const vegetationGeometry = new THREE.PlaneGeometry(1, 1);
  const vegetationMaterial = new THREE.MeshBasicMaterial({
    color: PALETTE.olive,
    transparent: true,
    opacity: 0.85,
  });
  const vegetation = new THREE.Mesh(vegetationGeometry, vegetationMaterial);
  vegetation.position.z = -8;
  group.add(vegetation);

  let view: BandView = { width: 1, height: 1, aspect: 1 };
  let earthRestY = 0;
  let groundRestY = 0;

  const resize = (next: BandView) => {
    view = next;

    background.scale.set(next.width, next.height, 1);

    const earthVisibleHeight = 2 * Math.tan((CAMERA.fov * Math.PI) / 360) * 20;
    const earthVisibleWidth = earthVisibleHeight * next.aspect;
    const earthWidth = Math.max(
      earthVisibleHeight * 0.75 * (16 / 9),
      earthVisibleWidth * 1.05,
    );
    const earthHeight = earthWidth / (16 / 9);
    earth.scale.set(earthWidth, earthHeight, 1);
    earthRestY =
      -earthVisibleHeight / 2 + earthHeight / 2 + earthVisibleHeight * 0.02;

    const groundVisibleHeight = 2 * Math.tan((CAMERA.fov * Math.PI) / 360) * 12;
    const groundVisibleWidth = groundVisibleHeight * next.aspect;
    const groundWidth = Math.max(
      groundVisibleHeight * 0.68 * (16 / 9),
      groundVisibleWidth * 1.08,
    );
    const groundHeight = groundWidth / (16 / 9);
    ground.scale.set(groundWidth, groundHeight, 1);
    groundRestY = -groundVisibleHeight / 2 + groundHeight / 2;

    vegetation.scale.set(next.width * 1.1, next.height * 0.05, 1);
    vegetation.position.y = -next.height / 2 + next.height * 0.025;
  };

  const update = ({ local }: BandUpdate) => {
    const ease = 1 - Math.pow(1 - local, 2);
    earth.position.y = earthRestY - (1 - ease) * view.height * 0.18;
    ground.position.y = groundRestY - (1 - ease) * view.height * 0.08;
  };

  const dispose = () => {
    backgroundGeometry.dispose();
    backgroundMaterial.dispose();
    backgroundTexture.dispose();
    earthGeometry.dispose();
    earthMaterial.dispose();
    earthTexture.dispose();
    groundGeometry.dispose();
    groundMaterial.dispose();
    groundTexture.dispose();
    vegetationGeometry.dispose();
    vegetationMaterial.dispose();
  };

  return { group, resize, update, dispose };
}
