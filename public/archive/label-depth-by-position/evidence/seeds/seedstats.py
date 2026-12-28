"""Statistics of the 12-seed node-limit comparison.

  seedstats.py match <games.pgn> <first engine> <pairs>
      The first engine's pentanomial and nElo over one match's pairs (each round: one opening, both colours).
      Exits 2 unless the games make exactly <pairs> whole pairs, 3 if the pairs have no spread.
  seedstats.py summary <result.txt>...
      The mean nElo of the matches, its standard error from their spread, t with n-1 degrees of freedom and
      the 95% interval. PASS needs a mean of at least +5 nElo and t of at least 1.796 (12 matches, one-sided 5%).
      Exits 0 on PASS, 1 on FAIL, 2 unless there are exactly 12 results.
  seedstats.py holds <engine.exe> <net> <other net>
      Exits 0 if the engine holds the net's bytes and not the other net's, 1 otherwise.
nElo is fastchess's: (mean - 1/2) / (sqrt(2) * sd) * 800 / ln 10, over pair scores scaled to 0..1.
"""
import io
import math
import re
import sys

POINTS = {'1-0': (1.0, 0.0), '0-1': (0.0, 1.0), '1/2-1/2': (0.5, 0.5)}
NELO_PER_UNIT = 800 / math.log(10)
MATCHES = 12
T_ONE_SIDED_95 = 1.795885
T_TWO_SIDED_95 = 2.200985
PASS_MEAN = 5.0


def rounds(text):
    games = {}
    for block in re.split(r'\n(?=\[Event )', text):
        tags = dict(re.findall(r'\[(\w+) "([^"]*)"\]', block))
        if 'Round' in tags:
            games.setdefault(tags['Round'], []).append(tags)
    return games


def whole(games, engine):
    return len(games) == 2 and all(t['Result'] in POINTS and engine in (t['White'], t['Black']) for t in games) \
        and games[0]['White'] != games[1]['White']


def pair_score(games, engine):
    return sum(POINTS[t['Result']][0 if t['White'] == engine else 1] for t in games)


def pentanomial(scores):
    return [sum(1 for s in scores if s == v) for v in (0, 0.5, 1, 1.5, 2)]


def nelo(counts):
    n = sum(counts)
    xs = [i / 4 for i in range(5)]
    mean = sum(c * x for c, x in zip(counts, xs)) / n
    var = sum(c * x * x for c, x in zip(counts, xs)) / n - mean * mean
    if var <= 0:
        return None
    return (mean - 0.5) / (math.sqrt(2 * var)) * NELO_PER_UNIT


def text_of(path):
    with io.open(path, encoding='utf-8') as f:
        return f.read()


def bytes_of(path):
    with io.open(path, 'rb') as f:
        return f.read()


def match(path, engine, pairs):
    found = rounds(text_of(path)).values()
    scores = [pair_score(g, engine) for g in found if whole(g, engine)]
    if len(scores) != pairs or len(found) != pairs:
        print('%d whole pairs in %d rounds, want %d of each' % (len(scores), len(found), pairs))
        return 2
    counts = pentanomial(scores)
    value = nelo(counts)
    if value is None:
        print('pairs %d, pentanomial %s: no spread, so no nElo' % (pairs, counts))
        return 3
    print('pairs %d, %s pentanomial %s, nelo %+.2f' % (pairs, engine, counts, value))
    return 0


def result_value(path):
    m = re.search(r'nelo ([+-]\d+\.\d+)', text_of(path))
    return None if m is None else float(m.group(1))


def summary(paths):
    values = [result_value(p) for p in paths]
    if len(values) != MATCHES or None in values:
        print('%d readable results, want %d' % (sum(v is not None for v in values), MATCHES))
        return 2
    n = len(values)
    mean = sum(values) / n
    sd = math.sqrt(sum((v - mean) ** 2 for v in values) / (n - 1))
    se = sd / math.sqrt(n)
    t = mean / se if se else math.copysign(math.inf, mean) if mean else 0.0
    for p, v in zip(paths, values):
        print('%s %+.2f' % (p, v))
    print('mean %+.2f nElo, spread (sd) %.2f, standard error %.2f, t %+.3f with %d degrees of freedom'
          % (mean, sd, se, t, n - 1))
    print('95%% interval %+.2f to %+.2f' % (mean - T_TWO_SIDED_95 * se, mean + T_TWO_SIDED_95 * se))
    passed = mean >= PASS_MEAN and t >= T_ONE_SIDED_95
    print('%s: needs a mean of at least %+.1f and t of at least %.3f' % ('PASS' if passed else 'FAIL', PASS_MEAN,
                                                                       T_ONE_SIDED_95))
    return 0 if passed else 1


def holds(engine, net, other):
    data, want, avoid = bytes_of(engine), bytes_of(net), bytes_of(other)
    return 0 if want in data and avoid not in data else 1


def main(argv):
    if len(argv) == 5 and argv[1] == 'match':
        return match(argv[2], argv[3], int(argv[4]))
    if len(argv) >= 2 and argv[1] == 'summary':
        return summary(argv[2:])
    if len(argv) == 5 and argv[1] == 'holds':
        return holds(argv[2], argv[3], argv[4])
    print(__doc__, file=sys.stderr)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv))
