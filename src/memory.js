// Long-term memory: everything remembered across chats/tasks, on the phone only.
// Stored in localStorage (survives app updates — same package/origin).
const KEY='acb.memory.v1';
const store=typeof localStorage!=='undefined'?localStorage:null;
export function loadMemory(){
  try{const m=JSON.parse(store?.getItem(KEY));if(m&&Array.isArray(m.notes))return m;}catch{}
  return {notes:[],migrated:false};
}
export function saveMemory(m){try{store?.setItem(KEY,JSON.stringify(m))}catch{}}
const norm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
export function addNote(mem,text,kind='তথ্য',source='চ্যাট'){
  text=String(text||'').trim().slice(0,500); if(text.length<3)return mem;
  if(mem.notes.some(n=>norm(n.text)===norm(text)))return mem;
  const note={id:Date.now()+''+Math.floor(Math.random()*999),text,kind,source,at:new Date().toISOString()};
  return {...mem,notes:[note,...mem.notes].slice(0,500)};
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
    .sort((a,b)=>b.s-a.s).slice(0,limit).map(x=>x.n);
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
  return {memory:{notes:mem.notes.filter(n=>n&&n.text).slice(0,500),migrated:true},
    chats:Array.isArray(d.chats)?d.chats:null,tasks:Array.isArray(d.tasks)?d.tasks:null};
}
// Parse LLM summary output: one fact per line, "- " bullets.
export function notesFromSummary(text){
  return String(text||'').split('\n').map(l=>l.replace(/^[-•*\d.)\s]+/,'').trim())
    .filter(l=>l.length>4&&l.length<300&&!/^(কিছু|নেই|none)/i.test(l)).slice(0,10);
}
