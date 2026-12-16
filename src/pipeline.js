// Video pipeline guards (v3.9.1): the pipeline must NEVER hang.
// Every stage has a hard timeout and a fallback that still produces a
// video. Reference watching is parallel + cached, so repeat requests
// skip it entirely. Pure logic here (no DOM) so it is unit-testable
// with mocked slow/failing services.

export const TIMEOUTS={
  referenceTotal:45000, // whole reference-watch stage, all videos together
  visionFrame:15000,    // vision AI per frame
  discussion:30000,     // agent discussion (LLM embellishment)
  storyboard:45000,     // AI storyboard
  imageScene:20000,     // background image generation per scene
  voiceScene:15000,     // voice generation per scene (all parts together)
};

export class CancelledError extends Error{
  constructor(){super('ব্যবহারকারী থামিয়ে দিয়েছেন');this.name='CancelledError';this.cancelled=true}
}
export const isCancelled=e=>!!(e&&(e.cancelled||e.name==='CancelledError'));
export function createCancelToken(){
  const token={cancelled:false,
    cancel(){token.cancelled=true},
    throwIfCancelled(){if(token.cancelled)throw new CancelledError()}};
  return token;
}

// Race fn() against a hard deadline. On timeout/failure returns
// fallback (value or function) when provided, else throws. Cancellation
// always throws CancelledError — a cancel is never turned into a
// fallback, because the user explicitly said stop.
export async function withTimeout(fn,ms,{fallback,signal,label=''}={}){
  signal?.throwIfCancelled?.();
  let timer=null,poll=null;
  try{
    return await Promise.race([
      Promise.resolve().then(fn),
      new Promise((_,rej)=>{
        timer=setTimeout(()=>rej(Object.assign(
          new Error((label||'ধাপ')+' সময় শেষ ('+Math.round(ms/1000)+' সেকেন্ড)'),
          {timeout:true})),Math.max(1,ms));
        if(signal)poll=setInterval(()=>{
          if(signal.cancelled)rej(new CancelledError());
        },200);
      }),
    ]);
  }catch(e){
    if(isCancelled(e)||signal?.cancelled)throw new CancelledError();
    if(fallback!==undefined)
      return typeof fallback==='function'?fallback(e):fallback;
    throw e;
  }finally{clearTimeout(timer);clearInterval(poll)}
}

// One named pipeline stage with progress reporting + hard timeout +
// fallback. Never hangs; only cancellation propagates.
export async function runStage({label,ms,run,fallback,onProgress,signal}){
  signal?.throwIfCancelled?.();
  onProgress?.(label);
  const out=await withTimeout(run,ms,{fallback,signal,label});
  signal?.throwIfCancelled?.();
  return out;
}

// Run async fn over items with bounded concurrency (3GB phone: do not
// fire 10 TTS/image requests at once). Order preserved.
export async function mapLimit(items,limit,fn){
  const out=new Array(items.length);let next=0;
  const workers=Array.from({length:Math.max(1,Math.min(limit,items.length))},async()=>{
    while(next<items.length){const i=next++;out[i]=await fn(items[i],i)}
  });
  await Promise.all(workers);
  return out;
}

// Default 6 scenes (fast on a 3GB phone); longer only when asked.
export function sceneCountForRequest(q=''){
  const s=String(q||'').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));
  const m=s.match(/(\d{1,2})\s*(?:টা\s*)?(?:দৃশ্য|scene)/i);
  if(m)return Math.min(12,Math.max(3,Number(m[1])));
  if(/বড়\s*ভিডিও|লম্বা\s*ভিডিও|long\s*video|বেশি\s*দৃশ্য|অনেক\s*দৃশ্য|১০|10\s*দৃশ্য/i.test(s))return 10;
  if(/ছোট\s*ভিডিও|short\s*video|কম\s*দৃশ্য/i.test(s))return 4;
  return 6;
}
export const limitScenes=(scenes,q='')=>(scenes||[]).slice(0,sceneCountForRequest(q));

// ---- reference analysis cache (repeat requests skip watching) ----
export const REF_CACHE_KEY='acb.refcache.v1';
export function referenceCacheKey(url){
  const s=String(url||'');
  const yt=s.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{6,})/i);
  if(yt)return 'yt:'+yt[1];
  try{const u=new URL(s);return (u.hostname.replace(/^www\.|^m\./,'')+u.pathname).toLowerCase()}
  catch{return s.toLowerCase()}
}
function readCache(storage){
  try{const v=JSON.parse(storage?.getItem(REF_CACHE_KEY)||'{}');
    return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return{}}
}
export function getCachedAnalysis(storage,url,now=Date.now()){
  const hit=readCache(storage)[referenceCacheKey(url)];
  if(!hit?.analysis)return null;
  const ttl=hit.source==='vision'?30*864e5:864e5; // fallback analysis: retry next day
  if(now-(hit.at||0)>ttl)return null;
  return hit;
}
export function setCachedAnalysis(storage,url,entry,now=Date.now()){
  try{
    const cache=readCache(storage);
    cache[referenceCacheKey(url)]={...entry,url,at:now};
    const keys=Object.keys(cache).sort((a,b)=>(cache[b].at||0)-(cache[a].at||0));
    for(const k of keys.slice(30))delete cache[k]; // keep newest 30
    storage?.setItem(REF_CACHE_KEY,JSON.stringify(cache));
  }catch{/* quota: cache is optional */}
}

// Watch all references IN PARALLEL under one hard total deadline.
// collect(url)->ref, vision(frames,ref)->analysis text,
// fallbackAnalysis(ref)->text. Cache hits skip collect+vision entirely.
// Slow/failing services degrade to fallbackAnalysis — never a hang.
export async function watchReferencesTimed(urls,{
  collect,vision,fallbackAnalysis,storage=null,onProgress,signal,
  totalMs=TIMEOUTS.referenceTotal,visionMs=TIMEOUTS.visionFrame,
  maxFrames=2,now=Date.now}={}){
  const list=[...new Set((urls||[]).filter(Boolean))].slice(0,3);
  const started=now();
  const remaining=()=>Math.max(0,totalMs-(now()-started));
  let done=0;
  const one=async url=>{
    signal?.throwIfCancelled?.();
    const cached=storage?getCachedAnalysis(storage,url,now()):null;
    if(cached){
      done++;onProgress?.(`👀 রেফারেন্স আগে দেখা আছে — ক্যাশ থেকে নেওয়া হলো (${done}/${list.length})`);
      return {url,title:cached.title||url,author:cached.author||'',
        analysis:cached.analysis,frames:[],cached:true,source:'cache'};
    }
    const ref=await withTimeout(()=>collect(url),Math.max(1,remaining()),
      {signal,label:'রেফারেন্স খোলা',
       fallback:()=>({url,kind:'youtube',title:url,frames:[],summary:''})});
    let analysis='',source='fallback';
    const frames=(ref?.frames||[]).slice(0,maxFrames);
    if(frames.length&&remaining()>500){
      // vision per frame, frames in parallel, each hard-capped
      const texts=await Promise.all(frames.map(f=>
        withTimeout(()=>vision([f],ref),Math.min(visionMs,Math.max(1,remaining())),
          {signal,label:'ফ্রেম দেখা',fallback:''})));
      analysis=texts.map(t=>String(t||'').trim()).filter(Boolean).join('\n');
      if(analysis)source='vision';
    }
    if(!analysis)analysis=fallbackAnalysis(ref||{url});
    const entry={...(ref||{}),url,title:ref?.title||url,
      author:ref?.author||'',analysis,source};
    if(storage)setCachedAnalysis(storage,url,
      {title:entry.title,author:entry.author,analysis,source},now());
    done++;onProgress?.(`👀 এজেন্টরা রেফারেন্স ভিডিও দেখছে… (${done}/${list.length} শেষ)`);
    return entry;
  };
  onProgress?.('👀 এজেন্টরা রেফারেন্স ভিডিও দেখছে…');
  const results=await withTimeout(()=>Promise.all(list.map(one)),
    Math.max(1,totalMs),
    {signal,label:'রেফারেন্স দেখা',
     fallback:()=>list.map(url=>({url,title:url,frames:[],
       analysis:fallbackAnalysis({url}),source:'fallback'}))});
  signal?.throwIfCancelled?.();
  return results;
}
