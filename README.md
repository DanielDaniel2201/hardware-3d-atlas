# Hardware 3D Atlas

Interactive procedural 3D hardware architecture explorer built with **Vite + TypeScript + Three.js**.

Inspired by the procedural PBR visualization approach of `bddicken/nvidia`, structured as a reusable multi-device atlas engine so new networking and compute hardware platforms can be added cleanly as modular device plugins.

## Included Devices

### 1. NVIDIA Quantum-X Photonics `Q3450-LD`
- **Architecture**: 4U Direct-Liquid-Cooled Co-Packaged Optics (CPO) InfiniBand XDR Switch (`115.2 Tb/s`, `144 × 800 Gb/s`)
- **Modeled Subsystems**:
  - **4 × NVIDIA Quantum-3 Switch ASICs** with 4th-gen SHARP & ultra-short 200G PAM4 SerDes traces
  - **TSMC COUPE 3D Silicon Photonics Engines** (6nm EIC + 65nm PIC with 200G Micro-Ring Modulators & detachable FAUs)
  - **18 × Hot-Swappable External Light Source (ELS) Modules** (slide-out animation on explode)
  - **144 × 800G Front MPO Optical Ports** & **Internal Fiber Shuffle Tray**
  - **Dual Parallel Direct-to-Chip Liquid Cooling Loops** (micro-channel nickel-copper cold plates + 4× Rear UDQ4 quick-disconnects)
  - **2 × Rear 40–60V DC Blind-Mate Busbars**, multi-phase VRM arrays, and **NVOS / BMC Management Control Board**
- **Interactive Features**:
  - Smooth 0–100% Exploded View + Layer Toggles (Top Lid, Liquid Cooling, Fiber Shuffle, X-Ray Chassis)
  - 6 Color-Coded Animated Flow Paths (200G SerDes, ELS CW Laser, 800G Modulated Optics, Dual-Loop Cooling, 48V Busbar Power, NVOS/UFM Telemetry)
  - Hover/Click-to-Pin Callout Spec Cards with SVG Leader Lines
  - 6-Step Automated Guided Tour

## Development

```bash
npm install
npm run dev
```

Build production static bundle:

```bash
npm run build
```

## Reference Documentation
- [NVIDIA Quantum-X Photonics Q3450-LD Reference](./docs/nvidia-quantum-x-q3450-ld-reference.md)
