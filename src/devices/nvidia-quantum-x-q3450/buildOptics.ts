import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import type { ExplodableEntry } from '../../engine/types';
import { CHASSIS_D } from './buildChassis';

export interface OpticsBuildOut {
  elsGroup: THREE.Group;
  shuffleGroup: THREE.Group;
  explodables: ExplodableEntry[];
  elsAnchor: THREE.Object3D;
  shuffleAnchor: THREE.Object3D;
}

export const OPTICS_EXPLODE = {
  elsCage: [0, -0.12, 1.1] as [number, number, number],
  elsSlide: [0, -0.25, 3.15] as [number, number, number],
  shuffleTray: [0, 3.3, 0.95] as [number, number, number],
};

function tagPart(obj: THREE.Object3D, partId: string): void {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

export function buildOptics(materials: MaterialLibrary): OpticsBuildOut {
  const explodables: ExplodableEntry[] = [];

  // =========================================================================
  // 1. 18 × Hot-Swappable External Light Source (ELS) Laser Modules
  //    Arranged in 2 clean front-lower rows × 9 modules = 18 exact modules!
  //    Each module feeds CW 1310nm laser light to 8 ports (18 × 8 = 144 ports).
  // =========================================================================
  const elsGroup = new THREE.Group();
  elsGroup.name = 'ELSModules18';

  const elsCage = new THREE.Mesh(
    new THREE.BoxGeometry(4.12, 0.56, 1.05),
    materials.darkSteel
  );
  elsCage.position.set(0, -0.52, CHASSIS_D / 2 - 0.62);
  elsCage.userData.partId = 'els-modules';
  elsGroup.add(elsCage);
  explodables.push({
    object: elsCage,
    basePos: elsCage.position.clone(),
    explodeDelta: new THREE.Vector3(...OPTICS_EXPLODE.elsCage),
  });

  const elsSlideGroup = new THREE.Group();
  elsSlideGroup.name = 'ELSHotSwapArray';

  const bodyGeo = new THREE.BoxGeometry(0.39, 0.21, 1.08);
  const bezelFaceGeo = new THREE.BoxGeometry(0.41, 0.22, 0.06);
  const latchGeo = new THREE.BoxGeometry(0.28, 0.045, 0.08);
  const ledGeo = new THREE.BoxGeometry(0.04, 0.04, 0.02);

  for (let row = 0; row < 2; row++) {
    const py = row === 0 ? -0.37 : -0.64;
    for (let col = 0; col < 9; col++) {
      const px = -1.76 + col * 0.44;
      const mod = new THREE.Group();
      mod.position.set(px, py, CHASSIS_D / 2 - 0.52);

      const body = new THREE.Mesh(bodyGeo, materials.elsBody);
      mod.add(body);

      // Front hot-swap face plate
      const face = new THREE.Mesh(bezelFaceGeo, materials.chassisDark);
      face.position.z = 0.54;
      mod.add(face);

      // Signature Amber Laser Pull-Latch Bail
      const latch = new THREE.Mesh(latchGeo, materials.elsLatch);
      latch.position.set(0, -0.04, 0.59);
      mod.add(latch);

      // Amber Laser-Active LED
      const led = new THREE.Mesh(ledGeo, materials.ledAmber);
      led.position.set(-0.14, 0.05, 0.575);
      mod.add(led);

      // Rear blind-mate optical ferrule stub
      const rearCoupler = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.09, 0.1),
        materials.goldContact
      );
      rearCoupler.position.z = -0.58;
      mod.add(rearCoupler);

      elsSlideGroup.add(mod);
    }
  }

  const elsAnchor = new THREE.Object3D();
  elsAnchor.position.set(1.32, -0.36, CHASSIS_D / 2 + 0.12);
  elsSlideGroup.add(elsAnchor);

  tagPart(elsSlideGroup, 'els-modules');
  elsGroup.add(elsSlideGroup);

  // Hot-swap slide-out animation on Exploded View!
  explodables.push({
    object: elsSlideGroup,
    basePos: elsSlideGroup.position.clone(),
    explodeDelta: new THREE.Vector3(...OPTICS_EXPLODE.elsSlide),
  });

  // =========================================================================
  // 2. Internal Fiber Shuffle Tray & Organized Optical Ribbon Bundles
  // =========================================================================
  const shuffleGroup = new THREE.Group();
  shuffleGroup.name = 'FiberShuffleTray';

  const trayY = 0.22;

  // Translucent dark optical management tray spanning mid-front to CPO zone
  const trayDeck = new THREE.Mesh(
    new THREE.BoxGeometry(3.86, 0.035, 3.65),
    materials.fiberTray
  );
  trayDeck.position.set(0, trayY, 1.68);
  shuffleGroup.add(trayDeck);

  // Side routing combs / retaining clips
  const combGeo = new THREE.BoxGeometry(0.12, 0.14, 3.5);
  for (const cx of [-1.86, 0, 1.86]) {
    const comb = new THREE.Mesh(combGeo, materials.chassisSilver);
    comb.position.set(cx, trayY + 0.07, 1.68);
    shuffleGroup.add(comb);
  }

  // Fiber Shuffle central cross-connect manifold box
  const shuffleBox = new THREE.Mesh(
    new THREE.BoxGeometry(3.55, 0.12, 0.72),
    materials.chassisDark
  );
  shuffleBox.position.set(0, trayY + 0.08, 2.22);
  shuffleGroup.add(shuffleBox);

  const shuffleAccent = new THREE.Mesh(
    new THREE.BoxGeometry(3.45, 0.025, 0.06),
    materials.nvidiaGreen
  );
  shuffleAccent.position.set(0, trayY + 0.145, 2.55);
  shuffleGroup.add(shuffleAccent);

  // NOTE: Stretchable PM & Data optical fiber bundles are built by cableRoutes.ts
  // so they stay anchored to ELS / COUPE / MPO during explode and share the exact
  // mathematical curve with SignalTracer pulses.

  const shuffleAnchor = new THREE.Object3D();
  shuffleAnchor.position.set(-0.55, trayY + 0.18, 2.22);
  shuffleGroup.add(shuffleAnchor);

  tagPart(shuffleGroup, 'fiber-shuffle');
  explodables.push({
    object: shuffleGroup,
    basePos: shuffleGroup.position.clone(),
    explodeDelta: new THREE.Vector3(...OPTICS_EXPLODE.shuffleTray),
  });

  return {
    elsGroup,
    shuffleGroup,
    explodables,
    elsAnchor,
    shuffleAnchor,
  };
}
