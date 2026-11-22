import { loadLatest } from "@/lib/simulator-store";

/**
 * Challenge 3: shows the latest simulator answer.
 * Every number comes from the saved row in Supabase, never typed by hand,
 * so this page always matches what /api/simulator/decide last returned.
 */

export const dynamic = "force-dynamic"; // read the newest row on every visit

// 0.25 -> "0.25", 0.125 -> "0.125", 1 -> "1.00" (always 2+ decimals, never rounds digits away)
function fmtFraction(f: number): string {
  const decimals = Math.max(2, (String(f).split(".")[1] ?? "").length);
  return f.toFixed(decimals);
}

const card: React.CSSProperties = {
  border: "1px solid #e5e7eb",
  borderRadius: 8,
  padding: "12px 16px",
};
const label: React.CSSProperties = { fontSize: 13, color: "#6b7280" };
const big: React.CSSProperties = { fontSize: 26, fontWeight: 700 };

export default async function SimulatorPage() {
  const latest = await loadLatest();

  if (!latest) {
    return (
      <main style={{ maxWidth: 800, margin: "0 auto", padding: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700 }}>Decision Simulator</h1>
        <p>No game has been decided yet. POST a game to /api/simulator/decide.</p>
        <img data-simulator="dag" src="/images/dag.png" alt="Investment game DAG" style={{ maxWidth: "100%" }} />
      </main>
    );
  }

  const { game, answer, candidates } = latest;
  const maxMedian = Math.max(...candidates.map((c) => c.median), 1);

  return (
    <main style={{ maxWidth: 800, margin: "0 auto", padding: 32, display: "grid", gap: 28 }}>
      {/* Title states the recommendation */}
      <h1 style={{ fontSize: 28, fontWeight: 700 }}>
        Recommendation: stake {Math.round(answer.recommendedFraction * 100)}% each year
      </h1>

      {/* The latest game */}
      <section>
        <h2 style={{ fontSize: 20, fontWeight: 600 }}>Latest game</h2>
        <p>
          Buy-in ${Number(game.buyIn).toLocaleString("en-US")} · heads +{game.upPct}% · tails −
          {game.downPct}% · {game.horizonYears} years · candidate stakes:{" "}
          {(game.candidateFractions as number[]).join(", ")}
        </p>
        <p style={{ color: "#4b5563" }}>{answer.reasoning}</p>
      </section>

      {/* The three graded numbers */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
        <div style={card}>
          <div style={label}>Recommended fraction</div>
          <div style={big}>
            <span data-simulator="recommended-fraction">{fmtFraction(answer.recommendedFraction)}</span>
          </div>
        </div>
        <div style={card}>
          <div style={label}>Median final balance</div>
          <div style={big}>
            $<span data-simulator="median-final">{answer.medianFinalBalance}</span>
          </div>
        </div>
        <div style={card}>
          <div style={label}>Probability of ending below buy-in</div>
          <div style={big}>
            <span data-simulator="prob-loss">{answer.probLoss.toFixed(3)}</span>
          </div>
        </div>
      </section>

      {/* Chart: one row per candidate stake */}
      <section>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
          Median final balance by stake
        </h2>
        <div style={{ display: "grid", gap: 8 }}>
          {candidates.map((c) => {
            const isBest = c.fraction === answer.recommendedFraction;
            return (
              <div key={c.fraction} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 56, textAlign: "right", fontWeight: isBest ? 700 : 400 }}>
                  {Math.round(c.fraction * 100)}%
                </div>
                <div style={{ flex: 1, background: "#f3f4f6", borderRadius: 4 }}>
                  <div
                    style={{
                      height: 24,
                      borderRadius: 4,
                      width: `${Math.max(1, (c.median / maxMedian) * 100)}%`,
                      background: isBest ? "#16a34a" : "#9ca3af",
                    }}
                  />
                </div>
                <div style={{ width: 200, fontSize: 13 }}>
                  ${Math.round(c.median).toLocaleString("en-US")} median ·{" "}
                  {(c.probLoss * 100).toFixed(0)}% lose
                </div>
              </div>
            );
          })}
        </div>
        <p style={{ fontSize: 13, color: "#6b7280", marginTop: 8 }}>
          Each row: 20,000 simulated investors. The green bar is the stake that leaves the typical
          (median) investor best off.
        </p>
      </section>

      {/* DAG */}
      <section>
        <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Model DAG</h2>
        <img data-simulator="dag" src="/images/dag.png" alt="Investment game DAG" style={{ maxWidth: "100%" }} />
      </section>
    </main>
  );
}