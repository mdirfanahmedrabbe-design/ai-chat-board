// Free LLM rotation — no key needed by default. Server providers (keys in Cloudflare) auto-join.
import {SERVER_PROVIDERS} from './providers.js';
import {BENGALI_RULES,LANGUAGE_RULES,correctBengali,cleanBengaliAnswer,detectMixedLanguage,isBengaliText,wantsEnglish,needsProofread} from './spell.js';
import {VIDEO_SOP_BN} from './sop.js';
import {AUTO_RETRY_MS,backoffForRound,parseRetryAfterMs,ModelHealth,waitLabelBn,sleepCountdown} from './retry.js';
import {offlineAnswer,readAnswerCache,writeAnswerCache,isTimeSensitive} from './offline.js';
export {AUTO_RETRY_MS};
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
// Live-verified 16 Dec 2026 from VM: kilo-auto/free, solar-mini,
// openrouter/free, lightning, nano-omni, flint answered; Pollinations
// GET text answered (POST alias broken); OVH anonymous 429 from shared
// IP (2 RPM/IP/model — phone IP usually fine); ember/toolcall dead (404/400).
export const FREE_MODELS = [
  { id:'kilo-auto', label:'Kilo Auto ফ্রি (সেরা ফ্রি মডেল)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'kilo-auto/free' },
  { id:'kilo-solar', label:'Solar Mini (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'upstage/solar-mini-4-5-free' },
  { id:'kilo-openrouter', label:'OpenRouter ফ্রি পুল (Kilo)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'openrouter/free' },
  { id:'kilo-lightning', label:'Nemotron Lightning (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3.5-lightning:free' },
  { id:'kilo-nano', label:'Nemotron Nano Omni (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free' },
  { id:'kilo-flint', label:'Flint (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'recursive/flint-v1.1:free' },
  { id:'pollinations', label:'Pollinations ফ্রি', kind:'pollinations-get', model:'openai-fast' },
  { id:'ovh-gpt-oss-20b', label:'gpt-oss-20b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'gpt-oss-20b' },
  { id:'ovh-qwen3.5-9b', label:'Qwen3.5-9B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen3.5-9B' },
  { id:'ovh-mistral-small-3.2-24b-instruct-2506', label:'Mistral-Small-3.2-24B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Mistral-Small-3.2-24B-Instruct-2506' },
  { id:'kilo-supervl', label:'Nemotron Super VL (ছবি) (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3.5-super-vl:free' },
  { id:'kilo-ultra', label:'Nemotron Ultra 550B (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'nvidia/nemotron-3-ultra-550b-a55b:free' },
  { id:'kilo-glm', label:'GLM 5.3 (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'z-ai/glm-5.3:free' },
  { id:'kilo-glm-latest', label:'GLM Latest (Kilo ফ্রি)', url:'https://ai-gateway.kilo.ai/api/v1/chat/completions', model:'~z-ai/glm-latest:free' },
  { id:'ovh-gpt-oss-120b', label:'gpt-oss-120b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'gpt-oss-120b' },
  { id:'ovh-meta-llama-3_3-70b-instruct', label:'Meta-Llama-3_3-70B-Instruct (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Meta-Llama-3_3-70B-Instruct' },
  { id:'ovh-qwen3.8-27b', label:'Qwen3.8-27B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen3.8-27B' },
  { id:'ovh-qwen3.6-27b', label:'Qwen3.6-27B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen3.6-27B' },
  { id:'ovh-qwen3.6-35b-a3b', label:'qwen3.6-35b-a3b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'qwen3.6-35b-a3b' },
  { id:'ovh-qwen3.5-397b-a17b', label:'Qwen3.5-397B-A17B (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen3.5-397B-A17B' },
  { id:'ovh-deepseek-v4.1-flash-1017', label:'DeepSeek-V4.1-Flash (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'DeepSeek-V4.1-Flash-1017' },
  { id:'ovh-gemma-4-26b-a4b', label:'gemma-4-26b-a4b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'gemma-4-26b-a4b' },
  { id:'ovh-nemotron3-omni-30b', label:'nemotron3-omni-30b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'nemotron3-omni-30b' },
  { id:'ovh-nemotron3-nano-30b', label:'nemotron3-nano-30b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'nemotron3-nano-30b' },
  { id:'ovh-qwen3-vl-30b-a3b', label:'qwen3-vl-30b-a3b (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'qwen3-vl-30b-a3b' },
  { id:'ovh-qwen2.5-vl-72b-instruct', label:'Qwen2.5-VL-72B-Instruct (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'Qwen2.5-VL-72B-Instruct' },
  { id:'ovh-laguna-xs-2.1', label:'laguna-xs-2.1 (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'laguna-xs-2.1' },
  { id:'ovh-clef-flash', label:'clef-flash (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'clef-flash' },
  { id:'ovh-solaria-3', label:'solaria-3 (OVH ফ্রি)', url:'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions', model:'solaria-3' },
];
export const KEY_PROVIDERS = {
  groq:{label:'Groq',url:'https://api.groq.com/openai/v1/chat/completions',keyUrl:'https://console.groq.com/keys',models:['openai/gpt-oss-120b','openai/gpt-oss-20b','llama-3.3-70b-versatile','llama-3.1-8b-instant','qwen/qwen3-32b','moonshotai/kimi-k2-instruct']},
  openrouter:{label:'OpenRouter (সব :free মডেল)',url:'https://openrouter.ai/api/v1/chat/completions',keyUrl:'https://openrouter.ai/keys',models:['openrouter/free','nvidia/nemotron-3.5-lightning:free','nvidia/nemotron-3-ultra-550b-a55b:free','nvidia/nemotron-3.5-super-vl:free','nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free','recursive/flint-v1.1:free','~recursive/flint-latest:free','z-ai/glm-5.3:free','~z-ai/glm-latest:free','liquid/lfm-3-1.7b:free','google/gemma-4-26b-a4b-it:free','google/gemma-4-31b-it:free','kilo-auto/free','upstage/solar-mini-4-5-free']},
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
  if(!r.ok)throw Object.assign(new Error(b?.error?.message||b?.message||`HTTP ${r.status}`),{status:r.status,retryAfter:r.headers.get('retry-after')});
  let t=b?.choices?.[0]?.message?.content; if(Array.isArray(t))t=t.map(x=>x.text||'').join(''); t=String(t||'').trim(); if(!t)throw new Error('খালি উত্তর'); return t;
}
async function callGemini(model,messages,key,system,timeoutMs=60000){
  const prompt=(system||BASE_SYSTEM)+'\n\n'+messages.map(m=>(m.role==='user'?'ব্যবহারকারী: ':'AI: ')+m.content).join('\n');
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,{method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(timeoutMs),body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.6,maxOutputTokens:2500}})});
  const b=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(b?.error?.message||`HTTP ${r.status}`),{status:r.status});
  const t=b?.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('').trim(); if(!t)throw new Error('খালি উত্তর'); return t;
}
// Pollinations anonymous lane: GET text works live; POST alias is broken.
async function callPollinations(messages,system,timeoutMs=45000){
  const flat=(system||BASE_SYSTEM)+'\n\n'+messages.map(m=>
    (m.role==='user'?'ব্যবহারকারী: ':'AI: ')+
    (typeof m.content==='string'?m.content:'')).join('\n');
  const prompt=flat.slice(-6000);
  const r=await fetch('https://text.pollinations.ai/'+encodeURIComponent(prompt)
    +'?model=openai-fast',{signal:AbortSignal.timeout(timeoutMs)});
  const t=(await r.text()).trim();
  if(!r.ok)throw Object.assign(new Error(t.slice(0,200)||`HTTP ${r.status}`),
    {status:r.status,retryAfter:r.headers.get('retry-after')});
  if(!t||/^\{.*"success"\s*:\s*false/.test(t))
    throw Object.assign(new Error(t.slice(0,200)||'খালি উত্তর'),{status:503});
  return t;
}
// Auto rotation + auto-retry queue (v4.3): server providers FIRST
// (Cloudflare small model answered in <1s live), then fastest key-free,
// then the rest. If ALL are busy/429, wait with countdown and retry by
// itself up to autoRetryMs (chat default 5 min) — user never resends.
// Video/agent callers pass short deadlines + autoRetryMs:0 and use their
// local fallbacks, so video never blocks on a busy AI.
const health=new ModelHealth();
const modelSizeRank=m=>{const x=String(m).toLowerCase();
  const n=x.match(/(\d+(?:\.\d+)?)\s*b/);return n?Number(n[1]):50};
export async function askRaw(messages,{choice='auto',keys={},onStatus,onSwitch,onWait,system,
  noRace=false,deadlineMs=150000,perAttemptMs=45000,autoRetryMs=0,signal}={}){
  system=system?system+'\n'+LANGUAGE_RULES+'\n'+BENGALI_RULES:BASE_SYSTEM;
  const t0=Date.now();
  const totalBudget=Math.max(deadlineMs,autoRetryMs||0);
  const hardDeadline=t0+totalBudget;
  const attemptTimeout=()=>Math.max(1000,Math.min(perAttemptMs,hardDeadline-Date.now()));
  async function buildAttempts(){
    const attempts=[];
    // 1) server-key providers first, smallest/fastest model first,
    //    Cloudflare before DeepInfra (DeepInfra has no balance now)
    const srv=[...(await serverProviders())]
      .sort((a,b)=>(a.id==='cloudflare'?0:1)-(b.id==='cloudflare'?0:1));
    for(const p of srv)
      for(const model of [...p.models].sort((a,b)=>modelSizeRank(a)-modelSizeRank(b)))
        attempts.push({id:`srv-${p.id}-${model}`,label:`${p.label} ${model} (সার্ভার)`,
          run:()=>callServer(p.id,model,messages,system,attemptTimeout())});
    // 2) key-free pool (chosen model first if user picked one)
    const free=choice==='auto'?FREE_MODELS
      :[...FREE_MODELS.filter(m=>m.id===choice),...FREE_MODELS.filter(m=>m.id!==choice)];
    for(const m of free)attempts.push({id:m.id,label:m.label,
      run:()=>m.kind==='pollinations-get'
        ?callPollinations(messages,system,attemptTimeout())
        :callOpenAI(m.url,m.model,messages,null,system,attemptTimeout())});
    // 3) user's own optional keys
    for(const [pid,p] of Object.entries(KEY_PROVIDERS)){
      (keys[pid]||[]).filter(Boolean).forEach((k,i)=>(p.models||[p.model]).forEach(model=>
        attempts.push({id:`${pid}-${i}-${model}`,label:`${p.label} ${model} #${i+1}`,
          run:()=>pid==='gemini'?callGemini(model,messages,k,system,attemptTimeout())
            :callOpenAI(p.url,model,messages,k,system,attemptTimeout())})));
    }
    return attempts;
  }
  const attempts=await buildAttempts();
  const lastUser=[...messages].reverse().find(m=>m.role==='user')?.content||'';
  let last=null,prevFailed=null;
  for(let round=0;;round++){
    if(signal?.cancelled)throw Object.assign(new Error('থামানো হয়েছে'),{cancelled:true});
    // superfast race on first round for short questions: top-2 usable
    if(round===0&&!noRace&&choice==='auto'&&String(lastUser).length<300){
      const racers=attempts.filter(a=>health.usable(a.id)).slice(0,2);
      if(racers.length>1){
        racers.forEach(a=>onStatus?.(a.id,'trying'));
        try{
          const win=await Promise.any(racers.map(async a=>{
            try{const text=await a.run();health.markOk(a.id);
              return {text,by:a.label,id:a.id}}
            catch(e){health.markFail(a.id,e);throw e}}));
          onStatus?.(win.id,'healthy');
          return {...win,ms:Date.now()-t0,raced:true,round};
        }catch(e){last=e;prevFailed=racers[0].label}
      }
    }
    // rotate starting point each round so a different provider leads
    const ordered=round===0?attempts
      :[...attempts.slice(round%attempts.length),...attempts.slice(0,round%attempts.length)];
    for(const a of ordered){
      if(signal?.cancelled)throw Object.assign(new Error('থামানো হয়েছে'),{cancelled:true});
      if(Date.now()>hardDeadline)break;
      if(!health.usable(a.id))continue;
      try{
        if(prevFailed&&prevFailed!==a.label)onSwitch?.(prevFailed,a.label);
        onStatus?.(a.id,'trying');
        const text=await a.run();
        health.markOk(a.id);onStatus?.(a.id,'healthy');
        return {text,by:a.label,switchedFrom:prevFailed,ms:Date.now()-t0,round};
      }catch(e){
        last=e;prevFailed=a.label;health.markFail(a.id,e);
        onStatus?.(a.id,e.status===429||e.status===402?'limited':'error');
      }
    }
    const elapsed=Date.now()-t0;
    if(elapsed>=totalBudget||Date.now()>=hardDeadline)break;
    // all busy: wait (countdown shown) and retry automatically
    const retryAfter=parseRetryAfterMs(last?.message,last?.retryAfter);
    const soonest=health.soonestWaitMs(attempts.map(a=>a.id));
    let waitMs=Math.max(backoffForRound(round,retryAfter),
      Math.min(soonest||0,60000));
    waitMs=Math.min(waitMs,Math.max(0,hardDeadline-Date.now()));
    if(waitMs<=0)break;
    onWait?.({round,waitMs,elapsedMs:elapsed,totalMs:totalBudget,
      label:waitLabelBn({round,waitMs,elapsedMs:elapsed,totalMs:totalBudget})});
    const ok=await sleepCountdown(waitMs,{signal,
      onTick:left=>onWait?.({round,waitMs:left*1000,elapsedMs:Date.now()-t0,
        totalMs:totalBudget,
        label:waitLabelBn({round,waitMs:left*1000,
          elapsedMs:Date.now()-t0,totalMs:totalBudget})})});
    if(!ok)throw Object.assign(new Error('থামানো হয়েছে'),{cancelled:true});
  }
  throw Object.assign(
    new Error('সব ফ্রি AI এখন ব্যস্ত/লিমিটে। ('+(last?.message||'')+')'),
    {allBusy:true,waitedMs:Date.now()-t0});
}
export async function ask(messages,opts={}){
  const lastUser=[...messages].reverse().find(m=>m.role==='user')?.content||'';
  const bnUser=isBengaliText(lastUser)&&!wantsEnglish(lastUser);
  // instant cache for repeat short questions (not time-sensitive)
  if(!opts.noCache&&String(lastUser).length<200&&!isTimeSensitive(lastUser)){
    const c=readAnswerCache(lastUser);
    if(c&&Date.now()-c.at<7*864e5)
      return {text:correctBengali(c.text),by:c.by+' (ক্যাশ)',ms:0,cached:true};
  }
  let res;
  try{
    res=await askRaw(messages,{autoRetryMs:AUTO_RETRY_MS,
      deadlineMs:AUTO_RETRY_MS,perAttemptMs:35000,...opts});
  }catch(e){
    if(e.cancelled)throw e;
    // after 5 min of auto-retry: offline common answer, else stale cache,
    // else honest message — never "resend"
    const off=offlineAnswer(lastUser);
    if(off)return {text:off,by:'অফলাইন সহায়ক (AI ব্যস্ত ছিল)',ms:e.waitedMs||0,offline:true};
    const stale=readAnswerCache(lastUser);
    if(stale)return {text:correctBengali(stale.text)
      +'\n\n(সব AI ব্যস্ত থাকায় আগের সেভ করা উত্তরটা দিলাম।)',
      by:stale.by+' (সেভ করা)',ms:e.waitedMs||0,cached:true,stale:true};
    throw new Error('অনেকক্ষণ নিজে নিজে চেষ্টা করেও কোনো ফ্রি AI পাওয়া যায়নি। '
      +'আপনার লেখা চ্যাটে সেভ আছে — নেট/AI ঠিক হলে আবার বললেই উত্তর দেব।');
  }
  let text=bnUser?cleanBengaliAnswer(res.text):correctBengali(res.text);
  if(bnUser&&!opts.noProofread&&detectMixedLanguage(text).mixed){
    try{
      const rw=await Promise.race([
        askRaw([{role:'user',content:'নিচের উত্তরটা পুরোপুরি শুদ্ধ বাংলায় আবার লেখো। ইংরেজি বাক্য একটাও থাকবে না — শুধু নাম, প্রযুক্তিগত শব্দ, কোড ও লিংক ইংরেজিতে থাকতে পারে। অর্থ ও সাজ একই রাখো, কিছু যোগ/বাদ দেবে না, ব্যাখ্যা দেবে না, শুধু বাংলা উত্তরটা দাও।\n\n'+text}],
          {choice:'kilo-auto',keys:opts.keys||{},noRace:true,deadlineMs:25000,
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
          {choice:'kilo-auto',keys:opts.keys||{},noRace:true,deadlineMs:25000,
           system:'তুমি বাংলা প্রুফরিডার। শুধু শুদ্ধ করা লেখাটা দাও।'}),
        new Promise((_,rej)=>setTimeout(()=>rej(new Error('proofread timeout')),25000))]);
      const fixed=bnUser?cleanBengaliAnswer(proof.text):correctBengali(proof.text);
      if(fixed.length>text.length*0.7&&fixed.length<text.length*1.3)text=fixed;
    }catch{/* proofread optional */}
  }
  if(String(lastUser).length<200&&!isTimeSensitive(lastUser))
    writeAnswerCache(lastUser,text,res.by);
  return {...res,text};
}
export const maskKey=k=>k.length>8?`${k.slice(0,4)}…${k.slice(-4)}`:'••••';
// Vision: Kilo vision models (ember is dead/404 — removed v4.3).
// Auto-retry once after a short wait; callers fall back honestly.
export async function askVision(images,prompt,{timeoutMs=60000,onWait}={}){
  const content=[{type:'text',text:prompt},...images.slice(0,5).map(u=>({type:'image_url',image_url:{url:u}}))];
  const t0=Date.now();
  const sys='তুমি ছবি/ভিডিওর ফ্রেম দেখে বাংলায় সহজ করে বর্ণনা ও উত্তর দাও। যা দেখছ শুধু তাই বলো, আন্দাজ করো না।';
  let lastErr=null;
  for(let round=0;round<3;round++){
    const deadline=t0+timeoutMs+round*30000;
    for(const model of ['nvidia/nemotron-3.5-super-vl:free',
      'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free','kilo-auto/free']){
      const left=deadline-Date.now(); if(left<1000)break;
      if(!health.usable('vision-'+model))continue;
      try{const text=await callOpenAI('https://ai-gateway.kilo.ai/api/v1/chat/completions',
        model,[{role:'user',content}],null,sys,left);
        health.markOk('vision-'+model);
        return {text:cleanBengaliAnswer(text),by:'ছবি দেখে AI',ms:Date.now()-t0};}
      catch(e){lastErr=e;health.markFail('vision-'+model,e)}
    }
    if(round<2){
      onWait?.({round,label:'⏳ ছবি দেখার AI ব্যস্ত — নিজে নিজে আবার চেষ্টা করছি…'});
      await sleepCountdown(10000*(round+1),{});
    }
  }
  throw new Error('ছবি দেখার AI এখন ব্যস্ত। ('+(lastErr?.message||'')+')');
}
