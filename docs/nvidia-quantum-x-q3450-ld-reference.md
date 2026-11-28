# NVIDIA Quantum-X Photonics Q3450-LD — Engineering Reference

This document records the verified public hardware specifications and architectural assumptions used to procedurally model the **NVIDIA Quantum-X Photonics Q3450-LD** Co-Packaged Optics (CPO) InfiniBand switch inside `hardware-3d-atlas`.

## 1. System-Level Specifications
- **Model**: NVIDIA Quantum-X Photonics **Q3450-LD** (Liquid-Cooled, Direct Busbar)
- **Protocol**: NVIDIA Quantum-X800 InfiniBand (XDR, 200G PAM4 per lane)
- **Aggregate Switching Capacity**: **115.2 Tb/s** non-blocking
- **Front Optical Ports**: **144 × 800 Gb/s** XDR ports via direct **MPO** fiber-array connectors (zero pluggable OSFP cages)
- **Form Factor**: **4U** rack-mount enclosure
  - **Dimensions (W × D × H)**: `438 mm × 840 mm × 175 mm` (`17.24" × 33.07" × 6.89"`)
  - **Weight**: `~57.2 kg` (`126 lbs`)
- **Total System Power**: `~3.95 kW` (vs. `~7.0 kW` for equivalent 144-port pluggable switch — up to 3.5×–5× optical efficiency improvement)

## 2. Core Silicon & Co-Packaged Optics (CPO)
- **Switch ASICs**: **4 × NVIDIA Quantum-3 (Quantum-X800) Switch ASICs**, featuring 4th-generation **NVIDIA SHARP** in-network computing engines.
- **Optical Engines**: Co-packaged silicon photonics engines built on **TSMC COUPE** (Compact Universal Photonic Engine):
  - 3D-stacked **6nm EIC** (Electronic IC) bonded via SoIC onto **65nm PIC** (Photonic IC)
  - **200G PAM4 Micro-Ring Modulators (MRMs)** enabling ultra-compact channel density
  - Each optical engine block operates at **1.6 Tb/s** (8 × 200G TX/RX), aggregated into co-packaged subassemblies surrounding each Quantum-3 ASIC die on a shared organic substrate
  - Shortens high-speed 200G electrical SerDes channel from ~20 cm down to **a few millimeters**, cutting insertion loss from **~22 dB to ~4 dB** and eliminating external DSP retimers (~10% latency reduction)
- **Detachable Optical Coupling**: Surface-normal / micro-lens fiber array units (FAUs) with detachable connectors routing directly off the CPO packages.

## 3. External Light Sources (ELS) & Fiber Shuffle
- **External Light Sources**: **18 × hot-swappable External Light Source (ELS)** laser modules on the front panel.
  - Keeps temperature-sensitive laser diodes decoupled from the hot ASIC substrate for field serviceability and 10×–15× cluster resiliency.
  - Each ELS module supplies continuous-wave (CW) 1310 nm laser light via polarization-maintaining (PM) fibers to **8 optical ports** (`18 × 8 = 144 ports`).
- **Internal Fiber Shuffle**: Mid-chassis optical routing tray organizing CW PM supply fibers (ELS → CPO engines) and modulated TX/RX single-mode fiber ribbons (CPO engines → 144 front MPO ports).

## 4. Liquid Cooling & Power Architecture
- **Cooling Architecture**: Dual parallel direct-to-chip liquid cooling loops (C2P).
  - **Rear Couplings**: **4 × UDQ4** male quick-disconnect couplings (2 supply, 2 return; mating to rack manifold `BUQD04` female).
  - **Flow & Volume**: `~4.3 LPM` per loop at `10 PSI`; internal coolant volume `410 mL`.
  - **Thermal Coverage**: Precision nickel-plated copper micro-channel cold plates covering all 4 Quantum-3 ASIC + CPO engine assemblies (critical for stabilizing MRM wavelength thermal drift), VRMs, and ELS thermal interfaces.
- **Power Input**: **2 × Rear 40–60V DC blind-mate busbar connectors** (DGX/MGX rack busbar standard; no bulky AC PSUs), feeding an internal 48V Power Distribution Board (PDB) and multi-phase VRM banks.

## 5. Management & Control Plane
- **Control Plane Module**: Dedicated management CPU board + BMC running **NVIDIA NVOS** and integrating with **NVIDIA UFM (Unified Fabric Manager)** for telemetry, adaptive routing, congestion control, and closed-loop MRM thermal tuning.
- **Management Interfaces**: RJ45 1GbE OOB management, serial console, USB service port, and front status LEDs.

## 6. Modeling Conventions (`hardware-3d-atlas`)
- **Scale**: `1 Three.js unit = 100 mm` (`0.1 m`), so the Q3450-LD chassis spans `X: 4.38` (width), `Y: 1.75` (height), `Z: 8.40` (depth), centered at origin (`+Z` = front panel, `-Z` = rear liquid/busbar panel).
- **Engineering Stand-Ins**: Where NVIDIA has not published millimeter-exact internal PCB Gerber coordinates (such as exact VRM choke layouts, fiber tray clip geometry, and BMC board routing), plausible data-center mechanical layouts are used while faithfully preserving all published subsystem counts, physical proportions, port densities, and signal/thermal topologies.
