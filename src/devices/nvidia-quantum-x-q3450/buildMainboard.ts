import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import type { ExplodableEntry } from '../../engine/types';

export interface AsicCenter {
  x: number;
  z: number;
  label: string;
}

export const ASIC_CENTERS: AsicCenter[] = [
  { x: -0.96, z: 0.55, label: 'Q3-FL' },
  { x: 0.96, z: 0.55, label: 'Q3-FR' },
  { x: -0.96, z: -1.55, label: 'Q3-RL' },
  { x: 0.96, z: -1.55, label: 'Q3-RR' },
];

export const PCB_TOP_Y = -0.62;

export const MAINBOARD_EXPLODE = {
  coupeFrontLocal: [0, 0.46, 0.42] as [number, number, number],
  coupeRearLocal: [0, 0.46, -0.42] as [number, number, number],
  vrmLeft: [-0.78, 0.52, 0] as [number, number, number],
  vrmRight: [0.78, 0.52, 0] as [number, number, number],
  mgmtBoard: [0, 1.65, -1.65] as [number, number, number],
};

export function getAsicExplodeDelta(center: AsicCenter): [number, number, number] {
  return [
    Math.sign(center.x) * 0.52,
    0.72,
    center.z > 0 ? 0.45 : -0.45,
  ];
}

export function getCoupeWorldExplodeDelta(
  center: AsicCenter,
  isFrontEdge: boolean
): [number, number, number] {
  const base = getAsicExplodeDelta(center);
  const local = isFrontEdge ? MAINBOARD_EXPLODE.coupeFrontLocal : MAINBOARD_EXPLODE.coupeRearLocal;
  return [base[0] + local[0], base[1] + local[1], base[2] + local[2]];
}

export interface MainboardBuildOut {
  mainboardGroup: THREE.Group;
  explodables: ExplodableEntry[];
  asicAnchor: THREE.Object3D;
  coupeAnchor: THREE.Object3D;
  mgmtAnchor: THREE.Object3D;
}

function tagPart(obj: THREE.Object3D, partId: string): void {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

export function buildMainboard(materials: MaterialLibrary): MainboardBuildOut {
  const mainboardGroup = new THREE.Group();
  mainboardGroup.name = 'MainSwitchboard';
  const explodables: ExplodableEntry[] = [];

  // Primary High-Speed 24-Layer Switch PCB
  const pcbMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.06, 0.07, 6.95),
    materials.pcbMain
  );
  pcbMesh.position.set(0, PCB_TOP_Y - 0.035, -0.35);
  pcbMesh.userData.partId = 'quantum3-asic';
  mainboardGroup.add(pcbMesh);

  // Build 4 × Quantum-3 CPO ASIC Packages + Surrounding TSMC COUPE Optical Engines
  const asicAnchor = new THREE.Object3D();
  const coupeAnchor = new THREE.Object3D();

  ASIC_CENTERS.forEach((center, index) => {
    const pkgGroup = new THREE.Group();
    pkgGroup.position.set(center.x, PCB_TOP_Y, center.z);

    // Large organic CPO package substrate (1.54 x 1.54)
    const substrate = new THREE.Mesh(
      new THREE.BoxGeometry(1.56, 0.055, 1.56),
      materials.pcbSubstrate
    );
    substrate.position.y = 0.028;
    substrate.userData.partId = 'quantum3-asic';
    pkgGroup.add(substrate);

    // Metallic package stiffener frame (perimeter)
    const stiffenerMat = materials.chassisSilver;
    const barH = 0.03;
    const barW = 0.06;
    const fBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, barH, barW), stiffenerMat);
    fBar.position.set(0, 0.07, 0.75);
    const bBar = fBar.clone();
    bBar.position.z = -0.75;
    const lBar = new THREE.Mesh(new THREE.BoxGeometry(barW, barH, 1.44), stiffenerMat);
    lBar.position.set(-0.75, 0.07, 0);
    const rBar = lBar.clone();
    rBar.position.x = 0.75;
    for (const b of [fBar, bBar, lBar, rBar]) {
      b.userData.partId = 'quantum3-asic';
      pkgGroup.add(b);
    }

    // Central NVIDIA Quantum-3 Switch ASIC Die (iridescent silicon)
    const interposer = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.035, 0.76),
      materials.darkSteel
    );
    interposer.position.y = 0.072;
    interposer.userData.partId = 'quantum3-asic';
    pkgGroup.add(interposer);

    const asicDie = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.055, 0.66),
      materials.siliconAsic
    );
    asicDie.position.y = 0.115;
    asicDie.userData.partId = 'quantum3-asic';
    pkgGroup.add(asicDie);

    // Micro decoupling capacitors around the ASIC die
    const capGeo = new THREE.BoxGeometry(0.032, 0.022, 0.018);
    for (let i = -3; i <= 3; i++) {
      for (const side of [-1, 1]) {
        const capH = new THREE.Mesh(capGeo, materials.goldContact);
        capH.position.set(i * 0.09, 0.066, side * 0.415);
        capH.userData.partId = 'quantum3-asic';
        pkgGroup.add(capH);
      }
    }

    // 6 × TSMC COUPE Silicon Photonics Optical Engines tightly co-packaged around ASIC
    // (3 along front +Z edge, 3 along rear -Z edge — millimeter-short 200G SerDes link!)
    const frontCoupeGroup = new THREE.Group();
    const rearCoupeGroup = new THREE.Group();
    const enginePositions: Array<{ x: number; z: number; rotY: number; isFront: boolean }> = [
      { x: -0.44, z: 0.56, rotY: 0, isFront: true },
      { x: 0.0, z: 0.56, rotY: 0, isFront: true },
      { x: 0.44, z: 0.56, rotY: 0, isFront: true },
      { x: -0.44, z: -0.56, rotY: Math.PI, isFront: false },
      { x: 0.0, z: -0.56, rotY: Math.PI, isFront: false },
      { x: 0.44, z: -0.56, rotY: Math.PI, isFront: false },
    ];

    for (const ep of enginePositions) {
      const eng = new THREE.Group();
      eng.position.set(ep.x, 0.056, ep.z);
      eng.rotation.y = ep.rotY;

      // 65nm PIC Photonic IC Base
      const pic = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.03, 0.22),
        materials.siliconPhotonics
      );
      pic.position.y = 0.015;
      eng.add(pic);

      // 6nm EIC Electronic IC 3D-stacked (TSMC SoIC COUPE)
      const eic = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.026, 0.14),
        materials.darkSteel
      );
      eic.position.set(0, 0.043, -0.02);
      eng.add(eic);

      // Detachable Micro-Lens Fiber Array Unit (FAU) Optical Coupling Block
      const fau = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.045, 0.09),
        materials.chassisSilver
      );
      fau.position.set(0, 0.068, 0.055);
      eng.add(fau);

      // Glowing Cyan Micro-Ring Modulator (MRM) Indicator Strip
      const mrmStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.012, 0.025),
        materials.ledCyan
      );
      mrmStrip.position.set(0, 0.058, 0.015);
      eng.add(mrmStrip);

      // Ultra-short gold SerDes micro-trace bridge connecting ASIC die to COUPE EIC
      const traceBridge = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.008, 0.14),
        materials.goldContact
      );
      traceBridge.position.set(0, 0.006, -0.15);
      eng.add(traceBridge);

      (ep.isFront ? frontCoupeGroup : rearCoupeGroup).add(eng);
    }

    tagPart(frontCoupeGroup, 'coupe-engine');
    tagPart(rearCoupeGroup, 'coupe-engine');
    pkgGroup.add(frontCoupeGroup);
    pkgGroup.add(rearCoupeGroup);

    // Explode each ASIC package outward + upward, and separate COUPE optical engines further!
    explodables.push(
      {
        object: pkgGroup,
        basePos: pkgGroup.position.clone(),
        explodeDelta: new THREE.Vector3(...getAsicExplodeDelta(center)),
      },
      {
        object: frontCoupeGroup,
        basePos: frontCoupeGroup.position.clone(),
        explodeDelta: new THREE.Vector3(...MAINBOARD_EXPLODE.coupeFrontLocal),
      },
      {
        object: rearCoupeGroup,
        basePos: rearCoupeGroup.position.clone(),
        explodeDelta: new THREE.Vector3(...MAINBOARD_EXPLODE.coupeRearLocal),
      }
    );

    // Attach anchors directly inside exploding sub-groups so callout lines track motion accurately
    if (index === 1) {
      asicAnchor.position.set(0, 0.18, 0);
      pkgGroup.add(asicAnchor);
      coupeAnchor.position.set(0.44, 0.16, 0.56);
      frontCoupeGroup.add(coupeAnchor);
    }

    mainboardGroup.add(pkgGroup);
  });

  // Multi-Phase VRM Power Stages flanking the 4 ASICs (tagged as 'power-busbar')
  const vrmLeftGroup = new THREE.Group();
  const vrmRightGroup = new THREE.Group();
  const vrmCenterGroup = new THREE.Group();
  const chokeGeo = new THREE.BoxGeometry(0.11, 0.1, 0.11);
  const capCylGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.11, 12);

  for (const xPos of [-1.88, 1.88]) {
    const bankGroup = xPos < 0 ? vrmLeftGroup : vrmRightGroup;
    for (let i = 0; i < 16; i++) {
      const zPos = -2.35 + i * 0.23;
      const choke = new THREE.Mesh(chokeGeo, materials.vrmBlock);
      choke.position.set(xPos, PCB_TOP_Y + 0.05, zPos);
      bankGroup.add(choke);

      const cap = new THREE.Mesh(capCylGeo, materials.capacitorSilver);
      cap.position.set(xPos + (xPos > 0 ? -0.12 : 0.12), PCB_TOP_Y + 0.055, zPos);
      bankGroup.add(cap);
    }
  }

  // Central inter-ASIC power distribution copper busbars on PCB
  const innerBusGeo = new THREE.BoxGeometry(0.14, 0.045, 4.4);
  const centerBus = new THREE.Mesh(innerBusGeo, materials.copperBusbar);
  centerBus.position.set(0, PCB_TOP_Y + 0.025, -0.9);
  vrmCenterGroup.add(centerBus);

  tagPart(vrmLeftGroup, 'power-busbar');
  tagPart(vrmRightGroup, 'power-busbar');
  tagPart(vrmCenterGroup, 'power-busbar');
  mainboardGroup.add(vrmLeftGroup);
  mainboardGroup.add(vrmRightGroup);
  mainboardGroup.add(vrmCenterGroup);
  explodables.push(
    {
      object: vrmLeftGroup,
      basePos: vrmLeftGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...MAINBOARD_EXPLODE.vrmLeft),
    },
    {
      object: vrmRightGroup,
      basePos: vrmRightGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...MAINBOARD_EXPLODE.vrmRight),
    }
  );

  // NVOS / BMC Management Control Sub-board (Rear-Center Mezzanine)
  const mgmtGroup = new THREE.Group();
  mgmtGroup.name = 'MgmtControlBoard';
  mgmtGroup.position.set(0, PCB_TOP_Y + 0.16, -3.12);

  const mgmtPcb = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.045, 0.96),
    materials.pcbMgmt
  );
  mgmtGroup.add(mgmtPcb);

  // Standoff pillars
  const pillarGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8);
  for (const px of [-0.78, 0.78]) {
    for (const pz of [-0.4, 0.4]) {
      const p = new THREE.Mesh(pillarGeo, materials.chassisSilver);
      p.position.set(px, -0.08, pz);
      mgmtGroup.add(p);
    }
  }

  // Management CPU + Finned Heatsink
  const cpuHeatsink = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.11, 0.46),
    materials.darkSteel
  );
  cpuHeatsink.position.set(-0.36, 0.075, 0.02);
  mgmtGroup.add(cpuHeatsink);

  for (let f = -4; f <= 4; f++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.06, 0.015),
      materials.chassisSilver
    );
    fin.position.set(-0.36, 0.14, 0.02 + f * 0.048);
    mgmtGroup.add(fin);
  }

  // BMC Controller Chip + DDR SODIMM Module
  const bmcChip = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.035, 0.22),
    materials.vrmBlock
  );
  bmcChip.position.set(0.32, 0.04, 0.18);
  mgmtGroup.add(bmcChip);

  const sodimm = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.04, 0.22),
    materials.pcbSubstrate
  );
  sodimm.position.set(0.35, 0.055, -0.18);
  mgmtGroup.add(sodimm);

  // Rear Management OOB RJ45 + Console Block
  const rj45Block = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.18, 0.24),
    materials.chassisSilver
  );
  rj45Block.position.set(0.12, 0.11, -0.45);
  mgmtGroup.add(rj45Block);

  const mgmtLed = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.02), materials.ledGreen);
  mgmtLed.position.set(0.12, 0.18, -0.575);
  mgmtGroup.add(mgmtLed);

  const mgmtAnchor = new THREE.Object3D();
  mgmtAnchor.position.set(0, 0.24, 0);
  mgmtGroup.add(mgmtAnchor);

  tagPart(mgmtGroup, 'mgmt-board');
  mainboardGroup.add(mgmtGroup);
  explodables.push({
    object: mgmtGroup,
    basePos: mgmtGroup.position.clone(),
    explodeDelta: new THREE.Vector3(...MAINBOARD_EXPLODE.mgmtBoard),
  });

  return {
    mainboardGroup,
    explodables,
    asicAnchor,
    coupeAnchor,
    mgmtAnchor,
  };
}
