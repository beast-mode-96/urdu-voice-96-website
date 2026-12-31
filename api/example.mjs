import { createClient, validateSealedEnvelope } from "./client.mjs";
const client = createClient({ username: "your-96-username" });
console.log(client.product);
console.log(client.oneLogin);
console.log(client.freshApproval({ action: "revoke-voice", target: "item-reference-1" }));
console.log(validateSealedEnvelope({ record_id: "a".repeat(16),
  account_ref: "b".repeat(16), product: "urdu-voice-96",
  suite_id: "96-NEON-1", epoch: 1, size_bucket: 1024,
  ciphertext: "c".repeat(1403), wrapped_dek_owner: "d".repeat(80),
  wrapped_dek_recovery: null, version: 1, created_minute: 0 }));
try { console.log(await client.selfCheck()); }
catch { console.log("Health check did not confirm. Nothing was changed."); }
