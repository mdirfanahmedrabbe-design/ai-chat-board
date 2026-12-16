// Video + voice studio (v3.4): everything runs through chat.
// - Text/story -> animated video (canvas scenes + Pollinations backgrounds +
//   subtitles + TTS voiceover) rendered to WebM in-app.
// - Uploaded video -> edit (trim/speed/subtitle/title/mute/aspect) via
//   canvas + MediaRecorder, result inline in chat.
// - Cartoon video -> recreate a SIMILAR video with the user's OWN Muslim
//   characters and drawn backgrounds (never an exact copy).
// - Text -> human-like voice (Pollinations audio / Google Bengali TTS /
//   device speechSynthesis fallback), many style presets.
import {imageUrl} from './media.js';
import {autoRig,makeCharacter,saveCharacter,findCharacter,touchCharacter,
  analyzeImageElement,drawRiggedCharacter,prepareRigImage,loadLibrary,
  pickLibraryCharacter,preloadRigParts,
  processedCharacterDataUrl,reprocessCharacter} from './rig.js';
export {autoRig,makeCharacter,saveCharacter,findCharacter,loadLibrary,
  drawRiggedCharacter,poseFor,drawActionEffects,RIG_REPORT_BN} from './rig.js';
import {correctBengali,correctTitle} from './spell.js';
import {TIMEOUTS,withTimeout,mapLimit,isCancelled,sceneCountForRequest} from './pipeline.js';
import {perSecondBeats,planPerSecond,frameStatsFromPixels,checkFrame,
  summarizeFrameQa,extractReferenceStyle,bnNum} from './secondPlan.js';
export {perSecondBeats,planPerSecond,frameStatsFromPixels,checkFrame,
  summarizeFrameQa,extractReferenceStyle} from './secondPlan.js';

export const CHARACTERS=[
  {id:'rafik',name:'রফিক',img:'characters/rafik.png'},
  {id:'tuntuni',name:'টুনটুনি',img:'characters/tuntuni.png'},
  {id:'sumi',name:'সুমি',img:'characters/sumi.png'},
  {id:'hasan',name:'হাসান',img:'characters/hasan.png'},
  {id:'imran',name:'ইমরান',img:'characters/imran.png'},
  {id:'abdul',name:'আবদুল',img:'characters/abdul.png'},
  {id:'dadu',name:'দাদু',img:'characters/dadu.png'},
  {id:'sakib',name:'সাকিব',img:'characters/sakib.png'},
  {id:'bilal',name:'বিলাল',img:'characters/bilal.png'},
  {id:'omar',name:'ওমর',img:'characters/omar.png'},
];
export const charByName=n=>CHARACTERS.find(c=>n&&String(n).includes(c.name))||
  CHARACTERS[Math.abs([...String(n||'রফিক')].reduce((a,ch)=>a+ch.charCodeAt(0),0))%CHARACTERS.length];


// ---------- permanent style preset (v3.7) ----------
// User order 2026-12-16: "ভিডিও তৈরি করতে বললে এইরকম ভিডিও তৈরি করবে,
// এরকম ক্যারেক্টার দিয়ে, এরকম ব্যাকগ্রাউন্ড দিয়ে, এরকম ভয়েসওভার দিয়ে" —
// reference style learned from 3 Bengali village cartoon story videos he
// sent. STYLE TRAITS ONLY: characters/art/voice/story are always original
// and changed, never copied from those channels.
export const VILLAGE_STYLE={
  id:'bangla-gram-cartoon-golpo',
  name_bn:'বাংলা গ্রাম কার্টুন গল্প',
  default:true,
  references:[
    {title:'বাঁশ লাউ',channel:'ধাঁধা Point',url:'https://youtu.be/GHjvQ5hH7QQ'},
    {title:'সুন্দর বউয়ের সুন্দর মন',channel:'Tooktooki Toons',url:'https://youtu.be/D3N1OsV6mbA'},
    {title:'শীতকালে হাঁসের মাংস কষা',channel:'Golpo Chari',url:'https://youtu.be/GX4xIoRle7E'},
  ],
  story_bn:'বাংলা গ্রামের পরিবার-কেন্দ্রিক গল্প: গরিব/সাধারণ পরিবার, স্বামী-স্ত্রী/শাশুড়ি-বউ/বাবা-মা-সন্তান সম্পর্ক, ছোট সমস্যা বা ভুল বোঝাবুঝি, আবেগ/হাসি, শেষে নৈতিক শিক্ষা বা মন ভালো করা মোড়। দৃশ্য ধরে ধরে এগোবে, প্রতিদৃশ্যে সংলাপ।',
  characters_bn:'2D কার্টুন গ্রামবাসী, নিজের বদলানো/মৌলিক চেহারা। মেয়েরা হিজাব (মুখ ও হাত দেখা যাবে, মাথায় ফুল নয়), ছেলেরা পাঞ্জাবি+টুপি, বউ শাড়ি/সালোয়ার-কামিজ+হিজাব, দাদু সাদা দাড়ি+টুপি, নানু হিজাব+চশমা, বাচ্চারা রঙিন জামা। প্রত্যেকের আলাদা রঙ/চেহারা, সব দৃশ্যে একই।',
  backgrounds_bn:'বাংলা গ্রাম: টিনের চালের বাড়ি ও উঠান, পুকুর ঘাট, ধানক্ষেত/মাঠ, রান্নাঘর/চুলা, বাজার/দোকান, নদী/খাল, বাঁশঝাড়/আমগাছ, মসজিদের পথ। উজ্জ্বল দিনের আলো, সবুজ প্রকৃতি, সহজ 2D কার্টুন ব্যাকগ্রাউন্ড, ক্যারেক্টার স্পষ্ট দেখা যাবে।',
  voice_bn:'উষ্ণ মিষ্টি মেয়ের বাংলা গল্প-বলার ভয়েসওভার (মায়ের মতো, রোবট/পুরুষ নয়) + চরিত্র অনুযায়ী সংলাপ ভয়েস: বউ/মা মিষ্টি মেয়ে, স্বামী/বাবা ছেলে, দাদু বুড়ো, বাচ্চা বাচ্চার ভয়েস। ভিডিওতে কোনো ক্যাপশন নয়, স্পষ্ট করে চাইলেই কেবল।',
  art_en:'original 2D Bengali village cartoon story style, flat colourful animation, simple clean outlines, warm daylight, rural Bangladesh family tale, changed original characters, not copied from any channel',
  character_en:'original 2D cartoon Bengali village character, Muslim, women wearing hijab with face and hands visible, no flower on head, men wearing panjabi and topi cap, modest colourful village clothes, full body, plain solid magenta background',
  background_en:'richly detailed original 2D Bengali village cartoon background like popular Bangla cartoon story videos, lush banana palm and bamboo trees, tin-roof mud houses, swept courtyard, pond with reflections, green paddy fields, dirt path, fences, flowers, foreground leaves for depth, warm golden daylight, vibrant colours, clean outlines, no people, no text, no watermark',
  locations:[
    {id:'bari',name_bn:'গ্রামের বাড়ি ও উঠান',en:'Bengali village tin-roof house with courtyard, tube well, mango tree, chickens'},
    {id:'pukur',name_bn:'পুকুর ঘাট',en:'village pond ghat with steps, ducks, banana and bamboo trees'},
    {id:'math',name_bn:'ধানক্ষেত ও মাঠ',en:'green paddy field and village dirt path, farmers far away'},
    {id:'rannaghor',name_bn:'রান্নাঘর',en:'cozy Bengali village kitchen, clay stove, cooking pots, vegetables'},
    {id:'bazar',name_bn:'গ্রামের বাজার',en:'small Bengali village market stalls with vegetables and fish'},
    {id:'nodi',name_bn:'নদী ও খাল পাড়',en:'river bank with small boat, reeds and village houses'},
    {id:'bashjhar',name_bn:'বাঁশঝাড় ও আমগাছ',en:'bamboo grove and big mango tree beside a village path'},
    {id:'sokal',name_bn:'ভোরের গ্রাম',en:'Bengali village at soft morning light, mist over fields, birds'},
  ],
};
export const VILLAGE_STYLE_PROMPT=
  'স্থায়ী স্টাইল প্রিসেট: '+VILLAGE_STYLE.name_bn+'। '+VILLAGE_STYLE.story_bn+' '
  +VILLAGE_STYLE.characters_bn+' '+VILLAGE_STYLE.backgrounds_bn+' '
  +VILLAGE_STYLE.voice_bn
  +' ব্যবহারকারী অন্য স্টাইল স্পষ্ট করে না বললে ভিডিও মানেই এই স্টাইল।'
  +' রেফারেন্স চ্যানেলগুলোর ক্যারেক্টার/আর্ট/ভয়েস/গল্প হুবহু কপি নয় — একই ধরন, নিজের বদলানো মৌলিক ক্যারেক্টার, ব্যাকগ্রাউন্ড ও গল্প।';
// Another style only when the user explicitly asks for one.
export const wantsOtherStyle=q=>/অ্যানিমে|anime|3d|থ্রিডি|শহর|city|সায়েন্স|scifi|sci-fi|হরর|horror|ভূতের|খবর|news|নাচ|dance|পণ্যের বিজ্ঞাপন|product ad|ইংরেজি ভিডিও|english video|অন্য স্টাইল|different style/i.test(q||'');
export const useVillageStyle=q=>!wantsOtherStyle(q);
export function villageBgPrompt(scene,i=0){
  const loc=VILLAGE_STYLE.locations.find(l=>scene?.location&&
    (l.name_bn.includes(scene.location)||scene.location.includes(l.name_bn.split(' ')[0])))
    ||VILLAGE_STYLE.locations[i%VILLAGE_STYLE.locations.length];
  const what=String(scene?.location||scene?.text||scene?.dialogue||'').slice(0,80);
  return VILLAGE_STYLE.background_en+', '+loc.en+(what?', scene: '+what:'');
}
export function applyVillageStyle(scenes,q=''){
  if(!useVillageStyle(q))return scenes;
  return (scenes||[]).map((sc,i)=>({...sc,
    style:VILLAGE_STYLE.id,
    location:sc.location||VILLAGE_STYLE.locations[i%VILLAGE_STYLE.locations.length].name_bn,
    bgPrompt:sc.bgPrompt&&/village|গ্রাম/i.test(sc.bgPrompt)?sc.bgPrompt:villageBgPrompt(sc,i),
    narration:sc.narration||'',speaker:sc.speaker||sc.character||'',
  }));
}
export function villageStoryboardPrompt(q,count=sceneCountForRequest(q)){
  return 'এই লেখা/গল্প থেকে "'+VILLAGE_STYLE.name_bn+'" স্টাইলে কার্টুন ভিডিওর storyboard JSON তালিকা দাও।\n'
    +VILLAGE_STYLE_PROMPT+'\n'
    +'গল্প সাজাবে: শুরুতে পরিবার ও সমস্যা, মাঝখানে ঘটনা/ভুল বোঝাবুঝি/আবেগ, শেষে নৈতিক শিক্ষা বা মন ভালো করা মোড়। ব্যবহারকারীর গল্প/বিষয় থাকলে সেটাই রাখবে, না থাকলে গ্রামের পরিবারের ছোট মৌলিক গল্প বানাবে।\n'
    +'সব বাংলা লাইন (title/narration/dialogue) শুদ্ধ বানানে লিখবে: হইছে নয় হয়েছে, করতেছে নয় করছে, কিভাবে নয় কীভাবে, ব্যাবহার নয় ব্যবহার, কারণ/সাধারণ/বিশেষ/পরীক্ষা ঠিক বানানে।\n'
    +'গঠন: প্রথম দৃশ্য পরিচিতি (গ্রাম ও পরিবার), মাঝে সমস্যা/ঘটনা/আবেগ ধাপে ধাপে, শেষ দৃশ্য নৈতিক শিক্ষা ও মন ভালো করা সমাপ্তি। প্রতিটা দৃশ্য প্রায় ১০ সেকেন্ড: narration+dialogue মিলিয়ে ২২-২৮টা বাংলা শব্দ, যাতে ভয়েস দৃশ্যের সময়েই শেষ হয়।'
    +'প্রতিটা দৃশ্য ১০ সেকেন্ড = ১০টা এক-সেকেন্ডের বিট: পরিচালক এজেন্ট প্রতি সেকেন্ডের মুভমেন্ট ঠিক করবে (চোখের পলক, মাথা হেলানো, হাতের ছোট নড়া, এক পা এগোনো, মুখ খোলা-বন্ধ, হাসি) — এক সেকেন্ডও বাদ নয়। '
    +'প্রতিটা দৃশ্য: {"title":"","location":"গ্রামের বাড়ি ও উঠান/পুকুর ঘাট/ধানক্ষেত/রান্নাঘর/বাজার/নদী পাড় থেকে একটা","description":"দৃশ্যে কী হচ্ছে","narration":"উষ্ণ মেয়ের ভয়েসওভারে বলার বাংলা লাইন","dialogue":"চরিত্রের বাংলা সংলাপ","character":"রফিক/টুনটুনি/সুমি/হাসান/ইমরান/আবদুল/দাদু/সাকিব/বিলাল/ওমর","speaker":"কে বলছে (বউ/মা/স্বামী/বাবা/দাদু/বাচ্চা)","action":"হাঁটে/কথা বলে/বসে/রান্না করে/মুখ ঘোরায়/মাটি খোঁড়ে/লাফ দেয়/মাছ লাফ দেয়/দাঁড়িয়ে থাকে"}। ঠিক '+count+'টা দৃশ্য। শুধু JSON তালিকা।\n\nলেখা: '+q;
}

// ---------- voice ----------
export const VOICE_PRESETS=[
  {id:'gram-golpo',label:'🏡 গ্রাম গল্পের ভয়েসওভার (উষ্ণ মেয়ে)',voice:'nova',lang:'bn',pitch:1.05,rate:0.88,match:/গ্রাম.*গল্প|কার্টুন গল্প|ভয়েসওভার|voiceover|বাংলা গ্রাম/i},
  {id:'meye',label:'👩 মেয়ের ভয়েস (মিষ্টি)',voice:'nova',lang:'bn',pitch:1.1,rate:0.95,match:/মেয়ে|নারী|আপু|মা|female|woman/i},
  {id:'chele',label:'👨 ছেলের ভয়েস',voice:'alloy',lang:'bn',pitch:0.9,rate:1,match:/ছেলে|পুরুষ|ভাই|male|man/i},
  {id:'baccha',label:'🧒 বাচ্চার ভয়েস',voice:'nova',lang:'bn',pitch:1.5,rate:1.05,match:/বাচ্চা|শিশু|child|kid/i},
  {id:'buro',label:'👴 বুড়ো/দাদুর ভয়েস',voice:'alloy',lang:'bn',pitch:0.65,rate:0.82,match:/বুড়ো|দাদু|বৃদ্ধ|old/i},
  {id:'khabar',label:'📰 খবর পাঠক',voice:'alloy',lang:'bn',pitch:0.95,rate:1.08,match:/খবর|সংবাদ|news/i},
  {id:'golpo',label:'📖 গল্প বলা',voice:'nova',lang:'bn',pitch:1.05,rate:0.88,match:/গল্প|কাহিনি|story/i},
  {id:'english-f',label:'🇬🇧 English female',voice:'nova',lang:'en',pitch:1.05,rate:1,match:/english.*(female|woman|girl)/i},
  {id:'english-m',label:'🇬🇧 English male',voice:'alloy',lang:'en',pitch:0.9,rate:1,match:/english/i},
];
export const pickVoicePreset=q=>VOICE_PRESETS.find(p=>p.match.test(q||''))||VOICE_PRESETS[0];
// Dialogue voice by speaker (village preset): narrator/wife/mother warm
// female, husband/father male, grandfather old, child child voice.
export function voiceForSpeaker(speaker,fallback=VOICE_PRESETS[0]){
  const s=String(speaker||'');
  if(/দাদু|নানু|বুড়ো|বৃদ্ধ|old/i.test(s))return VOICE_PRESETS.find(p=>p.id==='buro')||fallback;
  if(/বাচ্চা|শিশু|ছোট্ট|child/i.test(s))return VOICE_PRESETS.find(p=>p.id==='baccha')||fallback;
  if(/স্বামী|বাবা|ছেলে|ভাই|রফিক|হাসান|ইমরান|আবদুল|সাকিব|বিলাল|ওমর|male/i.test(s))return VOICE_PRESETS.find(p=>p.id==='chele')||fallback;
  if(/বউ|মা|মেয়ে|আপু|সুমি|টুনটুনি|নারী|female/i.test(s))return VOICE_PRESETS.find(p=>p.id==='meye')||fallback;
  return fallback;
}
export const isVoiceRequest=q=>/ভয়েস|voice|পড়ে\s*শোনাও|শুনিয়ে\s*দাও|অডিও\s*(বানাও|তৈরি|দাও)|tts/i.test(q||'');
export function voiceTextFrom(q){
  const s=String(q||'');
  const quoted=s.match(/[“"']([^“"']{2,})[”"']/); if(quoted)return quoted[1].trim();
  const colon=s.split(/[:：]/); if(colon.length>1&&colon.slice(1).join(':').trim().length>1)
    return colon.slice(1).join(':').trim();
  return correctBengali(s.replace(/ভয়েস|voice|পড়ে\s*শোনাও|শুনিয়ে\s*দাও|অডিও\s*(বানাও|তৈরি করো|দাও)|বানাও|তৈরি করো|মেয়ের|ছেলের|বাচ্চার|বুড়োর|দাদুর|খবর পাঠকের|গল্প বলার|দিয়ে|করে/gi,' ').replace(/\s+/g,' ').trim());
}
const chunks=(text,n=180)=>{const out=[];let cur='';
  for(const part of String(text).split(/(?<=[।.!?\n])\s*/)){
    if((cur+' '+part).length>n&&cur){out.push(cur.trim());cur=part}
    else cur=(cur+' '+part).trim();
    while(cur.length>n){out.push(cur.slice(0,n));cur=cur.slice(n)}
  }
  if(cur)out.push(cur.trim()); return out.filter(Boolean).slice(0,12)};
async function fetchAudio(url,timeoutMs=15000){
  const r=await fetch(url,{signal:AbortSignal.timeout(Math.max(1000,timeoutMs))});
  const type=r.headers.get('content-type')||'';
  if(!r.ok||!(type.includes('audio')||type.includes('octet-stream')))throw new Error('ভয়েস তৈরি হয়নি');
  const buf=await r.arrayBuffer();
  if(buf.byteLength<1000)throw new Error('ভয়েস তৈরি হয়নি');
  return buf;
}
// Returns {url,by,downloadable,preset} — mp3 blob URL when possible.
export async function makeVoice(text,preset=VOICE_PRESETS[0],{allowDevice=true,timeoutMs=30000}={}){
  const voiceDeadline=Date.now()+timeoutMs;
  const left=()=>voiceDeadline-Date.now();
  const clean=correctBengali(String(text||'').trim()); if(!clean)throw new Error('ভয়েসের লেখা দিন — যেমন: ভয়েস বানাও: আসসালামু আলাইকুম');
  // 1) Pollinations human-like voices (nova/alloy free; rate-limited)
  try{
    const buf=await fetchAudio(`https://gen.pollinations.ai/audio/${encodeURIComponent(clean.slice(0,600))}?voice=${preset.voice}`,left());
    return {url:URL.createObjectURL(new Blob([buf],{type:'audio/mpeg'})),by:'Pollinations '+preset.label,downloadable:true,preset};
  }catch{}
  // 2) Google Translate TTS (Bengali/English, chunked, merged mp3 frames)
  try{
    const parts=[];
    for(const c of chunks(clean)){ if(left()<1000)throw new Error('ভয়েস সময় শেষ');
      parts.push(await fetchAudio(`https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(c)}&tl=${preset.lang}&client=tw-ob`,left())); }
    return {url:URL.createObjectURL(new Blob(parts,{type:'audio/mpeg'})),by:'Google '+preset.label,downloadable:true,preset};
  }catch{}
  // 3) Device speechSynthesis (play only, no file)
  if(allowDevice&&'speechSynthesis' in window){
    const u=new SpeechSynthesisUtterance(clean);
    u.lang=preset.lang==='bn'?'bn-BD':'en-US'; u.pitch=preset.pitch; u.rate=preset.rate;
    const vs=speechSynthesis.getVoices();
    u.voice=vs.find(v=>v.lang?.startsWith(preset.lang))||vs[0]||null;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
    return {url:'',by:'ফোনের ভয়েস '+preset.label+' (শুধু শোনা যাবে, ফাইল হবে না)',downloadable:false,preset,spoken:true};
  }
  throw new Error('ভয়েস এখন তৈরি করা যাচ্ছে না — একটু পরে আবার বলুন');
}
async function voiceBuffer(ctx,text,preset,timeoutMs=TIMEOUTS.voiceScene){
  try{
    return await withTimeout(async()=>{
      const v=await makeVoice(text,preset,{allowDevice:false,timeoutMs});
      if(!v.url)return null;
      const buf=await (await fetch(v.url,{signal:AbortSignal.timeout(10000)})).arrayBuffer();
      return await ctx.decodeAudioData(buf);
    },timeoutMs,{fallback:null,label:'ভয়েস'});
  }catch{return null}
}


// ---- generated-background validation (v4.1) ----
// Pollinations sometimes returns a "Busy right now" error card (bee +
// English text + pollinations.ai footer) instead of the requested scene.
// That must NEVER become a video background. Validate before use:
// content-type, byte size, aspect, and pixel heuristics (light bottom
// strip with dark text-like pixels = error card). Reject -> drawn village.
export function isErrorCardPixels(data,w,h){
  if(!data||!w||!h)return true;
  let light=0,dark=0,total=0,satSum=0;
  const y0=Math.floor(h*0.78); // bottom strip where error text/footer sits
  for(let y=y0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,r=data[i],g=data[i+1],b=data[i+2];
    total++;
    if(r>215&&g>205&&b>185)light++;
    if(r<90&&g<90&&b<90)dark++;
  }
  // whole-image saturation / flatness
  let flat=0,n=0;
  for(let i=0;i<data.length;i+=16){
    const r=data[i],g=data[i+1],b=data[i+2];
    satSum+=Math.max(r,g,b)-Math.min(r,g,b);n++;
    if(Math.abs(r-g)<8&&Math.abs(g-b)<8)flat++;
  }
  const lightFrac=total?light/total:0,darkFrac=total?dark/total:0;
  if(lightFrac>0.55&&darkFrac>0.008)return true; // pale strip + text
  if(n&&satSum/n<12&&flat/n>0.7)return true;     // grey placeholder
  return false;
}
export function validateBgMeta({type='',size=0,width=0,height=0,wantW=854,wantH=480}={}){
  if(type&&!/image\//.test(type))return false;
  if(size&&size<25000)return false;               // error cards are small
  if(width&&height){
    if(width<320||height<240)return false;
    const want=wantW/wantH,got=width/height;
    if(Math.abs(got-want)/want>0.35)return false; // wrong shape = not ours
  }
  return true;
}
async function loadValidatedBg(url,W,H,timeoutMs){
  try{
    const r=await fetch(url,{signal:AbortSignal.timeout(timeoutMs)});
    const type=r.headers.get('content-type')||'';
    if(!r.ok||!/image\//.test(type))return null;
    const blob=await r.blob();
    if(!validateBgMeta({type,size:blob.size,wantW:W,wantH:H}))return null;
    const objUrl=URL.createObjectURL(blob);
    const img=await loadImg(objUrl,10000);
    if(!img){URL.revokeObjectURL(objUrl);return null}
    if(!validateBgMeta({type,size:blob.size,width:img.naturalWidth,
      height:img.naturalHeight,wantW:W,wantH:H})){URL.revokeObjectURL(objUrl);return null}
    try{ // pixel check on a small copy
      const c=document.createElement('canvas');c.width=96;c.height=54;
      const cx=c.getContext('2d',{willReadFrequently:true});
      cx.drawImage(img,0,0,96,54);
      if(isErrorCardPixels(cx.getImageData(0,0,96,54).data,96,54)){
        URL.revokeObjectURL(objUrl);return null}
    }catch{/* tainted canvas: meta checks already passed */}
    img._objUrl=objUrl;
    return img;
  }catch{return null}
}
// Truthful duration claim: only say "ঠিক X মিনিট" when measured matches.
export function durationClaimBn(targetSeconds,actualSeconds){
  const actual=Math.round(actualSeconds||0);
  if(targetSeconds&&actual>=targetSeconds*0.95&&actual<=targetSeconds*1.08){
    const mins=targetSeconds/60;
    return 'ঠিক '+(Number.isInteger(mins)?mins:Math.round(mins*10)/10)+
      ' মিনিটের ভিডিও বানানো হয়েছে ('+actual+' সেকেন্ড, যাচাই করা)।';
  }
  if(targetSeconds)
    return 'দুঃখিত, '+Math.round(targetSeconds/60)+' মিনিট চেয়েছিলেন কিন্তু আসলে '+
      actual+' সেকেন্ডের ভিডিও হয়েছে — আবার চেষ্টা করুন, স্ক্রিন অন রাখুন।';
  return 'ভিডিও হয়েছে '+actual+' সেকেন্ডের (যাচাই করা)।';
}
export function measureVideoDuration(blob,timeoutMs=6000){
  return new Promise(res=>{
    try{
      const v=document.createElement('video');
      const url=URL.createObjectURL(blob);let done=false;
      const finish=d=>{if(done)return;done=true;URL.revokeObjectURL(url);
        res(Number.isFinite(d)&&d>0?d:0)};
      const timer=setTimeout(()=>finish(v.duration),timeoutMs);
      v.preload='metadata';v.muted=true;
      v.onloadedmetadata=()=>{
        if(Number.isFinite(v.duration)&&v.duration>0){clearTimeout(timer);finish(v.duration)}
        else{v.currentTime=1e7; // WebM: seek to end to reveal duration
          v.ondurationchange=()=>{if(Number.isFinite(v.duration)&&v.duration>0){
            clearTimeout(timer);finish(v.duration)}}}
      };
      v.onerror=()=>{clearTimeout(timer);finish(0)};
      v.src=url;
    }catch{res(0)}
  });
}

// ---------- canvas video rendering ----------
const loadImg=(src,timeoutMs=TIMEOUTS.imageScene)=>new Promise(res=>{
  const im=new Image();im.crossOrigin='anonymous';let done=false;
  const finish=v=>{if(!done){done=true;clearTimeout(timer);res(v)}};
  const timer=setTimeout(()=>finish(null),timeoutMs); // slow image gen -> drawn fallback
  im.onload=()=>finish(im.naturalWidth>0&&im.naturalHeight>0?im:null);im.onerror=()=>finish(null);im.src=src;});
async function loadImgBlob(src,timeoutMs=TIMEOUTS.imageScene){
  if(!src)return null;
  if(String(src).startsWith('data:')||String(src).startsWith('blob:'))
    return loadImg(src,timeoutMs);
  try{
    const r=await fetch(src,{signal:AbortSignal.timeout(timeoutMs)});
    if(!r.ok)return loadImg(src,timeoutMs);
    const blob=await r.blob();
    if(!/^image\//.test(blob.type||''))return loadImg(src,timeoutMs);
    const url=URL.createObjectURL(blob);
    const img=await loadImg(url,timeoutMs);
    if(img)img._objUrl=url;else URL.revokeObjectURL(url);
    return img;
  }catch{return loadImg(src,timeoutMs)}
}
function wrap(ctx,text,x,y,maxW,lh,maxLines=3){
  const words=String(text||'').split(/\s+/);const lines=[];let line='';
  for(const w of words){const t=line?line+' '+w:w;
    if(ctx.measureText(t).width>maxW&&line){lines.push(line);line=w}else line=t}
  if(line)lines.push(line);
  lines.slice(0,maxLines).forEach((l,i)=>ctx.fillText(l,x,y+i*lh));
  return Math.min(lines.length,maxLines);
}
function subtitle(ctx,W,H,text){
  if(!text)return;
  ctx.font=`bold ${Math.round(H*0.045)}px system-ui,'Noto Sans Bengali',sans-serif`;
  ctx.textAlign='center';
  const lh=H*0.058,lines=Math.min(3,Math.ceil(ctx.measureText(text).width/(W*0.86)));
  ctx.fillStyle='rgba(0,0,0,.55)';
  ctx.fillRect(W*0.04,H-lh*lines-H*0.045,W*0.92,lh*lines+H*0.03);
  ctx.fillStyle='#fff';
  wrap(ctx,text,W/2,H-lh*(lines-1)-H*0.035,W*0.86,lh);
}
function drawBackground(ctx,W,H,scene,img,t,camera='pan-zoom'){
  // Always paint a bright base first: the recorded first frame / poster
  // must never be black or blank, even if the bg image is slow/broken.
  const base=ctx.createLinearGradient(0,0,0,H);
  base.addColorStop(0,'#aee3ff');base.addColorStop(0.65,'#e8f7d8');base.addColorStop(1,'#8fce6e');
  ctx.fillStyle=base;ctx.fillRect(0,0,W,H);
  if(img&&img.width>0&&img.height>0){ // camera move (studio v4.0)
    let zoom=1.12+t*0.08,panX=(t-0.5)*W*0.06;
    if(camera==='static'){zoom=1.08;panX=0}
    else if(camera==='zoom-in'){zoom=1.05+t*0.28;panX=0}
    else if(camera==='zoom-out'){zoom=1.33-t*0.28;panX=0}
    else if(camera==='pan-left'){zoom=1.18;panX=(0.5-t)*W*0.1}
    else if(camera==='pan-right'){zoom=1.18;panX=(t-0.5)*W*0.1}
    const cropH=img.height*0.88; // crop bottom strip: no footer/text
    const s=Math.max(W/img.width,H/cropH)*zoom;
    ctx.drawImage(img,0,0,img.width,cropH,(W-img.width*s)/2+panX,(H-cropH*s)/2,img.width*s,cropH*s);
    return;
  }
  ctx.save();ctx.translate((t-0.5)*W*0.03,0);
  // drawn village background (own artwork, varies per scene)
  const hue=scene.hue??200;
  const sky=ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,`hsl(${hue},70%,72%)`);sky.addColorStop(1,`hsl(${hue+30},60%,88%)`);
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffd94d';ctx.beginPath();ctx.arc(W*0.85,H*0.16,H*0.07,0,7);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.9)';
  for(const [cx,cy] of [[0.18,0.14],[0.5,0.1]]){ctx.beginPath();
    ctx.ellipse(W*cx,H*cy,W*0.09,H*0.035,0,0,7);ctx.fill()}
  ctx.fillStyle=`hsl(120,45%,42%)`;ctx.beginPath();
  ctx.ellipse(W*0.2,H*1.02,W*0.55,H*0.34,0,Math.PI,0);ctx.fill();
  ctx.fillStyle=`hsl(125,50%,36%)`;ctx.beginPath();
  ctx.ellipse(W*0.85,H*1.05,W*0.55,H*0.36,0,Math.PI,0);ctx.fill();
  // house
  const hx=W*0.08,hy=H*0.52,hw=W*0.2,hh=H*0.24;
  ctx.fillStyle='#f2e2c4';ctx.fillRect(hx,hy,hw,hh);
  ctx.fillStyle='#b5502e';ctx.beginPath();
  ctx.moveTo(hx-hw*0.08,hy);ctx.lineTo(hx+hw/2,hy-hh*0.55);ctx.lineTo(hx+hw*1.08,hy);ctx.closePath();ctx.fill();
  ctx.fillStyle='#6b4226';ctx.fillRect(hx+hw*0.38,hy+hh*0.4,hw*0.24,hh*0.6);
  // trees
  for(const tx of [0.42,0.68,0.93]){
    ctx.fillStyle='#6b4226';ctx.fillRect(W*tx,H*0.62,W*0.016,H*0.16);
    ctx.fillStyle=`hsl(130,55%,32%)`;ctx.beginPath();
    ctx.arc(W*tx+W*0.008,H*0.56,H*0.085,0,7);ctx.fill();
  }
  // detail: dirt path, pond, fence, flowers, clothesline, banana leaves
  ctx.fillStyle='#d9b77c';ctx.beginPath();
  ctx.moveTo(W*0.44,H);ctx.lineTo(W*0.56,H);ctx.lineTo(W*0.52,H*0.72);ctx.lineTo(W*0.47,H*0.72);ctx.closePath();ctx.fill();
  ctx.fillStyle='#7ec8e3';ctx.beginPath();ctx.ellipse(W*0.8,H*0.9,W*0.17,H*0.07,0,0,7);ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=2;
  for(const ry of [0.88,0.92]){ctx.beginPath();ctx.ellipse(W*0.8,H*ry,W*0.1,H*0.025,0,0.2,Math.PI-0.2);ctx.stroke()}
  ctx.strokeStyle='#8a5a2b';ctx.lineWidth=Math.max(2,H*0.008);
  for(let i=0;i<7;i++){const fx=W*(0.03+i*0.045);ctx.beginPath();ctx.moveTo(fx,H*0.82);ctx.lineTo(fx,H*0.72);ctx.stroke()}
  ctx.beginPath();ctx.moveTo(W*0.02,H*0.77);ctx.lineTo(W*0.32,H*0.77);ctx.stroke();
  for(let i=0;i<26;i++){ctx.fillStyle=['#ff6b9d','#ffd93d','#ffffff','#ff8c42'][i%4];
    ctx.beginPath();ctx.arc(W*((i*37)%97)/100,H*(0.84+((i*13)%13)/100),H*0.012,0,7);ctx.fill()}
  ctx.strokeStyle='#5b8c5a';ctx.lineWidth=Math.max(2,H*0.01);
  ctx.beginPath();ctx.moveTo(W*0.3,H*0.5);ctx.lineTo(W*0.46,H*0.52);ctx.stroke();
  for(const [lx,lc] of [[0.33,'#ff6b6b'],[0.39,'#4ecdc4']]){
    ctx.fillStyle=lc;ctx.fillRect(W*lx,H*0.505,W*0.045,H*0.09)}
  ctx.fillStyle='rgba(46,125,50,.9)';
  for(const [lx,ang] of [[0.02,-0.7],[0.06,-0.35],[0.97,0.7],[0.93,0.35]]){
    ctx.save();ctx.translate(W*lx,H*0.98);ctx.rotate(ang);
    ctx.beginPath();ctx.ellipse(0,-H*0.16,W*0.035,H*0.17,0,0,7);ctx.fill();ctx.restore()}
  ctx.restore();
}
// v3.9.2: MP4/H.264 first — Android WebView/gallery play it reliably.
// WebM/VP8 only when MP4 recording is unsupported. (Root cause of the
// black-oval screenshot: <video preload="none"> with no poster makes
// Android WebView show its default grey/black-oval placeholder, and
// MediaRecorder WebM carries no duration metadata -> 0:00. The video
// itself was recorded; it just looked blank/broken.)
export const RECORDER_MIMES=['video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2','video/mp4',
  'video/webm;codecs=vp8,opus','video/webm;codecs=vp8','video/webm'];
export function pickRecorderMime(isSupported){
  return RECORDER_MIMES.find(m=>{try{return !!isSupported(m)}catch{return false}})||'';
}
export const extForMime=mime=>String(mime||'').includes('mp4')?'mp4':'webm';
export const videoFileName=mime=>'ai-chat-board-video.'+extForMime(mime);
export function validateVideoBlob(blob){
  if(!blob||blob.size<=10240)
    throw new Error('ভিডিও তৈরি হয়নি (ফাইল খুব ছোট) — আবার চেষ্টা করুন, স্ক্রিন অন রাখুন');
  return blob;
}
function recorderFor(canvas,audioStream){
  const stream=canvas.captureStream(24);
  if(audioStream)for(const tr of audioStream.getAudioTracks())stream.addTrack(tr);
  const mime=window.MediaRecorder
    ?pickRecorderMime(m=>MediaRecorder.isTypeSupported(m)):'';
  if(!mime)throw new Error('এই ফোনে ভিডিও তৈরি করা যাচ্ছে না');
  const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1400000});
  const parts=[];rec.ondataavailable=e=>e.data.size&&parts.push(e.data);
  const done=new Promise((res,rej)=>{rec.onstop=()=>res(new Blob(parts,{type:mime.split(';')[0]}));rec.onerror=e=>rej(new Error('ভিডিও রেকর্ডে সমস্যা হয়েছে'))});
  return {rec,done,mime,ext:extForMime(mime)};
}
// Poster = real first frame (small JPEG so it survives chat storage).
// If a cross-origin bg taints the canvas, redraw with the drawn village
// background only — poster must always exist.
export function capturePoster(canvas,redraw){
  const make=()=>{
    const pc=document.createElement('canvas');
    const scale=Math.min(1,480/canvas.width);
    pc.width=Math.round(canvas.width*scale);pc.height=Math.round(canvas.height*scale);
    pc.getContext('2d').drawImage(canvas,0,0,pc.width,pc.height);
    return pc.toDataURL('image/jpeg',0.72);
  };
  try{const u=make();if(u&&u.length>2000)return u}catch{}
  try{redraw?.();const u=make();if(u&&u.length>2000)return u}catch{}
  return '';
}
const raf=()=>Promise.race([new Promise(r=>requestAnimationFrame(r)),
  new Promise(r=>setTimeout(r,80))]);


// ---------- animated puppet characters (v3.8) ----------
// NOT a slideshow: head/body/arms/legs are separate parts. Walk = leg+arm
// swing, talk = mouth opens/closes with dialogue, wave/sit/eat gestures,
// head bob+tilt, blinking. Original vector villagers (Muslim rules).
const PUPPET_COLORS={রফিক:['#2e7d5b','#f4c542'],টুনটুনি:['#c94f7c','#ffe3ec'],সুমি:['#7b4fa6','#f3e8ff'],
  হাসান:['#2764a5','#dbeafe'],ইমরান:['#8a5a2b','#fde68a'],আবদুল:['#475569','#e2e8f0'],
  দাদু:['#f8fafc','#cbd5e1'],সাকিব:['#0f766e','#ccfbf1'],বিলাল:['#9a3412','#ffedd5'],ওমর:['#365314','#ecfccb']};
export function puppetKind(name){
  const n=String(name||'');
  if(/দাদু|নানু|বুড়ো|বৃদ্ধ/.test(n))return 'old';
  if(/টুনটুনি|সুমি|বউ|মা|মেয়ে|আপু|নারী|স্ত্রী/.test(n))return 'female';
  if(/বাচ্চা|শিশু|ছোট্ট/.test(n))return 'child';
  return 'male';
}
export function actionKind(action){
  const a=String(action||'');
  if(/মাছ|fish/i.test(a))return 'fishjump';
  if(/খোঁড়|খুঁড়|dig|কোদাল/i.test(a))return 'dig';
  if(/লাফ|jump/i.test(a))return 'jump';
  if(/মুখ\s*ঘোর|ঘুরিয়ে\s*তাক|face\s*turn|তাকায়/i.test(a))return 'faceturn';
  if(/দাঁড়িয়ে|idle|অপেক্ষা|শ্বাস/i.test(a))return 'idle';
  if(/দৌড়|run/i.test(a))return 'run';
  if(/হাঁট|walk|যায়|আসে|এগো/i.test(a))return 'walk';
  if(/হাত\s*নাড়|wave|বিদায়|সালাম/i.test(a))return 'wave';
  if(/বস|sit/i.test(a))return 'sit';
  if(/খা|eat|রান্না|cook/i.test(a))return 'eat';
  return 'talk';
}
function limb(ctx,x,y,len,ang,w,color){
  ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(x,y);
  ctx.lineTo(x+Math.sin(ang)*len,y+Math.cos(ang)*len);ctx.stroke();
  return [x+Math.sin(ang)*len,y+Math.cos(ang)*len];
}
// x = centre, ground = feet y, h = height. t seconds in scene.
export function drawPuppet(ctx,{name,x,ground,h,t,action='talk',talking=false,flip=false,beat=null}){
  const kind=puppetKind(name);
  const [main,accent]=PUPPET_COLORS[name]||['#2e7d5b','#f4c542'];
  const skin='#f2c79b',dark='#263238';
  const act=actionKind(action);
  const moving=act==='walk'||act==='run';
  const speed=act==='run'?11:7;
  const pose=poseFor(action,t,{talking,beat});
  const swing=moving?Math.sin(t*speed)*0.65:Math.sin(t*2)*0.06;
  const bob=(pose.bob||0)*h-(pose.jumpY||0)*h;
  const sit=act==='sit';
  const hipY=ground-h*(sit?0.34:0.46)-bob;
  const shoulderY=ground-h*(sit?0.62:0.72)-bob;
  const headR=h*0.155;
  const leanX=(pose.torsoLean||0)*h*0.30;
  const headY=shoulderY-headR*1.05+Math.sin(t*(talking?5:2))*h*0.006;
  const dir=flip?-1:1;
  ctx.save();ctx.translate(x,0);ctx.scale(dir,1);ctx.translate(-x,0);
  // shadow
  ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();
  ctx.ellipse(x,ground+h*0.015,h*0.24,h*0.035,0,0,7);ctx.fill();
  // legs (separate, swing opposite)
  const legW=h*0.075,legLen=ground-hipY;
  if(sit){
    limb(ctx,x-h*0.07,hipY,legLen*0.62,1.25,legW,kind==='female'?main:'#e8e3d5');
    limb(ctx,x+h*0.07,hipY,legLen*0.62,1.05,legW,kind==='female'?main:'#e8e3d5');
    limb(ctx,x+h*0.16,ground-h*0.02,h*0.16,0.15,legW*0.8,skin);
  }else{
    const lc=kind==='female'?main:'#e8e3d5';
    const f1=limb(ctx,x-h*0.06,hipY,legLen,swing,legW,lc);
    const f2=limb(ctx,x+h*0.06,hipY,legLen,-swing,legW,lc);
    ctx.fillStyle=dark;
    for(const f of [f1,f2]){ctx.beginPath();ctx.ellipse(f[0]+h*0.03,ground,h*0.055,h*0.022,0,0,7);ctx.fill()}
  }
  // body: panjabi / dress trapezoid
  ctx.fillStyle=main;ctx.strokeStyle='rgba(38,50,56,.55)';
  ctx.lineWidth=Math.max(2,h*0.012);ctx.beginPath();
  ctx.moveTo(x+leanX-h*0.16*(1+pose.breath*0.03),shoulderY);ctx.lineTo(x+leanX+h*0.16*(1+pose.breath*0.03),shoulderY);
  ctx.lineTo(x+h*(kind==='female'?0.26:0.2),hipY+h*0.06);
  ctx.lineTo(x-h*(kind==='female'?0.26:0.2),hipY+h*0.06);ctx.closePath();
  ctx.fill();ctx.stroke();
  ctx.fillStyle=accent;ctx.fillRect(x-h*0.03,shoulderY,h*0.06,hipY-shoulderY);
  // clothes detail: buttons + hem pattern + sash
  ctx.fillStyle='rgba(255,255,255,.9)';
  for(let bi=0;bi<3;bi++){ctx.beginPath();
    ctx.arc(x,shoulderY+(hipY-shoulderY)*(0.25+bi*0.25),h*0.014,0,7);ctx.fill()}
  ctx.fillStyle=accent;ctx.fillRect(x-h*(kind==='female'?0.25:0.19),
    hipY+h*0.015,h*(kind==='female'?0.5:0.38),h*0.035);
  if(kind==='female'){ctx.fillStyle=accent;ctx.beginPath(); // hijab drape
    ctx.moveTo(x-h*0.17,shoulderY-h*0.02);ctx.lineTo(x+h*0.17,shoulderY-h*0.02);
    ctx.lineTo(x+h*0.1,shoulderY+h*0.22);ctx.lineTo(x-h*0.1,shoulderY+h*0.22);
    ctx.closePath();ctx.fill()}
  // arms (separate): walk swing / wave / eat / talk gesture
  const armLen=h*0.34,armW=h*0.06;
  let aL=moving?-swing:Math.sin(t*2.4)*0.12+0.15;
  let aR=moving?swing:-Math.sin(t*2.4)*0.12-0.15;
  if(act==='wave')aR=2.6+Math.sin(t*9)*0.45;
  if(act==='eat')aR=2.15+Math.sin(t*3.2)*0.35;
  if(['dig','jump','fishjump','faceturn','idle'].includes(act)){
    aL=pose.armL;aR=pose.armR;}
  if(talking&&act==='talk'){aR=-0.7+Math.sin(t*6)*0.35;aL=0.55+Math.cos(t*6)*0.3}
  if(beat){aR+=beat.armBoost*0.4;aL-=beat.armBoost*0.25}
  const handL=limb(ctx,x+leanX-h*0.14,shoulderY+h*0.03,armLen,aL,armW,main);
  const handR=limb(ctx,x+leanX+h*0.14,shoulderY+h*0.03,armLen,aR,armW,main);
  ctx.fillStyle=skin;
  for(const hd of [handL,handR]){ctx.beginPath();ctx.arc(hd[0],hd[1],h*0.04,0,7);ctx.fill()}
  // head (separate, bob + tilt)
  ctx.save();ctx.translate(x+leanX+(pose.headTurn||0)*headR*0.35,headY);
  ctx.rotate(Math.sin(t*(talking?4:1.8))*0.05+(beat?beat.headTilt:0));
  if(pose.headTurn)ctx.scale(1-Math.abs(pose.headTurn)*0.35,1);
  if(kind==='female'){ // hijab around face, face+hands visible, no flower
    ctx.fillStyle=accent;ctx.beginPath();ctx.arc(0,headR*0.12,headR*1.28,0,7);ctx.fill();
    ctx.fillStyle=main;ctx.beginPath();ctx.arc(0,-headR*0.18,headR*1.22,Math.PI,0);ctx.fill();
  }
  ctx.fillStyle=skin;ctx.beginPath();ctx.arc(0,0,headR,0,7);ctx.fill();
  if(kind==='male'||kind==='old'||kind==='child'){ // topi
    ctx.fillStyle='#ffffff';ctx.beginPath();
    ctx.arc(0,-headR*0.42,headR*0.92,Math.PI,0);ctx.fill();
    ctx.fillRect(-headR*0.92,-headR*0.48,headR*1.84,headR*0.22);
  }
  if(kind==='old'){ctx.fillStyle='#f8fafc';ctx.beginPath(); // beard
    ctx.ellipse(0,headR*0.72,headR*0.72,headR*0.62,0,0,Math.PI);ctx.fill()}
  // eyes + blink
  const blink=beat?beat.blink&&(t%1)<0.16:(t%3.4)>3.22;
  ctx.fillStyle=dark;
  for(const ex of [-0.36+(pose.headTurn||0)*0.22,0.36+(pose.headTurn||0)*0.22]){
    if(blink)ctx.fillRect(headR*ex-headR*0.11,-headR*0.05,headR*0.22,headR*0.045);
    else{ctx.beginPath();ctx.arc(headR*ex,-headR*0.08,headR*0.1,0,7);ctx.fill()}
  }
  ctx.fillStyle='rgba(255,140,140,.55)';
  for(const cx2 of [-0.58,0.58]){ctx.beginPath();ctx.arc(headR*cx2,headR*0.28,headR*0.2,0,7);ctx.fill()}
  ctx.strokeStyle=dark;ctx.lineWidth=headR*0.07;ctx.lineCap='round';
  for(const ex of [-0.36,0.36]){ctx.beginPath();
    ctx.moveTo(headR*(ex-0.16),-headR*0.34+(talking?Math.sin(t*6)*headR*0.03:0));
    ctx.lineTo(headR*(ex+0.16),-headR*0.38);ctx.stroke()}
  ctx.strokeStyle='rgba(120,70,40,.8)';ctx.lineWidth=headR*0.06;
  ctx.beginPath();ctx.moveTo(0,headR*0.02);ctx.lineTo(headR*0.08,headR*0.2);ctx.stroke();
  // mouth: opens/closes while talking (lip movement)
  const open=talking?Math.abs(Math.sin(t*11))*headR*0.34+headR*0.05:headR*0.05;
  const smile=beat&&/হাসি|খুশি|স্নেহ/.test(beat.expression||'');
  ctx.fillStyle='#8d3b3b';ctx.beginPath();
  ctx.ellipse(0,headR*0.42,headR*(smile?0.42:0.3),open,0,0,7);ctx.fill();
  ctx.restore();
  drawActionEffects(ctx,{x,ground,h,t,pose});
  ctx.restore();
}

// scenes: [{title,text/dialogue,character(name),action,hue,bgPrompt,seconds}]
// One frame: rich background + big expressive puppets centre frame.
// Small living detail for THIS second (director beat): leaves, birds,
// pond ripples, butterfly... so no two seconds look identical.
function drawSecondDetail(ctx,W,H,beat,t){
  if(!beat)return;
  ctx.save();
  const k=beat.sceneSecond||1;
  if(/পাখি/.test(beat.bgDetail)){
    ctx.strokeStyle='rgba(38,50,56,.8)';ctx.lineWidth=2;
    for(let j=0;j<3;j++){const bx=W*((t*0.05+j*0.13+k*0.02)%1),by=H*(0.12+j*0.05)+Math.sin(t*6+j)*4;
      ctx.beginPath();ctx.moveTo(bx-8,by);ctx.quadraticCurveTo(bx,by-6,bx+2,by);
      ctx.quadraticCurveTo(bx+6,by-6,bx+12,by);ctx.stroke()}
  }else if(/প্রজাপতি/.test(beat.bgDetail)){
    const bx=W*(0.25+0.1*Math.sin(t*1.4+k)),by=H*(0.45+0.08*Math.cos(t*2.1));
    ctx.fillStyle='#ff8fab';
    for(const d of [-1,1]){ctx.beginPath();
      ctx.ellipse(bx+d*7,by,8,5,d*0.6+Math.sin(t*14)*0.3,0,7);ctx.fill()}
  }else if(/ঢেউ/.test(beat.bgDetail)){
    ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=2;
    for(let j=0;j<3;j++){ctx.beginPath();
      ctx.ellipse(W*0.8,H*0.9,W*(0.05+0.03*((t+j*0.33)%1)),H*0.018,0,0.2,Math.PI-0.2);ctx.stroke()}
  }else if(/পাতা|ফুল|ছায়া/.test(beat.bgDetail)){
    ctx.fillStyle='rgba(76,175,80,.85)';
    for(let j=0;j<8;j++){const lx=W*((j*0.13+k*0.017)%1),
      ly=H*(0.25+((j*37+k*11)%40)/100)+Math.sin(t*3+j)*5;
      ctx.beginPath();ctx.ellipse(lx,ly,7,3.5,j+t,0,7);ctx.fill()}
  }else if(/ধোঁয়া/.test(beat.bgDetail)){
    ctx.fillStyle='rgba(255,255,255,.55)';
    for(let j=0;j<4;j++){ctx.beginPath();
      ctx.arc(W*0.16+Math.sin(t+j)*6,H*(0.42-j*0.07-((t*0.03)%0.05)),8+j*5,0,7);ctx.fill()}
  }else if(/হাঁস/.test(beat.bgDetail)){
    const hx=W*(0.72+0.08*Math.sin(t*0.8+k));
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.ellipse(hx,H*0.9,W*0.028,H*0.02,0,0,7);ctx.fill();
    ctx.fillStyle='#ffb300';ctx.beginPath();ctx.arc(hx+W*0.03,H*0.885,H*0.012,0,7);ctx.fill();
  }else{ // রোদের ঝিলিক / মেঘ
    ctx.fillStyle='rgba(255,235,150,.5)';
    ctx.beginPath();ctx.arc(W*0.85,H*0.16,H*(0.09+0.015*Math.sin(t*4+k)),0,7);ctx.fill();
  }
  ctx.restore();
}
function drawSceneFrame(ctx,W,H,s,i,t,captions,forceDrawn=false){
  const p=Math.min(1,t/Math.max(1,s.seconds||10));
  const beat=s.beats?.[Math.min(s.beats.length-1,Math.floor(t))]||null;
  drawBackground(ctx,W,H,s,forceDrawn?null:s.bg,p,beat?.camera||s.camera||'pan-zoom');
  drawSecondDetail(ctx,W,H,beat,t);
  // studio placements: every character at its own x/size/flip/action
  if(Array.isArray(s.characters)&&s.characters.length){
    const slide=s.transition==='slide'&&t<0.6?(0.6-t)*W*0.5:0;
    s.characters.forEach((c,j)=>{
      const act=c.action||s.action||'talk';
      const moving=act==='walk'||act==='run';
      const cx=W*(c.x??0.4)+slide+(moving?(p-0.5)*W*0.18:(beat?beat.step*W:0));
      const img=!forceDrawn&&s.charImgs?.[j];
      if(img){
        // v4.5 auto-rig: head/body/arms/legs rotate on their pivots
        drawRiggedCharacter(ctx,img,img._rig||autoRig({name:c.name}),
          {x:cx,ground:H*0.96,h:H*(c.size||0.75),t:t+j*0.7,action:act,
           flip:!!c.flip,beat:j===0?beat:null,
           talking:j===0&&!!(s.dialogue||s.narration||s.text)});
      }else{
        drawPuppet(ctx,{name:c.name,x:cx,ground:H*0.96,h:H*(c.size||0.75),
          t:t+j*0.7,action:act,flip:!!c.flip,beat:j===0?beat:null,
          talking:j===0&&!!(s.dialogue||s.narration||s.text)});
      }
    });
    drawTransition(ctx,W,H,s,t);
    if(captions)subtitle(ctx,W,H,s.dialogue||s.narration||s.text);
    return;
  }
  const names=[s.character||'রফিক',s.listener||CHARACTERS[(i+3)%10].name];
  const act=actionKind(s.action);
  const moving=act==='walk'||act==='run';
  const talking=!!(s.dialogue||s.narration||s.text);
  const cx=moving?W*(0.2+0.34*p):W*0.37+(beat?beat.step*W:0);
  if(s.ch&&!forceDrawn){
    drawRiggedCharacter(ctx,s.ch,s.ch._rig||autoRig({name:names[0]}),
      {x:cx,ground:H*0.96,h:H*0.78,t,action:s.action,talking,beat});
  }else{
    drawPuppet(ctx,{name:names[0],x:cx,ground:H*0.96,h:H*0.78,t,
      action:s.action,talking,beat});
  }
  if(s.listenerImg&&!forceDrawn){
    drawRiggedCharacter(ctx,s.listenerImg,
      s.listenerImg._rig||autoRig({name:names[1]}),
      {x:W*0.67,ground:H*0.96,h:H*0.72,t:t+0.7,action:'talk',
       talking:false,flip:true});
  }else drawPuppet(ctx,{name:names[1],x:W*0.67,ground:H*0.96,h:H*0.72,t:t+0.7,
    action:act==='wave'?'হাত নাড়ে':'কথা বলে',talking:false,flip:true});
  if(captions&&s.dialogue){
    ctx.font=`${Math.round(H*0.04)}px system-ui,'Noto Sans Bengali',sans-serif`;
    const bw=Math.min(W*0.52,ctx.measureText(s.dialogue).width+40);
    const bx=Math.min(W-bw-14,cx+W*0.08),by=H*0.1;
    ctx.fillStyle='rgba(255,255,255,.95)';
    ctx.beginPath();if(ctx.roundRect)ctx.roundRect(bx,by,bw,H*0.17,16);else ctx.rect(bx,by,bw,H*0.17);ctx.fill();
    ctx.fillStyle='#16324a';ctx.textAlign='center';
    wrap(ctx,s.dialogue,bx+bw/2,by+H*0.055,bw-24,H*0.05,2);
  }
  if(captions&&s.title){ctx.font=`bold ${Math.round(H*0.055)}px system-ui,'Noto Sans Bengali',sans-serif`;
    ctx.textAlign='center';ctx.fillStyle='rgba(0,0,0,.45)';
    ctx.fillRect(0,H*0.03,W,H*0.1);ctx.fillStyle='#fff';
    ctx.fillText(String(s.title).slice(0,60),W/2,H*0.105);}
  if(captions)subtitle(ctx,W,H,s.dialogue||s.narration||s.text);
}

function drawTransition(ctx,W,H,s,t){
  const dur=s.seconds||10;
  if(s.transition==='fade'){
    const a=t<0.5?1-t*2:(t>dur-0.5?1-(dur-t)*2:0);
    if(a>0){ctx.fillStyle=`rgba(0,0,0,${Math.min(1,a)})`;ctx.fillRect(0,0,W,H)}
  }else if(s.transition==='zoom'&&t<0.6){
    ctx.fillStyle=`rgba(255,255,255,${(0.6-t)*0.8})`;ctx.fillRect(0,0,W,H);
  }
}
// Studio preview (v4.0): same frame the export renders.
export function drawStudioFrame(ctx,W,H,scene,i=0,t=0.4,captions=false){
  drawSceneFrame(ctx,W,H,scene,i,t,captions);
}
export const loadStudioImage=(src,ms=20000)=>loadImg(src,ms);

// ---- background music + sound effects: WebAudio synth, no files ----
// Free in-app loops (own generated tones, no copyrighted music).
const MUSIC_NOTES={'gram-shokal':[523,587,659,784,659,587],
  'golpo':[392,440,523,494,440,392],'anondo':[523,659,784,1047,784,659],
  'abeg':[330,392,494,440,392,330]};
export function startMusic(actx,dest,{id='golpo',volume=0.35}={}){
  if(!actx||!dest||id==='none'||!MUSIC_NOTES[id])return ()=>{};
  const gain=actx.createGain();gain.gain.value=Math.min(1,volume)*0.16;
  gain.connect(dest);
  let stopped=false,step=0;
  const notes=MUSIC_NOTES[id];
  const tick=()=>{
    if(stopped)return;
    const o=actx.createOscillator(),g=actx.createGain();
    o.type='sine';o.frequency.value=notes[step%notes.length];
    const t0=actx.currentTime;
    g.gain.setValueAtTime(0,t0);
    g.gain.linearRampToValueAtTime(0.9,t0+0.08);
    g.gain.exponentialRampToValueAtTime(0.001,t0+0.85);
    o.connect(g);g.connect(gain);o.start(t0);o.stop(t0+0.9);
    step++;timer=setTimeout(tick,620);
  };
  let timer=setTimeout(tick,10);
  return ()=>{stopped=true;clearTimeout(timer);
    try{gain.disconnect()}catch{}};
}
export function startSfx(actx,dest,id='none',seconds=10){
  if(!actx||!dest||id==='none')return ()=>{};
  const gain=actx.createGain();gain.gain.value=0.12;gain.connect(dest);
  const nodes=[];
  try{
    if(id==='birds'||id==='crickets'){
      let n=0;const iv=setInterval(()=>{
        const o=actx.createOscillator(),g=actx.createGain();
        o.type='sine';
        o.frequency.value=id==='birds'?2400+Math.random()*1400:4200;
        const t0=actx.currentTime;
        g.gain.setValueAtTime(0.5,t0);
        g.gain.exponentialRampToValueAtTime(0.001,t0+(id==='birds'?0.18:0.08));
        o.connect(g);g.connect(gain);o.start(t0);o.stop(t0+0.25);
        if(++n>seconds*3)clearInterval(iv);
      },id==='birds'?700:260);
      nodes.push({stop:()=>clearInterval(iv)});
    }else{ // rain / river / wind: filtered noise
      const len=actx.sampleRate*2,buf=actx.createBuffer(1,len,actx.sampleRate);
      const d=buf.getChannelData(0);
      for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
      const src=actx.createBufferSource();src.buffer=buf;src.loop=true;
      const f=actx.createBiquadFilter();f.type=id==='wind'?'bandpass':'lowpass';
      f.frequency.value=id==='rain'?1400:id==='river'?700:420;
      src.connect(f);f.connect(gain);src.start();
      nodes.push(src);
    }
  }catch{}
  return ()=>{for(const n of nodes){try{n.stop()}catch{}}
    try{gain.disconnect()}catch{}};
}


// ---- character designer agent (v4.1) ----
// Agents CREATE the characters themselves (AI image, consistent village
// style), animator rigs them (head/body split + mouth), QA checks.
// Crude preset puppets are ONLY last fallback when generation fails.
const charCache=new Map();
export function characterDesignPrompt(name,referenceStyle=null){
  const kind=puppetKind(name);
  const who=kind==='female'?'young Bengali village woman wearing colourful hijab and salwar kameez, face and hands visible, no flower on head'
    :kind==='old'?'elderly Bengali village grandfather, white beard, white topi cap, panjabi'
    :kind==='child'?'Bengali village child in colourful clothes, topi cap'
    :'young Bengali village man wearing panjabi and topi cap';
  const ref=referenceStyle?.prompt_en||extractReferenceStyle([]).prompt_en;
  return `full body 2D cartoon character design sheet, ${who}, named ${name}, `+
    `standing pose facing camera, arms slightly away from body, big expressive eyes, `+
    ref+', '+
    `flat colourful Bengali cartoon story style, clean outlines, plain solid magenta chroma background (#ff00ff), no magenta or pink clothing, `+
    `single character only, no text, no watermark, no other people`;
}
export async function designCharacter(name,{timeoutMs=25000,onProgress,referenceStyle=null}={}){
  const key=String(name||'রফিক')+'|'+(referenceStyle?.signature||'village-default');
  if(charCache.has(key))return charCache.get(key);
  // v4.8: LIBRARY FIRST — user uploads his own rigging character;
  // agent creation is optional/secondary and only runs when the
  // library is completely empty. Exact name -> uploaded pool ->
  // built-in kind match.
  const savedChar=findCharacter(name,referenceStyle?.signature||'')||
    findCharacter(name)||pickLibraryCharacter(name,loadLibrary());
  if(savedChar?.img||savedChar?.rig?.partImages||savedChar?.rig?.glb){
    const src=savedChar.img||
      Object.values(savedChar.rig?.partImages||{})[0]?.img;
    const img=src?await loadImg(src,10000):null;
    if(img||savedChar.rig?.glb){
      const el=img||{width:360,height:480};
      el._rig=reprocessCharacter(savedChar).rig||autoRig({name});
      el._character=savedChar;
      await preloadRigParts(el._rig);
      if(img)prepareRigImage(img,el._rig);
      touchCharacter(savedChar.id);
      charCache.set(key,el);
      onProgress?.('🎭 লাইব্রেরির ক্যারেক্টার "'+savedChar.name+
        '" ব্যবহার হচ্ছে ('+(savedChar.rig?.uploaded
          ?'আপনার আপলোড করা rigging ক্যারেক্টার':'সেভ করা ক্যারেক্টার')+')');
      return el}
  }
  try{
    const saved=JSON.parse(localStorage.getItem('acb.characters.v2')||'{}');
    if(saved[key]){const img=await loadImg(saved[key],8000);
      if(img){img._rig=autoRig({name,analysis:analyzeImageElement(img)});
        saveCharacter(makeCharacter({name,img:saved[key],
          style:referenceStyle?.signature||'village-default',
          source:'agent-ai',rig:img._rig}));
        charCache.set(key,img);return img}}
  }catch{}
  for(let attempt=0;attempt<3;attempt++){
    onProgress?.(`🎭 ক্যারেক্টার ডিজাইনার এজেন্ট রেফারেন্স ডিজাইনে "${String(name||'রফিক')}" ক্যারেক্টার বানাচ্ছে… (চেষ্টা ${attempt+1}/৩)`);
    const url=imageUrl(characterDesignPrompt(String(name||'রফিক'),referenceStyle)+(attempt?`, variation ${attempt+1}, different colours`:''),512,768);
    const img=await loadValidatedBg(url,512,768,timeoutMs);
    if(img){
      // auto-rig from the image + save permanently to the library
      img._rig=autoRig({name,analysis:analyzeImageElement(img)});
      prepareRigImage(img,img._rig);
      const rec=saveCharacter(makeCharacter({name,
        img:processedCharacterDataUrl(img,img._rig)||url,
        style:referenceStyle?.signature||'village-default',
        clothing:characterDesignPrompt(String(name||'রফিক'),referenceStyle),
        source:'agent-ai',rig:img._rig}));
      img._character=rec;prepareRigImage(img,img._rig);
      onProgress?.('🎭 "'+String(name||'রফিক')+'" ক্যারেক্টার তৈরি, অটো-রিগ হয়ে লাইব্রেরিতে সেভ হয়েছে');
      charCache.set(key,img);
      try{const saved=JSON.parse(localStorage.getItem('acb.characters.v2')||'{}');
        saved[key]=url;localStorage.setItem('acb.characters.v2',JSON.stringify(saved))}catch{}
      return img;
    }
  }
  return null; // puppet fallback, honestly reported by QA
}
// QA agent: checks duration, scenes, backgrounds, character source.
export function qaVideo({targetSeconds,actualSeconds,scenesRendered,sceneCount,
  bgRejected=0,characterSource='ai',frameQa=null}={}){
  const problems=[];
  if(targetSeconds&&actualSeconds<targetSeconds*0.95)
    problems.push('দৈর্ঘ্য কম: চাওয়া '+targetSeconds+' সেকেন্ড, হয়েছে '+actualSeconds+' সেকেন্ড');
  if(scenesRendered<sceneCount)
    problems.push('সব দৃশ্য হয়নি: '+scenesRendered+'/'+sceneCount);
  if(frameQa&&!frameQa.complete)
    problems.push('সব সেকেন্ডের ফ্রেম যাচাই হয়নি: '+frameQa.checked+'/'+frameQa.total);
  if(frameQa?.failedSeconds?.length)
    problems.push(frameQa.failedSeconds.length+' সেকেন্ডের ফ্রেমে সমস্যা');
  return {ok:!problems.length,problems,bgRejected,characterSource,frameQa,
    report_bn:(problems.length
      ?'🔍 QA এজেন্ট: সমস্যা পেয়েছি — '+problems.join('; ')+'। '
      :'🔍 QA এজেন্ট: যাচাই ঠিক আছে — দৈর্ঘ্য '+actualSeconds+' সেকেন্ড, '+
       scenesRendered+'/'+sceneCount+' দৃশ্য, ক্যারেক্টার '+
       (characterSource==='upload'?'আপনার আপলোড করা rigging ক্যারেক্টার (লাইব্রেরি থেকে)':characterSource==='library'?'লাইব্রেরির সেভ করা ক্যারেক্টার':characterSource==='ai'?'এজেন্টের বানানো অটো-রিগ (লাইব্রেরিতে সেভ)':'আঁকা')+
       (bgRejected?', '+bgRejected+'টা খারাপ ব্যাকগ্রাউন্ড বাতিল করা হয়েছে':'')+'। ')+
       (frameQa?frameQa.report_bn:'')};
}

// Chunked render (6 scenes/batch: images+voice loaded, rendered, freed)
// so long videos (minutes) don't OOM a 3GB phone. Exact target duration:
// scene seconds are fixed; long voice is sped up slightly to fit.
export async function renderScenesVideo(scenes,opts={}){
  const r=await renderScenesVideoOnce(scenes,opts);
  // Frame QA failed on some seconds -> re-render those scenes once in
  // safe mode (drawn background + puppet, no generated images) and keep
  // whichever render passes more seconds. Never silently ship bad frames.
  if(r.qa?.frameQa?.failedSeconds?.length&&!opts._qaRetried){
    opts.onProgress?.('🔍 QA এজেন্ট: '+bnNum(r.qa.frameQa.failedSeconds.length)+
      ' সেকেন্ডের ফ্রেমে সমস্যা — ওই দৃশ্যগুলো আবার বানাচ্ছি…');
    const safe=new Set(r.qa.frameQa.failedScenes);
    const retryScenes=(scenes||[]).map((sc,i)=>safe.has(i)
      ?{...sc,_forceDrawn:true,bgImg:'',bgPrompt:'',characterImg:'',
        characters:Array.isArray(sc.characters)
          ?sc.characters.map(c=>({...c,img:''})):sc.characters}
      :sc);
    try{
      const r2=await renderScenesVideoOnce(retryScenes,{...opts,_qaRetried:true});
      if((r2.qa?.frameQa?.passed||0)>=(r.qa.frameQa.passed||0))return r2;
    }catch{/* keep first render, QA report stays honest */}
  }
  return r;
}
async function renderScenesVideoOnce(scenes,{aspect='16:9',voiceover=true,preset=VOICE_PRESETS[0],captions=false,onProgress,signal,maxScenes=6,targetSeconds=null,music='none',musicVolume=0.35,referenceStyle=null}={}){
  signal?.throwIfCancelled?.();
  const [W,H]=aspect==='9:16'?[480,854]:aspect==='1:1'?[640,640]:[854,480];
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  // v4.1 ROOT-CAUSE FIX: scenes with empty text/dialogue/title were
  // FILTERED OUT here, so a 12-scene/2-minute project could silently
  // render only 1 scene (10s) while the chat claimed 2 minutes from the
  // plan. Never drop a scene: fill missing lines, expand to the target
  // scene count FIRST, and only then apply the cap (cap never below the
  // number of scenes the requested duration needs).
  let list=(scenes||[]).filter(Boolean).map((s,i)=>({...s,
    text:s.text||s.dialogue||s.narration||s.title||
      'গ্রামের পরিবারের গল্প এগিয়ে চলল, সবাই মিলে হাসল।',
    dialogue:s.dialogue||'',narration:s.narration||''}));
  if(!list.length)throw new Error('ভিডিওর দৃশ্য নেই');
  const needed=targetSeconds?Math.max(1,Math.round(targetSeconds/10)):list.length;
  if(list.length<needed)list=expandScenes(list,needed);
  list=list.slice(0,Math.max(maxScenes,needed));
  // scene variety: rotate village locations/actions when storyboard repeats
  list=list.map((s,i)=>{
    const loc=VILLAGE_STYLE.locations[i%VILLAGE_STYLE.locations.length];
    const repeated=i>0&&s.location&&s.location===list[i-1].location;
    return {...s,
      location:repeated||!s.location?loc.name_bn:s.location,
      bgPrompt:repeated?villageBgPrompt({location:loc.name_bn},i):s.bgPrompt,
      hue:s.hue??[95,200,110,35,45,195,130,55][i%8]};
  });
  const perScene=targetSeconds?targetSeconds/list.length:null;
  list=list.map(s=>({...s,title:correctTitle(s.title||''),text:correctBengali(s.text||''),
    narration:correctBengali(s.narration||''),dialogue:correctBengali(s.dialogue||''),
    seconds:perScene||Math.max(2,Number(s.seconds)||10)}));
  const total=list.reduce((a,s)=>a+s.seconds,0);
  // 🎬 Director agent: one beat for EVERY second, none skipped.
  const plan=planPerSecond(list);
  list=list.map((s,i)=>({...s,
    beats:plan.beats.filter(b=>b.sceneIndex===i)}));
  onProgress?.(plan.report_bn);
  if(referenceStyle)onProgress?.('🎭 '+referenceStyle.summary_bn+
    ' — ক্যারেক্টার ওই ডিজাইনেই বানানো হবে (নিজের বদলানো চেহারা)।');
  if(total>90)onProgress?.('⏳ বড় ভিডিও ('+Math.round(total/60)+' মিনিট) — রেন্ডারে প্রায় '+
    Math.ceil(total/60)+' মিনিট লাগতে পারে, স্ক্রিন অন রাখুন, মাঝে মাঝে অগ্রগতি দেখা যাবে');
  let actx=null,dest=null;
  if(voiceover||music!=='none'){try{actx=new (window.AudioContext||window.webkitAudioContext)();
    await actx.resume().catch(()=>{});dest=actx.createMediaStreamDestination();
  }catch{actx=null}}
  const {rec,done,mime,ext}=recorderFor(canvas,dest?.stream);
  let poster='',elapsed=0,started=false,stopMusic=()=>{},recordStartedAt=0,scenesRendered=0,bgRejected=0,characterSource='puppet';
  // 🔍 Frame QA: sample + check a frame EVERY second, none skipped.
  const frameSamples=[];let prevFrameStats=null;
  const qaCanvas=document.createElement('canvas');qaCanvas.width=96;qaCanvas.height=54;
  const qaCtx=qaCanvas.getContext('2d',{willReadFrequently:true});
  const sampleFrame=(globalSecond,sceneIndex)=>{
    let stats=null;
    try{
      qaCtx.drawImage(canvas,0,0,96,54);
      stats=frameStatsFromPixels(qaCtx.getImageData(0,0,96,54).data,96,54);
    }catch{stats=null}
    const chk=checkFrame(stats,prevFrameStats);
    if(stats)prevFrameStats=stats;
    frameSamples.push({second:globalSecond,sceneIndex,...chk});
  };
  const BATCH=6;
  try{
    // 🎭 Character designer agent creates the characters (AI, validated).
    const needDesign=list.some(s=>!s.characterImg&&!s.characters);
    if(needDesign){
      const names=[...new Set(list.flatMap(s=>[s.character||'রফিক',
        s.listener||'সুমি']))].slice(0,4);
      const designed={};
      await Promise.all(names.map(async nm=>{
        designed[nm]=await designCharacter(nm,{onProgress,referenceStyle});}));
      let anyAi=false;
      for(const s of list){
        if(designed[s.character||'রফিক']){s._designedMain=designed[s.character||'রফিক'];anyAi=true}
        if(designed[s.listener||'সুমি'])s._designedListener=designed[s.listener||'সুমি'];
      }
      const srcs=Object.values(designed).filter(Boolean)
        .map(im=>im._character?.source);
      characterSource=!anyAi?'puppet'
        :srcs.includes('upload')?'upload'
        :srcs.length?'library':'ai';
      onProgress?.(anyAi
        ?'🎭 লাইব্রেরির ক্যারেক্টার দিয়ে অ্যানিমেটর এজেন্ট নড়াচড়া বসাচ্ছে…'
        :'🎭 আঁকা ক্যারেক্টার দিয়ে বানাচ্ছি');
    }else characterSource='library';
    for(let b=0;b<list.length;b+=BATCH){
      const batch=list.slice(b,b+BATCH);
      onProgress?.(`🖼 ব্যাকগ্রাউন্ড ছবি তৈরি হচ্ছে… (দৃশ্য ${b+1}–${b+batch.length}/${list.length})`);
      await Promise.all(batch.map(async s=>{
        signal?.throwIfCancelled?.();
        const [bg,ch]=await Promise.all([
          s._forceDrawn?null
            :s.bgImg?loadImgBlob(s.bgImg,TIMEOUTS.imageScene)
            :s.bgPrompt?loadValidatedBg(imageUrl(s.bgPrompt+' , no text, no watermark, no people, no words',W,H),W,H,TIMEOUTS.imageScene):null,
          s._forceDrawn?null
            :s.characterImg?loadImgBlob(s.characterImg,TIMEOUTS.imageScene):null]);
        s.bg=bg;if(s.bgPrompt&&!bg&&!s._forceDrawn)bgRejected++;
        s.ch=s._forceDrawn?null:(ch||s._designedMain||null);
        if(s.ch&&!s.ch._rig)s.ch._rig=autoRig({name:s.character||'রফিক',
          analysis:analyzeImageElement(s.ch)});
        s.listenerImg=s._forceDrawn?null:(s._designedListener||null);
        if(Array.isArray(s.characters))
          s.charImgs=await Promise.all(s.characters.map(async c=>{
            if(s._forceDrawn)return null;
            const saved=findCharacter(c.name);
            const src=c.img||saved?.img;
            if(!src)return null;
            const im=await loadImgBlob(src,TIMEOUTS.imageScene);
            if(im){im._rig=saved?.rig||autoRig({name:c.name});
              im._character=saved||null;
              await preloadRigParts(im._rig);
              if(saved)touchCharacter(saved.id)}
            return im;
          }));
      }));
      let buffers=[];
      if(actx&&voiceover){
        onProgress?.(`🎙 ভয়েস তৈরি হচ্ছে… (দৃশ্য ${b+1}–${b+batch.length}/${list.length})`);
        buffers=await mapLimit(batch,3,async s=>{
          signal?.throwIfCancelled?.();
          const parts=[];
          if(s.narration)parts.push([s.narration,preset]);
          if(s.dialogue&&s.dialogue!==s.narration)
            parts.push([s.dialogue,VOICE_PRESETS.find(v=>v.id===s.voiceId)||voiceForSpeaker(s.speaker||s.character,preset)]);
          if(!parts.length)parts.push([s.text||s.title,preset]);
          return withTimeout(async()=>{
            const out=[];
            for(const [t,pr] of parts){
              const buf=await voiceBuffer(actx,t,pr,TIMEOUTS.voiceScene);
              if(buf)out.push(buf);
            }
            return out;
          },TIMEOUTS.voiceScene,{fallback:[],signal,label:'দৃশ্যের ভয়েস'});
        });
      }
      if(!started){
        // First frame drawn + poster captured BEFORE recording starts,
        // so the player never shows a black/blank placeholder.
        drawSceneFrame(ctx,W,H,batch[0],0,0.4,captions);
        poster=capturePoster(canvas,()=>drawSceneFrame(ctx,W,H,batch[0],0,0.4,captions,true));
        await raf();await new Promise(r=>setTimeout(r,120));
        rec.start(250);started=true;recordStartedAt=performance.now();
        stopMusic=startMusic(actx,dest,{id:music,volume:musicVolume});
      }
      for(let j=0;j<batch.length;j++){
        const s=batch[j],i=b+j;
        const stopSfx=startSfx(actx,dest,s.sfx||'none',s.seconds);
        if(actx&&buffers[j]?.length){
          const vdur=buffers[j].reduce((a,x)=>a+x.duration,0);
          const rate=Math.min(1.35,Math.max(1,vdur/Math.max(1,s.seconds-0.4)));
          let at=actx.currentTime;
          for(const buf of buffers[j]){const src=actx.createBufferSource();
            src.buffer=buf;src.playbackRate.value=rate;src.connect(dest);
            src.start(at);at+=buf.duration/rate;}
        }
        if(rec.state==='inactive')
          throw new Error('রেকর্ডিং মাঝপথে বন্ধ হয়ে গেছে — আবার চেষ্টা করুন, স্ক্রিন অন রাখুন');
        const t0=performance.now();
        let sampledSecond=-1;
        for(;;){
          if(signal?.cancelled){try{rec.stop()}catch{} signal.throwIfCancelled();}
          const t=(performance.now()-t0)/1000;
          if(t>=s.seconds)break;
          drawSceneFrame(ctx,W,H,s,i,t,captions);
          // one QA frame per second of this scene (mid-second frame)
          const secInScene=Math.floor(t);
          if(secInScene!==sampledSecond&&t-secInScene>=0.45){
            sampledSecond=secInScene;
            sampleFrame(Math.round(elapsed)+secInScene+1,i);
            onProgress?.('🔍 ফ্রেম QA: '+bnNum(frameSamples.length)+'/'+
              bnNum(Math.round(total))+' সেকেন্ড যাচাই হয়েছে…');
          }
          if(Math.floor(t*2)!==Math.floor((t-0.02)*2))
            onProgress?.(`🎬 ভিডিও রেন্ডার হচ্ছে… ${Math.min(99,Math.round((elapsed+t)/total*100))}% (দৃশ্য ${i+1}/${list.length}, মোট ${Math.round(total)} সেকেন্ড, স্ক্রিন অন রাখুন)`);
          await raf();
        }
        // never skip a second: sample any second the loop jumped over
        for(let k=sampledSecond+1;k<Math.round(s.seconds);k++){
          drawSceneFrame(ctx,W,H,s,i,k+0.5,captions);
          sampleFrame(Math.round(elapsed)+k+1,i);
        }
        elapsed+=s.seconds;scenesRendered++;stopSfx();
      }
      for(const s of batch){s.bg=null;s.ch=null;s.charImgs=null} // free batch memory
    }
  }catch(e){
    stopMusic();
    if(started&&rec.state!=='inactive'){try{rec.stop()}catch{}}
    actx?.close().catch(()=>{});
    throw e;
  }
  await new Promise(r=>setTimeout(r,180)); // flush last frame
  stopMusic();rec.stop();
  const blob=validateVideoBlob(await done);
  actx?.close().catch(()=>{});
  // Measure the REAL duration; never claim the planned duration blindly.
  const wallSeconds=recordStartedAt?(performance.now()-recordStartedAt)/1000:total;
  const measured=await measureVideoDuration(blob);
  const actualSeconds=Math.round(measured>0?measured:wallSeconds);
  if(scenesRendered<list.length)
    throw new Error('সব দৃশ্য রেন্ডার হয়নি ('+scenesRendered+'/'+list.length+') — আবার চেষ্টা করুন');
  const frameQa=summarizeFrameQa(frameSamples,Math.round(total));
  const qa=qaVideo({targetSeconds,actualSeconds,scenesRendered,
    sceneCount:list.length,bgRejected,characterSource,frameQa});
  onProgress?.(qa.report_bn);
  return {url:URL.createObjectURL(blob),blob,poster,mime,ext,
    fileName:videoFileName(mime),seconds:actualSeconds,
    actualSeconds,plannedSeconds:Math.round(total),
    scenesRendered,sceneCount:list.length,qa,frameQa,perSecondPlan:plan,characterSource,bgRejected,
    durationOk:!targetSeconds||actualSeconds>=targetSeconds*0.95};
}
// Long videos: LLM may return fewer scenes than minutes*6. Expand with
// varied continuation scenes (locations/actions rotate, story beats from
// the returned scenes) so duration is exactly as asked. Intro first,
// moral ending last.
export function expandScenes(scenes,count){
  const base=(scenes||[]).filter(Boolean);
  if(!base.length||base.length>=count)return base.slice(0,count);
  const beats=['পরের দিন সকালে পরিবারের সবাই মিলে কাজে হাত লাগাল, আর গ্রামের মানুষ অবাক হয়ে দেখল।',
    'পুকুর ঘাটে গিয়ে তারা মনের কথা খুলে বলল, ভুল বোঝাবুঝি ধীরে ধীরে কমতে লাগল।',
    'রান্নাঘরে সবাই মিলে খেতে বসে হাসল, ছোট্ট সুখেই মন ভরে উঠল।',
    'মাঠের পথে হাঁটতে হাঁটতে তারা ঠিক করল, আর কখনো রাগ করে কথা বলবে না।',
    'বাজার থেকে ফিরে প্রতিবেশীকে সাহায্য করল, সবাই তাদের ভালো মনের প্রশংসা করল।',
    'বাঁশঝাড়ের ছায়ায় বসে দাদু বললেন, ধৈর্য আর ভালোবাসাই সংসারের আসল সম্পদ।'];
  const lines=['আমরা সবাই মিলে থাকলেই সংসারে শান্তি আসবে।','রাগ করে নয়, ভালোবেসে কথা বলতে হয়।',
    'আল্লাহর রহমতে আমাদের দিন ভালো যাবে, ইনশাআল্লাহ।','তুমি পাশে থাকলে কোনো কষ্টই বড় মনে হয় না।',
    'গ্রামের মানুষের ভালোবাসাই আমাদের শক্তি।','আজ থেকে আমরা একে অপরকে বুঝে চলব।'];
  const out=[...base];
  let i=0;
  while(out.length<count-1){
    const src=base[i%base.length];
    out.splice(out.length-1,0,{...src,
      title:'',narration:beats[i%beats.length],dialogue:lines[i%lines.length],
      text:beats[i%beats.length],
      location:VILLAGE_STYLE.locations[i%VILLAGE_STYLE.locations.length].name_bn,
      bgPrompt:villageBgPrompt({location:VILLAGE_STYLE.locations[i%VILLAGE_STYLE.locations.length].name_bn},i),
      action:['হাঁটে','কথা বলে','বসে','রান্না করে','হাত নাড়ে','মুখ ঘোরায়','মাটি খোঁড়ে','দাঁড়িয়ে থাকে'][i%8],seconds:10});
    i++;
  }
  out.push(base[base.length-1]);
  return out.slice(0,count).map(sc=>({...sc,seconds:10}));
}
export function scenesFromText(text,count=sceneCountForRequest(text)){
  const clean=String(text||'').replace(/ভিডিও\s*(বানাও|তৈরি করো|তৈরি|বানিয়ে দাও|দাও)|কার্টুন\s*ভিডিও/gi,' ').replace(/^[:：\s]+/,'').trim();
  const parts=correctBengali(clean).split(/(?<=[।.!?\n])\s*/).map(s=>s.trim()).filter(s=>s.length>2).slice(0,count);
  const chars=CHARACTERS.map(c=>c.name);
  const scenes=(parts.length?parts:[clean||'গ্রামের এক পরিবারের ছোট্ট গল্প']).map((p,i)=>({
    title:i===0?'🏡 বাংলা গ্রাম কার্টুন গল্প':'',text:p,
    narration:i===0?p:'',dialogue:i===0?'':p,
    character:chars[i%2],speaker:chars[i%2],listener:chars[(i+1)%2],
    action:i%2?'হাঁটে':'কথা বলে',hue:110+i*14,seconds:10}));
  return applyVillageStyle(scenes,text);
}
export const isVideoMakeRequest=q=>/ভিডিও(টা)?\s*(বানাও|তৈরি|বানিয়ে|দাও|চাই)|কার্টুন\s*(ভিডিও|গল্প)|গ্রাম.*গল্প.*ভিডিও|video\s*(make|create)/i.test(q||'');
export const isRecreateRequest=q=>/আবার\s*বানাও|একই\s*রকম.*বানাও|পুনরায়\s*বানাও|recreate|remake/i.test(q||'');
export const isEditRequest=q=>/ভিডিও.*(এডিট|কাট|ট্রিম)|এডিট\s*কর|ট্রিম|trim|সাবটাইটেল\s*বসাও|subtitle|স্পিড\s*(বাড়াও|কমাও|কর)|speed|শব্দ\s*বন্ধ|mute|9:16|16:9|1:1|খাড়া\s*কর/i.test(q||'');
export function parseEdit(q,duration=0){
  const s=String(q||'');const bn=n=>Number(String(n).replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)));
  let start=0,end=duration||0;
  const range=s.match(/(\d+|[০-৯]+)\s*(?:সেকেন্ড)?\s*(?:থেকে|-|–)\s*(\d+|[০-৯]+)/);
  const first=s.match(/প্রথম\s*(\d+|[০-৯]+)\s*সেকেন্ড/);
  const last=s.match(/শেষ\s*(\d+|[০-৯]+)\s*সেকেন্ড/);
  if(range){start=bn(range[1]);end=bn(range[2])}
  else if(first){start=0;end=bn(first[1])}
  else if(last&&duration){start=Math.max(0,duration-bn(last[1]));end=duration}
  const speedM=s.match(/(\d+(?:\.\d+)?)\s*(?:x|গুণ)/i);
  const speed=speedM?Math.min(4,Math.max(0.25,Number(speedM[1])))
    :/দ্রুত|fast/i.test(s)?1.5:/ধীর|slow/i.test(s)?0.6:1;
  const aspect=/9:16|খাড়া|vertical|reels|শর্টস/i.test(s)?'9:16'
    :/1:1|বর্গ|square/i.test(s)?'1:1':'16:9';
  const quoted=s.match(/[“"']([^“"']{2,})[”"']/);
  const afterColon=s.split(/[:：]/).slice(1).join(':').trim();
  const text=quoted?quoted[1]:(afterColon.length>1?afterColon:'');
  return {start,end:duration?Math.min(end||duration,duration):end,speed,aspect,
    mute:/শব্দ\s*বন্ধ|mute|নিঃশব্দ/i.test(s),
    subtitle:/সাবটাইটেল|subtitle|লেখা\s*বসাও/i.test(s)?text:'',
    title:/শিরোনাম|title|নাম\s*লেখ/i.test(s)?text:''};
}
// Edit an uploaded video file client-side; returns {url,blob,seconds}
export async function editVideoFile(file,edit,{onProgress,signal}={}){
  signal?.throwIfCancelled?.();
  const url=URL.createObjectURL(file);
  const v=document.createElement('video');
  v.playsInline=true;v.crossOrigin='anonymous';v.src=url;
  await new Promise((res,rej)=>{v.onloadedmetadata=res;v.onerror=()=>rej(new Error('ভিডিও পড়া যায়নি'));setTimeout(()=>rej(new Error('ভিডিও পড়তে দেরি হচ্ছে')),20000)});
  let dur=v.duration||0;
  if(!isFinite(dur)){v.currentTime=1e7;await new Promise(r=>{v.ondurationchange=r;setTimeout(r,3000)});dur=isFinite(v.duration)?v.duration:60;v.currentTime=0;}
  const start=Math.min(edit.start||0,Math.max(0,dur-0.5));
  const end=edit.end&&edit.end>start?Math.min(edit.end,dur):dur;
  const [W,H]=edit.aspect==='9:16'?[480,854]:edit.aspect==='1:1'?[640,640]:[854,480];
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  v.currentTime=start;
  await new Promise(r=>{v.onseeked=r;setTimeout(r,2000)});
  v.playbackRate=edit.speed||1; v.muted=!!edit.mute;
  let audioStream=null;
  if(!edit.mute){try{const cs=v.captureStream?v.captureStream():v.mozCaptureStream?.();
    if(cs)audioStream=cs}catch{}}
  const {rec,done,mime,ext}=recorderFor(canvas,audioStream);
  // first frame + poster before recording (never black placeholder)
  const drawEditFrame=()=>{
    const sc=Math.max(W/(v.videoWidth||W),H/(v.videoHeight||H));
    ctx.fillStyle='#87ceeb';ctx.fillRect(0,0,W,H);
    if(v.videoWidth)ctx.drawImage(v,(W-v.videoWidth*sc)/2,(H-v.videoHeight*sc)/2,v.videoWidth*sc,v.videoHeight*sc);
    if(edit.title){ctx.font=`bold ${Math.round(H*0.05)}px system-ui,'Noto Sans Bengali',sans-serif`;
      ctx.textAlign='center';ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillRect(0,H*0.03,W,H*0.095);
      ctx.fillStyle='#fff';ctx.fillText(correctTitle(edit.title).slice(0,60),W/2,H*0.095);}
    subtitle(ctx,W,H,correctBengali(edit.subtitle||''));
  };
  drawEditFrame();
  const poster=capturePoster(canvas,drawEditFrame);
  await raf();await new Promise(r=>setTimeout(r,120));
  rec.start(250);
  try{await v.play()}catch{try{rec.stop()}catch{} URL.revokeObjectURL(url);throw new Error('ভিডিও চালানো যায়নি — আবার চেষ্টা করুন')}
  const t0=performance.now(),span=(end-start)/(edit.speed||1);
  for(;;){
    if(signal?.cancelled){v.pause();try{rec.stop()}catch{}
      URL.revokeObjectURL(url);signal.throwIfCancelled();}
    const t=(performance.now()-t0)/1000;
    if(v.currentTime>=end||v.ended||t>span+3)break;
    drawEditFrame();
    if(Math.floor(t*4)!==Math.floor((t-0.02)*4))onProgress?.(`✂️ ভিডিও এডিট হচ্ছে… ${Math.min(99,Math.round(t/span*100))}% (স্ক্রিন অন রাখুন)`);
    await raf();
  }
  v.pause();await new Promise(r=>setTimeout(r,180));rec.stop();
  const blob=validateVideoBlob(await done);URL.revokeObjectURL(url);
  return {url:URL.createObjectURL(blob),blob,poster,mime,ext,
    fileName:videoFileName(mime),seconds:Math.round(span)};
}
export function parseStoryboard(text,fallbackScenes,count=6){
  try{
    const m=String(text).match(/\[[\s\S]*\]/); if(!m)throw 0;
    const arr=JSON.parse(m[0]);
    const scenes=arr.filter(x=>x&&(x.dialogue||x.text||x.description||x.narration)).slice(0,count).map((x,i)=>({
      title:correctTitle(x.title||''),text:correctBengali(x.description||x.text||x.dialogue||x.narration||''),
      narration:correctBengali(x.narration||''),dialogue:correctBengali(x.dialogue||x.text||''),
      location:String(x.location||''),speaker:String(x.speaker||x.character||''),
      character:String(x.character||CHARACTERS[i%10].name),
      action:String(x.action||'কথা বলে'),hue:110+i*14,seconds:10,
      beats:Array.isArray(x.beats)?x.beats:undefined}));
    if(scenes.length)return applyVillageStyle(scenes);
  }catch{}
  return fallbackScenes;
}

// ---------- character / background candidates (user picks) ----------
export const MUSLIM_RULE=VILLAGE_STYLE.character_en;
export function characterCandidates(description,count=4){
  const desc=String(description||'').trim()||'Bengali village family member';
  const looks=['warm smiling village look, colourful panjabi or hijab outfit',
    'gentle kind expression, simple village clothes, holding a basket',
    'cheerful storybook look, bright modest village outfit',
    'soft flat cartoon look, everyday Bengali village clothes'];
  return Array.from({length:Math.min(8,Math.max(2,count))},(_,i)=>({
    no:i+1,kind:'character',style:VILLAGE_STYLE.id,
    prompt:`${desc}, ${MUSLIM_RULE}, ${looks[i%looks.length]}, original changed character, variation ${i+1}`,
    url:imageUrl(`${desc}, ${MUSLIM_RULE}, ${looks[i%looks.length]}, original changed character, variation ${i+1}`,512,683),
  }));
}
export function backgroundCandidates(description,count=4){
  const desc=String(description||'').trim();
  const generic=!desc||/গ্রাম|village|বাংলাদেশ|bangladesh/i.test(desc);
  return Array.from({length:Math.min(8,Math.max(2,count))},(_,i)=>{
    const loc=VILLAGE_STYLE.locations[i%VILLAGE_STYLE.locations.length];
    const what=generic?loc.en:desc+', '+loc.en;
    const prompt=`${what}, ${VILLAGE_STYLE.background_en}, original changed background, variation ${i+1}`;
    return {no:i+1,kind:'background',style:VILLAGE_STYLE.id,
      name_bn:loc.name_bn,prompt,url:imageUrl(prompt,854,480)};
  });
}
export const isCharacterRequest=q=>/ক্যারেক্টার\s*(বানাও|তৈরি|দাও|বাছাই|পছন্দ)|character\s*(make|create|propose)/i.test(q||'');
export const isBackgroundRequest=q=>/ব্যাকগ্রাউন্ড\s*(বানাও|তৈরি|দাও|বাছাই)|background\s*(make|create|propose)/i.test(q||'');
