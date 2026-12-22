import { RuleTester } from "eslint";
import { describe, it } from "node:test";
import rule from "../../eslint-rules/ui-actions.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester({ languageOptions: { ecmaVersion: "latest", sourceType: "module", parserOptions: { ecmaFeatures: { jsx: true } } } });

tester.run("pepu-ui/shared-actions", rule, {
  valid: [
    '<ActionLink href="/finance">Ver finanças</ActionLink>',
    '<NativeActionLink href="/api/export" download>Baixar</NativeActionLink>',
    '<ActionButton onClick={open}>Abrir</ActionButton>',
    '<InlineLink href="/privacy">privacidade</InlineLink>',
    '<nav><a href="/daily" aria-current="page">Meu dia</a></nav>',
    '<button className="button primary" type="submit">Salvar</button>',
    '<div className="journal-context-links" />',
    '<PageHeader><h1>Minha tela</h1></PageHeader>',
    '<ActionGroup><ActionLink href="/daily">Dia</ActionLink></ActionGroup>',
    '<p>Leia a <InlineLink href="/privacy">política</InlineLink>.</p>',
    '<p>Veja a <NativeInlineLink href="https://example.com" target="_blank" rel="noopener noreferrer">referência</NativeInlineLink>.</p>',
    'import { ArrowRight } from "lucide-react"; const node = <ActionLink indicator={false} href="/daily">Dia<ArrowRight /></ActionLink>;',
  ],
  invalid: [
    { code: '<a className="text-link" href="/finance">Ver</a>', errors: [{ messageId: "legacy" }] },
    { code: '<button className="text-link search-more">Ver mais</button>', errors: [{ messageId: "legacy" }] },
    { code: '<a className={ready ? "text-link" : "button primary"} />', errors: [{ messageId: "legacy" }] },
    { code: '<a className={`text-link ${extra}`} />', errors: [{ messageId: "legacy" }] },
    { code: '<a className={"text-link " + extra} />', errors: [{ messageId: "legacy" }] },
    { code: 'import Link from "next/link"; const node = <Link className="button quiet" href="/daily">Dia</Link>;', errors: [{ messageId: "rawAction" }] },
    { code: 'import Go from "next/link"; const node = <Go className={`button ${active ? "primary" : "quiet"}`} href="/daily" />;', errors: [{ messageId: "rawAction" }] },
    { code: '<a className="button primary" href="/api/export" />', errors: [{ messageId: "rawAction" }] },
    { code: '<div className="page-heading"><h1>Minha tela</h1></div>', errors: [{ messageId: "rawHeading" }] },
    { code: '<div className="form-actions"><button>Salvar</button></div>', errors: [{ messageId: "rawGroup" }] },
    { code: 'import Link from "next/link"; const node = <p>Leia a <Link href="/privacy">política</Link>.</p>;', errors: [{ messageId: "inlineReference" }] },
    { code: 'import { ArrowRight } from "lucide-react"; const node = <ActionLink href="/daily">Dia<ArrowRight /></ActionLink>;', errors: [{ messageId: "duplicateIndicator" }] },
  ],
});
