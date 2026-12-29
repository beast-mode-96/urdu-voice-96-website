// Shared sealed-record fixtures: the one canonical schema accepted by
// BOTH the public client (client.mjs validateSealedEnvelope) and the
// worker template (worker.template.js /api96/sealed/validate).
// test_sealed_compat.mjs runs every fixture through both validators
// and requires identical accept/reject. Dummy values only; no real
// customer data, keys or core detail.
export function makeSealed(overrides = {}) {
  return {
    record_id: "a".repeat(16),
    account_ref: "b".repeat(16),
    product: "urdu-voice-96",
    suite_id: "96-NEON-1",
    epoch: 1,
    size_bucket: 1024,
    // base64url length decoding to 12 + 16 + size_bucket bytes
    ciphertext: "c".repeat(1403),
    // base64url length decoding to 12 + 16 + 32 bytes
    wrapped_dek_owner: "d".repeat(80),
    wrapped_dek_recovery: null,
    version: 1,
    created_minute: 0,
    ...overrides,
  };
}

export const VALID_SEALED = Object.freeze([
  { name: "canonical, recovery null", envelope: makeSealed() },
  { name: "canonical, recovery present",
    envelope: makeSealed({ wrapped_dek_recovery: "e".repeat(80) }) },
  { name: "larger bucket, ciphertext bound to bucket",
    envelope: makeSealed({ size_bucket: 4096,
      ciphertext: "c".repeat(5499), epoch: 2, created_minute: 12345 }) },
]);

const without = (field) => {
  const env = makeSealed(); delete env[field]; return env;
};

export const INVALID_SEALED = Object.freeze([
  { name: "old client-only schema (ref/wrapped_key/nonce)",
    envelope: { product: "urdu-voice-96", version: 1, ref: "record-1",
      suite_id: "96-SYM-1", ciphertext: "a".repeat(32),
      wrapped_key: "b".repeat(32), nonce: "c".repeat(24),
      size_bucket: 4096, epoch: 1 } },
  { name: "old suite on canonical shape",
    envelope: makeSealed({ suite_id: "96-SIG-H1" }) },
  { name: "extra field", envelope: makeSealed({ note: "x" }) },
  { name: "missing field", envelope: without("created_minute") },
  { name: "wrong product", envelope: makeSealed({ product: "other-96" }) },
  { name: "version 2", envelope: makeSealed({ version: 2 }) },
  { name: "epoch 0", envelope: makeSealed({ epoch: 0 }) },
  { name: "bad size bucket", envelope: makeSealed({ size_bucket: 2048 }) },
  { name: "record_id too short",
    envelope: makeSealed({ record_id: "a".repeat(8) }) },
  { name: "account_ref too short",
    envelope: makeSealed({ account_ref: "b".repeat(8) }) },
  { name: "ciphertext not bound to bucket",
    envelope: makeSealed({ ciphertext: "c".repeat(32) }) },
  { name: "wrapped_dek_owner wrong length",
    envelope: makeSealed({ wrapped_dek_owner: "d".repeat(32) }) },
  { name: "wrapped_dek_recovery wrong length",
    envelope: makeSealed({ wrapped_dek_recovery: "e".repeat(32) }) },
  { name: "created_minute negative",
    envelope: makeSealed({ created_minute: -1 }) },
  { name: "forbidden field top level",
    envelope: makeSealed({ plaintext: "hello" }) },
  { name: "forbidden field nested in object",
    envelope: makeSealed({ meta: { secret: "x" } }) },
  { name: "forbidden field nested in array",
    envelope: makeSealed({ meta: [{ password: "x" }] }) },
  { name: "forbidden field deeply nested",
    envelope: makeSealed({ meta: { inner: { deeper: { voice: "x" } } } }) },
  { name: "forbidden field nested, case variant",
    envelope: makeSealed({ meta: { Secret: "x" } }) },
  { name: "forbidden field inside a canonical field",
    envelope: makeSealed({ wrapped_dek_owner: { secret: "x" } }) },
  { name: "padded base64url ciphertext",
    envelope: makeSealed({ ciphertext: "c".repeat(1402) + "=" }) },
  { name: "epoch not an integer", envelope: makeSealed({ epoch: 1.5 }) },
  { name: "created_minute not an integer",
    envelope: makeSealed({ created_minute: 1.5 }) },
  { name: "null envelope", envelope: null },
  { name: "array envelope", envelope: [] },
]);
