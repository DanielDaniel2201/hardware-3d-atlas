import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import type { ExplodableEntry } from '../../engine/types';
import { CHASSIS_D } from './buildChassis';
import { ASIC_CENTERS } from './buildMainboard';

export interface OpticsBuildOut {
  elsGroup: THREE.Group;
  shuffleGroup: THREE.Group;
  explodables: ExplodableEntry[];
  elsAnchor: THREE.Object3D;
  shuffleAnchor: THREE.Object3D;
}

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
    explodeDelta: new THREE.Vector3(0, -0.06, 1.48),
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

  // Amber PM Fiber Bundles (ELS -> Fiber Shuffle -> 4 CPO ASIC clusters)
  for (let i = 0; i < 6; i++) {
    const startX = -1.55 + i * 0.62;
    const targetAsic = ASIC_CENTERS[i % 4];
    const pmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(startX, -0.35, 3.15),
      new THREE.Vector3(startX, trayY + 0.04, 2.8),
      new THREE.Vector3(startX * 0.85, trayY + 0.07, 2.0),
      new THREE.Vector3(targetAsic.x + (i % 2 === 0 ? -0.32 : 0.32), trayY + 0.04, targetAsic.z + 0.6),
      new THREE.Vector3(targetAsic.x + (i % 2 === 0 ? -0.32 : 0.32), -0.42, targetAsic.z + 0.56),
    ]);
    const pmTube = new THREE.Mesh(
      new THREE.TubeGeometry(pmCurve, 28, 0.018, 6, false),
      materials.fiberPM
    );
    shuffleGroup.add(pmTube);
  }

  // Emerald-Green Data Optical Ribbons (4 CPO ASICs -> Fiber Shuffle -> 144× Front MPO banks)
  for (let bank = 0; bank < 6; bank++) {
    const mpoX = -1.68 + bank * 0.672;
    const asic = ASIC_CENTERS[bank < 3 ? (bank % 2 === 0 ? 0 : 2) : (bank % 2 === 0 ? 1 : 3)];
    const offset = ((bank % 3) - 1) * 0.38;

    const dataCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(asic.x + offset, -0.42, asic.z + 0.54),
      new THREE.Vector3(asic.x + offset, trayY + 0.08, asic.z + 0.72),
      new THREE.Vector3((asic.x + mpoX) * 0.5, trayY + 0.11, 2.15),
      new THREE.Vector3(mpoX, trayY + 0.08, 3.35),
      new THREE.Vector3(mpoX, 0.22, CHASSIS_D / 2 - 0.15),
    ]);
    const dataTube = new THREE.Mesh(
      new THREE.TubeGeometry(dataCurve, 32, 0.024, 6, false),
      materials.fiberData
    );
    shuffleGroup.add(dataTube);
  }

  const shuffleAnchor = new THREE.Object3D();
  shuffleAnchor.position.set(-0.55, trayY + 0.18, 2.22);
  shuffleGroup.add(shuffleAnchor);

  tagPart(shuffleGroup, 'fiber-shuffle');
  explodables.push({
    object: shuffleGroup,
    basePos: shuffleGroup.position.clone(),
    explodeDelta: new THREE.Vector3(0, 0.85, 0.35),
  });

  return {
    elsGroup,
    shuffleGroup,
    explodables,
    elsAnchor,
    shuffleAnchor,
  };
}
