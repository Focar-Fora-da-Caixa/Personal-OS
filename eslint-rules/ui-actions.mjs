export function strings(node) {
  if (!node) return [];
  if (node.type === "Literal" && typeof node.value === "string") return [node.value];
  if (node.type === "JSXExpressionContainer") return strings(node.expression);
  if (node.type === "ConditionalExpression") return [...strings(node.consequent), ...strings(node.alternate)];
  if (node.type === "LogicalExpression" || node.type === "BinaryExpression") return [...strings(node.left), ...strings(node.right)];
  if (node.type === "TemplateLiteral") return [...node.quasis.map(part => part.value.raw), ...node.expressions.flatMap(strings)];
  if (node.type === "CallExpression") return [...strings(node.callee), ...node.arguments.flatMap(strings)];
  if (node.type === "MemberExpression") return strings(node.object);
  if (node.type === "ArrayExpression") return node.elements.flatMap(strings);
  return [];
}

const uiActions = {
  meta: {
    type: "problem",
    docs: { description: "Require shared action components instead of legacy or ad hoc action links." },
    schema: [],
    messages: {
      legacy: "Use ActionLink/NativeActionLink for navigation, ActionButton for commands, or InlineLink inside prose. The text-link pattern is retired.",
      rawAction: "Use ActionLink or NativeActionLink with a variant instead of styling an anchor as a button.",
      rawGroup: "Use ActionGroup instead of recreating action spacing.",
      inlineReference: "Use InlineLink for references embedded in prose.",
      duplicateIndicator: "Set indicator={false} when the action already contains a directional icon.",
      rawHeading: "Use PageHeader or PanelHeader instead of recreating a shared heading wrapper.",
    },
  },
  create(context) {
    const linkNames = new Set(["a"]);
    const directionalIcons = new Set();
    return {
      ImportDeclaration(node) {
        if (node.source.value === "next/link") {
          for (const specifier of node.specifiers) linkNames.add(specifier.local.name);
        }
        if (node.source.value === "lucide-react") {
          for (const specifier of node.specifiers) {
            const name = specifier.imported?.name ?? specifier.local.name;
            if (/^(Arrow|Chevron|ExternalLink)/.test(name)) directionalIcons.add(specifier.local.name);
          }
        }
      },
      JSXElement(node) {
        const opening = node.openingElement;
        if (!["ActionLink", "NativeActionLink"].includes(opening.name.name)) return;
        const icon = node.children.some(child => child.type === "JSXElement" && directionalIcons.has(child.openingElement.name.name));
        const indicator = opening.attributes.find(attribute => attribute.type === "JSXAttribute" && attribute.name.name === "indicator");
        if (icon && (!indicator || indicator.value?.type !== "JSXExpressionContainer" || indicator.value.expression.value !== false)) {
          context.report({ node: opening, messageId: "duplicateIndicator" });
        }
      },
      JSXOpeningElement(node) {
        if (!linkNames.has(node.name.name)) return;
        for (let parent = node.parent.parent; parent; parent = parent.parent) {
          if (parent.type === "JSXElement" && ["p", "ContextHelp"].includes(parent.openingElement.name.name)) {
            context.report({ node, messageId: "inlineReference" });
            break;
          }
        }
      },
      JSXAttribute(node) {
        if (node.name.name !== "className") return;
        const values = strings(node.value);
        if (values.some(value => /\btext-link\b/.test(value))) {
          context.report({ node, messageId: "legacy" });
          return;
        }
        const name = node.parent.name.name;
        if (name === "div" && values.some(value => /\bform-actions\b/.test(value))) context.report({ node, messageId: "rawGroup" });
        if (linkNames.has(name) && values.some(value => /\bbutton\b/.test(value))) {
          context.report({ node, messageId: "rawAction" });
        }
        if (["div", "header", "section"].includes(name) && values.some(value => /\b(?:page-heading|panel-heading)\b/.test(value))) {
          context.report({ node, messageId: "rawHeading" });
        }
      },
    };
  },
};

export default uiActions;
