// Auto-retry queue (v4.3): when every free AI is busy/429 the app waits
// and retries BY ITSELF — the user is never told to resend.
// Pure helpers (unit-tested): backoff schedule, Retry-After parsing,
// per-model cooldown/dead marking, countdown label.
export const AUTO_RETRY_MS=5*60*1000; // chat: keep trying up to 5 minutes
export const BACKOFF_MS=[5000,10000,15000,20000,30000,45000,60000,60000];
export function backoffForRound(round,retryAfterMs=0){
  const base=BACKOFF_MS[Math.min(round,BACKOFF_MS.length-1)];
  // honour a provider's own "retry after Ns" when it asks for longer
  return Math.max(base,Math.min(retryAfterMs||0,90000));
}
// "Retry after 13s" / "retry-after: 45" / header seconds -> ms (0 = none)
export function parseRetryAfterMs(text,headerValue){
  const h=Number(headerValue);
  if(Number.isFinite(h)&&h>0)return h*1000;
  const m=String(text||'').match(/retry[\s_-]*after[:\s]*(\d+)\s*s/i)
    ||String(text||'').match(/(\d+)\s*seconds?\s*(?:পর|পরে|wait)/i);
  return m?Number(m[1])*1000:0;
}
export const isRateLimit=e=>e?.status===429||e?.status===402
  ||/429|rate.?limit|লিমিট|ব্যস্ত|busy|FREE_LIMIT|PROMOTION_MODEL_LIMIT/i.test(e?.message||'');
// 404/400 model-gone errors: never try that model again this session
export const isDeadModel=e=>[400,404,410].includes(e?.status)
  ||/not found|invalid model|no such model|requires a non-empty/i.test(e?.message||'');
export class ModelHealth{
  constructor(now=()=>Date.now()){this.now=now;this.dead=new Set();this.coolUntil=new Map()}
  markFail(id,e){
    if(isDeadModel(e))this.dead.add(id);
    else if(isRateLimit(e)){
      const wait=parseRetryAfterMs(e?.message,e?.retryAfter)||45000;
      this.coolUntil.set(id,this.now()+wait);
    }
  }
  markOk(id){this.coolUntil.delete(id)}
  usable(id){return !this.dead.has(id)&&(this.coolUntil.get(id)||0)<=this.now()}
  soonestWaitMs(ids){
    let best=Infinity;
    for(const id of ids){if(this.dead.has(id))continue;
      best=Math.min(best,Math.max(0,(this.coolUntil.get(id)||0)-this.now()))}
    return best===Infinity?0:best;
  }
}
export const bnNum=n=>Number(n).toLocaleString('bn-BD');
// v4.4: ONE minimal wait message — no "ব্যস্ত", no countdown spam.
export function waitLabelBn(){return '⏳ একটু অপেক্ষা করুন, কাজ চলছে…'}
// sleep with 1s countdown ticks; resolves false if cancelled
export function sleepCountdown(ms,{onTick,signal}={}){
  return new Promise(resolve=>{
    const end=Date.now()+ms;
    const tick=()=>{
      if(signal?.cancelled)return resolve(false);
      const left=end-Date.now();
      if(left<=0)return resolve(true);
      onTick?.(Math.ceil(left/1000));
      setTimeout(tick,Math.min(1000,left));
    };
    tick();
  });
}
