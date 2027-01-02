import { fn, frac, mi, mn, mo, row, sup } from "@/archive/math";
import type { Bar, BoardsBlock, EvidenceRef, ExampleBoard, Paper, PaperText, Section } from "@/archive/paper";
import type { EvidenceLicence } from "@/archive/provenance";
import { typeBoardData, type TypeBoard } from "@/archive/type-entry";
import { positionTypeExamples2 } from "@/content/papers/position-types-examples";
import type { Link } from "@/content/site";
import { typeKeyNames } from "@/content/type-role-names";
import { cite, code, commit, math, pullRequest, quoting, release, see, strong, text } from "@/archive/text";

const gainByType: EvidenceRef = { set: "gain-by-type", file: "gain-by-type.txt" };
const concentration: EvidenceRef = { set: "scale-and-concentration", file: "scale-and-concentration.txt" };
const gross: EvidenceRef = { set: "gross-logloss-null", file: "gross-logloss-null.txt" };
const report: EvidenceRef = { set: "trial", file: "report.txt" };
const seeds: EvidenceRef = { set: "seeds", file: "node-limit-seeds.txt" };
const relabel: EvidenceRef = { set: "relabel", file: "summary.txt" };
const totals: EvidenceRef = { set: "trial-totals", file: "trial-totals.txt" };
const examples: EvidenceRef = { set: "example-positions", file: "example-positions.txt" };
const depthGain: EvidenceRef = { set: "depth-gain", file: "report.txt" };
const shares: EvidenceRef = { set: "depth-gain-shares", file: "shares.txt" };

const byType = quoting(gainByType);
const byScale = quoting(concentration);
const byGross = quoting(gross);
const byTrial = quoting(report);
const bySeeds = quoting(seeds);
const byRelabel = quoting(relabel);
const byTotals = quoting(totals);
const byExamples = quoting(examples);
const byDepthGain = quoting(depthGain);
const byShares = quoting(shares);

type StoneScore = readonly [centipawns: string, winChance: string];

const stoneScore = ([centipawns, winChance]: StoneScore): PaperText =>
  text`${byExamples(`${centipawns} cp`)} (${byExamples(`${winChance}%`)})`;

const drawn = (number: number, fen: string, fiveThousand: StoneScore, twentyThousand: StoneScore, result: string): ExampleBoard => ({
  name: `Example ${number}`,
  fen,
  scores: [
    { search: "5,000 nodes", score: stoneScore(fiveThousand) },
    { search: "20,000 nodes", score: stoneScore(twentyThousand) },
  ],
  text: [result],
});

const openLicence: EvidenceLicence = { data: "CC0-1.0", code: "MIT" };

const winChance = fn("σ", frac(mi("score"), mn("145")));
const winChanceDefinition = row(
  fn("W", mi("s")),
  mo("="),
  frac(mn("1"), row(mn("1"), mo("+"), sup(mi("e"), row(mo("−"), mi("s"), mo("/"), mn("145"))))),
);

const question: Section = {
  id: "question",
  title: "Question",
  blocks: [
    {
      kind: "paragraph",
      text: text`A training position for an NNUE net is labeled with a search score. The deeper the search, the more each label costs. Must every position get the same depth? Or do some positions, which we can cheaply identify, gain more than others from a deeper search, so that we can allocate additional search cost for labeling to the positions that are worth it?`,
    },
    {
      kind: "paragraph",
      text: text`Engines already make a similar choice during search. Quiescence search does not trust the score of a position with captures pending: it keeps searching captures, and promotions, until neither side has one worth trying, so the score it returns is that of a quiet position. We look for a sign like that for labels: something cheap to measure in a position that says whether it warrants a deeper search.`,
    },
    {
      kind: "boards",
      note: text`Why a search does not stop in the middle of an exchange. The highlighted squares show the last move. Both boards are illustrations, not positions from our data.`,
      boards: [
        {
          name: "A capture pending",
          fen: "rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2",
          lastMove: ["e4", "d5"],
          text: text`After 1.e4 d5 2.exd5, White is a pawn up, but Black is about to take back. A score that counts the extra pawn would mislead, so quiescence search keeps going.`,
        },
        {
          name: "Quiet again",
          fen: "rnb1kbnr/ppp1pppp/8/3q4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3",
          lastMove: ["d8", "d5"],
          text: text`After 2...Qxd5, material is level and White has nothing to capture. The search can stop here and score the position.`,
        },
      ],
    },
    {
      kind: "paragraph",
      text: text`We split this into claims, from the weakest to the strongest. Each claim is tested only after the one before it holds:`,
    },
    {
      kind: "list",
      items: [
        text`${strong("C0.")} Deeper labels predict game results better (${see("deeper-labels")}).`,
        text`${strong("C1.")} The gain is concentrated in a few positions (${see("concentration")}).`,
        text`${strong("C2.")} Labeling every position deeper gives a stronger net (${see("matches")}).`,
        text`${strong("C3.")} Cheap signals, known before the deep search, pick out the positions that gain (${see("trial")}).`,
        text`${strong("C4.")} The positions that gain belong to chess types that can be named (${see("types")}).`,
        text`${strong("C5 and C6.")} Searching chosen positions deeper than the rest gives better labels (C5) and a stronger net than one node limit for every position (C6) (${see("next")}).`,
        text`${strong("C7.")} The result repeats with labels made by a net instead of a hand-written evaluation (${see("next")}).`,
      ],
    },
    {
      kind: "paragraph",
      text: text`So far C0, a weak form of C1, C2 at 50,000 nodes a move, C3 on held-out games (set aside to check the signals, and not used to choose them) and C4 have been measured. On C3, a cheap signal captures much more of the gain than random picks. On C4, some types gain more than similar positions, but none picks out the gain as well as that signal.`,
    },
  ],
};

const setup: Section = {
  id: "setup",
  title: "Setup",
  blocks: [
    {
      kind: "paragraph",
      text: text`${strong("Engine and evaluation.")} Both label sets were made by Stone ${release("v1.0.0")}'s hand-written evaluation and search: engine ${commit("8c2578b06be2c01fcd1ed35aebf09c31128a5aea", "1.0.1-0.20261225193149-8c2578b06be2")}, bench ${byRelabel("2388584")}, evaluation hash ${code("18bc51bf…7533e03")}. No net made these labels.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Games.")} Stone's own self-play, seed 25:`,
    },
    {
      kind: "list",
      items: [
        text`${strong("Start:")} the standard position plus 6 to 9 random plies. The start is drawn again if a 5k search scores it beyond ±300 cp.`,
        text`${strong("Moves:")} every move is the best move of a search with a soft limit of 5,000 nodes and a hard limit of 20,000. That search's score is the position's 5k label.`,
        text`${strong("No adjudication.")} A cap of 800 plies was never reached.`,
        text`${strong("Branch games:")} each ordinary game that reached an attacking position (a "startkind") spawned one extra game. The branch leaves the original game at a ply between 16 and 30 and plays 2 random plies, none of them from locked positions.`,
        text`${strong("Endings")} (train set): checkmate ${byRelabel("1,421,726")}; repetition ${byRelabel("250,010")}; fifty-move rule ${byRelabel("102,404")}; stalemate ${byRelabel("11,345")}; insufficient material ${byRelabel("87,705")}.`,
      ],
    },
    {
      kind: "paragraph",
      text: text`${strong("Positions.")} Left out: the first 16 plies of each game; positions where the side to move is in check; positions where a capture or promotion was the move played, which was also the 5k search's best move; a halfmove clock of 70 or more; repeated positions and duplicates; mate scores and scores beyond 1,500; dead rook-pawn draws; and any label cut short by its hard limit at either depth. At most 30 positions are taken from each game, at least 2 plies apart. About 1 game in 100 is held out for validation, and a few games with rare imbalances are held out.`,
    },
    {
      kind: "boards",
      note: text`A dead rook-pawn draw, one of the kinds of position left out. This is an illustration, not a position from our data.`,
      boards: [
        {
          name: "A dead draw",
          fen: "k7/8/1K6/P7/8/8/8/2B5 w - - 0 1",
          text: text`White is a bishop and a pawn up, but the bishop cannot control a8, the corner where the pawn would promote, so Black's king cannot be driven out. In positions like this, the engine's score can look winning although the game is a draw.`,
        },
      ],
    },
    {
      kind: "paragraph",
      text: text`Of ${byRelabel("50,420,255")} positions searched again, ${byRelabel("48,985,510")} were kept. The rest were ${byRelabel("455,514")} cut by a hard limit, ${byRelabel("146,803")} with a mate score at either depth and ${byRelabel("832,428")} beyond the score limit. The kept positions are the first part of net 1's training data.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Labels.")} The 5k label has a soft limit of 5,000 nodes and a hard limit of 20,000. Its search averaged ${byTotals("7,429.5")} nodes over the trial's ${byTotals("2,041,949")} sampled positions. A search checks its node limit only from depth 2, so in rare cases a label uses more nodes than its hard limit; the trial records the real count for each sampled position. An earlier test run measured the 20k label at 3.9 times the 5k cost, but not on this data. The 20k label has a soft limit of 20,000 nodes and a hard limit of 80,000. The relabeling averaged ${byRelabel("29,560")} nodes and depth ${byRelabel("8.62")}. The label files' SHA-256 hashes are in each analysis's provenance.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Error measure.")} A label's win chance is ${math(winChance)}. Its error is the squared gap between that win chance and the game's result (1, 0.5 or 0). A position's ${strong("gain")} is its 5k error minus its 20k error. Net 1 was trained on a different target: 0.75 × σ(score / 145) + 0.25 × result, with squared error. Our measure scores labels against the result alone, not against that training target. Log-loss and refitted scales are reported as checks.`,
    },
  ],
};

const deeperLabels: Section = {
  id: "deeper-labels",
  title: "Deeper labels fit the results better (C0)",
  blocks: [
    {
      kind: "table",
      id: "label-error",
      caption: text`The error of each label set against the game results, on all 48,985,510 positions.`,
      columns: ["Measure", "5k label", "20k label", "Cut"],
      rows: [
        [
          "Squared error, scale 145",
          "0.077545",
          {
            value: "0.075674",
            derivation: {
              kind: "difference",
              of: [0.077545, 0.0018714],
              label: "20k squared error = 5k error less the gain",
            },
          },
          "2.413%",
        ],
        ["Log-loss, scale 145", "0.421964", "0.416556", "1.281%"],
        [
          "Log-loss, each set's best scale (130 for 5k, 135 for 20k)",
          "0.421153",
          "0.416096",
          {
            value: "1.20%",
            derivation: { kind: "relative-cut", of: [0.421153, 0.416096], label: "Best-scale log-loss cut" },
          },
        ],
      ],
      source: gross,
    },
    {
      kind: "paragraph",
      text: text`${see("label-error")} gives the cut. With each set's own best squared-error scale (130 for both, fitted on one position in eight), the squared errors are ${byScale("0.077281")} and ${byScale("0.075497")}, a cut of 2.31%. The log-loss scales were tried on all positions, from 120 to 150 in steps of 5. The cut of ${byType("2.41%")} comes from one relabeling, measured by three analysis programs. That checks the arithmetic, not the finding.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The gain is net, not gross.")} The deeper label moved toward the game's result in ${byGross("62.08%")} of positions, away from it in ${byGross("33.72%")}, and stayed unchanged in ${byGross("4.20%")}. The net gain is ${byGross("27.04%")} of the gross gain. A deeper label is better on average, not in every position. A single game result is also a noisy judge of any one label.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The results are from games played at 5,000 nodes.")} Relabeling makes the score deeper, but the result stays as the shallower search's game produced it. So the 2.41%, the shares in ${see("concentration")} and the trial in ${see("trial")} all measure agreement with the outcomes of 5,000-node play.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Confidence interval.")} The trial's sample (${see("trial")}, ${byTotals("2,041,949")} positions from ${byTotals("1,161,113")} games) has its own figure: an error cut of ${byTotals("2.36%")}. Its 95% interval, clustered by whole games, is ${byTotals("2.31% to 2.41%")}. A 200-resample bootstrap by game gives 2.31% to 2.40%. The full set's 2.41% has no interval yet, because it also needs the error of the 5,000-node loss. It cannot be scaled from the sample's interval, because the full set has many more positions per game. The full set's absolute gain is ${byType("187.1")} × 10⁻⁵, with a standard error of 0.5 × 10⁻⁵ and a 95% interval of about 186.1 to 188.1 × 10⁻⁵. Standard errors in the analysis come from blocks of 20,000 consecutive positions in game order, so related positions from one game mostly fall in the same block.`,
    },
    {
      kind: "table",
      id: "gain-by-group",
      caption: text`The error cut at scale 145 by number of men, by the side to move's move count, and by the size of the 5k score.`,
      columns: ["Group", "Share of positions", "Error cut"],
      rows: [
        ["0–5 men", "4.1%", "4.30%"],
        ["6–8 men", "13.1%", "4.12%"],
        ["9–12 men", "18.4%", "4.09%"],
        ["13–16 men", "16.2%", "3.47%"],
        ["17–20 men", "13.9%", "2.97%"],
        ["21–24 men", "12.9%", "2.37%"],
        ["25–28 men", "12.8%", "1.59%"],
        ["29–32 men", "8.6%", "0.95%"],
        ["0–5 moves", "0.2%", "7.57%"],
        ["6–10 moves", "3.0%", "13.10%"],
        ["11–15 moves", "5.0%", "5.06%"],
        ["16–20 moves", "12.3%", "3.32%"],
        ["21–25 moves", "15.4%", "2.60%"],
        ["26–30 moves", "17.8%", "2.05%"],
        ["31–35 moves", "18.7%", "1.91%"],
        ["36–40 moves", "14.9%", "2.07%"],
        ["41–50 moves", "11.8%", "2.54%"],
        ["51+ moves", "1.0%", "3.45%"],
        ["score 0–25", "11.4%", "1.94%"],
        ["score 26–75", "16.0%", "2.09%"],
        ["score 76–150", "17.8%", "2.52%"],
        ["score 151–300", "20.3%", "3.04%"],
        ["score 301–600", "19.3%", "2.80%"],
        ["score 601+", "15.2%", "1.36%"],
        ["All", "100%", "2.41%"],
      ],
      source: gainByType,
    },
    {
      kind: "paragraph",
      text: text`The move count in ${see("gain-by-group")} is pseudo-legal: it ignores pins and castling. The trial uses legal moves.`,
    },
    {
      kind: "boards",
      note: text`How the two counts differ. This is an illustration, not a position from our data.`,
      boards: [
        {
          name: "A pinned knight",
          fen: "rnbqk2r/pppp1ppp/4pn2/8/1bPP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 2 4",
          lastMove: ["f8", "b4"],
          text: text`The bishop on b4 pins the knight on c3 to White's king, so the knight has no legal move. A pseudo-legal count includes its five moves anyway: 32 moves here, against 27 legal ones.`,
        },
      ],
    },
    {
      kind: "paragraph",
      text: text`Of the positions with 6 to 10 moves, 96.4% have 12 men or fewer. Few moves might therefore only mark a late ending. But the other ${byType("52,091")} positions in that group, with 13 men or more, still show a 7.8% cut, against 1.59% to 3.47% for the rows with 13 to 28 men. This hints that the number of moves matters beyond the stage of the game. It is not proof. The comparison by type holds stage, men and material fixed, and it leaves this open: few-moves gained more than similar positions, but not clearly by more than our margin (${see("types")}).`,
    },
  ],
};

const concentrationSection: Section = {
  id: "concentration",
  title: "The gain is concentrated, mostly as uneven changes predict (C1, weak form)",
  blocks: [
    {
      kind: "paragraph",
      text: text`Sort the positions by how far the win chance moved between the two labels. The most-changed 5% moved by at least ${byScale("8.0 points")}, 10% by ${byScale("5.6 points")}, 20% by ${byScale("3.4 points")}, 30% by ${byScale("2.3 points")}, and half by about 1.0 point. ${see("concentration-table")} and ${see("concentration-figure")} give the share of the gain they hold.`,
    },
    {
      kind: "paragraph",
      text: text`Here is one such position from Stone's own games, drawn at random (${see("example-rule")}), and the position one ply later. It is among the 10% whose labels changed most, and also among the 10% whose win chance swung most on the next ply. At 5,000 nodes, Stone gave White a ${byExamples("46.7%")} win chance; at 20,000 nodes, ${byExamples("35.3%")}. One ply later, a 5,000-node search already gave ${byExamples("39.0%")}, most of the way to the deeper score.`,
    },
    {
      kind: "boards",
      note: text`Example 1, before and after Black's move. Scores are in centipawns from White's view, with White's win chance in parentheses. The highlighted squares show the move. The game was drawn.`,
      boards: [
        {
          name: "The position",
          fen: "rn2kb1r/pp3p1p/2pp1npP/3Pp1B1/P5b1/2NB2N1/1PP3P1/R3K2R b KQkq - 2 15",
          scores: [
            { search: "Stone at 5,000 nodes", score: stoneScore(["-19", "46.7"]) },
            { search: "Stone at 20,000 nodes", score: stoneScore(["-88", "35.3"]) },
          ],
          text: text`The deeper search moved White's win chance by about 11 points.`,
        },
        {
          name: "One ply later",
          fen: "rn2k2r/pp2bp1p/2pp1npP/3Pp1B1/P5b1/2NB2N1/1PP3P1/R3K2R w KQkq - 3 16",
          lastMove: ["f8", "e7"],
          scores: [{ search: "Stone at 5,000 nodes", score: stoneScore(["-65", "39.0"]) }],
          text: text`After 15...Be7, the win chance has swung ${byExamples("7.8 percentage points")} (from unrounded values). The game's own search had already made this score, so the sign costs nothing extra.`,
        },
      ],
    },
    {
      kind: "paragraph",
      text: text`One position shows what the swing looks like. It does not show that the swing predicts the gain; ${see("trial")} measures that.`,
    },
    {
      kind: "table",
      id: "concentration-table",
      caption: text`The share of the total gain held by the most-changed positions, measured and as the null model predicts.`,
      columns: ["Most-changed share", "Share of the gain", "Share predicted by squared change alone"],
      rows: [
        ["5%", "45.7%", "67.2%"],
        ["10%", "62.8%", "80.1%"],
        ["20%", "81.2%", "91.4%"],
        ["30%", "90.4%", "96.2%"],
        ["50%", "98.1%", "99.4%"],
      ],
      source: gross,
    },
    {
      kind: "figure",
      id: "concentration-figure",
      caption: text`The measured share of the gain (solid) lies below the null model's (dashed): most of the concentration is what uneven label changes produce by themselves. Random picks would hold their own share.`,
      chart: {
        kind: "lines",
        xLabel: "Most-changed share of positions",
        yLabel: "Share of the gain",
        unit: "%",
        series: [
          { label: "Measured", kind: "measured", points: [[5, 45.7], [10, 62.8], [20, 81.2], [30, 90.4], [50, 98.1]] },
          { label: "Null model", kind: "reference", points: [[5, 67.2], [10, 80.1], [20, 91.4], [30, 96.2], [50, 99.4]] },
          { label: "Random picks", kind: "reference", points: [[5, 5], [10, 10], [20, 20], [30, 30], [50, 50]] },
        ],
      },
      source: gross,
    },
    {
      kind: "paragraph",
      text: text`${strong("The null model.")} Suppose that, given both labels, the expected game result equals the 20k win chance. Then a position's expected gain equals its squared change in win chance. On that measure alone, the top 10% would hold ${byGross("80.1%")} of the gain, more than the ${byGross("62.8%")} measured. The total gain divided by the total squared change is ${byGross("1.080")}.`,
    },
    {
      kind: "paragraph",
      text: text`What the data supports is therefore narrow. ${strong("A few positions' labels change a lot, and those few carry most of the gain.")} Sorting by the size of the change makes concentration close to automatic, so this is not evidence of a special kind of position. It is also a ceiling: which positions change is known only after the deep search. ${see("trial")} asks whether the change can be predicted. Whether it follows chess types is in ${see("types")}.`,
    },
    {
      kind: "boards",
      note: text`The first four positions drawn from the 10% whose labels changed most. Scores are in centipawns from White's view, with White's win chance in parentheses.`,
      boards: [
        drawn(1, "rn2kb1r/pp3p1p/2pp1npP/3Pp1B1/P5b1/2NB2N1/1PP3P1/R3K2R b KQkq - 2 15", ["-19", "46.7"], ["-88", "35.3"], "The game was drawn."),
        drawn(2, "2kr4/1p1b1pbN/p1n1p2n/6P1/2PpP2p/P2P4/1P2B1P1/R4R1K b - - 0 19", ["+68", "61.5"], ["+127", "70.6"], "The game was drawn."),
        drawn(3, "r1b1qknr/ppp3b1/3p4/1B2np1p/8/2N1P2Q/PPP2PPP/R1B2RK1 b - - 0 16", ["-134", "28.4"], ["-177", "22.8"], "The game was drawn."),
        drawn(4, "r1bq1rk1/1pp2pb1/5n1p/p2pn3/P7/1Q2PPPN/1PPN3P/R1B1KB1R w KQ - 0 13", ["-74", "37.5"], ["-33", "44.3"], "Black won the game."),
      ],
    },
    {
      kind: "boards",
      note: text`The first four positions drawn from the other 90%, shown the same way. The draw's rule and all 48 positions are in ${see("example-rule")}.`,
      boards: [
        drawn(25, "1r3r1k/p5pp/3q1p2/1Npp4/P3p1Q1/3nP1P1/1P1N1PKP/6R1 b - - 3 26", ["-415", "5.4"], ["-444", "4.5"], "Black won the game."),
        drawn(26, "8/2p2p1k/1p2n3/1P5p/3rPr1P/4QBK1/8/8 w - - 4 57", ["-120", "30.4"], ["-117", "30.9"], "Black won the game."),
        drawn(27, "1rb1kbnr/p1pp1ppp/4pq2/1p6/2PPPB2/5nPP/PP2NK2/RN1Q1B1R b k - 3 9", ["-115", "31.2"], ["-116", "31.0"], "Black won the game."),
        drawn(28, "1k6/1p3p1p/3r1p1P/pPbNp3/2P1P1b1/5N2/2P3P1/1K2R3 b - - 1 31", ["-7", "48.8"], ["-5", "49.1"], "Black won the game."),
      ],
    },
    {
      kind: "paragraph",
      text: text`${strong("Intervals.")} On the trial's half B (${see("trial")}), a different and smaller sample, the ceiling is 61.5% [60.2, 62.8] at 10%, 80.7% [79.8, 81.5] at 20% and 89.9% [89.4, 90.4] at 30%. These are 95% intervals by whole games. The full-set figures above have no intervals of their own.`,
    },
  ],
};

const seedRows: readonly (readonly [string, string, string, string, string])[] = [
  ["2", "+43.80", "626", "925", "449"],
  ["3", "+44.16", "620", "937", "443"],
  ["4", "+58.45", "653", "928", "419"],
  ["5", "+48.19", "631", "937", "432"],
  ["6", "+35.86", "629", "890", "481"],
  ["7", "+44.12", "652", "883", "465"],
  ["8", "+36.32", "629", "897", "474"],
  ["9", "+33.24", "605", "929", "466"],
  ["10", "+50.15", "658", "891", "451"],
  ["11", "+80.10", "700", "919", "381"],
  ["12", "+57.25", "665", "909", "426"],
  ["13", "+40.96", "645", "881", "474"],
];

const seedBar = ([seed, nElo]: (typeof seedRows)[number]): Bar => ({ label: `Seed ${seed}`, value: Number(nElo) });

const matches: Section = {
  id: "matches",
  title: "One deeper limit for every position, in matches (C2)",
  blocks: [
    {
      kind: "paragraph",
      text: text`${strong("Result: C2 holds at 50,000 nodes a move.")} Nets trained on 20,000-node labels beat nets trained on 5,000-node labels by a mean of ${bySeeds("+47.72")} nElo at 50,000 nodes. The 95% interval is ${bySeeds("+39.53")} to ${bySeeds("+55.91")} (sd between seeds ${bySeeds("12.89")}, standard error ${bySeeds("3.72")}, t 12.82 on 11 degrees of freedom). The source is a path-free copy of the run's records, recounted from the games, which also gives each seed's wins, draws and losses (${see("seed-results")}, ${see("seed-figure")}).`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The rule, fixed before any game")} (${code("abf992c")}, 08:44:51; ${pullRequest(298)}): adopt 20k if the mean over the twelve pairs is at least +5 nElo with a one-sided t of at least ${bySeeds("1.796")}. It passed. The run finished at 13:26:13.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Setup.")} Twelve pairs of nets, seeds 2 to 13, one net trained on each label set. Each pair played 1,000 game pairs at 50,000 fixed nodes a move, with a 16 MB hash and one thread. The two nets of each pair trained on the same 48,985,510 positions in the same order. The run checked all 12 pairs: each pair's two training files are "${bySeeds("identical outside the score")}".`,
    },
    {
      kind: "table",
      id: "seed-results",
      caption: text`Each pair's result for the 20,000-node net against the 5,000-node net, 1,000 game pairs each.`,
      columns: ["Seed", "nElo", "Wins", "Draws", "Losses"],
      rows: seedRows,
      source: seeds,
    },
    {
      kind: "figure",
      id: "seed-figure",
      caption: text`The mean over the twelve pairs, with its 95% interval, then each pair. Every pair is positive, and the smallest is more than six times the rule's +5 nElo (dashed).`,
      chart: {
        kind: "bars",
        valueLabel: "nElo, 20k nets against 5k nets",
        unit: "",
        bars: [{ label: "Mean", value: 47.72, interval: [39.53, 55.91] }, ...seedRows.map(seedBar)],
        reference: { label: "Rule: +5", value: 5 },
      },
      source: seeds,
    },
    {
      kind: "paragraph",
      text: text`Across all 24,000 games, the 20,000-node nets won ${bySeeds("7,713")}, drew ${bySeeds("10,926")} and lost ${bySeeds("5,361")}. There was no crash, illegal move or time loss. Every pair was positive. The smallest pair, +33.24, is still more than six times the rule's +5.`,
    },
    { kind: "paragraph", text: text`${strong("What it does not show:")}` },
    {
      kind: "list",
      items: [
        text`${strong("How much rating it is worth.")} The matches were played at a fixed 50,000 nodes a move, between nets of the same size. Because the nets have the same size and architecture, they should search at about the same speed, so we expect much of the gain to carry over to games on a clock. Gains measured in self-play are usually smaller against other engines and at longer time controls, and we have not measured how large it is there or on a rating list.`,
        text`${strong("It covers labels from v1.0.0's hand-written evaluation only,")} on these 48,985,510 positions. Whether net-made labels gain the same is C7.`,
        text`${strong("The spread is not over starting weights.")} All seeds share the same starting weights, so the spread between seeds covers data order and GPU rounding only. It may understate the real variation between trainings, and t may be too high. The direction is safe: all 12 pairs are positive.`,
        text`${strong("It is not at equal cost.")} The 20k labels cost more nodes to make (${see("setup")}). Whether choosing depth by position makes a stronger net is C6.`,
        text`${strong("It is one depth for every position.")} It says nothing yet about which positions earned the gain.`,
      ],
    },
    {
      kind: "paragraph",
      text: text`${strong("Score scale, a possible confound.")} Search margins are in score units, so a large change in the scale of the nets' scores could explain part of the gain. On ${bySeeds("494,520")} positions held out for validation, the slope of label on net averaged ${bySeeds("1.0305")} for the 5,000-node nets and ${bySeeds("1.0058")} for the 20,000-node nets. The deeper-label nets' scores are therefore about 2.5% larger. This is an indirect measure. It makes a large scale effect unlikely, but it does not rule out a small one.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Looks during the run.")} The engine session saw two single-match results by printing the log while the run was going. The rule and the number of matches were already fixed, so this could not change the outcome. Both looks are listed in the register of looks (${see("reproducibility")}).`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Seed 1 takes no part.")} Two 5,000-node nets trained with it had already played each other before the rule was fixed, and one scored +12.0 ± 10.8 nElo against its twin ${cite("stone-roadmap")}. That one match suggests that two trainings on identical labels can differ measurably, but it doesn't measure by how much. It is why the rule asks for twelve pairs.`,
    },
  ],
};

const trialRows: readonly (readonly [string, string, string, string])[] = [
  ["Ceiling: largest actual change (known only after the deep search)", "61.5% [60.2, 62.8]", "80.7% [79.8, 81.5]", "89.9% [89.4, 90.4]"],
  ["Win-chance next-ply swing", "47.9% [46.4, 49.4]", "60.1% [58.5, 61.6]", "68.5% [67.1, 70.0]"],
  ["Next-ply swing (in centipawns)", "36.6% [35.2, 38.0]", "51.5% [50.0, 53.1]", "60.1% [58.5, 61.7]"],
  ["Win-chance movement", "22.1% [20.8, 23.5]", "37.7% [36.3, 39.3]", "50.7% [49.3, 52.2]"],
  ["Win-chance static-search gap", "20.1% [18.9, 21.5]", "36.9% [35.5, 38.4]", "50.7% [49.3, 52.2]"],
  ["Murphy's trigger: score moved more than 30 cp, or best move changed", "12.7% [11.6, 13.9]", "25.1% [23.7, 26.4]", "35.3% [33.8, 36.6]"],
  ["Score near zero", "11.9% [10.7, 13.0]", "26.4% [25.0, 27.9]", "42.6% [41.2, 44.2]"],
  ["Few legal moves", "9.9% [9.3, 10.6]", "17.7% [16.8, 18.7]", "25.2% [24.1, 26.2]"],
  ["Best move changed", "9.8% [8.8, 10.7]", "19.7% [18.5, 20.9]", "29.1% [27.7, 30.3]"],
  ["Few men", "6.3% [5.8, 6.7]", "13.6% [12.8, 14.4]", "21.9% [20.7, 22.9]"],
  ["Random", "9.6% [8.7, 10.5]", "19.0% [17.8, 20.3]", "29.5% [28.1, 31.0]"],
];

const trial: Section = {
  id: "trial",
  title: "Predicting the gain cheaply (C3)",
  blocks: [
    {
      kind: "paragraph",
      text: text`${strong("The question.")} Before paying for the 20,000-node search, can a signal from the 5,000-node search or the board pick the positions whose label error falls most?`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Sample.")} The sample is one training position in 24 (seed 1), ${byTrial("2,041,949")} positions, split by game into two halves: half A, ${byTrial("1,022,600")} positions, chooses the signals; half B, ${byTrial("1,019,349")} positions from ${byTrial("579,876")} games, reports them. Every position was searched again at 5,000 nodes. The trial stops unless that search reproduces the stored score, depth and best move exactly. Positions with only one legal move (${byTrial("515")}, or ${byTrial("0.03%")}) stay in the totals but are never picked.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Times")} (28 December 2026, UTC−6). The reading of the result was written down at 13:34:01, before any output existed (${code("reading-before-run.md")}). The trial ran from 13:34:10 to 13:48:18, and the analysis finished at 13:51:15.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Measure.")} Each signal picks 10%, 20% or 30% of half B's positions. Its score is the share of half B's total gain (5,000 → 20,000 nodes) that those positions hold. Intervals are 95%, from ${byTrial("1,000 resamples")} of whole games (${see("trial-table")}, ${see("trial-figure")}).`,
    },
    {
      kind: "table",
      id: "trial-table",
      caption: text`The share of half B's gain held by the positions each signal picks, with 95% intervals by whole games.`,
      columns: ["Signal", "10% picked", "20% picked", "30% picked"],
      rows: trialRows,
      source: report,
    },
    {
      kind: "figure",
      id: "trial-figure",
      caption: text`The best signal against the ceiling and random picks (dashed), with three of the simpler signals. Whiskers are 95% intervals by whole games.`,
      chart: {
        kind: "lines",
        xLabel: "Share of positions picked",
        yLabel: "Share of half B's gain",
        unit: "%",
        series: [
          { label: "Ceiling", kind: "reference", points: [[10, 61.5, [60.2, 62.8]], [20, 80.7, [79.8, 81.5]], [30, 89.9, [89.4, 90.4]]] },
          { label: "Win-chance next-ply swing", kind: "measured", points: [[10, 47.9, [46.4, 49.4]], [20, 60.1, [58.5, 61.6]], [30, 68.5, [67.1, 70]]] },
          { label: "Murphy's trigger", kind: "measured", points: [[10, 12.7, [11.6, 13.9]], [20, 25.1, [23.7, 26.4]], [30, 35.3, [33.8, 36.6]]] },
          { label: "Random", kind: "reference", points: [[10, 9.6, [8.7, 10.5]], [20, 19, [17.8, 20.3]], [30, 29.5, [28.1, 31]]] },
          { label: "Few legal moves", kind: "measured", points: [[10, 9.9, [9.3, 10.6]], [20, 17.7, [16.8, 18.7]], [30, 25.2, [24.1, 26.2]]] },
          { label: "Few men", kind: "measured", points: [[10, 6.3, [5.8, 6.7]], [20, 13.6, [12.8, 14.4]], [30, 21.9, [20.7, 22.9]]] },
        ],
      },
      source: report,
    },
    {
      kind: "paragraph",
      text: text`The other signals, score movement and the static-search gap in centipawns, are in the trial's report. The engine session recomputed five rows from the trial's signals with separate code: the ceiling, both win-chance signals, few legal moves and few men. Its figures agree within 0.2 points, where ties are broken differently.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Definitions")} (from the trial's code). The win chance is`,
    },
    { kind: "equation", math: winChanceDefinition },
    {
      kind: "paragraph",
      text: text`Scores are in centipawns, from the side to move's view. "Previous" is the depth before the last completed one, in the same 5,000-node search. "Next" is the stored score of the search one ply later in the same game, clipped to ±1,500; it is from the opponent's view. Each signal picks the highest values first, unless it says otherwise:`,
    },
    {
      kind: "list",
      items: [
        text`${strong("Score movement:")} |score − previous depth's score|.`,
        text`${strong("Win-chance movement:")} |W(score) − W(previous depth's score)|.`,
        text`${strong("Best move changed:")} 1 if the best move differs from the previous depth's, otherwise 0.`,
        text`${strong("Next-ply swing:")} |score + next|. It is a sum because next is from the opponent's view.`,
        text`${strong("Win-chance next-ply swing:")} |W(score) − W(−next)|.`,
        text`${strong("Static-search gap:")} |static evaluation − score|.`,
        text`${strong("Win-chance static-search gap:")} |W(static evaluation) − W(score)|.`,
        text`${strong("Few legal moves:")} fewest legal moves first.`,
        text`${strong("Few men:")} fewest men first.`,
        text`${strong("Score near zero:")} smallest |score| first.`,
        text`${strong("Murphy's trigger:")} it fires when |score − previous depth's score| is strictly more than 30 cp, or when the best move differs from the previous depth's. A position with no previous depth (${byTrial("55")}) never fires. Positions where it fires come first, ordered by score movement, and the rest follow in the same order. 20.33% of all positions moved more than 30 cp, so at 10% and 20% those positions fill the pick, and the trigger's row equals score movement. The best-move part matters only at 30%.`,
        text`${strong("Random:")} a fixed hash of the position's index.`,
      ],
    },
    {
      kind: "paragraph",
      text: text`Ties in every signal are broken by a second fixed hash of the index. A position with no previous depth (55) or no next score (734) counts as 0 for the signals that need it.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("No winner by the fixed rule.")} The rule named the best signal on half A, then required it to beat the runner-up on half B. At every size the two were level on half B: at 10%, the gap was ${byTrial("[0.0, 0.0]")} points, because the best pair picked the same positions as the single signal; at 20%, it was ${byTrial("[-0.2, 1.1]")}; at 30%, it was ${byTrial("[-0.9, 1.9]")}. Using win-chance next-ply swing alone is ${strong("our decision")}, because it is the simplest of the level options. It is not a test result.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("What it shows.")} A cheap signal does predict much of the gain. Picking 10% of positions by win-chance next-ply swing captures ${byTrial("47.9%")} of the gain, against ${byTrial("9.6%")} for random picks and a ceiling of ${byTrial("61.5%")}. That signal is how far the win chance moves from this position's 5,000-node score to the next ply's 5,000-node score in the same game. Our engine searches every move of its own games and stores the score, so the next position's score is already there and the signal costs no extra search. 734 of the 2,041,949 positions had no next score. The two boards near the start of ${see("concentration")} show one such swing.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("How it is read")} (written before the run). The 12-seed matches (${see("matches")}) made 20,000 nodes the uniform limit. So the positions that gain most from 5,000 to 20,000 nodes become only a ${strong("hypothesis")} about where more than 20,000 nodes might help. The trial does not test that.`,
    },
    { kind: "paragraph", text: text`${strong("Limits:")}` },
    {
      kind: "list",
      items: [
        text`${strong("The labels come from v1.0.0's hand-written evaluation,")} not from a net.`,
        text`${strong("The error is measured against games played at 5,000 nodes.")} Relabeling makes the score deeper but leaves the result as the shallower search's game produced it (${see("limits")}).`,
        text`${strong("The next-ply signal is not fully independent of the result.")} Its score comes from later in the same game, and that game produced the result. A check that uses no results at all is the share of the squared label change, the "change" column in the trial's report. On it, next-ply swing picks ${byTrial("37.2%")} of the squared change with 10% of positions, against ${byTrial("10.1%")} for random picks.`,
        text`${strong("Some next-ply scores are imperfect.")} ${byTrial("14,065")} of ${byTrial("2,041,215")} came from searches cut by the hard limit. A mate as the next score is clipped to ±1,500.`,
        text`${strong("Better labels are not yet stronger nets.")} The trial shows where labels move closer to the results of 5,000-node games, not that a net trained on mixed depths is stronger (${see("next")}).`,
      ],
    },
  ],
};

const positionTypesPaper: Link = { label: "the position types paper", href: "/archive/position-types-2.0.0" };

const evidenceFolder = "/archive/label-depth-by-position/evidence";
const evidenceFile = (label: string, set: string, file: string): Link => ({ label, href: `${evidenceFolder}/${set}/${file}` });
const forecastFiles = {
  first: evidenceFile("the engine session's first forecast", "forecasts", "forecast-first-proof-murphy-engine.md"),
  second: evidenceFile("its second", "forecasts", "forecast-first-proof-2-murphy-engine.md"),
  paper: evidenceFile("the paper session's forecast", "forecasts", "forecast-first-proof-website-murphy.md"),
  record: evidenceFile("their record", "forecasts", "forecast-record.tsv"),
} as const;
const partlyKnownList = evidenceFile("A list written before this run", "partly-known", "partly-known-types.md");
const registerOfLooks = evidenceFile("our register", "register-of-looks", "register-of-looks.tsv");

const isThinShieldMember = (board: TypeBoard) => board.type === "thin-shield" && board.role === "member";

const thinShieldBoards = (board: TypeBoard): BoardsBlock => ({
  kind: "boards",
  note: text`thin-shield, the type whose deeper labels gained most, in a position from Stone's own games. It is this type's first board in ${positionTypesPaper}, which shows boards for every type. The highlighted squares show the last move.`,
  boards: [
    {
      ...typeBoardData(board, typeKeyNames(board.type)),
      name: "thin-shield",
      text: text`Black's king on h8 has no pawn on its 2nd or 3rd rank on the three nearest files. White has a queen, and White's knight on g5 and bishop on h7 each attack a square next to the king. Drawn from Stone's self-play: game ${board.game.id}, ply ${String(board.game.ply)}.`,
    },
  ],
});

const thinShieldMember = positionTypeExamples2.boards.find(isThinShieldMember);

const typeRows: readonly (readonly [string, string, string, string])[] = [
  ["thin-shield", "+111%", "+101% to +121%", "yes"],
  ["advanced-passer", "+73%", "+65% to +81%", "yes"],
  ["king-in-center", "+70%", "+63% to +77%", "yes"],
  ["pawn-on-seventh", "+59%", "+54% to +64%", "yes"],
  ["safe-checks", "+48%", "+42% to +54%", "yes"],
  ["space-edge", "+44%", "+32% to +56%", "no"],
  ["imb-exchange", "+31%", "+26% to +37%", "no"],
  ["imb-piece-for-pawns", "+30%", "+23% to +37%", "no"],
  ["locked-center", "−30%", "−36% to −23%", "yes"],
  ["kings-uncastled", "−38%", "−43% to −32%", "yes"],
  ["symmetric-pawn-files", "−52%", "−58% to −46%", "yes"],
];

const swingRows: readonly (readonly [string, string, string, string])[] = [
  ["Next-ply swing, top 10%", "10%", "47.9%", "4.8 times"],
  ["Next-ply swing, top 20%", "20%", "60.1%", "3.0 times"],
  ["Next-ply swing, top 30%", "30%", "68.5%", "2.3 times"],
  ["Next-ply swing, as many positions as the six types", "19.6%", "59.2%", "3.0 times"],
  ["The six chosen types together", "19.6%", "29.8%", "1.5 times"],
  ["thin-shield, the best tested type", "3.1%", "6.7%", "2.2 times"],
  ["king-in-center", "4.9%", "9.1%", "1.9 times"],
  ["advanced-passer", "4.8%", "8.7%", "1.8 times"],
  ["space-edge", "1.4%", "2.2%", "1.6 times"],
  ["pawn-on-seventh", "6.2%", "8.4%", "1.4 times"],
  ["safe-checks", "3.2%", "3.8%", "1.2 times"],
];

const types: Section = {
  id: "types",
  title: "Which kinds of position gain (C4)",
  blocks: [
    {
      kind: "paragraph",
      text: text`We asked whether the positions that gain can be named in chess terms. The names are the types of our position types list, version 2.0.0 ${cite("position-types-paper")}. Each type's rule is checked by a program from the board and the side to move. This run uses the ${byDepthGain("48,985,510")} positions that have both labels. The position types paper counts types over all 108,631,760 training positions of the same network, so its shares may differ from the ones here.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("How we measured it.")} The gain of a position is how much closer its 20,000-node label is to the game's result than its 5,000-node label, in squared error. Some types gain simply because they are common at a stage of the game that gains. So we compared each type with other positions that have the same stage, number of men and material difference. The figure below is the gain beyond those similar positions.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The rules were fixed first.")} They were public before the run ${cite("stone-experiments-run")}, and the run was entered in ${registerOfLooks} before it started. Whole games were split into two halves. One half ranked the types and chose a set. The other half was used once, to test every type. A type counts as different only if its whole interval is beyond 20% of the average gain, because with this many positions almost any difference would pass a plain test. Each interval is widened, by Holm's method, to allow for having tested 26 types. Together they are not one joint 95% set.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The result.")} The average gain over all positions is ${byShares("0.00187")}, a cut of ${byType("2.41%")} in squared error. Each figure in ${see("types-table")} is a type's extra gain over similar positions, divided by that average. So ${byShares("+111%")} means an extra gain about as large as the average gain itself. It does not mean 111% more than similar positions gain. These are differences in how well labels fit results, not in strength.`,
    },
    {
      kind: "table",
      id: "types-table",
      caption: text`The eleven types whose deeper labels gain clearly more or clearly less than similar positions, with each type's interval at Holm's level, by whole games.`,
      columns: ["Type", "Extra gain, as a share of the average gain", "Interval", "Partly known before?"],
      rows: typeRows,
      source: shares,
    },
    {
      kind: "paragraph",
      text: text`Of the other 15 types tested, nine gain about as much as similar positions, and six are not settled. Four more were not tested. imb-queen-v-two-rooks and imb-queen-v-three-minors are too rare. edge-few-pawns and extra-piece-ending make up more than half of the positions they would be compared with, so there is too little left to compare. The list's 11 context types describe stage, men and material, so they define the comparison and are not tested.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("What it suggests.")} Five of the eight types that gain more are sharp: a king under fire, or a pawn close to queening. A short search can stop before such a position is decided. The other three don't fit that picture. space-edge is a strategic type, and the two imbalances are positions where the usual values of the pieces are least reliable. Of the three types that gain less, locked-center and symmetric-pawn-files are slow. The third, kings-uncastled, holds mostly early positions, far from the result: there the label changes more than average, but less of the change goes toward the result. One type that we think of as sharp, kings-opposite-wings, gained no more than similar positions. This is our reading. The run did not test it.`,
    },
    ...(thinShieldMember === undefined ? [] : [thinShieldBoards(thinShieldMember)]),
    {
      kind: "paragraph",
      text: text`${strong("Partly known.")} Before the list was written, we had seen the gain by number of men, by number of legal moves and by size of score. ${partlyKnownList}, by our own records, names the types that follow those groups. All five of the largest gains are on it because of score, and our comparison adjusts for stage, men and material, but not for score. The list says the run would also adjust for score. The final comparison did not. So part of their gain may belong to the size of the score. We count only space-edge, imb-exchange and imb-piece-for-pawns as new findings.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The set we chose.")} By the rule, the chosen set is thin-shield, advanced-passer, king-in-center, pawn-on-seventh, safe-checks and space-edge. Together they cover ${byShares("19.6%")} of positions. All six passed in the second half. The next type in order would have taken the set past our limit of 25%.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Types against the swing.")} Knowing a position's type helps, but the next-ply swing of ${see("trial")} helps more. For each pick in ${see("types-against-swing")}, we divide the share of the gain it holds by the share of positions it picks. Random picks score about 1. Both shares use the raw gain, without the comparison with similar positions.`,
    },
    {
      kind: "table",
      id: "types-against-swing",
      caption: text`The share of the gain held by the swing's picks and by the chosen types, against the share of positions each picks. The two rows for as many positions as the six types are from the confirming half of the games, the swing's 10%, 20% and 30% rows from the trial's held-out sample, and the single types from all ${byDepthGain("48,985,510")} positions.`,
      columns: ["Picked by", "Share of positions", "Share of the gain", "Gain for its size"],
      rows: swingRows,
      source: shares,
    },
    {
      kind: "paragraph",
      text: text`Over the same number of positions, the swing holds about twice as much of the gain as the six chosen types together. In the half of the games that was not used to choose them, the six types cover ${byShares("19.6%")} of positions and hold ${byShares("29.8%")} of the gain (${byShares("95% interval 29.5% to 30.1%")}). The same number of positions with the largest swing hold ${byShares("59.2%")} (${byShares("58.9% to 59.5%")}). We knew rough figures for both before we worked out these exact ones, and no rule for the comparison was fixed before the first results. It decides nothing by itself. Some things favor the swing. It is a graded signal, so it can be cut at any share, while a type is yes or no. It also uses a score from later in the same game, and that game produced the result the gain is measured against (${see("trial")} gives a check that uses no results). And part of the link is built in, because the swing and the gain both measure how unsettled a score is. Only matches are evidence of strength.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("What we intend to do.")} We intend to use the next-ply swing, not position types, to choose which positions get a deeper search. It needs only the scores that self-play already stores, so it costs no extra search once the games are played. The types keep their use in describing our data and in showing where a net is strong or weak. Matches must still show that this makes a stronger net, and the first of them is planned (${see("next")}). These labels come from the old evaluation, so whether the swing works as well on a network's labels is also open. So is whether types add anything once the swing is known.`,
    },
    { kind: "paragraph", text: text`${strong("What it does not show:")}` },
    {
      kind: "list",
      items: [
        text`${strong("It does not show a stronger net.")} Labels moved closer to results. Only matches between nets can settle whether choosing depth by position makes a stronger one.`,
        text`${strong("The results come from games played at 5,000 nodes.")} Where that player often goes wrong, as in sharp positions, the result can punish the better label. That is more likely to hide gains in sharp positions than to invent them, but the ranking may be off for that reason.`,
        text`${strong("The labels come from Stone's retired hand-written evaluation.")} Labels made by a network may gain in different places. That evaluation judged king safety crudely, so one of our AI advisers expects thin-shield and king-in-center to be the likeliest to shrink. That is a judgment, not a result.`,
      ],
    },
    {
      kind: "paragraph",
      text: text`${strong("What we expected.")} Two AI agents who advise on chess, both named Murphy, wrote forecasts for this step on 28 December 2026, two days before the run. Neither had read the other's. They share one role and one model, so they are not independent judges, and one had seen the earlier figures that his file lists. The second wrote two forecasts, one for his first design and one for the plan's second draft. We compare the later one here and publish both. After they were written, the plan changed: a type is now left out of the average it is compared with, and the 20% margin was added. So the forecasts answer a slightly different question. Both expected thin-shield, king-in-center, safe-checks and advanced-passer to gain more, and locked-center and symmetric-pawn-files to gain less. All of that held. One also expected pawn-on-seventh and imb-piece-for-pawns to gain more, and they did. Both were wrong on kings-opposite-wings, which they expected to gain more, and on opposite-bishops and minor-ending, which they expected to gain less: all three gain about as much as similar positions. Neither expected space-edge or imb-exchange to gain more, or kings-uncastled to gain less. One was also wrong on five types that he expected to gain less, space-edge among them, and the other on rook-ending. The forecasts are published unchanged (${see("reproducibility")}). Their hashes were recorded on 28 December, but only in our own records, so a reader can check that the files match those hashes, not when they were written. Two more forecasts, for labels above 20,000 nodes, stay sealed until that test has run.`,
    },
  ],
};

const next: Section = {
  id: "next",
  title: "Next Steps",
  blocks: [
    {
      kind: "paragraph",
      text: text`${strong("Depth by position, and with net labels (C5 to C7).")} Nothing here shows that choosing depth by position makes a stronger net. Only matches between nets can settle that. Those tests are planned, and their rules were made public in the engine repository before any of them ran ${cite("stone-experiments")}. Each result will be published whichever way it goes. Braun's results are a warning: a learned per-position search allocator made AlphaZero-style chess training worse than a fixed budget ${cite("braun")}. The label measurement will also be repeated with labels made by net 1.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The first match test: the swing against chance.")} Two nets will train on the same positions, with 20,000-node labels on 25% of them and 5,000-node labels on the rest. They differ only in which positions get the deeper labels. For one net, nine tenths of those are the positions with the largest next-ply swing, measured from the 5,000-node scores, and one tenth is drawn at random from the rest. The random tenth gives some deeper labels to positions whose score is steadily wrong, such as fortresses, which show no swing to give them away. It also measures what the swing leaves behind. For the other net, all of them are drawn at random. The two nets then play 1,000 game pairs at 50,000 fixed nodes a move, and the whole comparison is repeated for 48 training seeds. The swing passes if its mean result over the 48 seeds is above zero by a one-sided 95% t-test, read once at the end. If the true gap is 5 nElo, it passes about 84% of the time. The test has not run.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("What the test can and cannot show.")} A pass would show that choosing by the swing beats choosing at random in games at fixed nodes, for these two depths and the old evaluation's labels. If it does not pass, any gain in strength is smaller than this test can reliably see, and the interval will say how large it could still be. Every seed starts from the same weights, so the interval covers the order of the data and the games, not the starting weights. Games in this test rarely reach the endings where a steadily wrong score hides, so a separate check of drawn endings, on the nets of 12 seeds, is reported beside the result and decides nothing. A pass would not show that mixed depths beat one node limit for every position (C6). A later test, with labels made by net 1, asks that: 160,000 nodes for the swing's quarter against 20,000 for every position. That match is not at equal search cost. A match at equal cost follows only if deeper labels win.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("A change of plan.")} The main test was first planned for a chosen set of position types against random positions, on 96 seeds. The swing against random positions was planned beside it, on 12 seeds, with the swing's positions chosen within groups of similar positions. We changed this on 31 December 2026, after seeing the results by type (${see("types")}) and before any net of the test was trained. The swing against random positions is now the main test, on 48 seeds, and the swing chooses from all positions. The matches that would have chosen depth by type are dropped. The current plan records the change ${cite("stone-experiments")}.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The depth of the games.")} The games behind this paper were played at 5,000 nodes (${see("limits")}). The games of our next data set will be played at 20,000 nodes, so one search gives both the label and a result from deeper play. On that data we will test how much the game's result should count beside the score when a net trains: not at all or half, against a quarter today ${cite("stone-experiments")}. Whether deeper games by themselves train a stronger net is not tested.`,
    },
  ],
};

const limits: Section = {
  id: "limits",
  title: "Limits",
  blocks: [
    {
      kind: "list",
      items: [
        text`${strong("One engine, one evaluation.")} The labels come from v1.0.0's hand-written evaluation. A net may gain from depth in different places (C7).`,
        text`${strong("The games are the 5k search's own.")} The 5k search played the games whose results we score against. Results are noisy, and a draw scored 0.5 may hide a won position.`,
        text`${strong("The concentration is a ceiling,")} and most of it follows from the null model (${see("concentration")}).`,
        text`${strong("A better label is not a stronger net.")} Better labels can be harder for a net to learn (${see("earlier-work")}). For one depth for every position, ${see("matches")} found stronger nets at 50,000 nodes a move. For depth by position, only matches between nets can settle it (${see("next")}).`,
        text`${strong("Exclusions shape the sample.")} Checks, captures, mates, large scores and late fifty-move positions are left out. The finding says nothing about them.`,
        text`${strong("The move counts in ")}${see("deeper-labels")}${strong(" are pseudo-legal.")}`,
        text`${strong("The measure is against the result alone,")} not against net 1's training target (${see("setup")}).`,
        text`${strong("Node limits are not exact.")} A search checks its node limit only from depth 2, so in rare cases a label uses more nodes than its hard limit. The trial records the real count.`,
        text`${strong("Two depths only.")} 5k against 20k says nothing about where the gain stops.`,
        text`${strong("The results are from 5,000-node play.")} Every error figure compares a label with the result of a game played at 5,000 nodes. A deeper label is judged against a shallower game's outcome (${see("deeper-labels")}, ${see("next")}).`,
        text`${strong("No nElo figure exists for depth by position.")} ${see("matches")} measures one depth for every position; nothing about depth by position is implied.`,
      ],
    },
  ],
};

const earlierWork: Section = {
  id: "earlier-work",
  title: "Earlier work",
  blocks: [
    {
      kind: "paragraph",
      text: text`Every source below was read on 28 December 2026. We make no claim that the idea is new.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Choosing positions by how much their score changes with depth.")} dangi12012 suggested to "Find positions that drastically change evaluation with engine depth from 15 to 20" and train on them ${cite("dangi12012")}. It is the closest earlier statement of our idea. We found no report that it was tested.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("How deep to label, and evidence that deeper can be worse.")} AndrewGrant wrote "My strongest nets are with 40k nodes per move", and 80k nodes lost Elo. Mixing the two data sets also failed, and he concluded that "80k nodes data is too accurate it seems to be trained on" ${cite("andrewgrant")}. In the same thread, Rebel labeled at fixed depth 6, and found that depth 7 "gave no improvement"; he added that the best depth depends on the evaluation. chrisw suggested depth 9 as a start. jstanback scores Wasp's positions with a 35K-node search, and noted Andrew's finding that deeper scoring was worse. The Stockfish nnue-pytorch wiki describes depth 9 for self-play data as "still … the sweet spot", and says "Better evaluations don't always give better results" ${cite("nnue-pytorch")}.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Relabeling self-play data with a deeper search.")} gladius: "Current best data uses generated games with a fair bit of randomness, then rescored using a d9 pass after the fact" ${cite("gladius")}. connor_mcmonigle argued that rescoring at fixed depth saves no time over playing fixed-depth games; in the same thread, MikeB described Stockfish data chosen where the static evaluation differs from the searched one ${cite("connor-mcmonigle")}. In Stockfish PR #4295, data was filtered with a depth-6 multipv-2 search, dropping positions where either of the two best moves is a capture. It was also rescored with tablebases ${cite("linrock")}.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Spending search unevenly across moves in self-play.")} Wu's "playout cap randomization" runs a full search on a random proportion p of turns (0.25 in the main run), with only those turns recorded for training, and a fast search on the rest. The paper reports that it "clearly outperforms a wide variety of possible fixed values of playouts". The choice is random, not made by position ${cite("wu")}. Braun's AlphaZero-style chess self-play, not NNUE labeling, tried allocating search per position. A learned allocator "trailed comparable non-adaptive training by roughly 60–100 ladder Elo". The authors note that "Easy-to-predict targets can agree with deeper search while teaching little beyond what the network already knows". A concentration-based stopping rule "tended to stop in the very region where more search was useful". The design they kept applies one fixed visit cap, raised in stages, to every recorded move ${cite("braun")}.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Choosing training positions by disagreement.")} Leela Chess Zero's run T60 (started 26 July 2019) "Introduced value focus", and later "Introduced 'diff focus' with q_weight 6.0…"; the page does not define them ${cite("lczero-history")}. Hans Ekbrand's wiki describes value focus as favoring positions with large "Q-deltas": a net trained this way "was much better at finding tactics than its stem net"; a cap was added to "counter the bias towards tactical positions"; and at 10,000 nodes, the cap settings could not be told apart in strength ${cite("ekbrand")}. In general machine learning, Katharopoulos and Fleuret spend more training compute on informative samples ${cite("katharopoulos")}.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Dropping unstable positions instead of searching them deeper.")} Tan and Watkinson Medina drop positions in check, and positions whose static evaluation differs from quiescence search by more than 60 cp, or from a negamax search by more than 70 cp; label depths are not compared ${cite("tan")}. Martin Sedlak labels at 5,000 to 10,000 fixed nodes, and skips positions in check or with a capture as the best move ${cite("sedlak")}. Sapling and sovaz1997 use a hard limit of 5k nodes, and filter out positions with a capture as the best move ${cite("sapling")}. Texel's tuning method fits evaluation to game results through a sigmoid with a fitted scale, the origin of our error measure. Österlund first removed positions whose q-search disagreed with the search, then reversed that, because the q-search "has to deal with them all the time in real games" ${cite("texel")}.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Mixing the search score with the game result.")} Cyanogenoid treats the search value as a teacher, and recommends mixing it with the game result ${cite("cyanogenoid")}. Lc0's run T52 trained on q_ratio · q + (1 − q_ratio) · z ${cite("lczero-history")}.`,
    },
    { kind: "paragraph", text: text`${strong("How our results compare.")}` },
    {
      kind: "list",
      items: [
        text`${strong("One deeper limit for every position.")} ${see("matches")} found that nets trained on 20,000-node labels beat nets trained on 5,000-node labels by +47.72 nElo at 50,000 nodes. AndrewGrant found the opposite one step higher: 80k-node labels lost to 40k. The two results do not conflict directly, because the engine, evaluation and net differ, and node counts are not comparable between engines. But we have not tested beyond 20,000 nodes, and his result is a warning that deeper labels can stop helping.`,
        text`${strong("Choosing positions by depth change.")} dangi12012 suggested choosing positions by how much their score changes between depths. Our ceiling measures that choice after the fact (${see("concentration")}). The positions with the largest change carry most of the gain, but much of that is what uneven label changes would produce by themselves.`,
        text`${strong("Choosing the positions cheaply.")} Picking by the score's swing to the next ply captured 47.9% of the gain with 10% of positions. Which signal is used matters: some simpler ones did no better than random picks (${see("what-didnt-work")}).`,
        text`${strong("Unstable positions.")} Several sources drop positions where the search and the static evaluation or quiescence search disagree. We don't filter on that gap, though we do drop positions in check and those whose best move is a capture or promotion. So we could ask whether such positions gain from deeper search. In the trial, the win-chance gap between static evaluation and search captured ${byTrial("20.1%")} of the gain at 10%, against 9.6% for random picks.`,
        text`${strong("Allocating search by position.")} Braun found that a learned per-position allocator made AlphaZero-style chess training worse than a fixed budget. In Wu's paper (KataGo), the gain came from a random, not a chosen, split. Our trial shows only that labels move closer to the results of 5,000-node games. Until matches between nets are run (${see("next")}), nothing here shows that choosing depth by position makes a stronger net.`,
      ],
    },
    {
      kind: "paragraph",
      text: text`In the sources we read, we did not find a measurement, on one engine's own data, of which positions gain from a deeper label, with rules fixed before each test and a match result for one deeper limit for every position. That is all we claim to add.`,
    },
  ],
};

const reproducibility: Section = {
  id: "reproducibility",
  title: "Reproducibility and the register of looks",
  blocks: [
    {
      kind: "paragraph",
      text: text`Every table and figure links to its data, the code that made it and a provenance file with the SHA-256 of its inputs, programs and outputs. Data are released under CC0 1.0 and programs under MIT.`,
    },
    {
      kind: "list",
      items: [
        text`${strong("Inputs:")} the label files' SHA-256, the engine string, bench and evaluation hash (${see("setup")}), and the games, with their hash list.`,
        text`${strong("Commits:")} the games and 5,000-node scores by ${commit("8c2578b06be2c01fcd1ed35aebf09c31128a5aea")}; the 20,000-node second search by a tool built at ${commit("8f14b2bcedf491cab689f16a22c190d03ac3d0d7")}; the 12-seed run's rule ${commit("33ea413ab88fd4ec48676c48249a7caf66d07f6a", "33ea413")} (${pullRequest(298)}) and engine ${commit("d695a6b705c851c3fb87fdea7419ed6b322e344e")} (with only the net replaced); the trial tool ${commit("e5559258035d281607539f7942fcb75f693e41ee", "e555925")}.`,
        text`${strong("Determinism, 5k:")} the trial stops unless a repeated 5k search reproduces the score, depth and best move exactly.`,
        text`${strong("Determinism, 20k:")} 1,015 positions drawn by seed 2 were searched again at 13:57:21, and every 20,000-node score was reproduced. All 48 example positions' scores were reproduced too. The examples were picked at 13:57:31 and written at 14:02:58.`,
        text`The 2.41% comes from one relabeling; it is not an independent repeat.`,
      ],
    },
    {
      kind: "paragraph",
      text: text`${strong("Rules and looks.")} Times are UTC−6, on 28 December 2026 unless another date is given:`,
    },
    {
      kind: "list",
      items: [
        text`the match rule: ${code("abf992c")} at 08:44:51, merged as ${commit("33ea413ab88fd4ec48676c48249a7caf66d07f6a", "33ea413")} (${pullRequest(298)}) at 08:50:49. The 12-seed run started at 09:39:50;`,
        text`the idea and the first look by position (${see("history")}): the owner's message reached the engine session by 09:27:55. The first measuring program dates from 09:28:11, Murphy's proposal from 09:30:17, and the saved results from 09:31. Before the idea, the engine session had seen one summary comparing the two label sets: 95.8% of scores changed, by 36 cp on average, and 17% changed by more than 50 cp. As far as it knows, nobody had yet looked at the gain position by position. The owner asked for the types to be defined first at 10:11:59;`,
        text`the trial: commit ${commit("e5559258035d281607539f7942fcb75f693e41ee", "e555925")}, built on ${commit("2dfc94897667b84b4d65a2eaf8a0684471088f64", "2dfc948")} (09:45:14). The program's SHA-256 (${code("training-trial.exe")}) is ${code("626e2637843fd7cfd287965f2f47cd9bf71d8e538eee36aa1c87ec970cdb4386")}. Its full hash list, which includes the record of ${see("example-rule")}, was fixed at 11:01:21, before any output existed. An earlier list is kept, and the signal-choosing and judging files have not changed since it;`,
        text`looks at a test's results before it finished: the only ones so far are the engine session's two single-match results seen during the 12-seed run (${see("matches")});`,
        text`looks after a result: one exploratory look on half A after the trial, at mixing the next ply's score into the label. It is not evidence, and it stays out of the findings;`,
        text`the position types: version 2.0.0, frozen on 30 December 2026 at ${commit("f24557b9280c91a2ccb260be444190e058c25709", "f24557b")} (${pullRequest(327)}), before any gain or error was measured by type (${see("deeper-labels")} gives what had been seen by number of men, move count and size of score). Its fingerprint is ${code("85c48c56ed92edd6cfb2260b7b6ad79ebe623b531893c82af1e113ceadb974c4")}. It replaces version 1.0.0, frozen on 29 December 2026 at ${commit("c7f6fc22c7610a50bbe63bad12a34a37bf82070f", "c7f6fc2")} (${pullRequest(320)}), which no result used. We changed the list after the paper's first draft appeared online, and before any result by type was seen. One rule changed, at the owner's request: kings-uncastled now works for Chess960, and also counts kings that have moved along their back rank without castling. Every other type picks the same positions as before;`,
        text`the trial's outputs, by SHA-256, are in its ${code("results.sha256")}: the report ${code("513e12dc792fd63b148deb27952ae18166168be1617b5ca6b5437d9320c9276f")} and the signals ${code("081d221d25b873ecbc7cf7ac4866b6980dd024d307c75dba7ea11756ff5b62ec")} among them;`,
        text`the gain by type (${see("types")}): run once on 30 December 2026, from 16:54:06 to 17:04:04, by the engine's training tool at ${commit("6980d67c359d5f96f6ae615bb28e0cf9407cc200", "6980d67")}. The program's SHA-256 (${code("training.exe")}) is ${code("6dc5ddd7b7a50a88ad99b2f87640006b65757a9235217ce1c3b773c54d662880")}. Its outputs, by SHA-256, are in its ${code("results.sha256")}: the report ${code("5c2888ed1b2c41f81128f97730e3f3896bbb7e15443d1b8d3a22ae2904555138")} and the chosen set ${code("e0f3ac840bca2b7a29715b2ecc722013d5e4f7cc32d72760b930e48c4bdbc6f1")};`,
        text`the gain shares (${see("types")}): run once on 31 December 2026, from 08:33:34 to 08:41:38, by the engine's training tool at ${code("8f2f25d")}, merged as ${commit("9b71a6e4eb42c8311319f065318bb30848738cc9", "9b71a6e")} (${pullRequest(334)}), and registered at 08:33:29. ${evidenceFile("Its report", "gain-share", "report.txt")}'s SHA-256 is ${code("87dad649150d0093e67b690f93f53710a1ad9a0b707cd283d79fdb3f8b775ae0")};`,
        text`the forecasts for the gain by type: ${forecastFiles.first}, ${forecastFiles.second} and ${forecastFiles.paper}, with ${forecastFiles.record}, which gives each forecast's hash as recorded on 28 December 2026;`,
        text`the register of looks by type: a snapshot of ${registerOfLooks}, taken on 31 December 2026, published as it stood. The register is still growing;`,
        text`the example draw: ${see("example-rule")}, whose record copy was hashed at 10:36:24 (SHA-256 ${code("8888744817e848cdd5f20626e7f060f3bc474d5c037c00bdc8e16325caf5071c")}).`,
      ],
    },
  ],
};

const whatDidntWork: Section = {
  id: "what-didnt-work",
  title: "What didn't work",
  blocks: [
    {
      kind: "paragraph",
      text: text`Every test whose rule was fixed in advance is reported here, whichever way it went.`,
    },
    {
      kind: "list",
      items: [
        text`${strong("Not every signal helps.")} The trial (${see("trial")}) compared several simple ways to measure a position. Few legal moves did no better than random picks at 10% (${byTrial("9.9%")} against 9.6%) or at 20% (${byTrial("17.7%")} against ${byTrial("19.0%")}), and did worse at 30%: ${byTrial("25.2%")} [24.1, 26.2] against ${byTrial("29.5%")} [28.1, 31.0]. Few men did worse than random at every size: ${byTrial("6.3%")}, ${byTrial("13.6%")} and ${byTrial("21.9%")}.`,
        text`${strong("Murphy's trigger did only a little better than random:")} ${byTrial("12.7%")}, ${byTrial("25.1%")} and ${byTrial("35.3%")}, against 9.6%, 19.0% and 29.5%.`,
        text`${strong("No single winner.")} By the fixed rule, no signal won at any of the three sizes (${see("trial")}).`,
        text`${strong("Position types as a way to choose label depth.")} No position type picks out the gain as well as the next-ply swing. Over as many positions as the six chosen types, the swing holds ${byShares("59.2%")} of the gain, against ${byShares("29.8%")} for the types (${see("types")}).`,
        text`${strong("Some forecasts failed.")} Both forecasters were wrong on kings-opposite-wings, which they expected to gain more, and on opposite-bishops and minor-ending, which they expected to gain less: all three gain about as much as similar positions. Neither expected space-edge or imb-exchange to gain more, or kings-uncastled to gain less. One was also wrong on five types that he expected to gain less, space-edge among them, and the other on rook-ending (${see("types")}).`,
      ],
    },
  ],
};

const examplesFolder = "/archive/label-depth-by-position/evidence/example-positions";
const examplesAsText: Link = { label: "text", href: `${examplesFolder}/example-positions.txt` };
const examplesAsTable: Link = { label: "a table", href: `${examplesFolder}/example-positions.tsv` };

const exampleRule: Section = {
  id: "example-rule",
  title: "Rule for example positions",
  blocks: [
    {
      kind: "paragraph",
      text: text`Fixed 28 December 2026, before the trial's output existed. Times are those of the engine session's hashed copies, UTC−6.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Population.")} The positions of the trial's reporting half, after the trial's own exclusions. The examples never come from the half used to choose signals. Positions with only one legal move stay in the population. The trial counts them in its totals, although no signal may pick them. (Amended by 10:34:18, hashed copy 12aa06d4….)`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Groups.")} Each position's change is |win chance at 20k − win chance at 5k| at scale 145. It uses the trial's 5k search and the 20k label. The top group is the round(0.10 × N) positions with the largest change, where N is the size of the reporting half; ties go to the lower ${code("index")}. (Amended after 10:34:18; the time is that of the engine session's next hashed copy.) The rest group is every other position.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Order before the draw.")} In each group, positions are sorted by the trial's ${code("index")} column, which is each position's place in the training set: unique and in game order. This replaces (game ID, ply), which is not unique because branch games share a game number. (Amended by 10:34:18, hashed copy 12aa06d4….)`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Seed and generator.")} (Generator amended by 10:34:18, hashed copy 12aa06d4….)`,
    },
    {
      kind: "list",
      items: [
        text`The seed is the first 8 bytes, read big-endian, of SHA-256 of the ASCII string ${code("stone-label-depth-examples-2026-12-28")}.`,
        text`The generator is SplitMix64, with its state set to that seed. One generator is used for both groups: the top group is drawn first, then the rest group.`,
        text`At each draw, n is the number of positions still left in the group's list. Take the next SplitMix64 output x, and pick position i = the high 64 bits of the 128-bit product x × n, counted from 0 in the list.`,
        text`The picked position is removed from the list. The rest keep their ${code("index")} order.`,
        text`The string is fixed now and published with the paper. The draw is run once: it is never redrawn, and no other seed is ever tried.`,
      ],
    },
    {
      kind: "paragraph",
      text: text`${strong("Draw.")} In each group, draw until 24 positions are kept: 24 from the top group and 24 from the rest. At most one position per game in each group; a game and its branch games count as one game. A picked position from a game already used in that group is removed and skipped, and it uses up its generator output. (Amended by 10:34:18, hashed copy 12aa06d4….) There are no other skips. A position that is dull, ugly or awkward stays in.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Use in the paper.")} All 48 positions are published in draw order. The body shows the first 4 of each group, in draw order, not a hand-picked set. A position may be discussed in words, but it may not be replaced. The type definitions are not tuned on these positions. The tagger's blind check uses a separate draw with its own seed string.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The pair one ply apart.")} ${see("concentration")} also shows one of these positions beside the position one ply later. Its rule was added on 28 December 2026, after the trial, by the paper's session, before that session had seen any of the 48. It takes the first position in the top group, in draw order, that is also in half B's top 10% by win-chance next-ply swing; if there were none, the first such position in the rest group. That is Example 1, the first position drawn.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("The 48 positions")} are published in draw order, with the move played, the next position and every score from White's view, as ${examplesAsText} and as ${examplesAsTable}. Examples 1 to 24 are the top group, and 25 to 48 the rest group.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("Recorded for each position:")} draw order and group; the ${code("index")}; the FEN; the game ID (and branch, if any) and ply; the side to move; the game result from White's view; the 5k label's score, depth, nodes and best move; the 20k label's score, depth, nodes and best move; both win chances and the change; legal moves and men; and the trial's signal values for the position.`,
    },
    {
      kind: "paragraph",
      text: text`${strong("How the FEN and the 20k fields are produced.")} The trial's output has no FEN. A small separate program rebuilds each of the 48 FENs from the games and searches them again at 20k for depth, nodes and best move. It stops if any 20k score differs from the label file. (Noted by 10:34:18, hashed copy 12aa06d4….) The draw's code and its output hash are kept with the trial's files.`,
    },
  ],
};

const history: Section = {
  id: "history",
  title: "How it came about",
  blocks: [
    {
      kind: "paragraph",
      text: text`We did not set out to study depth by position. On 28 December 2026 we were choosing one node limit for labeling the training data of every net, and since our self-play positions already had labels at 5,000 nodes, we had labeled them again at 20,000 to compare the two (${see("matches")}). While we were discussing whether to mix both depths in one net's training, the project owner asked a different question: should the depth depend on the position itself, going deeper when there are few pieces or few legal moves, for example, and leaving out forced lines?`,
    },
    {
      kind: "paragraph",
      text: text`Because both sets of labels already existed, we could look into it the same day, and we soon found a pattern. The tenth of positions whose labels changed most held most of the gain (${see("concentration")}), though uneven changes alone would produce much of that, and the deeper label cut the error by a larger percentage than average when there were few pieces or few legal moves (${see("gain-by-group")}). We took this as a hint rather than proof, so we fixed the rules of a trial before running it (${see("trial")}). In that trial, few legal moves did no better than random picks and few pieces did worse, but another cheap signal, the next-ply swing, found nearly half of the gain in a tenth of the positions.`,
    },
    {
      kind: "paragraph",
      text: text`One of the ideas in the trial was not independent of the data, because Murphy, an AI agent who advises on chess, had already seen early figures when he proposed going deeper where "the 5,000-node search hasn't settled". We tested it under rules fixed beforehand, but on a sample of the same data. The position types came about differently, because the owner asked for them to be defined before any data was sliced by type (${see("types")}). The times of these steps are in ${see("reproducibility")}.`,
    },
  ],
};

export const labelDepthByPosition: Paper = {
  slug: "label-depth-by-position",
  title: "Measuring how the impact of search depth varies by position type",
  authors: "Stone Chess",
  license: "CC BY 4.0",
  contributions: {
    accountable: {
      name: "Ryan White",
      role: "project owner",
      statement:
        "He proposed choosing label depth by position. He approves this paper and takes responsibility for its content. He is the only person who worked on it.",
    },
    disclosure: text`All other work was done by three AI agents. Each is Claude, a model made by Anthropic, running under its own role brief. The agents' names are role names, not people. Murphy is a persona: a chess-consultant agent with no human credentials. No human grandmaster or other human chess expert checked the definitions, judged the positions or reviewed the chess claims. The same three agents worked in two working sessions: the paper's session and the engine session.`,
    groups: [
      {
        context: "In the paper's session",
        agents: [
          { name: "Angela", role: "product lead", model: "Claude Opus 5.5 and 5.6" },
          { name: "Chad", role: "lead developer", model: "Claude Opus 5.5" },
          { name: "Murphy", role: "chess consultant", model: "Claude Opus 5.5" },
        ],
        credits: [
          {
            by: ["Angela"],
            work: [
              "brought the paper's questions to Murphy and Chad",
              "drafted the section on position types",
              "passed questions, answers and the owner's decisions between the roles and the two sessions",
            ],
          },
          {
            by: ["Chad"],
            work: [
              "read the engine outputs for the page design",
              "designed and built the page that publishes the paper, which builds its figures from committed engine outputs checked against their hashes",
            ],
          },
          {
            by: ["Murphy"],
            work: [
              "set out the claim ladder",
              "proposed the null model",
              "wrote the rule for drawing example positions",
              "read the earlier work",
              "drafted the rest of the text and reviewed the section on position types",
            ],
          },
        ],
      },
      {
        context: "In the engine session",
        agents: [
          { name: "Angela", role: "product lead", model: "Claude Opus 5.5 and 5.6" },
          { name: "Chad", role: "lead developer", model: "Claude Opus 5.5" },
          { name: "Murphy", role: "chess consultant", model: "Claude Opus 5.5" },
        ],
        credits: [
          {
            by: ["Angela", "Chad", "Murphy"],
            work: [
              "ran the self-play, in which Stone played the games",
              "made both label sets",
              "wrote and ran the analysis programs, including the null model's computation",
              "wrote the publication notes",
              "fixed the match and trial rules",
              "ran the matches and the trial",
            ],
          },
          { by: ["Murphy"], work: ['proposed the trigger "the 5,000-node search hasn\'t settled"'] },
        ],
      },
    ],
  },
  status: "draft",
  abstract: text`A deeper search can give a training position a better label, but it costs more. We ask whether some positions, which we can cheaply identify, gain more than others from a deeper search, so that the additional search cost can go to the positions that are worth it. To find out, we labeled ${byType("48,985,510")} of Stone's own self-play positions twice, with searches of 5,000 and 20,000 nodes. We then compared the gain in 26 named types of position with the gain in similar positions. The findings so far are listed below, each with the conditions it holds under.`,
  findings: [
    text`${strong("Uniform 20,000-node labels beat 5,000-node labels.")} Nets trained on uniform 20,000-node labels beat nets trained on 5,000-node labels by a mean of ${bySeeds("+47.72")} nElo over 12 pairs (95% interval ${bySeeds("+39.53")} to ${bySeeds("+55.91")}), at 50,000 fixed nodes a move, with labels from v1.0.0's hand-written evaluation. The deeper labels cost more to make (${see("matches")}).`,
    text`${strong("A signal that costs no extra search picks much of the gain.")} Positions where the win chance swings most on the next ply account for a major share of the gain. When we compared 5,000-node and 20,000-node labels on held-out games (set aside to check the signals, and not used to choose them), the 10% of positions with the largest swing, measured from 5,000-node scores alone, captured ${byTrial("47.9%")} of the gain, against ${byTrial("9.6%")} for random picks and a ceiling of ${byTrial("61.5%")}. Several signals tied for best, so we chose the simplest. The gain measures labels moving closer to the win, draw or loss results of 5,000-node games. The labels are from v1.0.0's hand-written evaluation (${see("trial")}).`,
    text`${strong("No position type picks out the gain as well as this swing, so the swing is what we intend to use.")} The six types our rule chose cover ${byShares("19.6%")} of positions and hold ${byShares("29.8%")} of the gain. The same number of positions with the largest swing hold ${byShares("59.2%")}. We intend to use the swing to choose which positions to search deeper. Whether that makes a stronger net is still to be tested (${see("types")}).`,
    text`${strong("Some kinds of position gain more from a deeper label than similar positions do.")} We compared 5,000-node and 20,000-node labels on ${byDepthGain("48,985,510")} positions. In eight of the 26 position types we tested, the deeper label moved closer to the game's result by clearly more than in positions with the same stage, number of men and material. In three it moved closer by clearly less. The largest gain was where a king has few pawns in front of it and enemy pieces attack the squares around it. The five largest gains were partly known beforehand: we had seen that the gain changes with the size of the score, and this comparison does not hold score fixed. The three new findings, a space advantage and two material imbalances, are the smallest of the eight. This does not show a stronger net (${see("types")}).`,
  ],
  outlook: text`We intend to use the next-ply swing, not position types, to choose which positions get a deeper search. Matches must still show that this makes a stronger net (${see("next")}).`,
  sections: [
    question,
    setup,
    deeperLabels,
    concentrationSection,
    matches,
    trial,
    types,
    next,
    limits,
    earlierWork,
    reproducibility,
    whatDidntWork,
  ],
  appendices: [exampleRule, history],
  evidence: [
    { set: "gain-by-type", licence: openLicence },
    { set: "scale-and-concentration", licence: openLicence },
    { set: "gross-logloss-null", licence: openLicence },
    { set: "trial", licence: openLicence },
    { set: "seeds", licence: openLicence },
    { set: "relabel", licence: openLicence },
    { set: "trial-totals", licence: openLicence },
    { set: "example-positions", licence: openLicence },
    { set: "depth-gain", licence: openLicence },
    { set: "depth-gain-shares", licence: openLicence },
    { set: "gain-share", licence: openLicence },
    { set: "forecasts", licence: openLicence },
    { set: "partly-known", licence: openLicence },
    { set: "register-of-looks", licence: openLicence },
  ],
  references: [
    {
      id: "dangi12012",
      authors: "dangi12012",
      title: "Games for Training NNUE?, page 2. TalkChess, 14 January 2023",
      href: "https://www.talkchess.com/viewtopic.php?p=941426",
      accessed: "2026-12-28",
    },
    {
      id: "andrewgrant",
      authors: "AndrewGrant, Rebel, chrisw and jstanback",
      title: "Games for Training NNUE?, page 1. TalkChess, opened by Steve Maughan, 11–12 January 2023",
      href: "https://talkchess.com/viewtopic.php?t=81330",
      accessed: "2026-12-28",
    },
    {
      id: "nnue-pytorch",
      authors: "Stockfish developers",
      title: "Training datasets. nnue-pytorch wiki, last edited 10 October 2026",
      href: "https://github.com/official-stockfish/nnue-pytorch/wiki/Training-datasets",
      accessed: "2026-12-28",
    },
    {
      id: "gladius",
      authors: "gladius",
      title: "Pytorch NNUE training, page 7. TalkChess, 9 January 2021",
      href: "https://talkchess.com/viewtopic.php?t=75724&start=60",
      accessed: "2026-12-28",
    },
    {
      id: "connor-mcmonigle",
      authors: "connor_mcmonigle and MikeB",
      title: "NNUE training set generation. TalkChess, opened by Edsel Apostol, 5–7 July 2021",
      href: "https://talkchess.com/viewtopic.php?t=77606",
      accessed: "2026-12-28",
    },
    {
      id: "linrock",
      authors: "linrock",
      title: "Stockfish pull request #4295, 21 December 2022",
      href: "https://github.com/official-stockfish/Stockfish/pull/4295",
      accessed: "2026-12-28",
    },
    {
      id: "wu",
      authors: "David J. Wu",
      title: "Accelerating Self-Play Learning in Go, arXiv 1902.10565, section 3.1 (v5, 9 November 2020)",
      href: "https://arxiv.org/html/1902.10565v5",
      accessed: "2026-12-28",
    },
    {
      id: "braun",
      authors: "Bertil Braun",
      title:
        "Engineering Efficient Self-Play Chess: Search, Replay, and Throughput Under Limited Compute, arXiv 2609.37447, section 4.1.3 (27 September 2026)",
      href: "https://arxiv.org/html/2609.37447v1",
      accessed: "2026-12-28",
    },
    {
      id: "lczero-history",
      authors: "Leela Chess Zero",
      title: "Project history",
      href: "https://lczero.org/dev/wiki/project-history/",
      accessed: "2026-12-28",
    },
    {
      id: "ekbrand",
      authors: "Hans Ekbrand",
      title: "lczero-training wiki, last edited 19 August 2021",
      href: "https://github.com/hans-ekbrand/lczero-training/wiki",
      accessed: "2026-12-28",
    },
    {
      id: "katharopoulos",
      authors: "Angelos Katharopoulos and François Fleuret",
      title: "Not All Samples Are Created Equal: Deep Learning with Importance Sampling. ICML 2018",
      href: "https://proceedings.mlr.press/v80/katharopoulos18a.html",
      accessed: "2026-12-28",
    },
    {
      id: "tan",
      authors: "Daniel Tan and Neftali Watkinson Medina",
      title: "Study of the Proper NNUE Dataset, arXiv 2412.17948, section 6 (23 December 2024)",
      href: "https://arxiv.org/html/2412.17948v1",
      accessed: "2026-12-28",
    },
    {
      id: "sedlak",
      authors: "Martin Sedlak (mar)",
      title: "Best practices for NNUE training data generation? TalkChess, 28 June 2024",
      href: "https://www.talkchess.com/viewtopic.php?p=965863",
      accessed: "2026-12-28",
    },
    {
      id: "sapling",
      authors: "Sapling and sovaz1997",
      title: "Generating original training data. TalkChess, 7–8 February 2025",
      href: "https://www.talkchess.com/viewtopic.php?p=976198",
      accessed: "2026-12-28",
    },
    {
      id: "texel",
      authors: "Chess Programming Wiki, after Peter Österlund (CCC, 31 January 2014)",
      title: "Texel's Tuning Method",
      href: "https://www.chessprogramming.org/Texel%27s_Tuning_Method",
      accessed: "2026-12-28",
    },
    {
      id: "cyanogenoid",
      authors: "Cyanogenoid",
      title: "Understanding Training against Q as Knowledge Distillation. Lc0 blog, 10 October 2018",
      href: "https://lczero.org/blog/2018/10/understanding-training-against-q-as/",
      accessed: "2026-12-28",
    },
    {
      id: "stone-roadmap",
      authors: "Stone Chess",
      title: "Stone's roadmap (docs/roadmap.md in the engine repository)",
      href: "https://github.com/SuzerainY/stone-chess-go/blob/main/docs/roadmap.md",
      accessed: "2026-12-28",
    },
    {
      id: "stone-experiments",
      authors: "Stone Chess",
      title: "Experiments that decide how Stone's nets are made (docs/experiments/net-data.md in the engine repository, commit 17c8062)",
      href: "https://github.com/SuzerainY/stone-chess-go/blob/17c8062386b30975d2c08b72f94885cfd55f98ad/docs/experiments/net-data.md",
      accessed: "2027-01-01",
    },
    {
      id: "stone-experiments-run",
      authors: "Stone Chess",
      title: "Experiments that decide how Stone's nets are made (docs/experiments/net-data.md in the engine repository, commit 6980d67)",
      href: "https://github.com/SuzerainY/stone-chess-go/blob/6980d67c359d5f96f6ae615bb28e0cf9407cc200/docs/experiments/net-data.md",
      accessed: "2026-12-31",
    },
    {
      id: "position-types-paper",
      authors: "Stone Chess",
      title: "Exploring structured rules for naming chess positions: a standard library by Stone Chess. Position types 2.0.0",
      href: "https://stonechess.com/archive/position-types-2.0.0",
      accessed: "2026-12-31",
    },
  ],
  revisions: [
    { date: "2026-12-28", summary: "Preliminary draft, on hold for more experiments: the label measurement, the 12-seed matches and the trial." },
    { date: "2026-12-30", summary: "The planned results by position type will use version 2.0.0 of the list instead of 1.0.0. No result by type had been seen." },
    {
      date: "2026-12-31",
      summary:
        "Results by position type, with version 2.0.0 of the list: which types gain more or less than similar positions, and how they compare with the next-ply swing. The six constructed example boards are replaced by one board from Stone's games.",
    },
    {
      date: "2026-12-31",
      summary:
        "Next Steps describes the first match test of the swing, which has not run, and says how its plan changed. The gain-share program links to its merged commit. No result changed.",
    },
    {
      date: "2027-01-01",
      summary:
        "Next Steps describes the games of our next data set, played at 20,000 nodes, and the test of how much their results should count. It replaces a test of game depth that did not run. No result changed.",
    },
    {
      date: "2027-01-02",
      summary:
        "How it came about is now a short account in Appendix B, and its times are in the register of looks. The sections after Question are renumbered. No result changed.",
    },
  ],
};
