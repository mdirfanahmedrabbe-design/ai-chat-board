// Long-term memory: everything remembered across chats/tasks, on the phone only.
// Stored in localStorage (survives app updates — same package/origin).
const KEY='acb.memory.v1';
const store=typeof localStorage!=='undefined'?localStorage:null;

// --- Permanent style seed (v3.7): user order 2026-12-16. Seeded into
// memory on load (local + cloud merge keeps it), idempotent, respects a
// deliberate note deletion (tombstone). ---
import {VIDEO_SOP_BN} from './sop.js';
export const STYLE_MEMORY_SEED=[
  {kind:'নিয়ম',text:VIDEO_SOP_BN},
  {kind:'নিয়ম',text:'ভিডিও বানাতে বললেই ডিফল্ট স্টাইল: বাংলা গ্রাম কার্টুন গল্প — গ্রামের পরিবারের আবেগী/নৈতিক গল্প, দৃশ্য ধরে ধরে, অন্য স্টাইল স্পষ্ট করে বললেই কেবল বদলাবে।'},
  {kind:'নিয়ম',text:'গ্রাম কার্টুনের ক্যারেক্টার: 2D মুসলিম গ্রামবাসী, মেয়েরা হিজাব (মুখ ও হাত দেখা যাবে, ফুল নয়), ছেলেরা পাঞ্জাবি-টুপি; ব্যাকগ্রাউন্ড: টিনের বাড়ি-উঠান, পুকুর, ধানক্ষেত, রান্নাঘর, বাজার, নদী পাড়। ক্যারেক্টার/ব্যাকগ্রাউন্ড অপশন ছবি দেখিয়ে বাছাই করাতে হবে।'},
  {kind:'নিয়ম',text:'গ্রাম গল্পের ভয়েস: উষ্ণ মিষ্টি মেয়ের বাংলা ভয়েসওভার + চরিত্র অনুযায়ী সংলাপ ভয়েস (বউ/মা মেয়ে, স্বামী/বাবা ছেলে, দাদু বুড়ো, বাচ্চা বাচ্চা)। ভিডিওতে কোনো ক্যাপশন/সাবটাইটেল নয়, স্পষ্ট করে চাইলেই কেবল। রেফারেন্স চ্যানেলের ক্যারেক্টার/আর্ট/ভয়েস/গল্প হুবহু কপি নয়, একই ধরনের নিজের বদলানো কাজ।'},
  {kind:'নিয়ম',text:'ভিডিও বানানোর আগে এজেন্টরা রেফারেন্স ভিডিও দেখবে (ফ্রেম, শিরোনাম, লেখা), নিজেদের মধ্যে আলোচনা করে পরিকল্পনা করবে, তারপর একই ধরনের ক্যারেক্টার/ব্যাকগ্রাউন্ড/ভয়েসে ভিডিও বানাবে। শুধু ছবির স্লাইডশো নয় — প্রতিটা ক্যারেক্টার হাঁটবে, কথা বললে মুখ নড়বে, হাত নাড়বে, বসবে, খাবে; মাথা-শরীর-হাত-পা আলাদা নড়বে।'},
  {kind:'নিয়ম',text:'ভিডিওতে কোনো ক্যাপশন যুক্ত করা যাবে না — স্পষ্ট করে ক্যাপশন চাইলেই কেবল বসবে।'},
];
export function seedMemory(mem){
  let m={notes:[...(mem?.notes||[])],deleted:[...(mem?.deleted||[])],migrated:!!mem?.migrated};
  for(const seedNote of STYLE_MEMORY_SEED){
    if(m.deleted.includes(norm(seedNote.text)))continue;
    if(m.notes.some(n=>norm(n.text)===norm(seedNote.text)))continue;
    m.notes.push({id:'seed-v37-'+norm(seedNote.text).length+'-'+m.notes.length,
      text:seedNote.text,kind:seedNote.kind,source:'স্থায়ী স্টাইল প্রিসেট v3.7',
      at:'2026-12-16T00:00:00.000Z'});
  }
  return m;
}

export function loadMemory(){
  try{const m=JSON.parse(store?.getItem(KEY));if(m&&Array.isArray(m.notes))return seedMemory(m);}catch{}
  return seedMemory({notes:[],deleted:[],migrated:false});
}
export function saveMemory(m){try{store?.setItem(KEY,JSON.stringify(m))}catch{}}
export const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
export function addNote(mem,text,kind='তথ্য',source='চ্যাট'){
  text=String(text||'').trim().slice(0,500); if(text.length<3)return mem;
  if(mem.notes.some(n=>norm(n.text)===norm(text)))return mem;
  const note={id:Date.now()+''+Math.floor(Math.random()*999),text,kind,source,at:new Date().toISOString()};
  return {...mem,notes:[note,...mem.notes].slice(0,500),
    deleted:(mem.deleted||[]).filter(d=>d!==norm(text))};
}
// Local extraction (no LLM needed): explicit "মনে রাখো" + common fact patterns.
const PATTERNS=[
  [/মনে\s*(রাখো|রেখো|রাখবেন)[:ঃ]?\s*(.+)/i,'নিয়ম'],
  [/remember[: ]+(.+)/i,'নিয়ম'],
  [/(আমার নাম\s+\S+(?:\s+\S+){0,2})/,'তথ্য'],
  [/(আমি\s+.{3,60}?(?:পছন্দ করি|ভালোবাসি|চাই না|চাই))/,'পছন্দ'],
  [/(আমার\s+.{3,60}?(?:আছে|নেই|হবে|লাগবে))/,'তথ্য'],
  [/(নিয়ম[:ঃ]\s*.{3,120})/,'নিয়ম'],
  [/(সবসময়\s+.{3,80})/,'নিয়ম'],
  [/(কখনো\s+.{3,80}?(?:না|নয়|করবে না|করো না))/,'নিয়ম'],
];
export function extractLocal(text){
  const out=[]; const t=String(text||'');
  for(const [re,kind] of PATTERNS){const m=t.match(re);if(m)out.push({text:(m[2]||m[1]).trim(),kind});}
  return out;
}
export function learnFromText(mem,text,source='চ্যাট'){
  let m=mem; for(const n of extractLocal(text))m=addNote(m,n.text,n.kind,source); return m;
}
// Relevance: word-overlap score (Bengali+English), recent notes break ties.
const words=s=>new Set(norm(s).split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>1));
export function relevantNotes(mem,query,limit=8){
  const q=words(query);
  return mem.notes.map((n,i)=>{let s=0;for(const w of words(n.text))if(q.has(w))s++;
    return {n,s:s*10+(n.kind==='নিয়ম'?3:0)-i/1000};})
    .filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,limit).map(x=>x.n);
}
export function memoryPrompt(mem,query){
  const rel=relevantNotes(mem,query);
  if(!rel.length)return '';
  return '\n\nব্যবহারকারী সম্পর্কে মনে রাখা তথ্য/নিয়ম (আগের সব চ্যাট থেকে — এগুলো মানবে):\n'+
    rel.map(n=>`- [${n.kind}] ${n.text}`).join('\n');
}
export function searchNotes(mem,q){
  q=norm(q); if(!q)return mem.notes;
  return mem.notes.filter(n=>norm(n.text).includes(q)||norm(n.kind).includes(q));
}
export function exportMemory(mem,chats,tasks){
  return JSON.stringify({app:'AI Chat Board',version:3,exportedAt:new Date().toISOString(),
    memory:mem,chats:chats||[],tasks:tasks||[]},null,2);
}
export function importMemory(json){
  const d=JSON.parse(json);
  const mem=d.memory||d;
  if(!mem||!Array.isArray(mem.notes))throw new Error('ঠিক ফাইল নয় — memory notes পাওয়া যায়নি');
  return {memory:seedMemory({notes:mem.notes.filter(n=>n&&n.text).slice(0,500),deleted:mem.deleted||[],migrated:true}),
    chats:Array.isArray(d.chats)?d.chats:null,tasks:Array.isArray(d.tasks)?d.tasks:null};
}
// Parse LLM summary output: one fact per line, "- " bullets.
export function notesFromSummary(text){
  return String(text||'').split('\n').map(l=>l.replace(/^[-•*\d.)\s]+/,'').trim())
    .filter(l=>l.length>4&&l.length<300&&!/^(কিছু|নেই|none)/i.test(l)).slice(0,10);
}

// --- Cloud merge (v3.3): local + cloud union, dedupe, tombstones win ---
// Deleting a CHAT never touches memory. Deleting a NOTE adds a tombstone so
// cloud restore cannot resurrect it. Only explicit "সব মেমোরি মুছুন" clears all.
export function deleteNote(mem,note){
  return {...mem,notes:mem.notes.filter(n=>n.id!==note.id),
    deleted:[...new Set([norm(note.text),...(mem.deleted||[])])].slice(0,500)};
}
export function mergeMemory(a,b){
  const deleted=[...new Set([...(a?.deleted||[]),...(b?.deleted||[])])].slice(0,500);
  const byText=new Map();
  for(const n of [...(a?.notes||[]),...(b?.notes||[])]){
    if(!n||!n.text)continue; const k=norm(n.text);
    if(deleted.includes(k))continue;
    const old=byText.get(k);
    if(!old||String(n.at||'')>String(old.at||''))byText.set(k,n);
  }
  const notes=[...byText.values()]
    .sort((x,y)=>String(y.at||'').localeCompare(String(x.at||''))).slice(0,500);
  return seedMemory({notes,deleted,migrated:true});
}
export function mergeRules(a,b){
  const lines=s=>String(s||'').split('\n').map(x=>x.trim()).filter(Boolean);
  const seen=new Set(),out=[];
  for(const l of [...lines(a),...lines(b)]){
    const k=norm(l); if(seen.has(k))continue; seen.add(k); out.push(l);
  }
  return out.join('\n').slice(0,4000);
}
export function mergeSummaries(a,b){
  const seen=new Set(),out=[];
  for(const s of [...(a||[]),...(b||[])]){
    if(!s||!s.title)continue; const k=norm(s.title+'|'+(s.summary||''));
    if(seen.has(k))continue; seen.add(k); out.push(s);
  }
  return out.sort((x,y)=>String(y.at||'').localeCompare(String(x.at||''))).slice(0,50);
}
export function chatsSummary(chats){
  return (chats||[]).filter(c=>(c.msgs||[]).length).slice(0,50).map(c=>({
    title:String(c.title||'চ্যাট').slice(0,80),
    summary:(c.msgs||[]).filter(m=>m.role==='user').slice(-3)
      .map(m=>String(m.content).slice(0,160)).join(' / ').slice(0,500),
    msgs:(c.msgs||[]).length,at:c.at||null}));
}
