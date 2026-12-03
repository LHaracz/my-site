export type Domain = "staffing" | "inventory" | "pricing" | "channels";

export const RUNS = 10_000;

export type Row = Record<string, number | string>;

export interface DagNode {
  id: string;
  plain: string;
  repeat: "once" | "daily" | "weekly" | "result";
  draw?: { type: "normal"; mean: number | string; sd: number };
  basedOn?: number;
  option?: string;
  compute?: string;
}

export interface CapstoneProbe {
  probeId: string;
  type: "capstone-decision";
  domain: Domain;
  yours: boolean;
  scenario: {
    narrative: string;
    params: Record<string, number | string>;
    decisionRule: string;
  };
  history: Row[];
  candidates: { id: string; label: string }[];
  limit: {
    atLeast: number;
    maxChance: number;
    plain: string;
  };
  dag: { nodes: DagNode[]; edges: [string, string][] };
}

export interface Outcome {
  typical: number;
  low: number;
  high: number;
  chanceShort: number;
}

export interface CapstoneAnswer {
  action: string;
  outcomes: Record<string, Outcome>;
  chanceActionBeatsOther: number;
  reasoning: string;
}

export function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normal(rand: () => number, center: number, spread: number): number {
  let u = 0;
  while (u === 0) u = rand();
  return center + spread * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

export function node(probe: CapstoneProbe, id: string): DagNode {
  const n = probe.dag.nodes.find((x) => x.id === id);
  if (!n) throw new Error(`the recipe has no node "${id}"`);
  return n;
}

export function draw(probe: CapstoneProbe, rand: () => number, id: string, center?: number): number {
  const n = node(probe, id);
  if (!n.draw) throw new Error(`node "${id}" is a result, not a draw`);
  const m = typeof n.draw.mean === "number" ? n.draw.mean : center;
  if (m === undefined) {
    throw new Error(`node "${id}" is centered on "${n.draw.mean}": pass the value you drew for it`);
  }
  return normal(rand, m, n.draw.sd);
}

function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function summarize(results: number[], atLeast: number): Outcome {
  const sorted = [...results].sort((a, b) => a - b);
  return {
    typical: quantile(sorted, 0.5),
    low: quantile(sorted, 0.05),
    high: quantile(sorted, 0.95),
    chanceShort: results.filter((x) => x < atLeast).length / results.length,
  };
}