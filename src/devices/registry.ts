import type { DeviceDefinition } from '../engine/types';
import { NVIDIA_QUANTUM_X_Q3450 } from './nvidia-quantum-x-q3450';

export const DEVICE_REGISTRY: DeviceDefinition[] = [
  NVIDIA_QUANTUM_X_Q3450,
];

export function getDeviceById(id: string): DeviceDefinition {
  return DEVICE_REGISTRY.find((d) => d.id === id) ?? DEVICE_REGISTRY[0];
}
