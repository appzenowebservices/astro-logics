"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import {
  COSMIC_BASE,
  COSMIC_MANIFEST_URL,
  COSMIC_OVERLAY_URL,
  KAALPURUSHA_MODEL_URL,
} from "./assets";
import type { SceneSignal } from "../prashanSignal";

const BOARD_Z = -50;

const PLATES = [
  { id: "sky", order: 0, parallax: 0 },
  { id: "zodiac", order: 1, parallax: 0.01 },
  { id: "clouds", order: 2, parallax: 0.03 },
  { id: "figure", order: 3, parallax: 0.055 },
  { id: "orbit", order: 4, parallax: 0.08 },
  { id: "horizon", order: 6, parallax: 0.11 },
  { id: "ground", order: 7, parallax: 0.14 },
  { id: "trees", order: 9, parallax: 0.2 },
  { id: "rocks", order: 10, parallax: 0.24 },
  { id: "frame", order: 12, parallax: 0.02 },
] as const;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface SpriteEntry {
  name: string;
  box: Box;
}

interface Manifest {
  layers: Record<string, { name: string; width: number }>;
  houses: Record<string, SpriteEntry & { sign: string }>;
  planets: Record<string, SpriteEntry>;
}

interface LayerRecord {
  mesh: THREE.Mesh;
  baseY: number;
  baseX: number;
  parallax: number;
  scaleX: number;
  scaleY: number;
  sprite?: { box: Box };
}

export default function HeroCosmicScene({
  signal,
}: {
  /**
   * Scalar read-out of the operator layer for the current cast. The scene
   * maps manifestation to the figure's halo and tension to its breathing.
   */
  signal?: SceneSignal;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const resetRef = useRef<(() => void) | null>(null);
  const signalRef = useRef<SceneSignal>({ manifestation: 0.5, tension: 0.5 });
  const [focusedSign, setFocusedSign] = useState<string | null>(null);

  useEffect(() => {
    if (signal) signalRef.current = signal;
  }, [signal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#efe6d2");

    scene.add(new THREE.AmbientLight(0xffffff, 3));
    const keyLight = new THREE.DirectionalLight(0xffe9c4, 2.4);
    keyLight.position.set(4, 8, 6);
    scene.add(keyLight);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    camera.position.set(0, 0, 0);

    const loader = new THREE.TextureLoader();
    const board = new THREE.Group();
    scene.add(board);

    const layers: LayerRecord[] = [];
    const houseMeshes: Array<THREE.Mesh & { sign?: string }> = [];
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const cameraTarget = new THREE.Vector3(0, 0, 0);
    const focusedRef = { current: null as null | { x: number; y: number } };
    const progressRef = { current: 0 };
    const hoveredRef = { current: null as THREE.Mesh | null };

    let boardWidth = 1;
    let boardHeight = 1;
    let viewportWidth = 1;
    let viewportHeight = 1;
    let frame = 0;
    let running = false;
    const clock = new THREE.Clock();

    const visibleHeightAt = (z: number) =>
      2 * Math.tan((camera.fov * Math.PI) / 360) * Math.abs(z);

    const addPlate = (
      id: string,
      order: number,
      parallax: number,
      sprite?: { box: Box; name: string },
    ) => {
      const texture = loader.load(
        `${COSMIC_BASE}/${sprite?.name ?? id}.webp`,
        () => {
          layout();
          render();
        },
      );
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;

      const geometry = new THREE.PlaneGeometry(1, 1);
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      mesh.position.z = BOARD_Z + order * 0.05 + (sprite ? 5 : 0);
      board.add(mesh);

      const record: LayerRecord = {
        mesh,
        baseX: 0,
        baseY: 0,
        parallax,
        scaleX: 1,
        scaleY: 1,
        sprite: sprite ? { box: sprite.box } : undefined,
      };
      layers.push(record);
      return record;
    };

    let zodiacMesh: THREE.Mesh | null = null;
    for (const plate of PLATES) {
      const layer = addPlate(plate.id, plate.order, plate.parallax);
      if (plate.id === "zodiac") zodiacMesh = layer.mesh;
    }

    const layout = () => {
      viewportWidth = container.clientWidth || window.innerWidth;
      viewportHeight = container.clientHeight || window.innerHeight;

      renderer.setSize(viewportWidth, viewportHeight, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";

      camera.aspect = viewportWidth / Math.max(1, viewportHeight);
      camera.updateProjectionMatrix();

      const visibleHeight = visibleHeightAt(BOARD_Z);
      const visibleWidth = visibleHeight * camera.aspect;
      const cover = Math.max(visibleWidth, visibleHeight) * 1.65;
      boardWidth = cover;
      boardHeight = cover;

      for (const layer of layers) {
        if (layer.sprite) {
          const { box } = layer.sprite;
          layer.scaleX = box.width * boardWidth;
          layer.scaleY = box.height * boardHeight;
          layer.baseX = (box.left + box.width / 2 - 0.5) * boardWidth;
          layer.baseY = (0.5 - (box.top + box.height / 2)) * boardHeight;
        } else {
          layer.scaleX = boardWidth;
          layer.scaleY = boardHeight;
          layer.baseX = 0;
          layer.baseY = 0;
        }
        layer.mesh.scale.set(layer.scaleX, layer.scaleY, 1);
        layer.mesh.userData.baseScaleX = layer.scaleX;
        layer.mesh.userData.baseScaleY = layer.scaleY;
        layer.mesh.position.x = layer.baseX;
        layer.mesh.position.y = layer.baseY;
      }

      if (figureModel) placeFigure();
    };

    let figureModel: THREE.Group | null = null;
    let figureNativeHeight = 1;
    let figureNativeMinY = 0;
    let figureFeetY = 0;
    let halo: THREE.Mesh | null = null;

    const placeFigure = () => {
      if (!figureModel) return;
      const targetHeight = boardHeight * 0.14;
      const scale = targetHeight / figureNativeHeight;
      figureModel.scale.setScalar(scale);
      figureFeetY = (0.5 - 0.29) * boardHeight - figureNativeMinY * scale;
      figureModel.position.set(0, figureFeetY, BOARD_Z + 6);

      if (halo) {
        halo.scale.setScalar(boardHeight * 0.04);
        halo.position.set(0, (0.5 - 0.155) * boardHeight, BOARD_Z + 5.9);
      }
    };

    new GLTFLoader().load(
      KAALPURUSHA_MODEL_URL,
      (gltf) => {
        const model = gltf.scene;
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        figureNativeHeight = size.y || 1;
        figureNativeMinY = bounds.min.y;

        model.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.renderOrder = 3;
            const material = child.material as THREE.MeshStandardMaterial;
            if (material) {
              material.color?.set("#0b1626");
              material.roughness = 0.9;
              material.metalness = 0.1;
              material.transparent = true;
              material.depthWrite = false;
            }
          }
        });

        figureModel = model;
        board.add(model);

        if (gltf.animations.length) {
          const mixer = new THREE.AnimationMixer(model);
          const action = mixer.clipAction(gltf.animations[0]!);
          action.play();
          mixer.setTime(0.35);
          mixer.timeScale = 0;
        }

        const flatFigure = layers.find((layer) => layer.mesh.renderOrder === 3);
        if (flatFigure) flatFigure.mesh.visible = false;

        halo = new THREE.Mesh(
          new THREE.TorusGeometry(1, 0.012, 8, 96),
          new THREE.MeshBasicMaterial({
            color: 0xd9b25f,
            transparent: true,
            opacity: 0.45,
            depthTest: false,
          }),
        );
        halo.renderOrder = 3;
        board.add(halo);

        placeFigure();
        render();
      },
      undefined,
      (error) => {
        console.error("Kaalpurusha GLB failed:", error);
      },
    );

    const render = () => {
      renderer.render(scene, camera);
    };

    const shimmer = (mesh: THREE.Mesh | null, active: boolean) => {
      if (!mesh) return;
      const sign = (mesh as THREE.Mesh & { sign?: string }).sign;
      if (!sign) return;
      const baseX = (mesh.userData.baseScaleX as number) ?? mesh.scale.x;
      const baseY = (mesh.userData.baseScaleY as number) ?? mesh.scale.y;
      mesh.scale.set(
        baseX * (active ? 1.04 : 1),
        baseY * (active ? 1.04 : 1),
        1,
      );
    };

    const pointerToNdc = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handleMove = (event: PointerEvent) => {
      pointerToNdc(event);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(houseMeshes, false)[0];
      const next = (hit?.object as THREE.Mesh) ?? null;

      if (next !== hoveredRef.current) {
        shimmer(hoveredRef.current, false);
        shimmer(next, true);
        hoveredRef.current = next;
        renderer.domElement.style.cursor = next ? "pointer" : "grab";
      }
    };

    const handleClick = (event: PointerEvent) => {
      pointerToNdc(event);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(houseMeshes, false)[0];
      if (!hit) return;

      const mesh = hit.object as THREE.Mesh & { sign?: string };
      if (!mesh.sign) return;

      focusedRef.current = { x: mesh.position.x, y: mesh.position.y };
      cameraTarget.set(mesh.position.x, mesh.position.y, -30);
      setFocusedSign(mesh.sign);
    };

    const resetView = () => {
      focusedRef.current = null;
      cameraTarget.set(
        0,
        panYFor(progressRef.current),
        -12 + progressRef.current * 22,
      );
      setFocusedSign(null);
    };
    resetRef.current = resetView;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") resetView();
    };

    const panYFor = (progress: number) => {
      const visH = visibleHeightAt(BOARD_Z);
      const range = Math.max(0, (boardHeight - visH) / 2);
      const hold = 0.34;
      const t = Math.min(1, Math.max(0, (progress - hold) / (1 - hold)));
      const eased = t * t * (3 - 2 * t);
      return range - eased * range * 2;
    };

    const heroEl = document.querySelector<HTMLElement>('[data-scene="home"]');

    const scrollProgress = () => {
      if (heroEl) {
        const start = heroEl.offsetTop;
        const range = Math.max(1, heroEl.offsetHeight - window.innerHeight);
        return Math.min(1, Math.max(0, (window.scrollY - start) / range));
      }
      const scrollable = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      return Math.min(1, Math.max(0, window.scrollY / scrollable));
    };

    const tick = () => {
      if (!running) return;
      const delta = clock.getDelta();
      const time = clock.elapsedTime;

      if (!focusedRef.current) {
        const target = scrollProgress();
        progressRef.current +=
          (target - progressRef.current) * Math.min(1, delta * 6);

        const progress = progressRef.current;
        const orbitWindow = 0.42;
        const orbitAmplitude = 0.55;
        const orbitRadius = 38;
        const orbitT = Math.min(1, progress / orbitWindow);
        const theta = Math.sin(orbitT * Math.PI) * orbitAmplitude;

        cameraTarget.x = Math.sin(theta) * orbitRadius;
        cameraTarget.y = panYFor(progress);
        cameraTarget.z =
          -16 + progress * 46 + (Math.cos(theta) - 1) * orbitRadius;

        if (zodiacMesh) {
          zodiacMesh.rotation.z = orbitT * Math.PI * 2;
        }
      }

      camera.position.lerp(cameraTarget, Math.min(1, delta * 4));

      if (!focusedRef.current) {
        camera.lookAt(0, panYFor(progressRef.current), -50);
      } else {
        camera.lookAt(camera.position.x, camera.position.y, -100);
      }

      const progress = progressRef.current;
      const visH = visibleHeightAt(BOARD_Z);
      for (const layer of layers) {
        layer.mesh.position.y =
          layer.baseY + progress * layer.parallax * visH * 0.6;

        if (layer.mesh.renderOrder === 2) {
          layer.mesh.position.x =
            layer.baseX + Math.sin(time * 0.05) * boardWidth * 0.004;
        }

        if (layer.mesh.renderOrder >= 5 && layer.mesh.renderOrder < 6) {
          layer.mesh.position.y +=
            Math.sin(time * 0.45 + layer.mesh.renderOrder * 7) * 0.05;
        }
      }

      if (figureModel) {
        const { manifestation, tension } = signalRef.current;
        const spin = Math.min(1, progress / 0.42);
        figureModel.rotation.y = Math.PI + spin * Math.PI * 2;
        figureModel.position.y =
          figureFeetY + Math.sin(time * 0.55) * (0.08 + tension * 0.12);
        if (halo) {
          halo.rotation.z = Math.sin(time * (0.2 + tension * 0.5)) * 0.05;
          const material = halo.material as THREE.MeshBasicMaterial;
          material.opacity = 0.28 + manifestation * 0.42;
        }
      }

      renderer.render(scene, camera);
      frame = window.requestAnimationFrame(tick);
    };

    const start = () => {
      if (running) return;
      running = true;
      clock.getDelta();
      frame = window.requestAnimationFrame(tick);
    };

    const stop = () => {
      running = false;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    };

    const handleVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onResize = () => {
      layout();
      render();
    };

    renderer.domElement.addEventListener("pointermove", handleMove);
    renderer.domElement.addEventListener("click", handleClick);
    window.addEventListener("keydown", handleKey);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", handleVisibility);

    layout();
    start();

    // ── Manifest + sprites ─────────────────────────────────────────────
    let disposed = false;

    fetch(COSMIC_MANIFEST_URL)
      .then((response) => response.json())
      .then((manifest: Manifest) => {
        if (disposed) return;

        const planetOrder = 5;
        Object.entries(manifest.planets).forEach(([name, sprite], index) => {
          addPlate(name, planetOrder + index * 0.01, 0.025, {
            name: sprite.name,
            box: sprite.box,
          });
        });

        const houseOrder = 8;
        Object.entries(manifest.houses).forEach(([key, sprite], index) => {
          const layer = addPlate(key, houseOrder + index * 0.01, 0.045, {
            name: sprite.name,
            box: sprite.box,
          });
          layer.mesh.userData.sign = sprite.sign;
          (layer.mesh as THREE.Mesh & { sign?: string }).sign = sprite.sign;
          houseMeshes.push(layer.mesh as THREE.Mesh & { sign?: string });
        });

        layout();
        render();
      })
      .catch((error) => {
        console.error("Cosmic manifest failed:", error);
      });

    return () => {
      disposed = true;
      stop();
      resetRef.current = null;
      renderer.domElement.removeEventListener("pointermove", handleMove);
      renderer.domElement.removeEventListener("click", handleClick);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", handleVisibility);

      for (const layer of layers) {
        layer.mesh.geometry.dispose();
        const material = layer.mesh.material as THREE.MeshBasicMaterial;
        material.map?.dispose();
        material.dispose();
      }

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <>
      <div
        ref={containerRef}
        className="fixed inset-0 z-0 overflow-hidden bg-[var(--color-primary-light)]"
      />
      <div
        aria-hidden="true"
        style={{ backgroundImage: `url(${COSMIC_OVERLAY_URL})` }}
        className="pointer-events-none fixed inset-0 z-[1] bg-cover bg-center opacity-30 mix-blend-multiply"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(15,21,36,0.42))]"
      />

      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-[var(--color-primary-dark)]/15 bg-[var(--color-primary-light)]/90 px-4 py-2 shadow-sm backdrop-blur-sm">
          <span className="text-[10px] font-extrabold tracking-[0.18em] text-[var(--color-primary-dark)]/60 uppercase">
            {focusedSign
              ? `${focusedSign} · house focus`
              : "Click a house to enter its domain"}
          </span>
          {focusedSign && (
            <button
              type="button"
              onClick={() => resetRef.current?.()}
              className="rounded-full bg-[var(--color-primary-dark)] px-3 py-1 text-[9px] font-black tracking-[0.14em] text-[var(--color-primary-light)] uppercase"
            >
              Overview
            </button>
          )}
        </div>
      </div>
    </>
  );
}
