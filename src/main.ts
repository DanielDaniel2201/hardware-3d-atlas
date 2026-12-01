import './styles/main.css';
import { AtlasEngine } from './engine/AtlasEngine';
import { TourController } from './engine/TourController';
import { DEVICE_REGISTRY, getDeviceById } from './devices/registry';
import type { DeviceDefinition } from './engine/types';

// DOM References — Viewport & Unified Right Detail Card
const viewportEl = document.getElementById('viewport-container') as HTMLElement;
const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement;
const calloutSvg = document.getElementById('callout-svg') as unknown as SVGSVGElement;
const calloutCard = document.getElementById('callout-card') as HTMLDivElement;

// DOM References — Region 1: Top-Left Minimal Header
const btnBackDevice = document.getElementById('btn-back-device') as HTMLButtonElement;
const headerDivider = document.getElementById('header-divider') as HTMLDivElement;
const headerTitle = document.getElementById('header-title') as HTMLHeadingElement;
const deviceSelect = document.getElementById('device-select') as HTMLSelectElement;
const headerContextTag = document.getElementById('header-context-tag') as HTMLSpanElement;

// DOM References — Region 2: Bottom Single-Row Capsule Dock & Popovers
const bottomDock = document.getElementById('bottom-dock') as HTMLElement;
const dockExplorer = document.getElementById('dock-explorer') as HTMLDivElement;
const dockTour = document.getElementById('dock-tour') as HTMLDivElement;

const btnTourStart = document.getElementById('btn-tour-start') as HTMLButtonElement;
const tourStartLabel = document.getElementById('tour-start-label') as HTMLSpanElement;
const tourTotalPill = document.getElementById('tour-total-pill') as HTMLSpanElement;
const sepAfterTour = document.getElementById('sep-after-tour') as HTMLDivElement;

const explodeSlider = document.getElementById('explode-slider') as HTMLInputElement;
const explodeValue = document.getElementById('explode-value') as HTMLSpanElement;
const tickDots = Array.from(document.querySelectorAll<HTMLButtonElement>('.tick-dot[data-explode]'));

const btnFlowsMaster = document.getElementById('btn-flows-master') as HTMLButtonElement;
const btnFlowsMenu = document.getElementById('btn-flows-menu') as HTMLButtonElement;
const popoverFlows = document.getElementById('popover-flows') as HTMLDivElement;
const btnToggleAllFlows = document.getElementById('btn-toggle-all-flows') as HTMLButtonElement;
const flowTogglesEl = document.getElementById('flow-toggles') as HTMLDivElement;
const layerTogglesEl = document.getElementById('layer-toggles') as HTMLDivElement;

const btnPartsMenu = document.getElementById('btn-parts-menu') as HTMLButtonElement;
const popoverParts = document.getElementById('popover-parts') as HTMLDivElement;
const partsSectionTitle = document.getElementById('parts-section-title') as HTMLHeadingElement;
const partCountEl = document.getElementById('part-count') as HTMLSpanElement;
const partsListEl = document.getElementById('parts-list') as HTMLDivElement;

const btnResetView = document.getElementById('btn-reset-view') as HTMLButtonElement;

// Guided Tour Stepper DOM
const tourInlineTitle = document.getElementById('tour-inline-title') as HTMLSpanElement;
const tourStepCounter = document.getElementById('tour-step-counter') as HTMLSpanElement;
const btnTourPrev = document.getElementById('btn-tour-prev') as HTMLButtonElement;
const btnTourNext = document.getElementById('btn-tour-next') as HTMLButtonElement;
const tourNextLabel = document.getElementById('tour-next-label') as HTMLSpanElement;
const btnTourClose = document.getElementById('btn-tour-close') as HTMLButtonElement;
const tourDotsEl = document.getElementById('tour-dots') as HTMLDivElement;

// Corner Help DOM
const helpCorner = document.getElementById('help-corner') as HTMLDivElement;
const btnHelpToggle = document.getElementById('btn-help-toggle') as HTMLButtonElement;

// App State
let activeDevice: DeviceDefinition = DEVICE_REGISTRY[0];
let lastDeviceId: string = DEVICE_REGISTRY[0].id;
const activeLayerState = new Map<string, boolean>();
const manualFlows = new Set<string>();
let lastActiveFlows = new Set<string>();
let pinnedPartId: string | null = null;
let openPopover: 'flows' | 'parts' | null = null;

// Initialize 3D Engine
const engine = new AtlasEngine(canvas, viewportEl, calloutSvg, calloutCard, {
  onPinPart: (partId) => {
    pinnedPartId = partId;
    syncPartListActive();
  },
  onDeepDive: (targetId) => {
    closePopovers();
    const target = getDeviceById(targetId);
    if ((activeDevice.kind ?? 'device') === 'device') {
      lastDeviceId = activeDevice.id;
    }
    mountDevice(target);
  },
  onIsolatePart: (partId) => {
    closePopovers();
    if (tour.isActive) tour.stop();
    if (engine.isolatePart(partId)) {
      syncHeaderUI();
      syncDockVisibility();
    }
  },
  onCloseTour: () => {
    tour.stop();
  },
  onPartClickDuringTour: (partId) => {
    tour.stop();
    engine.pinPart(partId);
  },
});

// Initialize Guided Tour
const tour = new TourController({
  onApplyStep: (step, index, total) => {
    closePopovers();
    syncDockVisibility();

    tourStepCounter.textContent = `${index + 1} / ${total}`;
    btnTourPrev.disabled = index === 0;
    tourNextLabel.textContent = index + 1 === total ? '完成' : '下一步';

    tourDotsEl.querySelectorAll('.tour-dot').forEach((el, i) => {
      el.classList.toggle('active', i === index);
    });

    // Apply 3D state
    setExplodeUI(Math.round(step.explode * 100));
    for (const [lid, vis] of Object.entries(step.layers)) {
      activeLayerState.set(lid, vis);
      engine.setLayerVisible(lid, vis);
    }
    syncLayerButtonsUI();

    engine.tracer.setTourFlows(step.activeFlows);
    engine.showTourStep(step, index, total);
    engine.flyTo(step.cameraPosition, step.cameraTarget, 950);
  },
  onExit: () => {
    engine.tracer.setTourFlows(null);
    engine.tracer.setManualFlows(manualFlows);
    engine.clearTourDisplay();
    syncDockVisibility();
  },
});

// ============================================================================
// UI Synchronization Helpers
// ============================================================================

function closePopovers(): void {
  openPopover = null;
  popoverFlows.classList.add('hidden');
  popoverParts.classList.add('hidden');
  btnFlowsMenu.classList.remove('open');
  btnFlowsMenu.setAttribute('aria-expanded', 'false');
  btnPartsMenu.classList.remove('open');
  btnPartsMenu.setAttribute('aria-expanded', 'false');
}

function togglePopover(target: 'flows' | 'parts'): void {
  helpCorner.classList.remove('open');
  if (openPopover === target) {
    closePopovers();
    return;
  }
  closePopovers();
  openPopover = target;

  if (target === 'flows') {
    popoverFlows.classList.remove('hidden');
    btnFlowsMenu.classList.add('open');
    btnFlowsMenu.setAttribute('aria-expanded', 'true');
  } else {
    popoverParts.classList.remove('hidden');
    btnPartsMenu.classList.add('open');
    btnPartsMenu.setAttribute('aria-expanded', 'true');
  }
}

function syncHeaderUI(): void {
  const isolatedId = engine.isolatedPart;
  const isComponentScene = (activeDevice.kind ?? 'device') === 'component';
  const isDrilledDown = isolatedId !== null || isComponentScene;

  btnBackDevice.classList.toggle('hidden', !isDrilledDown);
  headerDivider.classList.toggle('hidden', !isDrilledDown);

  if (isolatedId) {
    const meta = engine.getPartMeta(isolatedId);
    headerTitle.textContent = meta?.shortName ?? isolatedId;
    headerTitle.classList.remove('hidden');
    deviceSelect.classList.add('hidden');
    headerContextTag.textContent = '独立组件';
    headerContextTag.classList.remove('hidden');
    return;
  }

  if (isComponentScene) {
    headerTitle.textContent = activeDevice.name;
    headerTitle.classList.remove('hidden');
    deviceSelect.classList.add('hidden');
    headerContextTag.textContent = activeDevice.contextTag ?? '组件对比';
    headerContextTag.classList.remove('hidden');
    return;
  }

  // Whole-device mode
  headerContextTag.classList.add('hidden');
  if (DEVICE_REGISTRY.length > 1) {
    headerTitle.classList.add('hidden');
    deviceSelect.classList.remove('hidden');
    deviceSelect.value = activeDevice.id;
  } else {
    headerTitle.textContent = activeDevice.name;
    headerTitle.classList.remove('hidden');
    deviceSelect.classList.add('hidden');
  }
}

function syncDockVisibility(): void {
  const inTour = tour.isActive;
  const isIsolated = engine.isolatedPart !== null;
  const hasTour = activeDevice.tourSteps.length > 0 && !isIsolated;

  dockExplorer.classList.toggle('hidden', inTour);
  dockTour.classList.toggle('hidden', !inTour);

  btnTourStart.classList.toggle('hidden', !hasTour);
  sepAfterTour.classList.toggle('hidden', !hasTour);
  btnPartsMenu.classList.toggle('hidden', isIsolated);
}

function setExplodeUI(percent: number): void {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  explodeSlider.value = String(clamped);
  explodeSlider.style.setProperty('--slider-pct', `${clamped}%`);
  explodeValue.textContent = `${clamped}%`;
  engine.setExplode(clamped / 100);

  tickDots.forEach((dot) => {
    const target = Number(dot.dataset.explode);
    dot.classList.toggle('active', clamped >= target && (target !== 0 || clamped === 0));
  });
}

function syncLayerButtonsUI(): void {
  layerTogglesEl.querySelectorAll<HTMLButtonElement>('.layer-toggle').forEach((btn) => {
    const id = btn.dataset.layerId!;
    btn.classList.toggle('active', activeLayerState.get(id) ?? false);
  });
}

function syncFlowButtonsUI(): void {
  const visibleFlows = activeDevice.flows.filter((f) => !f.hiddenInManual);
  const anyActive = manualFlows.size > 0;
  btnFlowsMaster.classList.toggle('active', anyActive);
  btnToggleAllFlows.textContent =
    manualFlows.size === visibleFlows.length ? '全部关闭' : '全部开启';

  flowTogglesEl.querySelectorAll<HTMLButtonElement>('.flow-item').forEach((btn) => {
    const id = btn.dataset.flowId!;
    btn.classList.toggle('active', manualFlows.has(id));
  });
}

function syncPartListActive(): void {
  partsListEl.querySelectorAll<HTMLButtonElement>('.part-row').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.partId === pinnedPartId);
  });
}

function returnToWholeDevice(): void {
  closePopovers();
  if (tour.isActive) tour.stop();

  if (engine.isolatedPart !== null) {
    engine.exitIsolation(true);
    syncHeaderUI();
    syncDockVisibility();
    return;
  }

  if ((activeDevice.kind ?? 'device') === 'component') {
    mountDevice(getDeviceById(lastDeviceId));
  }
}

// ============================================================================
// Device / Component Mounting
// ============================================================================

function populateDeviceDropdown(): void {
  deviceSelect.innerHTML = '';
  for (const entry of DEVICE_REGISTRY) {
    const opt = document.createElement('option');
    opt.value = entry.id;
    opt.textContent = entry.name;
    deviceSelect.appendChild(opt);
  }
}

function mountDevice(device: DeviceDefinition): void {
  closePopovers();
  tour.stop();
  activeDevice = device;
  if ((device.kind ?? 'device') === 'device') {
    lastDeviceId = device.id;
  }
  pinnedPartId = null;
  engine.loadDevice(device);

  partsSectionTitle.textContent = device.partsSectionTitle ?? '核心子系统';
  const tLabel = device.tourLabel ?? '架构导览';
  tourStartLabel.textContent = tLabel;
  tourInlineTitle.textContent = tLabel;
  tourTotalPill.textContent = `1/${device.tourSteps.length}`;

  // Reset explode
  setExplodeUI(0);

  // Reset default active flows
  manualFlows.clear();
  const visibleFlows = device.flows.filter((f) => !f.hiddenInManual);
  const initialFlows = device.defaultActiveFlows ?? visibleFlows.slice(0, 2).map((f) => f.id);
  for (const fid of initialFlows) {
    manualFlows.add(fid);
  }
  lastActiveFlows = new Set(manualFlows);

  // Build structural layer toggles inside upward popover
  activeLayerState.clear();
  layerTogglesEl.innerHTML = '';
  for (const layer of device.layers) {
    activeLayerState.set(layer.id, layer.defaultVisible);
    const btn = document.createElement('button');
    btn.className = `layer-toggle ${layer.defaultVisible ? 'active' : ''}`;
    btn.dataset.layerId = layer.id;
    btn.innerHTML = `<span>${layer.label}</span><span class="indicator"></span>`;
    btn.addEventListener('click', () => {
      if (tour.isActive) tour.stop();
      const next = !(activeLayerState.get(layer.id) ?? false);
      activeLayerState.set(layer.id, next);
      engine.setLayerVisible(layer.id, next);
      syncLayerButtonsUI();
    });
    layerTogglesEl.appendChild(btn);
  }

  // Build granular flow toggles inside upward popover (concise, no verbose hint text)
  flowTogglesEl.innerHTML = '';
  for (const flow of visibleFlows) {
    const btn = document.createElement('button');
    btn.className = `flow-item ${manualFlows.has(flow.id) ? 'active' : ''}`;
    btn.dataset.flowId = flow.id;
    btn.style.setProperty('--flow-color', flow.color);
    btn.title = flow.description;
    btn.innerHTML = `
      <span class="flow-item-left">
        <span class="flow-swatch"></span>
        <span class="flow-name">${flow.name}</span>
      </span>
      <span class="flow-state-dot"></span>
    `;
    btn.addEventListener('click', () => {
      if (tour.isActive) tour.stop();
      if (manualFlows.has(flow.id)) {
        manualFlows.delete(flow.id);
      } else {
        manualFlows.add(flow.id);
      }
      if (manualFlows.size > 0) {
        lastActiveFlows = new Set(manualFlows);
      }
      engine.tracer.setManualFlows(manualFlows);
      syncFlowButtonsUI();
    });
    flowTogglesEl.appendChild(btn);
  }
  engine.tracer.setManualFlows(manualFlows);
  syncFlowButtonsUI();

  // Build Parts Catalog (merges old Subsystem Index + Camera Presets)
  partsListEl.innerHTML = '';
  partCountEl.textContent = String(device.parts.length);
  for (const part of device.parts) {
    const btn = document.createElement('button');
    btn.className = 'part-row';
    btn.dataset.partId = part.id;
    const diveBadge =
      part.deepDive && (device.kind ?? 'device') === 'device'
        ? `<span class="part-dive-tag">${part.deepDive.badge ?? '对比'}</span>`
        : '';
    btn.innerHTML = `
      <span class="part-row-main">
        <span class="part-dot" style="background:${part.accentColor}"></span>
        <span class="part-row-name">${part.shortName}</span>
      </span>
      ${diveBadge}
    `;
    btn.addEventListener('click', () => {
      if (tour.isActive) tour.stop();
      closePopovers();
      engine.focusPart(part.id);
    });
    partsListEl.appendChild(btn);
  }

  // Tour setup
  tour.setSteps(device.tourSteps);
  tourDotsEl.innerHTML = '';
  device.tourSteps.forEach((step, idx) => {
    const dot = document.createElement('button');
    dot.className = 'tour-dot';
    dot.title = `${idx + 1}. ${step.title}`;
    dot.addEventListener('click', () => tour.goTo(idx));
    tourDotsEl.appendChild(dot);
  });

  syncHeaderUI();
  syncDockVisibility();

  // Auto-launch progressive step-by-step tour when configured (e.g., Switch ASIC lesson)
  if (device.autoStartTour && device.tourSteps.length > 0) {
    tour.start();
  }
}

// ============================================================================
// Event Bindings
// ============================================================================

btnBackDevice.addEventListener('click', returnToWholeDevice);

deviceSelect.addEventListener('change', () => {
  mountDevice(getDeviceById(deviceSelect.value));
});

// Explode slider with magnetic snap at 50%
explodeSlider.addEventListener('input', () => {
  if (tour.isActive) tour.stop();
  let val = Number(explodeSlider.value);
  if (Math.abs(val - 50) <= 3) {
    val = 50;
  }
  setExplodeUI(val);
});

tickDots.forEach((dot) => {
  dot.addEventListener('click', () => {
    if (tour.isActive) tour.stop();
    setExplodeUI(Number(dot.dataset.explode));
  });
});

// Master one-click flow toggle
btnFlowsMaster.addEventListener('click', () => {
  if (tour.isActive) tour.stop();
  if (manualFlows.size > 0) {
    lastActiveFlows = new Set(manualFlows);
    manualFlows.clear();
  } else {
    const restore =
      lastActiveFlows.size > 0
        ? lastActiveFlows
        : new Set(activeDevice.defaultActiveFlows ?? activeDevice.flows.map((f) => f.id));
    for (const fid of restore) {
      manualFlows.add(fid);
    }
  }
  engine.tracer.setManualFlows(manualFlows);
  syncFlowButtonsUI();
});

btnFlowsMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  togglePopover('flows');
});

btnPartsMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  togglePopover('parts');
});

btnToggleAllFlows.addEventListener('click', () => {
  if (tour.isActive) tour.stop();
  const visibleFlows = activeDevice.flows.filter((f) => !f.hiddenInManual);
  if (manualFlows.size === visibleFlows.length) {
    manualFlows.clear();
  } else {
    visibleFlows.forEach((f) => manualFlows.add(f.id));
    lastActiveFlows = new Set(manualFlows);
  }
  engine.tracer.setManualFlows(manualFlows);
  syncFlowButtonsUI();
});

btnResetView.addEventListener('click', () => {
  if (tour.isActive) tour.stop();
  closePopovers();
  engine.resetView();
});

// Guided Tour Controls
btnTourStart.addEventListener('click', () => {
  closePopovers();
  tour.start();
});
btnTourPrev.addEventListener('click', () => tour.prev());
btnTourNext.addEventListener('click', () => tour.next());
btnTourClose.addEventListener('click', () => tour.stop());

// Corner Help Toggle
btnHelpToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  closePopovers();
  helpCorner.classList.toggle('open');
});

// Click outside popovers / help closes them cleanly
document.addEventListener('pointerdown', (e) => {
  const target = e.target as Node;
  if (openPopover && !bottomDock.contains(target)) {
    closePopovers();
  }
  if (helpCorner.classList.contains('open') && !helpCorner.contains(target)) {
    helpCorner.classList.remove('open');
  }
});

// Unified Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

  if (e.key === 'Escape') {
    if (openPopover) {
      closePopovers();
      return;
    }
    if (helpCorner.classList.contains('open')) {
      helpCorner.classList.remove('open');
      return;
    }
    if (tour.isActive) {
      tour.stop();
      return;
    }
    if (engine.pinnedPart !== null) {
      engine.pinPart(null);
      return;
    }
    if (engine.isolatedPart !== null || (activeDevice.kind ?? 'device') === 'component') {
      returnToWholeDevice();
    }
  } else if (e.key.toLowerCase() === 'r') {
    if (tour.isActive) tour.stop();
    engine.resetView();
  } else if (e.key === 'ArrowRight' && tour.isActive) {
    e.preventDefault();
    tour.next();
  } else if (e.key === 'ArrowLeft' && tour.isActive) {
    e.preventDefault();
    tour.prev();
  }
});

// Boot First Device
populateDeviceDropdown();
mountDevice(DEVICE_REGISTRY[0]);
