import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { csvArchive } from "../../src/features/data-export/package";
import { rowsCsv, type AccountExport } from "../../src/features/data-export/domain";
import { zipFiles } from "../../src/features/data-export/zip";

test("CSV neutralizes spreadsheet formulas and preserves quotes, newlines and Unicode", () => {
  const text = rowsCsv([{ title: '  =1+1', body: 'Olá; "mundo"\nLinha 2', id: "0001", amountMinor: "123456789012345678" }]);
  assert.ok(text.includes('"\'  =1+1"')); assert.ok(text.includes('"Olá; ""mundo""\nLinha 2"')); assert.ok(text.includes('"123456789012345678"'));
});
test("ZIP is independently readable with valid CRCs, manifest hashes and a full JSON snapshot", () => {
  const data: AccountExport = { format: "personal-os-account", formatVersion: 1, exportedAt: "2026-12-06T10:00:00Z", profile: { id: "owner", name: "Léo", email: "test@example.com", createdAt: new Date("2026-12-01T00:00:00Z") }, datasets: { journal: [{ id: "entry", body: 'Olá; "mundo"\nLinha 2', amountMinor: "123456789012345678" }] }, counts: { journal: 1 }, excluded: [] };
  const archive = csvArchive(data);
  const check = spawnSync("python3", ["-c", `import sys,io,zipfile,json,hashlib,csv
with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as z:
 assert z.testzip() is None
 manifest=json.loads(z.read('manifest.json'))
 for f in manifest['files']:
  body=z.read(f['name']);assert hashlib.sha256(body).hexdigest()==f['sha256'];assert len(body)==f['bytes']
 snapshot=json.loads(z.read('account.json'));assert snapshot['profile']['name']=='Léo'
 rows=list(csv.DictReader(io.StringIO(z.read('journal.csv').decode('utf-8-sig')),delimiter=';'))
 assert rows[0]['body']==snapshot['datasets']['journal'][0]['body'];assert rows[0]['amountMinor']=='123456789012345678'
 print('valid')`], { input: archive, encoding: "utf8" });
  assert.equal(check.status, 0, check.stderr); assert.equal(check.stdout.trim(), "valid");
  assert.throws(() => zipFiles([{ name: "../private", content: "text" }]));
});
