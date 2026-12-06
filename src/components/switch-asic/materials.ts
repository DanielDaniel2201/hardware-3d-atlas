import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';

export interface SwitchBuildMaterials {
  // Raw metals & mechanical hardware
  brushedCopper: THREE.MeshPhysicalMaterial;
  brightCopper: THREE.MeshPhysicalMaterial;
  enameledCopperCoil: THREE.MeshPhysicalMaterial;
  machinedBrass: THREE.MeshPhysicalMaterial;
  laminatedIron: THREE.MeshStandardMaterial;
  tungstenSilver: THREE.MeshPhysicalMaterial;
  goldPlate: THREE.MeshPhysicalMaterial;
  anodizedDark: THREE.MeshStandardMaterial;
  steelSpring: THREE.MeshStandardMaterial;
  ceramicWhite: THREE.MeshStandardMaterial;

  // Lab workbench & PCB substrates
  labBench: THREE.MeshStandardMaterial;
  miniPcb: THREE.MeshStandardMaterial;
  organicSubstrate: THREE.MeshStandardMaterial;
  ihsLid: THREE.MeshPhysicalMaterial;

  // Semiconductor & silicon die materials
  siliconWafer: THREE.MeshPhysicalMaterial;
  siliconBody: THREE.MeshPhysicalMaterial;
  nPlusSilicon: THREE.MeshPhysicalMaterial;
  oxideGlass: THREE.MeshPhysicalMaterial;
  polyGateGold: THREE.MeshPhysicalMaterial;

  // Functional module metallic finishes
  serdesMetal: THREE.MeshPhysicalMaterial;
  pipelineFrame: THREE.MeshPhysicalMaterial;
  tcamFrame: THREE.MeshPhysicalMaterial;
  sramFrame: THREE.MeshPhysicalMaterial;
  bufferFrame: THREE.MeshPhysicalMaterial;
  egressFrame: THREE.MeshPhysicalMaterial;
  sharpFrame: THREE.MeshPhysicalMaterial;
  ctrlFrame: THREE.MeshPhysicalMaterial;
  beolCopperCanopy: THREE.MeshPhysicalMaterial;
  busTinSilver: THREE.MeshPhysicalMaterial;
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createSwitchBuildMaterials(_base: MaterialLibrary): SwitchBuildMaterials {
  // Brushed Copper grain texture
  const copperTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#c86d3b');
    grad.addColorStop(0.5, '#e68c55');
    grad.addColorStop(1, '#bd6434');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      const a = 0.05 + ((y * 37) % 10) * 0.006;
      ctx.fillStyle = y % 4 === 0 ? `rgba(255,220,185,${a})` : `rgba(60,20,5,${a})`;
      ctx.fillRect(0, y, w, 1);
    }
  }, 2, 1);

  // Fine Enameled Magnet-Wire Copper Coil winding texture
  const coilTex = makeCanvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#9c4318';
    ctx.fillRect(0, 0, w, h);
    const strandH = 8;
    for (let y = 0; y < h; y += strandH) {
      const grad = ctx.createLinearGradient(0, y, 0, y + strandH);
      grad.addColorStop(0, '#5a1e08');
      grad.addColorStop(0.28, '#cf6730');
      grad.addColorStop(0.5, '#f6a86c');
      grad.addColorStop(0.75, '#b85422');
      grad.addColorStop(1, '#4a1705');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, w, strandH);
    }
  }, 1, 1);

  // Laminated Silicon-Steel Core texture (stacked electrical steel sheets)
  const ironTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5b6472';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) {
      ctx.fillStyle = 'rgba(20,24,32,0.42)';
      ctx.fillRect(x, 0, 1.5, h);
      ctx.fillStyle = 'rgba(220,232,245,0.14)';
      ctx.fillRect(x + 2, 0, 1.5, h);
    }
  }, 2, 1);

  // Dark Phenolic / Precision Lab Testbench texture with millimeter grid
  const benchTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#121821';
    ctx.fillRect(0, 0, w, h);

    // Fine 1mm engineering grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 32; i++) {
      const p = (i / 32) * w;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }
    // Major 5mm grid
    ctx.strokeStyle = 'rgba(218, 178, 92, 0.16)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
      const p = (i / 8) * w;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(218, 178, 92, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, w - 20, h - 20);
  });

  // Crystalline Silicon Die Baseplate lithography texture
  const siliconTex = makeCanvasTex(1024, 640, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0f1726');
    grad.addColorStop(0.5, '#19263b');
    grad.addColorStop(1, '#0d1522');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Etched silicon micro-routing & standard-cell array lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 24; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Fine copper redistribution micro-bus lines along edges
    ctx.strokeStyle = 'rgba(212, 125, 74, 0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.strokeRect(32, 32, w - 64, h - 64);

    // Alignment fiducials at 4 corners
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.55)';
    ctx.lineWidth = 3;
    const corners: Array<[number, number]> = [
      [52, 52],
      [w - 52, 52],
      [52, h - 52],
      [w - 52, h - 52],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();
    }
  });

  // High-density Organic BGA Substrate texture
  const substrateTex = makeCanvasTex(1024, 640, (ctx, w, h) => {
    ctx.fillStyle = '#0c3529';
    ctx.fillRect(0, 0, w, h);

    // Radiating copper fan-out traces
    ctx.strokeStyle = 'rgba(118, 185, 0, 0.22)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 46; i++) {
      const x = (i / 45) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let i = 0; i < 30; i++) {
      const y = (i / 29) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Gold perimeter bond pads
    ctx.fillStyle = '#eab308';
    for (let i = 0; i < 38; i++) {
      const x = 40 + i * 25.2;
      ctx.fillRect(x, 12, 11, 20);
      ctx.fillRect(x, h - 32, 11, 20);
    }
    for (let i = 0; i < 20; i++) {
      const y = 50 + i * 27.5;
      ctx.fillRect(12, y, 22, 11);
      ctx.fillRect(w - 34, y, 22, 11);
    }

    ctx.strokeStyle = 'rgba(234, 179, 8, 0.65)';
    ctx.lineWidth = 4;
    ctx.strokeRect(68, 54, w - 136, h - 108);
  });

  // Mini Host CPU PCB green texture
  const miniPcbTex = makeCanvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0d3b2b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const y = 18 + i * 14;
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(140, y);
      ctx.lineTo(160, y + 10);
      ctx.lineTo(w - 16, y + 10);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.32)';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  });

  // CNC Nickel-Plated Copper IHS Lid texture
  const ihsTex = makeCanvasTex(1024, 600, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#96a3b3');
    grad.addColorStop(0.5, '#d0d9e4');
    grad.addColorStop(1, '#8593a6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.05)';
      ctx.fillRect(0, y, w, 1);
    }

    ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
    ctx.lineWidth = 8;
    ctx.strokeRect(28, 28, w - 56, h - 56);

    // Pin-1 alignment triangle
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(64, h - 64);
    ctx.lineTo(118, h - 64);
    ctx.lineTo(64, h - 118);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.font = '800 54px "JetBrains Mono", "Inter", sans-serif';
    ctx.fillText('NVIDIA QUANTUM-3 CLASS', w / 2, 225);

    ctx.fillStyle = 'rgba(30, 41, 59, 0.74)';
    ctx.font = '700 30px "JetBrains Mono", sans-serif';
    ctx.fillText('115.2T SWITCH ASIC | METAL-TO-SILICON CORE', w / 2, 294);

    ctx.fillStyle = 'rgba(51, 65, 85, 0.65)';
    ctx.font = '600 23px "JetBrains Mono", sans-serif';
    ctx.fillText('COPPER CROSSBAR  |  TCAM LOOKUP  |  SHARED SRAM  |  SHARP v4', w / 2, 362);

    ctx.fillStyle = 'rgba(71, 85, 105, 0.6)';
    ctx.font = '500 20px "JetBrains Mono", sans-serif';
    ctx.fillText('4NM FLIP-CHIP BGA | NICKEL-PLATED COPPER IHS', w / 2, 434);
  });

  return {
    brushedCopper: new THREE.MeshPhysicalMaterial({
      map: copperTex,
      color: 0xe38b52,
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.25,
    }),
    brightCopper: new THREE.MeshPhysicalMaterial({
      color: 0xf4a068,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.35,
    }),
    enameledCopperCoil: new THREE.MeshPhysicalMaterial({
      map: coilTex,
      color: 0xe5864c,
      metalness: 0.85,
      roughness: 0.24,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    }),
    machinedBrass: new THREE.MeshPhysicalMaterial({
      color: 0xe2ba54,
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.25,
    }),
    laminatedIron: new THREE.MeshStandardMaterial({
      map: ironTex,
      color: 0x7b8594,
      metalness: 0.84,
      roughness: 0.34,
    }),
    tungstenSilver: new THREE.MeshPhysicalMaterial({
      color: 0xdbe4ef,
      metalness: 0.95,
      roughness: 0.14,
      clearcoat: 0.35,
    }),
    goldPlate: new THREE.MeshPhysicalMaterial({
      color: 0xf5c84c,
      metalness: 0.95,
      roughness: 0.16,
      clearcoat: 0.3,
    }),
    anodizedDark: new THREE.MeshStandardMaterial({
      color: 0x202733,
      metalness: 0.72,
      roughness: 0.38,
    }),
    steelSpring: new THREE.MeshStandardMaterial({
      color: 0x9aa8ba,
      metalness: 0.88,
      roughness: 0.26,
    }),
    ceramicWhite: new THREE.MeshStandardMaterial({
      color: 0xd9dce0,
      metalness: 0.08,
      roughness: 0.45,
    }),

    labBench: new THREE.MeshStandardMaterial({
      map: benchTex,
      color: 0xdce4ee,
      metalness: 0.25,
      roughness: 0.52,
    }),
    miniPcb: new THREE.MeshStandardMaterial({
      map: miniPcbTex,
      color: 0xcbe8dc,
      metalness: 0.24,
      roughness: 0.48,
    }),
    organicSubstrate: new THREE.MeshStandardMaterial({
      map: substrateTex,
      roughness: 0.42,
      metalness: 0.3,
    }),
    ihsLid: new THREE.MeshPhysicalMaterial({
      map: ihsTex,
      metalness: 0.86,
      roughness: 0.24,
      clearcoat: 0.35,
    }),

    siliconWafer: new THREE.MeshPhysicalMaterial({
      map: siliconTex,
      color: 0x8ea7c4,
      metalness: 0.82,
      roughness: 0.16,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    }),
    siliconBody: new THREE.MeshPhysicalMaterial({
      color: 0x1e2c44,
      metalness: 0.78,
      roughness: 0.22,
      clearcoat: 0.75,
      clearcoatRoughness: 0.14,
    }),
    nPlusSilicon: new THREE.MeshPhysicalMaterial({
      color: 0x1e5c82,
      emissive: 0x082a42,
      emissiveIntensity: 0.35,
      metalness: 0.65,
      roughness: 0.2,
      clearcoat: 0.8,
    }),
    oxideGlass: new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      metalness: 0.05,
      roughness: 0.08,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      depthWrite: false,
    }),
    polyGateGold: new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0x451a03,
      emissiveIntensity: 0.28,
      metalness: 0.88,
      roughness: 0.18,
      clearcoat: 0.5,
    }),

    serdesMetal: new THREE.MeshPhysicalMaterial({
      color: 0x1b3a52,
      metalness: 0.78,
      roughness: 0.24,
      clearcoat: 0.55,
    }),
    pipelineFrame: new THREE.MeshPhysicalMaterial({
      color: 0x1c2c46,
      metalness: 0.76,
      roughness: 0.26,
      clearcoat: 0.5,
    }),
    tcamFrame: new THREE.MeshPhysicalMaterial({
      color: 0x3b2816,
      metalness: 0.76,
      roughness: 0.26,
      clearcoat: 0.55,
    }),
    sramFrame: new THREE.MeshPhysicalMaterial({
      color: 0x143836,
      metalness: 0.76,
      roughness: 0.26,
      clearcoat: 0.5,
    }),
    bufferFrame: new THREE.MeshPhysicalMaterial({
      color: 0x381929,
      metalness: 0.74,
      roughness: 0.28,
      clearcoat: 0.5,
    }),
    egressFrame: new THREE.MeshPhysicalMaterial({
      color: 0x153a46,
      metalness: 0.78,
      roughness: 0.24,
      clearcoat: 0.55,
    }),
    sharpFrame: new THREE.MeshPhysicalMaterial({
      color: 0x263b14,
      metalness: 0.76,
      roughness: 0.24,
      clearcoat: 0.55,
    }),
    ctrlFrame: new THREE.MeshPhysicalMaterial({
      color: 0x321b4a,
      metalness: 0.74,
      roughness: 0.26,
      clearcoat: 0.55,
    }),
    beolCopperCanopy: new THREE.MeshPhysicalMaterial({
      color: 0xd98c54,
      metalness: 0.9,
      roughness: 0.2,
      transparent: true,
      opacity: 0.58,
    }),
    busTinSilver: new THREE.MeshPhysicalMaterial({
      color: 0xb8c6d8,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.35,
    }),
  };
}

export function makePlaqueMaterial(
  title: string,
  subtitle: string,
  badge: string,
  accentHex: string
): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e141f';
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
    roughness: 0.42,
    metalness: 0.24,
  });
}

export function makeDieLabelMaterial(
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

  const titleSize = Math.min(
    46,
    Math.max(24, Math.floor((w * 0.84) / Math.max(5, heading.length * 0.62)))
  );
  const subSize = Math.min(
    28,
    Math.max(18, Math.floor((w * 0.86) / Math.max(6, sub.length * 0.82)))
  );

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
    roughness: 0.3,
    metalness: 0.42,
  });
}

export function makeLabeledPlate(
  width: number,
  depth: number,
  heading: string,
  sub: string,
  bgHex: string,
  accentHex: string,
  sideMat: THREE.Material,
  thickness = 0.022
): THREE.Mesh {
  const topMat = makeDieLabelMaterial(heading, sub, bgHex, accentHex, width / depth);
  return new THREE.Mesh(new THREE.BoxGeometry(width, thickness, depth), [
    sideMat,
    sideMat,
    topMat,
    sideMat,
    sideMat,
    sideMat,
  ]);
}

// ============================================================================
// Reusable Physical Metal Hardware Helpers
// ============================================================================

const HEX_SCREW_GEO = new THREE.CylinderGeometry(0.052, 0.052, 0.04, 6);
const SCREW_WASHER_GEO = new THREE.CylinderGeometry(0.072, 0.072, 0.015, 16);
const BINDING_BASE_GEO = new THREE.CylinderGeometry(0.095, 0.11, 0.06, 16);
const BINDING_POST_GEO = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 14);
const BINDING_NUT_GEO = new THREE.CylinderGeometry(0.088, 0.088, 0.06, 6);

export function addHexScrew(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  scale = 1
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  const washer = new THREE.Mesh(SCREW_WASHER_GEO, mat);
  washer.position.y = 0.008;
  const head = new THREE.Mesh(HEX_SCREW_GEO, mat);
  head.position.y = 0.032;
  g.add(washer, head);
  parent.add(g);
}

export function addBindingPost(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  brassMat: THREE.Material,
  ceramicMat: THREE.Material,
  ringColorHex?: number
): THREE.Mesh | null {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const collar = new THREE.Mesh(BINDING_BASE_GEO, ceramicMat);
  collar.position.y = 0.03;
  const shaft = new THREE.Mesh(BINDING_POST_GEO, brassMat);
  shaft.position.y = 0.12;
  const nut = new THREE.Mesh(BINDING_NUT_GEO, brassMat);
  nut.position.y = 0.165;
  g.add(collar, shaft, nut);

  let ringMesh: THREE.Mesh | null = null;
  if (ringColorHex !== undefined) {
    const ringMat = new THREE.MeshStandardMaterial({
      color: ringColorHex,
      emissive: ringColorHex,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 8, 20), ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.095;
    ringMesh.userData.preserveMaterial = true;
    ringMesh.userData.noShadow = true;
    g.add(ringMesh);
  }

  parent.add(g);
  return ringMesh;
}

export function addCopperTraceStrip(
  parent: THREE.Object3D,
  points: Array<[number, number, number]>,
  width: number,
  thickness: number,
  mat: THREE.Material
): void {
  for (let i = 0; i < points.length - 1; i++) {
    const a = new THREE.Vector3(...points[i]);
    const b = new THREE.Vector3(...points[i + 1]);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.001) continue;
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(len + width * 0.35, thickness, width), mat);
    seg.position.copy(mid);
    seg.rotation.y = -Math.atan2(dir.z, dir.x);
    parent.add(seg);
  }
}

export function addSmdCap(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  bodyMat: THREE.Material,
  endMat: THREE.Material,
  rotY = 0,
  scale = 1
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.036, 0.042), bodyMat);
  body.position.y = 0.018;
  const capL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.04, 0.046), endMat);
  capL.position.set(-0.042, 0.02, 0);
  const capR = capL.clone();
  capR.position.x = 0.042;
  g.add(body, capL, capR);
  parent.add(g);
}

/**
 * Tags only structural meshes with partId, skipping dynamic glowing/animated elements
 * marked with preserveMaterial so live signal animations never get overwritten by highlight tinting.
 */
export function tagStructuralPart(obj: THREE.Object3D, partId: string): void {
  obj.traverse((child) => {
    if (child.userData.preserveMaterial || child.userData.noPick) return;
    child.userData.partId = partId;
  });
}
