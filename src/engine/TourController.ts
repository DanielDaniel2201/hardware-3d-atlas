import type { TourStep } from './types';

export interface TourCallbacks {
  onApplyStep: (step: TourStep, index: number, total: number) => void;
  onExit: () => void;
}

export class TourController {
  private steps: TourStep[] = [];
  private activeIndex = -1;
  private callbacks: TourCallbacks;

  constructor(callbacks: TourCallbacks) {
    this.callbacks = callbacks;
  }

  setSteps(steps: TourStep[]): void {
    this.steps = steps;
    this.activeIndex = -1;
  }

  get isActive(): boolean {
    return this.activeIndex >= 0;
  }

  get currentIndex(): number {
    return this.activeIndex;
  }

  get totalSteps(): number {
    return this.steps.length;
  }

  start(): void {
    if (this.steps.length === 0) return;
    this.goTo(0);
  }

  next(): void {
    if (!this.isActive) return;
    if (this.activeIndex + 1 < this.steps.length) {
      this.goTo(this.activeIndex + 1);
    } else {
      this.stop();
    }
  }

  prev(): void {
    if (!this.isActive) return;
    if (this.activeIndex > 0) {
      this.goTo(this.activeIndex - 1);
    }
  }

  goTo(index: number): void {
    if (index < 0 || index >= this.steps.length) return;
    this.activeIndex = index;
    this.callbacks.onApplyStep(this.steps[index], index, this.steps.length);
  }

  stop(): void {
    if (!this.isActive) return;
    this.activeIndex = -1;
    this.callbacks.onExit();
  }
}
