import type { TypeLayout } from "@/archive/type-sections";

export const positionTypeLayout2: TypeLayout = {
  context: {
    id: "context",
    title: "Context",
    intro: [
      "These eleven types describe the size of a position: how many pieces and pawns are left, and who has more. They say nothing about its character. We use them to compare like with like.",
    ],
  },
  themes: [
    {
      id: "material",
      title: "Material and imbalances",
      intro: [
        "What each side has, beyond a simple count. The imbalances are positions where the sides hold different kinds of pieces, so the usual point values are only a rough guide.",
      ],
      bits: [11, 19],
    },
    {
      id: "pawn-structure",
      title: "Pawn structure",
      intro: [
        "Pawns move slowly and never go back, so their structure outlasts most other features. These types read the pawns alone, except that some apply only in a middlegame.",
      ],
      bits: [20, 29],
    },
    {
      id: "kings",
      title: "Kings",
      intro: [
        "Where the kings stand, and how well they are covered. The rules read the board as it is. They don't know whether a king has castled.",
      ],
      bits: [30, 33],
    },
    {
      id: "pieces",
      title: "Pieces",
      intro: [
        "There is one type for a well-placed piece, the knight outpost. Bishops on strong squares and bad bishops are not covered.",
      ],
      bits: [34, 34],
    },
    {
      id: "endings",
      title: "Endings",
      intro: ["Endings named by the pieces that are left. A position can have at most one of these four."],
      bits: [35, 38],
    },
    {
      id: "side-to-move",
      title: "Side to move",
      intro: [
        "These two types count legal moves, so they depend on whose turn it is. All the others stay the same if the turn passes to the other side.",
      ],
      bits: [39, 40],
    },
  ],
  hiddenNotes: ["Not the Attacking start", "Not the Locked start"],
  source: { set: "boards", file: "examples.json" },
};
