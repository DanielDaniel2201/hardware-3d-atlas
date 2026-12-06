import * as THREE from 'three';
import type { FlowControlPoint, FlowRoute } from '../../engine/types';
import {
  CROSSBAR_X,
  EX_BUFFER,
  EX_CROSSBAR,
  EX_CTRL_SHARP,
  EX_EGRESS,
  EX_PIPELINE,
  EX_SERDES_IN,
  EX_TCAM,
  LANE_Z,
} from './buildFabricStages';

export interface PacketSimTargets {
  pipelineLeds: THREE.MeshStandardMaterial[];
  tcamMatchMats: THREE.MeshStandardMaterial[];
  crosspointMats: THREE.MeshStandardMaterial[];
  queueBars: THREE.Mesh[];
  arbiterLedMat: THREE.MeshStandardMaterial;
  clockLedMat: THREE.MeshStandardMaterial;
  sharpCoreMat: THREE.MeshStandardMaterial;
}

interface PacketTrain {
  group: THREE.Group;
  segments: THREE.Mesh[];
  points: FlowControlPoint[];
  speed: number;
  phaseOffset: number;
  minStep: number; // Tour step index from which this train appears (0-based), or -1 for free-explore
  onlyStep?: number;
}

export interface PacketSimulator {
  group: THREE.Group;
  flowRoutes: FlowRoute[];
  update: (elapsed: number, explodeFactor: number, tourStep: number | null) => void;
}

function samplePolyline(
  points: FlowControlPoint[],
  t: number,
  explodeFactor: number,
  outPos: THREE.Vector3,
  outDir: THREE.Vector3
): void {
  const n = points.length;
  if (n < 2) return;

  const clamped = Math.max(0, Math.min(0.9999, t));
  const scaled = clamped * (n - 1);
  const idx = Math.floor(scaled);
  const localT = scaled - idx;

  const a = points[idx];
  const b = points[Math.min(n - 1, idx + 1)];
  const exA = a.explode ?? [0, 0, 0];
  const exB = b.explode ?? [0, 0, 0];

  const ax = a.pos[0] + exA[0] * explodeFactor;
  const ay = a.pos[1] + exA[1] * explodeFactor;
  const az = a.pos[2] + exA[2] * explodeFactor;

  const bx = b.pos[0] + exB[0] * explodeFactor;
  const by = b.pos[1] + exB[1] * explodeFactor;
  const bz = b.pos[2] + exB[2] * explodeFactor;

  outPos.set(
    ax + (bx - ax) * localT,
    ay + (by - ay) * localT,
    az + (bz - az) * localT
  );
  outDir.set(bx - ax, by - ay, bz - az);
  if (outDir.lengthSq() > 1e-6) {
    outDir.normalize();
  }
}

function createPacketTrainMesh(
  payloadColorHex: number,
  headerColorHex = 0xf59e0b
): { group: THREE.Group; segments: THREE.Mesh[] } {
  const group = new THREE.Group();
  const segments: THREE.Mesh[] = [];

  // Lead Header prism (amber) + 3 Payload data blocks
  const headMat = new THREE.MeshBasicMaterial({ color: headerColorHex });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.088), headMat);
  head.userData.preserveMaterial = true;
  head.userData.noShadow = true;
  group.add(head);
  segments.push(head);

  const payMat = new THREE.MeshBasicMaterial({ color: payloadColorHex });
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.044, 0.072), payMat);
    seg.userData.preserveMaterial = true;
    seg.userData.noShadow = true;
    group.add(seg);
    segments.push(seg);
  }

  return { group, segments };
}

export function createPacketSimulator(targets: PacketSimTargets): PacketSimulator {
  const group = new THREE.Group();
  group.name = 'SwitchPacketSimulator';

  // Canonical paths matching exact copper busbars & explode deltas
  const pathCrossbarA: FlowControlPoint[] = [
    { pos: [-0.82, 0.21, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[3], 0.21, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[3], 0.4, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[3], 0.4, LANE_Z[3]], explode: EX_CROSSBAR },
    { pos: [1.34, 0.4, LANE_Z[3]], explode: EX_CROSSBAR },
  ];

  const pathCrossbarB: FlowControlPoint[] = [
    { pos: [-0.82, 0.21, LANE_Z[3]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[0], 0.21, LANE_Z[3]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[0], 0.4, LANE_Z[3]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[0], 0.4, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [1.34, 0.4, LANE_Z[0]], explode: EX_CROSSBAR },
  ];

  const pathFullUnicastA: FlowControlPoint[] = [
    { pos: [-4.05, 0.19, LANE_Z[0]], explode: EX_SERDES_IN },
    { pos: [-2.85, 0.22, LANE_Z[0]], explode: EX_SERDES_IN },
    { pos: [-2.12, 0.3, LANE_Z[0]], explode: EX_PIPELINE },
    { pos: [-1.12, 0.3, LANE_Z[0]], explode: EX_PIPELINE },
    { pos: [-0.72, 0.21, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[3], 0.21, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[3], 0.4, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[3], 0.4, LANE_Z[3]], explode: EX_CROSSBAR },
    { pos: [2.14, 0.32, LANE_Z[3]], explode: EX_EGRESS },
    { pos: [3.38, 0.32, LANE_Z[3]], explode: EX_EGRESS },
    { pos: [4.12, 0.19, LANE_Z[3]], explode: EX_EGRESS },
  ];

  const pathFullUnicastB: FlowControlPoint[] = [
    { pos: [-4.05, 0.19, LANE_Z[3]], explode: EX_SERDES_IN },
    { pos: [-2.85, 0.22, LANE_Z[3]], explode: EX_SERDES_IN },
    { pos: [-2.12, 0.3, LANE_Z[3]], explode: EX_PIPELINE },
    { pos: [-1.12, 0.3, LANE_Z[3]], explode: EX_PIPELINE },
    { pos: [-0.72, 0.21, LANE_Z[3]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[0], 0.21, LANE_Z[3]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[0], 0.4, LANE_Z[3]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[0], 0.4, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [2.14, 0.32, LANE_Z[0]], explode: EX_EGRESS },
    { pos: [3.38, 0.32, LANE_Z[0]], explode: EX_EGRESS },
    { pos: [4.12, 0.19, LANE_Z[0]], explode: EX_EGRESS },
  ];

  const pathLookupQuery: FlowControlPoint[] = [
    { pos: [-2.08, 0.3, LANE_Z[0]], explode: EX_PIPELINE },
    { pos: [-1.92, 0.34, -1.52], explode: EX_TCAM },
    { pos: [-1.64, 0.34, -1.92], explode: EX_TCAM },
    { pos: [-0.36, 0.34, -1.92], explode: EX_TCAM },
    { pos: [-0.36, 0.34, -1.32], explode: EX_TCAM },
    { pos: [CROSSBAR_X[3], 0.38, LANE_Z[0]], explode: EX_CROSSBAR },
  ];

  const pathBufferDetour: FlowControlPoint[] = [
    { pos: [-0.8, 0.21, LANE_Z[1]], explode: EX_CROSSBAR },
    { pos: [CROSSBAR_X[1], 0.21, LANE_Z[1]], explode: EX_CROSSBAR },
    { pos: [0.25, 0.26, 1.24], explode: EX_BUFFER },
    { pos: [-0.07, 0.42, 1.68], explode: EX_BUFFER },
    { pos: [0.58, 0.42, 1.68], explode: EX_BUFFER },
    { pos: [0.58, 0.26, 1.24], explode: EX_BUFFER },
    { pos: [CROSSBAR_X[2], 0.4, LANE_Z[2]], explode: EX_CROSSBAR },
    { pos: [1.34, 0.4, LANE_Z[2]], explode: EX_CROSSBAR },
  ];

  const pathSharpCompute: FlowControlPoint[] = [
    { pos: [CROSSBAR_X[2], 0.4, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [0.72, 0.34, -1.56], explode: EX_CTRL_SHARP },
    { pos: [0.96, 0.4, -1.92], explode: EX_CTRL_SHARP },
    { pos: [1.2, 0.34, -1.56], explode: EX_CTRL_SHARP },
    { pos: [CROSSBAR_X[3], 0.4, LANE_Z[0]], explode: EX_CROSSBAR },
    { pos: [2.14, 0.32, LANE_Z[0]], explode: EX_EGRESS },
  ];

  const pathControlPlane: FlowControlPoint[] = [
    { pos: [2.74, 0.28, -1.92], explode: EX_CTRL_SHARP },
    { pos: [1.78, 0.24, -1.92], explode: EX_CTRL_SHARP },
    { pos: [0.25, 0.32, -2.18], explode: EX_TCAM },
    { pos: [-0.36, 0.34, -1.92], explode: EX_TCAM },
    { pos: [-1.64, 0.34, -1.92], explode: EX_TCAM },
  ];

  // Build SignalTracer FlowRoutes for HUD Flow toggles
  const flowRoutes: FlowRoute[] = [
    {
      id: 'route-crossbar-demo-a',
      flowId: 'crossbar-demo',
      points: pathCrossbarA,
      radius: 0.022,
      pulseRadius: 0.052,
      pulseCount: 4,
      partIds: ['crossbar-fabric'],
      gradientEnd: true,
    },
    {
      id: 'route-crossbar-demo-b',
      flowId: 'crossbar-demo',
      points: pathCrossbarB,
      radius: 0.022,
      pulseRadius: 0.052,
      pulseCount: 4,
      colorOverride: '#38bdf8',
      partIds: ['crossbar-fabric'],
    },
    {
      id: 'route-buffer-demo',
      flowId: 'buffer-demo',
      points: pathBufferDetour,
      radius: 0.024,
      pulseRadius: 0.054,
      pulseCount: 4,
      partIds: ['packet-buffer', 'crossbar-fabric'],
    },
    {
      id: 'route-fast-unicast-a',
      flowId: 'fast-path-unicast',
      points: pathFullUnicastA,
      radius: 0.02,
      pulseRadius: 0.048,
      pulseCount: 5,
      partIds: ['serdes-ingress', 'ingress-pipeline', 'crossbar-fabric', 'egress-serdes'],
      gradientEnd: true,
    },
    {
      id: 'route-fast-unicast-b',
      flowId: 'fast-path-unicast',
      points: pathFullUnicastB,
      radius: 0.02,
      pulseRadius: 0.048,
      pulseCount: 5,
      colorOverride: '#38bdf8',
      partIds: ['serdes-ingress', 'ingress-pipeline', 'crossbar-fabric', 'egress-serdes'],
    },
    {
      id: 'route-lookup-query',
      flowId: 'lookup-query',
      points: pathLookupQuery,
      radius: 0.018,
      pulseRadius: 0.044,
      pulseCount: 3,
      partIds: ['ingress-pipeline', 'lookup-tcam', 'crossbar-fabric'],
    },
    {
      id: 'route-buffer-congestion',
      flowId: 'buffer-congestion',
      points: pathBufferDetour,
      radius: 0.02,
      pulseRadius: 0.046,
      pulseCount: 3,
      partIds: ['crossbar-fabric', 'packet-buffer'],
    },
    {
      id: 'route-sharp-compute',
      flowId: 'sharp-in-network',
      points: pathSharpCompute,
      radius: 0.02,
      pulseRadius: 0.048,
      pulseCount: 3,
      partIds: ['crossbar-fabric', 'control-sharp', 'egress-serdes'],
    },
    {
      id: 'route-control-plane',
      flowId: 'control-plane',
      points: pathControlPlane,
      radius: 0.016,
      pulseRadius: 0.04,
      pulseCount: 3,
      partIds: ['control-sharp', 'lookup-tcam'],
    },
  ];

  // Build 3D Physical Packet Prism Trains riding directly over the copper busbars
  const trains: PacketTrain[] = [];

  const registerTrain = (
    points: FlowControlPoint[],
    payloadHex: number,
    speed: number,
    phaseOffset: number,
    minStep: number,
    onlyStep?: number
  ): void => {
    const { group: tGroup, segments } = createPacketTrainMesh(payloadHex);
    group.add(tGroup);
    trains.push({
      group: tGroup,
      segments,
      points,
      speed,
      phaseOffset,
      minStep,
      onlyStep,
    });
  };

  // Step 3 (index 2): Crossbar-only concurrent trains
  registerTrain(pathCrossbarA, 0x4ade80, 0.34, 0.0, 2, 2);
  registerTrain(pathCrossbarB, 0x38bdf8, 0.34, 0.48, 2, 2);

  // Step 4+ (index 3..): TCAM header query pulse
  registerTrain(pathLookupQuery, 0xf59e0b, 0.42, 0.15, 3);

  // Step 5+ (index 4..): Buffer detour congestion train
  registerTrain(pathBufferDetour, 0xf43f5e, 0.3, 0.25, 4);

  // Step 6+ (index 5..) & Free Explore: Full end-to-end 200G SerDes -> Pipeline -> Crossbar -> Egress trains
  registerTrain(pathFullUnicastA, 0x4ade80, 0.24, 0.0, 5);
  registerTrain(pathFullUnicastB, 0x38bdf8, 0.24, 0.52, 5);

  // Step 7+ (index 6..): SHARP v4 gradient fusion & Control Plane PCIe programming
  registerTrain(pathSharpCompute, 0xa3e635, 0.36, 0.1, 6);
  registerTrain(pathControlPlane, 0xc084fc, 0.22, 0.35, 6);

  const tmpPos = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();

  const update = (elapsed: number, explodeFactor: number, tourStep: number | null): void => {
    // Steps 0 (Relay) and 1 (MOSFET) run their own self-contained primitive packet physics
    const inPrimitiveStep = tourStep === 0 || tourStep === 1;

    for (const tr of trains) {
      let visible = false;
      if (!inPrimitiveStep) {
        if (tourStep === null) {
          visible = tr.onlyStep === undefined;
        } else if (tr.onlyStep !== undefined) {
          visible = tourStep === tr.onlyStep;
        } else {
          visible = tourStep >= tr.minStep;
        }
      }
      tr.group.visible = visible;
      if (!visible) continue;

      const baseT = (elapsed * tr.speed + tr.phaseOffset) % 1;
      for (let s = 0; s < tr.segments.length; s++) {
        const segT = (baseT - s * 0.032 + 1) % 1;
        samplePolyline(tr.points, segT, explodeFactor, tmpPos, tmpDir);
        const seg = tr.segments[s];
        seg.position.copy(tmpPos);
        seg.rotation.y = -Math.atan2(tmpDir.z, tmpDir.x);
      }
    }

    // Causal hardware state animations
    // 1. Staggered clock wave across the 3 Ingress Pipeline stages
    for (let s = 0; s < targets.pipelineLeds.length; s++) {
      targets.pipelineLeds[s].emissiveIntensity =
        0.75 + Math.max(0, Math.sin(elapsed * 5.2 - s * 1.15)) * 1.45;
    }

    // 2. Parallel TCAM Match-Line sweep + winning row flash
    const activeRow = Math.floor(elapsed * 1.4) % targets.tcamMatchMats.length;
    for (let r = 0; r < targets.tcamMatchMats.length; r++) {
      targets.tcamMatchMats[r].emissiveIntensity =
        r === activeRow ? 2.1 + 0.5 * Math.sin(elapsed * 12) : 0.22;
    }

    // 3. Crossbar MOSFET gate-via illumination (primary concurrent crosspoints glow brightly)
    for (let k = 0; k < targets.crosspointMats.length; k++) {
      const isPrimary = k === 3 || k === 12;
      if (isPrimary) {
        targets.crosspointMats[k].emissiveIntensity = 1.65 + Math.sin(elapsed * 5.5 + k) * 0.65;
      } else {
        targets.crosspointMats[k].emissiveIntensity =
          0.2 + Math.max(0, Math.sin(elapsed * 2.6 + k * 0.85)) * 0.55;
      }
    }

    // 4. Shared SRAM VOQ Buffer occupancy towers + Arbiter conflict LED
    for (let b = 0; b < targets.queueBars.length; b++) {
      const fill = 0.25 + 0.72 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + b * 1.15));
      targets.queueBars[b].scale.y = fill;
      targets.queueBars[b].position.y = 0.08 + (0.34 * fill) / 2;
    }
    targets.arbiterLedMat.emissiveIntensity = 1.0 + 0.9 * Math.max(0, Math.sin(elapsed * 6.0));

    // 5. RX SerDes Crystal Clock PLL & SHARP v4 Adder Core pulse
    targets.clockLedMat.emissiveIntensity = 1.1 + 0.7 * Math.sin(elapsed * 8.0);
    targets.sharpCoreMat.emissiveIntensity = 1.1 + 0.85 * Math.sin(elapsed * 4.4);
  };

  return { group, flowRoutes, update };
}
