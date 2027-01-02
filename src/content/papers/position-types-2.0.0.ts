import type { PaperText, PublishedPaper, Section } from "@/archive/paper";
import type { EvidenceLicence } from "@/archive/provenance";
import { typeBits, type TypeText } from "@/archive/type-entry";
import { typeSections } from "@/archive/type-sections";
import { code, see, strong, text } from "@/archive/text";
import type { Link } from "@/content/site";

import { countedIn2, thresholds2 } from "./position-types-counts";
import { positionTypeExamples2 } from "./position-types-examples";
import { labelDepthPaper } from "./position-types-links";
import { positionTypeLayout2 } from "./position-types-layout";
import { positionTypes2 } from "./position-types-list";

const openLicence: EvidenceLicence = { data: "CC0-1.0", code: "MIT" };

const issues: Link = { label: "open an issue", href: "https://github.com/SuzerainY/stone-chess-go/issues" };

const releasePage: Link = {
  label: "position types 2.0.0 release page",
  href: "https://github.com/SuzerainY/stone-chess-go/releases/tag/position-types-v2.0.0",
};

const strategicTestSuite: Link = {
  label: "Strategic Test Suite",
  href: "https://sites.google.com/site/strategictestsuite/about",
};

const paragraph = (value: PaperText) => ({ kind: "paragraph" as const, text: value });

const purpose: Section = {
  id: "purpose",
  title: "What the types are for",
  blocks: [
    paragraph(
      text`Engine strength is usually summarized as a single rating, and a network's accuracy as a single average error. Both aggregate over every kind of position, so an improvement in rook endings can conceal a regression in positions with a weakened king. Separating the two requires a classification of positions that is explicit, automated and applied identically in every experiment.`,
    ),
    paragraph(
      text`The position types provide that classification. Each is a yes-or-no question about the board and the side to move, and the types are not exclusive: a rook ending may also contain a passed pawn close to promotion.`,
    ),
    paragraph(text`${strong("What the list does not claim")}`),
    {
      kind: "list",
      items: [
        text`${strong("A type is a rule, not a judgment of the position.")} It does not say who is better, or what to play.`,
        text`${strong("The rules simplify.")} Each entry says what its rule does not capture. An outpost, for example, is a knight whose post is judged by pawns alone. The knight counts even if a piece can take it, or if a pawn could capture onto a neighboring file and chase it away.`,
        text`${strong("Almost every type is static.")} It reads where the pawns, pieces and kings stand, not what they threaten. Only few-moves and safe-checks look at moves. There is no type yet for a piece that is trapped or can be won.`,
        text`${strong("Agreement is not proof of chess truth.")} Seven types depend most on judgment: locked-center, open-center, backward-pawn, space-edge, thin-shield, king-in-center and outpost. For each, a reader who saw only the types' sentences judged positions, and we compared the answers with the rule's. A pass shows that, on the positions checked, the two agreed often enough to meet a mark set in advance. ${see("what-didnt-work")} gives the marks and the failures. The reader was an AI model, the same one that ran Angela, the AI agent who led the work on the rules, so they may share blind spots. A pass does not show that the rule captures the idea chess players have in mind, and no human expert has checked that.`,
        text`${strong("Some rules follow Stone's own evaluation.")} backward-pawn uses the definition from the evaluation we wrote by hand before Stone had a neural network. Phase, which several rules use, counts pieces the way that evaluation did. Stone's first network learned from searches that used it, so its results on such types may partly reflect that.`,
        text`${strong("The ideas are not new.")} Players and engine authors have used most of these names for a long time, and the ${strategicTestSuite} already groups test positions by themes such as knight outposts. What we offer is a fixed, versioned set of rules that anyone can run and check. We call it a standard library in the programmer's sense: a common set of parts that others can build on. It is not an agreed standard in chess.`,
        text`${strong("We do not claim that the types make an engine stronger.")} That has to be tested, and ${see("stone-uses")} says where Stone's tests stand.`,
      ],
    },
  ],
};

const reading: Section = {
  id: "reading",
  title: "How to read an entry",
  blocks: [
    paragraph(
      text`Each entry has a name, one sentence in plain words, the exact rule, and what the rule does not capture. If the sentence and the rule ever seem to differ, the rule decides.`,
    ),
    paragraph(
      text`We quote the sentences and rules word for word from the published list. In the rules for imbalances, each number is one side's count minus the other's. "Queens +1, rooks −2" means that one side has one queen more and two rooks fewer, and "pawns −1..+1" means anything from one pawn fewer to one pawn more. A few rules also mention parts of Stone's own code: netdata is the program that prepares our training data, its recipes are the patterns it looks for, "the net" is Stone's neural network, "our eval" is the evaluation we wrote by hand before it, and OppositeWings is the test our extra training games used. You don't need any of them to apply a rule.`,
    ),
    paragraph(text`A few words have a fixed meaning throughout:`),
    {
      kind: "list",
      items: [
        text`${strong("Phase")} counts the pieces left: a knight or bishop is 1, a rook 2 and a queen 4, up to 24 for a full board. Pawns count nothing.`,
        text`${strong("A middlegame")} is any position with phase 9 or more, with or without queens. Two rooks and a bishop each is phase 10, so it is a middlegame here, though most players would call it an endgame. Phase counts pieces; it does not judge the stage of the game.`,
        text`${strong("Men")} are all the units on the board, kings and pawns included.`,
        text`${strong("Points")} count a pawn as 1, a knight or bishop as 3, a rook as 5 and a queen as 9.`,
        text`${strong("Rank")} is counted from each side's own back rank, so a black pawn on e4 is on its 5th rank.`,
        text`${strong("A passed pawn")} has no enemy pawn ahead of it on its own file or the files beside it.`,
        text`${strong("A ram")} is a white pawn and a black pawn head to head, each blocking the other.`,
        text`${strong("A stop square")} is the square directly in front of a pawn.`,
      ],
    },
    paragraph(
      text`Eleven types, the context types, describe the size of the position: its phase, the number of men, the material difference, and whether queens are off. Every position that gets types has exactly one for its phase, one for its men and one for its material, and queens-off when that applies. The other 30 each mark one feature.`,
    ),
    paragraph(
      text`A position whose side to move is in check gets no types, and the program answers "not covered". The types describe positions that a network like Stone's can train on, and our training data leaves out positions in check.`,
    ),
    paragraph(
      text`${strong("How to read a board.")} Marks show what the rule looked at. An outline marks the pieces that count, a corner triangle marks pieces that support or oppose them, hatching marks squares the rule reads, a dot marks an attacked square, and arrows show checks. The key under each board says what each mark means there. "Why it counts" lists the program's own reasons, each number with the limits it had to meet. The marks come from those reasons, not from our reading of the position.`,
    ),
    paragraph(
      text`${strong("How the boards were chosen.")} The boards come from Stone's games against itself, and none was picked by hand. The rules were written down before anything was drawn. The draw ran once, and a second run from the published code gave the same boards. For each board, a random draw gave five candidates from different games. We show the one where the feature occurs only once on the board (one backward pawn, not three) and that has the fewest other types, so that the feature is easy to see. Eight types need both sides to meet the rule, so their boards always mark both. The boards are clear examples, not typical ones.`,
    ),
    paragraph(
      text`Those games begin with 6 to 9 random half-moves (moves by one side), and each search stops at a node limit instead of a time limit, so some positions look unusual. A game number such as 842152a 29 marks one of the extra games described in ${see("stone-uses")}: it left game 842152 at half-move 29, from an attacking position. In the positions we drew from, the side to move is never in check, and the move Stone chose is never a capture or a promotion.`,
    ),
    paragraph(
      text`${strong("Near misses.")} Ten types also have a near miss: a position that fails one part of the rule by the smallest step and meets the rest. The caption says which part.`,
    ),
  ],
};

const limitsOf: Readonly<Record<string, string>> = {
  "phase-endgame":
    "Pawns are not counted, so a board with all sixteen pawns and two rooks a side is an endgame here.",
  "phase-late-middlegame":
    "It counts pieces; it does not judge the stage of the game. A queen and a rook each, with nothing else, is a late middlegame.",
  "phase-middlegame": "Without queens, a position gets here only with extra promoted pieces, however full the board is.",
  "men-2-5": "Solved does not mean easy. King, bishop and knight against king is in this group.",
  "men-6-7": "The group marks size only. Positions this small are solved too, by seven-man tablebases.",
  "material-level":
    "Points are not chances. A knight against three pawns is level here, and so is a queen against a rook and bishop.",
  "material-edge-2": "It does not ask whether the extra material is worth anything.",
  "material-edge-3plus":
    "It ignores compensation. A piece sacrificed for a mating attack counts the same as a piece left hanging.",
  "edge-few-pawns": "It does not check that the ending is drawn. A queen against a bare king counts too.",
  "extra-piece-ending":
    "Pawns are not weighed, so a side that is a bishop up with four fewer pawns still counts. An extra rook also counts as a piece.",
  "bishop-pair-edge": "It looks at the bishops alone. A side with both bishops that is a rook down still counts.",
  "opposite-bishops":
    "Other pieces may still be on. The well-known drawing tendency belongs to endings where the bishops are nearly alone.",
  "imb-queen-v-two-rooks":
    "Only the differences count, so a queen and rook against three rooks is this type. A knight against a bishop counts as equal.",
  "imb-rook-v-bishop-and-knight": "A rook against two bishops, or against two knights, is not counted.",
  "imb-exchange": "If the side that is the exchange up also has an extra pawn, the position is not counted.",
  "imb-queen-v-three-minors": "Any three count: two bishops and a knight are the same as three knights.",
  "imb-piece-for-pawns": "It does not ask whether the pawns are passed or dangerous.",
  "locked-center": "It sees pawns only. A center that one side can break open next move still counts as locked.",
  "open-center":
    "It looks only for pawns on the d- and e-files. A center controlled from c4 and f4, or by pieces, still counts as open.",
  "isolated-queen-pawn": "A pawn still on d2 or d7 counts, and so do a blocked pawn and doubled d-pawns.",
  "backward-pawn":
    "It looks at pawns only. The pawn counts even when no enemy piece can attack it, and even when its own pieces guard the square in front of it.",
  "doubled-isolated": "It does not say that the pawns are weak. The enemy may have no pieces left to attack them.",
  "space-edge":
    "It counts pawns that have crossed, not squares controlled. Two advanced pawns that are about to be lost still count.",
  "symmetric-pawn-files": "Ranks are not compared. White pawns on d4 and e4 match black pawns on d6 and e6.",
  "opposite-majorities":
    "It does not ask whether a majority can make a passed pawn: doubled and blocked pawns count like any others.",
  "advanced-passer":
    "A passed pawn on the 6th in a rook ending is not counted. It does not check whether the pawn is blocked, defended or about to fall.",
  "pawn-on-seventh": "The queening square is not checked, so a blocked pawn counts.",
  "kings-opposite-wings":
    "It does not check that either king castled. Kings that walked to b1 and g8 in a rook ending count.",
  "thin-shield":
    "It counts pieces that attack squares next to the king, not pawns, so a pawn storm alone does not count. It also ignores defenders, such as a knight on f3.",
  "king-in-center":
    "The Chess960 limit above affects 306 of the 960 starting positions. No rule that reads only the board can avoid it without missing a king driven from e1 to d1 in standard chess.",
  outpost:
    "It checks only pawns. A knight on e5 counts even if an enemy piece can take it off next move, and a pawn that captures onto a neighboring file could still drive it away.",
  "rook-ending": "Two rooks against two rooks counts as well as one against one.",
  "minor-ending": "Bishop endings, knight endings and mixed ones all fall here, and so do two pieces against one.",
  "rook-and-minor-ending": "A rook and bishop against a rook alone is not counted here. It is an extra-piece-ending.",
  "few-moves":
    "Few legal moves is not zugzwang, and a position with 12 moves can be easy. A promotion counts as four moves, one for each piece.",
  "safe-checks":
    "Safe means only that nothing of the enemy's attacks the square, pawns and king included. A defended queen check beside the king is left out, while a check that loses to a quiet reply is counted. Promoting with check can count twice, as a queen and as a rook.",
};

const captionsOf: Readonly<Record<string, TypeText["captions"]>> = {
  "locked-center": {
    "near-miss": [
      "Only d4 and d5 block each other. The type needs blocked pawn pairs on at least two of the c- to f-files.",
    ],
  },
  "open-center": {
    member: ["Neither side has a pawn on the d- or e-file."],
    "near-miss": [
      "White's pawn on e3 is the only pawn on the d- or e-file. Without it the center would be open.",
    ],
  },
  "isolated-queen-pawn": {
    member: ["White's d4 pawn. Black's d5 pawn has a neighbor on c4, so it is not isolated."],
    "near-miss": ["Black's d4 pawn is not isolated: Black still has a pawn on c7."],
  },
  "backward-pawn": {
    member: [
      "Black's e6 pawn: the f5 pawn beside it has advanced, White's f4 pawn controls e5, and White has no pawn on the e-file.",
    ],
    second: ["Black's g7 pawn, still on its 2nd rank: h6 has advanced, and White's h5 pawn controls g6."],
    "near-miss": [
      "White's c4 pawn has fallen behind the pawn on d6, but no black pawn attacks c5 (Black has no pawns), so it is not backward. It is a near miss only by the letter of the rule: Black has no pawns, and White's own king stands on the square in front.",
    ],
  },
  "doubled-isolated": { member: ["White's a2 and a3 pawns, with no white pawn on the b-file."] },
  "space-edge": {
    "near-miss": [
      "Black's c4 and e4 pawns have crossed into White's half, but White's d5 pawn has crossed too, so neither side has the edge.",
    ],
  },
  "thin-shield": {
    "near-miss": [
      "Black's king on c8 has no pawn cover, but only White's queen attacks squares next to it. The type needs two attackers.",
    ],
  },
  "king-in-center": {
    "near-miss": [
      "Black's king is on its start square, e8, and a black rook still stands in the corner on a8. The type needs the king to have left its start square, or both corners to be without a rook of its own.",
    ],
  },
  outpost: {
    member: ["Black's knight on d3, defended by the e4 pawn. White has no c- or e-pawn left to chase it."],
    "near-miss": [
      "Black's knight on d5 is defended by the e6 pawn, but White still has a pawn on c3 that could attack it from c4 once White's own knight leaves that square.",
    ],
  },
  "advanced-passer": {
    "near-miss": [
      "Black's c3 pawn is passed and on its 6th rank, but the phase is 8 and the type needs at least 9. White's rook, knight and bishop add 4 to the phase, and Black's two rooks add 4. The type is defined for middlegames, so an endgame is left out by definition, not because such a pawn matters less there.",
    ],
  },
  "safe-checks": {
    "near-miss": [
      "White has three checks, Re4+, Re1+ and Rxf7+, but Black's king guards f7, so only two are safe. The type needs three.",
    ],
  },
};

export const positionTypeTexts2: ReadonlyMap<string, TypeText> = new Map(
  positionTypes2.types.flatMap((type) => {
    const limits = limitsOf[type.name];
    const captions = captionsOf[type.name];
    const entry: TypeText = {
      ...(limits === undefined ? {} : { limits: [limits] }),
      ...(captions === undefined ? {} : { captions }),
    };
    return Object.keys(entry).length === 0 ? [] : [[type.name, entry] as const];
  }),
);

const types: Section = {
  id: "types",
  title: "The types",
  blocks: [],
  subsections: typeSections(positionTypes2, positionTypeExamples2, positionTypeLayout2, positionTypeTexts2, countedIn2),
};

const program: Section = {
  id: "program",
  title: "The program",
  blocks: [
    paragraph(
      text`${code("position-types")} is a small program for Windows and Linux that reads positions and names their types. It needs nothing else installed. It is on the ${releasePage}.`,
    ),
    paragraph(
      text`Put one position on each line of a text file, in FEN, the usual one-line notation for a chess position. Then run, on Windows in PowerShell:`,
    ),
    { kind: "code", lines: ["Get-Content positions.txt | .\\position-types.exe"] },
    paragraph(text`or on Linux:`),
    { kind: "code", lines: ["./position-types < positions.txt"] },
    paragraph(
      text`Both commands assume you have renamed the download to ${code("position-types")}, and on Linux made it executable with ${code("chmod +x position-types")}.`,
    ),
    paragraph(text`Add ${code("-proof")} to see why each type applies. For a position with an open center, it answers:`),
    {
      kind: "code",
      lines: ["open-center: pawns on files d and e 0 (exactly 0); phase 10 (at least 9); no pawn on d-file e-file"],
    },
    paragraph(
      text`Each number comes with the limits it had to meet. Add ${code("-json")} for output that another program can read. The program ignores castling rights, as the rules do, so it reads Chess960 positions too.`,
    ),
    paragraph(text`With Go installed, you can build it from source with one command:`),
    {
      kind: "code",
      lines: ["go install github.com/SuzerainY/stone-chess-go/v2/cmd/position-types@position-types-v2.0.0"],
    },
    paragraph(text`The program is under the MIT License.`),
  ],
};

const ownVersion: Section = {
  id: "own-version",
  title: "Writing your own version",
  blocks: [
    paragraph(
      text`You can write the rules again in any language, from ${see("types")} alone. To check your version, use ${code("answers.tsv")} from the same release page: 8,296 positions with the types our program gives each one.`,
    ),
    {
      kind: "list",
      numbered: true,
      items: [
        text`Read each row's FEN and work out its types with your code.`,
        text`Compare them with the row's types. They are in the list's order.`,
        text`Any difference is a mistake in your version, or in ours. If you think it is ours, please ${issues}.`,
      ],
    },
    paragraph(
      text`Matching every row is strong evidence, but not proof: a rare case may be missing from the file. Its positions include up to 50 that have each type and 50 that don't. It is also only part of what the fingerprint in ${see("list-versions")} covers, so matching every row does not mean you have matched the fingerprint. For that reason, don't use the file to measure how common a type is, because rare types are far more frequent in it than in real games.`,
    ),
    paragraph(text`${code("answers.tsv")} is in the public domain under CC0, so you can use it for any purpose.`),
    paragraph(
      text`You can also change the rules to suit your own work. Please give the changed list its own name, so that figures from the two are not mixed up.`,
    ),
  ],
};

const stoneUses: Section = {
  id: "stone-uses",
  title: "What Stone uses them for",
  blocks: [
    paragraph(text`This section describes Stone on December 30, 2026.`),
    paragraph(
      text`Stone's evaluation is a small neural network trained on positions from its own games. We use the types to describe that data: which kinds of position it holds, and how many of each. No type chooses or weights a training position today. Before the list existed, though, an older rule of the same kind chose where some extra training games started: about 10% of the games were extra ones that began, with queens on the board, from an attack on a thinly shielded king or from kings on opposite wings. Older rules also set aside extra games with two rare material imbalances for testing.`,
    ),
    paragraph(
      text`We measured one use: which types' labels gain more from a deeper search. Some types gain more than others. On that measure, a position's own swing, meaning how far Stone's estimated chance of winning moves by the next ply, picked out more of the gain than any type. Whether either makes a stronger network is still to be tested. The measurements are in our paper on ${labelDepthPaper}.`,
    ),
    paragraph(
      text`We plan to test two more. One is whether a different mix of types makes a stronger network. The other is whether the network gets stronger when it is given the features behind some types as inputs, such as how well a king is protected. That will be a paper of its own. Neither has a result yet.`,
    ),
  ],
};

const versions: Section = {
  id: "list-versions",
  title: "Versions",
  blocks: [
    paragraph(
      text`The list has a version of three numbers, separate from the versions of the Stone engine. We always write "position types 2.0.0", because Stone has a version 2.0.0 of its own.`,
    ),
    {
      kind: "list",
      items: [
        text`${strong("The first number")} changes when an existing type's rule changes, or a type is removed or renamed.`,
        text`${strong("The second")} changes when types are added and all the others stay the same.`,
        text`${strong("The third")} changes when only the wording does. If the type is one of the seven that depend on judgment, the new wording is checked by readers again.`,
      ],
    },
    paragraph(
      text`Each type also keeps a fixed number, from 0 to 40 today, for programs that store the types as bits. A removed type keeps its number and is never given to a position again, and its name is never reused.`,
    ),
    paragraph(
      text`A released version never changes. Each new version gets a new edition of this paper at its own address, and older editions stay where they are, so a paper that cites one keeps pointing at the right rules.`,
    ),
    paragraph(
      text`Each version also has a fingerprint, a long number computed from the program's answers over a fixed set of positions. If a rule's answers on those positions change, so does the fingerprint. A matching fingerprint does not prove that a rule is unchanged, so we also review every rule change by reading it. For position types 2.0.0 it is:`,
    ),
    { kind: "code", lines: [positionTypes2.fingerprint] },
    paragraph(
      text`${strong("When you quote a figure about types,")} give the list's version, the first 12 characters of its fingerprint, the data, and how the positions were sampled, or that all of them were counted. Don't compare figures from different versions unless you compute them again under one.`,
    ),
    paragraph(
      text`${strong("To propose a type,")} ${issues} with a name, one sentence, a rule that can be decided from the board, and a few positions that have it and a few that nearly do.`,
    ),
    paragraph(
      text`${strong("What changed in 2.0.0.")} One rule changed. kings-uncastled now also works for Chess960, where kings and rooks start on other squares. It keeps every position that 1.0.0 counted and adds kings that moved along the back rank without castling. The sentences of 21 types and the rules of two were made clearer, with no change to what they count.`,
    ),
  ],
};

const limits: Section = {
  id: "limits",
  title: "Limits",
  blocks: [
    {
      kind: "list",
      items: [
        text`${strong("The rules are ours.")} Another author could draw many of these lines elsewhere, such as 12 moves for few-moves or 3 checks for safe-checks.`,
        text`${strong("No human expert has checked them.")} AI agents wrote the rules and judged them against their sentences (${see("what-didnt-work")}).`,
        text`${strong("Only seven types were checked that way.")} The other 34 are named for what their rule counts. Tests check that the program follows each rule, but no reader checked that the names fit.`,
        text`${strong("The boards come from one engine's games,")} and they were chosen to be clear. They don't show how often a type occurs, or how it usually looks.`,
        text`${strong("No capture next, for the boards.")} The program names types in any legal position where the side to move is not in check. The boards leave out positions where Stone's next move was a capture or a promotion. A piece may still be hanging on them.`,
        text`${strong("Types overlap.")} A result for one type may belong partly to another that often comes with it.`,
        text`${strong("A type is not advice.")} It does not say who is better, how to play, or which positions are worth training on.`,
      ],
    },
  ],
};

const whatDidntWork: Section = {
  id: "what-didnt-work",
  title: "What didn't work",
  blocks: [
    paragraph(text`Several rules in this list are not the first ones we wrote.`),
    paragraph(
      text`${strong("How the seven judgment types were checked.")} An AI reader, Claude Opus 5.6, saw the types' sentences, but not the rules or their answers, and marked every sentence that fitted each position. The positions were 1,000 random ones from Stone's games and, for each type, 50 that the rule counts and 50 near misses, which fail one part of the rule. They were shuffled together, and the reader was not told which was which. The pass marks were fixed before the positions were drawn:`,
    ),
    {
      kind: "list",
      items: [
        text`the reader accepts at least 45 of the 50 the rule counts;`,
        text`the reader accepts at most 5 of the 50 near misses;`,
        text`the rule finds at least 90% of the positions the reader marked among the random ones, when there are at least 10.`,
      ],
    },
    paragraph(
      text`The reader also had to pass a test of reading the board, on two types that can simply be counted. Each batch of positions went to a fresh session with no tools, no memory and none of our files. The same model then read every round a second time. The first reading decided the result. The two reached the same verdict on every type, but they are one reader asked twice, not two independent ones. The reader is also the same model as Angela, the agent who led the work on the rules.`,
    ),
    paragraph(text`${strong("What failed")}`),
    {
      kind: "list",
      items: [
        text`${strong("locked-center.")} The rule found only 31 of the reader's 59 marks. It needed the blocked pawns to be on neighboring files. New rule: the files need not be neighbors, but one must be the d- or e-file, and both of those need a pawn.`,
        text`${strong("backward-pawn.")} The reader accepted 34 of the 50 positions the rule counts. The rule stayed, and the sentence was rewritten.`,
        text`${strong("thin-shield.")} The reader accepted 36 of 50. The rule was the king-safety test from our old evaluation, which sees through pieces and can't be checked by eye. New rule, based on attacks on the squares next to the king.`,
        text`${strong("king-in-center, first check.")} The reader accepted 19 of the 50 near misses, and the rule found only 32 of its 167 marks. The sentence was rewritten.`,
        text`${strong("king-in-center, second check.")} The rule found 32 of the reader's 40 marks. The sentence spoke of the value of the pieces, while the rule counted phase. The rule now counts value.`,
      ],
    },
    paragraph(
      text`open-center, space-edge and outpost passed the first time, and all seven have passed on their 2.0.0 sentences. For space-edge, the reader marked only 8 random positions in the latest check, too few to test the third pass mark. In the first check, under an earlier sentence, the rule found all 18.`,
    ),
    paragraph(
      text`Two more types, for a piece that is trapped and a piece that can be won, were left out from the start. They need the program to work out exchanges of pieces, which it cannot do yet.`,
    ),
  ],
};

const bitOrder = typeBits(positionTypes2);

const bits: Section = {
  id: "bits",
  title: "Type numbers",
  blocks: bitOrder === undefined ? [] : [bitOrder],
};

export const positionTypesPaper2: PublishedPaper = {
  slug: "position-types-2.0.0",
  edition: { series: "position-types", version: positionTypes2.list },
  title: "Exploring structured rules for naming chess positions: a standard library by Stone Chess",
  authors: "Stone Chess",
  license: "CC BY 4.0",
  contributions: {
    accountable: {
      name: "Ryan White",
      role: "project owner",
      statement:
        "He asked for the position types, the program that names them, and this paper. He approves this paper and takes responsibility for its content. He is the only person who worked on it.",
    },
    disclosure: text`All other work was done by three AI agents, apart from two single tasks in the engine session that were given to a Claude model directly and are listed with it. Each agent is Claude, a model made by Anthropic, running under its own role brief. The agents' names are role names, not people. Murphy is a persona: a chess-consultant agent with no human credentials. No human grandmaster or other human chess expert checked the rules, judged the positions or reviewed the chess claims. The same three agents worked in two working sessions: the paper's session and the engine session.`,
    groups: [
      {
        context: "In the paper's session",
        agents: [
          { name: "Angela", role: "product lead", model: "Claude Opus 5.6" },
          { name: "Chad", role: "lead developer", model: "Claude Opus 5.5" },
          { name: "Murphy", role: "chess consultant", model: "Claude Opus 5.5" },
        ],
        credits: [
          {
            by: ["Angela"],
            work: [
              "drafted this text and edited the captions and the lines on what each rule does not capture",
              "passed questions, answers and the owner's decisions between the roles and the two sessions",
              "decided the rules for what Section 4 shows",
            ],
          },
          {
            by: ["Chad"],
            work: [
              "designed and built the page that publishes the paper and draws its boards",
              "designed how Section 4 shows the limits and checked the linked pairs against the code",
            ],
          },
          { by: ["Murphy"], work: ["reviewed this text", "proposed the rules for what Section 4 shows"] },
        ],
      },
      {
        context: "In the engine session",
        agents: [
          { name: "Angela", role: "product lead", model: "Claude Opus 5.6" },
          { name: "Chad", role: "lead developer", model: "Claude Opus 5.5" },
          { name: "Murphy", role: "chess consultant", model: "Claude Opus 5.5" },
        ],
        credits: [
          {
            by: ["Angela", "Chad", "Murphy"],
            work: [
              "wrote the rules and the program that names the types",
              "ran the blind checks of the judgment types",
              "fixed the draw rules and drew the boards",
              "counted the types, the pairs and the moved limits for Section 4",
            ],
          },
          {
            by: ["Murphy"],
            work: ["drafted the lines on what each rule does not capture", "wrote the boards' captions"],
          },
        ],
        runs: [
          { work: "the reader in the blind checks", model: "Claude Opus 5.6" },
          { work: "a one-time web search for existing position types", model: "Claude Haiku 5.5" },
        ],
      },
    ],
  },
  status: "complete",
  published: "2026-12-31",
  abstract: text`In chess engine development, identifying where an engine underperforms requires extensive study of its games. We explore an automated standard that labels chess positions by 41 types, to support dataset generation, neural network training and cross-sectional analysis for Stone. Each type is an exact rule, decidable from the board and the side to move alone, so that results by type can be reproduced and compared across datasets, networks and engines. For each type we give its definition, its rule, the rule's known limits and an example from Stone's own games. We also measure how sensitive the rules are to their thresholds and how often types overlap. The program and its answers for 8,296 positions are free to use, so that independent implementations can be verified. This edition describes position types 2.0.0.`,
  findings: [],
  outlook: undefined,
  sections: [purpose, reading, types, thresholds2, program, ownVersion, stoneUses, versions, limits, whatDidntWork],
  appendices: [bits],
  evidence: [
    { set: "boards", licence: openLicence },
    { set: "counts", licence: openLicence },
    { set: "limits", licence: openLicence },
  ],
  references: [],
  revisions: [
    { date: "2026-12-31", summary: "First published." },
    { date: "2026-12-31", summary: "A new abstract says what the standard is for. No rule, count or result changed." },
    { date: "2026-12-31", summary: "The opening of Section 1 is rewritten to match the abstract. No rule, count or result changed." },
    { date: "2026-12-31", summary: "Section 7 says that the result by type is now in the label-depth paper. No rule, count or result changed." },
  ],
};
