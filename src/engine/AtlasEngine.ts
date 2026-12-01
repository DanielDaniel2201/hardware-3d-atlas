import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MaterialLibrary } from './Materials';
import { SignalTracer } from './SignalTracer';
import { CalloutManager } from './CalloutManager';
import type { DeviceBuildResult, DeviceDefinition, PartMetadata, TourStep } from './types';

interface CameraTween {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  startTime: number;
  duration: number;
}

export interface EngineCallbacks {
  onHoverPart?: (partId: string | null) => void;
  onPinPart?: (partId: string | null) => void;
  onDeepDive?: (targetId: string) => void;
  onIsolatePart?: (partId: string) => void;
  onCloseTour?: () => void;
  onPartClickDuringTour?: (partId: string) => void;
}

export class AtlasEngine {
  private canvas: HTMLCanvasElement;
  private viewportEl: HTMLElement;
  private calloutCardEl: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private materials: MaterialLibrary;
  readonly tracer: SignalTracer;
  readonly callouts: CalloutManager;

  private device: DeviceDefinition | null = null;
  private buildResult: DeviceBuildResult | null = null;
  private partMetaMap = new Map<string, PartMetadata>();
  private pickableMeshes: THREE.Mesh[] = [];
  private originalMatMap = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private highlightMatMap = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private xrayMatMap = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();

  private hoveredPartId: string | null = null;
  private pinnedPartId: string | null = null;
  private isolatedPartId: string | null = null;
  private preIsolationVis = new Map<THREE.Object3D, boolean>();
  private preIsolationCamera: { pos: [number, number, number]; target: [number, number, number] } | null = null;

  private isTourMode = false;
  private tourHighlightIds = new Set<string>();
  private activeHighlightIds = new Set<string>();

  private targetExplode = 0;
  private currentExplode = 0;
  private isXRay = false;
  private cameraTween: CameraTween | null = null;
  private floorMesh: THREE.Mesh | null = null;
  private floorGrid: THREE.GridHelper | null = null;
  private readonly floorBaseY = -0.92;
  private readonly gridBaseY = -0.912;

  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private clock = new THREE.Clock();
  private rafId = 0;
  private callbacks: EngineCallbacks;

  constructor(
    canvas: HTMLCanvasElement,
    viewportEl: HTMLElement,
    calloutSvg: SVGSVGElement,
    calloutCard: HTMLDivElement,
    callbacks: EngineCallbacks = {}
  ) {
    this.canvas = canvas;
    this.viewportEl = viewportEl;
    this.calloutCardEl = calloutCard;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090c12);
    this.scene.fog = new THREE.FogExp2(0x090c12, 0.014);

    // Studio IBL environment via RoomEnvironment for realistic metallic reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 160);
    this.camera.position.set(7.5, 5.2, 8.8);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 42;
    this.controls.maxPolarAngle = Math.PI * 0.495;

    this.controls.addEventListener('start', () => {
      // Cancel active camera fly animation if user takes manual control
      this.cameraTween = null;
    });

    this.materials = new MaterialLibrary();
    this.tracer = new SignalTracer();
    this.scene.add(this.tracer.group);

    this.callouts = new CalloutManager(viewportEl, calloutSvg, calloutCard, {
      onUnpin: () => {
        this.pinPart(null);
      },
      onDeepDive: (targetId) => {
        this.callbacks.onDeepDive?.(targetId);
      },
      onIsolate: (partId) => {
        this.callbacks.onIsolatePart?.(partId);
      },
      onCloseTour: () => {
        this.callbacks.onCloseTour?.();
      },
    });

    this.setupStudioLighting();
    this.setupStudioFloor();
    this.bindEvents();
    this.handleResize();
    this.animate();
  }

  get isolatedPart(): string | null {
    return this.isolatedPartId;
  }

  get pinnedPart(): string | null {
    return this.pinnedPartId;
  }

  getPartMeta(partId: string): PartMetadata | undefined {
    return this.partMetaMap.get(partId);
  }

  private setupStudioLighting(): void {
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x111827, 0.55);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(10, 15, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 48;
    keyLight.shadow.camera.left = -15;
    keyLight.shadow.camera.right = 15;
    keyLight.shadow.camera.top = 15;
    keyLight.shadow.camera.bottom = -15;
    keyLight.shadow.bias = -0.0004;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.15);
    rimLight.position.set(-9, 6, -8);
    this.scene.add(rimLight);

    const accentLight = new THREE.PointLight(0x76b900, 1.4, 20, 1.6);
    accentLight.position.set(4.5, 3.2, 5.5);
    this.scene.add(accentLight);
  }

  private setupStudioFloor(): void {
    const floorGeo = new THREE.PlaneGeometry(80, 80);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      metalness: 0.25,
      roughness: 0.85,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = this.floorBaseY;
    floor.receiveShadow = true;
    this.floorMesh = floor;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(44, 44, 0x263449, 0x151d2a);
    grid.position.y = this.gridBaseY;
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.55;
    this.floorGrid = grid;
    this.scene.add(grid);
  }

  loadDevice(device: DeviceDefinition): void {
    if (this.buildResult) {
      this.scene.remove(this.buildResult.root);
    }

    this.device = device;
    this.partMetaMap.clear();
    for (const p of device.parts) {
      this.partMetaMap.set(p.id, p);
    }

    this.hoveredPartId = null;
    this.pinnedPartId = null;
    this.isolatedPartId = null;
    this.preIsolationVis.clear();
    this.preIsolationCamera = null;
    this.isTourMode = false;
    this.tourHighlightIds.clear();
    this.activeHighlightIds.clear();
    this.cameraTween = null;
    this.targetExplode = 0;
    this.currentExplode = 0;
    this.tracer.setExplodeFactor(0);
    if (this.floorMesh) this.floorMesh.position.y = this.floorBaseY;
    if (this.floorGrid) this.floorGrid.position.y = this.gridBaseY;
    this.isXRay = false;

    const result = device.build(this.materials);
    this.buildResult = result;
    this.scene.add(result.root);

    // Collect pickable meshes & record original materials
    this.pickableMeshes = [];
    result.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        this.originalMatMap.set(obj, obj.material);
        if (obj.userData.partId) {
          this.pickableMeshes.push(obj);
        }
      }
    });

    // Apply default layer visibility
    for (const layer of device.layers) {
      this.setLayerVisible(layer.id, layer.defaultVisible);
    }

    // Load flows and callout metadata
    this.tracer.load(device.flows, result.flowRoutes);
    this.callouts.setFlowCategories(device.flows);
    this.callouts.hide();

    // Position camera immediately at default angle
    const defCam = device.defaultCamera;
    this.camera.position.set(...defCam.position);
    this.controls.target.set(...defCam.target);
    this.controls.update();
  }

  setExplode(factor: number): void {
    this.targetExplode = THREE.MathUtils.clamp(factor, 0, 1);
  }

  setLayerVisible(layerId: string, visible: boolean): void {
    if (!this.device || !this.buildResult) return;

    const layerDef = this.device.layers.find((l) => l.id === layerId);
    if (layerDef?.isXRay) {
      this.isXRay = visible;
      this.applyXRayAndHighlights();
      return;
    }

    const objects = this.buildResult.layers.get(layerId);
    if (objects) {
      for (const obj of objects) {
        obj.visible = visible;
      }
    }
  }

  flyTo(position: [number, number, number], target: [number, number, number], duration = 850): void {
    this.cameraTween = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...position),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...target),
      startTime: performance.now(),
      duration,
    };
  }

  resetView(): void {
    if (!this.device) return;
    if (this.isolatedPartId) {
      this.frameIsolatedPart(this.isolatedPartId, 750);
      return;
    }
    this.pinPart(null);
    this.flyTo(this.device.defaultCamera.position, this.device.defaultCamera.target, 750);
  }

  focusPart(partId: string): void {
    if (!this.buildResult) return;
    this.pinPart(partId);
    const anchor = this.buildResult.partAnchors.get(partId);
    if (!anchor) return;
    const worldPos = new THREE.Vector3();
    anchor.getWorldPosition(worldPos);

    const meta = this.partMetaMap.get(partId);
    const offsetArr = meta?.focusOffset ?? [2.8, 2.2, worldPos.z < -1.8 ? -3.4 : 3.4];
    const offset = new THREE.Vector3(...offsetArr);
    const camPos = worldPos.clone().add(offset);
    this.flyTo([camPos.x, camPos.y, camPos.z], [worldPos.x, worldPos.y, worldPos.z], 820);
  }

  isolatePart(partId: string): boolean {
    if (!this.buildResult || !this.partMetaMap.has(partId)) return false;

    // Record visibility & camera before entering isolation
    if (!this.isolatedPartId) {
      this.preIsolationVis.clear();
      this.buildResult.root.traverse((obj) => {
        this.preIsolationVis.set(obj, obj.visible);
      });
      this.preIsolationCamera = {
        pos: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
        target: [this.controls.target.x, this.controls.target.y, this.controls.target.z],
      };
    } else {
      // Restore full tree before switching isolation target
      for (const [obj, vis] of this.preIsolationVis.entries()) {
        obj.visible = vis;
      }
    }

    this.isolatedPartId = partId;
    this.hoveredPartId = null;

    // Hide all meshes except those belonging to the isolated part
    const matchedMeshes: THREE.Mesh[] = [];
    this.buildResult.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const match = obj.userData.partId === partId;
        obj.visible = match;
        if (match) matchedMeshes.push(obj);
      }
    });

    // Ensure every ancestor group of matched meshes is visible (even if a layer was toggled off)
    for (const mesh of matchedMeshes) {
      let cur: THREE.Object3D | null = mesh.parent;
      while (cur) {
        cur.visible = true;
        cur = cur.parent;
      }
    }

    this.pinnedPartId = partId;
    this.tracer.setHoverPart(null);
    this.tracer.setIsolatedPart(partId);
    this.tracer.setPinnedPart(partId);
    this.refreshHighlights();
    this.updateCalloutDisplay();
    this.frameIsolatedPart(partId, 850);
    this.callbacks.onPinPart?.(partId);
    return true;
  }

  private frameIsolatedPart(partId: string, duration: number): void {
    if (!this.buildResult) return;
    const box = new THREE.Box3();
    this.buildResult.root.updateMatrixWorld(true);
    this.buildResult.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible && obj.userData.partId === partId) {
        box.expandByObject(obj);
      }
    });

    if (box.isEmpty()) return;

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const maxDim = Math.max(size.x, size.y, size.z, 0.8);
    const dist = Math.max(maxDim * 1.48, 2.5);
    const meta = this.partMetaMap.get(partId);
    const dir = meta?.focusOffset
      ? new THREE.Vector3(...meta.focusOffset).normalize()
      : new THREE.Vector3(0.62, 0.52, center.z < -1.8 ? -0.68 : 0.68).normalize();

    const camPos = center.clone().addScaledVector(dir, dist);
    // Keep camera comfortably above floor
    camPos.y = Math.max(camPos.y, center.y + 0.6);

    this.flyTo([camPos.x, camPos.y, camPos.z], [center.x, center.y, center.z], duration);
  }

  exitIsolation(restoreCamera = true): void {
    if (!this.isolatedPartId || !this.buildResult) return;

    for (const [obj, vis] of this.preIsolationVis.entries()) {
      obj.visible = vis;
    }
    this.preIsolationVis.clear();
    this.isolatedPartId = null;
    this.tracer.setIsolatedPart(null);

    this.refreshHighlights();
    this.updateCalloutDisplay();

    if (restoreCamera) {
      if (this.preIsolationCamera) {
        this.flyTo(this.preIsolationCamera.pos, this.preIsolationCamera.target, 780);
      } else if (this.device) {
        this.flyTo(this.device.defaultCamera.position, this.device.defaultCamera.target, 780);
      }
    }
    this.preIsolationCamera = null;
  }

  pinPart(partId: string | null): void {
    this.pinnedPartId = partId;
    this.tracer.setPinnedPart(partId);
    if (!this.isTourMode) {
      this.updateCalloutDisplay();
    }
    this.refreshHighlights();
    this.callbacks.onPinPart?.(partId);
  }

  showTourStep(step: TourStep, index: number, total: number): void {
    this.isTourMode = true;
    this.hoveredPartId = null;
    this.pinnedPartId = null;
    this.tracer.setHoverPart(null);
    this.tracer.setPinnedPart(null);
    this.buildResult?.onTourStep?.(index);
    this.setTourHighlights(step.highlightPartIds);

    const primaryPartId = step.highlightPartIds[0];
    const anchor = primaryPartId ? (this.buildResult?.partAnchors.get(primaryPartId) ?? null) : null;
    this.callouts.showTourStep(step, index, total, anchor, this.device?.tourLabel ?? '架构导览');
    this.callbacks.onPinPart?.(null);
  }

  clearTourDisplay(): void {
    this.isTourMode = false;
    this.buildResult?.onTourStep?.(null);
    this.setTourHighlights([]);
    this.updateCalloutDisplay();
  }

  setTourHighlights(partIds: string[]): void {
    this.tourHighlightIds = new Set(partIds);
    this.refreshHighlights();
  }

  private setHoverPart(partId: string | null): void {
    if (this.hoveredPartId === partId) return;
    this.hoveredPartId = partId;
    this.canvas.style.cursor = partId ? 'pointer' : 'grab';

    if (this.isTourMode) {
      // Do not hijack the right-side tour card on hover; clicking will exit tour & inspect
      this.callbacks.onHoverPart?.(partId);
      return;
    }

    this.tracer.setHoverPart(partId);
    this.updateCalloutDisplay();
    this.refreshHighlights();
    this.callbacks.onHoverPart?.(partId);
  }

  private updateCalloutDisplay(): void {
    if (this.isTourMode) return;

    const activeId = this.hoveredPartId ?? this.pinnedPartId;
    if (!activeId || !this.buildResult) {
      this.callouts.hide();
      return;
    }
    const meta = this.partMetaMap.get(activeId) ?? null;
    const anchor = this.buildResult.partAnchors.get(activeId) ?? null;
    const isPinned = this.pinnedPartId === activeId;
    const canIsolate =
      (this.device?.kind ?? 'device') === 'device' && this.isolatedPartId === null;
    this.callouts.showPart(meta, anchor, isPinned, { canIsolate });
  }

  private refreshHighlights(): void {
    const next = new Set<string>();
    if (this.hoveredPartId && !this.isTourMode) next.add(this.hoveredPartId);
    if (this.pinnedPartId) next.add(this.pinnedPartId);
    for (const tid of this.tourHighlightIds) next.add(tid);

    this.activeHighlightIds = next;
    this.applyXRayAndHighlights();
  }

  private getHighlightMaterial(mesh: THREE.Mesh, accentHex: string): THREE.Material | THREE.Material[] {
    const cached = this.highlightMatMap.get(mesh);
    if (cached) return cached;

    const orig = this.originalMatMap.get(mesh) ?? mesh.material;
    const accent = new THREE.Color(accentHex);

    const tint = (mat: THREE.Material): THREE.Material => {
      const cloned = mat.clone();
      if ('emissive' in cloned && cloned instanceof THREE.MeshStandardMaterial) {
        cloned.emissive = accent.clone();
        cloned.emissiveIntensity = 0.42;
      }
      return cloned;
    };

    const res = Array.isArray(orig) ? orig.map(tint) : tint(orig);
    this.highlightMatMap.set(mesh, res);
    return res;
  }

  private getXRayMaterial(mesh: THREE.Mesh): THREE.Material | THREE.Material[] {
    const cached = this.xrayMatMap.get(mesh);
    if (cached) return cached;

    const orig = this.originalMatMap.get(mesh) ?? mesh.material;
    const makeXRay = (mat: THREE.Material): THREE.Material => {
      const cloned = mat.clone();
      cloned.transparent = true;
      cloned.opacity = 0.16;
      cloned.depthWrite = false;
      return cloned;
    };

    const res = Array.isArray(orig) ? orig.map(makeXRay) : makeXRay(orig);
    this.xrayMatMap.set(mesh, res);
    return res;
  }

  private applyXRayAndHighlights(): void {
    if (!this.buildResult) return;

    const xraySet = new Set<THREE.Mesh>(this.buildResult.xrayTargets);

    this.buildResult.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const orig = this.originalMatMap.get(obj);
      if (!orig) return;

      const partId = obj.userData.partId as string | undefined;

      // In component isolation mode, keep crisp true PBR materials so fine details shine
      if (this.isolatedPartId !== null) {
        obj.material = orig;
        return;
      }

      const isHighlighted = partId !== undefined && this.activeHighlightIds.has(partId);

      if (isHighlighted) {
        const meta = this.partMetaMap.get(partId);
        obj.material = this.getHighlightMaterial(obj, meta?.accentColor ?? '#76b900');
      } else if (this.isXRay && xraySet.has(obj)) {
        obj.material = this.getXRayMaterial(obj);
      } else {
        obj.material = orig;
      }
    });
  }

  private pickPartAtEvent(ev: PointerEvent): string | null {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const visiblePickables = this.pickableMeshes.filter((m) => this.isObjectActuallyVisible(m));
    const hits = this.raycaster.intersectObjects(visiblePickables, false);
    if (hits.length === 0) return null;

    for (const hit of hits) {
      const pid = hit.object.userData.partId as string | undefined;
      if (pid) return pid;
    }
    return null;
  }

  private isObjectActuallyVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.buttons !== 0) return; // Don't raycast while orbiting
      const hitPart = this.pickPartAtEvent(e);
      this.setHoverPart(hitPart);
    });

    this.canvas.addEventListener('pointerleave', (e) => {
      const nextTarget = e.relatedTarget;
      if (nextTarget instanceof Node && this.calloutCardEl.contains(nextTarget)) {
        return; // Keep hover card open when user moves cursor onto card to click drill-down
      }
      this.setHoverPart(null);
    });

    this.calloutCardEl.addEventListener('pointerleave', (e) => {
      const nextTarget = e.relatedTarget;
      if (nextTarget === this.canvas) return;
      this.setHoverPart(null);
    });

    this.canvas.addEventListener('pointerup', (e) => {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist > 5) return; // Was a drag, not a click
      const hitPart = this.pickPartAtEvent(e);

      if (this.isTourMode) {
        if (hitPart) {
          this.callbacks.onPartClickDuringTour?.(hitPart);
        }
        return;
      }

      if (hitPart) {
        this.pinPart(this.pinnedPartId === hitPart ? null : hitPart);
      } else {
        this.pinPart(null);
      }
    });
  }

  private handleResize = (): void => {
    const rect = this.viewportEl.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    const elapsed = this.clock.getElapsedTime();

    // Smooth camera fly tween
    if (this.cameraTween) {
      const t = Math.min(1, (performance.now() - this.cameraTween.startTime) / this.cameraTween.duration);
      // Cubic ease-in-out
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(this.cameraTween.startPos, this.cameraTween.endPos, eased);
      this.controls.target.lerpVectors(this.cameraTween.startTarget, this.cameraTween.endTarget, eased);
      if (t >= 1) {
        this.cameraTween = null;
      }
    }

    // Smooth explode interpolation (snaps cleanly to exact target at rest)
    if (this.currentExplode !== this.targetExplode) {
      const diff = this.targetExplode - this.currentExplode;
      this.currentExplode = Math.abs(diff) < 0.0005 ? this.targetExplode : this.currentExplode + diff * 0.12;
      if (this.buildResult) {
        for (const item of this.buildResult.explodables) {
          item.object.position
            .copy(item.basePos)
            .addScaledVector(item.explodeDelta, this.currentExplode);
        }
      }
      // Smoothly lower studio floor so downward-exploding chassis bottom pan never clips
      const maxDrop = this.device?.floorExplodeDrop ?? 1.38;
      const floorDrop = maxDrop * this.currentExplode;
      if (this.floorMesh) this.floorMesh.position.y = this.floorBaseY - floorDrop;
      if (this.floorGrid) this.floorGrid.position.y = this.gridBaseY - floorDrop;
      this.tracer.setExplodeFactor(this.currentExplode);
    }

    this.buildResult?.updateDynamic?.(elapsed, this.currentExplode);
    this.tracer.update(elapsed);

    this.controls.update();
    this.callouts.update(this.camera);
    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
