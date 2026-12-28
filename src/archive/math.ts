export type MathNode =
  | { readonly kind: "identifier"; readonly text: string }
  | { readonly kind: "number"; readonly text: string }
  | { readonly kind: "operator"; readonly text: string }
  | { readonly kind: "row"; readonly children: readonly MathNode[] }
  | { readonly kind: "fraction"; readonly numerator: MathNode; readonly denominator: MathNode }
  | { readonly kind: "subscript"; readonly base: MathNode; readonly script: MathNode }
  | { readonly kind: "superscript"; readonly base: MathNode; readonly script: MathNode };

export const mi = (text: string): MathNode => ({ kind: "identifier", text });
export const mn = (text: string): MathNode => ({ kind: "number", text });
export const mo = (text: string): MathNode => ({ kind: "operator", text });
export const row = (...children: readonly MathNode[]): MathNode => ({ kind: "row", children });
export const frac = (numerator: MathNode, denominator: MathNode): MathNode => ({
  kind: "fraction",
  numerator,
  denominator,
});
export const sub = (base: MathNode, script: MathNode): MathNode => ({ kind: "subscript", base, script });
export const sup = (base: MathNode, script: MathNode): MathNode => ({ kind: "superscript", base, script });
export const fn = (name: string, argument: MathNode): MathNode => row(mi(name), mo("("), argument, mo(")"));

function grouped(node: MathNode): string {
  const text = mathText(node);
  return node.kind === "row" || node.kind === "fraction" ? `(${text})` : text;
}

export function mathText(node: MathNode): string {
  switch (node.kind) {
    case "identifier":
    case "number":
      return node.text;
    case "operator":
      return [",", "(", ")"].includes(node.text) ? node.text : ` ${node.text} `;
    case "row":
      return node.children.map(mathText).join("").replaceAll("  ", " ").replaceAll("( ", "(").trim();
    case "fraction":
      return `${grouped(node.numerator)} / ${grouped(node.denominator)}`;
    case "subscript":
      return `${mathText(node.base)}_${grouped(node.script)}`;
    case "superscript":
      return `${mathText(node.base)}^${grouped(node.script)}`;
  }
}
