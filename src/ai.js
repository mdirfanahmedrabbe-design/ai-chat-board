// Free LLM rotation — no key needed by default. Server providers (keys in Cloudflare) auto-join.
import {SERVER_PROVIDERS} from './providers.js';
import {BENGALI_RULES,LANGUAGE_RULES,correctBengali,cleanBengaliAnswer,detectMixedLanguage,isBengaliText,wantsEnglish,needsProofread} from './spell.js';
import {VIDEO_SOP_BN} from './sop.js';
export {BENGALI_RULES,LANGUAGE_RULES,correctBengali,cleanBengaliAnswer};
export {SERVER_PROVIDERS};
export const LLM_PROXY='https://ai-chat-llm.mdrabbekhan00.workers.dev';
export const APP_KEY='bca9619605f8816bf3b38597b09a11b1762d68bc51a29f62';
let serverCache=null,serverAt=0;
export async function serverProviders(){
  if(serverCache&&Date.now()-serverAt<300000)return serverCache;
  try{
    const r=await fetch(LLM_PROXY+'/providers',{headers:{authorization:`Bearer ${APP_KEY}`},signal:AbortSignal.timeout(12000)});
    const b=await r.json().catch(()=>({}));
    serverCache=r.ok&&Array.isArray(b.providers)?b.providers:[];
  }catch{serverCache=[]}
  serverAt=Date.now(); return serverCache;
}
async function callServer(provider,model,messages,system,timeoutMs=60000){
  const r=await fetch(LLM_PROXY+'/chat',{method:'POST',
    headers:{authorization:`Bearer ${APP_KEY}`,'content-type':'application/json'},
    body:JSON.stringify({provider,model,messages,system:system||BASE_SYSTEM}),signal:AbortSignal.timeout(timeoutMs)});
  const b=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(b?.error||`HTTP ${r.status}`),{status:r.status});
  if(!b.text)throw new Error('খালি উত্তর'); return b.text;
}
export const FREE_MODELS = [
  { id:'kilo-lightning', label:'Nemotron Lightning (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3.5-lightning:free' },
  { id:'kilo-ember', label:'Muse Ember (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'meta/muse-ember-1.1:free' },
  { id:'kilo-nano', label:'Nemotron Nano Omni (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free' },
  { id:'kilo-supervl', label:'Nemotron Super VL (ছবি) (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3.5-super-vl:free' },
  { id:'kilo-ultra', label:'Nemotron Ultra 550B (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3-ultra-550b-a55b:free' },
  { id:'kilo-flint', label:'Flint (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'recursive/flint-v1.1:free' },
  { id:'kilo-glm', label:'GLM 5.3 (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'z-ai/glm-5.3:free' },
  { id:'kilo-glm-latest', label:'GLM Latest (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'~z-ai/glm-latest:free' },
  { id:'kilo-toolcall-fast', label:'Toolcall Fast (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'scaledown/toolcall-fast:free' },
  { id:'kilo-toolcall', label:'Toolcall (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'scaledown/toolcall:free' },
  { id:'ovh-gpt-oss-120b', label:'gpt-oss-120b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'gpt-oss-120b' },
  { id:'ovh-gpt-oss-20b', label:'gpt-oss-20b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'gpt-oss-20b' },
  { id:'ovh-meta-llama-3_3-70b-instruct', label:'Meta-Llama-3_3-70B-Instruct (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Meta-Llama-3_3-70B-Instruct' },
  { id:'ovh-mistral-small-3.2-24b-instruct-2506', label:'Mistral-Small-3.2-24B-Instruct-2506 (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Mistral-Small-3.2-24B-Instruct-2506' },
  { id:'ovh-qwen3.5-9b', label:'Qwen3.5-9B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen3.5-9B' },
  { id:'ovh-qwen3.8-27b', label:'Qwen3.8-27B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen3.8-27B' },
  { id:'ovh-qwen3.6-27b', label:'Qwen3.6-27B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen3.6-27B' },
  { id:'ovh-qwen3.6-35b-a3b', label:'qwen3.6-35b-a3b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'qwen3.6-35b-a3b' },
  { id:'ovh-qwen3.5-397b-a17b', label:'Qwen3.5-397B-A17B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen3.5-397B-A17B' },
  { id:'ovh-deepseek-v4.1-flash-1017', label:'DeepSeek-V4.1-Flash-1017 (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'DeepSeek-V4.1-Flash-1017' },
  { id:'ovh-gemma-4-26b-a4b', label:'gemma-4-26b-a4b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'gemma-4-26b-a4b' },
  { id:'ovh-nemotron3-omni-30b', label:'nemotron3-omni-30b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'nemotron3-omni-30b' },
  { id:'ovh-nemotron3-nano-30b', label:'nemotron3-nano-30b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'nemotron3-nano-30b' },
  { id:'ovh-qwen3-vl-30b-a3b', label:'qwen3-vl-30b-a3b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'qwen3-vl-30b-a3b' },
  { id:'ovh-qwen2.5-vl-72b-instruct', label:'Qwen2.5-VL-72B-Instruct (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen2.5-VL-72B-Instruct' },
  { id:'ovh-laguna-xs-2.1', label:'laguna-xs-2.1 (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'laguna-xs-2.1' },
  { id:'ovh-clef-flash', label:'clef-flash (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'clef-flash' },
  { id:'ovh-solaria-3', label:'solaria-3 (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'solaria-3' },
  { id:'pollinations', label:'GPT-6 Luna (Pollinations ফ্রি)', url:'https://text.pollinations.ai/openai', model:'openai-fast' },
];
export const KEY_PROVIDERS = {
  groq:{label:'Groq',url:'https://api.groq.com/openai/v1/chat/completions',keyUrl:'https://console.groq.com/keys',models:['openai/gpt-oss-120b','openai/gpt-oss-20b','llama-3.3-70b-versatile','llama-3.1-8b-instant','qwen/qwen3-32b','moonshotai/kimi-k2-instruct']},
  openrouter:{label:'OpenRouter (সব :free মডেল)',url:'https://openrouter.ai/api/v1/chat/completions',keyUrl:'https://openrouter.ai/keys',models:['openrouter/free','meta/muse-ember-1.1:free','nvidia/nemotron-3.5-lightning:free','nvidia/nemotron-3-ultra-550b-a55b:free','nvidia/nemotron-3.5-super-vl:free','nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free','recursive/flint-v1.1:free','~recursive/flint-latest:free','z-ai/glm-5.3:free','~z-ai/glm-latest:free','liquid/lfm-3-1.7b:free','google/gemma-4-26b-a4b-it:free','google/gemma-4-31b-it:free','scaledown/toolcall-fast:free','scaledown/toolcall:free']},
  gemini:{label:'Gemini',keyUrl:'https://aistudio.google.com/apikey',models:['gemini-3.5-flash-lite','gemini-3.5-flash','gemini-2.5-flash-lite']},
  cerebras:{label:'Cerebras',url:'https://api.cerebras.ai/v1/chat/completions',keyUrl:'https://cloud.cerebras.ai',models:['gpt-oss-120b','llama-3.3-70b','qwen-3-32b','llama3.1-8b']},
  sambanova:{label:'SambaNova',url:'https://api.sambanova.ai/v1/chat/completions',keyUrl:'https://cloud.sambanova.ai',models:['Meta-Llama-3.3-70B-Instruct','DeepSeek-V3-0324','Qwen3-32B','gpt-oss-120b']},
  mistral:{label:'Mistral',url:'https://api.mistral.ai/v1/chat/completions',keyUrl:'https://console.mistral.ai/api-keys',models:['mistral-small-latest','mistral-medium-latest','codestral-latest','ministral-8b-latest']},
  cohere:{label:'Cohere',url:'https://api.cohere.com/compatibility/v1/chat/completions',keyUrl:'https://dashboard.cohere.com/api-keys',models:['command-a-03-2025','command-r-plus-08-2024','command-r-08-2024']},
  together:{label:'Together',url:'https://api.together.xyz/v1/chat/completions',keyUrl:'https://api.together.ai/settings/api-keys',models:['meta-llama/Llama-3.3-70B-Instruct-Turbo-Free','deepseek-ai/DeepSeek-R1-Distill-Llama-70B-free']},
  deepinfra:{label:'DeepInfra',url:'https://api.deepinfra.com/v1/openai/chat/completions',keyUrl:'https://deepinfra.com/dash/api_keys',models:['meta-llama/Meta-Llama-3.1-70B-Instruct','deepseek-ai/DeepSeek-V3','Qwen/Qwen3-32B']},
  huggingface:{label:'Hugging Face',url:'https://router.huggingface.co/v1/chat/completions',keyUrl:'https://huggingface.co/settings/tokens',models:['meta-llama/Llama-3.3-70B-Instruct','Qwen/Qwen3-32B','deepseek-ai/DeepSeek-V3']},
  github:{label:'GitHub Models',url:'https://models.github.ai/inference/chat/completions',keyUrl:'https://github.com/settings/tokens',models:['openai/gpt-4o-mini','meta/llama-3.3-70b-instruct','deepseek/deepseek-r1']},
  cloudflare:{label:'Cloudflare Workers AI (account id সহ key)',url:'https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1/chat/completions',keyUrl:'https://dash.cloudflare.com/profile/api-tokens',models:['@cf/meta/llama-3.3-70b-instruct-fp8-fast','@cf/qwen/qwen3-30b-a3b-fp8']},
  nvidia:{label:'NVIDIA NIM',url:'https://integrate.api.nvidia.com/v1/chat/completions',keyUrl:'https://build.nvidia.com',models:['meta/llama-3.3-70b-instruct','deepseek-ai/deepseek-r1','qwen/qwen3-235b-a22b']},
  ai21:{label:'AI21',url:'https://api.ai21.com/studio/v1/chat/completions',keyUrl:'https://studio.ai21.com/account/api-key',models:['jamba-large','jamba-mini']},
  hyperbolic:{label:'Hyperbolic',url:'https://api.hyperbolic.xyz/v1/chat/completions',keyUrl:'https://app.hyperbolic.xyz/settings',models:['meta-llama/Meta-Llama-3.1-405B-Instruct','deepseek-ai/DeepSeek-V3','Qwen/Qwen3-235B-A22B']},
};
export const BASE_SYSTEM='তুমি AI Chat Board-এর সহায়ক এজেন্ট। ভিডিও/কার্টুনের কাজে নিচের SOP পুরোপুরি মানবে — এজেন্টরাই সব তৈরি করবে, ব্যবহারকারী শুধু অর্ডার দেবেন।\n'+VIDEO_SOP_BN+'\n ব্যবহারকারী বাংলায় লিখলে উত্তর ১০০% শুদ্ধ বাংলায় দাও — ইংরেজি বাক্য একদম নয় (শুধু নাম/প্রযুক্তিগত শব্দ/কোড/লিংক ছাড়া)। সহজ, পরিষ্কার, কাজের উত্তর দাও। সব ধরনের প্রশ্নে সাহায্য করো: লেখা, গল্প, পড়াশোনা, ব্যবসা, কোড, পরিকল্পনা। জানা না থাকলে সৎভাবে বলো।\n'+LANGUAGE_RULES+'\n'+BENGALI_RULES;
async function callOpenAI(url,model,messages,key,system,timeoutMs=60000){
  const SYSUSE=system||BASE_SYSTEM;
  const h={'content-type':'application/json'}; if(key)h.authorization=`Bearer ${key}`;
  const r=await fetch(url,{method:'POST',headers:h,signal:AbortSignal.timeout(timeoutMs),body:JSON.stringify({model,messages:[{role:'system',content:SYSUSE},...messages],temperature:0.6,max_tokens:2500})});
  const b=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(b?.error?.message||`HTTP ${r.status}`),{status:r.status});
  let t=b?.choices?.[0]?.message?.content; if(Array.isArray(t))t=t.map(x=>x.text||'').join(''); t=String(t||'').trim(); if(!t)throw new Error('খালি উত্তর'); return t;
}
async function callGemini(model,messages,key,system,timeoutMs=60000){
  const prompt=(system||BASE_SYSTEM)+'\n\n'+messages.map(m=>(m.role==='user'?'ব্যবহারকারী: ':'AI: ')+m.content).join('\n');
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,{method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(timeoutMs),body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.6,maxOutputTokens:2500}})});
  const b=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(b?.error?.message||`HTTP ${r.status}`),{status:r.status});
  const t=b?.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('').trim(); if(!t)throw new Error('খালি উত্তর'); return t;
}
// Auto rotation: try chosen model first (or all), on 429/error mark red, next automatically.
// onSwitch(prevLabel,nextLabel): called when a provider fails and the next takes over
// MID-TASK — caller passes full task state in messages, so work resumes from same point.
export async function askRaw(messages,{choice='auto',keys={},onStatus,onSwitch,system,maxTokens,noRace=false,deadlineMs=150000,perAttemptMs=60000}={}){
  const hardDeadline=Date.now()+deadlineMs;
  const attemptTimeout=()=>Math.max(1000,Math.min(perAttemptMs,hardDeadline-Date.now()));
  system=system?system+'\n'+LANGUAGE_RULES+'\n'+BENGALI_RULES:BASE_SYSTEM;
  const attempts=[];
  const free = choice==='auto'?FREE_MODELS:[...FREE_MODELS.filter(m=>m.id===choice),...FREE_MODELS.filter(m=>m.id!==choice)];
  for(const m of free)attempts.push({id:m.id,label:m.label,run:()=>callOpenAI(m.url,m.model,messages,null,system,attemptTimeout())});
  // Server-key providers (user enters nothing): auto-included when secret set on server.
  for(const p of await serverProviders())
    for(const model of p.models)
      attempts.push({id:`srv-${p.id}`,label:`${p.label} ${model} (সার্ভার)`,
        run:()=>callServer(p.id,model,messages,system,attemptTimeout())});
  for(const [pid,p] of Object.entries(KEY_PROVIDERS)){
    (keys[pid]||[]).filter(Boolean).forEach((k,i)=>(p.models||[p.model]).forEach(model=>
      attempts.push({id:`${pid}-${i}`,label:`${p.label} ${model} #${i+1}`,
        run:()=>pid==='gemini'?callGemini(model,messages,k,system,attemptTimeout()):callOpenAI(p.url,model,messages,k,system,attemptTimeout())})));
  }
  const t0=Date.now();
  // Superfast: short chat questions race top-2 free models, first answer wins.
  const lastUser=[...messages].reverse().find(m=>m.role==='user')?.content||'';
  if(!noRace&&choice==='auto'&&String(lastUser).length<300&&attempts.length>1){
    const racers=attempts.slice(0,2);
    racers.forEach(a=>onStatus?.(a.id,'trying'));
    try{
      const win=await Promise.any(racers.map(async a=>({text:await a.run(),by:a.label,id:a.id})));
      onStatus?.(win.id,'healthy');
      return {...win,ms:Date.now()-t0,raced:true};
    }catch{/* both failed: fall through to full rotation */}
  }
  let last=null, prevFailed=null;
  const deadline=hardDeadline; // never spin for hours on a 3GB phone
  for(const a of attempts){
    if(Date.now()>deadline)break;
    try{
      if(prevFailed)onSwitch?.(prevFailed,a.label);
      onStatus?.(a.id,'trying'); const text=await a.run(); onStatus?.(a.id,'healthy');
      return {text,by:a.label,switchedFrom:prevFailed,ms:Date.now()-t0};
    }catch(e){ last=e; prevFailed=a.label; onStatus?.(a.id,e.status===429||e.status===402?'limited':'error'); }
  }
  throw Object.assign(new Error('সব ফ্রি AI এখন ব্যস্ত/লিমিটে। ('+(last?.message||'')+')'),{allBusy:true});
}
export async function ask(messages,opts={}){
  let res;
  try{ res=await askRaw(messages,opts); }
  catch(e){ throw new Error(e.message+' ১ মিনিট অপেক্ষা করে আবার পাঠান।'); }
  // Bengali spelling layer: dictionary corrector always; one fast proofread
  // pass only for long answers where errors are detected (keeps speed).
  const lastUser=[...messages].reverse().find(m=>m.role==='user')?.content||'';
  const bnUser=isBengaliText(lastUser)&&!wantsEnglish(lastUser);
  let text=bnUser?cleanBengaliAnswer(res.text):correctBengali(res.text);
  // Still English sentences / garbled English in a Bengali answer: one fast
  // rewrite pass into 100% Bengali (names/terms/code/URLs kept).
  if(bnUser&&!opts.noProofread&&detectMixedLanguage(text).mixed){
    try{
      const rw=await Promise.race([
        askRaw([{role:'user',content:'নিচের উত্তরটা পুরোপুরি শুদ্ধ বাংলায় আবার লেখো। ইংরেজি বাক্য একটাও থাকবে না — শুধু নাম, প্রযুক্তিগত শব্দ, কোড ও লিংক ইংরেজিতে থাকতে পারে। অর্থ ও সাজ একই রাখো, কিছু যোগ/বাদ দেবে না, ব্যাখ্যা দেবে না, শুধু বাংলা উত্তরটা দাও।\n\n'+text}],
          {choice:'kilo-lightning',keys:opts.keys||{},noRace:true,
           system:'তুমি বাংলা সম্পাদক। শুধু ১০০% বাংলায় লেখা উত্তরটা দাও।'}),
        new Promise((_,rej)=>setTimeout(()=>rej(new Error('rewrite timeout')),25000))]);
      const fixed=cleanBengaliAnswer(rw.text);
      if(fixed&&!detectMixedLanguage(fixed).englishDominant&&
         fixed.length>text.length*0.5)text=fixed;
    }catch{/* cleaned text stands */}
  }
  if(needsProofread(res.text)&&!opts.noProofread){
    try{
      const proof=await Promise.race([
        askRaw([{role:'user',content:'নিচের বাংলা লেখাটার বানান, শব্দ ও ব্যাকরণ শুদ্ধ করে হুবহু একই অর্থ ও সাজে ফেরত দাও। কিছু যোগ/বাদ দেবে না, ব্যাখ্যা দেবে না, শুধু শুদ্ধ লেখাটা দাও। কোড, লিংক ও ইংরেজি নাম বদলাবে না।\n\n'+text}],
          {choice:'kilo-lightning',keys:opts.keys||{},noRace:true,
           system:'তুমি বাংলা প্রুফরিডার। শুধু শুদ্ধ করা লেখাটা দাও।'}),
        new Promise((_,rej)=>setTimeout(()=>rej(new Error('proofread timeout')),25000))]);
      const fixed=bnUser?cleanBengaliAnswer(proof.text):correctBengali(proof.text);
      if(fixed.length>text.length*0.7&&fixed.length<text.length*1.3)text=fixed;
    }catch{/* proofread optional: dictionary-corrected text stands */}
  }
  return {...res,text};
}
export const maskKey=k=>k.length>8?`${k.slice(0,4)}…${k.slice(-4)}`:'••••';
// Vision: Muse Ember accepts images (verified). Falls back with honest error.
export async function askVision(images,prompt,{timeoutMs=60000}={}){
  const visionDeadline=Date.now()+timeoutMs;
  const content=[{type:'text',text:prompt},...images.slice(0,5).map(u=>({type:'image_url',image_url:{url:u}}))];
  const t0=Date.now();
  const sys='তুমি ছবি/ভিডিওর ফ্রেম দেখে বাংলায় সহজ করে বর্ণনা ও উত্তর দাও। যা দেখছ শুধু তাই বলো, আন্দাজ করো না।';
  let lastErr=null;
  for(const model of ['meta/muse-ember-1.1:free','nvidia/nemotron-3.5-super-vl:free','nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free']){
    const left=visionDeadline-Date.now(); if(left<1000)break;
    try{const text=await callOpenAI('https://ai-gateway.kilo.ai/api/v1/chat/completions',
      model,[{role:'user',content}],null,sys,left);
      return {text:cleanBengaliAnswer(text),by:'ছবি দেখে AI',ms:Date.now()-t0};}
    catch(e){lastErr=e}
  }
  throw new Error('ছবি দেখার AI এখন ব্যস্ত — আবার পাঠান। ('+(lastErr?.message||'')+')');
}
