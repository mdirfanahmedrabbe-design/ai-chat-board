// Free LLM rotation — no key needed by default. Optional keys only in localStorage.
export const FREE_MODELS = [
  { id:'kilo-ember', label:'Muse Ember (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'meta/muse-ember-1.1:free' },
  { id:'kilo-nemotron', label:'Nemotron Ultra (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3-ultra-550b-a55b:free' },
  { id:'kilo-flint', label:'Flint (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'recursive/flint-v1.1:free' },
  { id:'kilo-glm', label:'GLM (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'z-ai/glm-5.3:free' },
  { id:'kilo-nemotron-light', label:'Nemotron Lightning (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3.5-lightning:free' },
  { id:'ovh', label:'GPT-OSS 120B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'gpt-oss-120b' },
  { id:'pollinations', label:'Pollinations (ফ্রি)', url:'https://text.pollinations.ai/openai', model:'openai-fast' },
];
export const KEY_PROVIDERS = {
  groq:{label:'Groq (নিজের ফ্রি key)',url:'https://api.groq.com/openai/v1/chat/completions',model:'openai/gpt-oss-120b',keyUrl:'https://console.groq.com/keys'},
  openrouter:{label:'OpenRouter (নিজের ফ্রি key)',url:'https://openrouter.ai/api/v1/chat/completions',model:'openrouter/free',keyUrl:'https://openrouter.ai/keys'},
  gemini:{label:'Gemini (নিজের ফ্রি key)',model:'gemini-3.5-flash-lite',keyUrl:'https://aistudio.google.com/apikey'},
};
const SYS='তুমি AI Chat Board-এর সহায়ক। ব্যবহারকারীর ভাষায় (বাংলা হলে বাংলায়) সহজ, পরিষ্কার, কাজের উত্তর দাও। সব ধরনের প্রশ্নে সাহায্য করো: লেখা, গল্প, পড়াশোনা, ব্যবসা, কোড, পরিকল্পনা। জানা না থাকলে সৎভাবে বলো।';
async function callOpenAI(url,model,messages,key,system){
  const SYSUSE=system||SYS;
  const h={'content-type':'application/json'}; if(key)h.authorization=`Bearer ${key}`;
  const r=await fetch(url,{method:'POST',headers:h,body:JSON.stringify({model,messages:[{role:'system',content:SYSUSE},...messages],temperature:0.6,max_tokens:2500})});
  const b=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(b?.error?.message||`HTTP ${r.status}`),{status:r.status});
  const t=b?.choices?.[0]?.message?.content?.trim(); if(!t)throw new Error('খালি উত্তর'); return t;
}
async function callGemini(model,messages,key,system){
  const prompt=(system||SYS)+'\n\n'+messages.map(m=>(m.role==='user'?'ব্যবহারকারী: ':'AI: ')+m.content).join('\n');
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.6,maxOutputTokens:2500}})});
  const b=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(b?.error?.message||`HTTP ${r.status}`),{status:r.status});
  const t=b?.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('').trim(); if(!t)throw new Error('খালি উত্তর'); return t;
}
// Auto rotation: try chosen model first (or all), on 429/error mark red, next automatically.
// onSwitch(prevLabel,nextLabel): called when a provider fails and the next takes over
// MID-TASK — caller passes full task state in messages, so work resumes from same point.
export async function askRaw(messages,{choice='auto',keys={},onStatus,onSwitch,system,maxTokens}={}){
  const attempts=[];
  const free = choice==='auto'?FREE_MODELS:[...FREE_MODELS.filter(m=>m.id===choice),...FREE_MODELS.filter(m=>m.id!==choice)];
  for(const m of free)attempts.push({id:m.id,label:m.label,run:()=>callOpenAI(m.url,m.model,messages,null,system)});
  for(const [pid,p] of Object.entries(KEY_PROVIDERS)){
    (keys[pid]||[]).filter(Boolean).forEach((k,i)=>attempts.push({id:`${pid}-${i}`,label:`${p.label} #${i+1}`,run:()=>pid==='gemini'?callGemini(p.model,messages,k,system):callOpenAI(p.url,p.model,messages,k,system)}));
  }
  let last=null, prevFailed=null;
  for(const a of attempts){
    try{
      if(prevFailed)onSwitch?.(prevFailed,a.label);
      onStatus?.(a.id,'trying'); const text=await a.run(); onStatus?.(a.id,'healthy');
      return {text,by:a.label,switchedFrom:prevFailed};
    }catch(e){ last=e; prevFailed=a.label; onStatus?.(a.id,e.status===429||e.status===402?'limited':'error'); }
  }
  throw Object.assign(new Error('সব ফ্রি AI এখন ব্যস্ত/লিমিটে। ('+(last?.message||'')+')'),{allBusy:true});
}
export async function ask(messages,opts={}){
  try{ return await askRaw(messages,opts); }
  catch(e){ throw new Error(e.message+' ১ মিনিট অপেক্ষা করে আবার পাঠান।'); }
}
export const maskKey=k=>k.length>8?`${k.slice(0,4)}…${k.slice(-4)}`:'••••';
