import { parseTypeExamples } from "@/archive/type-examples";
import type { TypeExamples } from "@/archive/type-entry";

import examples2 from "../../../public/archive/position-types-2.0.0/evidence/boards/examples.json";

const noExamples: TypeExamples = {
  list: "",
  fingerprint: "",
  corpusSha256: "",
  gamesSha256: "",
  seedPatterns: [],
  drawCommit: "",
  boards: [],
};

export const positionTypeExamples2: TypeExamples = parseTypeExamples(examples2) ?? noExamples;
