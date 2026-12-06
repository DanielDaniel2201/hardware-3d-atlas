import * as THREE from 'three';
import type { SwitchBuildMaterials } from './materials';
import {
  addCopperTraceStrip,
  addHexScrew,
  makeLabeledPlate,
  tagStructuralPart,
} from './materials';

export interface MosfetStageHandle {
  outer: THREE.Group;
  pivot: THREE.Group;
  update: (elapsed: number, isActive: boolean) => void;
}

interface ElectronPulse {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  phase: number;
}

/**
 * Step 2: Microscopic Solid-State Dual-Branch Metal-Gate MOSFET Cutaway (1-in 2-out).
 * Centered at the exact same focal coordinate (0.25, 0, -0.15) as Step 1 for seamless macro-to-nano zoom.
 */
export function buildMosfetStage(mats: SwitchBuildMaterials): MosfetStageHandle {
  const outer = new THREE.Group();
  const pivot = new THREE.Group();
  outer.add(pivot);

  const die = new THREE.Group();
  die.position.set(0.25, 0, -0.15);
  pivot.add(die);

  // 1. Thermal Carrier Plinth + Crystalline P-Type Silicon Substrate Cutaway Slab
  const carrier = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.1, 2.28), mats.anodizedDark);
  carrier.position.set(0, -0.02, 0);
  die.add(carrier);

  for (const sx of [-1.58, 1.58]) {
    for (const sz of [-0.98, 0.98]) {
      addHexScrew(die, sx, 0.03, sz, mats.tungstenSilver, 0.78);
    }
  }

  // P-type Silicon Substrate Block (top surface at y = 0.24)
  const siTopY = 0.24;
  const pSub = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.21, 1.72), mats.siliconBody);
  pSub.position.set(0, 0.135, -0.02);
  die.add(pSub);

  // Subtle etched lithography grid plate on top of carrier edge
  const waferRim = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.03, 1.88), mats.siliconWafer);
  waferRim.position.set(0, 0.045, -0.02);
  die.add(waferRim);

  // 2. Shared Left N+ Source Well + Twin Right N+ Drain Wells (Branch A at z = -0.44, Branch B at z = +0.34)
  const branchZA = -0.44;
  const branchZB = 0.34;

  // Shared N+ Source diffusion bar spanning both branches on the left (x = -0.74)
  const srcWell = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 1.18), mats.nPlusSilicon);
  srcWell.position.set(-0.74, siTopY - 0.045, (branchZA + branchZB) * 0.5);
  die.add(srcWell);

  // Left Brushed-Copper M1 Input Busbar + Vertical Tungsten-Copper Source Vias
  const m1Y = 0.54;
  const inM1Rail = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.065, 0.18), mats.brushedCopper);
  inM1Rail.position.set(-1.12, m1Y, (branchZA + branchZB) * 0.5);
  die.add(inM1Rail);

  const inM1Spine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.98), mats.brushedCopper);
  inM1Spine.position.set(-0.74, m1Y, (branchZA + branchZB) * 0.5);
  die.add(inM1Spine);

  for (const bz of [branchZA, branchZB]) {
    const srcVia = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, m1Y - siTopY, 14), mats.tungstenSilver);
    srcVia.position.set(-0.74, (m1Y + siTopY) * 0.5, bz);
    die.add(srcVia);
  }

  // 3. Build Dual Parallel Solid-State MOSFET Branches (Gate A / Gate B)
  interface MosfetBranch {
    channelMat: THREE.MeshBasicMaterial;
    fieldMat: THREE.MeshBasicMaterial;
    gateGlowMat: THREE.MeshBasicMaterial;
    outGlowMat: THREE.MeshBasicMaterial;
  }

  const buildBranch = (zPos: number, channelColorHex: number): MosfetBranch => {
    // N+ Drain Well on right (x = +0.62)
    const drainWell = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.42), mats.nPlusSilicon);
    drainWell.position.set(0.62, siTopY - 0.045, zPos);
    die.add(drainWell);

    // Translucent SiO2 Gate Oxide insulator slab spanning the channel gap (x = -0.06)
    const oxide = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.055, 0.44), mats.oxideGlass);
    oxide.position.set(-0.06, siTopY + 0.032, zPos);
    oxide.userData.preserveMaterial = true;
    oxide.userData.noShadow = true;
    die.add(oxide);

    // Gold-Polysilicon Metal Gate Electrode on top of the SiO2 oxide
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.36), mats.polyGateGold);
    gate.position.set(-0.06, siTopY + 0.12, zPos);
    die.add(gate);

    // Gate voltage indicator strip on top of gate
    const gateGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.15,
    });
    const gateGlow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.018, 0.08), gateGlowMat);
    gateGlow.position.set(-0.06, siTopY + 0.19, zPos);
    gateGlow.userData.preserveMaterial = true;
    gateGlow.userData.noShadow = true;
    die.add(gateGlow);

    // Vertical E-field translucent glow slab between Gate and Channel
    const fieldMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const fieldSlab = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.065, 0.32), fieldMat);
    fieldSlab.position.set(-0.06, siTopY + 0.03, zPos);
    fieldSlab.userData.preserveMaterial = true;
    fieldSlab.userData.noShadow = true;
    die.add(fieldSlab);

    // Luminous Electron Inversion Channel directly under the SiO2 oxide
    const channelMat = new THREE.MeshBasicMaterial({
      color: channelColorHex,
      transparent: true,
      opacity: 0.06,
    });
    const channel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.032, 0.28), channelMat);
    channel.position.set(-0.06, siTopY + 0.002, zPos);
    channel.userData.preserveMaterial = true;
    channel.userData.noShadow = true;
    die.add(channel);

    // Vertical Tungsten-Copper Drain Via up to Right M1 Output Busbar
    const drainVia = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, m1Y - siTopY, 14), mats.tungstenSilver);
    drainVia.position.set(0.62, (m1Y + siTopY) * 0.5, zPos);
    die.add(drainVia);

    const outRail = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.065, 0.18), mats.brushedCopper);
    outRail.position.set(1.02, m1Y, zPos);
    die.add(outRail);

    const outGlowMat = new THREE.MeshBasicMaterial({
      color: channelColorHex,
      transparent: true,
      opacity: 0.1,
    });
    const outGlow = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.016, 0.055), outGlowMat);
    outGlow.position.set(1.02, m1Y + 0.042, zPos);
    outGlow.userData.preserveMaterial = true;
    outGlow.userData.noShadow = true;
    die.add(outGlow);

    return { channelMat, fieldMat, gateGlowMat, outGlowMat };
  };

  const branchA = buildBranch(branchZA, 0x4ade80);
  const branchB = buildBranch(branchZB, 0x38bdf8);

  // 4. Complementary Gate Control Bus + Miniature NOT Inverter Cell (Rear -Z)
  const ctrlPad = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.22), mats.goldPlate);
  ctrlPad.position.set(-0.06, siTopY + 0.16, -0.82);
  die.add(ctrlPad);

  // Direct trace from Control Pad to Gate A
  addCopperTraceStrip(
    die,
    [
      [-0.06, siTopY + 0.17, -0.82],
      [-0.06, siTopY + 0.17, branchZA],
    ],
    0.05,
    0.025,
    mats.goldPlate
  );

  // Complementary bridge via miniature NOT gate box to Gate B
  const invBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.22), mats.ctrlFrame);
  invBox.position.set(-0.06, siTopY + 0.15, -0.05);
  die.add(invBox);

  addCopperTraceStrip(
    die,
    [
      [-0.06, siTopY + 0.17, branchZA + 0.16],
      [-0.06, siTopY + 0.17, -0.05],
      [-0.06, siTopY + 0.17, branchZB - 0.16],
    ],
    0.042,
    0.022,
    mats.goldPlate
  );

  // 5. Compact Terminal Silkscreen Tags (explanatory prose lives in the floating card)
  const gatePlate = makeLabeledPlate(0.72, 0.19, 'GATE 0/1', '互补栅极', '#451a03', '#f59e0b', mats.anodizedDark);
  gatePlate.position.set(0.62, siTopY + 0.02, -0.78);
  die.add(gatePlate);

  const srcPlate = makeLabeledPlate(0.6, 0.19, 'SOURCE', 'N+ 源极', '#082f49', '#38bdf8', mats.anodizedDark);
  srcPlate.position.set(-1.14, siTopY + 0.02, -0.78);
  die.add(srcPlate);

  // 6. High-Speed 3D Electron Bit-Stream Pulses plunging down Source Via -> Silicon Channel -> Drain Via -> Output Rail
  const pulses: ElectronPulse[] = [];
  const pGeo = new THREE.BoxGeometry(0.11, 0.036, 0.072);
  const PULSE_COUNT = 12;
  for (let i = 0; i < PULSE_COUNT; i++) {
    const pMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    const pMesh = new THREE.Mesh(pGeo, pMat);
    pMesh.userData.preserveMaterial = true;
    pMesh.userData.noShadow = true;
    die.add(pMesh);
    pulses.push({ mesh: pMesh, mat: pMat, phase: i / PULSE_COUNT });
  }

  tagStructuralPart(outer, 'crossbar-fabric');

  const update = (elapsed: number, isActive: boolean): void => {
    if (!isActive) return;

    // Fast, crisp solid-state alternation (2.4s period, instantaneous electronic snap)
    const gateAOn = (elapsed % 2.4) < 1.2;
    const pulseWave = 0.68 + 0.32 * Math.sin(elapsed * 9.0);

    // Branch A state
    branchA.gateGlowMat.opacity = gateAOn ? 0.92 : 0.08;
    branchA.fieldMat.opacity = gateAOn ? 0.28 + 0.14 * pulseWave : 0.0;
    branchA.channelMat.opacity = gateAOn ? 0.65 + 0.25 * pulseWave : 0.04;
    branchA.outGlowMat.opacity = gateAOn ? 0.78 : 0.06;

    // Branch B state (complementary)
    branchB.gateGlowMat.opacity = !gateAOn ? 0.92 : 0.08;
    branchB.fieldMat.opacity = !gateAOn ? 0.28 + 0.14 * pulseWave : 0.0;
    branchB.channelMat.opacity = !gateAOn ? 0.65 + 0.25 * pulseWave : 0.04;
    branchB.outGlowMat.opacity = !gateAOn ? 0.78 : 0.06;

    // Move electron packets through the active semiconductor channel (faster than mechanical relay!)
    const activeZ = gateAOn ? branchZA : branchZB;
    const midZ = (branchZA + branchZB) * 0.5;
    const activeColor = gateAOn ? 0x4ade80 : 0x38bdf8;

    for (const p of pulses) {
      const t = (elapsed * 1.15 + p.phase) % 1;
      p.mat.color.setHex(t < 0.22 ? 0x38bdf8 : activeColor);

      if (t < 0.2) {
        // M1 Input Rail -> Source Spine
        const u = t / 0.2;
        p.mesh.position.set(-1.45 + (-0.74 - -1.45) * u, m1Y + 0.052, midZ + (activeZ - midZ) * u);
      } else if (t < 0.34) {
        // Plunge down vertical Tungsten Source Via into N+ Source Well
        const u = (t - 0.2) / 0.14;
        p.mesh.position.set(-0.74, m1Y + 0.04 - (m1Y - siTopY + 0.02) * u, activeZ);
      } else if (t < 0.66) {
        // Race through luminous electron inversion channel inside silicon
        const u = (t - 0.34) / 0.32;
        p.mesh.position.set(-0.74 + (0.62 - -0.74) * u, siTopY + 0.024, activeZ);
      } else if (t < 0.8) {
        // Climb vertical Tungsten Drain Via up to M1 Output Busbar
        const u = (t - 0.66) / 0.14;
        p.mesh.position.set(0.62, siTopY + 0.02 + (m1Y - siTopY + 0.02) * u, activeZ);
      } else {
        // Exit along M1 Copper Output Busbar
        const u = (t - 0.8) / 0.2;
        p.mesh.position.set(0.62 + (1.46 - 0.62) * u, m1Y + 0.052, activeZ);
      }
    }
  };

  return { outer, pivot, update };
}
