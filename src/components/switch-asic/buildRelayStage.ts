import * as THREE from 'three';
import type { SwitchBuildMaterials } from './materials';
import {
  addBindingPost,
  addCopperTraceStrip,
  addHexScrew,
  makeLabeledPlate,
  tagStructuralPart,
} from './materials';

export interface RelayStageHandle {
  outer: THREE.Group;
  pivot: THREE.Group;
  update: (elapsed: number, isActive: boolean) => void;
}

interface RelayPulse {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phase: number;
}

/**
 * Step 1: Bare Copper Busbars + Electromagnetic Metal Relay Switch (1-in 2-out).
 * Centered around (0.25, 0, -0.15) on a dark phenolic engineering workbench.
 */
export function buildRelayStage(mats: SwitchBuildMaterials): RelayStageHandle {
  const outer = new THREE.Group();
  const pivot = new THREE.Group();
  outer.add(pivot);

  const bench = new THREE.Group();
  bench.position.set(0.25, 0, -0.15);
  pivot.add(bench);

  // 1. Phenolic Lab Workbench Plinth + Anodized Frame + Corner Brass Hex Screws
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.14, 2.35), mats.labBench);
  plinth.position.set(0, 0.01, 0);
  bench.add(plinth);

  const frameRim = new THREE.Mesh(new THREE.BoxGeometry(3.63, 0.08, 2.43), mats.anodizedDark);
  frameRim.position.set(0, -0.02, 0);
  bench.add(frameRim);

  for (const sx of [-1.62, 1.62]) {
    for (const sz of [-1.02, 1.02]) {
      addHexScrew(bench, sx, 0.08, sz, mats.machinedBrass, 0.92);
    }
  }

  // 2. Left INPUT Brushed-Copper Busbar + Ceramic Insulator Cleats + Binding Post
  const inBarY = 0.21;
  const inBar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.075, 0.17), mats.brushedCopper);
  inBar.position.set(-0.92, inBarY, 0);
  bench.add(inBar);

  for (const cx of [-1.25, -0.68]) {
    const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.34), mats.ceramicWhite);
    cleat.position.set(cx, 0.125, 0);
    bench.add(cleat);
    addHexScrew(bench, cx, 0.17, -0.11, mats.steelSpring, 0.55);
    addHexScrew(bench, cx, 0.17, 0.11, mats.steelSpring, 0.55);
  }

  const inRing = addBindingPost(bench, -1.42, 0.08, 0, mats.machinedBrass, mats.ceramicWhite, 0x38bdf8);

  // 3. Central Bronze Pivot Turret (at local x = -0.34, z = 0)
  const pivotX = -0.34;
  const pivotBase = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.1, 20), mats.ceramicWhite);
  pivotBase.position.set(pivotX, 0.13, 0);
  bench.add(pivotBase);

  const pivotCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.14, 20), mats.machinedBrass);
  pivotCollar.position.set(pivotX, 0.23, 0);
  bench.add(pivotCollar);

  const pivotPin = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 16), mats.tungstenSilver);
  pivotPin.position.set(pivotX, 0.26, 0);
  bench.add(pivotPin);

  // 4. Pivoting Spring-Brass Armature Blade (pivots around (pivotX, inBarY, 0))
  // Blade length = 1.06 along +X; tip reaches x = pivotX + 1.06*cos(a), z = -1.06*sin(a)
  // At angleA = +0.34 rad -> tip at (0.659, -0.354)  [OUT A, rear -Z]
  // At angleB = -0.34 rad -> tip at (0.659, +0.354)  [OUT B, front +Z]
  const ANGLE_A = 0.34;
  const ANGLE_B = -0.34;

  const armaturePivot = new THREE.Group();
  armaturePivot.position.set(pivotX, inBarY, 0);
  bench.add(armaturePivot);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.055, 0.13), mats.brightCopper);
  blade.position.set(0.53, 0, 0);
  armaturePivot.add(blade);

  // Riveted laminated soft-iron striker plate on rear (-Z) side of blade for electromagnet pull
  const striker = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.055), mats.laminatedIron);
  striker.position.set(0.46, 0.01, -0.09);
  armaturePivot.add(striker);

  // Brass spring-hook lug on front (+Z) side of blade so the helical return spring visibly anchors to it
  const hookLug = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.085, 12), mats.machinedBrass);
  hookLug.position.set(0.48, 0.0, 0.075);
  armaturePivot.add(hookLug);

  // Dual-sided Tungsten-Silver Contact Rivet at blade tip (local x = 1.01)
  const tipRivet = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.16, 16), mats.tungstenSilver);
  tipRivet.rotation.x = Math.PI / 2;
  tipRivet.position.set(1.01, 0, 0);
  armaturePivot.add(tipRivet);

  // Energized glow strip atop the blade
  const bladeGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
  });
  const bladeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.016, 0.048), bladeGlowMat);
  bladeGlow.position.set(0.51, 0.036, 0);
  bladeGlow.userData.preserveMaterial = true;
  bladeGlow.userData.noShadow = true;
  armaturePivot.add(bladeGlow);

  // 5. Rear Electromagnet Assembly (Laminated Silicon-Steel Core + Enameled Copper Coil)
  const coilGroup = new THREE.Group();
  coilGroup.position.set(0.14, 0.22, -0.66);
  bench.add(coilGroup);

  const coilFoot = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.56), mats.anodizedDark);
  coilFoot.position.set(0, -0.1, 0);
  coilGroup.add(coilFoot);

  const ironCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.54, 20), mats.laminatedIron);
  ironCore.rotation.x = Math.PI / 2;
  ironCore.position.set(0, 0.02, 0.06);
  coilGroup.add(ironCore);

  // Pole face facing the armature striker
  const poleShoe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), mats.laminatedIron);
  poleShoe.position.set(0, 0.02, 0.34);
  coilGroup.add(poleShoe);

  // Bobbin flanges + wound enameled copper coil
  const flangeGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.03, 24);
  const flangeFront = new THREE.Mesh(flangeGeo, mats.machinedBrass);
  flangeFront.rotation.x = Math.PI / 2;
  flangeFront.position.set(0, 0.02, 0.24);
  const flangeRear = flangeFront.clone();
  flangeRear.position.z = -0.16;
  coilGroup.add(flangeFront, flangeRear);

  const coilBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.38, 28),
    mats.enameledCopperCoil
  );
  coilBody.rotation.x = Math.PI / 2;
  coilBody.position.set(0, 0.02, 0.04);
  coilGroup.add(coilBody);

  // 3 Concentric Magnetic Flux Rings (pulse amber when coil is energized)
  const fluxRings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseScale: number }> = [];
  for (let r = 0; r < 3; r++) {
    const fMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.0,
    });
    const fRing = new THREE.Mesh(new THREE.TorusGeometry(0.24 + r * 0.065, 0.011, 8, 28), fMat);
    fRing.position.set(0, 0.02, 0.18 + r * 0.08);
    fRing.userData.preserveMaterial = true;
    fRing.userData.noShadow = true;
    coilGroup.add(fRing);
    fluxRings.push({ mesh: fRing, mat: fMat, baseScale: 1 + r * 0.06 });
  }

  // Control Binding Post + Copper Feed Wires to Coil
  const ctrlRing = addBindingPost(bench, -0.58, 0.08, -0.82, mats.machinedBrass, mats.ceramicWhite, 0xf59e0b);
  addCopperTraceStrip(
    bench,
    [
      [-0.58, 0.11, -0.82],
      [-0.12, 0.11, -0.82],
      [0.02, 0.11, -0.76],
    ],
    0.055,
    0.022,
    mats.brightCopper
  );

  // 6. Front Helical Steel Return Spring (anchors blade toward OUT B when coil is off)
  const springAnchorX = 0.18;
  const springAnchorZ = 0.56;
  const springPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 14), mats.machinedBrass);
  springPost.position.set(springAnchorX, 0.18, springAnchorZ);
  bench.add(springPost);

  const helixPts: THREE.Vector3[] = [];
  const turns = 6;
  const segs = 48;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = t * turns * Math.PI * 2;
    const rad = i === 0 || i === segs ? 0.0 : 0.042;
    helixPts.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad, t));
  }
  const springCurve = new THREE.CatmullRomCurve3(helixPts);
  const springMesh = new THREE.Mesh(
    new THREE.TubeGeometry(springCurve, 64, 0.011, 6, false),
    mats.steelSpring
  );
  springMesh.position.set(springAnchorX, inBarY, springAnchorZ);
  bench.add(springMesh);

  // 7. Twin Output Contact Pedestals & Brushed-Copper Output Rails (OUT A at -Z, OUT B at +Z)
  const buildOutputChannel = (
    zPos: number,
    ringHex: number,
    glowHex: number
  ): {
    ring: THREE.Mesh | null;
    glowMat: THREE.MeshBasicMaterial;
    sparkMat: THREE.MeshBasicMaterial;
    sparkMesh: THREE.Mesh;
  } => {
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.22), mats.ceramicWhite);
    pedestal.position.set(0.72, 0.15, zPos);
    bench.add(pedestal);

    const anvil = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 16), mats.tungstenSilver);
    anvil.rotation.x = Math.PI / 2;
    anvil.position.set(0.67, inBarY, zPos > 0 ? zPos - 0.08 : zPos + 0.08);
    bench.add(anvil);

    const outBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.075, 0.17), mats.brushedCopper);
    outBar.position.set(1.08, inBarY, zPos);
    bench.add(outBar);

    const glowMat = new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.15,
    });
    const outGlow = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.016, 0.055), glowMat);
    outGlow.position.set(1.08, inBarY + 0.044, zPos);
    outGlow.userData.preserveMaterial = true;
    outGlow.userData.noShadow = true;
    bench.add(outGlow);

    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.0,
    });
    const sparkMesh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), sparkMat);
    sparkMesh.position.set(0.67, inBarY + 0.02, zPos > 0 ? zPos - 0.05 : zPos + 0.05);
    sparkMesh.userData.preserveMaterial = true;
    sparkMesh.userData.noShadow = true;
    bench.add(sparkMesh);

    const ring = addBindingPost(bench, 1.44, 0.08, zPos, mats.machinedBrass, mats.ceramicWhite, ringHex);
    return { ring, glowMat, sparkMat, sparkMesh };
  };

  const outA = buildOutputChannel(-0.44, 0x22c55e, 0x4ade80);
  const outB = buildOutputChannel(0.44, 0x38bdf8, 0x38bdf8);

  // 8. Compact Pin Silkscreen Tags on Workbench (no redundant large title banner)
  const inPlate = makeLabeledPlate(0.6, 0.2, 'INPUT', '输入铜排', '#082f49', '#38bdf8', mats.anodizedDark);
  inPlate.position.set(-1.05, 0.092, 0.42);
  bench.add(inPlate);

  const coilPlate = makeLabeledPlate(0.72, 0.2, 'COIL 0/1', '电磁线圈', '#451a03', '#f59e0b', mats.anodizedDark);
  coilPlate.position.set(-0.72, 0.092, -0.48);
  bench.add(coilPlate);

  const outAPlate = makeLabeledPlate(0.54, 0.2, 'OUT A', '吸合通', '#052e16', '#4ade80', mats.anodizedDark);
  outAPlate.position.set(1.24, 0.092, -0.78);
  bench.add(outAPlate);

  const outBPlate = makeLabeledPlate(0.54, 0.2, 'OUT B', '复位通', '#0c2340', '#38bdf8', mats.anodizedDark);
  outBPlate.position.set(1.24, 0.092, 0.74);
  bench.add(outBPlate);

  // 9. Live 3D Voltage Bit-Train Packets riding the Copper Busbars & Pivoting Blade
  const pulses: RelayPulse[] = [];
  const pulseGeo = new THREE.BoxGeometry(0.14, 0.048, 0.088);
  const PULSE_COUNT = 8;
  for (let i = 0; i < PULSE_COUNT; i++) {
    const pMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const pMesh = new THREE.Mesh(pulseGeo, pMat);
    pMesh.userData.preserveMaterial = true;
    pMesh.userData.noShadow = true;
    bench.add(pMesh);
    pulses.push({ mesh: pMesh, mat: pMat, phase: i / PULSE_COUNT });
  }

  // Tag only structural hardware meshes
  tagStructuralPart(outer, 'crossbar-fabric');

  // Animation state
  let currentAngle = ANGLE_A;
  let prevTargetA = true;
  let sparkTimer = 0;

  const update = (elapsed: number, isActive: boolean): void => {
    if (!isActive) return;

    // 3.6s deterministic switching cycle: 1.8s Coil ON (OUT A) -> 1.8s Coil OFF (OUT B)
    const cycle = (elapsed % 3.6) / 3.6;
    const coilOn = cycle < 0.5;
    if (coilOn !== prevTargetA) {
      prevTargetA = coilOn;
      sparkTimer = 1.0;
    }
    sparkTimer = Math.max(0, sparkTimer - 0.08);

    const targetAngle = coilOn ? ANGLE_A : ANGLE_B;
    // Slight springy mechanical snap
    currentAngle += (targetAngle - currentAngle) * 0.22;
    armaturePivot.rotation.y = currentAngle;

    // Dynamically stretch & aim helical steel return spring in bench-local coordinates
    // Exact local position of hookLug (0.48, 0, 0.075) rotated by currentAngle around Y:
    const cosA = Math.cos(currentAngle);
    const sinA = Math.sin(currentAngle);
    const bx = pivotX + 0.48 * cosA + 0.075 * sinA;
    const bz = -0.48 * sinA + 0.075 * cosA;
    const dx = bx - springAnchorX;
    const dz = bz - springAnchorZ;
    const springLen = Math.hypot(dx, dz);
    springMesh.position.set(springAnchorX, inBarY, springAnchorZ);
    springMesh.rotation.set(0, Math.atan2(dx, dz), 0);
    springMesh.scale.set(1, 1, Math.max(0.12, springLen));

    // Coil magnetic flux rings & control ring glow
    for (let r = 0; r < fluxRings.length; r++) {
      const fr = fluxRings[r];
      if (coilOn) {
        const wave = 0.5 + 0.5 * Math.sin(elapsed * 7.5 - r * 1.1);
        fr.mat.opacity = 0.22 + wave * 0.55;
        const s = fr.baseScale + wave * 0.08;
        fr.mesh.scale.set(s, s, 1);
      } else {
        fr.mat.opacity *= 0.82;
      }
    }
    if (ctrlRing) {
      const m = ctrlRing.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = coilOn ? 2.2 : 0.15;
    }
    if (inRing) {
      const m = inRing.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 1.1 + 0.4 * Math.sin(elapsed * 5.0);
    }

    // Active output rail glow & contact micro-spark
    const settled = Math.abs(currentAngle - targetAngle) < 0.045;
    outA.glowMat.opacity = coilOn && settled ? 0.72 : 0.08;
    outB.glowMat.opacity = !coilOn && settled ? 0.72 : 0.08;
    bladeGlowMat.color.setHex(coilOn ? 0x4ade80 : 0x38bdf8);

    if (outA.ring) {
      (outA.ring.material as THREE.MeshStandardMaterial).emissiveIntensity = coilOn ? 1.8 : 0.15;
    }
    if (outB.ring) {
      (outB.ring.material as THREE.MeshStandardMaterial).emissiveIntensity = !coilOn ? 1.8 : 0.15;
    }

    const sparkVal = sparkTimer * sparkTimer;
    outA.sparkMat.opacity = coilOn ? sparkVal * 0.95 : 0;
    outA.sparkMesh.scale.setScalar(0.5 + sparkVal * 1.2);
    outB.sparkMat.opacity = !coilOn ? sparkVal * 0.95 : 0;
    outB.sparkMesh.scale.setScalar(0.5 + sparkVal * 1.2);

    // Move 3D voltage bit-packets along INPUT -> Armature Blade -> Active Output Rail
    const activeZ = coilOn ? -0.44 : 0.44;
    const tipX = pivotX + Math.cos(currentAngle) * 1.02;
    const tipZ = -Math.sin(currentAngle) * 1.02;

    for (const p of pulses) {
      const t = (elapsed * 0.58 + p.phase) % 1;
      if (t < 0.36) {
        // Segment 1: Left copper input bar (-1.38 -> pivotX)
        const u = t / 0.36;
        p.mesh.position.set(-1.38 + (pivotX - -1.38) * u, inBarY + 0.068, 0);
        p.mesh.rotation.y = 0;
        p.mat.color.setHex(0x38bdf8);
        p.mesh.visible = true;
      } else if (t < 0.7) {
        // Segment 2: Along the physically pivoting brass armature blade
        const u = (t - 0.36) / 0.34;
        p.mesh.position.set(
          pivotX + (tipX - pivotX) * u,
          inBarY + 0.068,
          tipZ * u
        );
        p.mesh.rotation.y = currentAngle;
        p.mat.color.setHex(coilOn ? 0x4ade80 : 0x38bdf8);
        p.mesh.visible = true;
      } else {
        // Segment 3: Only flows into the physically closed output rail!
        if (!settled) {
          p.mesh.visible = false;
        } else {
          const u = (t - 0.7) / 0.3;
          p.mesh.position.set(0.68 + (1.42 - 0.68) * u, inBarY + 0.068, activeZ);
          p.mesh.rotation.y = 0;
          p.mat.color.setHex(coilOn ? 0x4ade80 : 0x38bdf8);
          p.mesh.visible = true;
        }
      }
    }
  };

  return { outer, pivot, update };
}
