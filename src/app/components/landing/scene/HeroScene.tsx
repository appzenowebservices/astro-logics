"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { BAND_HEIGHT, CAMERA, type BandId } from "./config";
import { bandLocal, bandOffsetY, clamp01, skyLocal } from "./timeline";
import { createAbstractBand } from "./bands/AbstractBand";
import { createPlanetaryBand } from "./bands/PlanetaryBand";
import { createMundaneBand } from "./bands/MundaneBand";

const BAND_IDS: BandId[] = ["abstract", "planetary", "mundane"];

/**
 * Hero scene host.
 *
 * Owns the single WebGL renderer, the three band components and the scroll
 * rig. Bands own their own content and expose resize/update/dispose only, so
 * each one can be iterated on independently.
 */
export default function HeroScene() {
  const containerRef = useRef<HTMLDivElement>(null);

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
    const bands = [
      createAbstractBand(loader),
      createPlanetaryBand(loader),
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
      const target = clamp01(window.scrollY / scrollable);
      progress += (target - progress) * Math.min(1, delta * 6);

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

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[var(--color-primary-dark)]"
    >
      <div ref={containerRef} className="absolute inset-0" />
    </div>
  );
}
