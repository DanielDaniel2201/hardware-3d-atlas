import * as THREE from 'three';
import type { MaterialLibrary } from '../../engine/Materials';
import type {
  DeviceBuildResult,
  DeviceDefinition,
  ExplodableEntry,
} from '../../engine/types';
import { createSwitchBuildMaterials } from './materials';
import { buildRelayStage } from './buildRelayStage';
import { buildMosfetStage } from './buildMosfetStage';
import {
  buildBufferStage,
  buildCrossbarStage,
  buildPipelineAndTcamStages,
  EX_BUFFER,
  EX_CROSSBAR,
  EX_CTRL_SHARP,
  EX_EGRESS,
  EX_IHS,
  EX_METAL,
  EX_PIPELINE,
  EX_SERDES_IN,
  EX_SUBSTRATE,
  EX_TCAM,
} from './buildFabricStages';
import {
  buildControlAndSharpStage,
  buildPackageAndDeckStages,
  buildSerdesIoStages,
} from './buildSystemStages';
import { createPacketSimulator } from './packetSimulator';
import {
  SWITCH_ASIC_FLOWS,
  SWITCH_ASIC_LAYERS,
  SWITCH_ASIC_PARTS,
  SWITCH_ASIC_PRESETS,
  SWITCH_ASIC_TOUR,
} from './metadata';

interface RevealStage {
  pivot: THREE.Group;
  target: number; // 0 = hidden, 1 = visible
  current: number;
  dropHeight: number;
}

export const SWITCH_ASIC_COMPONENT: DeviceDefinition = {
  id: 'switch-asic-architecture',
  kind: 'component',
  contextTag: '从零金属元件搭建 3D 交换机',
  autoStartTour: true,
  tourLabel: '从零搭建',
  name: '交换机芯片 (Switch ASIC) — 从金属开关到 115.2T',
  subtitle:
    '不依赖抽象黑盒：从一根铜排、电磁继电器与纳米级 MOSFET 出发，亲手拼出 4×4 铜母排交叉矩阵、TCAM 查表、共享缓存与 4nm 封装芯片',
  specPills: [
    '电磁继电器 → MOSFET',
    '4×4 铜母排 Crossbar',
    'TCAM 1 周期并行查表',
    'Shared SRAM + SHARP v4',
  ],
  parts: SWITCH_ASIC_PARTS,
  flows: SWITCH_ASIC_FLOWS,
  defaultActiveFlows: ['fast-path-unicast', 'lookup-query', 'sharp-in-network'],
  explodeSectionTitle: '芯片分层拆解',
  partsSectionTitle: 'ASIC 核心模块',
  floorExplodeDrop: 0.42,
  layers: SWITCH_ASIC_LAYERS,
  cameraPresets: SWITCH_ASIC_PRESETS,
  defaultCamera: {
    position: [0.6, 5.8, 7.6],
    target: [0.1, 0.25, -0.05],
  },
  tourSteps: SWITCH_ASIC_TOUR,

  build(baseMaterials: MaterialLibrary): DeviceBuildResult {
    const root = new THREE.Group();
    root.name = 'SwitchAsicMetalToSiliconRoot';

    const mats = createSwitchBuildMaterials(baseMaterials);
    const explodables: ExplodableEntry[] = [];
    const revealStages: RevealStage[] = [];

    const registerReveal = (
      pivot: THREE.Group,
      dropHeight: number,
      initiallyVisible: boolean
    ): RevealStage => {
      const stage: RevealStage = {
        pivot,
        target: initiallyVisible ? 1 : 0,
        current: initiallyVisible ? 1 : 0,
        dropHeight,
      };
      pivot.visible = initiallyVisible;
      revealStages.push(stage);
      return stage;
    };

    const registerExplodable = (
      object: THREE.Object3D,
      delta: [number, number, number]
    ): void => {
      explodables.push({
        object,
        basePos: object.position.clone(),
        explodeDelta: new THREE.Vector3(...delta),
      });
    };

    // 1. Primitive Stages (Step 1: Metal Relay, Step 2: Solid-State MOSFET)
    const relayStage = buildRelayStage(mats);
    const relayReveal = registerReveal(relayStage.pivot, 0.35, false);
    root.add(relayStage.outer);

    const mosfetStage = buildMosfetStage(mats);
    const mosfetReveal = registerReveal(mosfetStage.pivot, 0.35, false);
    root.add(mosfetStage.outer);

    // 2. Core Metal & Silicon Switch Stages (Steps 3–8)
    const crossbar = buildCrossbarStage(mats);
    const crossbarReveal = registerReveal(crossbar.pivot, 0.55, true);
    registerExplodable(crossbar.group, EX_CROSSBAR);
    root.add(crossbar.group);

    const pipeTcam = buildPipelineAndTcamStages(mats);
    const pipelineReveal = registerReveal(pipeTcam.pipelinePivot, 0.5, true);
    const tcamReveal = registerReveal(pipeTcam.tcamPivot, 0.52, true);
    registerExplodable(pipeTcam.pipelineGroup, EX_PIPELINE);
    registerExplodable(pipeTcam.tcamGroup, EX_TCAM);
    root.add(pipeTcam.pipelineGroup, pipeTcam.tcamGroup);

    const buffer = buildBufferStage(mats);
    const bufferReveal = registerReveal(buffer.pivot, 0.48, true);
    registerExplodable(buffer.group, EX_BUFFER);
    root.add(buffer.group);

    const serdes = buildSerdesIoStages(mats);
    const rxReveal = registerReveal(serdes.rxPivot, 0.45, true);
    const egressReveal = registerReveal(serdes.egressPivot, 0.45, true);
    registerExplodable(serdes.rxGroup, EX_SERDES_IN);
    registerExplodable(serdes.egressGroup, EX_EGRESS);
    root.add(serdes.rxGroup, serdes.egressGroup);

    const ctrlSharp = buildControlAndSharpStage(mats);
    const ctrlSharpReveal = registerReveal(ctrlSharp.pivot, 0.52, true);
    registerExplodable(ctrlSharp.group, EX_CTRL_SHARP);
    root.add(ctrlSharp.group);

    const pkg = buildPackageAndDeckStages(mats);
    const substrateReveal = registerReveal(pkg.substratePivot, -0.35, true);
    const metalReveal = registerReveal(pkg.metalPivot, 0.65, true);
    const ihsReveal = registerReveal(pkg.ihsPivot, 0.85, true);
    registerExplodable(pkg.substrateGroup, EX_SUBSTRATE);
    registerExplodable(pkg.metalGroup, EX_METAL);
    registerExplodable(pkg.ihsGroup, EX_IHS);
    root.add(
      pkg.deckGroup,
      pkg.substrateGroup,
      pkg.metalGroup,
      pkg.ihsGroup,
      pkg.plaquesGroup
    );

    // 3. Synchronized 3D Physical Packet Flow Simulator
    const packetSim = createPacketSimulator({
      pipelineLeds: pipeTcam.pipelineLeds,
      tcamMatchMats: pipeTcam.tcamMatchMats,
      crosspointMats: crossbar.crosspointMats,
      queueBars: buffer.queueBars,
      arbiterLedMat: buffer.arbiterLedMat,
      clockLedMat: serdes.clockLedMat,
      sharpCoreMat: ctrlSharp.sharpCoreMat,
    });
    root.add(packetSim.group);

    // 4. Collect partObjects & partAnchors for Engine picking & leader lines
    const partObjects = new Map<string, THREE.Object3D[]>();
    root.traverse((obj) => {
      const pid = obj.userData.partId as string | undefined;
      if (!pid) return;
      const list = partObjects.get(pid);
      if (list) list.push(obj);
      else partObjects.set(pid, [obj]);
    });

    const partAnchors = new Map<string, THREE.Object3D>([
      ['serdes-ingress', serdes.rxAnchor],
      ['ingress-pipeline', pipeTcam.pipelineAnchor],
      ['lookup-tcam', pipeTcam.tcamAnchor],
      ['crossbar-fabric', crossbar.anchor],
      ['packet-buffer', buffer.anchor],
      ['egress-serdes', serdes.egressAnchor],
      ['control-sharp', ctrlSharp.anchor],
      ['asic-package', pkg.substrateAnchor],
    ]);

    const layers = new Map<string, THREE.Object3D[]>([
      ['ihs-lid', [pkg.ihsGroup]],
      ['metal-routing', [pkg.metalGroup]],
      ['stage-plaques', [pkg.plaquesGroup]],
    ]);

    // 5. Progressive 8-Step Assembly Visibility Controller
    let activeTourStep: number | null = null;

    const onTourStep = (stepIndex: number | null): void => {
      activeTourStep = stepIndex;
      if (stepIndex === null) {
        // Free exploration mode: full assembled switch ASIC, hide single-switch primitives
        relayReveal.target = 0;
        mosfetReveal.target = 0;
        crossbarReveal.target = 1;
        pipelineReveal.target = 1;
        tcamReveal.target = 1;
        bufferReveal.target = 1;
        rxReveal.target = 1;
        egressReveal.target = 1;
        ctrlSharpReveal.target = 1;
        substrateReveal.target = 1;
        metalReveal.target = 1;
        ihsReveal.target = 1;
        return;
      }

      // 0: Step 1 Relay, 1: Step 2 MOSFET, 2: Step 3 Crossbar, 3: Step 4 Pipeline+TCAM,
      // 4: Step 5 Buffer, 5: Step 6 SerDes, 6: Step 7 Ctrl+SHARP, 7: Step 8 Full Package
      relayReveal.target = stepIndex === 0 ? 1 : 0;
      mosfetReveal.target = stepIndex === 1 ? 1 : 0;
      crossbarReveal.target = stepIndex >= 2 ? 1 : 0;
      pipelineReveal.target = stepIndex >= 3 ? 1 : 0;
      tcamReveal.target = stepIndex >= 3 ? 1 : 0;
      bufferReveal.target = stepIndex >= 4 ? 1 : 0;
      rxReveal.target = stepIndex >= 5 ? 1 : 0;
      egressReveal.target = stepIndex >= 5 ? 1 : 0;
      ctrlSharpReveal.target = stepIndex >= 6 ? 1 : 0;
      substrateReveal.target = stepIndex >= 7 ? 1 : 0;
      metalReveal.target = stepIndex >= 7 ? 1 : 0;
      ihsReveal.target = stepIndex >= 7 ? 1 : 0;
    };

    const updateDynamic = (elapsed: number, explodeFactor: number): void => {
      // Smooth cubic ease-out pop-in / pop-out for all progressive assembly stages
      for (const st of revealStages) {
        const diff = st.target - st.current;
        if (Math.abs(diff) > 0.002) {
          st.current += diff * 0.14;
        } else {
          st.current = st.target;
        }
        const visible = st.current > 0.015;
        st.pivot.visible = visible;
        if (visible) {
          const eased = 1 - Math.pow(1 - st.current, 3);
          const s = Math.max(0.01, eased);
          st.pivot.scale.set(s, s, s);
          st.pivot.position.y = (1 - eased) * st.dropHeight;
        }
      }

      // Animate active primitive stages & synchronized 3D packet flow
      relayStage.update(elapsed, relayReveal.current > 0.05);
      mosfetStage.update(elapsed, mosfetReveal.current > 0.05);
      packetSim.update(elapsed, explodeFactor, activeTourStep);
    };

    return {
      root,
      partObjects,
      partAnchors,
      layers,
      xrayTargets: [pkg.ihsMesh],
      explodables,
      flowRoutes: packetSim.flowRoutes,
      onTourStep,
      updateDynamic,
    };
  },
};
