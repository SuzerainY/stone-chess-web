"""Writes the path-free record of the 12-seed node-limit test from the run's own files.

  python node_limit_seeds.py <run folder> <output file>

The run folder holds, for each shuffle seed from 2 to 13, screen-s<seed>/games.pgn and result.txt and the
static-s<seed>-5k.txt and static-s<seed>-20k.txt checks, and once each summary.txt and events.txt.
Wins, draws and losses are counted from the games. The pentanomial, nElo and summary lines are copied from
the files that seedstats.py wrote. Stops unless every match has 2,000 games and every seed's training files
were found to differ only in the score.
"""
import os
import re
import sys

SEEDS = range(2, 14)
GAMES_PER_MATCH = 2000
WHITE_POINTS = {'1-0': 1, '0-1': 0, '1/2-1/2': 0.5}
IDENTICAL = 'records 48985510, identical outside the score'
HEAD = ("# The 12-seed node-limit test: 20,000-node nets (20k) against 5,000-node nets (5k) of the same shuffle seed, "
        "1,000 game pairs each at 50,000 nodes a move. Path-free copy made from the run's files; pentanomial and "
        "W/D/L are the 20k net's.")


def read(folder, *parts):
    with open(os.path.join(folder, *parts), encoding='utf-8') as f:
        return f.read()


def games(pgn):
    for block in re.split(r'\n(?=\[Event )', pgn):
        yield dict(re.findall(r'(?m)^\[(\w+) "(.*)"\]', block))


def deeper_points(game):
    points = WHITE_POINTS[game['Result']]
    return points if game['White'] == '20k' else 1 - points


def match_lines(folder, seed):
    points = [deeper_points(g) for g in games(read(folder, 'screen-s%d' % seed, 'games.pgn'))]
    if len(points) != GAMES_PER_MATCH:
        sys.exit('seed %d has %d games, want %d' % (seed, len(points), GAMES_PER_MATCH))
    counts = [points.count(p) for p in (1, 0.5, 0)]
    result = read(folder, 'screen-s%d' % seed, 'result.txt')
    nelo = re.search(r'nelo ([+-]\d+\.\d+)', result).group(1)
    pentanomial = re.search(r'\[[\d, ]+\]', result).group(0)
    return ('seed %d %s' % (seed, nelo),
            'seed %d pentanomial %s wins %d draws %d losses %d' % (seed, pentanomial, *counts), counts)


def static_value(folder, seed, labels, name):
    text = read(folder, 'static-s%d-%s.txt' % (seed, labels))
    return float(re.search(r'(?m)^%s (\S+)' % name, text).group(1))


def slope_lines(folder, labels):
    slopes = [static_value(folder, s, labels, 'slope') for s in SEEDS]
    return ['slope of label on net, %s nets, seeds 2 to 13: %s' % (labels, ' '.join('%.4f' % x for x in slopes)),
            'mean slope, %s nets: %.4f' % (labels, sum(slopes) / len(slopes))]


def main(folder, out):
    matches = [match_lines(folder, s) for s in SEEDS]
    summary = [line for line in read(folder, 'summary.txt').splitlines() if line.startswith(('mean ', '95% ', 'PASS'))]
    identical = read(folder, 'events.txt').count(IDENTICAL)
    if identical != len(SEEDS):
        sys.exit('%d seeds have identical training positions, want %d' % (identical, len(SEEDS)))
    lines = [HEAD] + [m[0] for m in matches] + summary + [m[1] for m in matches]
    lines.append('total wins %d draws %d losses %d' % tuple(map(sum, zip(*(m[2] for m in matches)))))
    lines += slope_lines(folder, '5k') + slope_lines(folder, '20k')
    lines.append('held-out positions %d' % static_value(folder, SEEDS[0], '5k', 'positions'))
    lines.append('training files compared for each of %d seeds: %s' % (identical, IDENTICAL))
    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
