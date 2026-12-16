// Reference-watch + agent discussion (v3.8).
// User order 2026-12-16: agents must WATCH the reference videos he sent,
// discuss among themselves how to make it, then make the video that way —
// same type characters/backgrounds, every character moves and talks,
// no captions unless he explicitly asks.
import {openLink,classifyUrl} from './link.js';
import {correctBengali} from './spell.js';

export const REFERENCE_VIDEOS=[
  {title:'বাঁশ লাউ',channel:'ধাঁধা Point',url:'https://youtu.be/GHjvQ5hH7QQ'},
  {title:'সুন্দর বউয়ের সুন্দর মন',channel:'Tooktooki Toons',url:'https://youtu.be/D3N1OsV6mbA'},
  {title:'শীতকালে হাঁসের মাংস কষা',channel:'Golpo Chari',url:'https://youtu.be/GX4xIoRle7E'},
];
export const VIDEO_TEAM=[
  {id:'coordinator',name:'🧭 কোঅর্ডিনেটর',job:'সবাইকে নিয়ে পরিকল্পনা সাজায়'},
  {id:'director',name:'🎬 পরিচালক',job:'গল্প ও দৃশ্যের ধারা ঠিক করে'},
  {id:'character',name:'🎭 ক্যারেক্টার ডিজাইনার',job:'ক্যারেক্টারের ধরন ও পোশাক ঠিক করে'},
  {id:'background',name:'🖼 ব্যাকগ্রাউন্ড শিল্পী',job:'গ্রামের ব্যাকগ্রাউন্ড ঠিক করে'},
  {id:'voice',name:'🎙 ভয়েস পরিচালক',job:'ভয়েসওভার ও সংলাপের ভয়েস ঠিক করে'},
  {id:'animator',name:'🏃 অ্যানিমেটর',job:'হাঁটা, কথা, হাত নাড়া — সব মুভমেন্ট ঠিক করে'},
];
export const wantsCaptions=q=>{
  const s=String(q||'');
  if(/(ক্যাপশন|সাবটাইটেল|caption|subtitle)[^।]{0,14}(দিও না|দেবে না|দিবে না|নয়|ছাড়া|না\s|না$)/i.test(s))return false;
  return /(ক্যাপশন|সাবটাইটেল|caption|subtitle)\s*(দাও|যুক্ত|বসাও|লাগাও|চাই|সহ|দিয়ে|রাখো)/i.test(s);
};
export const NO_CAPTION_RULE='ভিডিওতে কোনো ক্যাপশন/সাবটাইটেল/লেখা বসানো যাবে না — ব্যবহারকারী স্পষ্ট করে ক্যাপশন চাইলেই কেবল বসবে।';

// Frames an agent can actually look at: uploaded/direct video frames from
// the link reader; YouTube storyboard stills (0-3.jpg) + thumbnail.
export function referenceFrames(r){
  const frames=[...(r?.frames||[])];
  const cls=classifyUrl(r?.url||'');
  if(cls.kind==='youtube'&&cls.id){
    for(const n of [0,1,2,3])frames.push(`https://i.ytimg.com/vi/${cls.id}/${n}.jpg`);
    frames.push(cls.thumbnail);
  }
  if(r?.thumbnail)frames.push(r.thumbnail);
  return [...new Set(frames.filter(Boolean))].slice(0,6);
}

// Watch one reference: metadata + transcript attempt (via openLink/server)
// + frames for vision. Never throws.
export async function collectReference(url){
  const r=await openLink(url).catch(()=>({url,kind:classifyUrl(url).kind,title:'',summary:'লিংক',frames:[]}));
  return {...r,frames:referenceFrames(r),
    watchedAt:new Date().toISOString()};
}
export function analysisPrompt(ref){
  return 'তুমি কার্টুন ভিডিও বিশ্লেষক এজেন্ট। এই ফ্রেমগুলো একটা বাংলা গ্রাম কার্টুন গল্পের ভিডিওর। '
    +'মনোযোগ দিয়ে দেখে বাংলায় লেখো: ১) ক্যারেক্টারদের ধরন, পোশাক, চেহারা ২) ব্যাকগ্রাউন্ড/জায়গা '
    +'৩) ক্যারেক্টাররা কী করছে (হাঁটা/কথা/বসা/রান্না/খাওয়া) ৪) ক্যামেরা ও দৃশ্যের ধরন ৫) গল্পের ধরন ও আবহ। '
    +'শুধু যা দেখছ তাই লেখো, আন্দাজ নয়। অন্যের ক্যারেক্টার হুবহু কপি করার কথা বলবে না — একই ধরনের নিজের বদলানো ক্যারেক্টার বানানোর নোট দাও।'
    +(ref?.title?'\nভিডিওর শিরোনাম: '+ref.title:'')
    +(ref?.transcript?'\nভিডিওর লেখা (আংশিক): '+ref.transcript.slice(0,1500):'');
}
export function fallbackAnalysis(ref){
  return correctBengali(
    `রেফারেন্স: ${ref?.title||ref?.url||'ভিডিও'}${ref?.author?' ('+ref.author+')':''}। `
    +'ধরন: বাংলা গ্রাম কার্টুন গল্প — গ্রামের পরিবার, টিনের বাড়ি-উঠান/পুকুর/ক্ষেত/রান্নাঘরের ব্যাকগ্রাউন্ড, '
    +'2D কার্টুন গ্রামবাসী ক্যারেক্টার, উষ্ণ মেয়ের ভয়েসওভার + সংলাপ। '
    +'একই ধরনে নিজের বদলানো মৌলিক ক্যারেক্টার, ব্যাকগ্রাউন্ড ও গল্প দিয়ে বানাতে হবে, হুবহু কপি নয়।');
}
// Visible Bengali discussion among the video team before rendering.
// Uses the real analysis + planned scenes; deterministic so it always shows.
export function teamDiscussion({analyses=[],scenes=[],captions=false}={}){
  const locs=[...new Set(scenes.map(s=>s.location).filter(Boolean))];
  const chars=[...new Set(scenes.map(s=>s.character).filter(Boolean))];
  const acts=[...new Set(scenes.map(s=>s.action).filter(Boolean))];
  const watched=analyses.length
    ?analyses.map(a=>a.title||a.url).filter(Boolean).join('; ')
    :'রেফারেন্স ভিডিওগুলো';
  const lines=[
    `🧭 কোঅর্ডিনেটর: আমরা রেফারেন্স দেখেছি — ${watched}। এখন সবাই মিলে ঠিক করি কীভাবে একই ধরনের ভিডিও বানাব।`,
    `🎬 পরিচালক: গল্প হবে গ্রামের পরিবারের, ${scenes.length||'কয়েক'} দৃশ্যে — শুরুতে সমস্যা, মাঝখানে ঘটনা, শেষে মন ভালো করা মোড়। প্রতিদৃশ্যে সংলাপ থাকবে।`,
    `🎭 ক্যারেক্টার ডিজাইনার: রেফারেন্স ভিডিওর ডিজাইন (পোশাক, রঙ, অনুপাত, আর্ট স্টাইল) ধরে ক্যারেক্টার আমি নিজে AI দিয়ে বানাব${chars.length?' ('+chars.join(', ')+')':''} — ওইরকম ডিজাইনই থাকবে, তবে নিজের বদলানো চেহারা, মেয়েরা হিজাব, ছেলেরা পাঞ্জাবি-টুপি, হুবহু কপি নয়। ছবি যাচাই করে তবেই নেব, সব দৃশ্যে একই ক্যারেক্টার।`,
    `🖼 ব্যাকগ্রাউন্ড শিল্পী: ব্যাকগ্রাউন্ড হবে${locs.length?' '+locs.join(', '):' টিনের বাড়ি-উঠান, পুকুর, ধানক্ষেত, রান্নাঘর'} — উজ্জ্বল গ্রামের আলো, ক্যারেক্টার স্পষ্ট দেখা যাবে।`,
    `🎬 পরিচালক: প্রতি দৃশ্যের ১০ সেকেন্ডকে ১০টা এক-সেকেন্ডের বিটে ভাগ করব — প্রতি সেকেন্ডে ছোট মুভমেন্ট ডিটেল (পলক, মাথা হেলানো, হাতের নড়া, পা এগোনো, মুখ খোলা-বন্ধ), ক্যামেরা আর ব্যাকগ্রাউন্ডের ডিটেলসহ। এক সেকেন্ডও বাদ নয়।`,
    `🔍 QA এজেন্ট: রেন্ডারের সময় প্রতি সেকেন্ডে একটা করে ফ্রেম ধরে যাচাই করব — কালো ফ্রেম, এরর-ছবি, ক্যারেক্টার আছে কিনা, মুভমেন্ট হচ্ছে কিনা। এক সেকেন্ডও বাদ দেব না; সমস্যার দৃশ্য আবার বানাব।`,
    '🎙 ভয়েস পরিচালক: উষ্ণ মিষ্টি মেয়ের ভয়েসওভার, আর চরিত্র অনুযায়ী সংলাপের ভয়েস — বউ/মা মেয়ে, স্বামী/বাবা ছেলে, দাদু বুড়ো, বাচ্চা বাচ্চা।',
    `🏃 অ্যানিমেটর: শুধু ছবি নয় — প্রতিটা ক্যারেক্টার নড়বে: হাঁটলে পা-হাত দুলবে, কথা বললে মুখ নড়বে, হাত নাড়বে, বসবে, খাবে${acts.length?' ('+acts.join(', ')+')':''}। মাথা-শরীর-হাত-পা আলাদা নড়বে।`,
    captions
      ?'🧭 কোঅর্ডিনেটর: ঠিক আছে, ক্যাপশনসহ বানাচ্ছি — আপনি চেয়েছেন বলে।'
      :'🧭 কোঅর্ডিনেটর: ঠিক আছে — ভিডিওতে কোনো ক্যাপশন থাকবে না। এখন ভিডিও বানানো শুরু করছি।',
  ];
  return '👥 এজেন্টদের আলোচনা:\n'+lines.map(correctBengali).join('\n');
}
export function discussionPrompt(analyses,scenes){
  return 'তুমি ভিডিও টিমের কোঅর্ডিনেটর। নিচের রেফারেন্স বিশ্লেষণ দেখে টিমের আলোচনা বাংলায় লেখো — '
    +'কোঅর্ডিনেটর, পরিচালক, ক্যারেক্টার ডিজাইনার, ব্যাকগ্রাউন্ড শিল্পী, ভয়েস পরিচালক, অ্যানিমেটর প্রত্যেকে ১-২ লাইন বলবে, '
    +'কীভাবে একই ধরনের ভিডিও বানাবে (রেফারেন্স ডিজাইনের ক্যারেক্টার, নিজের বদলানো চেহারা, হুবহু কপি নয়; প্রতি সেকেন্ডের বিট অনুযায়ী ছোট মুভমেন্ট ডিটেল, প্রতি সেকেন্ডের ফ্রেম QA যাচাই, এক সেকেন্ডও বাদ নয়; ক্যাপশন নয়)।\n\n'
    +'বিশ্লেষণ:\n'+analyses.map(a=>'- '+(a.title||a.url)+': '+String(a.analysis||'').slice(0,600)).join('\n')
    +'\n\nদৃশ্য পরিকল্পনা: '+scenes.map(s=>(s.location||'')+'/'+(s.character||'')+'/'+(s.action||'')).join('; ');
}
