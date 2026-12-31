"""Work out the label-depth paper's figures by position type from two reports.

Usage: python shares.py depth-gain-report.txt trial-report.txt gain-share-report.txt > shares.txt

The first report is the gain by type (depth-gain), the second the label-depth trial's, the third
the gain shares of the chosen types and the swing over as many positions (gain-share).
Every figure printed here is a figure those reports print, rounded, or a ratio of them.
"""

import re
import sys
from decimal import ROUND_HALF_UP, Decimal

SHOWN_TYPES = [
    "thin-shield",
    "advanced-passer",
    "king-in-center",
    "pawn-on-seventh",
    "safe-checks",
    "space-edge",
    "imb-exchange",
    "imb-piece-for-pawns",
    "locked-center",
    "kings-uncastled",
    "symmetric-pawn-files",
]
SWING_SIZES = [10, 20, 30]
SWING_SIGNAL = "win-chance next-ply swing"


def read(path):
    with open(path, encoding="utf-8") as file:
        return file.read().splitlines()


def mean_gain(lines):
    for line in lines:
        match = re.match(r"mean gain over all positions (\d\.\d+),", line)
        if match:
            return float(match.group(1))
    raise SystemExit("no mean gain over all positions")


def table_after(lines, header_start):
    start = next(i for i, line in enumerate(lines) if line.startswith(header_start)) + 1
    rows = {}
    for line in lines[start:]:
        if not line.strip():
            break
        fields = line.split()
        rows[fields[0]] = fields[1:]
    return rows


def coverage(lines):
    for line in lines:
        match = re.match(r"coverage: .* all (\d+\.\d+)%", line)
        if match:
            return float(match.group(1))
    raise SystemExit("no coverage line")


def tenth(figure):
    return Decimal(figure).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)


def confirming_column(lines, title):
    start = next(i for i, line in enumerate(lines) if line.startswith(title)) + 2
    rows = {}
    for line in lines[start:]:
        if not line.strip():
            break
        fields = line.split()
        rows[" ".join(fields[:-3])] = fields[-2]
    return rows


def swing_shares(trial):
    shares = {}
    size = None
    for line in trial:
        picked = re.match(r"pick (\d+)%", line)
        if picked:
            size = int(picked.group(1))
        row = re.match(r"\s+" + re.escape(SWING_SIGNAL) + r"\s+A\s.*B\s+(\d+\.\d)%", line)
        if size is not None and row:
            shares[size] = float(row.group(1))
    return [(size, shares[size]) for size in SWING_SIZES]


def signed(percent):
    return f"{percent:+.0f}%"


def main(depth_gain_path, trial_path, gain_share_path):
    sys.stdout.reconfigure(encoding="utf-8", newline="\n")
    lines = read(depth_gain_path)
    trial = read(trial_path)
    gain_share = read(gain_share_path)
    mean = mean_gain(lines)
    confirming = table_after(lines, "type                               beyond")
    everything = table_after(lines, "type                            positions       gain")
    total = int(everything["all"][0])

    print("Figures worked out from the gain by type (depth-gain/report.txt) and the label-depth trial (trial/report.txt).")
    print(f"mean gain over all positions {mean}, shown as {mean:.5f}")
    print()
    print("Extra gain beyond similar positions, as a share of the mean gain over all positions.")
    print("Confirming half: beyond, low and high divided by the mean gain over all positions.")
    print("type | extra gain | interval | outcome")
    for name, fields in confirming.items():
        beyond, low, high = (float(fields[0]) / mean * 100, float(fields[4]) / mean * 100, float(fields[5]) / mean * 100)
        outcome = " ".join(fields[6:])
        shown = " (shown)" if name in SHOWN_TYPES else ""
        print(f"{name} | {signed(beyond)} | {signed(low)} to {signed(high)} | {outcome}{shown}")
    print()
    print("Share of positions, share of the gain and gain for its size, over all positions, without the comparison with similar positions.")
    print("Share of the gain = positions x gain / (all positions x mean gain). Gain for its size = share of the gain / share of positions.")
    print("picked by | share of positions | share of the gain | gain for its size")
    for size, share in swing_shares(trial):
        print(f"next-ply swing, top {size}% (trial, half B) | {size}% | {share}% | {share / size:.1f} times")
    sets = [
        ("next-ply swing, as many positions as the six types (confirming half)", "the swing at the union's coverage"),
        ("the six chosen types together (confirming half)", "the union of the chosen types"),
    ]
    intervals = []
    for label, title in sets:
        column = confirming_column(gain_share, title)
        share, held = Decimal(column["coverage%"]), Decimal(column["gain share%"])
        print(f"{label} | {tenth(share)}% | {tenth(held)}% | {held / share:.1f} times")
        intervals.append(f"{label}: {tenth(held)}% of the gain, 95% interval {tenth(column['95% low'])}% to {tenth(column['95% high'])}%")
    chosen = [line.strip() for line in lines if line.startswith("chosen, in rank order:")][0].split(": ")[1].split()
    for name in sorted(chosen, key=lambda n: -float(everything[n][1])):
        positions, gain = int(everything[name][0]), float(everything[name][1])
        share = positions / total * 100
        held = positions * gain / (total * mean) * 100
        print(f"{name} | {share:.1f}% | {held:.1f}% | {gain / mean:.1f} times")
    print()
    print(f"the six chosen types cover {coverage(lines):.1f}% of all positions")
    for line in intervals:
        print(line)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
