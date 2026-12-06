import * as THREE from 'three';
import type { SwitchBuildMaterials } from './materials';
import {
  addCopperTraceStrip,
  addHexScrew,
  addSmdCap,
  makePlaqueMaterial,
  tagStructuralPart,
} from './materials';
import { LANE_Z } from './buildFabricStages';

export interface SerdesIoOut {
  rxGroup: THREE.Group;
  rxPivot: THREE.Group;
  rxAnchor: THREE.Object3D;
  egressGroup: THREE.Group;
  egressPivot: THREE.Group;
  egressAnchor: THREE.Object3D;
  clockLedMat: THREE.MeshStandardMaterial;
}

export interface CtrlSharpOut {
  group: THREE.Group;
  pivot: THREE.Group;
  anchor: THREE.Object3D;
  sharpCoreMat: THREE.MeshStandardMaterial;
}

export interface PackageStageOut {
  substrateGroup: THREE.Group;
  substratePivot: THREE.Group;
  substrateAnchor: THREE.Object3D;
  metalGroup: THREE.Group;
  metalPivot: THREE.Group;
  ihsGroup: THREE.Group;
  ihsPivot: THREE.Group;
  ihsMesh: THREE.Mesh;
  plaquesGroup: THREE.Group;
  deckGroup: THREE.Group;
}

/**
 * Step 6: Physical RX 200G SerDes Deserializer + Egress QoS & TX 200G SerDes Serializer.
 */
export function buildSerdesIoStages(mats: SwitchBuildMaterials): SerdesIoOut {
  // --- A. Left RX SerDes Gearbox (X around -3.35) ---
  const rxGroup = new THREE.Group();
  const rxPivot = new THREE.Group();
  rxGroup.add(rxPivot);

  const rxBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 2.94), mats.anodizedDark);
  rxBase.position.set(-3.26, 0.0, -0.22);
  rxPivot.add(rxBase);

  // Crystal Clock Oscillator (PLL) at top-left
  const xtal = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.3), mats.tungstenSilver);
  xtal.position.set(-3.26, 0.14, -1.5);
  rxPivot.add(xtal);

  const clockLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const xtalLed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.06), clockLedMat);
  xtalLed.position.set(-3.26, 0.245, -1.5);
  xtalLed.userData.preserveMaterial = true;
  xtalLed.userData.noShadow = true;
  rxPivot.add(xtalLed);

  for (let i = 0; i < 4; i++) {
    const z = LANE_Z[i];

    // Gold Edge Connector Fingers on outer left edge
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.16), mats.goldPlate);
    finger.position.set(-3.98, 0.1, z);
    rxPivot.add(finger);

    // Differential pair copper S-traces entering the SerDes block
    for (const dz of [-0.045, 0.045]) {
      const diffTrace = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.026, 0.032), mats.brightCopper);
      diffTrace.position.set(-3.68, 0.11, z + dz);
      rxPivot.add(diffTrace);
    }

    // SerDes Deserializer Gearbox metallic block
    const rxBlock = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.42), mats.serdesMetal);
    rxBlock.position.set(-3.24, 0.17, z);
    rxPivot.add(rxBlock);

    // SMD decoupling cap beside each lane
    addSmdCap(rxPivot, -3.62, 0.045, z + 0.17, mats.ceramicWhite, mats.tungstenSilver, 0, 0.85);

    // Parallel fan-out copper busbars feeding Ingress Pipeline (serial -> parallel!)
    for (let b = -1; b <= 1; b++) {
      const pBus = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.032, 0.042), mats.goldPlate);
      pBus.position.set(-2.68, 0.14, z + b * 0.11);
      rxPivot.add(pBus);
    }
  }

  const rxAnchor = new THREE.Object3D();
  rxAnchor.position.set(-3.26, 0.42, -0.15);
  rxGroup.add(rxAnchor);
  tagStructuralPart(rxGroup, 'serdes-ingress');

  // --- B. Right Egress QoS + TX SerDes Serializer (X around +2.18 .. +3.98) ---
  const egressGroup = new THREE.Group();
  const egressPivot = new THREE.Group();
  egressGroup.add(egressPivot);

  // Egress QoS / Header Rewrite block
  const egBase = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.08, 2.52), mats.anodizedDark);
  egBase.position.set(2.14, 0.0, -0.15);
  egressPivot.add(egBase);

  const egBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 2.26), mats.egressFrame);
  egBody.position.set(2.14, 0.16, -0.15);
  egressPivot.add(egBody);

  // TX SerDes Gearbox Base
  const txBase = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 2.94), mats.anodizedDark);
  txBase.position.set(3.38, 0.0, -0.22);
  egressPivot.add(txBase);

  for (let i = 0; i < 4; i++) {
    const z = LANE_Z[i];

    // Copper bridges from Crossbar -> Egress -> TX SerDes
    const bridgeIn = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.09), mats.busTinSilver);
    bridgeIn.position.set(1.56, 0.24, z);
    egressPivot.add(bridgeIn);

    for (let b = -1; b <= 1; b++) {
      const pBus = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.032, 0.042), mats.goldPlate);
      pBus.position.set(2.78, 0.14, z + b * 0.11);
      egressPivot.add(pBus);
    }

    // TX Serializer Gearbox block
    const txBlock = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.42), mats.serdesMetal);
    txBlock.position.set(3.38, 0.17, z);
    egressPivot.add(txBlock);

    // Output Gold Edge Finger
    const outFinger = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.16), mats.goldPlate);
    outFinger.position.set(4.02, 0.1, z);
    egressPivot.add(outFinger);
  }

  const egressAnchor = new THREE.Object3D();
  egressAnchor.position.set(2.8, 0.44, -0.15);
  egressGroup.add(egressAnchor);
  tagStructuralPart(egressGroup, 'egress-serdes');

  return {
    rxGroup,
    rxPivot,
    rxAnchor,
    egressGroup,
    egressPivot,
    egressAnchor,
    clockLedMat,
  };
}

/**
 * Step 7: Control Plane Host CPU Daughter-Card (PCIe) + SHARP v4 Open-Metal In-Network Compute ALU.
 */
export function buildControlAndSharpStage(mats: SwitchBuildMaterials): CtrlSharpOut {
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);

  // --- A. SHARP v4 Open-Metal Hardware Arithmetic Unit (Rear-Center, X = +0.96, Z = -1.92) ---
  const sharpBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.92), mats.anodizedDark);
  sharpBase.position.set(0.96, 0.0, -1.92);
  pivot.add(sharpBase);

  const sharpFrame = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.24, 0.72), mats.sharpFrame);
  sharpFrame.position.set(0.96, 0.16, -1.92);
  pivot.add(sharpFrame);

  // Glowing FP32/BF16 Adder Core inside SHARP v4
  const sharpCoreMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: 0x65a30d,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const sharpCore = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.36), sharpCoreMat);
  sharpCore.position.set(0.96, 0.3, -1.92);
  sharpCore.userData.preserveMaterial = true;
  sharpCore.userData.noShadow = true;
  pivot.add(sharpCore);

  // Dual copper gradient bus traces tapping Crossbar into SHARP
  addCopperTraceStrip(
    pivot,
    [
      [0.72, 0.14, -1.28],
      [0.72, 0.14, -1.56],
    ],
    0.055,
    0.024,
    mats.brightCopper
  );
  addCopperTraceStrip(
    pivot,
    [
      [1.2, 0.14, -1.56],
      [1.2, 0.14, -1.28],
    ],
    0.055,
    0.024,
    mats.brightCopper
  );

  // --- B. External Host CPU Mini-PCB & PCIe Control Bridge (Rear-Right, X = +2.55, Z = -1.92) ---
  const cpuPcb = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.075, 0.96), mats.miniPcb);
  cpuPcb.position.set(2.55, 0.04, -1.92);
  pivot.add(cpuPcb);

  // Nickel IHS Host CPU package on mini-PCB
  const cpuPkg = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.54), mats.tungstenSilver);
  cpuPkg.position.set(2.74, 0.14, -1.92);
  pivot.add(cpuPkg);

  // PCIe Gold Edge Fingers & Control Trace bridging Host CPU -> TCAM
  for (let p = 0; p < 6; p++) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.055), mats.goldPlate);
    pin.position.set(1.78, 0.09, -2.14 + p * 0.09);
    pivot.add(pin);
  }
  addSmdCap(pivot, 2.28, 0.08, -1.68, mats.ceramicWhite, mats.tungstenSilver, 0, 0.9);
  addSmdCap(pivot, 2.28, 0.08, -2.14, mats.ceramicWhite, mats.tungstenSilver, 0, 0.9);

  const anchor = new THREE.Object3D();
  anchor.position.set(1.75, 0.42, -1.92);
  group.add(anchor);

  tagStructuralPart(group, 'control-sharp');
  return { group, pivot, anchor, sharpCoreMat };
}

/**
 * Step 8: 4nm Flip-Chip BGA Organic Substrate, BEOL Copper Power Canopy,
 *         CNC Nickel-Plated Copper IHS Lid, plus Presentation Deck & Front Plaques.
 */
export function buildPackageAndDeckStages(mats: SwitchBuildMaterials): PackageStageOut {
  // --- A. Presentation Base Deck ---
  const deckGroup = new THREE.Group();
  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.12, 6.2), mats.anodizedDark);
  stageDeck.position.set(0, -0.58, 0.05);
  stageDeck.userData.noPick = true;
  deckGroup.add(stageDeck);

  // --- B. Organic BGA Package Substrate + Solder Balls + MLCC Caps ---
  const substrateGroup = new THREE.Group();
  const substratePivot = new THREE.Group();
  substrateGroup.add(substratePivot);

  const bgaBoard = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.16, 5.4), mats.organicSubstrate);
  bgaBoard.position.set(0.05, -0.18, -0.15);
  substratePivot.add(bgaBoard);

  // Perimeter micro MLCC decoupling capacitors
  for (let i = -10; i <= 10; i += 2) {
    addSmdCap(substratePivot, i * 0.36, -0.09, -2.66, mats.ceramicWhite, mats.tungstenSilver, 0, 1.0);
    addSmdCap(substratePivot, i * 0.36, -0.09, 2.36, mats.ceramicWhite, mats.tungstenSilver, 0, 1.0);
  }

  // Visible BGA Solder Ball Grid Array underneath substrate
  const ballGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const ballCountX = 16;
  const ballCountZ = 10;
  const bgaInst = new THREE.InstancedMesh(ballGeo, mats.tungstenSilver, ballCountX * ballCountZ);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let ix = 0; ix < ballCountX; ix++) {
    for (let iz = 0; iz < ballCountZ; iz++) {
      dummy.position.set(-3.9 + ix * 0.52, -0.3, -2.4 + iz * 0.5);
      dummy.updateMatrix();
      bgaInst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  bgaInst.instanceMatrix.needsUpdate = true;
  substratePivot.add(bgaInst);

  const substrateAnchor = new THREE.Object3D();
  substrateAnchor.position.set(0, 0.0, 2.4);
  substrateGroup.add(substrateAnchor);
  tagStructuralPart(substrateGroup, 'asic-package');

  // --- C. Upper BEOL Copper Power & Signal Interconnect Canopy ---
  const metalGroup = new THREE.Group();
  const metalPivot = new THREE.Group();
  metalGroup.add(metalPivot);

  for (let i = -3; i <= 3; i++) {
    const barH = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.032, 0.08), mats.beolCopperCanopy);
    barH.position.set(0.05, 0.72, -0.15 + i * 0.62);
    metalPivot.add(barH);
  }
  for (let j = -4; j <= 4; j++) {
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 4.1), mats.beolCopperCanopy);
    barV.position.set(0.05 + j * 0.84, 0.77, -0.15);
    metalPivot.add(barV);
  }
  tagStructuralPart(metalGroup, 'asic-package');

  // --- D. CNC Nickel-Plated Copper IHS Lid ---
  const ihsGroup = new THREE.Group();
  const ihsPivot = new THREE.Group();
  ihsGroup.add(ihsPivot);

  const ihsMesh = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.24, 5.05), mats.ihsLid);
  ihsMesh.position.set(0.05, 0.96, -0.15);
  ihsPivot.add(ihsMesh);

  for (const sx of [-3.95, 4.05]) {
    for (const sz of [-2.4, 2.1]) {
      addHexScrew(ihsPivot, sx, 1.08, sz, mats.tungstenSilver, 1.05);
    }
  }
  tagStructuralPart(ihsGroup, 'asic-package');

  // --- E. 4 Front Clickable Stage Plaques ---
  const plaquesGroup = new THREE.Group();
  const plaqueDefs: Array<{
    x: number;
    partId: string;
    title: string;
    sub: string;
    badge: string;
    accent: string;
  }> = [
    { x: -3.15, partId: 'serdes-ingress', title: '200G SerDes', sub: '高速串并转换', badge: 'PHY I/O', accent: '#38bdf8' },
    { x: -1.05, partId: 'lookup-tcam', title: 'TCAM 查表', sub: '单周期并行匹配', badge: 'LOOKUP', accent: '#f59e0b' },
    { x: 1.05, partId: 'crossbar-fabric', title: 'Crossbar 矩阵', sub: '无阻塞全互联', badge: 'FABRIC', accent: '#4ade80' },
    { x: 3.15, partId: 'packet-buffer', title: 'Shared SRAM', sub: '共享缓存抗拥塞', badge: 'BUFFER', accent: '#fb7185' },
  ];

  for (const pd of plaqueDefs) {
    const pMat = makePlaqueMaterial(pd.title, pd.sub, pd.badge, pd.accent);
    const pMesh = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.04, 0.72), [
      mats.anodizedDark,
      mats.anodizedDark,
      pMat,
      mats.anodizedDark,
      mats.anodizedDark,
      mats.anodizedDark,
    ]);
    pMesh.position.set(pd.x, -0.44, 2.86);
    pMesh.rotation.x = 0.22;
    tagStructuralPart(pMesh, pd.partId);
    plaquesGroup.add(pMesh);
  }

  return {
    substrateGroup,
    substratePivot,
    substrateAnchor,
    metalGroup,
    metalPivot,
    ihsGroup,
    ihsPivot,
    ihsMesh,
    plaquesGroup,
    deckGroup,
  };
}
