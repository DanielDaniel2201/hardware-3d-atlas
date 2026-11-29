import * as THREE from 'three';
import type { FlowCategory, FlowControlPoint, FlowRoute } from './types';

export function buildExplodedCurve(
  points: FlowControlPoint[],
  explodeFactor: number
): THREE.CatmullRomCurve3 {
  const pts = points.map((p) => {
    const ex = p.explode ?? [0, 0, 0];
    return new THREE.Vector3(
      p.pos[0] + ex[0] * explodeFactor,
      p.pos[1] + ex[1] * explodeFactor,
      p.pos[2] + ex[2] * explodeFactor
    );
  });
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.25);
}

interface ActiveRouteVisual {
  route: FlowRoute;
  category: FlowCategory;
  group: THREE.Group;
  tubeMesh: THREE.Mesh;
  pulses: Array<{ mesh: THREE.Mesh; phase: number }>;
  curve: THREE.CatmullRomCurve3;
  lastExplode: number;
}

export class SignalTracer {
  readonly group = new THREE.Group();
  private visuals: ActiveRouteVisual[] = [];
  private categoryMap = new Map<string, FlowCategory>();
  private manualActiveFlows = new Set<string>();
  private hoverActivePartId: string | null = null;
  private pinnedPartId: string | null = null;
  private isolatedPartId: string | null = null;
  private tourFlows: Set<string> | null = null;
  private currentExplode = 0;

  private pulseGeo = new THREE.SphereGeometry(1, 12, 12);

  constructor() {
    this.group.name = 'SignalTracerGroup';
  }

  load(categories: FlowCategory[], routes: FlowRoute[]): void {
    this.clear();
    this.currentExplode = 0;
    this.hoverActivePartId = null;
    this.pinnedPartId = null;
    this.isolatedPartId = null;
    this.tourFlows = null;
    for (const c of categories) {
      this.categoryMap.set(c.id, c);
    }

    for (const route of routes) {
      const category = this.categoryMap.get(route.flowId);
      if (!category) continue;

      const routeGroup = new THREE.Group();
      const curve = this.buildCurve(route, 0);
      const radius = route.radius ?? 0.018;
      const segs = route.tubularSegments ?? 36;
      const baseColorHex = route.colorOverride ?? category.color;

      const tubeGeo = new THREE.TubeGeometry(curve, segs, radius, 6, false);
      const color = new THREE.Color(baseColorHex);
      const tubeMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: route.tubeOpacity ?? 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.renderOrder = 10;
      routeGroup.add(tubeMesh);

      const pulseCount = route.pulseCount ?? 3;
      const pulses: Array<{ mesh: THREE.Mesh; phase: number }> = [];
      for (let i = 0; i < pulseCount; i++) {
        const pulseMat = new THREE.MeshBasicMaterial({
          color: route.gradientEnd && category.secondaryColor
            ? new THREE.Color(baseColorHex)
            : new THREE.Color(baseColorHex).lerp(new THREE.Color(0xffffff), 0.35),
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const mesh = new THREE.Mesh(this.pulseGeo, pulseMat);
        const s = route.pulseRadius ?? radius * 2.15;
        mesh.scale.set(s, s, s);
        mesh.renderOrder = 11;
        routeGroup.add(mesh);
        pulses.push({ mesh, phase: i / pulseCount });
      }

      routeGroup.visible = false;
      this.group.add(routeGroup);

      this.visuals.push({
        route,
        category,
        group: routeGroup,
        tubeMesh,
        pulses,
        curve,
        lastExplode: 0,
      });
    }
  }

  private buildCurve(route: FlowRoute, explodeFactor: number): THREE.CatmullRomCurve3 {
    return buildExplodedCurve(route.points, explodeFactor);
  }

  setManualFlows(flowIds: Set<string>): void {
    this.manualActiveFlows = new Set(flowIds);
    this.refreshVisibility();
  }

  setHoverPart(partId: string | null): void {
    this.hoverActivePartId = partId;
    this.refreshVisibility();
  }

  setPinnedPart(partId: string | null): void {
    this.pinnedPartId = partId;
    this.refreshVisibility();
  }

  setIsolatedPart(partId: string | null): void {
    this.isolatedPartId = partId;
    this.refreshVisibility();
  }

  setTourFlows(flowIds: string[] | null): void {
    this.tourFlows = flowIds ? new Set(flowIds) : null;
    this.refreshVisibility();
  }

  setExplodeFactor(explodeFactor: number): void {
    this.currentExplode = explodeFactor;
  }

  private refreshVisibility(): void {
    const focusPart = this.hoverActivePartId ?? this.pinnedPartId;

    let anyIsolatedManual = false;
    if (this.isolatedPartId !== null && this.manualActiveFlows.size > 0) {
      for (const rv of this.visuals) {
        if (
          rv.route.partIds.includes(this.isolatedPartId) &&
          this.manualActiveFlows.has(rv.route.flowId)
        ) {
          anyIsolatedManual = true;
          break;
        }
      }
    }

    for (const v of this.visuals) {
      let visible = false;
      if (this.tourFlows !== null) {
        visible = this.tourFlows.has(v.route.flowId);
      } else if (this.isolatedPartId !== null) {
        const belongsToIsolated = v.route.partIds.includes(this.isolatedPartId);
        if (belongsToIsolated) {
          visible = anyIsolatedManual
            ? this.manualActiveFlows.has(v.route.flowId)
            : this.manualActiveFlows.size > 0;
        }
      } else {
        const manualOn = this.manualActiveFlows.has(v.route.flowId);
        const partOn = focusPart !== null && v.route.partIds.includes(focusPart);
        visible = manualOn || partOn;
      }
      v.group.visible = visible;
    }
  }

  update(elapsed: number): void {
    const tmpPos = new THREE.Vector3();
    const startCol = new THREE.Color();
    const endCol = new THREE.Color();

    for (const v of this.visuals) {
      if (!v.group.visible) continue;

      // Rebuild tube geometry smoothly when explode changes
      if (Math.abs(v.lastExplode - this.currentExplode) > 0.0004) {
        v.curve = this.buildCurve(v.route, this.currentExplode);
        const radius = v.route.radius ?? 0.018;
        const segs = v.route.tubularSegments ?? 36;
        const newGeo = new THREE.TubeGeometry(v.curve, segs, radius, 6, false);
        v.tubeMesh.geometry.dispose();
        v.tubeMesh.geometry = newGeo;
        v.lastExplode = this.currentExplode;
      }

      const speed = v.category.speed;
      startCol.set(v.route.colorOverride ?? v.category.color);
      endCol.set(v.category.secondaryColor ?? v.route.colorOverride ?? v.category.color);

      for (const p of v.pulses) {
        const t = (elapsed * speed + p.phase) % 1;
        v.curve.getPointAt(t, tmpPos);
        p.mesh.position.copy(tmpPos);

        if (v.route.gradientEnd && v.category.secondaryColor) {
          const mat = p.mesh.material as THREE.MeshBasicMaterial;
          mat.color.copy(startCol).lerp(endCol, t).lerp(new THREE.Color(0xffffff), 0.25);
        }
      }
    }
  }

  clear(): void {
    for (const v of this.visuals) {
      v.tubeMesh.geometry.dispose();
      (v.tubeMesh.material as THREE.Material).dispose();
      for (const p of v.pulses) {
        (p.mesh.material as THREE.Material).dispose();
      }
      this.group.remove(v.group);
    }
    this.visuals = [];
    this.categoryMap.clear();
  }
}
