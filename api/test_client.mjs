import assert from "node:assert/strict";
import { PRODUCT, TIERS, PRODUCTION_READY, oneLoginDescriptor, freshApprovalDescriptor, validateSealedEnvelope, selfCheck, createClient } from "./client.mjs";
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
ok(PRODUCT.id === "urdu-voice-96", "product id");
ok(PRODUCT.productionReady === false && PRODUCTION_READY === false, "productionReady false");
ok(TIERS.personal.price === "FREE" && TIERS.personal.people === 1, "personal free 1 person");
ok(TIERS.company.price === "$499/month", "company price");
ok(TIERS.enterprise.price === "from $4,999/month", "enterprise price");
ok(TIERS.paymentLive === false, "payment not live");
const login = oneLoginDescriptor("Test.User"); ok(login.perProductPassword === false && login.username === "test.user", "one login");
const fa = freshApprovalDescriptor({ username: "test.user", action: "revoke-voice", target: "item-reference-1" });
ok(fa.product === "urdu-voice-96" && fa.grantsApproval === false && fa.freshConfirmationRequired === true, "fresh approval descriptor");
assert.throws(() => freshApprovalDescriptor({ username: "test.user", action: "Bad Action", target: "x1" })); n++;
const env = { record_id: "a".repeat(16), account_ref: "b".repeat(16), product: "urdu-voice-96", suite_id: "96-NEON-1", epoch: 1, size_bucket: 1024, ciphertext: "c".repeat(1403), wrapped_dek_owner: "d".repeat(80), wrapped_dek_recovery: null, version: 1, created_minute: 0 };
ok(validateSealedEnvelope(env).ok === true, "valid envelope");
for (const bad of [{ plaintext: "hello" }, { secret: "x" }, { password: "x" }, { voice: "x" },
  { meta: { secret: "x" } }, { meta: [{ password: "x" }] },
  { meta: { inner: { deeper: { voice: "x" } } } },
  { ref: "record-1" }, { wrapped_key: "b".repeat(32) }, { nonce: "c".repeat(24) }]) {
  assert.throws(() => validateSealedEnvelope({ ...env, ...bad }), /Nothing was changed/); n++;
}
assert.throws(() => validateSealedEnvelope({ ...env, suite_id: "96-SYM-1" })); n++;
assert.throws(() => validateSealedEnvelope({ ...env, product: "other-96" })); n++;
const mockFetch = async (url) => { ok(url === "https://msr4096.com/api96/health", "health url"); return { ok: true, json: async () => ({ ok: true, productionReady: false }) }; };
const sc = await selfCheck(mockFetch); ok(sc.ok === true && sc.productionReady === false, "selfCheck honest");
await assert.rejects(() => selfCheck(async () => ({ ok: false, json: async () => ({}) }))); n++;
ok(createClient({ username: "test.user", fetchImpl: mockFetch }).oneLogin.product === "urdu-voice-96", "createClient");
console.log(`test_client: ${n}/${n} passed (urdu-voice-96)`);
