import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import { buildExplodedCurve } from '../../engine/SignalTracer';
import type { FlowControlPoint } from '../../engine/types';
import { CHASSIS_D, CHASSIS_EXPLODE } from './buildChassis';
import { ASIC_CENTERS, getCoupeWorldExplodeDelta, PCB_TOP_Y } from './buildMainboard';
import { OPTICS_EXPLODE } from './buildOptics';
import { COOLING_POWER_EXPLODE } from './buildCoolingPower';

export interface SharedCableRoute {
  id: string;
  points: FlowControlPoint[];
  physicalRadius: number;
  tubularSegments: number;
  radialSegments: number;
  partId: string;
}

export interface DynamicCablesBuildOut {
  fiberCablesGroup: THREE.Group;
  coolingPipesGroup: THREE.Group;
  update: (explodeFactor: number) => void;
}

interface CoupeInstance {
  id: string;
  asicIdx: number;
  isFrontEdge: boolean;
  epX: number;
  fauCenterX: number;
  fauCenterZ: number;
  explode: [number, number, number];
  mpoBank: number; // 0..5 left-to-right monotonic mapping
  mpoRow: number; // 0..3 front-to-rear mapping
  shuffleX: number; // Organized X slot inside Fiber Shuffle manifold box
}

const TRAY_Y = 0.22;
const FAU_TOP_Y = PCB_TOP_Y + 0.139; // Exact top center of COUPE micro-lens FAU block
const PLATE_BASE_Y = PCB_TOP_Y + 0.22; // -0.40
const PIPE_Y = PLATE_BASE_Y + 0.1; // -0.30 (exact center of cold plate copper barbs)

// Enumerate all 24 TSMC COUPE Silicon Photonics Engines (4 ASICs × 6 engines each)
// Every single COUPE receives BOTH 1 amber CW laser input AND 1 emerald 800G data output!
function getAll24CoupeInstances(): CoupeInstance[] {
  const list: CoupeInstance[] = [];
  const epXs = [-0.44, 0, 0.44];

  // Order rows front-to-back for clean, non-crossing MPO row assignment:
  // row 0: Front ASICs (+Z front COUPE edge)
  // row 1: Front ASICs (-Z rear COUPE edge)
  // row 2: Rear ASICs (+Z front COUPE edge)
  // row 3: Rear ASICs (-Z rear COUPE edge)
  const rowOrder: Array<{ isFrontAsic: boolean; isFrontEdge: boolean; mpoRow: number }> = [
    { isFrontAsic: true, isFrontEdge: true, mpoRow: 0 },
    { isFrontAsic: true, isFrontEdge: false, mpoRow: 1 },
    { isFrontAsic: false, isFrontEdge: true, mpoRow: 2 },
    { isFrontAsic: false, isFrontEdge: false, mpoRow: 3 },
  ];

  for (const side of [0, 1]) {
    // side 0 = Left ASICs (0: FL, 2: RL) -> MPO Banks 0, 1, 2
    // side 1 = Right ASICs (1: FR, 3: RR) -> MPO Banks 3, 4, 5
    for (let colIdx = 0; colIdx < 3; colIdx++) {
      const epX = epXs[colIdx];
      const mpoBank = side * 3 + colIdx; // 0..5 strictly left to right
      const bankCenterX = -1.68 + mpoBank * 0.672;

      for (const ro of rowOrder) {
        const asicIdx = ro.isFrontAsic ? side : side + 2;
        const asic = ASIC_CENTERS[asicIdx];
        const edgeSign = ro.isFrontEdge ? 1 : -1;

        // Rear COUPE engines are rotated PI around Y, so local FAU +0.055 becomes -0.055 in world Z
        const fauCenterX = asic.x + epX;
        const fauCenterZ = asic.z + edgeSign * (0.56 + 0.055);
        const explode = getCoupeWorldExplodeDelta(asic, ro.isFrontEdge);

        // Spread the 4 rows neatly across each bank's slot inside the Fiber Shuffle box
        const shuffleX = bankCenterX + (ro.mpoRow - 1.5) * 0.095;

        list.push({
          id: `a${asicIdx}-${ro.isFrontEdge ? 'F' : 'R'}-${colIdx}`,
          asicIdx,
          isFrontEdge: ro.isFrontEdge,
          epX,
          fauCenterX,
          fauCenterZ,
          explode,
          mpoBank,
          mpoRow: ro.mpoRow,
          shuffleX,
        });
      }
    }
  }

  return list;
}

// =========================================================================
// 1A. 18 × Amber PM Fiber Trunks: ALL 18 ELS Modules -> Fiber Shuffle Box
//     Zero empty ELS slots! Every module feeds CW 1310nm laser into the shuffle box.
// =========================================================================
export function createElsToShuffleRoutes(): SharedCableRoute[] {
  const routes: SharedCableRoute[] = [];
  const elsSlideEx = OPTICS_EXPLODE.elsSlide;
  const shuffleEx = OPTICS_EXPLODE.shuffleTray;
  const startZ = CHASSIS_D / 2 - 0.52 - 0.58; // 3.10: exact ELS rear gold coupler tip

  for (let row = 0; row < 2; row++) {
    const startY = row === 0 ? -0.37 : -0.64;
    const rowSpreadX = row === 0 ? -0.055 : 0.055; // Prevent upper/lower fibers overlapping

    for (let col = 0; col < 9; col++) {
      const startX = -1.76 + col * 0.44;
      const trayX = THREE.MathUtils.clamp(startX * 0.94 + rowSpreadX, -1.72, 1.72);
      const boxX = THREE.MathUtils.clamp(startX * 0.92 + rowSpreadX, -1.68, 1.68);

      const points: FlowControlPoint[] = [
        // Anchored directly into this ELS module's rear gold coupler
        { pos: [startX, startY, startZ], explode: elsSlideEx },
        // Straight horizontal pull-out behind ELS coupler
        { pos: [startX, startY + 0.03, startZ - 0.28], explode: elsSlideEx },
        // Sweeping cleanly up into Fiber Shuffle front comb
        { pos: [trayX, TRAY_Y + 0.045, 2.98], explode: shuffleEx },
        // Entering Fiber Shuffle central optical splitter/shuffle manifold box
        { pos: [boxX, TRAY_Y + 0.068, 2.48], explode: shuffleEx },
        { pos: [boxX, TRAY_Y + 0.072, 2.22], explode: shuffleEx },
      ];

      routes.push({
        id: `els-pm-r${row}-c${col}`,
        points,
        physicalRadius: 0.0085,
        tubularSegments: 26,
        radialSegments: 6,
        partId: 'fiber-shuffle',
      });
    }
  }

  return routes;
}

// =========================================================================
// 1B. 24 × Amber PM Fiber Drops: Fiber Shuffle Box -> ALL 24 COUPE Engines
//     Every COUPE engine gets its own dedicated CW laser feed on the left FAU port.
// =========================================================================
export function createShuffleToCoupeLaserRoutes(): SharedCableRoute[] {
  const coupes = getAll24CoupeInstances();
  const shuffleEx = OPTICS_EXPLODE.shuffleTray;

  return coupes.map((c) => {
    const fauX = c.fauCenterX - 0.045; // Left optical lane on this COUPE FAU block
    const shufX = c.shuffleX - 0.025;
    // Guide point cleanly above the COUPE so the fiber drops vertically into the micro-lens FAU
    const entryLiftY = c.mpoRow >= 2 ? 0.32 : 0.22;

    const points: FlowControlPoint[] = [
      // Exiting Fiber Shuffle central splitter box
      { pos: [shufX, TRAY_Y + 0.072, 2.22], explode: shuffleEx },
      { pos: [shufX, TRAY_Y + 0.06, 1.72], explode: shuffleEx },
      // Organized exit along Fiber Shuffle rear edge
      { pos: [shufX * 0.55 + fauX * 0.45, TRAY_Y + 0.045, 0.95], explode: shuffleEx },
      // Vertical entry guide directly above target COUPE FAU
      { pos: [fauX, FAU_TOP_Y + entryLiftY, c.fauCenterZ], explode: c.explode },
      // Anchored squarely into the COUPE FAU laser-input port
      { pos: [fauX, FAU_TOP_Y, c.fauCenterZ], explode: c.explode },
    ];

    return {
      id: `coupe-pm-${c.id}`,
      points,
      physicalRadius: 0.0078,
      tubularSegments: 26,
      radialSegments: 6,
      partId: 'fiber-shuffle',
    };
  });
}

// =========================================================================
// 2. 24 × Emerald-Green 800G Data Fibers: ALL 24 COUPE Engines -> Shuffle -> 144× MPO
//    Paired 1-to-1 with every COUPE engine's right FAU port -> 6 MPO banks × 4 rows!
// =========================================================================
export function createDataFiberRoutes(): SharedCableRoute[] {
  const coupes = getAll24CoupeInstances();
  const shuffleEx = OPTICS_EXPLODE.shuffleTray;
  const mpoEx = CHASSIS_EXPLODE.mpoPanel;
  const mpoBackZ = CHASSIS_D / 2 - 0.09; // 4.11: exact rear surface of MPO backplate

  return coupes.map((c) => {
    const fauX = c.fauCenterX + 0.045; // Right optical lane on the EXACT SAME COUPE FAU block
    const shufX = c.shuffleX + 0.025;
    const entryLiftY = c.mpoRow >= 2 ? 0.34 : 0.24;

    // Exact center of target MPO bank & row (6 banks × 4 rows = 24 exact bundles)
    const mpoX = -1.68 + c.mpoBank * 0.672 + (c.mpoRow - 1.5) * 0.042;
    const mpoY = 0.43 - c.mpoRow * 0.14;

    const points: FlowControlPoint[] = [
      // Anchored squarely into this COUPE FAU data-output port (paired beside amber PM fiber)
      { pos: [fauX, FAU_TOP_Y, c.fauCenterZ], explode: c.explode },
      // Vertical rise out of COUPE micro-lens FAU
      { pos: [fauX, FAU_TOP_Y + entryLiftY, c.fauCenterZ], explode: c.explode },
      // Entering Fiber Shuffle rear tray edge cleanly parallel to its paired PM fiber
      { pos: [shufX * 0.55 + fauX * 0.45, TRAY_Y + 0.075, 0.95], explode: shuffleEx },
      // Passing through Fiber Shuffle central cross-connect manifold box
      { pos: [shufX, TRAY_Y + 0.098, 2.22], explode: shuffleEx },
      // Organized along Fiber Shuffle front comb
      { pos: [mpoX, TRAY_Y + 0.07, 3.12], explode: shuffleEx },
      // Straight horizontal entry into MPO bank rear
      { pos: [mpoX, mpoY, mpoBackZ - 0.34], explode: mpoEx },
      // Anchored directly into target MPO backplate bank & row
      { pos: [mpoX, mpoY, mpoBackZ], explode: mpoEx },
    ];

    return {
      id: `coupe-data-${c.id}`,
      points,
      physicalRadius: 0.0088,
      tubularSegments: 34,
      radialSegments: 6,
      partId: 'fiber-shuffle',
    };
  });
}

// =========================================================================
// 3. Dual Parallel Liquid-Cooling Supply Pipes (Coolant Blue)
//    Exact anchors: Rear Blue UDQ4 -> Rear Cold Plate Barb -> Front Cold Plate Barb
// =========================================================================
export function createCoolingSupplyRoutes(): SharedCableRoute[] {
  const udqEx = COOLING_POWER_EXPLODE.rearUdq;
  const coolEx = COOLING_POWER_EXPLODE.coolingLoops;
  const udqInnerZ = -CHASSIS_D / 2 + 0.16; // -4.04: exact inner face of rear UDQ4 barrel

  return ([-1, 1] as const).map((side) => {
    const outerX = side * 1.78;
    const barbX = side * (0.96 + 0.36); // ±1.32
    const rearBarbZ = -1.55 - 0.78; // -2.33
    const frontBarbZ = 0.55 - 0.78; // -0.23

    const points: FlowControlPoint[] = [
      { pos: [outerX, -0.08, udqInnerZ], explode: udqEx },
      { pos: [outerX, -0.08, udqInnerZ + 0.34], explode: udqEx },
      { pos: [outerX, PIPE_Y, -3.15], explode: coolEx },
      { pos: [outerX, PIPE_Y, -2.52], explode: coolEx },
      { pos: [barbX, PIPE_Y, rearBarbZ], explode: coolEx },
      { pos: [barbX, PIPE_Y + 0.19, -1.25], explode: coolEx },
      { pos: [barbX, PIPE_Y, frontBarbZ], explode: coolEx },
    ];

    return {
      id: `cooling-supply-${side > 0 ? 'R' : 'L'}`,
      points,
      physicalRadius: 0.044,
      tubularSegments: 48,
      radialSegments: 12,
      partId: 'liquid-coldplates',
    };
  });
}

// =========================================================================
// 4. Dual Parallel Liquid-Cooling Return Pipes (Warm Coral/Red)
//    Exact anchors: Front Cold Plate Barb -> Rear Cold Plate Barb -> Rear Red UDQ4
// =========================================================================
export function createCoolingReturnRoutes(): SharedCableRoute[] {
  const udqEx = COOLING_POWER_EXPLODE.rearUdq;
  const coolEx = COOLING_POWER_EXPLODE.coolingLoops;
  const udqInnerZ = -CHASSIS_D / 2 + 0.16; // -4.04

  return ([-1, 1] as const).map((side) => {
    const innerX = side * 1.42;
    const barbX = side * (0.96 - 0.36); // ±0.60
    const rearBarbZ = -1.55 - 0.78; // -2.33
    const frontBarbZ = 0.55 - 0.78; // -0.23

    const points: FlowControlPoint[] = [
      { pos: [barbX, PIPE_Y, frontBarbZ], explode: coolEx },
      { pos: [barbX, PIPE_Y + 0.22, -1.25], explode: coolEx },
      { pos: [barbX, PIPE_Y, rearBarbZ], explode: coolEx },
      { pos: [innerX, PIPE_Y, -2.68], explode: coolEx },
      { pos: [innerX, PIPE_Y, -3.22], explode: coolEx },
      { pos: [innerX, -0.08, udqInnerZ + 0.34], explode: udqEx },
      { pos: [innerX, -0.08, udqInnerZ], explode: udqEx },
    ];

    return {
      id: `cooling-return-${side > 0 ? 'R' : 'L'}`,
      points,
      physicalRadius: 0.044,
      tubularSegments: 48,
      radialSegments: 12,
      partId: 'liquid-coldplates',
    };
  });
}

// =========================================================================
// Dynamic Stretchable Physical Cable & Hose Builder
// Rebuilds TubeGeometry smoothly using the exact same curve as SignalTracer!
// =========================================================================
interface StretchableEntry {
  mesh: THREE.Mesh;
  route: SharedCableRoute;
}

export function buildDynamicCables(
  materials: MaterialLibrary,
  elsPmRoutes: SharedCableRoute[],
  coupePmRoutes: SharedCableRoute[],
  dataRoutes: SharedCableRoute[],
  supplyRoutes: SharedCableRoute[],
  returnRoutes: SharedCableRoute[]
): DynamicCablesBuildOut {
  const fiberCablesGroup = new THREE.Group();
  fiberCablesGroup.name = 'StretchableFiberCables';

  const coolingPipesGroup = new THREE.Group();
  coolingPipesGroup.name = 'StretchableCoolingPipes';

  const entries: StretchableEntry[] = [];

  const addBatch = (
    routes: SharedCableRoute[],
    material: THREE.Material,
    parent: THREE.Group
  ) => {
    for (const route of routes) {
      const curve = buildExplodedCurve(route.points, 0);
      const geo = new THREE.TubeGeometry(
        curve,
        route.tubularSegments,
        route.physicalRadius,
        route.radialSegments,
        false
      );
      const mesh = new THREE.Mesh(geo, material);
      mesh.userData.partId = route.partId;
      parent.add(mesh);
      entries.push({ mesh, route });
    }
  };

  addBatch(elsPmRoutes, materials.fiberPM, fiberCablesGroup);
  addBatch(coupePmRoutes, materials.fiberPM, fiberCablesGroup);
  addBatch(dataRoutes, materials.fiberData, fiberCablesGroup);
  addBatch(supplyRoutes, materials.tubingSupply, coolingPipesGroup);
  addBatch(returnRoutes, materials.tubingReturn, coolingPipesGroup);

  let lastExplode = 0;

  const update = (explodeFactor: number) => {
    if (Math.abs(explodeFactor - lastExplode) <= 0.0004) return;
    lastExplode = explodeFactor;

    for (const entry of entries) {
      const curve = buildExplodedCurve(entry.route.points, explodeFactor);
      const nextGeo = new THREE.TubeGeometry(
        curve,
        entry.route.tubularSegments,
        entry.route.physicalRadius,
        entry.route.radialSegments,
        false
      );
      entry.mesh.geometry.dispose();
      entry.mesh.geometry = nextGeo;
    }
  };

  return {
    fiberCablesGroup,
    coolingPipesGroup,
    update,
  };
}
