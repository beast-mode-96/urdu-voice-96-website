import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs";
const raw=fs.readFileSync("worker.template.js","utf8");
const src=raw.replace("__ASSETS__","{}").replace("__PRONUNCIATION_MAP__",JSON.stringify({"بلی":{ipa:"bɪlliː",symbols:["B","IH","L","L","EE"],tier:"candidate",english:"Cat"}})).replace("__BANK_FIRST__","[]").replace("__BANK_BLOCKS__","[]").replace("__BANK_COUNT__","0").replace("__TOTAL_WORDS__","1");
const {default:worker}=await import("data:text/javascript;base64,"+Buffer.from(src).toString("base64"));
const token="synthetic-"+"a".repeat(32);
const req=(path,body,headers={},method="POST")=>new Request("https://voice.example"+path,{method,headers:{"Content-Type":"application/json","Origin":"https://voice.example",...headers},body:method==="POST"?JSON.stringify(body):undefined});
test("public checker bounded, no model or private record access",async()=>{
 let r=await worker.fetch(req("/api/pronounce",{word:"بلی"}),{});assert.equal(r.status,200);const d=await r.json();assert.equal(d.in_dictionary,true);assert.equal(d.production_ready,false);
 r=await worker.fetch(req("/api/pronounce",{word:"password: secret"}),{});assert.equal(r.status,400);
 r=await worker.fetch(req("/api/pronounce",{word:"بلی",childName:"synthetic"}),{});assert.equal(r.status,400);
 r=await worker.fetch(req("/api/pronounce",{word:"ب".repeat(1000)}),{});assert.equal(r.status,413);
 r=await worker.fetch(req("/api/pronounce",{word:"بلی"},{Origin:"https://evil.invalid"}),{});assert.notEqual(r.status,200);
});
test("ambiguous قَسَم / قِسْم never silently merged",async()=>{
 const d=await (await worker.fetch(req("/api/pronounce",{word:"قسم"}),{})).json();assert.equal(d.tier,"ambiguous_unresolved");assert.equal(d.ipa,undefined);
 const a=await (await worker.fetch(req("/api/pronounce",{word:"قَسَم"}),{})).json(),b=await (await worker.fetch(req("/api/pronounce",{word:"قِسْم"}),{})).json();
 assert.equal(a.ipa,"qəsəm");assert.equal(b.ipa,"qɪsm");assert.equal(a.native_ear_verified,false);
});
test("forged Origin cannot open private voice operations; no fake approval",async()=>{
 let r=await worker.fetch(req("/api96/approval/check",{action:"delete-voice"}),{PRIVATE_API_TOKEN:token});assert.equal(r.status,403);
 r=await worker.fetch(req("/api96/approval/check",{action:"delete-voice"},{"x-96-key":token}),{PRIVATE_API_TOKEN:token,APPROVAL_SECRET:"synthetic"});assert.equal(r.status,503);assert.equal((await r.json()).action_executed,false);
 r=await worker.fetch(req("/api96/sealed/validate",{envelope:{}},{"x-96-key":token}),{PRIVATE_API_TOKEN:token});assert.equal(r.status,400);
});
