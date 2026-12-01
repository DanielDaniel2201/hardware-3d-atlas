import * as THREE from 'three';
import type { MaterialLibrary } from './Materials';

export type AtlasViewKind = 'device' | 'component';

export type PartCategory =
  | 'silicon'
  | 'optics'
  | 'laser'
  | 'cooling'
  | 'power'
  | 'chassis'
  | 'management'
  | 'copper'
  | 'fiber'
  | 'pipeline'
  | 'memory'
  | 'fabric'
  | 'package';

export interface PartSpec {
  label: string;
  value: string;
}

export interface PartDeepDive {
  targetId: string;
  label: string;
  badge?: string;
}

export interface PartMetadata {
  id: string;
  name: string;
  shortName: string;
  category: PartCategory;
  tagline: string;
  description: string;
  specs: PartSpec[];
  connectedFlows: string[];
  accentColor: string;
  focusOffset?: [number, number, number];
  deepDive?: PartDeepDive;
}

export interface FlowCategory {
  id: string;
  name: string;
  shortName: string;
  color: string;
  secondaryColor?: string;
  description: string;
  speed: number;
  hiddenInManual?: boolean;
}

export interface FlowControlPoint {
  pos: [number, number, number];
  explode?: [number, number, number];
}

export interface FlowRoute {
  id: string;
  flowId: string;
  points: FlowControlPoint[];
  radius?: number;
  pulseRadius?: number;
  pulseCount?: number;
  tubularSegments?: number;
  tubeOpacity?: number;
  colorOverride?: string;
  partIds: string[];
  gradientEnd?: boolean;
}

export interface LayerControl {
  id: string;
  label: string;
  defaultVisible: boolean;
  isXRay?: boolean;
}

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface TourStep {
  id: string;
  title: string;
  body: string;
  metrics: string[];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  explode: number; // 0..1
  layers: Record<string, boolean>;
  activeFlows: string[];
  highlightPartIds: string[];
}

export interface ExplodableEntry {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeDelta: THREE.Vector3;
}

export interface DeviceBuildResult {
  root: THREE.Group;
  partObjects: Map<string, THREE.Object3D[]>;
  partAnchors: Map<string, THREE.Object3D>;
  layers: Map<string, THREE.Object3D[]>;
  xrayTargets: THREE.Mesh[];
  explodables: ExplodableEntry[];
  flowRoutes: FlowRoute[];
  updateDynamic?: (elapsed: number, explodeFactor: number) => void;
  onTourStep?: (stepIndex: number | null) => void;
}

export interface DeviceDefinition {
  id: string;
  kind?: AtlasViewKind;
  contextTag?: string;
  autoStartTour?: boolean;
  tourLabel?: string;
  name: string;
  subtitle: string;
  specPills: string[];
  parts: PartMetadata[];
  flows: FlowCategory[];
  defaultActiveFlows?: string[];
  explodeSectionTitle?: string;
  partsSectionTitle?: string;
  floorExplodeDrop?: number;
  layers: LayerControl[];
  cameraPresets: CameraPreset[];
  defaultCamera: {
    position: [number, number, number];
    target: [number, number, number];
  };
  tourSteps: TourStep[];
  build: (materials: MaterialLibrary) => DeviceBuildResult;
}
