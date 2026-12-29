"""Checks example-positions.tsv and example-positions.txt on their own, apart from the Go program that wrote them.

  python example_positions_check.py <example-positions.tsv> <example-positions.txt> <signals.tsv>

With python-chess, each move played is legal in its FEN and leads to the next FEN. White's view, the win
chances and the swing are worked out again from the side-to-move scores. Half B's top tenth by the trial's
win-chance next-ply swing is rebuilt from the trial's signals, with the trial's halves, tie hash and order,
and must hold 47.9% of half B's gain and give the same yes or no for each example. Every figure of a block
must appear in that block of the text file, and neither file may hold a path.
"""
import math
import re
import sys

import chess

SCALE = 145
LIMIT = 1500
MASK = (1 << 64) - 1
HALF_SALT = 0x68616c76657321
TIE_SALT = 0x746965627265616b
REPORTED = '47.9'
PATH_PATTERNS = (re.compile(r'[A-Za-z]:[\\/]'), re.compile(r'(?i)[\\/]users[\\/]'), re.compile(r'(?i)appdata'),
                 re.compile(r'(?i)[\\/]home[\\/]'))


def splitmix(x):
    x = (x + 0x9e3779b97f4a7c15) & MASK
    x = ((x ^ (x >> 30)) * 0xbf58476d1ce4e5b9) & MASK
    x = ((x ^ (x >> 27)) * 0x94d049bb133111eb) & MASK
    return x ^ (x >> 31)


def win(cp):
    return 1 / (1 + math.exp(-cp / SCALE))


def clip(cp):
    return max(-LIMIT, min(LIMIT, cp))


def pct(cp):
    return '%.1f%%' % (100 * win(cp))


def cp_text(cp):
    return ('+%d cp' % cp) if cp > 0 else ('%d cp' % cp)


def read_tsv(path):
    with open(path, encoding='utf-8', newline='') as f:
        lines = f.read().split('\n')
    assert lines[-1] == '', 'the file ends with a newline'
    body = [l for l in lines[:-1] if not l.startswith('#')]
    names = body[0].split('\t')
    rows = [dict(zip(names, l.split('\t'))) for l in body[1:]]
    assert all(len(l.split('\t')) == len(names) for l in body[1:])
    return lines, rows


def top_tenth(path):
    half = []
    with open(path, encoding='utf-8') as f:
        next(f)
        names = next(f).rstrip('\n').split('\t')
        at = {n: names.index(n) for n in ('index', 'game', 'legal', 'score', 'next-score', 'deep-score', 'outcome')}
        for line in f:
            r = line.rstrip('\n').split('\t')
            if splitmix(int(r[at['game']]) ^ HALF_SALT) & 1 != 1:
                continue
            index, score, deep = int(r[at['index']]), int(r[at['score']]), int(r[at['deep-score']])
            result = int(r[at['outcome']]) / 2
            p5, p20 = win(score), win(deep)
            nxt = r[at['next-score']]
            swing = 0.0 if nxt == '-' else abs(p5 - win(-clip(int(nxt))))
            gain = (p5 - result) ** 2 - (p20 - result) ** 2
            half.append((index, int(r[at['legal']]) == 1, swing, splitmix(index ^ TIE_SALT), gain))
    order = sorted((p for p in half if not p[1]), key=lambda p: (-p[2], p[3]))
    n = min(len(order), int(math.floor(0.10 * len(half) + 0.5)))
    top = {p[0] for p in order[:n]}
    share = sum(p[4] for p in half if p[0] in top) / sum(p[4] for p in half)
    return top, share, len(half)


def blocks_of(path):
    with open(path, encoding='utf-8', newline='') as f:
        text = f.read()
    return text, re.split(r'\n\n(?=Example \d+ of )', text)[1:]


def check_row(row, block, top):
    board = chess.Board(row['fen'])
    side = 'w' if board.turn == chess.WHITE else 'b'
    assert side == row['side'], row['index']
    move = chess.Move.from_uci(row['move-played'])
    assert move in board.legal_moves, (row['index'], 'move not legal')
    board.push(move)
    assert board.fen(en_passant='fen') == row['next-fen'] or board.fen() == row['next-fen'], (row['index'], board.fen())
    sign = 1 if side == 'w' else -1
    figures = []
    for mover, white, chance in (('score-5k', 'score-5k-white', 'win-5k-white-pct'),
                                 ('score-20k', 'score-20k-white', 'win-20k-white-pct'),
                                 ('static', 'static-white', 'static-win-white-pct')):
        w = sign * int(row[mover])
        assert int(row[white]) == w and row[chance] == pct(w)[:-1], (row['index'], mover)
        figures += [cp_text(int(row[mover])), cp_text(w), pct(w)]
    nw = -sign * int(row['next-static-next-mover'])
    assert int(row['next-static-white']) == nw and row['next-static-win-white-pct'] == pct(nw)[:-1]
    figures += [cp_text(int(row['next-static-next-mover'])), cp_text(nw), pct(nw)]
    swing = 0.0
    if row['next-status'] == 'searched':
        stored = int(row['next-score-next-mover'])
        assert stored == int(row['next-score']), row['index']
        sw = -sign * stored
        assert int(row['next-score-white']) == sw and row['next-win-white-pct'] == pct(sw)[:-1]
        assert int(row['next-score-clipped-next-mover']) == clip(stored)
        assert row['next-best'] in {m.uci() for m in board.legal_moves}, (row['index'], 'next best not legal')
        swing = abs(win(int(row['score-5k'])) - win(-clip(stored)))
        figures += [cp_text(stored), cp_text(sw), pct(sw)]
        flagged = row['next-flags'] != 'none'
        assert flagged == (row['next-cut'] == '1' or abs(stored) > LIMIT), row['index']
    else:
        assert row['next-score'] == '-' and row['next-status'] == 'game-over'
    assert abs(float(row['swing-win-chance']) - swing) < 5e-7, (row['index'], 'swing')
    assert row['top-10pct-half-b'] == ('yes' if int(row['index']) in top else 'no'), (row['index'], 'top')
    figures += ['%.1f percentage points' % (100 * swing), 'top 10% by this swing: ' + row['top-10pct-half-b'],
                row['fen'], row['next-fen'], row['move-played'], 'Index: ' + row['index'],
                'Example %s of 48, %s group' % (row['draw'], row['group'])]
    for figure in figures:
        assert figure in block, (row['index'], figure)


def main(tsv_path, txt_path, signals_path):
    lines, rows = read_tsv(tsv_path)
    text, blocks = blocks_of(txt_path)
    for content in ('\n'.join(lines), text):
        for p in PATH_PATTERNS:
            assert not p.search(content), p.pattern
    assert len(rows) == 48 == len(blocks)
    assert [r['draw'] for r in rows] == [str(i) for i in range(1, 49)]
    top, share, half = top_tenth(signals_path)
    assert '%.1f' % (100 * share) == REPORTED, share
    for row, block in zip(rows, blocks):
        check_row(row, block, top)
    print('rows %d, blocks %d, half B %d, top tenth %d holds %.4f%% of its gain, examples in it %d' % (
        len(rows), len(blocks), half, len(top), 100 * share, sum(r['top-10pct-half-b'] == 'yes' for r in rows)))
    print('moves legal and next FENs agree, White views, win chances, swings, top-tenth flags and block figures agree')
    print('flagged next scores %d, no next position %d' % (
        sum(r['next-flags'] not in ('none', '-') for r in rows), sum(r['next-status'] != 'searched' for r in rows)))
    print('no paths in either file')


if __name__ == '__main__':
    main(*sys.argv[1:])
