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
    explodeDelta: new THREE.Vector3(0, -0.55, 0),
  });

  // Side Walls + Rack Ears + Structural Rails
  const frameGroup = new THREE.Group();

  const sideWallGeo = new THREE.BoxGeometry(wallThick, CHASSIS_H - 0.12, CHASSIS_D);
  const leftWall = new THREE.Mesh(sideWallGeo, materials.chassisDark);
  leftWall.position.set(-CHASSIS_W / 2 + wallThick / 2, 0, 0);
  frameGroup.add(leftWall);
  xrayTargets.push(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, materials.chassisDark);
  rightWall.position.set(CHASSIS_W / 2 - wallThick / 2, 0, 0);
  frameGroup.add(rightWall);
  xrayTargets.push(rightWall);

  // Metallic side guide rails
  const railGeo = new THREE.BoxGeometry(0.03, 0.14, CHASSIS_D - 0.6);
  for (const sx of [-CHASSIS_W / 2 - 0.015, CHASSIS_W / 2 + 0.015]) {
    const rail = new THREE.Mesh(railGeo, materials.chassisSilver);
    rail.position.set(sx, -0.12, 0);
    frameGroup.add(rail);
  }

  // Front 19-inch Rack-Mount Ears with NVIDIA Green Accent Handles
  const earGeo = new THREE.BoxGeometry(0.26, CHASSIS_H, 0.12);
  const handleGeo = new THREE.BoxGeometry(0.06, CHASSIS_H - 0.42, 0.24);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, materials.chassisSilver);
    ear.position.set(side * (CHASSIS_W / 2 + 0.12), 0, CHASSIS_D / 2 - 0.08);
    frameGroup.add(ear);

    const handle = new THREE.Mesh(handleGeo, materials.chassisDark);
    handle.position.set(side * (CHASSIS_W / 2 + 0.18), 0, CHASSIS_D / 2 + 0.1);
    frameGroup.add(handle);

    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, CHASSIS_H - 0.46, 0.04),
      materials.nvidiaGreen
    );
    accent.position.set(side * (CHASSIS_W / 2 + 0.18), 0, CHASSIS_D / 2 + 0.22);
    frameGroup.add(accent);
  }

  // Rear Bulkhead Plate (with cutouts framed around UDQ4 & Busbars)
  const rearTopBar = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.16, 0.48, 0.09),
    materials.chassisDark
  );
  rearTopBar.position.set(0, topY - 0.28, -CHASSIS_D / 2 + 0.045);
  frameGroup.add(rearTopBar);
  xrayTargets.push(rearTopBar);

  const rearLowerLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 1.15, 0.09),
    materials.chassisDark
  );
  rearLowerLeft.position.set(-CHASSIS_W / 2 + 0.2, -0.22, -CHASSIS_D / 2 + 0.045);
  frameGroup.add(rearLowerLeft);
  xrayTargets.push(rearLowerLeft);

  const rearLowerRight = rearLowerLeft.clone();
  rearLowerRight.position.x = CHASSIS_W / 2 - 0.2;
  frameGroup.add(rearLowerRight);
  xrayTargets.push(rearLowerRight);

  const rearLowerBase = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.16, 0.28, 0.09),
    materials.chassisDark
  );
  rearLowerBase.position.set(0, bottomY + 0.18, -CHASSIS_D / 2 + 0.045);
  frameGroup.add(rearLowerBase);
  xrayTargets.push(rearLowerBase);

  // Front Top Branding Bezel Bar
  const bezelHeader = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.12, 0.34, 0.12),
    materials.chassisDark
  );
  bezelHeader.position.set(0, topY - 0.2, CHASSIS_D / 2 - 0.06);
  frameGroup.add(bezelHeader);

  const nameplate = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.3),
    materials.bezelPlate
  );
  nameplate.position.set(-0.42, topY - 0.2, CHASSIS_D / 2 + 0.004);
  frameGroup.add(nameplate);

  // Front Status LEDs (System, NVOS, UFM, Liquid)
  const ledMats = [materials.ledGreen, materials.ledGreen, materials.ledCyan, materials.ledAmber];
  for (let i = 0; i < 4; i++) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.02), ledMats[i]);
    led.position.set(1.48 + i * 0.15, topY - 0.2, CHASSIS_D / 2 + 0.01);
    frameGroup.add(led);
  }

  // Front middle horizontal divider separating MPO Matrix (top) from 18× ELS Row (bottom)
  const frontDivider = new THREE.Mesh(
    new THREE.BoxGeometry(CHASSIS_W - 0.14, 0.07, 0.16),
    materials.chassisSilver
  );
  frontDivider.position.set(0, -0.18, CHASSIS_D / 2 - 0.08);
  frameGroup.add(frontDivider);

  // Anchor for chassis callout
  const chassisAnchor = new THREE.Object3D();
  chassisAnchor.position.set(-CHASSIS_W / 2, 0.35, 1.8);
  frameGroup.add(chassisAnchor);

  tagPart(frameGroup, 'chassis-4u');
  chassisGroup.add(frameGroup);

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
    explodeDelta: new THREE.Vector3(0, 0.15, 0.65),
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
    explodeDelta: new THREE.Vector3(0, 2.35, 0),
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
