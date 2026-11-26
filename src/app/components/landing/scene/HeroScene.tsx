"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { CAMERA, type BandId } from "./config";
import { bandLocal, bandOffsetY, clamp01, skyLocal } from "./timeline";
import { createAbstractBand } from "./bands/AbstractBand";
import { createPlanetaryBand, type PlanetaryBand } from "./bands/PlanetaryBand";
import { createMundaneBand } from "./bands/MundaneBand";
import { fallbackSceneData } from "./data/fallback";
import type { SceneData } from "./data/types";

const BAND_IDS: BandId[] = ["abstract", "planetary", "mundane"];

interface HeroSceneProps {
  /** Live sky data. Falls back to a sample cast until provided. */
  data?: SceneData;
  /** Render inside a positioned parent instead of behind the whole page. */
  embedded?: boolean;
  /** Hold the scene at a fixed progress instead of following page scroll. */
  progressOverride?: number;
}

/**
 * Hero scene host.
 *
 * Owns the single WebGL renderer, the three band components and the scroll
 * rig. Bands only expose resize/update/dispose so each can be iterated on
 * independently.
 */
export default function HeroScene({
  data,
  embedded = false,
  progressOverride,
}: HeroSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const planetaryRef = useRef<PlanetaryBand | null>(null);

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
    scene.background = new THREE.Color("#173247");

    const camera = new THREE.PerspectiveCamera(
      CAMERA.fov,
      1,
      CAMERA.near,
      CAMERA.far,
    );
    camera.position.set(0, 0, 0);

    const loader = new THREE.TextureLoader();
    const planetary = createPlanetaryBand(loader, fallbackSceneData());
    planetaryRef.current = planetary;

    const bands = [
      createAbstractBand(loader),
      planetary,
      createMundaneBand(loader),
    ];

    for (const band of bands) scene.add(band.group);

    const view = { width: 1, height: 1, aspect: 1 };
    let progress = 0;
    let frame = 0;
    let running = false;
    const clock = new THREE.Clock();

    const resize = () => {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      renderer.setSize(width, height, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";

      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();

      const visibleHeight =
        2 * Math.tan((CAMERA.fov * Math.PI) / 360) * Math.abs(CAMERA.bandZ);

      view.height = visibleHeight;
      view.width = visibleHeight * camera.aspect;
      view.aspect = camera.aspect;

      for (const band of bands) band.resize(view);
    };

    const tick = () => {
      if (!running) return;

      const delta = clock.getDelta();
      const time = clock.elapsedTime;

      const scrollable = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const target =
        typeof progressOverride === "number"
          ? clamp01(progressOverride)
          : clamp01(window.scrollY / scrollable);
      progress +=
        typeof progressOverride === "number"
          ? (target - progress) * Math.min(1, delta * 4)
          : (target - progress) * Math.min(1, delta * 6);

      bands.forEach((band, index) => {
        band.group.position.y = bandOffsetY(progress, index);

        const local =
          index === 0
            ? skyLocal(progress)
            : bandLocal(progress, BAND_IDS[index]!);

        band.update({ time, progress, local });
      });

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

    resize();
    start();

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibility);

      for (const band of bands) {
        scene.remove(band.group);
        band.dispose();
      }

      planetaryRef.current = null;

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    if (!data) return;
    planetaryRef.current?.setData(data);
  }, [data]);

  return (
    <div
      aria-hidden="true"
      className={
        embedded
          ? "pointer-events-none absolute inset-0 overflow-hidden bg-[var(--color-primary-dark)]"
          : "pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[var(--color-primary-dark)]"
      }
    >
      <div ref={containerRef} className="absolute inset-0" />
    </div>
  );
}
