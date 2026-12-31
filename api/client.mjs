import { createMsrIntegration, ALLOWED_ACTIONS } from "./msr-integration.mjs";
// Urdu Voice 96 - public single-person core/API client (public contract only).
// The protection core, its formula and all customer data stay private
// and are never included, described or implied here. This client stores
// nothing, sends no customer content, and fails closed.
// Honest status (registry snapshot 2026-12-24): frontend "none",
// backend "planned", productionReady: false. Do not protect real
// customer data with this package yet.

export const PRODUCT = Object.freeze({
  id: "urdu-voice-96", label: "Urdu Voice 96", ecosystem: "education",
  frontendStatus: "none", frontend: null,
  backendStatus: "planned", auth: "parent-one-login",
  customerData: "consent-hash-only", exampleAction: "revoke-voice",
  productionReady: false,
});
export const PRODUCTION_READY = false;
export const HEALTH_URL = "https://msr4096.com/api96/health";
export const TIERS = Object.freeze({
  personal: Object.freeze({ id: "personal", label: "Personal", price: "FREE", people: 1 }),
  company: Object.freeze({ id: "company", label: "Company", price: "$499/month" }),
  enterprise: Object.freeze({ id: "enterprise", label: "Enterprise", price: "from $4,999/month" }),
  paymentLive: false,
});

export class PublicClientError extends Error {
  constructor(code) { super("That did not confirm. Nothing was changed."); this.name = "PublicClientError"; this.code = code; }
}
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,63}$/;
const ID_RE = /^[a-z0-9][a-z0-9._-]{1,63}$/;
const REF_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,127}$/;
const B64URL_RE = /^[A-Za-z0-9_-]+$/;
const FORBIDDEN = ["plaintext","content","photo","file","voice","message","password","passphrase","private_key","privateKey","share","shares","key","secret","token_value","filename","title","email","phone"];
export const SIZE_BUCKETS = Object.freeze([1024,4096,16384,65536,262144]);
// Canonical sealed-record schema: the exact-shape record the public
// worker template validates (worker.template.js, /api96/sealed/validate).
// One schema for client and worker; shared fixtures and compatibility
// tests live in sealed-fixtures.mjs / test_sealed_compat.mjs beside
// this file. The earlier client-only shape (ref / wrapped_key / nonce,
// four suites) was never accepted by the worker and is refused now.
export const SUITES = Object.freeze(["96-NEON-1"]);
export const SEALED_FIELDS = Object.freeze(["record_id","account_ref",
  "product","suite_id","epoch","size_bucket","ciphertext",
  "wrapped_dek_owner","wrapped_dek_recovery","version","created_minute"]);

function cleanUsername(v) {
  const u = String(v || "").trim().toLowerCase().replace(/\s+/g, "");
  if (!USERNAME_RE.test(u)) throw new PublicClientError("bad_username");
  return u;
}
// Recursive: a secret-bearing field is refused at any depth, inside
// nested objects and arrays, not only at the top level. Cycle-safe
// and depth-capped; anything deeper fails closed.
function refuseForbidden(value, seen = new WeakSet(), depth = 0) {
  if (!value || typeof value !== "object") return;
  if (depth > 32) throw new PublicClientError("forbidden_field_too_deep");
  if (seen.has(value)) return;
  seen.add(value);
  for (const k of Object.keys(value)) {
    if (FORBIDDEN.includes(k.toLowerCase()))
      throw new PublicClientError("forbidden_field_" + k);
    refuseForbidden(value[k], seen, depth + 1);
  }
}
function b64urlLength(s) {
  if (typeof s !== "string" || !B64URL_RE.test(s) || s.length % 4 === 1)
    return -1;
  return Math.floor((s.length * 3) / 4);
}

// One-login descriptor: this product never creates its own signup or password.
export function oneLoginDescriptor(username) {
  return Object.freeze({ mode: PRODUCT.auth, product: PRODUCT.id,
    username: cleanUsername(username), perProductPassword: false,
    people: 1, tier: "personal", words: "One 96 login for every app." });
}

// Fresh-approval descriptor: bound to exact product + action + opaque target.
// Descriptor only; it grants nothing and carries no customer content.
export function freshApprovalDescriptor({ username, action, target } = {}) {
  const a = String(action || ""); const t = String(target || "");
  if (!ID_RE.test(a) || !ALLOWED_ACTIONS.includes(a)) throw new PublicClientError("bad_action");
  if (!REF_RE.test(t)) throw new PublicClientError("bad_target");
  return Object.freeze({ product: PRODUCT.id, username: cleanUsername(username),
    action: a, target: t, freshConfirmationRequired: true,
    singleUse: true, grantsApproval: false, productionReady: false });
}

// Sealed-envelope validator: exact canonical sealed record, identical
// acceptance to the worker validator. Extra or missing fields, any
// readable or secret-bearing field at any depth, and any length
// mismatch are refused. Ciphertext length is bound to the size
// bucket; wrapped keys have one exact length; recovery may be null.
export function validateSealedEnvelope(env) {
  if (!env || typeof env !== "object" || Array.isArray(env)) throw new PublicClientError("bad_envelope");
  refuseForbidden(env);
  for (const k of Object.keys(env))
    if (!SEALED_FIELDS.includes(k)) throw new PublicClientError("bad_field_" + k);
  for (const k of SEALED_FIELDS)
    if (!(k in env)) throw new PublicClientError("missing_field_" + k);
  if (env.product !== PRODUCT.id) throw new PublicClientError("bad_product");
  if (!SUITES.includes(env.suite_id)) throw new PublicClientError("bad_suite");
  if (env.version !== 1) throw new PublicClientError("bad_envelope_version");
  if (!Number.isInteger(env.epoch) || env.epoch < 1) throw new PublicClientError("bad_epoch");
  if (!SIZE_BUCKETS.includes(env.size_bucket)) throw new PublicClientError("bad_size_bucket");
  if (typeof env.record_id !== "string" ||
      !/^[A-Za-z0-9_-]{16,64}$/.test(env.record_id))
    throw new PublicClientError("bad_record_id");
  if (typeof env.account_ref !== "string" ||
      !/^[A-Za-z0-9_-]{16,128}$/.test(env.account_ref))
    throw new PublicClientError("bad_account_ref");
  if (b64urlLength(env.ciphertext) !== 12 + 16 + env.size_bucket)
    throw new PublicClientError("bad_ciphertext");
  if (b64urlLength(env.wrapped_dek_owner) !== 12 + 16 + 32)
    throw new PublicClientError("bad_wrapped_dek_owner");
  if (env.wrapped_dek_recovery !== null &&
      b64urlLength(env.wrapped_dek_recovery) !== 12 + 16 + 32)
    throw new PublicClientError("bad_wrapped_dek_recovery");
  if (!Number.isInteger(env.created_minute) || env.created_minute < 0)
    throw new PublicClientError("bad_created_minute");
  return Object.freeze({ ok: true, product: env.product,
    record_id: env.record_id, suite_id: env.suite_id,
    size_bucket: env.size_bucket, epoch: env.epoch });
}

// Self-check: reads the live 96 health endpoint and reports honestly.
export async function selfCheck(fetchImpl = (...args) => fetch(...args)) {
  let res;
  try { res = await fetchImpl(HEALTH_URL); } catch { throw new PublicClientError("unreachable"); }
  let json = null; try { json = await res.json(); } catch {}
  if (!res.ok || !json || json.ok !== true) throw new PublicClientError("unhealthy");
  return Object.freeze({ ok: true, product: PRODUCT.id, tier: "personal",
    healthUrl: HEALTH_URL, productionReady: false,
    serverProductionReady: json.productionReady === true,
    words: "Your 96 protection is on. Final checks are still running." });
}

export function createClient({ username, fetchImpl } = {}) {
  const u = cleanUsername(username);
  return Object.freeze({ msr: createMsrIntegration({username:u,fetchImpl}), product: PRODUCT, tiers: TIERS, username: u,
    productionReady: false, oneLogin: oneLoginDescriptor(u),
    freshApproval: (args) => freshApprovalDescriptor({ ...args, username: u }),
    validateSealedEnvelope, selfCheck: () => selfCheck(fetchImpl) });
}
