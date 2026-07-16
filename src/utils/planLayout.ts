import type { PlanItem } from "./agentFlow";

export interface PlanLayer {
  level: number;
  items: PlanItem[];
}

/**
 * 按 dependsOn 最大深度将步骤分层；同层可并行展示。
 * 环或缺失前置时该步归入 level 0。
 */
export function computePlanLayers(items: PlanItem[]): PlanLayer[] {
  if (!items?.length) return [];

  const byId = new Map(items.map((it) => [it.id, it]));
  const depthCache = new Map<number, number>();
  const visiting = new Set<number>();

  function depth(id: number): number {
    if (depthCache.has(id)) return depthCache.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);

    const item = byId.get(id);
    const deps = (item?.dependsOn ?? []).filter((d) => d > 0 && byId.has(d));
    let d = 0;
    if (deps.length > 0) {
      d = Math.max(...deps.map((depId) => depth(depId) + 1));
    }

    visiting.delete(id);
    depthCache.set(id, d);
    return d;
  }

  const buckets = new Map<number, PlanItem[]>();
  for (const it of items) {
    const lv = depth(it.id);
    if (!buckets.has(lv)) buckets.set(lv, []);
    buckets.get(lv)!.push(it);
  }

  return [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([level, layerItems]) => ({
      level,
      items: [...layerItems].sort((a, b) => a.id - b.id),
    }));
}

/** 稳定序号：按分层、层内 id 排序，供「步骤 N」展示。 */
export function buildStepOrdinalMap(items: PlanItem[]): Map<number, number> {
  const map = new Map<number, number>();
  let ordinal = 1;
  for (const layer of computePlanLayers(items)) {
    for (const it of layer.items) {
      map.set(it.id, ordinal++);
    }
  }
  return map;
}

export function stepOrdinal(
  ordinalMap: Map<number, number>,
  stepId: number
): number | undefined {
  return ordinalMap.get(stepId);
}
