import type * as THREE from "three";

export interface BandView {
  /** Visible width at the band's content depth. */
  width: number;
  /** Visible height at the band's content depth. */
  height: number;
  aspect: number;
}

export interface BandUpdate {
  time: number;
  progress: number;
  local: number;
}

export interface HeroBand {
  group: THREE.Group;
  resize: (view: BandView) => void;
  update: (state: BandUpdate) => void;
  dispose: () => void;
}
