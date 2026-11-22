"""Draws the investment-game DAG and saves it to public/images/dag.png.
Run from the site's root folder:  python scripts/draw_dag.py
"""
import os
import daft

os.makedirs("public/images", exist_ok=True)

pgm = daft.PGM(dpi=150)

# Inputs given by the game (shaded = known)
pgm.add_node("buyin", "Buy-in", 0.5, 3, aspect=1.6, observed=True)
pgm.add_node("up", "Up %", 1.8, 3, aspect=1.3, observed=True)
pgm.add_node("down", "Down %", 3.0, 3, aspect=1.4, observed=True)
pgm.add_node("years", "Years", 4.2, 3, aspect=1.3, observed=True)

# The decision (rectangle)
pgm.add_node("frac", "Stake\nfraction", 0.5, 1.5, shape="rectangle", aspect=1.6)

# Randomness
pgm.add_node("flips", "Coin\nflips", 3.6, 1.8, aspect=1.3)

# Outcome and what we judge it by
pgm.add_node("final", "Final\nbalance", 2.2, 1.5, aspect=1.5)
pgm.add_node("median", "Median", 1.5, 0.3, aspect=1.4, alternate=True)
pgm.add_node("loss", "P(loss)", 3.0, 0.3, aspect=1.4, alternate=True)

for a, b in [
    ("buyin", "final"), ("up", "final"), ("down", "final"),
    ("years", "flips"), ("flips", "final"), ("frac", "final"),
    ("final", "median"), ("final", "loss"), ("buyin", "loss"),
]:
    pgm.add_edge(a, b)

pgm.render()
pgm.savefig("public/images/dag.png", dpi=150)
print("Saved public/images/dag.png")