// Urdu Voice 96 private site + private API (Cloudflare Worker template).
// The placeholders below are filled at deploy time by the private build
// script in core/. The pronunciation map lives ONLY in the deployed
// Worker (server side); it is never sent to the browser. The browser
// receives static assets and, per request, the result for one word.
// Core formula, dictionary records and voice data are never included.
const ASSETS = __ASSETS__;
const PRONUNCIATION = __PRONUNCIATION_MAP__;
// 1,000,000-word bank, server-side only: sorted words, front-coded in
// blocks of 4096 and gzipped, filled by the private build script.
// The browser never receives the bank; one word is checked per request
// and only that word's result is returned.
const BANK_FIRST = __BANK_FIRST__;
const BANK_BLOCKS = __BANK_BLOCKS__;
const BANK_COUNT = __BANK_COUNT__;
const TOTAL_WORDS = __TOTAL_WORDS__;
const BANK_ATTRIBUTION = "Word spelling attested in the 1,000,000-word " +
  "all-over reference bank (Wikimedia contributors / Kaikki.org " +
  "CC BY-SA 4.0, DFKI CC-100 vocabulary CC BY-SA 4.0, UrduHack MIT, " +
  "Makhzan stats MIT). Pronunciation candidate is our own G2P, not " +
  "ear-verified.";

// Public page is indexable so outside search can show it (Sultan
// 2026-12-22). The API and core stay private: API responses keep
// noindex and the same-origin gate below.
const SECURITY_HEADERS = {
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "content-security-policy": "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://cloudflareinsights.com; manifest-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "cache-control": "public, max-age=300",
};
const API_HEADERS = Object.assign({}, SECURITY_HEADERS, {
  "x-robots-tag": "noindex, nofollow",
  "cache-control": "no-store",
});

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign(
      { "content-type": "application/json; charset=utf-8" },
      API_HEADERS
    ),
  });
}

// Private API gate: same-origin browser calls from this site, or a
// caller presenting the private token (env.PRIVATE_API_TOKEN, set as a
// Worker secret, never in code). No CORS: other sites cannot call it.
function apiAllowed(request, env) {
  const token = request.headers.get("x-96-key");
  if (env && env.PRIVATE_API_TOKEN && token &&
      token === env.PRIVATE_API_TOKEN) return true;
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  return !!origin && origin === url.origin;
}

function normalize(word) {
  return word.normalize("NFC")
    .replace(/ك/g, "ک").replace(/ي/g, "ی")
    .replace(/ه/g, "ہ").replace(/ى/g, "ی")
    .replace(/ة/g, "ہ").replace(/ـ/g, "")
    .trim();
}

// Plain form: vowel marks and shadd removed, as in the engine bank
// lookup. Internal only; never shown on the website.
const MARKS = {"\u064e": "ə", "\u0650": "ɪ", "\u064f": "ʊ",
  "\u0652": "", "\u0670": "aː"};
const SHADD = "\u0651";
function plainWord(word) {
  return Array.from(normalize(word))
    .filter(function (c) { return !(c in MARKS) && c !== SHADD; })
    .join("");
}

// Own G2P, ported from the engine (engine/g2p.py) so a bank word gets
// the same candidate pronunciation on the site as in the engine.
const LETTER = {
  "ب": "b", "پ": "p", "ت": "t\u032a", "ٹ": "ʈ", "ث": "s",
  "ج": "dʒ", "چ": "tʃ", "ح": "ɦ", "خ": "x", "د": "d\u032a",
  "ڈ": "ɖ", "ذ": "z", "ر": "r", "ڑ": "ɽ", "ز": "z", "ژ": "ʒ",
  "س": "s", "ش": "ʃ", "ص": "s", "ض": "z", "ط": "t\u032a",
  "ظ": "z", "ع": "", "غ": "ɣ", "ف": "f", "ق": "q", "ک": "k",
  "گ": "ɡ", "ل": "l", "م": "m", "ن": "n", "ں": "◌\u0303",
  "ہ": "ɦ", "ھ": "ʰ", "ء": "", "ؤ": "oː"
};
const ASPIRATABLE = {"ب": "bʱ", "پ": "pʰ", "ت": "t\u032aʰ",
  "ٹ": "ʈʰ", "ج": "dʒʱ", "چ": "tʃʰ", "د": "d\u032aʱ",
  "ڈ": "ɖʱ", "ر": "rʱ", "ڑ": "ɽʱ", "ک": "kʰ", "گ": "ɡʱ"};
const G2P_OVERRIDES = {"یہ": "jeː", "ہے": "ɦeː"};

function g2pWord(word) {
  const w = normalize(word);
  if (w in G2P_OVERRIDES) return G2P_OVERRIDES[w];
  const plain = plainWord(w);
  if (plain in G2P_OVERRIDES) return G2P_OVERRIDES[plain];
  const out = [];
  const chars = Array.from(w);
  const n = chars.length;
  for (let i = 0; i < n; i++) {
    const c = chars[i];
    const nxt = i + 1 < n ? chars[i + 1] : "";
    if (c in MARKS) { if (MARKS[c]) out.push(MARKS[c]); continue; }
    if (c === SHADD) { if (out.length) out.push(out[out.length - 1]); continue; }
    if (c === "ھ") {
      if (out.length && Object.values(ASPIRATABLE).includes(out[out.length - 1])) {
        // already aspirated
      } else if (out.length) {
        const base = out[out.length - 1];
        const rev = {};
        for (const k of Object.keys(LETTER)) rev[LETTER[k]] = k;
        out[out.length - 1] = ASPIRATABLE[rev[base]] || (base + "ʰ");
      }
      continue;
    }
    if (c === "ا" || c === "آ") {
      if (c === "آ") out.push("aː");
      else if (i === 0 && "ویے".includes(nxt)) { /* vowel onset */ }
      else if (i === 0) out.push("ə");
      else out.push("aː");
      continue;
    }
    if (c === "و") {
      const prev = i ? chars[i - 1] : "";
      if (prev === "خ" && "اےی".includes(nxt)) continue;
      out.push((i === 0 || nxt in MARKS) ? "ʋ" : "oː");
      continue;
    }
    if (c === "ی") { out.push(i === 0 ? "j" : "iː"); continue; }
    if (c === "ے") { out.push("eː"); continue; }
    if (c === "ہ" && i === n - 1) { out.push("ə"); continue; }
    if (c === "ں") {
      if (out.length) out[out.length - 1] += "\u0303";
      continue;
    }
    if (c === "ن" && nxt && "چج".includes(nxt) && out.length &&
        ["aː", "iː", "uː", "eː", "oː", "ɔː", "æː"].includes(out[out.length - 1])) {
      out[out.length - 1] += "\u0303";
      continue;
    }
    if (c in LETTER) {
      const ph = LETTER[c];
      const last = out[out.length - 1];
      if (ph && out.length && !"aeiouəɪʊɔæː\u0303".includes(last) &&
          i > 0 && !["n", "m", "ŋ"].includes(last) &&
          !Array.from(last).some(function (v) {
            return "aeiouəɪʊɔæ".includes(v); })) {
        out.push("ə");
      }
      if (ph) out.push(ph);
      continue;
    }
    // unknown character skipped, never invented
  }
  return out.join("");
}

// 96-UPS symbols from IPA, same inventory as the engine standard.
const IPA_SYMBOL = {"ə": "A", "ɪ": "IH", "ʊ": "UH", "aː": "AA",
  "iː": "EE", "uː": "OO", "eː": "E", "oː": "O", "ɔː": "AW",
  "æː": "AE", "b": "B", "bʱ": "BH", "p": "P", "pʰ": "PH",
  "t\u032a": "T", "t\u032aʰ": "TH", "d\u032a": "D",
  "d\u032aʱ": "DH", "ʈ": "TT", "ʈʰ": "TTH", "ɖ": "DD",
  "ɖʱ": "DDH", "dʒ": "J", "dʒʱ": "JH", "tʃ": "CH",
  "tʃʰ": "CHH", "k": "K", "kʰ": "KH", "ɡ": "G", "ɡʱ": "GH",
  "q": "Q", "f": "F", "x": "KH_FRIC", "ɣ": "GH_FRIC", "s": "S",
  "z": "Z", "ʃ": "SH", "ʒ": "ZH", "ɦ": "H", "m": "M", "n": "N",
  "ŋ": "NG", "ɳ": "NN", "l": "L", "r": "R", "rʱ": "RH",
  "ɽ": "RR", "ɽʱ": "RRH", "ʋ": "W", "j": "Y"};
const IPA_TOKENS = ["t\u032aʰ", "d\u032aʱ", "tʃʰ", "dʒʱ",
  "t\u032a", "d\u032a", "tʃ", "dʒ", "bʱ", "pʰ", "ʈʰ", "ɖʱ",
  "kʰ", "ɡʱ", "aː", "iː", "uː", "eː", "oː", "ɔː", "æː",
  "\u00e3ː", "\u00f5ː", "a", "e", "i", "o", "u", "ə", "ɪ",
  "ʊ", "ɔ", "æ", "b", "p", "ʈ", "ɖ", "ɽ", "k", "ɡ", "q", "x",
  "ɣ", "f", "ʋ", "s", "z", "ʃ", "ʒ", "ɦ", "m", "n", "ŋ", "ɳ",
  "l", "r", "j", "ʰ", "\u0303"]
  .sort(function (a, b) { return b.length - a.length; });

function upsSymbols(ipa) {
  const tokens = [];
  let i = 0;
  while (i < ipa.length) {
    const t = IPA_TOKENS.find(function (tok) {
      return ipa.startsWith(tok, i); });
    if (t) { tokens.push(t); i += t.length; } else { i += 1; }
  }
  const merged = [];
  for (const t of tokens) {
    if (t === "\u0303" && merged.length) {
      merged[merged.length - 1] += "\u0303";
    } else { merged.push(t); }
  }
  if (merged.join("") !== ipa.replace(/\./g, "")) return [];
  const symbols = [];
  for (const t of merged) {
    let symbol = null;
    if (t === "\u00e3ː") symbol = "AA";
    else if (t === "\u00f5ː") symbol = "O";
    else symbol = IPA_SYMBOL[t.replace(/\u0303$/, "")];
    if (!symbol) return [];
    symbols.push(symbol);
  }
  return symbols;
}

async function bankHas(word) {
  let lo = 0, hi = BANK_FIRST.length - 1, idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (BANK_FIRST[mid] <= word) { idx = mid; lo = mid + 1; }
    else { hi = mid - 1; }
  }
  if (idx < 0) return false;
  const bin = atob(BANK_BLOCKS[idx]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const stream = new Blob([bytes]).stream()
    .pipeThrough(new DecompressionStream("gzip"));
  const text = await new Response(stream).text();
  let prev = "";
  for (const line of text.split("\n")) {
    if (!line) continue;
    const shared = line.charCodeAt(0) - 32;
    const w = prev.slice(0, shared) + line.slice(1);
    if (w === word) return true;
    if (w > word) return false;
    prev = w;
  }
  return false;
}


// Protect96 entrypoint wiring: sealed-envelope validation inlined
// exact-shape from msr-4096/backend96/protect96.mjs (canonical;
// this is the ONE sealed-record schema: api/client.mjs validates the
// identical shape, proven by api/sealed-fixtures.mjs +
// api/test_sealed_compat.mjs running every fixture through both;
// adapter contract in protect96-wiring.mjs beside this template,
// which the Worker bundle cannot import: it reads the registry via
// node:fs). The server validates shape only, stores nothing, and
// can never read voice/customer data. Fresh approval fails closed:
// no APPROVAL_SECRET or no verifier in the bundle = refuse.
const SEALED96_FIELDS = ["record_id","account_ref","product","suite_id",
  "epoch","size_bucket","ciphertext","wrapped_dek_owner",
  "wrapped_dek_recovery","version","created_minute"];
const SEALED96_BUCKETS = [1024,4096,16384,65536,262144];
const APPROVAL96_ACTIONS = ["enrol-voice","revoke-voice","delete-voice","export"];
function b64urlLength96(s) {
  if (typeof s !== "string" || !/^[A-Za-z0-9_-]+$/.test(s) ||
      s.length % 4 === 1) return -1;
  return Math.floor((s.length * 3) / 4) -
    (s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0);
}
function validateSealedEnvelope96(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) return false;
  for (const k of Object.keys(row))
    if (!SEALED96_FIELDS.includes(k)) return false;
  for (const k of SEALED96_FIELDS) if (!(k in row)) return false;
  if (row.product !== "urdu-voice-96") return false;
  if (row.suite_id !== "96-NEON-1" || row.version !== 1) return false;
  if (!Number.isInteger(row.epoch) || row.epoch < 1) return false;
  if (!SEALED96_BUCKETS.includes(row.size_bucket)) return false;
  if (typeof row.record_id !== "string" ||
      !/^[A-Za-z0-9_-]{16,64}$/.test(row.record_id)) return false;
  if (typeof row.account_ref !== "string" ||
      !/^[A-Za-z0-9_-]{16,128}$/.test(row.account_ref)) return false;
  if (b64urlLength96(row.ciphertext) !== 12 + 16 + row.size_bucket)
    return false;
  if (b64urlLength96(row.wrapped_dek_owner) !== 12 + 16 + 32) return false;
  if (row.wrapped_dek_recovery !== null &&
      b64urlLength96(row.wrapped_dek_recovery) !== 12 + 16 + 32)
    return false;
  if (!Number.isInteger(row.created_minute) || row.created_minute < 0)
    return false;
  return true;
}
async function handleProtect96(request, env, url) {
  if (request.method !== "POST")
    return json({ error: "method_not_allowed" }, 405);
  let body = null;
  try { body = await request.json(); } catch (e) { body = null; }
  if (url.pathname === "/api96/sealed/validate") {
    return validateSealedEnvelope96(body && body.envelope)
      ? json({ ok: true, product: "urdu-voice-96", stored: false })
      : json({ error: "That item cannot be accepted" }, 400);
  }
  // /api96/approval/check: fresh approval for enrol/revoke/delete/
  // export. Fail-closed until the private build bundles a verifier
  // and Sultan sets APPROVAL_SECRET through secure entry.
  if (!env || !env.APPROVAL_SECRET || !body ||
      !APPROVAL96_ACTIONS.includes(body.action) ||
      typeof body.approval_token !== "string")
    return json({ error: "That did not confirm. Nothing was changed." }, 403);
  const mod = await import(
    "../../msr-4096/approval-endpoint/approval.js").catch(() => null);
  if (!mod || !mod.verifyAppApprovalToken)
    return json({ error: "That did not confirm. Nothing was changed." }, 403);
  const payload = await mod.verifyAppApprovalToken(env.APPROVAL_SECRET,
    body.approval_token, { app: "urdu-voice-96", action: body.action,
      digest: body.digest, approver: body.approver });
  return payload ? json({ ok: true })
    : json({ error: "That did not confirm. Nothing was changed." }, 403);
}

async function handleApi(request, env, url) {
  if (!apiAllowed(request, env)) {
    return json({ error: "private_api", detail:
      "This API is private to the Urdu Voice 96 site." }, 403);
  }
  if (url.pathname === "/api96/sealed/validate" ||
      url.pathname === "/api96/approval/check") {
    return handleProtect96(request, env, url);
  }
  if (url.pathname === "/api/health" && request.method === "GET") {
    return json({
      service: "urdu-voice-96-private-api",
      dictionary_words: TOTAL_WORDS,
      bank_words: BANK_COUNT,
      catalogue_words: 343,
      core_exposed: false,
      native_ear_verified: false,
      blind_gate_90_80: "not run",
      production_ready: false,
      girls_voice: "final_sultan_ear_2026-12-28",
      urdu_voice_ready_percent_sultan: 90,
      clone_voice: "private_only_not_published",
      generator: "https://teacher.msr4096.com/pilot",
      noor_agent: "https://noor.msr4096.com/app.html",
    });
  }
  if (url.pathname === "/api/pronounce") {
    if (request.method !== "POST") {
      return json({ error: "method_not_allowed" }, 405);
    }
    let body;
    try { body = await request.json(); }
    catch (e) { return json({ error: "bad_json" }, 400); }
    const raw = typeof body.word === "string" ? body.word : "";
    const word = normalize(raw);
    if (!word || Array.from(word).length > 40) {
      return json({ error: "one_word_only",
        detail: "Send one catalogue word or phrase, maximum 40 characters." }, 400);
    }
    const plain = plainWord(word);
    let hit = PRONUNCIATION[word] || PRONUNCIATION[plain];
    if (!hit && plain && await bankHas(plain)) {
      const ipa = g2pWord(plain);
      hit = {ipa: ipa, symbols: upsSymbols(ipa),
        tier: "bank_1m_candidate", english: "",
        attribution: BANK_ATTRIBUTION};
    }
    if (!hit) {
      // Unseen word: refused, not faked.
      return json({
        word: word,
        in_dictionary: false,
        audio_route: "refused_no_unit",
        human_voice_claim: false,
        ai_label_required: true,
        note: "Not in the 1,000,000-word bank or the approved " +
          "catalogue yet: refused, never faked.",
        native_ear_verified: false,
        production_ready: false,
      });
    }
    return json({
      word: word,
      in_dictionary: true,
      ipa: hit.ipa,
      symbols: hit.symbols,
      tier: hit.tier,
      english: hit.english,
      standard: "96-UPS 0.1.0",
      audio_route: hit.tier === "bank_1m_candidate"
        ? "refused_no_unit" : "consented_unit_not_served_yet",
      human_voice_claim: false,
      ai_label_required: true,
      attribution: hit.attribution || undefined,
      note: hit.tier === "bank_1m_candidate"
        ? "In the 1,000,000-word bank. Candidate pronunciation " +
          "from our own G2P, not ear-verified yet. Audio is not " +
          "served yet; no fake voice."
        : hit.tier === "candidate"
        ? "Candidate pronunciation, not ear-verified yet. " +
          "Audio is not served yet; no fake voice."
        : "Pronunciation from the private dictionary via the " +
          "private API. Audio is not served yet; no fake voice.",
      native_ear_verified: false,
      blind_gate_90_80: "not run",
      production_ready: false,
    });
  }
  return json({ error: "not_found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") ||
        url.pathname.startsWith("/api96/")) {
      return handleApi(request, env, url);
    }
    const path = url.pathname === "/index.html" ? "/" : url.pathname;
    const asset = ASSETS[path];
    if (!asset) {
      return new Response("Not found", {
        status: 404, headers: SECURITY_HEADERS });
    }
    if (asset.b64) {
      const bin = atob(asset.b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Response(bytes, {
        headers: Object.assign(
          { "content-type": asset.type }, SECURITY_HEADERS),
      });
    }
    return new Response(asset.body, {
      headers: Object.assign(
        { "content-type": asset.type }, SECURITY_HEADERS),
    });
  },
};
