import numpy as np
n = 100_000

# ── 1. Recruiting: uniform parent -> gamma child ──
rng = np.random.default_rng(seed=42)
rate = rng.uniform(20, 60, size=n)
time = rng.gamma(400, 1/rate)
print("1 P(time > 15):", (time > 15).mean())             # ~0.17
print("1 mean time:   ", time.mean())                    # ~11.0
print("1 90% range:   ", np.quantile(time, [0.05, 0.95]))  # ~[6.8, 18.2]

# ── 2. Promo: yes/no parent sets Poisson dial ──
rng = np.random.default_rng(seed=0)
first = rng.binomial(1, 0.37, size=100_000)
lam = np.where(first == 1, 48, 31)
x = rng.poisson(lam)
print((x >= 40).mean())

# ── 3a. Sum of two stores ──
rng = np.random.default_rng(seed=8)
store_a = rng.normal(220, 30, size=n)
store_b = rng.normal(160, 20, size=n)
total = store_a + store_b
print("3a 95th pct:   ", np.quantile(total, 0.95))   # ~439

# ── 3b. Flight chain: Poisson -> min -> binomial ──
import numpy as np
rng = np.random.default_rng(seed=0)
demand = rng.poisson(46, size=100_000)
sold = np.minimum(demand, 44)
shows = rng.binomial(sold, 0.89)
print((shows >= 37).mean())