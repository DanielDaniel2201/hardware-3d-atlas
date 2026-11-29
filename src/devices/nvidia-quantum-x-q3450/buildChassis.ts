import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import type { ExplodableEntry } from '../../engine/types';

export interface ChassisBuildOut {
  chassisGroup: THREE.Group;
  topLidGroup: THREE.Group;
  mpoGroup: THREE.Group;
  xrayTargets: THREE.Mesh[];
  explodables: ExplodableEntry[];
  chassisAnchor: THREE.Object3D;
  mpoAnchor: THREE.Object3D;
}

// Q3450-LD physical dimensions: 438mm (W) x 175mm (H) x 840mm (D) => 4.38 x 1.75 x 8.40
export const CHASSIS_W = 4.38;
export const CHASSIS_H = 1.75;
export const CHASSIS_D = 8.4;

export const CHASSIS_EXPLODE = {
  bottomPan: [0, -1.15, 0] as [number, number, number],
  leftWall: [-2.45, 0.15, 0] as [number, number, number],
  rightWall: [2.45, 0.15, 0] as [number, number, number],
  rearBulkhead: [0, 0.25, -1.55] as [number, number, number],
  frontBezel: [0, 1.55, 1.95] as [number, number, number],
  frontDivider: [0, 0.18, 1.75] as [number, number, number],
  mpoPanel: [0, 0.68, 2.55] as [number, number, number],
  topLid: [0, 4.55, 0] as [number, number, number],
};

function tagPart(obj: THREE.Object3D, partId: string): void {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

export function buildChassis(materials: MaterialLibrary): ChassisBuildOut {
  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'Chassis4U';
  const xrayTargets: THREE.Mesh[] = [];
  const explodables: ExplodableEntry[] = [];

  const wallThick = 0.08;
  const bottomY = -CHASSIS_H / 2; // -0.875
  const topY = CHASSIS_H / 2; // +0.875

  // Bottom Pan (explodes downward slightly)
  const bottomPan = new THREE.Group();
  const basePlate = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W, 0.08, CHASSIS_D),
    materials.chassisDark
  );
  basePlate.position.set(0, bottomY + 0.04, 0);
  bottomPan.add(basePlate);
  xrayTargets.push(basePlate);

  // Subtle rubber/rail chassis feet
  const footGeo = new THREE.BoxGeometry(0.45, 0.04, 0.65);
  for (const fx of [-1.75, 1.75]) {
    for (const fz of [-3.4, 3.4]) {
      const foot = new THREE.Mesh(footGeo, materials.darkSteel);
      foot.position.set(fx, bottomY - 0.02, fz);
      bottomPan.add(foot);
    }
  }
  tagPart(bottomPan, 'chassis-4u');
  chassisGroup.add(bottomPan);
  explodables.push({
    object: bottomPan,
    basePos: bottomPan.position.clone(),
    explodeDelta: new THREE.Vector3(...CHASSIS_EXPLODE.bottomPan),
  });

  // Left & Right Side Walls + Rack Ears + Structural Rails (explode outward horizontally!)
  const leftWallGroup = new THREE.Group();
  leftWallGroup.name = 'ChassisLeftWall';
  const rightWallGroup = new THREE.Group();
  rightWallGroup.name = 'ChassisRightWall';

  const sideWallGeo = new THREE.BoxGeometry(wallThick, CHASSIS_H - 0.12, CHASSIS_D);
  const leftWall = new THREE.Mesh(sideWallGeo, materials.chassisDark);
  leftWall.position.set(-CHASSIS_W / 2 + wallThick / 2, 0, 0);
  leftWallGroup.add(leftWall);
  xrayTargets.push(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, materials.chassisDark);
  rightWall.position.set(CHASSIS_W / 2 - wallThick / 2, 0, 0);
  rightWallGroup.add(rightWall);
  xrayTargets.push(rightWall);

  // Metallic side guide rails
  const railGeo = new THREE.BoxGeometry(0.03, 0.14, CHASSIS_D - 0.6);
  const leftRail = new THREE.Mesh(railGeo, materials.chassisSilver);
  leftRail.position.set(-CHASSIS_W / 2 - 0.015, -0.12, 0);
  leftWallGroup.add(leftRail);

  const rightRail = new THREE.Mesh(railGeo, materials.chassisSilver);
  rightRail.position.set(CHASSIS_W / 2 + 0.015, -0.12, 0);
  rightWallGroup.add(rightRail);

  // Front 19-inch Rack-Mount Ears with NVIDIA Green Accent Handles
  const earGeo = new THREE.BoxGeometry(0.26, CHASSIS_H, 0.12);
  const handleGeo = new THREE.BoxGeometry(0.06, CHASSIS_H - 0.42, 0.24);
  for (const side of [-1, 1]) {
    const targetWallGroup = side < 0 ? leftWallGroup : rightWallGroup;
    const ear = new THREE.Mesh(earGeo, materials.chassisSilver);
    ear.position.set(side * (CHASSIS_W / 2 + 0.12), 0, CHASSIS_D / 2 - 0.08);
    targetWallGroup.add(ear);

    const handle = new THREE.Mesh(handleGeo, materials.chassisDark);
    handle.position.set(side * (CHASSIS_W / 2 + 0.18), 0, CHASSIS_D / 2 + 0.1);
    targetWallGroup.add(handle);

    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, CHASSIS_H - 0.46, 0.04),
      materials.nvidiaGreen
    );
    accent.position.set(side * (CHASSIS_W / 2 + 0.18), 0, CHASSIS_D / 2 + 0.22);
    targetWallGroup.add(accent);
  }

  // Anchor for chassis callout (rides with left wall during explode)
  const chassisAnchor = new THREE.Object3D();
  chassisAnchor.position.set(-CHASSIS_W / 2, 0.35, 1.8);
  leftWallGroup.add(chassisAnchor);

  tagPart(leftWallGroup, 'chassis-4u');
  tagPart(rightWallGroup, 'chassis-4u');
  chassisGroup.add(leftWallGroup);
  chassisGroup.add(rightWallGroup);
  explodables.push(
    {
      object: leftWallGroup,
      basePos: leftWallGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...CHASSIS_EXPLODE.leftWall),
    },
    {
      object: rightWallGroup,
      basePos: rightWallGroup.position.clone(),
      explodeDelta: new THREE.Vector3(...CHASSIS_EXPLODE.rightWall),
    }
  );

  // Rear Bulkhead Plate (explodes rearward)
  const rearBulkheadGroup = new THREE.Group();
  rearBulkheadGroup.name = 'ChassisRearBulkhead';

  const rearTopBar = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.16, 0.48, 0.09),
    materials.chassisDark
  );
  rearTopBar.position.set(0, topY - 0.28, -CHASSIS_D / 2 + 0.045);
  rearBulkheadGroup.add(rearTopBar);
  xrayTargets.push(rearTopBar);

  const rearLowerLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 1.15, 0.09),
    materials.chassisDark
  );
  rearLowerLeft.position.set(-CHASSIS_W / 2 + 0.2, -0.22, -CHASSIS_D / 2 + 0.045);
  rearBulkheadGroup.add(rearLowerLeft);
  xrayTargets.push(rearLowerLeft);

  const rearLowerRight = rearLowerLeft.clone();
  rearLowerRight.position.x = CHASSIS_W / 2 - 0.2;
  rearBulkheadGroup.add(rearLowerRight);
  xrayTargets.push(rearLowerRight);

  const rearLowerBase = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.16, 0.28, 0.09),
    materials.chassisDark
  );
  rearLowerBase.position.set(0, bottomY + 0.18, -CHASSIS_D / 2 + 0.045);
  rearBulkheadGroup.add(rearLowerBase);
  xrayTargets.push(rearLowerBase);

  tagPart(rearBulkheadGroup, 'chassis-4u');
  chassisGroup.add(rearBulkheadGroup);
  explodables.push({
    object: rearBulkheadGroup,
    basePos: rearBulkheadGroup.position.clone(),
    explodeDelta: new THREE.Vector3(...CHASSIS_EXPLODE.rearBulkhead),
  });

  // Front Top Branding Bezel Bar (explodes forward & upward)
  const frontBezelGroup = new THREE.Group();
  frontBezelGroup.name = 'ChassisFrontBezel';

  const bezelHeader = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.12, 0.34, 0.12),
    materials.chassisDark
  );
  bezelHeader.position.set(0, topY - 0.2, CHASSIS_D / 2 - 0.06);
  frontBezelGroup.add(bezelHeader);

  const nameplate = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.3),
    materials.bezelPlate
  );
  nameplate.position.set(-0.42, topY - 0.2, CHASSIS_D / 2 + 0.004);
  frontBezelGroup.add(nameplate);

  // Front Status LEDs (System, NVOS, UFM, Liquid)
  const ledMats = [materials.ledGreen, materials.ledGreen, materials.ledCyan, materials.ledAmber];
  for (let i = 0; i < 4; i++) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.02), ledMats[i]);
    led.position.set(1.48 + i * 0.15, topY - 0.2, CHASSIS_D / 2 + 0.01);
    frontBezelGroup.add(led);
  }

  tagPart(frontBezelGroup, 'chassis-4u');
  chassisGroup.add(frontBezelGroup);
  explodables.push({
    object: frontBezelGroup,
    basePos: frontBezelGroup.position.clone(),
    explodeDelta: new THREE.Vector3(...CHASSIS_EXPLODE.frontBezel),
  });

  // Front middle horizontal divider separating MPO Matrix (top) from 18× ELS Row (bottom)
  const frontDividerGroup = new THREE.Group();
  const frontDivider = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.14, 0.07, 0.16),
    materials.chassisSilver
  );
  frontDivider.position.set(0, -0.18, CHASSIS_D / 2 - 0.08);
  frontDividerGroup.add(frontDivider);

  tagPart(frontDividerGroup, 'chassis-4u');
  chassisGroup.add(frontDividerGroup);
  explodables.push({
    object: frontDividerGroup,
    basePos: frontDividerGroup.position.clone(),
    explodeDelta: new THREE.Vector3(...CHASSIS_EXPLODE.frontDivider),
  });

  // Front Panel 144 × 800G MPO Optical Ports Matrix (6 cols × 24 ports = 144 exact ports!)
  const mpoGroup = new THREE.Group();
  mpoGroup.name = 'MPOFrontPanel';

  const mpoBackplate = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.2, 0.66, 0.08),
    materials.darkSteel
  );
  mpoBackplate.position.set(0, 0.22, CHASSIS_D / 2 - 0.09);
  mpoGroup.add(mpoBackplate);

  // 144 MPO ports: 4 rows × 36 columns (grouped into 6 banks of 6)
  const totalMpo = 144;
  const housingGeo = new THREE.BoxGeometry(0.082, 0.105, 0.14);
  const ferruleGeo = new THREE.BoxGeometry(0.056, 0.052, 0.03);
  const housingInst = new THREE.InstancedMesh(housingGeo, materials.mpoHousing, totalMpo);
  const ferruleInst = new THREE.InstancedMesh(ferruleGeo, materials.mpoFerrule, totalMpo);

  const dummy = new THREE.Object3D();
  let idx = 0;
  const banks = 6;
  const colsPerBank = 6;
  const rows = 4;

  for (let bank = 0; bank < banks; bank++) {
    const bankCenterX = -1.68 + bank * 0.672;
    for (let c = 0; c < colsPerBank; c++) {
      const px = bankCenterX + (c - 2.5) * 0.098;
      for (let r = 0; r < rows; r++) {
        const py = 0.43 - r * 0.14;
        dummy.position.set(px, py, CHASSIS_D / 2 - 0.04);
        dummy.updateMatrix();
        housingInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(px, py, CHASSIS_D / 2 + 0.025);
        dummy.updateMatrix();
        ferruleInst.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
  }
  housingInst.instanceMatrix.needsUpdate = true;
  ferruleInst.instanceMatrix.needsUpdate = true;
  mpoGroup.add(housingInst);
  mpoGroup.add(ferruleInst);

  const mpoAnchor = new THREE.Object3D();
  mpoAnchor.position.set(0.65, 0.25, CHASSIS_D / 2 + 0.05);
  mpoGroup.add(mpoAnchor);

  tagPart(mpoGroup, 'mpo-front-panel');
  chassisGroup.add(mpoGroup);
  explodables.push({
    object: mpoGroup,
    basePos: mpoGroup.position.clone(),
    explodeDelta: new THREE.Vector3(...CHASSIS_EXPLODE.mpoPanel),
  });

  // Removable Top Lid (Layer: 'top-lid')
  const topLidGroup = new THREE.Group();
  topLidGroup.name = 'ChassisTopLid';
  const lidPlate = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.02, 0.06, CHASSIS_D - 0.04),
    materials.chassisLid
  );
  lidPlate.position.set(0, topY - 0.02, 0);
  topLidGroup.add(lidPlate);

  // Green edge trim along top lid
  const trimGeo = new THREE.BoxGeometry(CHASSIS_W - 0.1, 0.025, 0.05);
  const frontTrim = new THREE.Mesh(trimGeo, materials.nvidiaGreen);
  frontTrim.position.set(0, topY + 0.015, CHASSIS_D / 2 - 0.08);
  topLidGroup.add(frontTrim);

  tagPart(topLidGroup, 'chassis-4u');
  explodables.push({
    object: topLidGroup,
    basePos: topLidGroup.position.clone(),
    explodeDelta: new THREE.Vector3(...CHASSIS_EXPLODE.topLid),
  });

  return {
    chassisGroup,
    topLidGroup,
    mpoGroup,
    xrayTargets,
    explodables,
    chassisAnchor,
    mpoAnchor,
  };
}
