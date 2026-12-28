"""Prints the label-depth trial's sample totals from its signals file.

  python trial_totals.py <signals.tsv>

The mean nodes of the 5,000-node searches, and the fall in squared error from the 5,000- to the 20,000-node
scores against the game's result, with a 95% interval that treats each game, its branches included, as one
unit (the delta method for a ratio of sums).
"""
import collections
import math
import sys

SCALE = 145
Z = 1.96


def win_chance(score):
    return 1 / (1 + math.exp(-score / SCALE))


def main(path):
    games = collections.defaultdict(lambda: [0.0, 0.0])
    positions = nodes = 0
    with open(path, encoding='utf-8') as f:
        next(f)
        columns = next(f).rstrip('\n').split('\t')
        game, score, searched, deep, outcome = (columns.index(c) for c in
                                                ('game', 'score', 'nodes', 'deep-score', 'outcome'))
        for line in f:
            row = line.rstrip('\n').split('\t')
            result = int(row[outcome]) / 2
            errors = games[row[game]]
            errors[0] += (win_chance(int(row[score])) - result) ** 2
            errors[1] += (win_chance(int(row[deep])) - result) ** 2
            positions += 1
            nodes += int(row[searched])
    shallow = sum(e[0] for e in games.values())
    ratio = sum(e[1] for e in games.values()) / shallow
    n = len(games)
    spread = sum((e[1] - ratio * e[0]) ** 2 for e in games.values())
    error = math.sqrt(spread * n / (n - 1)) / shallow
    print('positions %d' % positions)
    print('games %d' % n)
    print('mean nodes of the 5,000-node searches %.1f' % (nodes / positions))
    print('fall in squared error %.2f%%, 95%% interval by game %.2f%% to %.2f%%'
          % (100 * (1 - ratio), 100 * (1 - ratio - Z * error), 100 * (1 - ratio + Z * error)))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
