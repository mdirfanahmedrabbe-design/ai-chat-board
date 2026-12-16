// Offline fallback (v4.3): common questions answered on-device when every
// free AI is unreachable even after auto-retry — never a dead end, and
// never "resend". Cache helpers keep the last good answer for repeats.
const norm=s=>String(s||'').toLowerCase().replace(/[?？।!,.]/g,' ').replace(/\s+/g,' ').trim();
export function offlineAnswer(q,now=new Date()){
  const t=norm(q); if(!t)return null;
  if(/^(হাই|হ্যালো|আসসালামু আলাইকুম|সালাম|hi|hello|hey)$/.test(t)
    ||/আসসালামু আলাইকুম/.test(t))
    return 'ওয়ালাইকুম আসসালাম! আমি আছি। কী সাহায্য করতে পারি — প্রশ্ন, গল্প, ভিডিও, ছবি, যেকোনো লিংক, সব বলতে পারেন।';
  if(/কেমন আছ|how are you/.test(t))
    return 'আলহামদুলিল্লাহ, ভালো আছি। আপনি কেমন আছেন? আজ কী কাজ করব বলুন।';
  if(/ধন্যবাদ|thank/.test(t))return 'আপনাকেও ধন্যবাদ! আর কিছু লাগলে বলুন।';
  if(/তুমি কে|তোমার নাম|who are you|your name/.test(t))
    return 'আমি AI Chat Board — আপনার নিজের AI সহায়ক। ৫০০ বিশেষজ্ঞ এজেন্ট, কার্টুন স্টুডিও, GitHub ও Composio যুক্ত আছে। বাংলায় যেকোনো কাজ বললেই করে দেব।';
  if(/কী করতে পার|কি করতে পার|সাহায্য|help|কী কী পার/.test(t))
    return 'আমি পারি:\n• যেকোনো প্রশ্নের উত্তর ও গল্প/লেখা\n• লিংক খুলে পড়া (YouTube/Facebook/ওয়েবসাইট)\n• কার্টুন ভিডিও তৈরি (যত মিনিট বলবেন তত মিনিট)\n• ছবি তৈরি, ভয়েস তৈরি\n• GitHub-এ অ্যাপ বানানো, Composio দিয়ে Gmail/Drive-এর কাজ\n• হিসাব, QR, অনুবাদ, PDF সহ ১৪টা টুল (⋮ মেনুতে)';
  if(/রাজধানী/.test(t)&&/বাংলাদেশ|ঢাকা/.test(t))return 'বাংলাদেশের রাজধানী ঢাকা।';
  if(/আজ কী বার|আজ কি বার|কী বার আজ|what day/.test(t))
    return 'আজ '+now.toLocaleDateString('bn-BD',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'।';
  if(/কয়টা বাজে|কয়টা বাজ|সময় কত|what time/.test(t))
    return 'এখন '+now.toLocaleTimeString('bn-BD',{hour:'numeric',minute:'2-digit'})+' বাজে।';
  if(/আজকের তারিখ|তারিখ কত|what date|today.*date/.test(t))
    return 'আজ '+now.toLocaleDateString('bn-BD',{day:'numeric',month:'long',year:'numeric'})+'।';
  if(/ভিডিও বানাও|ভিডিও তৈরি/.test(t))
    return 'ভিডিও বানাতে গল্পটা লিখে দিন, বা শুধু বলুন কত মিনিটের ভিডিও চাই — যেমন "২ মিনিটের ভিডিও বানাও"। এজেন্টরা রেফারেন্স দেখে, আলোচনা করে, ক্যারেক্টার নিজে বানিয়ে ভিডিও তৈরি করে দেবে।';
  return null;
}
const KEY='acb.answercache.v2';
function store(){try{return typeof localStorage!=='undefined'?localStorage:null}catch{return null}}
export function cacheKey(q){return norm(q).slice(0,200)}
export function readAnswerCache(q,storage=store()){
  if(!storage)return null;
  try{const all=JSON.parse(storage.getItem(KEY)||'{}');
    return all[cacheKey(q)]||null}catch{return null}
}
export function writeAnswerCache(q,text,by,storage=store()){
  if(!storage||!text)return;
  try{const all=JSON.parse(storage.getItem(KEY)||'{}');
    all[cacheKey(q)]={text,by,at:Date.now()};
    const keys=Object.keys(all);
    if(keys.length>60)keys.sort((a,b)=>all[a].at-all[b].at)
      .slice(0,keys.length-60).forEach(k=>delete all[k]);
    storage.setItem(KEY,JSON.stringify(all));
  }catch{}
}
export const isTimeSensitive=q=>/আজ|এখন|খবর|দাম|আবহাওয়া|today|news|price|weather/i.test(q||'');
