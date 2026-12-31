"use strict";
(() => {
 const LETTERS=[
  ["ا","Alif"],["ب","Be"],["پ","Pe"],["ت","Te"],["ٹ","Ṭe"],["ث","Se"],["ج","Jeem"],["چ","Che"],
  ["ح","Ḥe"],["خ","Khe"],["د","Dal"],["ڈ","Ḍal"],["ذ","Zal"],["ر","Re"],["ڑ","Ṛe"],["ز","Ze"],
  ["ژ","Zhe"],["س","Seen"],["ش","Sheen"],["ص","Swad"],["ض","Zwad"],["ط","Toe"],["ظ","Zoe"],["ع","Ain"],
  ["غ","Ghain"],["ف","Fe"],["ق","Qaf"],["ک","Kaf"],["گ","Gaf"],["ل","Lam"],["م","Meem"],["ن","Noon"],
  ["ں","Noon Ghunna"],["و","Wao"],["ہ","Gol He"],["ھ","Do-chashmi He"],["ء","Hamza"],["ی","Chhoṭi Ye"],["ے","Baṛi Ye"],
  ["آ","Alif Madd"]
];
 const $=id=>document.getElementById(id);
 const tiles=$("tiles"),input=$("tryWord"),out=$("tryOut");
 function set(id,value){const el=$(id);if(el)el.textContent=value;}
 if(tiles)for(const [letter,name] of LETTERS){const b=document.createElement("button");b.type="button";b.className="tile";b.lang="ur";b.dir="rtl";b.textContent=letter;b.setAttribute("aria-label",name);b.addEventListener("click",()=>{set("boardLetter",letter);set("boardName",name+" — letter name, audio not synthesized")});tiles.appendChild(b)}
 let active=null;
 async function lookup(word){
  const value=String(word||"").normalize("NFC").trim();
  if(!value||[...value].length>40||!/^[\u0600-\u06ff ]+$/u.test(value)||!/[\p{L}]/u.test(value)){set("tryOut","Enter a short Urdu word only.");return;}
  if(active)active.abort();
  const controller=new AbortController();active=controller;const timeout=setTimeout(()=>controller.abort(),10000);
  set("tryOut","Checking candidate…");$("tryBtn").disabled=true;
  try{
   const res=await fetch("/api/pronounce",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({word:value}),credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal});
   if(!res.ok)throw Error("No result");
   const data=await res.json();if(active!==controller)return;
   if(data.tier==="ambiguous_unresolved"){set("tryOut","Add vowel marks: قَسَم / قِسْم. No pronunciation selected.");return;}
   if(data.in_dictionary===true&&typeof data.ipa==="string"&&data.ipa){set("tryOut",value+" — candidate: "+data.ipa+" (not ear-verified). Audio synthesis unavailable.");}
   else set("tryOut","No approved pronunciation unit. No audio fabricated.");
  }catch{if(active===controller)set("tryOut","Checker unavailable or no approved result. No audio was generated.");}
  finally{clearTimeout(timeout);if(active===controller){active=null;$("tryBtn").disabled=false;}}
 }
 $("searchForm")?.addEventListener("submit",e=>{e.preventDefault();lookup(input.value)});
 document.querySelectorAll("[data-word]").forEach(b=>b.addEventListener("click",()=>{input.value=b.dataset.word;lookup(input.value)}));
 function toggle(button,panel){$(button)?.addEventListener("click",()=>{const el=$(panel),on=$(button).getAttribute("aria-expanded")==="true";$(button).setAttribute("aria-expanded",String(!on));if(button==="menuBtn")el.classList.toggle("open",!on);else el.hidden=on;})}
 toggle("menuBtn","nav");toggle("statusBtn","statusMore");
 set("year",String(new Date().getFullYear()));
 let install=null;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();install=e; $("installBtn").hidden=false;});$("installBtn")?.addEventListener("click",async()=>{if(!install)return;install.prompt();await install.userChoice.catch(()=>null);install=null;$("installBtn").hidden=true;});
 if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
})();
