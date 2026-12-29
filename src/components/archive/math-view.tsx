import { createElement, type ReactNode } from "react";

import type { MathNode } from "@/archive/math";

function element(node: MathNode, key?: number): ReactNode {
  switch (node.kind) {
    case "identifier":
      return createElement("mi", { key }, node.text);
    case "number":
      return createElement("mn", { key }, node.text);
    case "operator":
      return createElement("mo", { key }, node.text);
    case "row":
      return createElement("mrow", { key }, ...node.children.map(element));
    case "fraction":
      return createElement("mfrac", { key }, element(node.numerator, 0), element(node.denominator, 1));
    case "subscript":
      return createElement("msub", { key }, element(node.base, 0), element(node.script, 1));
    case "superscript":
      return createElement("msup", { key }, element(node.base, 0), element(node.script, 1));
  }
}

export function MathView({ node, display = "inline" }: { node: MathNode; display?: "inline" | "block" }) {
  return createElement("math", { display, className: display === "block" ? "my-4 text-lg" : undefined }, element(node));
}
