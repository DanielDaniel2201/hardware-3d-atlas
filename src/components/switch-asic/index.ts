import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import type {
  DeviceBuildResult,
  DeviceDefinition,
  ExplodableEntry,
  FlowRoute,
} from '../../engine/types';
import {
  SWITCH_ASIC_FLOWS,
  SWITCH_ASIC_LAYERS,
  SWITCH_ASIC_PARTS,
  SWITCH_ASIC_PRESETS,
  SWITCH_ASIC_TOUR,
} from './metadata';

const LANE_Z = [-1.05, -0.45, 0.15, 0.75];
const CROSSBAR_X = [-0.5, 0.0, 0.5, 1.0];

// Shared explode deltas so 3D blocks and SignalTracer flow routes stay 100% locked together
const EX_SUBSTRATE: [number, number, number] = [0, -0.36, 0];
const EX_SERDES_IN: [number, number, number] = [-0.55, 0.24, 0];
const EX_PIPELINE: [number, number, number] = [-0.22, 0.46, 0];
const EX_TCAM: [number, number, number] = [-0.15, 0.7, -0.52];
const EX_CROSSBAR: [number, number, number] = [0, 0.76, 0];
const EX_BUFFER: [number, number, number] = [0, 0.5, 0.54];
const EX_EGRESS: [number, number, number] = [0.52, 0.28, 0];
const EX_CTRL_SHARP: [number, number, number] = [0.28, 0.7, -0.52];
const EX_METAL: [number, number, number] = [0, 1.38, 0];
const EX_IHS: [number, number, number] = [0, 2.05, 0];

interface RevealStage {
  pivot: THREE.Group;
  target: number; // 0 = hidden, 1 = visible
  current: number;
  dropHeight: number;
}

function tagPart(obj: THREE.Object3D, partId: string): void {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

function makePlaqueMaterial(
  title: string,
  subtitle: string,
  badge: string,
  accentHex: string
): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f1623';
  ctx.fillRect(0, 0, 512, 192);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 10);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 12, 504, 176);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(326, 26, 164, 38);
  ctx.fillStyle = accentHex;
  ctx.font = '700 21px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(badge, 408, 52);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px "Inter", "Microsoft YaHei", sans-serif';
  ctx.fillText(title, 24, 68);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 23px "Inter", "Microsoft YaHei", sans-serif';
  ctx.fillText(subtitle, 24, 124);

  ctx.fillStyle = accentHex;
  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.fillText('CLICK TO INSPECT', 24, 165);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.45,
    metalness: 0.2,
  });
}

/**
 * Creates a crisp, distortion-free top-face label matched to the target box's width/depth aspect ratio.
 */
function makeDieLabelMaterial(
  heading: string,
  sub: string,
  bgHex: string,
  accentHex: string,
  aspectRatio = 3.0
): THREE.MeshStandardMaterial {
  const h = 180;
  const w = Math.max(220, Math.min(1024, Math.round(h * aspectRatio)));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (let x = 36; x < w; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 36; y < h; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  const titleSize = Math.min(46, Math.max(26, Math.floor((w * 0.84) / Math.max(5, heading.length * 0.62))));
  const subSize = Math.min(30, Math.max(19, Math.floor((w * 0.86) / Math.max(6, sub.length * 0.82))));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${titleSize}px "JetBrains Mono", "Inter", "Microsoft YaHei", sans-serif`;
  ctx.fillText(heading, w / 2, h * 0.39);

  ctx.fillStyle = accentHex;
  ctx.font = `600 ${subSize}px "Inter", "Microsoft YaHei", sans-serif`;
  ctx.fillText(sub, w / 2, h * 0.72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.28,
    metalness: 0.42,
  });
}

function makeLabeledPlate(
  width: number,
  depth: number,
  heading: string,
  sub: string,
  bgHex: string,
  accentHex: string,
  sideMat: THREE.Material,
  thickness = 0.025
): THREE.Mesh {
  const topMat = makeDieLabelMaterial(heading, sub, bgHex, accentHex, width / depth);
  return new THREE.Mesh(
    new THREE.BoxGeometry(width, thickness, depth),
    [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
  );
}

function makeIhsLidMaterial(): THREE.MeshPhysicalMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 600;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 600);
  grad.addColorStop(0, '#9aa6b5');
  grad.addColorStop(0.5, '#cbd5e1');
  grad.addColorStop(1, '#8c99aa');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 600);

  for (let y = 0; y < 600; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.05)';
    ctx.fillRect(0, y, 1024, 1);
  }

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
  ctx.lineWidth = 8;
  ctx.strokeRect(28, 28, 968, 544);

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(64, 536);
  ctx.lineTo(116, 536);
  ctx.lineTo(64, 484);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.font = '800 54px "JetBrains Mono", "Inter", sans-serif';
  ctx.fillText('NVIDIA QUANTUM-3 CLASS', 512, 230);

  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.font = '700 31px "JetBrains Mono", sans-serif';
  ctx.fillText('115.2T SWITCH ASIC · NON-BLOCKING CROSSBAR', 512, 298);

  ctx.fillStyle = 'rgba(51, 65, 85, 0.65)';
  ctx.font = '600 24px "JetBrains Mono", sans-serif';
  ctx.fillText('FLIP-CHIP BGA  |  TCAM + SHARED MMU  |  SHARP v4 ENGINE', 512, 366);

  ctx.fillStyle = 'rgba(71, 85, 105, 0.6)';
  ctx.font = '500 20px "JetBrains Mono", sans-serif';
  ctx.fillText('4NM SILICON DIE · INTEGRATED HEAT SPREADER (IHS)', 512, 438);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshPhysicalMaterial({
    map: tex,
    metalness: 0.86,
    roughness: 0.24,
    clearcoat: 0.35,
  });
}

function makeSubstrateMaterial(): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e3b2e';
  ctx.fillRect(0, 0, 1024, 640);

  ctx.strokeStyle = 'rgba(118, 185, 0, 0.24)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const x = (i / 41) * 1024;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 640);
    ctx.stroke();
  }
  for (let i = 0; i < 28; i++) {
    const y = (i / 27) * 640;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#eab308';
  for (let i = 0; i < 36; i++) {
    const x = 44 + i * 26.5;
    ctx.fillRect(x, 14, 12, 20);
    ctx.fillRect(x, 606, 12, 20);
  }
  for (let i = 0; i < 20; i++) {
    const y = 52 + i * 28;
    ctx.fillRect(14, y, 22, 12);
    ctx.fillRect(988, y, 22, 12);
  }

  ctx.strokeStyle = 'rgba(234, 179, 8, 0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(72, 58, 880, 524);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.42,
    metalness: 0.3,
  });
}

function buildSwitchAsicRoutes(): FlowRoute[] {
  const routes: FlowRoute[] = [];

  // 0A. Step 1 Demo: Single MOSFET Electronic Switch (Data enters Left -> Gate -> Output A Green)
  routes.push({
    id: 'single-switch-data',
    flowId: 'single-switch-demo',
    radius: 0.028,
    pulseRadius: 0.062,
    pulseCount: 4,
    tubularSegments: 36,
    tubeOpacity: 0.42,
    colorOverride: '#22c55e',
    partIds: ['crossbar-fabric'],
    points: [
      { pos: [-1.1, 0.24, -0.15] },
      { pos: [-0.35, 0.24, -0.15] },
      { pos: [0.25, 0.28, -0.15] },
      { pos: [0.75, 0.24, -0.48] },
      { pos: [1.58, 0.24, -0.48] },
    ],
  });

  // 0B. Step 1 Demo: Gate Control Trigger Signal (0/1 Control pulse hitting MOSFET Gate from rear)
  routes.push({
    id: 'single-switch-gate-ctrl',
    flowId: 'single-switch-demo',
    radius: 0.022,
    pulseRadius: 0.052,
    pulseCount: 3,
    tubularSegments: 24,
    tubeOpacity: 0.38,
    colorOverride: '#f59e0b',
    partIds: ['crossbar-fabric'],
    points: [
      { pos: [0.25, 0.3, -1.06] },
      { pos: [0.25, 0.36, -0.62] },
      { pos: [0.25, 0.42, -0.15] },
    ],
  });

  // 0C. Step 2-4 Demo: Crossbar-Only Simultaneous Diagonal Crossing (no empty-space overflow!)
  routes.push({
    id: 'cb-demo-p1-to-p4',
    flowId: 'crossbar-demo',
    radius: 0.024,
    pulseRadius: 0.056,
    pulseCount: 4,
    tubularSegments: 40,
    tubeOpacity: 0.38,
    colorOverride: '#22c55e',
    partIds: ['crossbar-fabric'],
    points: [
      { pos: [-0.88, 0.24, LANE_Z[0]], explode: EX_CROSSBAR },
      { pos: [0.35, 0.28, LANE_Z[0]], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[3], 0.32, LANE_Z[0]], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[3], 0.44, -0.15], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[3], 0.44, LANE_Z[3]], explode: EX_CROSSBAR },
      { pos: [1.4, 0.44, LANE_Z[3]], explode: EX_CROSSBAR },
    ],
  });
  routes.push({
    id: 'cb-demo-p4-to-p1',
    flowId: 'crossbar-demo',
    radius: 0.024,
    pulseRadius: 0.056,
    pulseCount: 4,
    tubularSegments: 40,
    tubeOpacity: 0.38,
    colorOverride: '#38bdf8',
    partIds: ['crossbar-fabric'],
    points: [
      { pos: [-0.88, 0.24, LANE_Z[3]], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[0], 0.32, LANE_Z[3]], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[0], 0.44, -0.15], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[0], 0.44, LANE_Z[0]], explode: EX_CROSSBAR },
      { pos: [0.55, 0.44, LANE_Z[0]], explode: EX_CROSSBAR },
      { pos: [1.4, 0.44, LANE_Z[0]], explode: EX_CROSSBAR },
    ],
  });

  // 0D. Step 4 Demo: Buffer-Only Incast Detour (Pipeline -> Crossbar -> Buffer -> Crossbar Exit)
  routes.push({
    id: 'buf-demo-1',
    flowId: 'buffer-demo',
    radius: 0.024,
    pulseRadius: 0.054,
    pulseCount: 4,
    tubularSegments: 44,
    tubeOpacity: 0.38,
    partIds: ['crossbar-fabric', 'packet-buffer'],
    points: [
      { pos: [-1.45, 0.44, LANE_Z[1]], explode: EX_PIPELINE },
      { pos: [-0.25, 0.36, LANE_Z[1]], explode: EX_CROSSBAR },
      { pos: [-0.45, 0.44, 1.65], explode: EX_BUFFER },
      { pos: [0.25, 0.5, 1.82], explode: EX_BUFFER },
      { pos: [0.95, 0.44, 1.65], explode: EX_BUFFER },
      { pos: [CROSSBAR_X[2], 0.46, LANE_Z[1]], explode: EX_CROSSBAR },
      { pos: [1.42, 0.46, LANE_Z[1]], explode: EX_CROSSBAR },
    ],
  });
  routes.push({
    id: 'buf-demo-2',
    flowId: 'buffer-demo',
    radius: 0.022,
    pulseRadius: 0.05,
    pulseCount: 3,
    tubularSegments: 36,
    tubeOpacity: 0.34,
    colorOverride: '#fb7185',
    partIds: ['crossbar-fabric', 'packet-buffer'],
    points: [
      { pos: [-1.45, 0.44, LANE_Z[2]], explode: EX_PIPELINE },
      { pos: [-0.5, 0.34, LANE_Z[2]], explode: EX_CROSSBAR },
      { pos: [-0.78, 0.46, 1.75], explode: EX_BUFFER },
      { pos: [0.58, 0.48, 1.75], explode: EX_BUFFER },
    ],
  });

  // 1A. Full-Chip Fast-Path Unicast Stream A (Green): Port 1 -> Pipeline -> Crossbar -> Port 4
  routes.push({
    id: 'fast-path-p1-to-p4',
    flowId: 'fast-path-unicast',
    radius: 0.024,
    pulseRadius: 0.056,
    pulseCount: 5,
    tubularSegments: 54,
    tubeOpacity: 0.34,
    colorOverride: '#22c55e',
    partIds: ['serdes-ingress', 'ingress-pipeline', 'crossbar-fabric', 'egress-serdes'],
    points: [
      { pos: [-4.55, 0.22, LANE_Z[0]], explode: EX_SERDES_IN },
      { pos: [-3.42, 0.24, LANE_Z[0]], explode: EX_SERDES_IN },
      { pos: [-2.45, 0.38, LANE_Z[0]], explode: EX_PIPELINE },
      { pos: [-1.45, 0.46, LANE_Z[0]], explode: EX_PIPELINE },
      { pos: [0.35, 0.28, LANE_Z[0]], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[3], 0.32, LANE_Z[0]], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[3], 0.44, -0.15], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[3], 0.44, LANE_Z[3]], explode: EX_CROSSBAR },
      { pos: [2.18, 0.38, LANE_Z[3]], explode: EX_EGRESS },
      { pos: [3.42, 0.24, LANE_Z[3]], explode: EX_EGRESS },
      { pos: [4.55, 0.22, LANE_Z[3]], explode: EX_EGRESS },
    ],
  });

  // 1B. Full-Chip Fast-Path Unicast Stream B (Cyan): Port 4 -> Pipeline -> Crossbar -> Port 1
  routes.push({
    id: 'fast-path-p4-to-p1',
    flowId: 'fast-path-unicast',
    radius: 0.024,
    pulseRadius: 0.056,
    pulseCount: 5,
    tubularSegments: 54,
    tubeOpacity: 0.34,
    colorOverride: '#38bdf8',
    partIds: ['serdes-ingress', 'ingress-pipeline', 'crossbar-fabric', 'egress-serdes'],
    points: [
      { pos: [-4.55, 0.22, LANE_Z[3]], explode: EX_SERDES_IN },
      { pos: [-3.42, 0.24, LANE_Z[3]], explode: EX_SERDES_IN },
      { pos: [-2.45, 0.38, LANE_Z[3]], explode: EX_PIPELINE },
      { pos: [-1.45, 0.46, LANE_Z[3]], explode: EX_PIPELINE },
      { pos: [CROSSBAR_X[0], 0.32, LANE_Z[3]], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[0], 0.44, -0.15], explode: EX_CROSSBAR },
      { pos: [CROSSBAR_X[0], 0.44, LANE_Z[0]], explode: EX_CROSSBAR },
      { pos: [0.45, 0.44, LANE_Z[0]], explode: EX_CROSSBAR },
      { pos: [2.18, 0.38, LANE_Z[0]], explode: EX_EGRESS },
      { pos: [3.42, 0.24, LANE_Z[0]], explode: EX_EGRESS },
      { pos: [4.55, 0.22, LANE_Z[0]], explode: EX_EGRESS },
    ],
  });

  // 2A. Hardware Lookup Query: Parser -> SRAM/TCAM Engine (Amber)
  routes.push({
    id: 'tcam-query-up',
    flowId: 'lookup-query',
    radius: 0.022,
    pulseRadius: 0.052,
    pulseCount: 4,
    tubularSegments: 32,
    tubeOpacity: 0.36,
    partIds: ['ingress-pipeline', 'lookup-tcam'],
    points: [
      { pos: [-2.18, 0.46, -0.75], explode: EX_PIPELINE },
      { pos: [-2.18, 0.56, -1.3], explode: EX_PIPELINE },
      { pos: [-2.18, 0.54, -1.85], explode: EX_TCAM },
      { pos: [-1.05, 0.56, -1.85], explode: EX_TCAM },
    ],
  });

  // 2B. Hardware Lookup Result Return: TCAM -> Match-Action & Crossbar Arbiter (Bright Gold)
  routes.push({
    id: 'tcam-result-down',
    flowId: 'lookup-query',
    radius: 0.022,
    pulseRadius: 0.052,
    pulseCount: 4,
    tubularSegments: 36,
    tubeOpacity: 0.36,
    colorOverride: '#fbbf24',
    partIds: ['lookup-tcam', 'ingress-pipeline', 'crossbar-fabric'],
    points: [
      { pos: [-1.05, 0.56, -1.85], explode: EX_TCAM },
      { pos: [-1.42, 0.56, -1.25], explode: EX_PIPELINE },
      { pos: [-1.42, 0.5, -0.45], explode: EX_PIPELINE },
      { pos: [-0.25, 0.52, -0.45], explode: EX_CROSSBAR },
    ],
  });

  // 3A. Congestion Incast Flow 1: Port 2 -> Crossbar -> Shared Packet Buffer -> Egress Port 2
  routes.push({
    id: 'buffer-incast-1',
    flowId: 'buffer-congestion',
    radius: 0.023,
    pulseRadius: 0.052,
    pulseCount: 5,
    tubularSegments: 52,
    tubeOpacity: 0.34,
    partIds: ['serdes-ingress', 'ingress-pipeline', 'crossbar-fabric', 'packet-buffer', 'egress-serdes'],
    points: [
      { pos: [-4.55, 0.22, LANE_Z[1]], explode: EX_SERDES_IN },
      { pos: [-3.42, 0.24, LANE_Z[1]], explode: EX_SERDES_IN },
      { pos: [-1.95, 0.44, LANE_Z[1]], explode: EX_PIPELINE },
      { pos: [-0.25, 0.36, LANE_Z[1]], explode: EX_CROSSBAR },
      { pos: [-0.45, 0.44, 1.65], explode: EX_BUFFER },
      { pos: [0.25, 0.5, 1.82], explode: EX_BUFFER },
      { pos: [0.95, 0.44, 1.65], explode: EX_BUFFER },
      { pos: [CROSSBAR_X[2], 0.46, LANE_Z[1]], explode: EX_CROSSBAR },
      { pos: [2.18, 0.38, LANE_Z[1]], explode: EX_EGRESS },
      { pos: [3.42, 0.24, LANE_Z[1]], explode: EX_EGRESS },
      { pos: [4.55, 0.22, LANE_Z[1]], explode: EX_EGRESS },
    ],
  });

  // 3B. Competing Incast Burst from Port 3 also targeting Output Port 2 -> Queues in Shared Buffer
  routes.push({
    id: 'buffer-incast-2',
    flowId: 'buffer-congestion',
    radius: 0.02,
    pulseRadius: 0.048,
    pulseCount: 4,
    tubularSegments: 44,
    tubeOpacity: 0.3,
    colorOverride: '#fb7185',
    partIds: ['serdes-ingress', 'ingress-pipeline', 'crossbar-fabric', 'packet-buffer'],
    points: [
      { pos: [-4.55, 0.22, LANE_Z[2]], explode: EX_SERDES_IN },
      { pos: [-3.42, 0.24, LANE_Z[2]], explode: EX_SERDES_IN },
      { pos: [-1.95, 0.44, LANE_Z[2]], explode: EX_PIPELINE },
      { pos: [-0.5, 0.34, LANE_Z[2]], explode: EX_CROSSBAR },
      { pos: [-0.78, 0.46, 1.75], explode: EX_BUFFER },
      { pos: [0.58, 0.48, 1.75], explode: EX_BUFFER },
    ],
  });

  // 4. SHARP In-Network Compute: GPU Gradient Streams enter Crossbar -> SHARP ALU -> Port 3
  routes.push({
    id: 'sharp-reduce-in',
    flowId: 'sharp-in-network',
    radius: 0.023,
    pulseRadius: 0.054,
    pulseCount: 4,
    tubularSegments: 42,
    tubeOpacity: 0.36,
    partIds: ['crossbar-fabric', 'control-sharp', 'egress-serdes'],
    points: [
      { pos: [-1.45, 0.44, LANE_Z[2]], explode: EX_PIPELINE },
      { pos: [0.0, 0.44, LANE_Z[2]], explode: EX_CROSSBAR },
      { pos: [0.5, 0.56, -0.85], explode: EX_CROSSBAR },
      { pos: [0.98, 0.56, -1.8], explode: EX_CTRL_SHARP },
      { pos: [1.35, 0.52, -0.75], explode: EX_CROSSBAR },
      { pos: [2.18, 0.4, LANE_Z[2]], explode: EX_EGRESS },
      { pos: [3.42, 0.24, LANE_Z[2]], explode: EX_EGRESS },
      { pos: [4.55, 0.22, LANE_Z[2]], explode: EX_EGRESS },
    ],
  });

  // 5. Control Plane (Slow Purple): External Host CPU (NVOS) via PCIe -> Control Interface -> Programs TCAM & SRAM
  routes.push({
    id: 'control-plane-program',
    flowId: 'control-plane',
    radius: 0.022,
    pulseRadius: 0.052,
    pulseCount: 3,
    tubularSegments: 40,
    tubeOpacity: 0.38,
    partIds: ['control-sharp', 'lookup-tcam'],
    points: [
      { pos: [2.22, -0.45, -3.15], explode: [0, 0, 0] },
      { pos: [2.22, 0.28, -2.55], explode: EX_CTRL_SHARP },
      { pos: [2.22, 0.52, -1.82], explode: EX_CTRL_SHARP },
      { pos: [0.45, 0.64, -2.02], explode: EX_CTRL_SHARP },
      { pos: [-1.02, 0.56, -1.85], explode: EX_TCAM },
      { pos: [-2.18, 0.54, -1.85], explode: EX_TCAM },
    ],
  });

  return routes;
}

export const SWITCH_ASIC_COMPONENT: DeviceDefinition = {
  id: 'switch-asic-architecture',
  kind: 'component',
  contextTag: '原理剖析',
  autoStartTour: true,
  tourLabel: '从零搭建',
  name: 'ASIC 交换芯片工作原理',
  subtitle: '从 1 颗晶体管电子开关出发，7 步亲手搭出 NVIDIA Quantum-3 级交换芯片',
  specPills: ['51.2T–115.2T', 'TCAM 1周期查表', 'Crossbar 无阻塞', 'SHARP 在网计算'],
  parts: SWITCH_ASIC_PARTS,
  flows: SWITCH_ASIC_FLOWS,
  defaultActiveFlows: ['fast-path-unicast', 'lookup-query', 'control-plane'],
  explodeSectionTitle: '芯片分层拆解与图层',
  partsSectionTitle: '交换芯片核心模块索引',
  floorExplodeDrop: 0.72,
  layers: SWITCH_ASIC_LAYERS,
  cameraPresets: SWITCH_ASIC_PRESETS,
  defaultCamera: {
    position: [0.5, 6.2, 8.6],
    target: [0, 0.15, 0.1],
  },
  tourSteps: SWITCH_ASIC_TOUR,

  build(materials: MaterialLibrary): DeviceBuildResult {
    const root = new THREE.Group();
    root.name = 'SwitchAsicArchitecture';

    const explodables: ExplodableEntry[] = [];
    const xrayTargets: THREE.Mesh[] = [];
    const metalRoutingObjs: THREE.Object3D[] = [];
    const ihsLidObjs: THREE.Object3D[] = [];
    const stagePlaqueGroup = new THREE.Group();
    stagePlaqueGroup.name = 'StageAndPlaques';

    // Progressive Reveal Stages Registry (animates inner pivots cleanly without colliding with explodables)
    const revealStages: RevealStage[] = [];
    const createRevealPivot = (
      parent: THREE.Object3D,
      dropHeight = 0.45,
      initialVisible = true
    ): RevealStage => {
      const pivot = new THREE.Group();
      pivot.visible = initialVisible;
      const init = initialVisible ? 1 : 0;
      pivot.scale.setScalar(initialVisible ? 1 : 0.001);
      parent.add(pivot);
      const stage: RevealStage = { pivot, target: init, current: init, dropHeight };
      revealStages.push(stage);
      return stage;
    };

    // Custom silicon materials
    const siliconBaseMat = new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      metalness: 0.82,
      roughness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
    const serdesBlockMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c4a6e,
      metalness: 0.68,
      roughness: 0.24,
      clearcoat: 0.6,
    });
    const pipelineMats = [
      new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, metalness: 0.55, roughness: 0.26, clearcoat: 0.6 }),
      new THREE.MeshPhysicalMaterial({ color: 0x2563eb, metalness: 0.55, roughness: 0.24, clearcoat: 0.6 }),
      new THREE.MeshPhysicalMaterial({ color: 0x3b82f6, metalness: 0.58, roughness: 0.22, clearcoat: 0.7 }),
    ];
    const tcamBankMat = new THREE.MeshPhysicalMaterial({
      color: 0xb45309,
      emissive: 0x451a03,
      emissiveIntensity: 0.35,
      metalness: 0.62,
      roughness: 0.22,
      clearcoat: 0.7,
    });
    const sramBankMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f766e,
      metalness: 0.6,
      roughness: 0.24,
      clearcoat: 0.6,
    });
    const crossbarRailInMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      emissiveIntensity: 0.45,
      metalness: 0.78,
      roughness: 0.22,
    });
    const crossbarRailOutMat = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x15803d,
      emissiveIntensity: 0.45,
      metalness: 0.78,
      roughness: 0.22,
    });
    const bufferTowerMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b1325,
      metalness: 0.62,
      roughness: 0.26,
      clearcoat: 0.55,
    });
    const egressBlockMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e7490,
      metalness: 0.66,
      roughness: 0.24,
      clearcoat: 0.65,
    });
    const sharpBlockMat = new THREE.MeshPhysicalMaterial({
      color: 0x365314,
      emissive: 0x1a2e05,
      emissiveIntensity: 0.4,
      metalness: 0.65,
      roughness: 0.22,
      clearcoat: 0.7,
    });
    const ctrlPlaneMat = new THREE.MeshPhysicalMaterial({
      color: 0x581c87,
      emissive: 0x2e1065,
      emissiveIntensity: 0.38,
      metalness: 0.62,
      roughness: 0.24,
      clearcoat: 0.65,
    });
    const metalCanopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      metalness: 0.88,
      roughness: 0.2,
      transparent: true,
      opacity: 0.5,
    });

    // =========================================================================
    // STEP 1 ATOMIC PROP: Single Fundamental MOSFET Electronic Switch (1-in-2-out)
    // =========================================================================
    const singleSwitchOuter = new THREE.Group();
    const singleSwitchStage = createRevealPivot(singleSwitchOuter, 0.35, true);
    const sw = singleSwitchStage.pivot;

    // Micro silicon wafer plinth right at center (0.25, 0, -0.15)
    const swPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 0.14, 1.95),
      siliconBaseMat
    );
    swPlinth.position.set(0.25, 0.02, -0.15);
    sw.add(swPlinth);

    // Input copper/cyan track (Left -> Center Gate)
    const swInTrack = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.08, 0.18),
      crossbarRailInMat
    );
    swInTrack.position.set(-0.48, 0.16, -0.15);
    sw.add(swInTrack);

    // Central Glowing MOSFET Electronic Switch Gate Cube
    const swGateMat = new THREE.MeshPhysicalMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.4,
      metalness: 0.55,
      roughness: 0.18,
      clearcoat: 0.9,
    });
    const swGateBox = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.44), swGateMat);
    swGateBox.position.set(0.25, 0.28, -0.15);
    sw.add(swGateBox);

    // Gate Control Arm entering from Rear (-Z) with glowing Amber trigger pin
    const swCtrlArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.1, 0.72),
      tcamBankMat
    );
    swCtrlArm.position.set(0.25, 0.32, -0.72);
    sw.add(swCtrlArm);

    const swCtrlPin = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.16, 0.22),
      materials.ledAmber
    );
    swCtrlPin.position.set(0.25, 0.34, -1.02);
    sw.add(swCtrlPin);

    // Active Output A Track (Green, angled smoothly from Gate to Upper-Right Z = -0.48)
    const swOutABridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.08, 0.16),
      crossbarRailOutMat
    );
    swOutABridge.position.set(0.56, 0.17, -0.32);
    swOutABridge.rotation.y = 0.52;
    sw.add(swOutABridge);

    const swOutATrack = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.08, 0.18),
      crossbarRailOutMat
    );
    swOutATrack.position.set(1.16, 0.16, -0.48);
    sw.add(swOutATrack);

    // Standby Output B Track (Muted Slate-Blue, disconnected branch at Z = +0.22)
    const offTrackMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.6,
      roughness: 0.4,
    });
    const swOutBBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.06, 0.14),
      offTrackMat
    );
    swOutBBridge.position.set(0.58, 0.14, 0.04);
    swOutBBridge.rotation.y = -0.52;
    sw.add(swOutBBridge);

    const swOutBTrack = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.06, 0.16),
      offTrackMat
    );
    swOutBTrack.position.set(1.16, 0.14, 0.22);
    sw.add(swOutBTrack);

    // Crisp Engraved Labels on the Single Switch Demo
    const swMainLabel = makeLabeledPlate(
      2.46,
      0.34,
      'MOSFET 电子开关 (1 进 2 出)',
      '控制端 1 → 导通绿色 A 路  |  0 → 切换 B 路',
      '#052e16',
      '#4ade80',
      materials.darkSteel
    );
    swMainLabel.position.set(0.25, 0.105, 0.62);
    sw.add(swMainLabel);

    const swInBadge = makeLabeledPlate(0.52, 0.24, 'INPUT', '数据包入', '#082f49', '#38bdf8', materials.darkSteel);
    swInBadge.position.set(-0.78, 0.215, -0.15);
    sw.add(swInBadge);

    const swOutABadge = makeLabeledPlate(0.62, 0.24, 'OUT A (通)', '导通输出', '#052e16', '#4ade80', materials.darkSteel);
    swOutABadge.position.set(1.22, 0.215, -0.48);
    sw.add(swOutABadge);

    const swOutBBadge = makeLabeledPlate(0.62, 0.24, 'OUT B (断)', '暂未选通', '#1e293b', '#94a3b8', materials.darkSteel);
    swOutBBadge.position.set(1.22, 0.195, 0.22);
    sw.add(swOutBBadge);

    const swCtrlBadge = makeLabeledPlate(0.86, 0.24, 'GATE 0/1', '纳秒级控制脚', '#451a03', '#f59e0b', materials.darkSteel);
    swCtrlBadge.position.set(0.25, 0.43, -0.92);
    sw.add(swCtrlBadge);

    tagPart(singleSwitchOuter, 'crossbar-fabric');
    root.add(singleSwitchOuter);

    // =========================================================================
    // 0. Studio Presentation Base Deck, Host CPU Marker & 4 Front Clickable Plaques
    // =========================================================================
    const stageDeck = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.14, 7.9),
      materials.chassisDark
    );
    stageDeck.position.set(0, -0.84, 0.12);
    stagePlaqueGroup.add(stageDeck);

    const deckTrim = new THREE.Mesh(
      new THREE.BoxGeometry(11.44, 0.03, 0.06),
      materials.nvidiaGreen
    );
    deckTrim.position.set(0, -0.76, 4.06);
    stagePlaqueGroup.add(deckTrim);

    // Host Control-Plane CPU mini-module (reveals at Step 6)
    const hostCpuStage = createRevealPivot(stagePlaqueGroup, 0.35, false);
    const hostCpuBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 0.24, 0.82),
      ctrlPlaneMat
    );
    hostCpuBase.position.set(2.22, -0.65, -3.22);
    hostCpuBase.userData.partId = 'control-sharp';
    hostCpuStage.pivot.add(hostCpuBase);

    const hostCpuLabel = makeLabeledPlate(
      1.62,
      0.72,
      'HOST CPU (NVOS)',
      '慢速控制面 · 仅算表下发',
      '#2e1065',
      '#c084fc',
      materials.darkSteel
    );
    hostCpuLabel.position.set(2.22, -0.52, -3.22);
    hostCpuLabel.userData.partId = 'control-sharp';
    hostCpuStage.pivot.add(hostCpuLabel);

    // Front Plaques & Port Markers (reveal at Step 7 / Free Explore)
    const plaquesStage = createRevealPivot(stagePlaqueGroup, 0.25, false);
    const plaqueSpecs = [
      {
        x: -3.75,
        title: '1. 入向 SerDes',
        sub: '200G 串转并 · MAC 切片',
        badge: 'INGRESS PHY',
        accent: '#38bdf8',
        partId: 'serdes-ingress',
      },
      {
        x: -1.25,
        title: '2. 流水线 & TCAM',
        sub: '硬件拆包头 · 1 周期查表',
        badge: 'LOOKUP',
        accent: '#f59e0b',
        partId: 'lookup-tcam',
      },
      {
        x: 1.25,
        title: '3. Crossbar & 缓存',
        sub: '无阻塞矩阵 · MMU 抗拥塞',
        badge: 'SWITCH CORE',
        accent: '#22c55e',
        partId: 'crossbar-fabric',
      },
      {
        x: 3.75,
        title: '4. 出向 & 控制面',
        sub: 'TX 并转串 · CPU/SHARP',
        badge: 'EGRESS / AI',
        accent: '#a855f7',
        partId: 'control-sharp',
      },
    ];

    for (const ps of plaqueSpecs) {
      const plaqueMesh = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.04, 0.82),
        [
          materials.darkSteel,
          materials.darkSteel,
          makePlaqueMaterial(ps.title, ps.sub, ps.badge, ps.accent),
          materials.darkSteel,
          materials.darkSteel,
          materials.darkSteel,
        ]
      );
      plaqueMesh.position.set(ps.x, -0.68, 3.36);
      plaqueMesh.rotation.x = 0.24;
      plaqueMesh.userData.partId = ps.partId;
      plaquesStage.pivot.add(plaqueMesh);
    }

    // Left & Right Port Markers on Stage (reveal with SerDes at Step 5)
    const portMarkersStage = createRevealPivot(stagePlaqueGroup, 0.2, false);
    for (let i = 0; i < 4; i++) {
      const portNum = i + 1;
      const inPortMarker = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.08, 0.34),
        materials.darkSteel
      );
      inPortMarker.position.set(-5.0, -0.73, LANE_Z[i]);
      inPortMarker.userData.partId = 'serdes-ingress';
      portMarkersStage.pivot.add(inPortMarker);

      const inPortTag = makeLabeledPlate(
        0.58,
        0.3,
        `IN P${portNum}`,
        portNum === 1 ? '绿流 → P4' : portNum === 4 ? '青流 → P1' : '200G 入',
        portNum === 1 ? '#052e16' : portNum === 4 ? '#082f49' : '#0f172a',
        portNum === 1 ? '#22c55e' : portNum === 4 ? '#38bdf8' : '#94a3b8',
        materials.darkSteel,
        0.015
      );
      inPortTag.position.set(-5.0, -0.682, LANE_Z[i]);
      inPortTag.userData.partId = 'serdes-ingress';
      portMarkersStage.pivot.add(inPortTag);

      const inLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.09, 0.22),
        portNum === 1 ? materials.ledGreen : materials.ledCyan
      );
      inLed.position.set(-4.66, -0.72, LANE_Z[i]);
      portMarkersStage.pivot.add(inLed);

      const outPortMarker = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.08, 0.34),
        materials.darkSteel
      );
      outPortMarker.position.set(5.0, -0.73, LANE_Z[i]);
      outPortMarker.userData.partId = 'egress-serdes';
      portMarkersStage.pivot.add(outPortMarker);

      const outPortTag = makeLabeledPlate(
        0.58,
        0.3,
        `OUT P${portNum}`,
        portNum === 1 ? '← 青流' : portNum === 4 ? '← 绿流' : '200G 出',
        portNum === 1 ? '#082f49' : portNum === 4 ? '#052e16' : '#0f172a',
        portNum === 1 ? '#38bdf8' : portNum === 4 ? '#22c55e' : '#94a3b8',
        materials.darkSteel,
        0.015
      );
      outPortTag.position.set(5.0, -0.682, LANE_Z[i]);
      outPortTag.userData.partId = 'egress-serdes';
      portMarkersStage.pivot.add(outPortTag);

      const outLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.09, 0.22),
        portNum === 1 ? materials.ledCyan : materials.ledGreen
      );
      outLed.position.set(4.66, -0.72, LANE_Z[i]);
      portMarkersStage.pivot.add(outLed);
    }

    root.add(stagePlaqueGroup);

    // =========================================================================
    // 1. Organic BGA Package Substrate + Solder Balls + Silicon Die Base (asic-package)
    // =========================================================================
    const packageGroup = new THREE.Group();
    const packageStage = createRevealPivot(packageGroup, -0.45, false);
    const substrateMat = makeSubstrateMaterial();

    const substrateSlab = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.22, 5.6),
      [
        materials.pcbSubstrate,
        materials.pcbSubstrate,
        substrateMat,
        materials.pcbSubstrate,
        materials.pcbSubstrate,
        materials.pcbSubstrate,
      ]
    );
    substrateSlab.position.set(0, -0.38, 0);
    packageStage.pivot.add(substrateSlab);
    xrayTargets.push(substrateSlab);

    const cols = 18;
    const rows = 11;
    const bgaGeo = new THREE.SphereGeometry(0.085, 10, 10);
    const bgaInst = new THREE.InstancedMesh(bgaGeo, materials.capacitorSilver, cols * rows);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = -4.15 + (c / (cols - 1)) * 8.3;
        const bz = -2.42 + (r / (rows - 1)) * 4.84;
        dummy.position.set(bx, -0.56, bz);
        dummy.updateMatrix();
        bgaInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    bgaInst.instanceMatrix.needsUpdate = true;
    packageStage.pivot.add(bgaInst);

    const capGeo = new THREE.BoxGeometry(0.14, 0.08, 0.08);
    for (let i = 0; i < 16; i++) {
      const cx = -3.75 + i * 0.5;
      for (const cz of [-2.56, 2.56]) {
        const cap = new THREE.Mesh(capGeo, materials.goldContact);
        cap.position.set(cx, -0.23, cz);
        packageStage.pivot.add(cap);
      }
    }

    const underfillRing = new THREE.Mesh(
      new THREE.BoxGeometry(8.06, 0.06, 4.76),
      materials.darkSteel
    );
    underfillRing.position.set(0, -0.24, 0);
    packageStage.pivot.add(underfillRing);

    explodables.push({
      object: packageGroup,
      basePos: packageGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_SUBSTRATE),
    });

    // Bare Silicon Die Baseplate (Central Reference Plane Y = -0.10, reveals at Step 2)
    const dieBaseGroup = new THREE.Group();
    const dieBaseStage = createRevealPivot(dieBaseGroup, -0.2, false);
    const dieBase = new THREE.Mesh(
      new THREE.BoxGeometry(7.9, 0.14, 4.6),
      siliconBaseMat
    );
    dieBase.position.set(0, -0.11, 0);
    dieBaseStage.pivot.add(dieBase);

    const sealRingFront = new THREE.Mesh(
      new THREE.BoxGeometry(7.92, 0.025, 0.04),
      materials.goldContact
    );
    sealRingFront.position.set(0, -0.035, 2.28);
    dieBaseStage.pivot.add(sealRingFront);
    const sealRingBack = sealRingFront.clone();
    sealRingBack.position.z = -2.28;
    dieBaseStage.pivot.add(sealRingBack);
    const sealRingLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.025, 4.6),
      materials.goldContact
    );
    sealRingLeft.position.set(-3.93, -0.035, 0);
    dieBaseStage.pivot.add(sealRingLeft);
    const sealRingRight = sealRingLeft.clone();
    sealRingRight.position.x = 3.93;
    dieBaseStage.pivot.add(sealRingRight);

    const packageAnchor = new THREE.Object3D();
    packageAnchor.position.set(-3.6, -0.32, 2.35);
    packageGroup.add(packageAnchor);

    tagPart(packageGroup, 'asic-package');
    tagPart(dieBaseGroup, 'asic-package');
    root.add(packageGroup);
    root.add(dieBaseGroup);

    // =========================================================================
    // 2. Ingress High-Speed SerDes & MAC (Left Edge: serdes-ingress, Step 5)
    // =========================================================================
    const serdesInGroup = new THREE.Group();
    const serdesInStage = createRevealPivot(serdesInGroup, 0.48, false);

    const serdesInBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.08, 2.94),
      materials.darkSteel
    );
    serdesInBase.position.set(-3.42, 0.0, -0.41);
    serdesInStage.pivot.add(serdesInBase);

    for (let i = 0; i < 4; i++) {
      const z = LANE_Z[i];
      const laneBlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.3, 0.44),
        serdesBlockMat
      );
      laneBlock.position.set(-3.42, 0.19, z);
      serdesInStage.pivot.add(laneBlock);

      const portPad = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.18, 0.28),
        materials.ledCyan
      );
      portPad.position.set(-3.8, 0.19, z);
      serdesInStage.pivot.add(portPad);

      const finger = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.04, 0.16),
        materials.goldContact
      );
      finger.position.set(-4.02, 0.12, z);
      serdesInStage.pivot.add(finger);

      for (let b = -1; b <= 1; b++) {
        const busBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.38, 0.035, 0.045),
          materials.goldContact
        );
        busBar.position.set(-2.92, 0.14, z + b * 0.11);
        serdesInStage.pivot.add(busBar);
      }
    }

    const rxPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.3, 0.44),
      serdesBlockMat
    );
    rxPlinth.position.set(-3.42, 0.19, -1.62);
    serdesInStage.pivot.add(rxPlinth);

    const rxBadge = makeLabeledPlate(
      0.74,
      0.42,
      'RX SerDes',
      '200G 串转并',
      '#082f49',
      '#38bdf8',
      materials.darkSteel
    );
    rxBadge.position.set(-3.42, 0.352, -1.62);
    serdesInStage.pivot.add(rxBadge);

    const serdesInAnchor = new THREE.Object3D();
    serdesInAnchor.position.set(-3.42, 0.38, -0.15);
    serdesInGroup.add(serdesInAnchor);

    explodables.push({
      object: serdesInGroup,
      basePos: serdesInGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_SERDES_IN),
    });
    tagPart(serdesInGroup, 'serdes-ingress');
    root.add(serdesInGroup);

    // =========================================================================
    // 3. Hardwired Ingress Pipeline (Parser -> Key Extract -> Match-Action, Step 3)
    // =========================================================================
    const pipelineGroup = new THREE.Group();
    const pipelineStage = createRevealPivot(pipelineGroup, 0.5, false);

    const pipeBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.58, 0.08, 2.52),
      materials.darkSteel
    );
    pipeBase.position.set(-1.97, 0.0, -0.02);
    pipelineStage.pivot.add(pipeBase);

    const stageConfigs = [
      { x: -2.47, h: 0.32, mat: pipelineMats[0] },
      { x: -1.97, h: 0.38, mat: pipelineMats[1] },
      { x: -1.47, h: 0.44, mat: pipelineMats[2] },
    ];

    const pipelineLeds: THREE.MeshStandardMaterial[] = [];
    for (let s = 0; s < stageConfigs.length; s++) {
      const cfg = stageConfigs[s];
      const stageBlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, cfg.h, 2.02),
        cfg.mat
      );
      stageBlock.position.set(cfg.x, 0.04 + cfg.h / 2, -0.18);
      pipelineStage.pivot.add(stageBlock);

      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x60a5fa,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      pipelineLeds.push(ledMat);
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.03, 1.9),
        ledMat
      );
      ledStrip.position.set(cfg.x, 0.055 + cfg.h, -0.18);
      pipelineStage.pivot.add(ledStrip);
    }

    const pipeLabelPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.14, 0.36),
      pipelineMats[0]
    );
    pipeLabelPlinth.position.set(-1.97, 0.11, 1.03);
    pipelineStage.pivot.add(pipeLabelPlinth);

    const pipeLabel = makeLabeledPlate(
      1.46,
      0.34,
      'INGRESS PIPELINE',
      'Parser → Key → Action',
      '#172554',
      '#60a5fa',
      materials.darkSteel
    );
    pipeLabel.position.set(-1.97, 0.192, 1.03);
    pipelineStage.pivot.add(pipeLabel);

    const pipelineAnchor = new THREE.Object3D();
    pipelineAnchor.position.set(-1.97, 0.54, -0.15);
    pipelineGroup.add(pipelineAnchor);

    explodables.push({
      object: pipelineGroup,
      basePos: pipelineGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_PIPELINE),
    });
    tagPart(pipelineGroup, 'ingress-pipeline');
    root.add(pipelineGroup);

    // =========================================================================
    // 4. Hardware Lookup Engine (SRAM Hash + TCAM Wildcard Array, Step 3)
    // =========================================================================
    const tcamGroup = new THREE.Group();
    const tcamStage = createRevealPivot(tcamGroup, 0.55, false);

    const tcamBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.36, 0.08, 0.86),
      materials.darkSteel
    );
    tcamBase.position.set(-1.6, 0.0, -1.82);
    tcamStage.pivot.add(tcamBase);

    for (let i = 0; i < 4; i++) {
      const bank = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.44, 0.48),
        sramBankMat
      );
      bank.position.set(-2.52 + i * 0.27, 0.26, -1.96);
      tcamStage.pivot.add(bank);
    }

    for (let i = 0; i < 4; i++) {
      const bank = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.48, 0.48),
        tcamBankMat
      );
      bank.position.set(-1.38 + i * 0.27, 0.28, -1.96);
      tcamStage.pivot.add(bank);

      const glowCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.03, 0.42),
        materials.ledAmber
      );
      glowCap.position.set(-1.38 + i * 0.27, 0.535, -1.96);
      tcamStage.pivot.add(glowCap);
    }

    const tcamPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(2.26, 0.22, 0.28),
      tcamBankMat
    );
    tcamPlinth.position.set(-1.6, 0.15, -1.54);
    tcamStage.pivot.add(tcamPlinth);

    const tcamLabel = makeLabeledPlate(
      2.24,
      0.26,
      'SRAM + TCAM 查表引擎',
      '1 周期硬件全表并行匹配',
      '#451a03',
      '#f59e0b',
      materials.darkSteel
    );
    tcamLabel.position.set(-1.6, 0.272, -1.54);
    tcamStage.pivot.add(tcamLabel);

    const tcamAnchor = new THREE.Object3D();
    tcamAnchor.position.set(-1.6, 0.6, -1.85);
    tcamGroup.add(tcamAnchor);

    explodables.push({
      object: tcamGroup,
      basePos: tcamGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_TCAM),
    });
    tagPart(tcamGroup, 'lookup-tcam');
    root.add(tcamGroup);

    // =========================================================================
    // 5. Non-Blocking Crossbar Switch Fabric (Centerpiece, Step 2)
    // =========================================================================
    const crossbarGroup = new THREE.Group();
    const crossbarStage = createRevealPivot(crossbarGroup, 0.42, false);

    const cbBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.28, 0.12, 2.52),
      materials.darkSteel
    );
    cbBase.position.set(0.25, 0.02, -0.02);
    crossbarStage.pivot.add(cbBase);

    for (let i = 0; i < 4; i++) {
      const railIn = new THREE.Mesh(
        new THREE.BoxGeometry(2.12, 0.06, 0.12),
        crossbarRailInMat
      );
      railIn.position.set(0.25, 0.2, LANE_Z[i]);
      crossbarStage.pivot.add(railIn);
    }

    for (let j = 0; j < 4; j++) {
      const railOut = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.06, 1.98),
        crossbarRailOutMat
      );
      railOut.position.set(CROSSBAR_X[j], 0.4, -0.15);
      crossbarStage.pivot.add(railOut);
    }

    const crosspointMats: THREE.MeshStandardMaterial[] = [];
    const nodeGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const isPrimaryActive = (i === 0 && j === 3) || (i === 3 && j === 0);
        const nodeMat = new THREE.MeshStandardMaterial({
          color: isPrimaryActive ? 0x4ade80 : 0x38bdf8,
          emissive: isPrimaryActive ? 0x22c55e : 0x0ea5e9,
          emissiveIntensity: isPrimaryActive ? 2.1 : 0.45,
          metalness: 0.4,
          roughness: 0.2,
        });
        crosspointMats.push(nodeMat);

        const node = new THREE.Mesh(nodeGeo, nodeMat);
        node.position.set(CROSSBAR_X[j], 0.3, LANE_Z[i]);
        crossbarStage.pivot.add(node);
      }
    }

    const cbLabel = makeLabeledPlate(
      2.12,
      0.32,
      'CROSSBAR FABRIC',
      'N×N 无阻塞交叉开关矩阵',
      '#052e16',
      '#22c55e',
      materials.darkSteel
    );
    cbLabel.position.set(0.25, 0.095, 1.04);
    crossbarStage.pivot.add(cbLabel);

    // Temporary Step-2 Port 1~4 Guide Badges flanking the Crossbar (hidden once Pipeline/Egress arrive in Step 3+)
    const cbPortLabelsStage = createRevealPivot(crossbarGroup, 0.22, false);
    const inPortMeta = [
      { title: 'IN Port 1', sub: '绿流起点 → 4', bg: '#052e16', accent: '#22c55e' },
      { title: 'IN Port 2', sub: '入向通道 2', bg: '#0f172a', accent: '#94a3b8' },
      { title: 'IN Port 3', sub: '入向通道 3', bg: '#0f172a', accent: '#94a3b8' },
      { title: 'IN Port 4', sub: '青流起点 → 1', bg: '#082f49', accent: '#38bdf8' },
    ];
    const outPortMeta = [
      { title: 'OUT Port 1', sub: '← 青流终点', bg: '#082f49', accent: '#38bdf8' },
      { title: 'OUT Port 2', sub: '出向通道 2', bg: '#0f172a', accent: '#94a3b8' },
      { title: 'OUT Port 3', sub: '出向通道 3', bg: '#0f172a', accent: '#94a3b8' },
      { title: 'OUT Port 4', sub: '← 绿流终点', bg: '#052e16', accent: '#22c55e' },
    ];
    for (let i = 0; i < 4; i++) {
      const z = LANE_Z[i];
      const inM = inPortMeta[i];
      const inPedestal = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.12, 0.44),
        materials.darkSteel
      );
      inPedestal.position.set(-1.38, 0.04, z);
      cbPortLabelsStage.pivot.add(inPedestal);

      const inPlate = makeLabeledPlate(0.82, 0.42, inM.title, inM.sub, inM.bg, inM.accent, materials.darkSteel);
      inPlate.position.set(-1.38, 0.115, z);
      cbPortLabelsStage.pivot.add(inPlate);

      const outM = outPortMeta[i];
      const outPedestal = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.12, 0.44),
        materials.darkSteel
      );
      outPedestal.position.set(1.88, 0.04, z);
      cbPortLabelsStage.pivot.add(outPedestal);

      const outPlate = makeLabeledPlate(0.82, 0.42, outM.title, outM.sub, outM.bg, outM.accent, materials.darkSteel);
      outPlate.position.set(1.88, 0.115, z);
      cbPortLabelsStage.pivot.add(outPlate);
    }

    const crossbarAnchor = new THREE.Object3D();
    crossbarAnchor.position.set(0.25, 0.56, -0.15);
    crossbarGroup.add(crossbarAnchor);

    explodables.push({
      object: crossbarGroup,
      basePos: crossbarGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_CROSSBAR),
    });
    tagPart(crossbarGroup, 'crossbar-fabric');
    root.add(crossbarGroup);

    // =========================================================================
    // 6. Shared Packet Buffer & VOQ Scheduler (Front-Center, Step 4)
    // =========================================================================
    const bufferGroup = new THREE.Group();
    const bufferStage = createRevealPivot(bufferGroup, 0.5, false);

    const bufBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.74, 0.08, 0.9),
      materials.darkSteel
    );
    bufBase.position.set(0.25, 0.0, 1.78);
    bufferStage.pivot.add(bufBase);

    const queueBars: THREE.Mesh[] = [];
    const bankXs = [-0.78, -0.1, 0.58, 1.26];
    for (let i = 0; i < 4; i++) {
      const bx = bankXs[i];
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.42, 0.52),
        bufferTowerMat
      );
      tower.position.set(bx, 0.25, 1.9);
      bufferStage.pivot.add(tower);

      for (let tier = 0; tier < 3; tier++) {
        const ridge = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.02, 0.54),
          materials.goldContact
        );
        ridge.position.set(bx, 0.12 + tier * 0.13, 1.9);
        bufferStage.pivot.add(ridge);
      }

      const qMat = new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xf43f5e,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      const qBar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.05), qMat);
      qBar.position.set(bx, 0.25, 2.18);
      bufferStage.pivot.add(qBar);
      queueBars.push(qBar);
    }

    const bufPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.22, 0.26),
      bufferTowerMat
    );
    bufPlinth.position.set(0.25, 0.15, 1.48);
    bufferStage.pivot.add(bufPlinth);

    const bufLabel = makeLabeledPlate(
      2.56,
      0.24,
      'SHARED PACKET BUFFER (MMU)',
      '共享片上 SRAM · VOQ / ECN 抗拥塞',
      '#4c0519',
      '#f43f5e',
      materials.darkSteel
    );
    bufLabel.position.set(0.25, 0.272, 1.48);
    bufferStage.pivot.add(bufLabel);

    const bufferAnchor = new THREE.Object3D();
    bufferAnchor.position.set(0.25, 0.52, 1.78);
    bufferGroup.add(bufferAnchor);

    explodables.push({
      object: bufferGroup,
      basePos: bufferGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_BUFFER),
    });
    tagPart(bufferGroup, 'packet-buffer');
    root.add(bufferGroup);

    // =========================================================================
    // 7. Egress Reassembly, QoS & TX SerDes (Right Side, Step 5)
    // =========================================================================
    const egressGroup = new THREE.Group();
    const egressStage = createRevealPivot(egressGroup, 0.48, false);

    const egressProcBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 0.08, 2.52),
      materials.darkSteel
    );
    egressProcBase.position.set(2.18, 0.0, -0.02);
    egressStage.pivot.add(egressProcBase);

    const egressEditBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 2.02),
      egressBlockMat
    );
    egressEditBlock.position.set(1.92, 0.25, -0.18);
    egressStage.pivot.add(egressEditBlock);

    const egressQosBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.36, 2.02),
      egressBlockMat
    );
    egressQosBlock.position.set(2.44, 0.22, -0.18);
    egressStage.pivot.add(egressQosBlock);

    const egressLabelPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.14, 0.36),
      egressBlockMat
    );
    egressLabelPlinth.position.set(2.18, 0.11, 1.03);
    egressStage.pivot.add(egressLabelPlinth);

    const egressLabel = makeLabeledPlate(
      0.96,
      0.34,
      'EGRESS / QoS',
      '重组 · 改包头',
      '#083344',
      '#22d3ee',
      materials.darkSteel
    );
    egressLabel.position.set(2.18, 0.192, 1.03);
    egressStage.pivot.add(egressLabel);

    const serdesOutBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.08, 2.94),
      materials.darkSteel
    );
    serdesOutBase.position.set(3.42, 0.0, -0.41);
    egressStage.pivot.add(serdesOutBase);

    for (let i = 0; i < 4; i++) {
      const z = LANE_Z[i];
      const txBlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.3, 0.44),
        serdesBlockMat
      );
      txBlock.position.set(3.42, 0.19, z);
      egressStage.pivot.add(txBlock);

      const outPad = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.18, 0.28),
        materials.ledGreen
      );
      outPad.position.set(3.8, 0.19, z);
      egressStage.pivot.add(outPad);

      const finger = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.04, 0.16),
        materials.goldContact
      );
      finger.position.set(4.02, 0.12, z);
      egressStage.pivot.add(finger);

      for (let b = -1; b <= 1; b++) {
        const busBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.035, 0.045),
          materials.goldContact
        );
        busBar.position.set(2.88, 0.14, z + b * 0.11);
        egressStage.pivot.add(busBar);
      }
    }

    const txPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.3, 0.44),
      serdesBlockMat
    );
    txPlinth.position.set(3.42, 0.19, -1.62);
    egressStage.pivot.add(txPlinth);

    const txBadge = makeLabeledPlate(
      0.74,
      0.42,
      'TX SerDes',
      '200G 并转串',
      '#052e16',
      '#4ade80',
      materials.darkSteel
    );
    txBadge.position.set(3.42, 0.352, -1.62);
    egressStage.pivot.add(txBadge);

    const egressAnchor = new THREE.Object3D();
    egressAnchor.position.set(2.8, 0.46, -0.15);
    egressGroup.add(egressAnchor);

    explodables.push({
      object: egressGroup,
      basePos: egressGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_EGRESS),
    });
    tagPart(egressGroup, 'egress-serdes');
    root.add(egressGroup);

    // =========================================================================
    // 8. Control Plane PCIe Bridge & SHARP v4 In-Network Compute (Step 6)
    // =========================================================================
    const ctrlSharpGroup = new THREE.Group();
    const ctrlSharpStage = createRevealPivot(ctrlSharpGroup, 0.52, false);

    const csBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.48, 0.08, 0.86),
      materials.darkSteel
    );
    csBase.position.set(1.62, 0.0, -1.82);
    ctrlSharpStage.pivot.add(csBase);

    const sharpBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.48, 0.68),
      sharpBlockMat
    );
    sharpBody.position.set(0.98, 0.28, -1.82);
    ctrlSharpStage.pivot.add(sharpBody);

    const sharpLabel = makeLabeledPlate(
      1.06,
      0.58,
      'SHARP v4',
      'AI 在网梯度求和',
      '#1a2e05',
      '#76b900',
      materials.darkSteel
    );
    sharpLabel.position.set(0.98, 0.535, -1.82);
    ctrlSharpStage.pivot.add(sharpLabel);

    const ctrlBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.14, 0.44, 0.68),
      ctrlPlaneMat
    );
    ctrlBody.position.set(2.22, 0.26, -1.82);
    ctrlSharpStage.pivot.add(ctrlBody);

    const ctrlLabel = makeLabeledPlate(
      1.08,
      0.58,
      'PCIe CTRL',
      'CPU 控制面下发表',
      '#2e1065',
      '#c084fc',
      materials.darkSteel
    );
    ctrlLabel.position.set(2.22, 0.495, -1.82);
    ctrlSharpStage.pivot.add(ctrlLabel);

    for (let p = 0; p < 6; p++) {
      const pPin = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.04, 0.42),
        materials.goldContact
      );
      pPin.position.set(1.82 + p * 0.16, 0.14, -2.38);
      ctrlSharpStage.pivot.add(pPin);
    }

    const ctrlSharpAnchor = new THREE.Object3D();
    ctrlSharpAnchor.position.set(1.62, 0.58, -1.82);
    ctrlSharpGroup.add(ctrlSharpAnchor);

    explodables.push({
      object: ctrlSharpGroup,
      basePos: ctrlSharpGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_CTRL_SHARP),
    });
    tagPart(ctrlSharpGroup, 'control-sharp');
    root.add(ctrlSharpGroup);

    // =========================================================================
    // 9. Upper Metal Interconnect Canopy (metal-routing layer, Step 7)
    // =========================================================================
    const metalCanopyGroup = new THREE.Group();
    const railLongGeo = new THREE.BoxGeometry(7.2, 0.05, 0.12);
    for (const rz of [-1.32, 1.24]) {
      const beam = new THREE.Mesh(railLongGeo, metalCanopyMat);
      beam.position.set(0, 0.72, rz);
      metalCanopyGroup.add(beam);
      xrayTargets.push(beam);
    }
    const railCrossGeo = new THREE.BoxGeometry(0.12, 0.05, 2.68);
    for (const rx of [-2.85, -1.05, 1.52, 2.85]) {
      const beam = new THREE.Mesh(railCrossGeo, metalCanopyMat);
      beam.position.set(rx, 0.72, -0.04);
      metalCanopyGroup.add(beam);
      xrayTargets.push(beam);
    }
    const postGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.72, 10);
    for (const px of [-3.5, 3.5]) {
      for (const pz of [-1.32, 1.24]) {
        const post = new THREE.Mesh(postGeo, materials.goldContact);
        post.position.set(px, 0.36, pz);
        metalCanopyGroup.add(post);
      }
    }

    explodables.push({
      object: metalCanopyGroup,
      basePos: metalCanopyGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_METAL),
    });
    metalRoutingObjs.push(metalCanopyGroup);
    root.add(metalCanopyGroup);

    // =========================================================================
    // 10. Integrated Heat Spreader Lid (ihs-lid layer, Step 7)
    // =========================================================================
    const ihsGroup = new THREE.Group();
    const ihsLidMat = makeIhsLidMaterial();

    const ihsBaseFlange = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.1, 5.08),
      materials.chassisSilver
    );
    ihsBaseFlange.position.set(0, 0.76, 0);
    ihsGroup.add(ihsBaseFlange);
    xrayTargets.push(ihsBaseFlange);

    const ihsTopCap = new THREE.Mesh(
      new THREE.BoxGeometry(8.1, 0.16, 4.72),
      [
        materials.chassisSilver,
        materials.chassisSilver,
        ihsLidMat,
        materials.copperPipe,
        materials.chassisSilver,
        materials.chassisSilver,
      ]
    );
    ihsTopCap.position.set(0, 0.89, 0);
    ihsGroup.add(ihsTopCap);
    xrayTargets.push(ihsTopCap);

    explodables.push({
      object: ihsGroup,
      basePos: ihsGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...EX_IHS),
    });
    tagPart(ihsGroup, 'asic-package');
    ihsLidObjs.push(ihsGroup);
    root.add(ihsGroup);

    // =========================================================================
    // Progressive Step Visibility Orchestrator
    // =========================================================================
    const applyStepVisibility = (stepIndex: number | null): void => {
      const full = stepIndex === null;
      const step = stepIndex ?? 99;

      // Step 0 (第 1 步): ONLY the single fundamental MOSFET electronic switch!
      singleSwitchStage.target = stepIndex === 0 ? 1 : 0;

      // Step 1+ (第 2 步起): Silicon Die + 4x4 Crossbar Matrix
      dieBaseStage.target = full || step >= 1 ? 1 : 0;
      crossbarStage.target = full || step >= 1 ? 1 : 0;
      // Temporary Port 1~4 badges flank the Crossbar ONLY in Step 2 (before Pipeline/Egress occupy those slots)
      cbPortLabelsStage.target = stepIndex === 1 ? 1 : 0;

      // Step 2+ (第 3 步起): Ingress Hardware Pipeline + TCAM/SRAM Lookup Engine
      pipelineStage.target = full || step >= 2 ? 1 : 0;
      tcamStage.target = full || step >= 2 ? 1 : 0;

      // Step 3+ (第 4 步起): Shared Packet Buffer (MMU)
      bufferStage.target = full || step >= 3 ? 1 : 0;

      // Step 4+ (第 5 步起): Left RX SerDes + Right Egress/QoS & TX SerDes + Port Markers
      serdesInStage.target = full || step >= 4 ? 1 : 0;
      egressStage.target = full || step >= 4 ? 1 : 0;
      portMarkersStage.target = full || step >= 4 ? 1 : 0;

      // Step 5+ (第 6 步起): Control Plane PCIe + Host CPU + SHARP v4 In-Network Compute
      ctrlSharpStage.target = full || step >= 5 ? 1 : 0;
      hostCpuStage.target = full || step >= 5 ? 1 : 0;

      // Step 6+ (第 7 步终极合体 & 自由探索): Organic BGA Package Substrate + Front Plaques
      packageStage.target = full || step >= 6 ? 1 : 0;
      plaquesStage.target = full || step >= 6 ? 1 : 0;
    };

    // =========================================================================
    // Anchors, Layers & Part Registry
    // =========================================================================
    const partAnchors = new Map<string, THREE.Object3D>([
      ['serdes-ingress', serdesInAnchor],
      ['ingress-pipeline', pipelineAnchor],
      ['lookup-tcam', tcamAnchor],
      ['crossbar-fabric', crossbarAnchor],
      ['packet-buffer', bufferAnchor],
      ['egress-serdes', egressAnchor],
      ['control-sharp', ctrlSharpAnchor],
      ['asic-package', packageAnchor],
    ]);

    const layers = new Map<string, THREE.Object3D[]>([
      ['ihs-lid', ihsLidObjs],
      ['metal-routing', metalRoutingObjs],
      ['stage-plaques', [stagePlaqueGroup]],
    ]);

    const partObjects = new Map<string, THREE.Object3D[]>();
    root.traverse((obj) => {
      const pid = obj.userData.partId as string | undefined;
      if (!pid) return;
      const arr = partObjects.get(pid) ?? [];
      arr.push(obj);
      partObjects.set(pid, arr);
    });

    return {
      root,
      partObjects,
      partAnchors,
      layers,
      xrayTargets,
      explodables,
      flowRoutes: buildSwitchAsicRoutes(),
      onTourStep: applyStepVisibility,
      updateDynamic: (elapsed: number) => {
        // 0. Smooth spring-like progressive reveal animation for every silicon stage
        for (const st of revealStages) {
          const diff = st.target - st.current;
          if (Math.abs(diff) > 0.002) {
            st.current += diff * 0.14;
          } else {
            st.current = st.target;
          }
          const visible = st.current > 0.015;
          st.pivot.visible = visible;
          if (visible) {
            // Smooth cubic ease-out for crisp pop-in assembly
            const p = st.current;
            const eased = 1 - Math.pow(1 - p, 3);
            const s = Math.max(0.01, eased);
            st.pivot.scale.set(s, s, s);
            st.pivot.position.y = (1 - eased) * st.dropHeight;
          }
        }

        // 0.5 Single Switch Gate pulse in Step 1
        swGateMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 4.2) * 0.55;

        // 1. Staggered clock wave across the 3 Ingress Pipeline stages
        for (let s = 0; s < pipelineLeds.length; s++) {
          pipelineLeds[s].emissiveIntensity =
            0.95 + Math.max(0, Math.sin(elapsed * 5.2 - s * 1.15)) * 1.35;
        }

        // 2. Dynamic Crossbar crosspoint switching activity
        for (let k = 0; k < crosspointMats.length; k++) {
          const isPrimary = k === 3 || k === 12;
          if (isPrimary) {
            crosspointMats[k].emissiveIntensity = 1.65 + Math.sin(elapsed * 4.5 + k) * 0.65;
          } else {
            crosspointMats[k].emissiveIntensity = 0.25 + Math.max(0, Math.sin(elapsed * 2.8 + k * 0.9)) * 0.7;
          }
        }

        // 3. Live VOQ queue occupancy animation on Shared Packet Buffer towers
        for (let b = 0; b < queueBars.length; b++) {
          const fill = 0.28 + 0.68 * (0.5 + 0.5 * Math.sin(elapsed * 2.2 + b * 1.1));
          queueBars[b].scale.y = fill;
          queueBars[b].position.y = 0.09 + (0.32 * fill) / 2;
        }
      },
    };
  },
};
