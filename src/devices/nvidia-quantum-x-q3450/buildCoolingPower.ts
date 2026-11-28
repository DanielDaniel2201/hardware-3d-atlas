import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import type { ExplodableEntry } from '../../engine/types';
import { CHASSIS_D } from './buildChassis';
import { ASIC_CENTERS, PCB_TOP_Y } from './buildMainboard';

export interface CoolingPowerBuildOut {
  coolingGroup: THREE.Group;
  rearUdqGroup: THREE.Group;
  powerBusbarGroup: THREE.Group;
  explodables: ExplodableEntry[];
  coldPlateAnchor: THREE.Object3D;
  udqAnchor: THREE.Object3D;
  busbarAnchor: THREE.Object3D;
}

function tagPart(obj: THREE.Object3D, partId: string): void {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

export function buildCoolingAndPower(materials: MaterialLibrary): CoolingPowerBuildOut {
  const explodables: ExplodableEntry[] = [];

  // =========================================================================
  // 1. Dual Parallel Direct-to-Chip Liquid Cooling Cold Plates & Manifolds
  // =========================================================================
  const coolingGroup = new THREE.Group();
  coolingGroup.name = 'LiquidCoolingLoops';

  const plateBaseY = PCB_TOP_Y + 0.22; // -0.40 (sits cleanly over ASIC + COUPE engines)

  ASIC_CENTERS.forEach((center) => {
    const cp = new THREE.Group();
    cp.position.set(center.x, plateBaseY, center.z);

    // Main nickel-plated copper micro-channel cold plate covering ASIC + COUPE perimeter
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.16, 1.48),
      materials.coldPlateNickel
    );
    block.position.y = 0.08;
    cp.add(block);

    // Copper base contact pedestal
    const copperBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.05, 1.34),
      materials.copperPipe
    );
    copperBase.position.y = -0.015;
    cp.add(copperBase);

    // Top CNC clamping spider bar
    const clamp = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 0.04, 0.24),
      materials.coldPlateTop
    );
    clamp.position.y = 0.17;
    cp.add(clamp);

    // 4 Corner spring retention screws
    const screwGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.14, 12);
    for (const sx of [-0.68, 0.68]) {
      for (const sz of [-0.66, 0.66]) {
        const screw = new THREE.Mesh(screwGeo, materials.chassisSilver);
        screw.position.set(sx, 0.14, sz);
        cp.add(screw);
      }
    }

    // Dual brass/copper inlet & outlet manifold elbows on rear edge
    const barbGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12);
    barbGeo.rotateX(Math.PI / 2);
    for (const bx of [-0.36, 0.36]) {
      const barb = new THREE.Mesh(barbGeo, materials.copperPipe);
      barb.position.set(bx, 0.1, -0.78);
      cp.add(barb);
    }

    coolingGroup.add(cp);
  });

  // Dual Parallel Coolant Piping (Loop A: Left, Loop B: Right)
  for (const side of [-1, 1]) {
    const outerX = side * 1.78;
    const innerX = side * 1.42;
    const asicX = side * 0.96;
    const pipeY = plateBaseY + 0.11;

    // Supply Pipe (Coolant Blue): Rear UDQ4 -> Rear Cold Plate -> Front Cold Plate
    const supplyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(outerX, -0.08, -CHASSIS_D / 2 + 0.18),
      new THREE.Vector3(outerX, pipeY, -3.4),
      new THREE.Vector3(outerX, pipeY, -2.32),
      new THREE.Vector3(asicX + side * 0.36, pipeY, -2.32),
      new THREE.Vector3(asicX + side * 0.36, pipeY + 0.14, -0.52),
      new THREE.Vector3(asicX + side * 0.36, pipeY, -0.22),
    ]);
    const supplyPipe = new THREE.Mesh(
      new THREE.TubeGeometry(supplyCurve, 44, 0.048, 12, false),
      materials.tubingSupply
    );
    coolingGroup.add(supplyPipe);

    // Return Pipe (Warm Coral/Red): Front Cold Plate -> Rear Cold Plate -> Rear UDQ4
    const returnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(asicX - side * 0.36, pipeY, -0.22),
      new THREE.Vector3(asicX - side * 0.36, pipeY + 0.18, -0.65),
      new THREE.Vector3(asicX - side * 0.36, pipeY, -2.36),
      new THREE.Vector3(innerX, pipeY, -2.65),
      new THREE.Vector3(innerX, pipeY, -3.45),
      new THREE.Vector3(innerX, -0.08, -CHASSIS_D / 2 + 0.18),
    ]);
    const returnPipe = new THREE.Mesh(
      new THREE.TubeGeometry(returnCurve, 44, 0.048, 12, false),
      materials.tubingReturn
    );
    coolingGroup.add(returnPipe);
  }

  const coldPlateAnchor = new THREE.Object3D();
  coldPlateAnchor.position.set(-0.96, plateBaseY + 0.24, 0.55);
  coolingGroup.add(coldPlateAnchor);

  tagPart(coolingGroup, 'liquid-coldplates');
  explodables.push({
    object: coolingGroup,
    basePos: coolingGroup.position.clone(),
    explodeDelta: new THREE.Vector3(0, 1.48, 0),
  });

  // =========================================================================
  // 2. Rear 4 × UDQ4 Blind-Mate Quick-Disconnect Couplings (2 Supply + 2 Return)
  // =========================================================================
  const rearUdqGroup = new THREE.Group();
  rearUdqGroup.name = 'RearUDQ4Couplings';

  const udqConfigs = [
    { x: -1.78, isSupply: true },
    { x: -1.42, isSupply: false },
    { x: 1.42, isSupply: false },
    { x: 1.78, isSupply: true },
  ];

  const barrelGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.44, 18);
  barrelGeo.rotateX(Math.PI / 2);
  const collarGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.12, 18);
  collarGeo.rotateX(Math.PI / 2);
  const tipGeo = new THREE.CylinderGeometry(0.06, 0.075, 0.14, 16);
  tipGeo.rotateX(Math.PI / 2);

  for (const cfg of udqConfigs) {
    const udq = new THREE.Group();
    udq.position.set(cfg.x, -0.08, -CHASSIS_D / 2 - 0.06);

    const barrel = new THREE.Mesh(barrelGeo, materials.chassisSilver);
    udq.add(barrel);

    const collar = new THREE.Mesh(
      collarGeo,
      cfg.isSupply ? materials.quickDisconnectBlue : materials.quickDisconnectRed
    );
    collar.position.z = -0.06;
    udq.add(collar);

    const tip = new THREE.Mesh(tipGeo, materials.copperPipe);
    tip.position.z = -0.26;
    udq.add(tip);

    rearUdqGroup.add(udq);
  }

  const udqAnchor = new THREE.Object3D();
  udqAnchor.position.set(-1.6, -0.04, -CHASSIS_D / 2 - 0.32);
  rearUdqGroup.add(udqAnchor);

  tagPart(rearUdqGroup, 'rear-udq4');
  explodables.push({
    object: rearUdqGroup,
    basePos: rearUdqGroup.position.clone(),
    explodeDelta: new THREE.Vector3(0, 0.25, -0.68),
  });

  // =========================================================================
  // 3. Rear 2 × 40–60V DC Blind-Mate Busbar Connectors & Power Distribution
  // =========================================================================
  const powerBusbarGroup = new THREE.Group();
  powerBusbarGroup.name = 'PowerBusbar48V';

  for (const bx of [-0.68, 0.68]) {
    const conn = new THREE.Group();
    conn.position.set(bx, -0.34, -CHASSIS_D / 2 - 0.02);

    // Insulated blind-mate shroud housing
    const shroud = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.34, 0.42),
      materials.chassisDark
    );
    conn.add(shroud);

    // Dual heavy solid copper 48V (+ / -) blades protruding into rack busbar
    const bladeGeo = new THREE.BoxGeometry(0.14, 0.22, 0.36);
    const posBlade = new THREE.Mesh(bladeGeo, materials.copperBusbar);
    posBlade.position.set(-0.095, 0, -0.22);
    conn.add(posBlade);

    const negBlade = new THREE.Mesh(bladeGeo, materials.copperBusbar);
    negBlade.position.set(0.095, 0, -0.22);
    conn.add(negBlade);

    // Internal heavy copper busbar feed strap onto main PCB PDB
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.06, 0.85),
      materials.copperBusbar
    );
    strap.position.set(0, -0.18, 0.52);
    conn.add(strap);

    powerBusbarGroup.add(conn);
  }

  const busbarAnchor = new THREE.Object3D();
  busbarAnchor.position.set(0.68, -0.28, -CHASSIS_D / 2 - 0.32);
  powerBusbarGroup.add(busbarAnchor);

  tagPart(powerBusbarGroup, 'power-busbar');
  explodables.push({
    object: powerBusbarGroup,
    basePos: powerBusbarGroup.position.clone(),
    explodeDelta: new THREE.Vector3(0, -0.22, -0.72),
  });

  return {
    coolingGroup,
    rearUdqGroup,
    powerBusbarGroup,
    explodables,
    coldPlateAnchor,
    udqAnchor,
    busbarAnchor,
  };
}
