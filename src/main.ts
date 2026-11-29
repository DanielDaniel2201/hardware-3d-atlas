import './styles/main.css';
import { AtlasEngine } from './engine/AtlasEngine';
import { TourController } from './engine/TourController';
import {
  DEVICE_REGISTRY,
  getDeviceById,
  getRegistryByKind,
} from './devices/registry';
import type { AtlasViewKind, DeviceDefinition } from './engine/types';

// DOM References
const viewportEl = document.getElementById('viewport-container') as HTMLElement;
const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement;
const calloutSvg = document.getElementById('callout-svg') as unknown as SVGSVGElement;
const calloutCard = document.getElementById('callout-card') as HTMLDivElement;

const modeTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.mode-tab[data-mode]'));
const deviceSelect = document.getElementById('device-select') as HTMLSelectElement;

const sidebar = document.getElementById('control-sidebar') as HTMLElement;
const btnToggleSidebar = document.getElementById('btn-toggle-sidebar') as HTMLButtonElement;
const btnResetView = document.getElementById('btn-reset-view') as HTMLButtonElement;

const explodeSectionTitle = document.getElementById('explode-section-title') as HTMLHeadingElement;
const partsSectionTitle = document.getElementById('parts-section-title') as HTMLHeadingElement;
const explodeSlider = document.getElementById('explode-slider') as HTMLInputElement;
const explodeValue = document.getElementById('explode-value') as HTMLSpanElement;
const explodeChips = Array.from(document.querySelectorAll<HTMLButtonElement>('.chip-btn[data-explode]'));

const layerTogglesEl = document.getElementById('layer-toggles') as HTMLDivElement;
const cameraPresetsEl = document.getElementById('camera-presets') as HTMLDivElement;
const flowTogglesEl = document.getElementById('flow-toggles') as HTMLDivElement;
const btnToggleAllFlows = document.getElementById('btn-toggle-all-flows') as HTMLButtonElement;
const partsListEl = document.getElementById('parts-list') as HTMLDivElement;
const partCountEl = document.getElementById('part-count') as HTMLSpanElement;

// Guided Tour DOM
const tourCaptionBox = document.getElementById('tour-caption-box') as HTMLDivElement;
const tourStepBadge = document.getElementById('tour-step-badge') as HTMLSpanElement;
const tourStepTitle = document.getElementById('tour-step-title') as HTMLHeadingElement;
const tourStepBody = document.getElementById('tour-step-body') as HTMLParagraphElement;
const tourStepMetrics = document.getElementById('tour-step-metrics') as HTMLDivElement;
const btnTourStart = document.getElementById('btn-tour-start') as HTMLButtonElement;
const btnTourClose = document.getElementById('btn-tour-close') as HTMLButtonElement;
const tourNav = document.getElementById('tour-nav') as HTMLDivElement;
const btnTourPrev = document.getElementById('btn-tour-prev') as HTMLButtonElement;
const btnTourNext = document.getElementById('btn-tour-next') as HTMLButtonElement;
const tourDotsEl = document.getElementById('tour-dots') as HTMLDivElement;

// App State
let activeMode: AtlasViewKind = 'device';
let activeDevice: DeviceDefinition = DEVICE_REGISTRY[0];
let lastDeviceId: string = DEVICE_REGISTRY[0].id;
const activeLayerState = new Map<string, boolean>();
const manualFlows = new Set<string>();
let pinnedPartId: string | null = null;

// Initialize 3D Engine
const engine = new AtlasEngine(canvas, viewportEl, calloutSvg, calloutCard, {
  onPinPart: (partId) => {
    pinnedPartId = partId;
    syncPartListActive();
  },
  onDeepDive: (targetId) => {
    const target = getDeviceById(targetId);
    if (activeMode === 'device') {
      lastDeviceId = activeDevice.id;
    }
    switchToEntry(target);
  },
});

// Initialize Guided Tour
const tour = new TourController({
  onApplyStep: (step, index, total) => {
    tourCaptionBox.classList.remove('hidden');
    btnTourStart.classList.add('hidden');
    tourNav.classList.remove('hidden');

    tourStepBadge.textContent = `STEP ${index + 1} / ${total}`;
    tourStepTitle.textContent = step.title;
    tourStepBody.textContent = step.body;
    tourStepMetrics.innerHTML = step.metrics
      .map((m) => `<span class="tour-metric-chip">${m}</span>`)
      .join('');

    btnTourPrev.disabled = index === 0;
    btnTourPrev.style.opacity = index === 0 ? '0.45' : '1';
    btnTourNext.textContent = index + 1 === total ? '完成导览 ✓' : '下一步 →';

    // Sync dots
    tourDotsEl.querySelectorAll('.tour-dot').forEach((el, i) => {
      el.classList.toggle('active', i === index);
    });

    // Apply 3D state
    engine.pinPart(null);
    setExplodeUI(Math.round(step.explode * 100));
    for (const [lid, vis] of Object.entries(step.layers)) {
      activeLayerState.set(lid, vis);
      engine.setLayerVisible(lid, vis);
    }
    syncLayerButtonsUI();

    engine.tracer.setTourFlows(step.activeFlows);
    engine.setTourHighlights(step.highlightPartIds);
    engine.flyTo(step.cameraPosition, step.cameraTarget, 950);
  },
  onExit: () => {
    tourCaptionBox.classList.add('hidden');
    btnTourStart.classList.remove('hidden');
    tourNav.classList.add('hidden');

    engine.tracer.setTourFlows(null);
    engine.setTourHighlights([]);
    engine.tracer.setManualFlows(manualFlows);
  },
});

function setExplodeUI(percent: number): void {
  explodeSlider.value = String(percent);
  explodeValue.textContent = `${percent}%`;
  engine.setExplode(percent / 100);
  explodeChips.forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.explode) === percent);
  });
}

function syncLayerButtonsUI(): void {
  layerTogglesEl.querySelectorAll<HTMLButtonElement>('.layer-toggle').forEach((btn) => {
    const id = btn.dataset.layerId!;
    btn.classList.toggle('active', activeLayerState.get(id) ?? false);
  });
}

function syncFlowButtonsUI(): void {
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

function populateEntryDropdown(kind: AtlasViewKind, selectedId: string): void {
  const list = getRegistryByKind(kind);
  deviceSelect.innerHTML = '';
  for (const entry of list) {
    const opt = document.createElement('option');
    opt.value = entry.id;
    opt.textContent = entry.name;
    deviceSelect.appendChild(opt);
  }
  deviceSelect.value = selectedId;
}

function syncModeTabsUI(): void {
  modeTabs.forEach((btn) => {
    const isAct = btn.dataset.mode === activeMode;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', String(isAct));
  });
}

function switchToEntry(entry: DeviceDefinition): void {
  activeMode = entry.kind ?? 'device';
  if (activeMode === 'device') {
    lastDeviceId = entry.id;
  }
  populateEntryDropdown(activeMode, entry.id);
  syncModeTabsUI();
  mountDevice(entry);
}

function mountDevice(device: DeviceDefinition): void {
  tour.stop();
  activeDevice = device;
  pinnedPartId = null;
  engine.loadDevice(device);

  // Dynamic sidebar section titles
  explodeSectionTitle.textContent = device.explodeSectionTitle ?? '结构拆解与图层';
  partsSectionTitle.textContent = device.partsSectionTitle ?? '核心子系统索引';

  // Reset explode
  setExplodeUI(0);

  // Reset default active flows for this entry
  manualFlows.clear();
  const initialFlows = device.defaultActiveFlows ?? device.flows.slice(0, 2).map((f) => f.id);
  for (const fid of initialFlows) {
    manualFlows.add(fid);
  }

  // Layers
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

  // Camera presets
  cameraPresetsEl.innerHTML = '';
  for (const preset of device.cameraPresets) {
    const btn = document.createElement('button');
    btn.className = 'preset-btn';
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      if (tour.isActive) tour.stop();
      engine.flyTo(preset.position, preset.target, 800);
    });
    cameraPresetsEl.appendChild(btn);
  }

  // Signal Flows
  flowTogglesEl.innerHTML = '';
  for (const flow of device.flows) {
    const btn = document.createElement('button');
    btn.className = `flow-item ${manualFlows.has(flow.id) ? 'active' : ''}`;
    btn.dataset.flowId = flow.id;
    btn.style.setProperty('--flow-color', flow.color);
    btn.innerHTML = `
      <span class="flow-swatch"></span>
      <span class="flow-info">
        <span class="flow-name">${flow.name}</span>
        <span class="flow-desc">${flow.description}</span>
      </span>
    `;
    btn.addEventListener('click', () => {
      if (tour.isActive) tour.stop();
      if (manualFlows.has(flow.id)) {
        manualFlows.delete(flow.id);
      } else {
        manualFlows.add(flow.id);
      }
      engine.tracer.setManualFlows(manualFlows);
      syncFlowButtonsUI();
    });
    flowTogglesEl.appendChild(btn);
  }
  engine.tracer.setManualFlows(manualFlows);

  // Parts Catalog
  partsListEl.innerHTML = '';
  partCountEl.textContent = String(device.parts.length);
  for (const part of device.parts) {
    const btn = document.createElement('button');
    btn.className = 'part-row';
    btn.dataset.partId = part.id;
    btn.innerHTML = `<span class="part-dot" style="background:${part.accentColor}"></span><span>${part.shortName}</span>`;
    btn.addEventListener('click', () => {
      if (tour.isActive) tour.stop();
      engine.focusPart(part.id);
    });
    partsListEl.appendChild(btn);
  }

  // Tour setup
  tour.setSteps(device.tourSteps);
  tourDotsEl.innerHTML = '';
  device.tourSteps.forEach((_, idx) => {
    const dot = document.createElement('button');
    dot.className = 'tour-dot';
    dot.title = `Step ${idx + 1}`;
    dot.addEventListener('click', () => tour.goTo(idx));
    tourDotsEl.appendChild(dot);
  });
}

// Mode Tabs Binding: 整机 / 组件
modeTabs.forEach((btn) => {
  btn.addEventListener('click', () => {
    const nextMode = btn.dataset.mode as AtlasViewKind;
    if (nextMode === activeMode) return;
    if (nextMode === 'device') {
      switchToEntry(getDeviceById(lastDeviceId));
      return;
    }
    const entries = getRegistryByKind(nextMode);
    if (entries.length > 0) {
      switchToEntry(entries[0]);
    }
  });
});

deviceSelect.addEventListener('change', () => {
  switchToEntry(getDeviceById(deviceSelect.value));
});

// Controls Binding
explodeSlider.addEventListener('input', () => {
  if (tour.isActive) tour.stop();
  setExplodeUI(Number(explodeSlider.value));
});

explodeChips.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (tour.isActive) tour.stop();
    setExplodeUI(Number(btn.dataset.explode));
  });
});

btnToggleAllFlows.addEventListener('click', () => {
  if (tour.isActive) tour.stop();
  if (manualFlows.size === activeDevice.flows.length) {
    manualFlows.clear();
  } else {
    activeDevice.flows.forEach((f) => manualFlows.add(f.id));
  }
  engine.tracer.setManualFlows(manualFlows);
  syncFlowButtonsUI();
});

btnResetView.addEventListener('click', () => {
  if (tour.isActive) tour.stop();
  engine.resetView();
});

btnToggleSidebar.addEventListener('click', () => {
  sidebar.classList.toggle('collapsed');
});

btnTourStart.addEventListener('click', () => tour.start());
btnTourPrev.addEventListener('click', () => tour.prev());
btnTourNext.addEventListener('click', () => tour.next());
btnTourClose.addEventListener('click', () => tour.stop());

// Boot First Device
switchToEntry(DEVICE_REGISTRY[0]);
