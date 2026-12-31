// Compatibility: every shared fixture must be accepted by the client
// validator AND the worker validator, or rejected by BOTH. The worker
// template is instantiated with placeholder data exactly as the
// private build does. Run: node test_sealed_compat.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateSealedEnvelope } from "./client.mjs";
import { VALID_SEALED, INVALID_SEALED } from "./sealed-fixtures.mjs";

// Repo layout: this file is api/, worker is ../worker.template.js.
// Local package layout: worker lives in the website build tree.
const candidates = [
  new URL("../worker.template.js", import.meta.url),
  new URL("../../urdu-voice-96/website/worker.template.js",
    import.meta.url),
];
const workerUrl = candidates.find((u) => existsSync(u));
assert.ok(workerUrl, "worker.template.js not found beside package");
let src = readFileSync(workerUrl, "utf8");
src = src.replace("__ASSETS__", "{}")
  .replace("__PRONUNCIATION_MAP__", "{}")
  .replace("__BANK_FIRST__", "[]").replace("__BANK_BLOCKS__", "[]")
  .replace("__BANK_COUNT__", "0").replace("__TOTAL_WORDS__", "0");
const file = join(mkdtempSync(join(tmpdir(), "urdu96-compat-")),
  "worker.mjs");
writeFileSync(file, src);
const worker = (await import(file)).default;

const clientAccepts = (env) => {
  try { validateSealedEnvelope(env); return true; } catch { return false; }
};
const token='synthetic-'+'a'.repeat(32);
const workerAccepts = async (env) => {
  const res = await worker.fetch(new Request(
    "https://urdu-voice-96.example/api96/sealed/validate",
    { method: "POST",
      headers: { origin: "https://urdu-voice-96.example",
        "content-type": "application/json", "x-96-key":token },
      body: JSON.stringify({ envelope: env }) }), {PRIVATE_API_TOKEN:token});
  return res.status === 200;
};

let n = 0;
for (const { name, envelope } of VALID_SEALED) {
  assert.equal(clientAccepts(envelope), true, "client accepts: " + name);
  assert.equal(await workerAccepts(envelope), true,
    "worker accepts: " + name);
  n += 2;
}
for (const { name, envelope } of INVALID_SEALED) {
  assert.equal(clientAccepts(envelope), false, "client rejects: " + name);
  assert.equal(await workerAccepts(envelope), false,
    "worker rejects: " + name);
  n += 2;
}
console.log(`test_sealed_compat: ${n}/${n} passed ` +
  `(${VALID_SEALED.length} valid + ${INVALID_SEALED.length} invalid ` +
  `fixtures, client and worker agree on every one)`);
