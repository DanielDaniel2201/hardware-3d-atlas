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
import {
  ASIC_CENTERS,
  buildMainboard,
  getAsicExplodeDelta,
  getCoupeWorldExplodeDelta,
  MAINBOARD_EXPLODE,
  PCB_TOP_Y,
} from './buildMainboard';
import { buildOptics } from './buildOptics';
import { buildCoolingAndPower, COOLING_POWER_EXPLODE } from './buildCoolingPower';
import {
  buildDynamicCables,
  createCoolingReturnRoutes,
  createCoolingSupplyRoutes,
  createDataFiberRoutes,
  createElsToShuffleRoutes,
  createShuffleToCoupeLaserRoutes,
  type SharedCableRoute,
} from './cableRoutes';

function buildFlowRoutes(
  elsPmRoutes: SharedCableRoute[],
  coupePmRoutes: SharedCableRoute[],
  dataRoutes: SharedCableRoute[],
  supplyRoutes: SharedCableRoute[],
  returnRoutes: SharedCableRoute[]
): FlowRoute[] {
  const routes: FlowRoute[] = [];
  const dieY = PCB_TOP_Y + 0.115; // Exact Quantum-3 ASIC die top surface
  const coupeEicY = PCB_TOP_Y + 0.095; // Exact COUPE EIC level

  // 1. 200G PAM4 Ultra-short SerDes traces (Quantum-3 Die -> Surrounding COUPE Engines)
  ASIC_CENTERS.forEach((c, idx) => {
    const asicEx = getAsicExplodeDelta(c);
    for (const dz of [-0.56, 0.56]) {
      const coupeEx = getCoupeWorldExplodeDelta(c, dz > 0);
      const midEx: [number, number, number] = [
        (asicEx[0] + coupeEx[0]) * 0.5,
        (asicEx[1] + coupeEx[1]) * 0.5,
        (asicEx[2] + coupeEx[2]) * 0.5,
      ];
      for (const dx of [-0.44, 0, 0.44]) {
        routes.push({
          id: `serdes-${idx}-${dz}-${dx}`,
          flowId: 'serdes',
          radius: 0.013,
          pulseRadius: 0.032,
          pulseCount: 2,
          tubularSegments: 20,
          partIds: ['quantum3-asic', 'coupe-engine'],
          points: [
            { pos: [c.x + dx * 0.55, dieY, c.z + Math.sign(dz) * 0.31], explode: asicEx },
            { pos: [c.x + dx * 0.82, (dieY + coupeEicY) * 0.5, c.z + Math.sign(dz) * 0.43], explode: midEx },
            { pos: [c.x + dx, coupeEicY, c.z + dz], explode: coupeEx },
          ],
        });
      }
    }
  });

  // 2A. All 18 × ELS Modules -> Fiber Shuffle Box (CW 1310nm Laser Trunks)
  for (const cable of elsPmRoutes) {
    routes.push({
      id: `laser-cw-${cable.id}`,
      flowId: 'laser-cw',
      radius: cable.physicalRadius + 0.004,
      pulseRadius: 0.024,
      tubeOpacity: 0.16,
      pulseCount: 2,
      tubularSegments: cable.tubularSegments,
      partIds: ['els-modules', 'fiber-shuffle', 'coupe-engine'],
      points: cable.points,
    });
  }

  // 2B. Fiber Shuffle Box -> All 24 × COUPE Engines (Dedicated CW Laser Drops)
  for (const cable of coupePmRoutes) {
    routes.push({
      id: `laser-cw-${cable.id}`,
      flowId: 'laser-cw',
      radius: cable.physicalRadius + 0.004,
      pulseRadius: 0.022,
      tubeOpacity: 0.16,
      pulseCount: 2,
      tubularSegments: cable.tubularSegments,
      partIds: ['els-modules', 'fiber-shuffle', 'coupe-engine'],
      points: cable.points,
    });
  }

  // 3. Modulated 800G XDR Silicon Photonics Data Light (All 24 COUPE -> Shuffle -> 144× Front MPO)
  for (const cable of dataRoutes) {
    routes.push({
      id: `optics-data-${cable.id}`,
      flowId: 'optics-data',
      radius: cable.physicalRadius + 0.004,
      pulseRadius: 0.025,
      tubeOpacity: 0.16,
      pulseCount: 3,
      tubularSegments: cable.tubularSegments,
      partIds: ['coupe-engine', 'fiber-shuffle', 'mpo-front-panel'],
      points: cable.points,
    });
  }

  // 4. Dual Parallel Liquid-Cooling Loops
  //    100% shared curves with physical blue supply & warm coral return hoses!
  for (const cable of supplyRoutes) {
    routes.push({
      id: `flow-${cable.id}`,
      flowId: 'cooling',
      radius: cable.physicalRadius + 0.007,
      pulseRadius: cable.physicalRadius * 1.65,
      tubeOpacity: 0.22,
      pulseCount: 5,
      tubularSegments: cable.tubularSegments,
      colorOverride: '#38bdf8',
      partIds: ['rear-udq4', 'liquid-coldplates', 'quantum3-asic', 'coupe-engine'],
      points: cable.points,
    });
  }

  for (const cable of returnRoutes) {
    routes.push({
      id: `flow-${cable.id}`,
      flowId: 'cooling',
      radius: cable.physicalRadius + 0.007,
      pulseRadius: cable.physicalRadius * 1.65,
      tubeOpacity: 0.22,
      pulseCount: 5,
      tubularSegments: cable.tubularSegments,
      colorOverride: '#f43f5e',
      partIds: ['rear-udq4', 'liquid-coldplates', 'quantum3-asic', 'coupe-engine'],
      points: cable.points,
    });
  }

  // 5. 48V DC Blind-Mate Busbar Power -> Multi-Phase VRM -> 4× Quantum-3 ASICs
  const busExplode = COOLING_POWER_EXPLODE.powerBusbar;

  for (const side of [-1, 1]) {
    const bx = side * 0.68;
    const vrmX = side * 1.88;
    const asicX = side * 0.96;
    const vrmEx = side < 0 ? MAINBOARD_EXPLODE.vrmLeft : MAINBOARD_EXPLODE.vrmRight;
    const rearAsic = ASIC_CENTERS[side < 0 ? 2 : 3];
    const frontAsic = ASIC_CENTERS[side < 0 ? 0 : 1];

    routes.push({
      id: `power-rail-${side > 0 ? 'R' : 'L'}`,
      flowId: 'power',
      radius: 0.024,
      pulseRadius: 0.056,
      pulseCount: 5,
      partIds: ['power-busbar', 'quantum3-asic', 'els-modules', 'mgmt-board'],
      points: [
        { pos: [bx, -0.34, -CHASSIS_D / 2 - 0.18], explode: busExplode },
        { pos: [bx, PCB_TOP_Y + 0.08, -3.28], explode: busExplode },
        { pos: [bx, PCB_TOP_Y + 0.06, -3.15] },
        { pos: [vrmX, PCB_TOP_Y + 0.09, -2.35], explode: vrmEx },
        { pos: [asicX, PCB_TOP_Y + 0.09, -1.55], explode: getAsicExplodeDelta(rearAsic) },
        { pos: [asicX, PCB_TOP_Y + 0.09, 0.55], explode: getAsicExplodeDelta(frontAsic) },
      ],
    });
  }

  // 6. NVOS / BMC Telemetry & Closed-Loop MRM Thermal Tuning
  const mgmtExplode = MAINBOARD_EXPLODE.mgmtBoard;

  ASIC_CENTERS.forEach((c, i) => {
    const asicEx = getAsicExplodeDelta(c);
    routes.push({
      id: `mgmt-link-${i}`,
      flowId: 'mgmt',
      radius: 0.016,
      pulseRadius: 0.038,
      pulseCount: 3,
      partIds: ['mgmt-board', 'quantum3-asic', 'coupe-engine', 'els-modules'],
      points: [
        { pos: [c.x * 0.35, PCB_TOP_Y + 0.19, -2.68], explode: mgmtExplode },
        {
          pos: [c.x * 0.55, PCB_TOP_Y + 0.16, -2.25],
          explode: [asicEx[0] * 0.35, 0.95, -0.75],
        },
        { pos: [c.x, dieY, c.z], explode: asicEx },
      ],
    });
  });

  return routes;
}

export const NVIDIA_QUANTUM_X_Q3450: DeviceDefinition = {
  id: 'nvidia-quantum-x-q3450-ld',
  kind: 'device',
  name: 'NVIDIA Quantum-X Photonics Q3450-LD',
  subtitle: '4U 115.2 Tb/s 硅光共封装 (CPO) InfiniBand 交换机',
  specPills: ['115.2 Tb/s', '144×800G XDR', '4× Quantum-3', '18× ELS', '4U 液冷 CPO'],
  parts: Q3450_PARTS,
  flows: Q3450_FLOWS,
  defaultActiveFlows: ['laser-cw', 'optics-data'],
  explodeSectionTitle: '结构拆解与图层',
  partsSectionTitle: '核心子系统索引',
  floorExplodeDrop: 1.38,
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

    // Shared stretchable cable & coolant pipe routes (Single Source of Truth for meshes + pulses)
    const elsPmRoutes = createElsToShuffleRoutes();
    const coupePmRoutes = createShuffleToCoupeLaserRoutes();
    const dataRoutes = createDataFiberRoutes();
    const supplyRoutes = createCoolingSupplyRoutes();
    const returnRoutes = createCoolingReturnRoutes();
    const dynamicCables = buildDynamicCables(
      materials,
      elsPmRoutes,
      coupePmRoutes,
      dataRoutes,
      supplyRoutes,
      returnRoutes
    );

    root.add(chassis.chassisGroup);
    root.add(chassis.topLidGroup);
    root.add(mainboard.mainboardGroup);
    root.add(optics.elsGroup);
    root.add(optics.shuffleGroup);
    root.add(dynamicCables.fiberCablesGroup);
    root.add(coolPower.coolingGroup);
    root.add(dynamicCables.coolingPipesGroup);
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
      ['cooling', [coolPower.coolingGroup, dynamicCables.coolingPipesGroup]],
      ['fiber-shuffle', [optics.shuffleGroup, dynamicCables.fiberCablesGroup]],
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
      flowRoutes: buildFlowRoutes(
        elsPmRoutes,
        coupePmRoutes,
        dataRoutes,
        supplyRoutes,
        returnRoutes
      ),
      updateDynamic: (elapsed: number, explodeFactor: number) => {
        // Stretch all physical fibers & liquid hoses seamlessly with explodeFactor
        dynamicCables.update(explodeFactor);
        // Subtle living heartbeat glow on MRM optical indicator & status LEDs
        materials.ledCyan.emissiveIntensity = 1.45 + Math.sin(elapsed * 3.2) * 0.45;
        materials.ledGreen.emissiveIntensity = 1.65 + Math.sin(elapsed * 2.1) * 0.35;
      },
    };
  },
};
