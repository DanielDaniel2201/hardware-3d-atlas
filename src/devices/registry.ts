import type { AtlasViewKind, DeviceDefinition } from '../engine/types';
import { NVIDIA_QUANTUM_X_Q3450 } from './nvidia-quantum-x-q3450';
import { FIBER_INTERFACES_COMPONENT } from '../components/fiber-interfaces';
import { SWITCH_ASIC_COMPONENT } from '../components/switch-asic';

export const DEVICE_REGISTRY: DeviceDefinition[] = [
  NVIDIA_QUANTUM_X_Q3450,
];

export const COMPONENT_REGISTRY: DeviceDefinition[] = [
  FIBER_INTERFACES_COMPONENT,
  SWITCH_ASIC_COMPONENT,
];

export const ALL_ENTRIES: DeviceDefinition[] = [
  ...DEVICE_REGISTRY,
  ...COMPONENT_REGISTRY,
];

export function getRegistryByKind(kind: AtlasViewKind): DeviceDefinition[] {
  return kind === 'component' ? COMPONENT_REGISTRY : DEVICE_REGISTRY;
}

export function getDeviceById(id: string): DeviceDefinition {
  return ALL_ENTRIES.find((d) => d.id === id) ?? DEVICE_REGISTRY[0];
}
