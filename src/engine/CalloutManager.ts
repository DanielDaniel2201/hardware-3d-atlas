import * as THREE from 'three';
import type { FlowCategory, PartMetadata, TourStep } from './types';

export interface CalloutPartOptions {
  canIsolate?: boolean;
}

export interface CalloutHandlers {
  onUnpin?: () => void;
  onDeepDive?: (targetId: string) => void;
  onIsolate?: (partId: string) => void;
  onCloseTour?: () => void;
}

export class CalloutManager {
  private svgEl: SVGSVGElement;
  private cardEl: HTMLDivElement;
  private viewportEl: HTMLElement;
  private lineEl: SVGPolylineElement;
  private dotEl: SVGCircleElement;
  private ringEl: SVGCircleElement;

  private activeAnchor: THREE.Object3D | null = null;
  private isVisible = false;
  private flowMap = new Map<string, FlowCategory>();
  private handlers: CalloutHandlers;

  private projVec = new THREE.Vector3();

  constructor(
    viewportEl: HTMLElement,
    svgEl: SVGSVGElement,
    cardEl: HTMLDivElement,
    handlers: CalloutHandlers = {}
  ) {
    this.viewportEl = viewportEl;
    this.svgEl = svgEl;
    this.cardEl = cardEl;
    this.handlers = handlers;

    const ns = 'http://www.w3.org/2000/svg';
    this.lineEl = document.createElementNS(ns, 'polyline');
    this.lineEl.setAttribute('fill', 'none');
    this.lineEl.setAttribute('stroke-width', '1.5');
    this.lineEl.setAttribute('stroke-linecap', 'round');
    this.lineEl.setAttribute('stroke-linejoin', 'round');
    this.lineEl.setAttribute('stroke-opacity', '0.78');
    this.lineEl.style.display = 'none';

    this.ringEl = document.createElementNS(ns, 'circle');
    this.ringEl.setAttribute('r', '7');
    this.ringEl.setAttribute('fill', 'none');
    this.ringEl.setAttribute('stroke-width', '1.5');
    this.ringEl.setAttribute('stroke-opacity', '0.7');
    this.ringEl.style.display = 'none';

    this.dotEl = document.createElementNS(ns, 'circle');
    this.dotEl.setAttribute('r', '3.2');
    this.dotEl.style.display = 'none';

    this.svgEl.appendChild(this.lineEl);
    this.svgEl.appendChild(this.ringEl);
    this.svgEl.appendChild(this.dotEl);
  }

  setFlowCategories(flows: FlowCategory[]): void {
    this.flowMap.clear();
    for (const f of flows) {
      this.flowMap.set(f.id, f);
    }
  }

  hide(): void {
    this.activeAnchor = null;
    this.isVisible = false;
    this.cardEl.classList.add('hidden');
    this.cardEl.classList.remove('pinned', 'mode-tour');
    this.hideLeader();
  }

  private hideLeader(): void {
    this.lineEl.style.display = 'none';
    this.dotEl.style.display = 'none';
    this.ringEl.style.display = 'none';
  }

  private setLeaderColor(color: string): void {
    this.lineEl.setAttribute('stroke', color);
    this.ringEl.setAttribute('stroke', color);
    this.dotEl.setAttribute('fill', color);
  }

  showPart(
    part: PartMetadata | null,
    anchor: THREE.Object3D | null,
    pinned: boolean,
    options: CalloutPartOptions = {}
  ): void {
    if (!part) {
      this.hide();
      return;
    }

    this.activeAnchor = anchor;
    this.isVisible = true;

    const specsHtml = part.specs
      .map(
        (s) =>
          `<div class="callout-spec"><span class="spec-k">${s.label}</span><span class="spec-v">${s.value}</span></div>`
      )
      .join('');

    const flowsHtml = part.connectedFlows
      .map((fid) => {
        const f = this.flowMap.get(fid);
        if (!f) return '';
        return `<span class="flow-tag" style="--tag-color:${f.color}"><i class="dot"></i>${f.shortName}</span>`;
      })
      .join('');

    let actionHtml = '';
    if (part.deepDive) {
      actionHtml = `
        <button class="callout-deep-dive" data-action="deep-dive" data-target-id="${part.deepDive.targetId}">
          <span>${part.deepDive.label}</span>
          <span class="arrow">→</span>
        </button>`;
    } else if (options.canIsolate) {
      actionHtml = `
        <button class="callout-deep-dive" data-action="isolate" data-part-id="${part.id}">
          <span>独立查看组件</span>
          <span class="arrow">→</span>
        </button>`;
    }

    this.cardEl.style.setProperty('--accent', part.accentColor);
    this.cardEl.innerHTML = `
      <div class="callout-head">
        <div class="callout-title-wrap">
          <span class="callout-cat">${part.category.toUpperCase()}</span>
          <h4>${part.name}</h4>
          <p class="callout-tagline">${part.tagline}</p>
        </div>
        ${
          pinned
            ? `<button class="callout-close-btn" title="关闭 (Esc)" aria-label="关闭卡片">×</button>`
            : `<span class="callout-hover-tip">点击固定</span>`
        }
      </div>
      <p class="callout-desc">${part.description}</p>
      <div class="callout-specs">${specsHtml}</div>
      ${flowsHtml ? `<div class="callout-flows">${flowsHtml}</div>` : ''}
      ${actionHtml}
    `;

    const closeBtn = this.cardEl.querySelector('.callout-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handlers.onUnpin?.();
      });
    }

    const actionBtn = this.cardEl.querySelector<HTMLButtonElement>('.callout-deep-dive');
    if (actionBtn) {
      actionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (actionBtn.dataset.action === 'deep-dive' && actionBtn.dataset.targetId) {
          this.handlers.onDeepDive?.(actionBtn.dataset.targetId);
        } else if (actionBtn.dataset.action === 'isolate' && actionBtn.dataset.partId) {
          this.handlers.onIsolate?.(actionBtn.dataset.partId);
        }
      });
    }

    this.cardEl.classList.remove('hidden', 'mode-tour');
    this.cardEl.classList.toggle('pinned', pinned);
    this.setLeaderColor(part.accentColor);

    if (!anchor) {
      this.hideLeader();
    }
  }

  showTourStep(
    step: TourStep,
    index: number,
    total: number,
    anchor: THREE.Object3D | null,
    tourLabel = '架构导览'
  ): void {
    this.activeAnchor = anchor;
    this.isVisible = true;

    const metricsHtml = step.metrics
      .map((m) => `<span class="tour-metric-chip">${m}</span>`)
      .join('');

    this.cardEl.style.setProperty('--accent', '#76b900');
    this.cardEl.innerHTML = `
      <div class="callout-head">
        <div class="callout-title-wrap">
          <span class="tour-card-badge">${tourLabel} · ${index + 1} / ${total}</span>
          <h4>${step.title}</h4>
        </div>
        <button class="callout-close-btn" title="退出导览 (Esc)" aria-label="退出导览">×</button>
      </div>
      <p class="callout-desc">${step.body}</p>
      ${metricsHtml ? `<div class="tour-metrics">${metricsHtml}</div>` : ''}
    `;

    const closeBtn = this.cardEl.querySelector('.callout-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handlers.onCloseTour?.();
      });
    }

    this.cardEl.classList.remove('hidden');
    this.cardEl.classList.add('pinned', 'mode-tour');
    this.setLeaderColor('#76b900');

    if (!anchor) {
      this.hideLeader();
    }
  }

  update(camera: THREE.PerspectiveCamera): void {
    if (!this.isVisible || !this.activeAnchor) {
      this.hideLeader();
      return;
    }

    const vpRect = this.viewportEl.getBoundingClientRect();
    const cardRect = this.cardEl.getBoundingClientRect();
    const w = vpRect.width;
    const h = vpRect.height;

    this.activeAnchor.getWorldPosition(this.projVec);
    this.projVec.project(camera);

    // Hide leader line if behind camera or out of bounds
    if (this.projVec.z > 1) {
      this.hideLeader();
      return;
    }

    const ax = (this.projVec.x * 0.5 + 0.5) * w;
    const ay = (-this.projVec.y * 0.5 + 0.5) * h;

    const cardLeft = cardRect.left - vpRect.left;
    const cardTop = cardRect.top - vpRect.top;

    // Avoid tangled line when anchor is behind/overlapping the right card or off-screen
    if (ax > cardLeft - 14 || ax < -40 || ay < -40 || ay > h + 40) {
      this.hideLeader();
      return;
    }

    const connectX = cardLeft;
    const connectY = cardTop + Math.min(42, Math.max(24, cardRect.height * 0.18));
    const elbowX = Math.max(ax + 28, Math.min(connectX - 24, (ax + connectX) * 0.65));

    this.lineEl.setAttribute('points', `${ax},${ay} ${elbowX},${connectY} ${connectX},${connectY}`);
    this.dotEl.setAttribute('cx', `${ax}`);
    this.dotEl.setAttribute('cy', `${ay}`);
    this.ringEl.setAttribute('cx', `${ax}`);
    this.ringEl.setAttribute('cy', `${ay}`);

    this.lineEl.style.display = 'block';
    this.dotEl.style.display = 'block';
    this.ringEl.style.display = 'block';
  }
}
