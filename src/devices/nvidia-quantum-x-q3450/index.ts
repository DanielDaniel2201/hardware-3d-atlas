import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import type { DeviceBuildResult, DeviceDefinition, FlowRoute } from '../../engine/types';
import {
  Q3450_CAMERA_PRESETS,
  Q3450_FLOWS,
  Q3450_LAYERS,
  Q3450_PARTS,
  Q3450_TOUR_STEPS,
} from './metadata';
import { buildChassis, CHASSIS_D } from './buildChassis';
import { ASIC_CENTERS, buildMainboard, PCB_TOP_Y } from './buildMainboard';
import { buildOptics } from './buildOptics';
import { buildCoolingAndPower } from './buildCoolingPower';

function buildFlowRoutes(): FlowRoute[] {
  const routes: FlowRoute[] = [];
  const dieY = PCB_TOP_Y + 0.14;
  const shuffleY = 0.3;

  // 1. 200G PAM4 Ultra-short SerDes traces (Quantum-3 Die -> Surrounding COUPE Engines)
  ASIC_CENTERS.forEach((c, idx) => {
    for (const dz of [-0.56, 0.56]) {
      for (const dx of [-0.42, 0, 0.42]) {
        routes.push({
          id: `serdes-${idx}-${dz}-${dx}`,
          flowId: 'serdes',
          radius: 0.014,
          pulseCount: 2,
          partIds: ['quantum3-asic', 'coupe-engine'],
          points: [
            { pos: [c.x + dx * 0.45, dieY, c.z + Math.sign(dz) * 0.28] },
            { pos: [c.x + dx * 0.78, dieY - 0.01, c.z + Math.sign(dz) * 0.42] },
            { pos: [c.x + dx, dieY - 0.02, c.z + dz] },
          ],
        });
      }
    }
  });

  // 2. External Light Source (18× ELS) Continuous-Wave 1310nm Laser Supply
  const elsExplode: [number, number, number] = [0, -0.06, 1.48];
  const shuffleExplode: [number, number, number] = [0, 0.85, 0.35];

  for (let i = 0; i < 6; i++) {
    const startX = -1.55 + i * 0.62;
    const target = ASIC_CENTERS[i % 4];
    const sideOff = i % 2 === 0 ? -0.35 : 0.35;

    routes.push({
      id: `laser-cw-${i}`,
      flowId: 'laser-cw',
      radius: 0.022,
      pulseCount: 4,
      partIds: ['els-modules', 'fiber-shuffle', 'coupe-engine'],
      points: [
        { pos: [startX, -0.45, CHASSIS_D / 2 - 0.1], explode: elsExplode },
        { pos: [startX, -0.32, 3.15], explode: [0, 0.1, 0.55] },
        { pos: [startX * 0.85, shuffleY, 2.25], explode: shuffleExplode },
        { pos: [target.x + sideOff, shuffleY - 0.04, target.z + 0.65], explode: [0, 0.35, 0.12] },
        { pos: [target.x + sideOff, dieY, target.z + 0.56] },
      ],
    });
  }

  // 3. Modulated 800G XDR Silicon Photonics Data Light (COUPE -> Fiber Shuffle -> 144× Front MPO)
  const mpoExplode: [number, number, number] = [0, 0.15, 0.65];

  for (let bank = 0; bank < 6; bank++) {
    const mpoX = -1.68 + bank * 0.672;
    const asic = ASIC_CENTERS[bank < 3 ? (bank % 2 === 0 ? 0 : 2) : (bank % 2 === 0 ? 1 : 3)];
    const off = ((bank % 3) - 1) * 0.36;

    routes.push({
      id: `optics-data-${bank}`,
      flowId: 'optics-data',
      radius: 0.026,
      pulseCount: 5,
      partIds: ['coupe-engine', 'fiber-shuffle', 'mpo-front-panel'],
      points: [
        { pos: [asic.x + off, dieY, asic.z + 0.56] },
        { pos: [asic.x + off, shuffleY + 0.03, asic.z + 0.85], explode: [0, 0.45, 0.15] },
        { pos: [(asic.x + mpoX) * 0.5, shuffleY + 0.07, 2.2], explode: shuffleExplode },
        { pos: [mpoX, shuffleY + 0.04, 3.45], explode: [0, 0.45, 0.45] },
        { pos: [mpoX, 0.24, CHASSIS_D / 2 + 0.04], explode: mpoExplode },
      ],
    });
  }

  // 4. Dual Parallel Liquid-Cooling Loops (Blue Supply -> Cold Plates -> Warm Coral Return)
  const coolExplode: [number, number, number] = [0, 1.48, 0];
  const udqExplode: [number, number, number] = [0, 0.25, -0.68];
  const cpY = PCB_TOP_Y + 0.33;

  for (const side of [-1, 1]) {
    const outerX = side * 1.78;
    const innerX = side * 1.42;
    const asicX = side * 0.96;

    routes.push({
      id: `cooling-loop-${side > 0 ? 'R' : 'L'}`,
      flowId: 'cooling',
      radius: 0.036,
      pulseCount: 7,
      gradientEnd: true,
      partIds: ['rear-udq4', 'liquid-coldplates', 'quantum3-asic', 'coupe-engine'],
      points: [
        { pos: [outerX, -0.08, -CHASSIS_D / 2 - 0.25], explode: udqExplode },
        { pos: [outerX, cpY, -3.35], explode: coolExplode },
        { pos: [asicX + side * 0.35, cpY, -1.65], explode: coolExplode },
        { pos: [asicX + side * 0.35, cpY, 0.55], explode: coolExplode },
        { pos: [asicX - side * 0.35, cpY, 0.55], explode: coolExplode },
        { pos: [asicX - side * 0.35, cpY, -1.65], explode: coolExplode },
        { pos: [innerX, cpY, -3.35], explode: coolExplode },
        { pos: [innerX, -0.08, -CHASSIS_D / 2 - 0.25], explode: udqExplode },
      ],
    });
  }

  // 5. 48V DC Blind-Mate Busbar Power -> Multi-Phase VRM -> 4× Quantum-3 ASICs
  const busExplode: [number, number, number] = [0, -0.22, -0.72];

  for (const side of [-1, 1]) {
    const bx = side * 0.68;
    const vrmX = side * 1.85;
    const asicX = side * 0.96;

    routes.push({
      id: `power-rail-${side > 0 ? 'R' : 'L'}`,
      flowId: 'power',
      radius: 0.028,
      pulseCount: 5,
      partIds: ['power-busbar', 'quantum3-asic', 'els-modules', 'mgmt-board'],
      points: [
        { pos: [bx, -0.34, -CHASSIS_D / 2 - 0.22], explode: busExplode },
        { pos: [bx, PCB_TOP_Y + 0.08, -3.25] },
        { pos: [vrmX, PCB_TOP_Y + 0.09, -2.35] },
        { pos: [asicX, PCB_TOP_Y + 0.09, -1.55] },
        { pos: [asicX, PCB_TOP_Y + 0.09, 0.55] },
      ],
    });
  }

  // 6. NVOS / BMC Telemetry & Closed-Loop MRM Thermal Tuning
  const mgmtExplode: [number, number, number] = [0, 0.55, -0.45];

  ASIC_CENTERS.forEach((c, i) => {
    routes.push({
      id: `mgmt-link-${i}`,
      flowId: 'mgmt',
      radius: 0.017,
      pulseCount: 3,
      partIds: ['mgmt-board', 'quantum3-asic', 'coupe-engine', 'els-modules'],
      points: [
        { pos: [0, PCB_TOP_Y + 0.24, -3.12], explode: mgmtExplode },
        { pos: [c.x * 0.45, PCB_TOP_Y + 0.16, -2.45] },
        { pos: [c.x, PCB_TOP_Y + 0.14, c.z] },
      ],
    });
  });

  return routes;
}

export const NVIDIA_QUANTUM_X_Q3450: DeviceDefinition = {
  id: 'nvidia-quantum-x-q3450-ld',
  name: 'NVIDIA Quantum-X Photonics Q3450-LD',
  subtitle: '4U 115.2 Tb/s 硅光共封装 (CPO) InfiniBand 交换机',
  specPills: ['115.2 Tb/s', '144×800G XDR', '4× Quantum-3', '18× ELS', '4U 液冷 CPO'],
  parts: Q3450_PARTS,
  flows: Q3450_FLOWS,
  layers: Q3450_LAYERS,
  cameraPresets: Q3450_CAMERA_PRESETS,
  defaultCamera: {
    position: [7.6, 5.2, 8.6],
    target: [0, 0.2, 0],
  },
  tourSteps: Q3450_TOUR_STEPS,

  build(materials: MaterialLibrary): DeviceBuildResult {
    const root = new THREE.Group();
    root.name = 'NVIDIA_Quantum_X_Q3450_LD';

    const chassis = buildChassis(materials);
    const mainboard = buildMainboard(materials);
    const optics = buildOptics(materials);
    const coolPower = buildCoolingAndPower(materials);

    root.add(chassis.chassisGroup);
    root.add(chassis.topLidGroup);
    root.add(mainboard.mainboardGroup);
    root.add(optics.elsGroup);
    root.add(optics.shuffleGroup);
    root.add(coolPower.coolingGroup);
    root.add(coolPower.rearUdqGroup);
    root.add(coolPower.powerBusbarGroup);

    const partAnchors = new Map<string, THREE.Object3D>([
      ['chassis-4u', chassis.chassisAnchor],
      ['mpo-front-panel', chassis.mpoAnchor],
      ['quantum3-asic', mainboard.asicAnchor],
      ['coupe-engine', mainboard.coupeAnchor],
      ['mgmt-board', mainboard.mgmtAnchor],
      ['els-modules', optics.elsAnchor],
      ['fiber-shuffle', optics.shuffleAnchor],
      ['liquid-coldplates', coolPower.coldPlateAnchor],
      ['rear-udq4', coolPower.udqAnchor],
      ['power-busbar', coolPower.busbarAnchor],
    ]);

    const layers = new Map<string, THREE.Object3D[]>([
      ['top-lid', [chassis.topLidGroup]],
      ['cooling', [coolPower.coolingGroup]],
      ['fiber-shuffle', [optics.shuffleGroup]],
    ]);

    const explodables = [
      ...chassis.explodables,
      ...mainboard.explodables,
      ...optics.explodables,
      ...coolPower.explodables,
    ];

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
      xrayTargets: chassis.xrayTargets,
      explodables,
      flowRoutes: buildFlowRoutes(),
      updateDynamic: (elapsed: number) => {
        // Subtle living heartbeat glow on MRM optical indicator & status LEDs
        materials.ledCyan.emissiveIntensity = 1.45 + Math.sin(elapsed * 3.2) * 0.45;
        materials.ledGreen.emissiveIntensity = 1.65 + Math.sin(elapsed * 2.1) * 0.35;
      },
    };
  },
};
