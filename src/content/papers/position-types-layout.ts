import type { TypeLayout } from "@/archive/type-sections";

export const positionTypeLayout2: TypeLayout = {
  context: { id: "context", title: "Context" },
  themes: [
    { id: "material", title: "Material and imbalances", bits: [11, 19] },
    { id: "pawn-structure", title: "Pawn structure", bits: [20, 29] },
    { id: "kings", title: "Kings", bits: [30, 33] },
    { id: "pieces", title: "Pieces", bits: [34, 34] },
    { id: "endings", title: "Endings", bits: [35, 38] },
    { id: "side-to-move", title: "Side to move", bits: [39, 40] },
  ],
  hiddenNotes: ["Not the Attacking start", "Not the Locked start"],
};
