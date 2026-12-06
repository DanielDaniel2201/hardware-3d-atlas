import * as THREE from 'three';

function createCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export class MaterialLibrary {
  readonly chassisDark: THREE.MeshStandardMaterial;
  readonly chassisSilver: THREE.MeshStandardMaterial;
  readonly chassisLid: THREE.MeshStandardMaterial;
  readonly nvidiaGreen: THREE.MeshStandardMaterial;
  readonly pcbMain: THREE.MeshStandardMaterial;
  readonly pcbSubstrate: THREE.MeshStandardMaterial;
  readonly pcbMgmt: THREE.MeshStandardMaterial;
  readonly siliconAsic: THREE.MeshPhysicalMaterial;
  readonly siliconPhotonics: THREE.MeshPhysicalMaterial;
  readonly goldContact: THREE.MeshStandardMaterial;
  readonly copperPipe: THREE.MeshStandardMaterial;
  readonly copperBusbar: THREE.MeshStandardMaterial;
  readonly coldPlateNickel: THREE.MeshPhysicalMaterial;
  readonly coldPlateTop: THREE.MeshStandardMaterial;
  readonly tubingSupply: THREE.MeshPhysicalMaterial;
  readonly tubingReturn: THREE.MeshPhysicalMaterial;
  readonly elsBody: THREE.MeshStandardMaterial;
  readonly elsLatch: THREE.MeshStandardMaterial;
  readonly mpoHousing: THREE.MeshStandardMaterial;
  readonly mpoFerrule: THREE.MeshStandardMaterial;
  readonly fiberPM: THREE.MeshStandardMaterial;
  readonly fiberData: THREE.MeshStandardMaterial;
  readonly fiberTray: THREE.MeshStandardMaterial;
  readonly vrmBlock: THREE.MeshStandardMaterial;
  readonly capacitorSilver: THREE.MeshStandardMaterial;
  readonly bezelPlate: THREE.MeshStandardMaterial;
  readonly ledGreen: THREE.MeshStandardMaterial;
  readonly ledCyan: THREE.MeshStandardMaterial;
  readonly ledAmber: THREE.MeshStandardMaterial;
  readonly quickDisconnectBlue: THREE.MeshStandardMaterial;
  readonly quickDisconnectRed: THREE.MeshStandardMaterial;
  readonly darkSteel: THREE.MeshStandardMaterial;

  constructor() {
    const brushedDarkTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#1b1f27';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        const alpha = 0.025 + Math.random() * 0.04;
        ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
        ctx.fillRect(0, y, w, 1);
      }
    }, 2, 2);

    const brushedSilverTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#adb6c4';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 1) {
        const v = 160 + Math.floor(Math.random() * 34);
        ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
        ctx.fillRect(0, y, w, 1);
      }
    }, 3, 2);

    const pcbTex = createCanvasTexture(1024, 1024, (ctx, w, h) => {
      ctx.fillStyle = '#09231d';
      ctx.fillRect(0, 0, w, h);

      // Subtle copper trace routing lines
      ctx.strokeStyle = 'rgba(42, 138, 108, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const y = (i / 80) * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        const jog = 120 + (i % 7) * 90;
        ctx.lineTo(jog, y);
        ctx.lineTo(jog + 30, y + 18);
        ctx.lineTo(w, y + 18);
        ctx.stroke();
      }
      for (let i = 0; i < 64; i++) {
        const x = (i / 64) * w;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.strokeStyle = 'rgba(26, 98, 78, 0.22)';
        ctx.stroke();
      }

      // Micro gold vias
      ctx.fillStyle = 'rgba(218, 178, 92, 0.55)';
      for (let x = 24; x < w; x += 48) {
        for (let y = 24; y < h; y += 48) {
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#071713';
          ctx.beginPath();
          ctx.arc(x, y, 1.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(218, 178, 92, 0.55)';
        }
      }

      // Silkscreen reference markings
      ctx.strokeStyle = 'rgba(220, 240, 232, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(16, 16, w - 32, h - 32);
    }, 2, 3);

    const substrateTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#113c32';
      ctx.fillRect(0, 0, w, h);
      // High-density redistribution traces radiating from center
      ctx.strokeStyle = 'rgba(118, 185, 0, 0.22)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 32; i++) {
        const offset = (i / 32) * w;
        ctx.beginPath();
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, offset);
        ctx.lineTo(w, offset);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(235, 198, 108, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 10, w - 20, h - 20);
    }, 1, 1);

    const asicDieTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#1b2638');
      grad.addColorStop(0.45, '#2b3d59');
      grad.addColorStop(0.75, '#1d3247');
      grad.addColorStop(1, '#121b28');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Lithography macro blocks (switch crossbar + SHARP v4 cores)
      const cols = 6;
      const rows = 6;
      const pad = 18;
      const cw = (w - pad * 2) / cols;
      const ch = (h - pad * 2) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(90, 160, 220, 0.16)' : 'rgba(118, 185, 0, 0.12)';
          ctx.fillRect(pad + c * cw + 4, pad + r * ch + 4, cw - 8, ch - 8);
          ctx.strokeStyle = 'rgba(170, 215, 255, 0.28)';
          ctx.lineWidth = 1;
          ctx.strokeRect(pad + c * cw + 4, pad + r * ch + 4, cw - 8, ch - 8);
        }
      }

      // Subtle center laser-etched branding
      ctx.fillStyle = 'rgba(220, 238, 255, 0.72)';
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NVIDIA', w / 2, h / 2 - 12);
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(118, 185, 0, 0.85)';
      ctx.fillText('QUANTUM-3', w / 2, h / 2 + 18);
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(180, 210, 240, 0.65)';
      ctx.fillText('SHARP v4 / 200G SerDes', w / 2, h / 2 + 42);
    });

    const photonicsTex = createCanvasTexture(512, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0f2d3a');
      grad.addColorStop(0.5, '#174d5a');
      grad.addColorStop(1, '#1e3a5f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Optical waveguides & Micro-Ring Modulators (MRMs)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        const y = 26 + i * 28;
        ctx.beginPath();
        ctx.moveTo(14, y);
        ctx.lineTo(w - 14, y);
        ctx.stroke();

        // Draw micro-ring resonator circles
        for (let r = 0; r < 4; r++) {
          const cx = 84 + r * 110;
          ctx.strokeStyle = 'rgba(118, 235, 120, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, y - 9, 7, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      }

      ctx.strokeStyle = 'rgba(245, 200, 95, 0.6)';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    });

    const coldPlateTex = createCanvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#c5ced9';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < h; i += 3) {
        ctx.fillStyle = i % 6 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(40,55,75,0.06)';
        ctx.fillRect(0, i, w, 1.5);
      }
      // CNC engraved micro-channel outline
      ctx.strokeStyle = 'rgba(50, 70, 95, 0.35)';
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, w - 48, h - 48);
      ctx.fillStyle = 'rgba(30, 45, 65, 0.55)';
      ctx.font = 'bold 24px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('C2P MICRO-CHANNEL', w / 2, h / 2 - 8);
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText('DUAL-LOOP CPO COLD PLATE', w / 2, h / 2 + 24);
    });

    const bezelTex = createCanvasTexture(1024, 160, (ctx, w, h) => {
      ctx.fillStyle = '#12161d';
      ctx.fillRect(0, 0, w, h);
      // NVIDIA green signature stripe
      ctx.fillStyle = '#76b900';
      ctx.fillRect(0, 0, 14, h);
      ctx.fillRect(14, h - 8, w - 14, 8);

      ctx.fillStyle = '#76b900';
      ctx.font = '700 38px "Inter", sans-serif';
      ctx.fillText('NVIDIA', 36, 72);

      ctx.fillStyle = '#edf2f7';
      ctx.font = '600 34px "Inter", sans-serif';
      ctx.fillText('QUANTUM-X PHOTONICS', 194, 72);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 22px "JetBrains Mono", monospace';
      ctx.fillText('Q3450-LD  |  115.2 Tb/s  |  144×800G XDR CPO  |  18× ELS', 36, 118);
    });

    const lidTex = createCanvasTexture(1024, 1024, (ctx, w, h) => {
      ctx.fillStyle = '#1d222b';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) {
        ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
        ctx.fillRect(0, y, w, 1);
      }
      // Subtle top technical decal
      ctx.strokeStyle = 'rgba(118, 185, 0, 0.35)';
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, w - 96, h - 96);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.font = '700 44px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NVIDIA QUANTUM-X PHOTONICS', w / 2, h / 2 - 20);
      ctx.fillStyle = 'rgba(118, 185, 0, 0.65)';
      ctx.font = '600 28px "JetBrains Mono", monospace';
      ctx.fillText('Q3450-LD | 4U CO-PACKAGED OPTICS | LIQUID COOLED', w / 2, h / 2 + 32);
    });

    this.chassisDark = new THREE.MeshStandardMaterial({
      map: brushedDarkTex,
      color: 0x242a35,
      metalness: 0.72,
      roughness: 0.36,
    });

    this.chassisSilver = new THREE.MeshStandardMaterial({
      map: brushedSilverTex,
      color: 0xc2cbd6,
      metalness: 0.82,
      roughness: 0.28,
    });

    this.chassisLid = new THREE.MeshStandardMaterial({
      map: lidTex,
      color: 0x2c3340,
      metalness: 0.68,
      roughness: 0.34,
    });

    this.nvidiaGreen = new THREE.MeshStandardMaterial({
      color: 0x76b900,
      emissive: 0x223800,
      emissiveIntensity: 0.4,
      metalness: 0.35,
      roughness: 0.35,
    });

    this.pcbMain = new THREE.MeshStandardMaterial({
      map: pcbTex,
      color: 0x16382d,
      metalness: 0.22,
      roughness: 0.55,
    });

    this.pcbSubstrate = new THREE.MeshStandardMaterial({
      map: substrateTex,
      color: 0x185745,
      metalness: 0.3,
      roughness: 0.42,
    });

    this.pcbMgmt = new THREE.MeshStandardMaterial({
      map: pcbTex,
      color: 0x12263f,
      metalness: 0.25,
      roughness: 0.5,
    });

    this.siliconAsic = new THREE.MeshPhysicalMaterial({
      map: asicDieTex,
      color: 0x8fb4d8,
      metalness: 0.85,
      roughness: 0.14,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      reflectivity: 0.95,
    });

    this.siliconPhotonics = new THREE.MeshPhysicalMaterial({
      map: photonicsTex,
      color: 0x67e8f9,
      emissive: 0x0b3a4a,
      emissiveIntensity: 0.35,
      metalness: 0.75,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });

    this.goldContact = new THREE.MeshStandardMaterial({
      color: 0xe7b94c,
      metalness: 0.92,
      roughness: 0.22,
    });

    this.copperPipe = new THREE.MeshStandardMaterial({
      color: 0xd47d4a,
      metalness: 0.88,
      roughness: 0.22,
    });

    this.copperBusbar = new THREE.MeshStandardMaterial({
      color: 0xe08242,
      metalness: 0.9,
      roughness: 0.2,
    });

    this.coldPlateNickel = new THREE.MeshPhysicalMaterial({
      map: coldPlateTex,
      color: 0xd8e0ea,
      metalness: 0.88,
      roughness: 0.2,
      clearcoat: 0.35,
    });

    this.coldPlateTop = new THREE.MeshStandardMaterial({
      color: 0x9aa6b8,
      metalness: 0.86,
      roughness: 0.24,
    });

    this.tubingSupply = new THREE.MeshPhysicalMaterial({
      color: 0x1e88e5,
      metalness: 0.18,
      roughness: 0.32,
      clearcoat: 0.5,
    });

    this.tubingReturn = new THREE.MeshPhysicalMaterial({
      color: 0xe54865,
      metalness: 0.18,
      roughness: 0.32,
      clearcoat: 0.5,
    });

    this.elsBody = new THREE.MeshStandardMaterial({
      map: brushedSilverTex,
      color: 0x98a4b5,
      metalness: 0.8,
      roughness: 0.3,
    });

    this.elsLatch = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x452200,
      emissiveIntensity: 0.25,
      metalness: 0.4,
      roughness: 0.35,
    });

    this.mpoHousing = new THREE.MeshStandardMaterial({
      color: 0x2a3140,
      metalness: 0.5,
      roughness: 0.4,
    });

    this.mpoFerrule = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.4,
      metalness: 0.3,
      roughness: 0.25,
    });

    this.fiberPM = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0x452800,
      emissiveIntensity: 0.2,
      metalness: 0.15,
      roughness: 0.35,
    });

    this.fiberData = new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x0b3b1e,
      emissiveIntensity: 0.22,
      metalness: 0.15,
      roughness: 0.32,
    });

    this.fiberTray = new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      metalness: 0.45,
      roughness: 0.5,
      transparent: true,
      opacity: 0.82,
    });

    this.vrmBlock = new THREE.MeshStandardMaterial({
      color: 0x2d333d,
      metalness: 0.55,
      roughness: 0.45,
    });

    this.capacitorSilver = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.88,
      roughness: 0.22,
    });

    this.bezelPlate = new THREE.MeshStandardMaterial({
      map: bezelTex,
      metalness: 0.4,
      roughness: 0.4,
    });

    this.ledGreen = new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      emissive: 0x84cc16,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });

    this.ledCyan = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    this.ledAmber = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    this.quickDisconnectBlue = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      metalness: 0.72,
      roughness: 0.26,
    });

    this.quickDisconnectRed = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      metalness: 0.72,
      roughness: 0.26,
    });

    this.darkSteel = new THREE.MeshStandardMaterial({
      color: 0x333c4a,
      metalness: 0.78,
      roughness: 0.34,
    });
  }
}
