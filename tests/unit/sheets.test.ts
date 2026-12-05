import assert from "node:assert/strict";
import { test } from "node:test";
import { rowsToMatrix, matrixToRows } from "../../src/features/sheets/domain";
import { sheetMetadata, readSheetMatrix, addExportTab, SheetsApiError } from "../../src/features/sheets/api";
import { readPickerConfig } from "../../src/features/sheets/config";
const file = "spreadsheet_123456789", tab = { sheetId: 7, title: "D'ados", gridProperties: { rowCount: 100, columnCount: 9 } };
const metadata = () => ({ spreadsheetId: file, properties: { title: "Planilha teste" }, sheets: [{ properties: tab }] });
test("Sheets adapter: bounded reads, stable tab IDs, typed values and safe new-tab writes", async () => {
  const rows = [{ key: "item-1", name: '=Teste("x")', groupName: "Grupo;teste", kind: "expense" as const, month: "2026-12", amountMinor: "12305", dueOn: "2026-12-05", paid: false, expectedVersion: 1 }], matrix = rowsToMatrix(rows), urls: URL[] = [];
  assert.deepEqual(matrixToRows(matrix), rows);
  const transport: typeof fetch = async (url, options) => {
    const target = new URL(String(url)); urls.push(target); assert.equal(target.hostname, "sheets.googleapis.com"); assert.equal(options?.redirect, "error"); assert.equal(options?.cache, "no-store"); assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer token");
    if (!target.searchParams.has("ranges")) return Response.json(metadata());
    assert.equal(target.searchParams.get("ranges"), "'D''ados'!A1:I100");
    return Response.json({ sheets: [{ properties: tab, data: [{ rowData: matrix.map((row, i) => ({ values: row.map((v, col) => i === 1 && col === 5 ? { effectiveValue: { numberValue: 123.05 } } : { effectiveValue: { stringValue: v } }) })) }] }] });
  };
  const data = await readSheetMatrix("token", file, 7, transport); assert.deepEqual(matrixToRows(data.matrix), rows); assert.equal(urls.length, 2);
  let writes = 0;
  await addExportTab("token", file, 123, "Cópia", matrix, async (url, options) => {
    writes++; assert.equal(options?.method, "POST"); const body = JSON.parse(String(options?.body));
    assert.equal(body.requests[0].addSheet.properties.sheetId, 123);
    assert.equal(body.requests[1].updateCells.rows[1].values[2].userEnteredValue.stringValue, "'=Teste(\"x\")");
    return Response.json({});
  }); assert.equal(writes, 1);
  await assert.rejects(sheetMetadata("token", "https://evil.example", transport));
  await assert.rejects(sheetMetadata("token", file, async () => new Response(null, { status: 403 })), SheetsApiError);
  await assert.rejects(sheetMetadata("token", file, async () => new Response("{}", { headers: { "Content-Length": "2000001" } })), SheetsApiError);
  let writeFailures = 0;
  await assert.rejects(addExportTab("token", file, 123, "Cópia", matrix, async () => { writeFailures++; throw new Error("timeout"); })); assert.equal(writeFailures, 1);
  assert.equal(readPickerConfig({}), null); assert.equal(readPickerConfig({ GOOGLE_PROJECT_NUMBER: "123456789", GOOGLE_PICKER_API_KEY: "public-picker-key-for-test" })?.appId, "123456789");
});
test("Sheets adapter rejects formulas and columns outside the controlled model", async () => {
  for (const payload of [{ userEnteredValue: { formulaValue: "=1+2" }, effectiveValue: { numberValue: 3 } }, { effectiveValue: { errorValue: { type: "REF" } } }]) {
    await assert.rejects(readSheetMatrix("token", file, 7, async url => Response.json(new URL(String(url)).searchParams.has("ranges") ? { sheets: [{ properties: tab, data: [{ rowData: [{ values: [payload] }] }] }] } : metadata())));
  }
});
test("Sheets OAuth requests only file scope with a separate callback", async () => {
  const { createGoogleProvider } = await import("../../src/features/calendar/provider");
  const { FILE_SCOPE } = await import("../../src/features/sheets/domain");
  const provider = createGoogleProvider(async () => Response.json({ issuer: "https://accounts.google.com", authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth", token_endpoint: "https://oauth2.googleapis.com/token", jwks_uri: "https://www.googleapis.com/oauth2/v3/certs", response_types_supported: ["code"], subject_types_supported: ["public"], id_token_signing_alg_values_supported: ["RS256"] }), { callback: config => new URL("/sheets/callback",config.BETTER_AUTH_URL).href, scopes:[FILE_SCOPE], incremental:false });
  const url = new URL(await provider.authorize({ BETTER_AUTH_URL:"https://personal.example",BETTER_AUTH_SECRET:"s".repeat(48),GOOGLE_CLIENT_ID:"client",GOOGLE_CLIENT_SECRET:"secret" },"state","nonce","v".repeat(64),"test@example.com"));
  assert.equal(url.searchParams.get("scope"),`openid email ${FILE_SCOPE}`);assert.equal(url.searchParams.get("redirect_uri"),"https://personal.example/sheets/callback");assert.equal(url.searchParams.get("include_granted_scopes"),"false");assert.equal(url.searchParams.get("code_challenge_method"),"S256");
});
