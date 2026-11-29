import * as THREE from 'three';
import type { FlowCategory, PartMetadata } from './types';

export class CalloutManager {
  private svgEl: SVGSVGElement;
  private cardEl: HTMLDivElement;
  private viewportEl: HTMLElement;
  private lineEl: SVGPolylineElement;
  private dotEl: SVGCircleElement;
  private ringEl: SVGCircleElement;

  private activePart: PartMetadata | null = null;
  private activeAnchor: THREE.Object3D | null = null;
  private isPinned = false;
  private flowMap = new Map<string, FlowCategory>();
  private onUnpinCallback?: () => void;
  private onDeepDiveCallback?: (targetId: string) => void;

  private projVec = new THREE.Vector3();

  constructor(
    viewportEl: HTMLElement,
    svgEl: SVGSVGElement,
    cardEl: HTMLDivElement,
    onUnpin?: () => void,
    onDeepDive?: (targetId: string) => void
  ) {
    this.viewportEl = viewportEl;
    this.svgEl = svgEl;
    this.cardEl = cardEl;
    this.onUnpinCallback = onUnpin;
    this.onDeepDiveCallback = onDeepDive;

    const ns = 'http://www.w3.org/2000/svg';
    this.lineEl = document.createElementNS(ns, 'polyline');
    this.lineEl.setAttribute('fill', 'none');
    this.lineEl.setAttribute('stroke-width', '1.75');
    this.lineEl.setAttribute('stroke-linecap', 'round');
    this.lineEl.setAttribute('stroke-linejoin', 'round');
    this.lineEl.style.display = 'none';

    this.ringEl = document.createElementNS(ns, 'circle');
    this.ringEl.setAttribute('r', '7');
    this.ringEl.setAttribute('fill', 'none');
    this.ringEl.setAttribute('stroke-width', '1.5');
    this.ringEl.style.display = 'none';

    this.dotEl = document.createElementNS(ns, 'circle');
    this.dotEl.setAttribute('r', '3.5');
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

  show(part: PartMetadata | null, anchor: THREE.Object3D | null, pinned: boolean): void {
    this.activePart = part;
    this.activeAnchor = anchor;
    this.isPinned = pinned;

    if (!part || !anchor) {
      this.cardEl.classList.add('hidden');
      this.lineEl.style.display = 'none';
      this.dotEl.style.display = 'none';
      this.ringEl.style.display = 'none';
      return;
    }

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

    const deepDiveHtml = part.deepDive
      ? `<button class="callout-deep-dive" data-target-id="${part.deepDive.targetId}">
          <span>${part.deepDive.label}</span>
          <span class="arrow">→</span>
        </button>`
      : '';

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
            ? `<button class="callout-pin-btn" title="取消固定 (Esc)">已固定 ×</button>`
            : `<span class="callout-hover-tip">点击固定</span>`
        }
      </div>
      <p class="callout-desc">${part.description}</p>
      <div class="callout-specs">${specsHtml}</div>
      ${flowsHtml ? `<div class="callout-flows">${flowsHtml}</div>` : ''}
      ${deepDiveHtml}
    `;

    const unpinBtn = this.cardEl.querySelector('.callout-pin-btn');
    if (unpinBtn) {
      unpinBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onUnpinCallback?.();
      });
    }

    const deepDiveBtn = this.cardEl.querySelector<HTMLButtonElement>('.callout-deep-dive');
    if (deepDiveBtn && part.deepDive) {
      const targetId = part.deepDive.targetId;
      deepDiveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.onDeepDiveCallback?.(targetId);
      });
    }

    this.cardEl.classList.remove('hidden');
    this.cardEl.classList.toggle('pinned', pinned);
    this.lineEl.setAttribute('stroke', part.accentColor);
    this.ringEl.setAttribute('stroke', part.accentColor);
    this.dotEl.setAttribute('fill', part.accentColor);
  }

  update(camera: THREE.PerspectiveCamera): void {
    if (!this.activePart || !this.activeAnchor) return;

    const rect = this.viewportEl.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    this.activeAnchor.getWorldPosition(this.projVec);
    this.projVec.project(camera);

    // Hide if behind camera
    if (this.projVec.z > 1) {
      this.lineEl.style.display = 'none';
      this.dotEl.style.display = 'none';
      this.ringEl.style.display = 'none';
      return;
    }

    const ax = (this.projVec.x * 0.5 + 0.5) * w;
    const ay = (-this.projVec.y * 0.5 + 0.5) * h;

    // Position card cleanly on the right side (non-obstructive, clamped inside viewport)
    const cardW = 310;
    const cardH = this.cardEl.offsetHeight || 220;
    const marginRight = 22;
    const topBarOffset = 76;
    const bottomDockOffset = 104;

    const cardLeft = Math.max(330, w - cardW - marginRight);
    let cardTop = Math.min(
      Math.max(topBarOffset, ay - cardH * 0.35),
      Math.max(topBarOffset, h - cardH - bottomDockOffset)
    );

    this.cardEl.style.left = `${cardLeft}px`;
    this.cardEl.style.top = `${cardTop}px`;

    // Crisp angled leader line from 3D anchor -> elbow -> left edge of card
    const connectX = cardLeft;
    const connectY = cardTop + 36;
    const elbowX = Math.max(ax + 34, Math.min(connectX - 28, (ax + connectX) * 0.62));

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
