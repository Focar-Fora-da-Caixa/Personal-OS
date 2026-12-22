import { RuleTester } from "eslint";
import { describe, it } from "node:test";
import rule from "../../eslint-rules/ui-foundation.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester({ languageOptions: { ecmaVersion: "latest", sourceType: "module", parserOptions: { ecmaFeatures: { jsx: true } } } });
const screen = "/repo/src/features/example/form.tsx";
tester.run("pepu-foundation/primitives", rule, {
  valid: [
    { filename: screen, code: '<><Field>Nome<Input required /></Field><Select /><Textarea /><Checkbox /><Form /><Panel /><Dialog aria-label="Confirmação" /><FormMessage tone="error">Confira</FormMessage><ActionButton>Salvar</ActionButton></>' },
    { filename: screen, code: '<input type="hidden" name="version" value="1" />' },
    { filename: screen, code: '<label className="sr-only" htmlFor="search">Busca</label>' },
    { filename: screen, code: '<fieldset><legend>Grupo</legend><Field layout="choice"><Checkbox />Opção</Field></fieldset>' },
    { filename: screen, code: '<form className="capture-form"><Input /><ActionButton type="submit">Capturar</ActionButton></form>' },
    { filename: "/repo/src/components/ui/form-controls.tsx", code: '<><input /><select /><textarea /><label /><form className="entry-form" /></>' },
    { filename: "/repo/src/components/ui/dialog.tsx", code: '<dialog />' },
    { filename: "/repo/src/features/calendar/components/month.tsx", code: '<button className="month-day" aria-pressed="true">22</button>' },
    { filename: "/repo/src/features/daily/components/forms.tsx", code: '<button className={`habit-check-button ${checked ? "is-checked" : ""}`} role="checkbox" />' },
  ],
  invalid: [
    { filename: screen, code: '<input name="title" />', errors: [{ messageId: "control" }] },
    { filename: screen, code: '<input type={allDay ? "date" : "datetime-local"} />', errors: [{ messageId: "control" }] },
    { filename: screen, code: '<Input type="checkbox" />', errors: [{ messageId: "checkbox" }] },
    { filename: screen, code: '<Input type="radio" />', errors: [{ messageId: "inputVariant" }] },
    { filename: screen, code: '<Input type="range" />', errors: [{ messageId: "inputVariant" }] },
    { filename: screen, code: '<Input type="hidden" />', errors: [{ messageId: "inputVariant" }] },
    { filename: screen, code: '<select />', errors: [{ messageId: "control" }] },
    { filename: screen, code: '<textarea />', errors: [{ messageId: "control" }] },
    { filename: screen, code: '<label>Nome</label>', errors: [{ messageId: "field" }] },
    { filename: screen, code: '<form className="entry-form finance-form" />', errors: [{ messageId: "form" }] },
    { filename: screen, code: '<section className={`panel budget-card ${active ? "" : "inactive"}`} />', errors: [{ messageId: "panel" }] },
    { filename: screen, code: '<dialog />', errors: [{ messageId: "dialog" }] },
    { filename: screen, code: '<p className={failed ? "form-error" : "form-success"}>Mensagem</p>', errors: [{ messageId: "feedback" }] },
    { filename: screen, code: '<button className="button primary">Salvar</button>', errors: [{ messageId: "button" }] },
    { filename: screen, code: '<button className="month-day">Copiado de outra tela</button>', errors: [{ messageId: "button" }] },
    { filename: "/repo/src/features/calendar/components/month.tsx", code: '<button className="other-button">Novo</button>', errors: [{ messageId: "button" }] },
  ],
});
