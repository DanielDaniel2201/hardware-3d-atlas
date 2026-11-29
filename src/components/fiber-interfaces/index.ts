import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import type {
  DeviceBuildResult,
  DeviceDefinition,
  ExplodableEntry,
  FlowRoute,
} from '../../engine/types';
import {
  FIBER_COMPARE_FLOWS,
  FIBER_COMPARE_LAYERS,
  FIBER_COMPARE_PARTS,
  FIBER_COMPARE_PRESETS,
  FIBER_COMPARE_TOUR,
} from './metadata';

const SLOT_X = {
  rj45: -3.45,
  bidi: -1.15,
  duplex: 1.15,
  mpo: 3.45,
};

const AXIS_Y = 0.12;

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

  // Top accent bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 10);

  // Subtle frame border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 12, 504, 176);

  // Badge pill top right
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(318, 28, 170, 38);
  ctx.fillStyle = accentHex;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(badge, 403, 55);

  // Main title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 34px "Inter", "Microsoft YaHei", sans-serif';
  ctx.fillText(title, 24, 68);

  // Subtitle
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 24px "Inter", "Microsoft YaHei", sans-serif';
  ctx.fillText(subtitle, 24, 124);

  // Bottom guide hint
  ctx.fillStyle = accentHex;
  ctx.font = '600 20px "JetBrains Mono", monospace';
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

function createFiberCoreMaterial(colorHex: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.48,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.92,
  });
}

function buildFiberCompareRoutes(): FlowRoute[] {
  const routes: FlowRoute[] = [];

  // 1. RJ45 Copper Electrical Signals (4 active differential pairs)
  const rjX = SLOT_X.rj45;
  for (let i = 0; i < 4; i++) {
    const ox = (i - 1.5) * 0.135;
    const isForward = i % 2 === 0;
    const startZ = isForward ? -3.6 : 1.05;
    const endZ = isForward ? 1.05 : -3.6;
    routes.push({
      id: `rj45-pair-${i}`,
      flowId: 'rj45-elec',
      radius: 0.016,
      pulseRadius: 0.042,
      pulseCount: 2,
      tubularSegments: 24,
      tubeOpacity: 0.18,
      partIds: ['rj45-copper'],
      points: [
        { pos: [rjX + ox, AXIS_Y + 0.02, startZ] },
        { pos: [rjX + ox, AXIS_Y + 0.02, -1.2] },
        { pos: [rjX + ox, AXIS_Y + 0.02, endZ] },
      ],
    });
  }

  // 2. LC Single-Fiber BiDi: TWO wavelengths running OPPOSITE directions in the EXACT SAME single core!
  const bidiX = SLOT_X.bidi;
  routes.push({
    id: 'lc-bidi-tx-1310',
    flowId: 'lc-bidi-flow',
    radius: 0.024,
    pulseRadius: 0.056,
    pulseCount: 4,
    tubularSegments: 28,
    tubeOpacity: 0.22,
    colorOverride: '#38bdf8', // 1310nm Blue TX (-Z -> +Z)
    partIds: ['lc-bidi'],
    points: [
      { pos: [bidiX, AXIS_Y, -3.65] },
      { pos: [bidiX, AXIS_Y, -0.8] },
      { pos: [bidiX, AXIS_Y, 1.52] },
    ],
  });
  routes.push({
    id: 'lc-bidi-rx-1550',
    flowId: 'lc-bidi-flow',
    radius: 0.022,
    pulseRadius: 0.052,
    pulseCount: 4,
    tubularSegments: 28,
    tubeOpacity: 0.18,
    colorOverride: '#f59e0b', // 1550nm Amber RX (+Z -> -Z)
    partIds: ['lc-bidi'],
    points: [
      { pos: [bidiX, AXIS_Y, 1.52] },
      { pos: [bidiX, AXIS_Y, -0.8] },
      { pos: [bidiX, AXIS_Y, -3.65] },
    ],
  });

  // 3. LC Duplex: TWO independent fibers (Left TX emerald forward, Right RX cyan backward)
  const dupX = SLOT_X.duplex;
  routes.push({
    id: 'lc-duplex-tx',
    flowId: 'lc-duplex-flow',
    radius: 0.022,
    pulseRadius: 0.052,
    pulseCount: 4,
    tubularSegments: 28,
    tubeOpacity: 0.22,
    colorOverride: '#34d399',
    partIds: ['lc-duplex'],
    points: [
      { pos: [dupX - 0.22, AXIS_Y, -3.65] },
      { pos: [dupX - 0.22, AXIS_Y, -0.8] },
      { pos: [dupX - 0.22, AXIS_Y, 1.52] },
    ],
  });
  routes.push({
    id: 'lc-duplex-rx',
    flowId: 'lc-duplex-flow',
    radius: 0.022,
    pulseRadius: 0.052,
    pulseCount: 4,
    tubularSegments: 28,
    tubeOpacity: 0.22,
    colorOverride: '#38bdf8',
    partIds: ['lc-duplex'],
    points: [
      { pos: [dupX + 0.22, AXIS_Y, 1.52] },
      { pos: [dupX + 0.22, AXIS_Y, -0.8] },
      { pos: [dupX + 0.22, AXIS_Y, -3.65] },
    ],
  });

  // 4. MPO-8 Parallel Array: 4 Left TX fibers (800G green forward) + 4 Right RX fibers (800G cyan backward)
  const mpoX = SLOT_X.mpo;
  for (let i = 0; i < 8; i++) {
    const laneX = mpoX + (i - 3.5) * 0.072;
    const isTx = i < 4;
    const z0 = isTx ? -3.65 : 1.44;
    const z1 = isTx ? 1.44 : -3.65;
    routes.push({
      id: `mpo-lane-${i}`,
      flowId: 'mpo-parallel',
      radius: 0.015,
      pulseRadius: 0.038,
      pulseCount: 4,
      tubularSegments: 26,
      tubeOpacity: 0.22,
      colorOverride: isTx ? '#76b900' : '#22d3ee',
      partIds: ['mpo-8'],
      points: [
        { pos: [laneX, AXIS_Y, z0] },
        { pos: [laneX, AXIS_Y, -0.8] },
        { pos: [laneX, AXIS_Y, z1] },
      ],
    });
  }

  return routes;
}

export const FIBER_INTERFACES_COMPONENT: DeviceDefinition = {
  id: 'fiber-interfaces-compare',
  kind: 'component',
  name: '常见网线与光纤接口对比 (3D)',
  subtitle: 'RJ45 铜缆 · LC 单纤 BiDi · LC 双纤 · MPO-8 多芯并行',
  specPills: ['1G 铜缆', '1 芯 BiDi', '2 芯 LC 双工', '8 芯 MPO 800G'],
  parts: FIBER_COMPARE_PARTS,
  flows: FIBER_COMPARE_FLOWS,
  defaultActiveFlows: ['rj45-elec', 'lc-bidi-flow', 'lc-duplex-flow', 'mpo-parallel'],
  explodeSectionTitle: '外壳拆解与图层',
  partsSectionTitle: '对比接口索引',
  floorExplodeDrop: 0,
  layers: FIBER_COMPARE_LAYERS,
  cameraPresets: FIBER_COMPARE_PRESETS,
  defaultCamera: {
    position: [0.2, 4.4, 7.6],
    target: [0, 0.1, 0.2],
  },
  tourSteps: FIBER_COMPARE_TOUR,

  build(materials: MaterialLibrary): DeviceBuildResult {
    const root = new THREE.Group();
    root.name = 'FiberInterfacesComparison';

    const explodables: ExplodableEntry[] = [];
    const xrayTargets: THREE.Mesh[] = [];
    const housingLayerObjs: THREE.Object3D[] = [];
    const baseStageGroup = new THREE.Group();
    baseStageGroup.name = 'ComparisonStage';

    // Custom component materials
    const clearPlasticMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.14,
      metalness: 0.05,
      transparent: true,
      opacity: 0.42,
      transmission: 0.45,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const rjJacketMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.55,
      metalness: 0.08,
    });
    const yellowJacketMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.42,
      metalness: 0.06,
    });
    const aquaJacketMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      roughness: 0.38,
      metalness: 0.08,
    });
    const lcBlueHousingMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.12,
    });
    const lcBeigeHousingMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.38,
      metalness: 0.18,
    });
    const mpoAquaHousingMat = new THREE.MeshStandardMaterial({
      color: 0x0891b2,
      roughness: 0.34,
      metalness: 0.18,
    });
    const ceramicFerruleMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.12,
      metalness: 0.05,
      clearcoat: 0.85,
    });
    const bootBlackMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.65,
      metalness: 0.15,
    });

    const coreAmberMat = createFiberCoreMaterial(0xfbbf24);
    const coreGreenMat = createFiberCoreMaterial(0x4ade80);
    const coreCyanMat = createFiberCoreMaterial(0x38bdf8);

    // =========================================================================
    // Studio Presentation Base Stage + 4 Front Plaques
    // =========================================================================
    const stageDeck = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.18, 6.6),
      materials.chassisDark
    );
    stageDeck.position.set(0, -0.82, -0.6);
    baseStageGroup.add(stageDeck);

    // Subtle divider lines on deck
    for (const dx of [-2.3, 0, 2.3]) {
      const divider = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.015, 6.2),
        materials.darkSteel
      );
      divider.position.set(dx, -0.725, -0.6);
      baseStageGroup.add(divider);
    }

    const plaqueSpecs = [
      {
        x: SLOT_X.rj45,
        title: 'RJ45 铜缆网线',
        sub: '8 根双绞铜丝 · 电信号',
        badge: '1G / 10G',
        accent: '#60a5fa',
        partId: 'rj45-copper',
      },
      {
        x: SLOT_X.bidi,
        title: 'LC 单纤 BiDi',
        sub: '1 芯双波长 · 迎面收发',
        badge: '1 CORE',
        accent: '#f59e0b',
        partId: 'lc-bidi',
      },
      {
        x: SLOT_X.duplex,
        title: 'LC 双纤双工',
        sub: '2 芯独立 · 左发右收',
        badge: '2 CORES',
        accent: '#34d399',
        partId: 'lc-duplex',
      },
      {
        x: SLOT_X.mpo,
        title: 'MPO-8 多芯阵列',
        sub: '8 芯并行 · 4 发 4 收',
        badge: '800G XDR',
        accent: '#76b900',
        partId: 'mpo-8',
      },
    ];

    for (const ps of plaqueSpecs) {
      // Support cradle pillar under each connector
      const cradleRear = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.62, 0.14),
        materials.darkSteel
      );
      cradleRear.position.set(ps.x, -0.44, -2.55);
      baseStageGroup.add(cradleRear);

      const cradleFront = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.56, 0.14),
        materials.darkSteel
      );
      cradleFront.position.set(ps.x, -0.46, 0.15);
      baseStageGroup.add(cradleFront);

      // Angled front plaque
      const plaqueMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.96, 0.04, 0.74),
        [
          materials.darkSteel,
          materials.darkSteel,
          makePlaqueMaterial(ps.title, ps.sub, ps.badge, ps.accent),
          materials.darkSteel,
          materials.darkSteel,
          materials.darkSteel,
        ]
      );
      plaqueMesh.position.set(ps.x, -0.68, 2.08);
      plaqueMesh.rotation.x = 0.24;
      plaqueMesh.userData.partId = ps.partId;
      baseStageGroup.add(plaqueMesh);
    }
    root.add(baseStageGroup);

    // =========================================================================
    // 1. RJ45 Copper Ethernet Plug & 8 Twisted Copper Wires (x = -3.45)
    // =========================================================================
    const rjGroup = new THREE.Group();
    rjGroup.position.set(SLOT_X.rj45, AXIS_Y, 0);

    // Outer blue PVC cable jacket (explodes rearward)
    const rjJacketGroup = new THREE.Group();
    const rjJacket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 2.85, 20),
      rjJacketMat
    );
    rjJacket.rotation.x = Math.PI / 2;
    rjJacket.position.z = -2.25;
    rjJacketGroup.add(rjJacket);

    const rjBoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.25, 0.42, 18),
      bootBlackMat
    );
    rjBoot.rotation.x = Math.PI / 2;
    rjBoot.position.z = -0.82;
    rjJacketGroup.add(rjBoot);
    rjGroup.add(rjJacketGroup);
    explodables.push({
      object: rjJacketGroup,
      basePos: rjJacketGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 0, -0.85),
    });

    // 8 color-coded twisted copper wires (T568B palette)
    const wireColors = [
      0xfdba74, 0xea580c, 0x86efac, 0x2563eb, 0x93c5fd, 0x16a34a, 0xd6b490, 0x78350f,
    ];
    for (let i = 0; i < 8; i++) {
      const targetX = (i - 3.5) * 0.088;
      const twistPhase = (i % 2 === 0 ? 1 : -1) * 0.04;
      const wireCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(targetX * 0.32, twistPhase, -3.65),
        new THREE.Vector3(targetX * 0.45, -twistPhase, -2.2),
        new THREE.Vector3(targetX * 0.65, twistPhase, -0.95),
        new THREE.Vector3(targetX, 0.02, -0.15),
        new THREE.Vector3(targetX, 0.02, 1.05),
      ]);
      const wireMesh = new THREE.Mesh(
        new THREE.TubeGeometry(wireCurve, 26, 0.026, 8, false),
        new THREE.MeshStandardMaterial({
          color: wireColors[i],
          roughness: 0.42,
          metalness: 0.32,
        })
      );
      rjGroup.add(wireMesh);
    }

    // 8 Gold contact blades on top front edge (explodes upward slightly)
    const rjPinsGroup = new THREE.Group();
    const pinGeo = new THREE.BoxGeometry(0.045, 0.14, 0.34);
    for (let i = 0; i < 8; i++) {
      const pin = new THREE.Mesh(pinGeo, materials.goldContact);
      pin.position.set((i - 3.5) * 0.088, 0.16, 0.92);
      rjPinsGroup.add(pin);
    }
    rjGroup.add(rjPinsGroup);
    explodables.push({
      object: rjPinsGroup,
      basePos: rjPinsGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 0.55, 0.18),
    });

    // Clear polycarbonate RJ45 plug housing + latch clip
    const rjHousingGroup = new THREE.Group();
    const rjShell = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.52, 1.78),
      clearPlasticMat
    );
    rjShell.position.set(0, 0.02, 0.22);
    rjHousingGroup.add(rjShell);
    xrayTargets.push(rjShell);

    const rjLatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.06, 1.15),
      clearPlasticMat
    );
    rjLatch.position.set(0, -0.34, -0.12);
    rjLatch.rotation.x = 0.22;
    rjHousingGroup.add(rjLatch);
    xrayTargets.push(rjLatch);

    rjGroup.add(rjHousingGroup);
    housingLayerObjs.push(rjHousingGroup);
    explodables.push({
      object: rjHousingGroup,
      basePos: rjHousingGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 1.38, 0.95),
    });

    const rjAnchor = new THREE.Object3D();
    rjAnchor.position.set(0, 0.34, 0.4);
    rjGroup.add(rjAnchor);
    tagPart(rjGroup, 'rj45-copper');
    root.add(rjGroup);

    // =========================================================================
    // 2. LC Single-Fiber BiDi (1 Glass Core, Opposite Wavelengths) (x = -1.15)
    // =========================================================================
    const bidiGroup = new THREE.Group();
    bidiGroup.position.set(SLOT_X.bidi, AXIS_Y, 0);

    // Continuous single glass core running end-to-end (always visible!)
    const bidiCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 5.18, 12),
      coreAmberMat
    );
    bidiCore.rotation.x = Math.PI / 2;
    bidiCore.position.z = -1.07;
    bidiGroup.add(bidiCore);

    // Endface glowing core dot
    const bidiEndDot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.02, 16),
      materials.ledCyan
    );
    bidiEndDot.rotation.x = Math.PI / 2;
    bidiEndDot.position.z = 1.52;
    bidiGroup.add(bidiEndDot);

    // Yellow outer fiber jacket + black strain boot
    const bidiRearGroup = new THREE.Group();
    const bidiJacket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 2.55, 16),
      yellowJacketMat
    );
    bidiJacket.rotation.x = Math.PI / 2;
    bidiJacket.position.z = -2.42;
    bidiRearGroup.add(bidiJacket);

    const bidiBoot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.11, 0.65, 16),
      bootBlackMat
    );
    bidiBoot.rotation.x = Math.PI / 2;
    bidiBoot.position.z = -0.85;
    bidiRearGroup.add(bidiBoot);
    bidiGroup.add(bidiRearGroup);
    explodables.push({
      object: bidiRearGroup,
      basePos: bidiRearGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 0.15, -0.88),
    });

    // Precision white Zirconia ceramic ferrule
    const bidiFerruleGroup = new THREE.Group();
    const bidiFerrule = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.088, 0.82, 20),
      ceramicFerruleMat
    );
    bidiFerrule.rotation.x = Math.PI / 2;
    bidiFerrule.position.z = 1.09;
    bidiFerruleGroup.add(bidiFerrule);
    bidiGroup.add(bidiFerruleGroup);
    explodables.push({
      object: bidiFerruleGroup,
      basePos: bidiFerruleGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 0, 0.42),
    });

    // Blue LC square plastic body + top locking latch
    const bidiHousingGroup = new THREE.Group();
    const bidiBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 1.32),
      lcBlueHousingMat
    );
    bidiBody.position.set(0, 0, 0.12);
    bidiHousingGroup.add(bidiBody);
    xrayTargets.push(bidiBody);

    const bidiLatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.055, 0.92),
      lcBlueHousingMat
    );
    bidiLatch.position.set(0, 0.28, -0.05);
    bidiLatch.rotation.x = -0.18;
    bidiHousingGroup.add(bidiLatch);
    xrayTargets.push(bidiLatch);

    bidiGroup.add(bidiHousingGroup);
    housingLayerObjs.push(bidiHousingGroup);
    explodables.push({
      object: bidiHousingGroup,
      basePos: bidiHousingGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 1.42, 0.85),
    });

    const bidiAnchor = new THREE.Object3D();
    bidiAnchor.position.set(0, 0.34, 0.45);
    bidiGroup.add(bidiAnchor);
    tagPart(bidiGroup, 'lc-bidi');
    root.add(bidiGroup);

    // =========================================================================
    // 3. LC Duplex (2 Independent Fibers: Left TX + Right RX) (x = +1.15)
    // =========================================================================
    const dupGroup = new THREE.Group();
    dupGroup.position.set(SLOT_X.duplex, AXIS_Y, 0);

    const dupOffsets = [
      { ox: -0.22, coreMat: coreGreenMat, ledMat: materials.ledGreen, explodeX: -0.32 },
      { ox: 0.22, coreMat: coreCyanMat, ledMat: materials.ledCyan, explodeX: 0.32 },
    ];

    for (const d of dupOffsets) {
      // Independent continuous glass core
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 5.18, 12),
        d.coreMat
      );
      core.rotation.x = Math.PI / 2;
      core.position.set(d.ox, 0, -1.07);
      dupGroup.add(core);

      // Glowing endface dot
      const endDot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.034, 0.034, 0.02, 16),
        d.ledMat
      );
      endDot.rotation.x = Math.PI / 2;
      endDot.position.set(d.ox, 0, 1.52);
      dupGroup.add(endDot);

      // Jacket + Boot
      const rearPart = new THREE.Group();
      const jacket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 2.55, 16),
        aquaJacketMat
      );
      jacket.rotation.x = Math.PI / 2;
      jacket.position.set(d.ox, 0, -2.42);
      rearPart.add(jacket);

      const boot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.1, 0.65, 16),
        bootBlackMat
      );
      boot.rotation.x = Math.PI / 2;
      boot.position.set(d.ox, 0, -0.85);
      rearPart.add(boot);
      dupGroup.add(rearPart);
      explodables.push({
        object: rearPart,
        basePos: rearPart.position.clone(),
        explodeDelta: new THREE.Vector3(d.explodeX * 0.4, 0.15, -0.88),
      });

      // Ceramic ferrule
      const ferrulePart = new THREE.Group();
      const ferrule = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.082, 0.82, 20),
        ceramicFerruleMat
      );
      ferrule.rotation.x = Math.PI / 2;
      ferrule.position.set(d.ox, 0, 1.09);
      ferrulePart.add(ferrule);
      dupGroup.add(ferrulePart);
      explodables.push({
        object: ferrulePart,
        basePos: ferrulePart.position.clone(),
        explodeDelta: new THREE.Vector3(0, 0, 0.42),
      });

      // LC Housing
      const housingPart = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.4, 1.32),
        lcBeigeHousingMat
      );
      body.position.set(d.ox, 0, 0.12);
      housingPart.add(body);
      xrayTargets.push(body);

      const latch = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.05, 0.9),
        lcBeigeHousingMat
      );
      latch.position.set(d.ox, 0.27, -0.05);
      latch.rotation.x = -0.18;
      housingPart.add(latch);
      xrayTargets.push(latch);

      dupGroup.add(housingPart);
      housingLayerObjs.push(housingPart);
      explodables.push({
        object: housingPart,
        basePos: housingPart.position.clone(),
        explodeDelta: new THREE.Vector3(d.explodeX, 1.32, 0.82),
      });
    }

    // Top Duplex Retaining Clip joining the 2 LC connectors
    const dupClipGroup = new THREE.Group();
    const clipBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.14, 0.42),
      bootBlackMat
    );
    clipBridge.position.set(0, 0.26, -0.32);
    dupClipGroup.add(clipBridge);
    xrayTargets.push(clipBridge);
    dupGroup.add(dupClipGroup);
    housingLayerObjs.push(dupClipGroup);
    explodables.push({
      object: dupClipGroup,
      basePos: dupClipGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 2.05, 0.2),
    });

    const dupAnchor = new THREE.Object3D();
    dupAnchor.position.set(0, 0.38, 0.45);
    dupGroup.add(dupAnchor);
    tagPart(dupGroup, 'lc-duplex');
    root.add(dupGroup);

    // =========================================================================
    // 4. MPO-8 High-Density Parallel Optical Array (4 TX + 4 RX = 800G) (x = +3.45)
    // =========================================================================
    const mpoGroup = new THREE.Group();
    mpoGroup.position.set(SLOT_X.mpo, AXIS_Y, 0);

    // 8 Parallel precision glass fiber cores arranged cleanly in one flat ribbon!
    for (let i = 0; i < 8; i++) {
      const lx = (i - 3.5) * 0.072;
      const isTx = i < 4;
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.017, 0.017, 5.1, 10),
        isTx ? coreGreenMat : coreCyanMat
      );
      core.rotation.x = Math.PI / 2;
      core.position.set(lx, 0, -1.11);
      mpoGroup.add(core);

      // Endface glowing aperture (8 crisp aligned dots!)
      const dot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.023, 0.023, 0.02, 12),
        isTx ? materials.ledGreen : materials.ledCyan
      );
      dot.rotation.x = Math.PI / 2;
      dot.position.set(lx, 0, 1.44);
      mpoGroup.add(dot);
    }

    // Flat ribbon trunk jacket + square strain boot (explodes rearward)
    const mpoRearGroup = new THREE.Group();
    const mpoJacket = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.24, 2.48),
      aquaJacketMat
    );
    mpoJacket.position.set(0, 0, -2.42);
    mpoRearGroup.add(mpoJacket);

    const mpoBoot = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.34, 0.68),
      bootBlackMat
    );
    mpoBoot.position.set(0, 0, -0.84);
    mpoRearGroup.add(mpoBoot);
    mpoGroup.add(mpoRearGroup);
    explodables.push({
      object: mpoRearGroup,
      basePos: mpoRearGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 0.18, -0.92),
    });

    // Precision Rectangular MT Ferrule + 2 Stainless Steel Alignment Guide Pins
    const mtFerruleGroup = new THREE.Group();
    const mtBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.26, 0.72),
      materials.darkSteel
    );
    mtBlock.position.set(0, 0, 1.06);
    mtFerruleGroup.add(mtBlock);

    // 2 signature precision metal guide pins flanking the 8 fiber cores
    const guidePinGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.42, 14);
    guidePinGeo.rotateX(Math.PI / 2);
    for (const side of [-1, 1]) {
      const gPin = new THREE.Mesh(guidePinGeo, materials.chassisSilver);
      gPin.position.set(side * 0.38, 0, 1.56);
      mtFerruleGroup.add(gPin);
    }
    mpoGroup.add(mtFerruleGroup);
    explodables.push({
      object: mtFerruleGroup,
      basePos: mtFerruleGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 0, 0.38),
    });

    // Wide MPO Push-Pull Outer Sliding Housing + Alignment Key Ridge
    const mpoHousingGroup = new THREE.Group();
    const mpoOuterShell = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.52, 1.46),
      mpoAquaHousingMat
    );
    mpoOuterShell.position.set(0, 0, 0.22);
    mpoHousingGroup.add(mpoOuterShell);
    xrayTargets.push(mpoOuterShell);

    const mpoPullSleeve = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.56, 0.55),
      materials.chassisDark
    );
    mpoPullSleeve.position.set(0, 0, -0.18);
    mpoHousingGroup.add(mpoPullSleeve);
    xrayTargets.push(mpoPullSleeve);

    // Top polarity key bump
    const keyBump = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.85),
      materials.nvidiaGreen
    );
    keyBump.position.set(0, 0.3, 0.38);
    mpoHousingGroup.add(keyBump);
    xrayTargets.push(keyBump);

    mpoGroup.add(mpoHousingGroup);
    housingLayerObjs.push(mpoHousingGroup);
    explodables.push({
      object: mpoHousingGroup,
      basePos: mpoHousingGroup.position.clone(),
      explodeDelta: new THREE.Vector3(0, 1.48, 1.05),
    });

    const mpoAnchor = new THREE.Object3D();
    mpoAnchor.position.set(0, 0.38, 0.48);
    mpoGroup.add(mpoAnchor);
    tagPart(mpoGroup, 'mpo-8');
    root.add(mpoGroup);

    const partAnchors = new Map<string, THREE.Object3D>([
      ['rj45-copper', rjAnchor],
      ['lc-bidi', bidiAnchor],
      ['lc-duplex', dupAnchor],
      ['mpo-8', mpoAnchor],
    ]);

    const layers = new Map<string, THREE.Object3D[]>([
      ['housings', housingLayerObjs],
      ['base-stage', [baseStageGroup]],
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
      flowRoutes: buildFiberCompareRoutes(),
      updateDynamic: (elapsed: number) => {
        materials.ledCyan.emissiveIntensity = 1.5 + Math.sin(elapsed * 3.0) * 0.4;
        materials.ledGreen.emissiveIntensity = 1.7 + Math.sin(elapsed * 2.4) * 0.35;
      },
    };
  },
};
