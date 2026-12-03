import { loadLatest } from "@/lib/capstone-store";
import { simulateAll } from "@/lib/capstone-simulate";
import type { CapstoneAnswer, CapstoneProbe, Outcome, Row } from "@/lib/capstone-helpers";

/**
 * Short names shown inside each recipe box — edit these freely.
 * Numbers 1–10 follow this layout order (not the raw id list).
 */
const RECIPE_SHORT_NAMES: Record<string, string> = {
  "avg-shop-1-with": "Shop 1 average with Patrick",
  "avg-shop-2-without": "Shop 2 average without Patrick",
  "avg-shop-1-without": "Shop 1 average without Patrick",
  "avg-shop-2-with": "Shop 2 average with Patrick",
  "cars-shop-1-with": "One day at Shop 1 with Patrick",
  "cars-shop-2-without": "One day at Shop 2 without Patrick",
  "cars-shop-1-without": "One day at Shop 1 without Patrick",
  "cars-shop-2-with": "One day at Shop 2 with Patrick",
  "total-shop-1": "Total if at Shop 1",
  "total-shop-2": "Total if at Shop 2",
};

/** Left → right in each row: once, daily, then results under their feeders. */
const RECIPE_LAYOUT_IDS = [
  "avg-shop-1-with",
  "avg-shop-2-without",
  "avg-shop-1-without",
  "avg-shop-2-with",
  "cars-shop-1-with",
  "cars-shop-2-without",
  "cars-shop-1-without",
  "cars-shop-2-with",
  "total-shop-1",
  "total-shop-2",
] as const;

export const metadata = { title: "Capstone — Patrick's shops" };
export const dynamic = "force-dynamic";

function fmtCars(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function fmtShare(p: number): string {
  return `${Math.round(p * 1000) / 10}%`;
}

function labelFor(probe: CapstoneProbe, id: string): string {
  return probe.candidates.find((c) => c.id === id)?.label ?? id;
}

/** Build shared histogram bins for every option on one scale. */
function histogram(
  series: { id: string; values: number[] }[],
  limit: number,
  binCount = 40
): { edges: number[]; counts: Record<string, number[]>; min: number; max: number } {
  const all = series.flatMap((s) => s.values);
  const min = Math.min(limit, ...all);
  const max = Math.max(limit, ...all);
  const width = (max - min) / binCount || 1;
  const edges = Array.from({ length: binCount + 1 }, (_, i) => min + i * width);
  const counts: Record<string, number[]> = {};
  for (const s of series) {
    const bins = Array.from({ length: binCount }, () => 0);
    for (const v of s.values) {
      let i = Math.floor((v - min) / width);
      if (i < 0) i = 0;
      if (i >= binCount) i = binCount - 1;
      bins[i] += 1;
    }
    counts[s.id] = bins;
  }
  return { edges, counts, min, max };
}

function OutcomeChart({
  probe,
  results,
}: {
  probe: CapstoneProbe;
  results: Record<string, number[]>;
}) {
  const series = probe.candidates.map((c) => ({ id: c.id, values: results[c.id] ?? [] }));
  const { edges, counts, min, max } = histogram(series, probe.limit.atLeast);
  const binCount = edges.length - 1;
  const peak = Math.max(1, ...Object.values(counts).flat());

  const W = 640;
  const panelH = 120;
  const gap = 18;
  const pad = { t: 20, r: 16, b: 36, l: 72 };
  const H = pad.t + probe.candidates.length * panelH + (probe.candidates.length - 1) * gap + pad.b;
  const innerW = W - pad.l - pad.r;
  const colors = ["var(--accent)", "#8a6d3b"];
  const x = (v: number) => pad.l + ((v - min) / (max - min || 1)) * innerW;
  const barW = innerW / binCount;
  const chartTop = pad.t;
  const chartBottom = pad.t + probe.candidates.length * panelH + (probe.candidates.length - 1) * gap;

  const ticks = 5;
  const tickVals = Array.from({ length: ticks }, (_, i) => min + ((max - min) * i) / (ticks - 1));

  return (
    <div data-capstone="outcome-chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Possible quarter totals for each shop">
        {tickVals.map((v) => (
          <text key={v} x={x(v)} y={H - 12} textAnchor="middle" fontSize={11} fill="var(--muted)">
            {fmtCars(v)}
          </text>
        ))}

        {probe.candidates.map((c, ci) => {
          const top = pad.t + ci * (panelH + gap);
          const bins = counts[c.id] ?? [];
          return (
            <g key={c.id}>
              <text
                x={pad.l - 12}
                y={top + panelH / 2}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={12}
                fill="var(--ink)"
              >
                {c.label}
              </text>
              <line
                x1={pad.l}
                x2={pad.l + innerW}
                y1={top + panelH}
                y2={top + panelH}
                stroke="var(--line)"
              />
              {bins.map((count, i) => {
                const h = (count / peak) * (panelH - 4);
                return (
                  <rect
                    key={`${c.id}-${i}`}
                    x={pad.l + i * barW}
                    y={top + panelH - h}
                    width={Math.max(1, barW - 0.5)}
                    height={h}
                    fill={colors[ci % colors.length]}
                    opacity={0.7}
                  />
                );
              })}
            </g>
          );
        })}

        <line
          x1={x(probe.limit.atLeast)}
          x2={x(probe.limit.atLeast)}
          y1={chartTop}
          y2={chartBottom}
          stroke="var(--ink)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
        <text
          x={x(probe.limit.atLeast) + 6}
          y={chartTop + 12}
          fontSize={11}
          fill="var(--ink)"
        >
          need {fmtCars(probe.limit.atLeast)}
        </text>
      </svg>
    </div>
  );
}

function HistoryChart({ history, unit }: { history: Row[]; unit: string }) {
  const shops = [1, 2] as const;
  const W = 640;
  const rowH = 110;
  const H = 36 + shops.length * rowH;
  const pad = { t: 28, r: 16, b: 24, l: 72 };
  const innerW = W - pad.l - pad.r;

  const byShop = shops.map((shop) =>
    history
      .map((row, index) => ({
        index,
        shop: Number(row.shop),
        patrick: Number(row.patrick),
        cars: Number(row.cars),
      }))
      .filter((r) => r.shop === shop)
  );
  const maxCars = Math.max(1, ...history.map((r) => Number(r.cars)));
  const maxLen = Math.max(1, ...byShop.map((rows) => rows.length));

  return (
    <div data-capstone="all-data-chart" data-points={history.length}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`Past days of ${unit} at each shop`}
      >
        {shops.map((shop, si) => {
          const rows = byShop[si];
          const top = pad.t + si * rowH;
          const y = (cars: number) => top + rowH - 28 - (cars / maxCars) * (rowH - 44);
          return (
            <g key={shop}>
              <text x={pad.l - 12} y={top + rowH / 2} textAnchor="end" fontSize={12} fill="var(--ink)">
                Shop {shop}
              </text>
              <line
                x1={pad.l}
                x2={pad.l + innerW}
                y1={top + rowH - 28}
                y2={top + rowH - 28}
                stroke="var(--line)"
              />
              {rows.map((r, i) => {
                const cx = pad.l + ((i + 0.5) / maxLen) * innerW;
                const cy = y(r.cars);
                const present = r.patrick === 1;
                return present ? (
                  <circle
                    key={`${shop}-${i}`}
                    cx={cx}
                    cy={cy}
                    r={4.5}
                    fill="var(--accent)"
                    opacity={0.85}
                  />
                ) : (
                  <rect
                    key={`${shop}-${i}`}
                    x={cx - 3.5}
                    y={cy - 3.5}
                    width={7}
                    height={7}
                    fill="var(--muted)"
                    opacity={0.55}
                  />
                );
              })}
              <text x={pad.l} y={top + 4} fontSize={10} fill="var(--muted)">
                {fmtCars(maxCars)} {unit}
              </text>
            </g>
          );
        })}
        <g transform={`translate(${pad.l}, ${H - 8})`}>
          <circle cx={4} cy={-2} r={4} fill="var(--accent)" />
          <text x={14} y={2} fontSize={11} fill="var(--muted)">
            Patrick there
          </text>
          <rect x={120} y={-6} width={7} height={7} fill="var(--muted)" opacity={0.55} />
          <text x={134} y={2} fontSize={11} fill="var(--muted)">
            Patrick away
          </text>
        </g>
      </svg>
    </div>
  );
}

function RecipeDag({ probe }: { probe: CapstoneProbe }) {
  const byId = new Map(probe.dag.nodes.map((n) => [n.id, n]));
  const numbered = RECIPE_LAYOUT_IDS.map((id, i) => {
    const node = byId.get(id);
    return {
      id,
      num: i + 1,
      short: RECIPE_SHORT_NAMES[id] ?? id,
      plain: node?.plain ?? "",
    };
  }).filter((n) => byId.has(n.id));

  const W = 680;
  const colX = [85, 255, 425, 595];
  const boxW = 148;
  const boxH = 58;
  const resultW = 220;
  const resultH = 52;
  const rowY = { once: 16, daily: 130, result: 260 };
  const H = 340;

  const center = (id: string): { x: number; y: number; w: number; h: number } => {
    const i = RECIPE_LAYOUT_IDS.indexOf(id as (typeof RECIPE_LAYOUT_IDS)[number]);
    if (i < 0) return { x: 0, y: 0, w: boxW, h: boxH };
    if (i < 4) return { x: colX[i], y: rowY.once, w: boxW, h: boxH };
    if (i < 8) return { x: colX[i - 4], y: rowY.daily, w: boxW, h: boxH };
    const rx = i === 8 ? (colX[0] + colX[1]) / 2 : (colX[2] + colX[3]) / 2;
    return { x: rx, y: rowY.result, w: resultW, h: resultH };
  };

  const present = new Set<string>(numbered.map((n) => n.id));
  const edges = probe.dag.edges.filter(([a, b]) => present.has(a) && present.has(b));

  return (
    <div data-capstone="dag" data-nodes={probe.dag.nodes.length} className="mt-8">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Recipe for how the shops' totals are built"
      >
        <defs>
          <marker
            id="dag-arrow"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="3"
            orient="auto"
            markerUnits="strokeWidth"
          >
            <path d="M0,0 L7,3 L0,6 Z" fill="var(--ink)" />
          </marker>
        </defs>

        {edges.map(([from, to]) => {
          const a = center(from);
          const b = center(to);
          const x1 = a.x;
          const y1 = a.y + a.h;
          const x2 = b.x;
          const y2 = b.y - 1;
          return (
            <line
              key={`${from}->${to}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="var(--ink)"
              strokeWidth={1.25}
              markerEnd="url(#dag-arrow)"
            />
          );
        })}

        {numbered.map((n) => {
          const c = center(n.id);
          const x = c.x - c.w / 2;
          const y = c.y;
          return (
            <g key={n.id}>
              <rect
                x={x}
                y={y}
                width={c.w}
                height={c.h}
                rx={6}
                fill="var(--surface)"
                stroke="var(--line)"
                strokeWidth={1.25}
              />
              <foreignObject x={x + 6} y={y + 4} width={c.w - 12} height={c.h - 8}>
                <div
                  style={{
                    fontSize: 11,
                    lineHeight: 1.25,
                    color: "var(--ink)",
                    fontFamily: "var(--body-font)",
                  }}
                >
                  <span style={{ fontWeight: 700, color: "var(--accent)" }}>{n.num}. </span>
                  {n.short}
                </div>
              </foreignObject>
            </g>
          );
        })}
      </svg>

      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-muted">
        {numbered.map((n) => (
          <li key={n.id} value={n.num} className="pl-1">
            <span className="font-medium text-ink">{n.short}.</span> {n.plain}
          </li>
        ))}
      </ol>
    </div>
  );
}

function ComparisonNumbers({
  probe,
  outcomes,
}: {
  probe: CapstoneProbe;
  outcomes: Record<string, Outcome>;
}) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {probe.candidates.map((c) => {
        const o = outcomes[c.id];
        if (!o) return null;
        return (
          <div key={c.id} className="rounded-lg border border-line bg-surface px-4 py-3">
            <div className="font-heading text-lg font-bold">{c.label}</div>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Typical result</dt>
                <dd className="tabular-nums font-medium">{fmtCars(o.typical)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Likely range</dt>
                <dd className="tabular-nums font-medium">
                  {fmtCars(o.low)} – {fmtCars(o.high)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Chance of falling short</dt>
                <dd className="tabular-nums font-medium">{fmtShare(o.chanceShort)}</dd>
              </div>
            </dl>
          </div>
        );
      })}
    </div>
  );
}

export default async function CapstonePage() {
  const latest = await loadLatest();

  if (!latest) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-14">
        <h1 className="text-4xl font-bold">Capstone</h1>
        <p className="mt-4 text-muted">No decision saved yet.</p>
        <p className="mt-2 text-sm text-muted">
          POST your problem to /api/capstone/decide with yours set to true, then reload this page.
        </p>
      </main>
    );
  }

  const { probe, answer } = latest as { probe: CapstoneProbe; answer: CapstoneAnswer };
  const results = simulateAll(probe);
  const chosen = answer.outcomes[answer.action];
  const unit = String(probe.scenario.params.unit ?? "cars fixed");
  const chosenLabel = labelFor(probe, answer.action);

  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
        Capstone · live decision
      </p>
      <h1 className="mt-3 text-4xl font-bold">Which shop should {String(probe.scenario.params.reader)} work at?</h1>

      {/* ── 1. Recommendation ─────────────────────────────────────────── */}
      <section className="mt-10">
        <h2 className="text-2xl font-bold">Recommendation</h2>
        {/* SENTENCE PLACEHOLDER — replace the text inside data-capstone="recommendation" */}
        <p data-capstone="recommendation" className="mt-3 max-w-prose text-lg">
        Work at Shop 2. In a typical quarter you'll have 4,810 cars fixed across both shops, and will miss the 4,580 goal only 3 out of 100 quarters.
        </p>
        <ul className="mt-4 space-y-1 text-sm">
          <li>
            Action:{" "}
            <strong data-capstone="action" className="text-accent">
              {answer.action}
            </strong>
            <span className="text-muted"> ({chosenLabel})</span>
          </li>
          <li>
            Typical result:{" "}
            <strong data-capstone="typical-result" className="tabular-nums">
              {chosen ? fmtCars(chosen.typical) : "—"}
            </strong>{" "}
            <span className="text-muted">{unit}</span>
          </li>
          <li>
            Chance of falling short:{" "}
            <strong data-capstone="chance-short" className="tabular-nums">
              {chosen ? fmtShare(chosen.chanceShort) : "—"}
            </strong>
          </li>
        </ul>
      </section>

      {/* ── 2. Why not the other shop ──────────────────────────────────── */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold">Why not the other shop</h2>
        {/* SENTENCE PLACEHOLDER */}
        <p className="mt-3 max-w-prose text-muted">Working at Shop 1 looks better with about 4,859 cars fixed on average, but it misses the goal of 4,580 cars fixed in 17 quarters out of 100. That is well over your 10-in-100 limit. Working at Shop 2, you give up about 50 cars fixed in a typical quarter, and the quarters that miss the goal drop from 17 quarters out of 100 down to 3 in 100.</p>

        {results ? (
          <div className="mt-6">
            <OutcomeChart probe={probe} results={results} />
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">Simulation results are not available yet.</p>
        )}

        <ComparisonNumbers probe={probe} outcomes={answer.outcomes} />
      </section>

      {/* ── 3. How sure ───────────────────────────────────────────────── */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold">How sure</h2>
        {/* SENTENCE PLACEHOLDER — replace the text inside data-capstone="uncertainty" (include at least one number) */}
        <p data-capstone="uncertainty" className="mt-3 max-w-prose">
        In 9 quarters out of 10, working at Shop 2 gets you between 4,612 and 5,008 cars fixed. Working at Shop 1, that range is much wider: 4,391 to 5,320. In the same quarter, Shop 2 beats Shop 1 only 44 times in 100, so working at Shop 1 gets you more cars more often than not. The catch is the low end. Working at Shop 1, it falls well below your 4,580 goal. Working at Shop 2, it stays above it. The average at Shop 1 with you there is based on just 2 past days. More days at Shop 1 would show whether that average holds up, and could change this answer.        </p>
        <p className="mt-3 text-sm">
          Share of runs where {chosenLabel} beats the other:{" "}
          <strong className="tabular-nums text-accent">{fmtShare(answer.chanceActionBeatsOther)}</strong>
        </p>
      </section>

      {/* ── 4. Where the numbers come from ─────────────────────────────── */}
      <section className="mt-12">
        <h2 className="text-2xl font-bold">Where the numbers come from</h2>
        {/* SENTENCE PLACEHOLDER */}
        <p className="mt-3 max-w-prose text-muted">The first chart shows every past day at each shop. Circles mark days you were there and squares mark days you were away. The diagram below it shows how one possible quarter is built. Start from the average cars per day at each shop, with you there or away. Let each day vary around that average, then add up the total for both shops. The averages come from your past days: 2 at Shop 1 with you and 39 without, and 21 at Shop 2 with you and 32 without. We played out 10,000 possible quarters for each choice this way. The share that fell short of 4,580 is your chance of missing the goal.</p>
        <div className="mt-6">
          <HistoryChart history={probe.history} unit={unit} />
        </div>
        <RecipeDag probe={probe} />
      </section>
    </main>
  );
}
