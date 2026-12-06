import * as THREE from 'three';
import type { SwitchBuildMaterials } from './materials';
import {
  addCopperTraceStrip,
  addHexScrew,
  addSmdCap,
  tagStructuralPart,
} from './materials';

export const LANE_Z = [-1.05, -0.45, 0.15, 0.75] as const;
export const CROSSBAR_X = [-0.5, 0.0, 0.5, 1.0] as const;

export const EX_SUBSTRATE: [number, number, number] = [0, -0.36, 0];
export const EX_SERDES_IN: [number, number, number] = [-0.55, 0.24, 0];
export const EX_PIPELINE: [number, number, number] = [-0.22, 0.46, 0];
export const EX_TCAM: [number, number, number] = [-0.15, 0.7, -0.52];
export const EX_CROSSBAR: [number, number, number] = [0, 0.76, 0];
export const EX_BUFFER: [number, number, number] = [0, 0.5, 0.54];
export const EX_EGRESS: [number, number, number] = [0.52, 0.28, 0];
export const EX_CTRL_SHARP: [number, number, number] = [0.28, 0.7, -0.52];
export const EX_METAL: [number, number, number] = [0, 1.38, 0];
export const EX_IHS: [number, number, number] = [0, 2.05, 0];

export interface CrossbarStageOut {
  group: THREE.Group;
  pivot: THREE.Group;
  anchor: THREE.Object3D;
  crosspointMats: THREE.MeshStandardMaterial[];
  crosspointVias: THREE.Mesh[];
}

export interface PipelineTcamOut {
  pipelineGroup: THREE.Group;
  pipelinePivot: THREE.Group;
  pipelineAnchor: THREE.Object3D;
  tcamGroup: THREE.Group;
  tcamPivot: THREE.Group;
  tcamAnchor: THREE.Object3D;
  pipelineLeds: THREE.MeshStandardMaterial[];
  tcamMatchMats: THREE.MeshStandardMaterial[];
}

export interface BufferStageOut {
  group: THREE.Group;
  pivot: THREE.Group;
  anchor: THREE.Object3D;
  queueBars: THREE.Mesh[];
  arbiterLedMat: THREE.MeshStandardMaterial;
}

/**
 * Step 3: 4x4 Layered Copper / Silver-Tin Busbar Crossbar Fabric + 16 MOSFET Gate-Via Crosspoints.
 */
export function buildCrossbarStage(mats: SwitchBuildMaterials): CrossbarStageOut {
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);

  // Machined silicon/metal matrix plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.08, 2.48), mats.anodizedDark);
  base.position.set(0.25, 0.0, -0.15);
  pivot.add(base);

  const waferDeck = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.025, 2.36), mats.siliconWafer);
  waferDeck.position.set(0.25, 0.052, -0.15);
  pivot.add(waferDeck);

  for (const sx of [-0.82, 1.32]) {
    for (const sz of [-1.26, 0.96]) {
      addHexScrew(pivot, sx, 0.06, sz, mats.machinedBrass, 0.72);
    }
  }

  // Lower Layer (M2): 4 Horizontal Brushed-Copper Ingress Busbars along X at LANE_Z
  for (let i = 0; i < 4; i++) {
    const z = LANE_Z[i];
    const hBus = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.055, 0.115), mats.brushedCopper);
    hBus.position.set(0.25, 0.145, z);
    pivot.add(hBus);

    // Ceramic insulating standoffs under each busbar
    for (const cx of [-0.72, 1.22]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.17), mats.ceramicWhite);
      stand.position.set(cx, 0.095, z);
      pivot.add(stand);
    }
  }

  // Upper Layer (M3): 4 Orthogonal Silver-Tin Egress Busbars along Z at CROSSBAR_X (air-gap above M2)
  for (let j = 0; j < 4; j++) {
    const x = CROSSBAR_X[j];
    const vBus = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 2.16), mats.busTinSilver);
    vBus.position.set(x, 0.34, -0.15);
    pivot.add(vBus);

    // Exit tap bridges on the right side for each column
    const tapCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.14), mats.goldPlate);
    tapCap.position.set(x, 0.35, -1.2);
    pivot.add(tapCap);
  }

  // 16 Vertical MOSFET Crosspoint Gate-Via Assemblies at every (i, j) intersection
  const crosspointMats: THREE.MeshStandardMaterial[] = [];
  const crosspointVias: THREE.Mesh[] = [];

  for (let i = 0; i < 4; i++) {
    const z = LANE_Z[i];
    for (let j = 0; j < 4; j++) {
      const x = CROSSBAR_X[j];

      // Outer brass/dark-steel micro-gate collar
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.18), mats.anodizedDark);
      collar.position.set(x, 0.242, z);
      pivot.add(collar);

      // Gold gate ring
      const gateRing = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.022, 0.205), mats.goldPlate);
      gateRing.position.set(x, 0.242, z);
      pivot.add(gateRing);

      // Glowing conductive via pillar bridging Lower Copper Rail (y=0.145) to Upper Silver Rail (y=0.34)
      const isPrimary = (i === 0 && j === 3) || (i === 3 && j === 0);
      const cpMat = new THREE.MeshStandardMaterial({
        color: isPrimary ? 0x4ade80 : 0x38bdf8,
        emissive: isPrimary ? 0x22c55e : 0x0ea5e9,
        emissiveIntensity: isPrimary ? 1.5 : 0.25,
        metalness: 0.35,
        roughness: 0.2,
      });
      const via = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.165, 12), cpMat);
      via.position.set(x, 0.242, z);
      via.userData.preserveMaterial = true;
      via.userData.noShadow = true;
      pivot.add(via);

      crosspointMats.push(cpMat);
      crosspointVias.push(via);
    }
  }

  const anchor = new THREE.Object3D();
  anchor.position.set(0.25, 0.44, -0.15);
  group.add(anchor);

  tagStructuralPart(group, 'crossbar-fabric');
  return { group, pivot, anchor, crosspointMats, crosspointVias };
}

/**
 * Step 4: Open-Frame Hardware Ingress Pipeline (Parser + Serpentine Delay Loops)
 *         + Parallel TCAM / SRAM Lookup Comparator Array.
 */
export function buildPipelineAndTcamStages(mats: SwitchBuildMaterials): PipelineTcamOut {
  // --- A. Ingress Pipeline (X around -2.05 .. -0.95) ---
  const pipelineGroup = new THREE.Group();
  const pipelinePivot = new THREE.Group();
  pipelineGroup.add(pipelinePivot);

  const pipeBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 2.52), mats.anodizedDark);
  pipeBase.position.set(-1.66, 0.0, -0.15);
  pipelinePivot.add(pipeBase);

  const pipeWafer = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.02, 2.42), mats.siliconWafer);
  pipeWafer.position.set(-1.66, 0.05, -0.15);
  pipelinePivot.add(pipeWafer);

  const pipelineLeds: THREE.MeshStandardMaterial[] = [];
  const stageX = [-2.12, -1.66, -1.2];
  const stageColors = [0x38bdf8, 0xf59e0b, 0x22c55e];

  for (let s = 0; s < 3; s++) {
    const sx = stageX[s];
    // Open-frame metallic bridge for each pipeline stage
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 2.28), mats.pipelineFrame);
    frame.position.set(sx, 0.14, -0.15);
    pipelinePivot.add(frame);

    // Top brushed copper bus rails running across each lane
    for (let i = 0; i < 4; i++) {
      const z = LANE_Z[i];
      const trace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.036, 0.095), mats.brushedCopper);
      trace.position.set(sx, 0.245, z);
      pipelinePivot.add(trace);

      // Stage 1: Gold tap fingers peeling header bits north toward TCAM
      if (s === 0) {
        const tap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.14), mats.goldPlate);
        tap.position.set(sx + 0.04, 0.25, z - 0.1);
        pipelinePivot.add(tap);
      }
      // Stage 2: Serpentine copper delay loop (holds payload while TCAM looks up header!)
      if (s === 1) {
        for (let k = -1; k <= 1; k++) {
          const loopBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.18), mats.brightCopper);
          loopBar.position.set(sx + k * 0.08, 0.26, z);
          pipelinePivot.add(loopBar);
        }
      }
      // Stage 3: Output gate latch pins feeding Crossbar
      if (s === 2) {
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.12), mats.tungstenSilver);
        latch.position.set(sx + 0.1, 0.255, z);
        pipelinePivot.add(latch);
      }
    }

    // Clock wave LED strip along top of each pipeline stage
    const ledMat = new THREE.MeshStandardMaterial({
      color: stageColors[s],
      emissive: stageColors[s],
      emissiveIntensity: 1.0,
      roughness: 0.2,
    });
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 2.18), ledMat);
    ledStrip.position.set(sx, 0.275, -0.15);
    ledStrip.userData.preserveMaterial = true;
    ledStrip.userData.noShadow = true;
    pipelinePivot.add(ledStrip);
    pipelineLeds.push(ledMat);
  }

  const pipelineAnchor = new THREE.Object3D();
  pipelineAnchor.position.set(-1.66, 0.36, -0.15);
  pipelineGroup.add(pipelineAnchor);
  tagStructuralPart(pipelineGroup, 'ingress-pipeline');

  // --- B. Parallel TCAM / SRAM Hardware Lookup Bank (Rear-Left, Z around -1.92) ---
  const tcamGroup = new THREE.Group();
  const tcamPivot = new THREE.Group();
  tcamGroup.add(tcamPivot);

  const tcamBase = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.08, 0.92), mats.anodizedDark);
  tcamBase.position.set(-1.05, 0.0, -1.92);
  tcamPivot.add(tcamBase);

  // Left half: 6-Row Parallel TCAM Bit-Comparator Array
  const tcamFrame = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.22, 0.72), mats.tcamFrame);
  tcamFrame.position.set(-1.64, 0.14, -1.92);
  tcamPivot.add(tcamFrame);

  const tcamMatchMats: THREE.MeshStandardMaterial[] = [];
  for (let r = 0; r < 5; r++) {
    const rz = -2.16 + r * 0.12;
    const matchMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.3,
      roughness: 0.22,
    });
    const matchLine = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.032, 0.045), matchMat);
    matchLine.position.set(-1.64, 0.268, rz);
    matchLine.userData.preserveMaterial = true;
    matchLine.userData.noShadow = true;
    tcamPivot.add(matchLine);
    tcamMatchMats.push(matchMat);

    // Copper bit-cell pins along each match line
    for (let c = -2; c <= 2; c++) {
      const cell = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.075), mats.goldPlate);
      cell.position.set(-1.64 + c * 0.21, 0.258, rz);
      tcamPivot.add(cell);
    }
  }

  // Right half: SRAM Hash Table + Priority Encoder outputting Gate-Enable signals to Crossbar
  const sramBody = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 0.72), mats.sramFrame);
  sramBody.position.set(-0.36, 0.15, -1.92);
  tcamPivot.add(sramBody);

  // Gold address bus traces linking Parser -> TCAM -> SRAM -> Crossbar Gate Bus
  addCopperTraceStrip(
    tcamPivot,
    [
      [-1.92, 0.16, -1.32],
      [-1.92, 0.16, -1.56],
    ],
    0.06,
    0.025,
    mats.goldPlate
  );
  addCopperTraceStrip(
    tcamPivot,
    [
      [-0.36, 0.16, -1.56],
      [-0.36, 0.16, -1.32],
      [0.25, 0.16, -1.32],
    ],
    0.055,
    0.025,
    mats.goldPlate
  );

  const tcamAnchor = new THREE.Object3D();
  tcamAnchor.position.set(-1.05, 0.4, -1.92);
  tcamGroup.add(tcamAnchor);
  tagStructuralPart(tcamGroup, 'lookup-tcam');

  return {
    pipelineGroup,
    pipelinePivot,
    pipelineAnchor,
    tcamGroup,
    tcamPivot,
    tcamAnchor,
    pipelineLeds,
    tcamMatchMats,
  };
}

/**
 * Step 5: Shared SRAM Packet Buffer Towers + Conflict Arbiter Bridge.
 */
export function buildBufferStage(mats: SwitchBuildMaterials): BufferStageOut {
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.08, 0.94), mats.anodizedDark);
  base.position.set(0.25, 0.0, 1.66);
  pivot.add(base);

  // Arbiter Control Bridge connecting Crossbar front edge to Shared Buffer
  const arbiter = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.24), mats.bufferFrame);
  arbiter.position.set(0.25, 0.12, 1.24);
  pivot.add(arbiter);

  const arbiterLedMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const arbiterLed = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.03, 0.055), arbiterLedMat);
  arbiterLed.position.set(0.25, 0.215, 1.24);
  arbiterLed.userData.preserveMaterial = true;
  arbiterLed.userData.noShadow = true;
  pivot.add(arbiterLed);

  // 4 Open-Frame 3D SRAM Memory Bank Towers with Live Rising/Falling Queue Occupancy Bars
  const queueBars: THREE.Mesh[] = [];
  const bankXs = [-0.72, -0.07, 0.58, 1.23];

  for (let b = 0; b < 4; b++) {
    const bx = bankXs[b];
    // Metallic cage pillars
    for (const dx of [-0.21, 0.21]) {
      for (const dz of [-0.22, 0.22]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.04), mats.tungstenSilver);
        post.position.set(bx + dx, 0.25, 1.68 + dz);
        pivot.add(post);
      }
    }
    // Top cap frame
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.5), mats.bufferFrame);
    cap.position.set(bx, 0.47, 1.68);
    pivot.add(cap);

    // Copper memory bus trace into the bank
    addCopperTraceStrip(
      pivot,
      [
        [bx, 0.06, 1.18],
        [bx, 0.06, 1.54],
      ],
      0.06,
      0.022,
      mats.brushedCopper
    );

    // Live glowing VOQ occupancy bar inside the open metal cage
    const barMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.35,
      roughness: 0.22,
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), barMat);
    bar.position.set(bx, 0.24, 1.68);
    bar.userData.preserveMaterial = true;
    bar.userData.noShadow = true;
    pivot.add(bar);
    queueBars.push(bar);

    // SMD decoupling cap beside each bank
    addSmdCap(pivot, bx + 0.27, 0.04, 1.46, mats.ceramicWhite, mats.tungstenSilver, 0, 0.9);
  }

  const anchor = new THREE.Object3D();
  anchor.position.set(0.25, 0.48, 1.66);
  group.add(anchor);

  tagStructuralPart(group, 'packet-buffer');
  return { group, pivot, anchor, queueBars, arbiterLedMat };
}
