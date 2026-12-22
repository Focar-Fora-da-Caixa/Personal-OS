import { strings } from "./ui-actions.mjs";

// Explicit domain controls, not blanket exemptions for screens or directories.
const specializedButtons = {
  "src/components/ui/context-help.tsx": ["help-trigger", "help-close"],
  "src/components/layout/mobile-navigation.tsx": ["mobile-menu-toggle", "mobile-more-toggle"],
  "src/features/calendar/components/month.tsx": ["month-day"],
  "src/features/calendar/components/time-grid.tsx": ["calendar-time-event", "calendar-all-day-event"],
  "src/features/daily/components/forms.tsx": ["completion-button", "habit-check-button"],
  "src/features/finance/plan/matrix.tsx": ["plan-group-toggle"],
  "src/features/sheets/source-view.tsx": ["source-group-button"],
};

const uiFoundation = {
  meta: {
    type: "problem",
    docs: { description: "Require the shared controls, surfaces and feedback primitives." },
    schema: [],
    messages: {
      control: "Use Input, Select, Textarea or Checkbox. Only hidden payload inputs remain native.",
      checkbox: "Use Checkbox instead of Input type=checkbox.",
      inputVariant: "This is not a text/date/file Input. Reuse or define the appropriate shared control first; hidden payloads remain native.",
      field: "Use Field for visible labels. Native sr-only accessibility labels are allowed.",
      form: "Use Form for the shared entry-form/preferences-form layout.",
      panel: "Use Panel instead of recreating the panel surface.",
      button: "Use ActionButton. Specialized native controls require a documented owner and class in the UI registry.",
      dialog: "Use Dialog; preserve the domain's open/close behavior and accessible name.",
      feedback: "Use FormMessage for form error/success feedback.",
    },
  },
  create(context) {
    const filename = context.filename.replaceAll("\\", "/");
    const owner = path => filename.endsWith(`/${path}`);
    return {
      JSXOpeningElement(node) {
        const tag = node.name.name;
        const attribute = name => node.attributes.find(item => item.type === "JSXAttribute" && item.name.name === name);
        const classes = strings(attribute("className")?.value).flatMap(value => value.split(/\s+/));
        const types = strings(attribute("type")?.value);
        const controlsOwner = owner("src/components/ui/form-controls.tsx");
        if (["input", "select", "textarea"].includes(tag) && !controlsOwner && !(tag === "input" && types.length === 1 && types[0] === "hidden")) {
          context.report({ node, messageId: "control" });
        }
        if (tag === "Input" && types.includes("checkbox")) context.report({ node, messageId: "checkbox" });
        if (tag === "Input" && types.some(type => ["hidden", "radio", "range", "color", "submit", "reset", "image"].includes(type))) context.report({ node, messageId: "inputVariant" });
        if (tag === "label" && !controlsOwner && !classes.includes("sr-only")) context.report({ node, messageId: "field" });
        if (tag === "form" && !controlsOwner && classes.some(value => ["entry-form", "preferences-form"].includes(value))) context.report({ node, messageId: "form" });
        if (["div", "section", "article", "aside", "li"].includes(tag) && classes.some(value => ["panel", "board-card"].includes(value)) && !owner("src/components/ui/panel.tsx")) context.report({ node, messageId: "panel" });
        if (tag === "dialog" && !owner("src/components/ui/dialog.tsx")) context.report({ node, messageId: "dialog" });
        if (tag === "p" && classes.some(value => ["form-error", "form-success"].includes(value)) && !owner("src/components/ui/form-message.tsx")) context.report({ node, messageId: "feedback" });
        if (tag === "button" && !owner("src/components/ui/action-button.tsx")) {
          const registered = Object.entries(specializedButtons).some(([path, allowed]) => owner(path) && allowed.some(value => classes.includes(value)));
          if (!registered) context.report({ node, messageId: "button" });
        }
      },
    };
  },
};

export default uiFoundation;
