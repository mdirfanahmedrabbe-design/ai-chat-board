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
import {correctBengali,correctTitle} from './spell.js';
import {TIMEOUTS,withTimeout,mapLimit,isCancelled,sceneCountForRequest} from './pipeline.js';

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
  character_en:'original 2D cartoon Bengali village character, Muslim, women wearing hijab with face and hands visible, no flower on head, men wearing panjabi and topi cap, modest colourful village clothes, full body, plain white background',
  background_en:'original 2D cartoon rural Bangladesh village background, tin-roof house and courtyard, pond, green paddy field, kitchen, village market, river, bamboo grove, bright warm daylight, flat colourful animation, no people',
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
    +'প্রতিটা দৃশ্য: {"title":"","location":"গ্রামের বাড়ি ও উঠান/পুকুর ঘাট/ধানক্ষেত/রান্নাঘর/বাজার/নদী পাড় থেকে একটা","description":"দৃশ্যে কী হচ্ছে","narration":"উষ্ণ মেয়ের ভয়েসওভারে বলার বাংলা লাইন","dialogue":"চরিত্রের বাংলা সংলাপ","character":"রফিক/টুনটুনি/সুমি/হাসান/ইমরান/আবদুল/দাদু/সাকিব/বিলাল/ওমর","speaker":"কে বলছে (বউ/মা/স্বামী/বাবা/দাদু/বাচ্চা)","action":"হাঁটে/কথা বলে/বসে/রান্না করে"}। সর্বোচ্চ 6 দৃশ্য। শুধু JSON তালিকা।\n\nলেখা: '+q;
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
  if(!r.ok||!(type.includes('audio')||type.includes('octet-stream')))throw new Error('TTS '+r.status);
  const buf=await r.arrayBuffer();
  if(buf.byteLength<1000)throw new Error('TTS খালি');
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
  throw new Error('ভয়েস সেবা এখন ব্যস্ত — ১ মিনিট পরে আবার চেষ্টা করুন');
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

// ---------- canvas video rendering ----------
const loadImg=(src,timeoutMs=TIMEOUTS.imageScene)=>new Promise(res=>{
  const im=new Image();im.crossOrigin='anonymous';let done=false;
  const finish=v=>{if(!done){done=true;clearTimeout(timer);res(v)}};
  const timer=setTimeout(()=>finish(null),timeoutMs); // slow image gen -> drawn fallback
  im.onload=()=>finish(im);im.onerror=()=>finish(null);im.src=src;});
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
function drawBackground(ctx,W,H,scene,img,t){
  if(img){ // camera pan + slow zoom (parallax feel)
    const s=Math.max(W/img.width,H/img.height)*(1.12+t*0.08);
    ctx.drawImage(img,(W-img.width*s)/2+(t-0.5)*W*0.06,(H-img.height*s)/2,img.width*s,img.height*s);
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
  ctx.restore();
}
function recorderFor(canvas,audioStream){
  const stream=canvas.captureStream(24);
  if(audioStream)for(const tr of audioStream.getAudioTracks())stream.addTrack(tr);
  const mime=['video/webm;codecs=vp8,opus','video/webm','video/mp4']
    .find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));
  if(!mime)throw new Error('এই ফোনে ভিডিও রেকর্ড সাপোর্ট নেই (MediaRecorder)');
  const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1400000});
  const parts=[];rec.ondataavailable=e=>e.data.size&&parts.push(e.data);
  const done=new Promise((res,rej)=>{rec.onstop=()=>res(new Blob(parts,{type:mime.split(';')[0]}));rec.onerror=e=>rej(new Error('ভিডিও রেকর্ডে সমস্যা হয়েছে'))});
  return {rec,done};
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
export function drawPuppet(ctx,{name,x,ground,h,t,action='talk',talking=false,flip=false}){
  const kind=puppetKind(name);
  const [main,accent]=PUPPET_COLORS[name]||['#2e7d5b','#f4c542'];
  const skin='#f2c79b',dark='#263238';
  const act=actionKind(action);
  const moving=act==='walk'||act==='run';
  const speed=act==='run'?11:7;
  const swing=moving?Math.sin(t*speed)*0.65:Math.sin(t*2)*0.06;
  const bob=moving?Math.abs(Math.sin(t*speed))*h*0.025:Math.sin(t*2.2)*h*0.008;
  const sit=act==='sit';
  const hipY=ground-h*(sit?0.34:0.46)-bob;
  const shoulderY=ground-h*(sit?0.62:0.72)-bob;
  const headR=h*0.13;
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
  ctx.fillStyle=main;ctx.beginPath();
  ctx.moveTo(x-h*0.15,shoulderY);ctx.lineTo(x+h*0.15,shoulderY);
  ctx.lineTo(x+h*(kind==='female'?0.24:0.19),hipY+h*0.05);
  ctx.lineTo(x-h*(kind==='female'?0.24:0.19),hipY+h*0.05);ctx.closePath();ctx.fill();
  ctx.fillStyle=accent;ctx.fillRect(x-h*0.025,shoulderY,h*0.05,hipY-shoulderY);
  // arms (separate): walk swing / wave / eat / talk gesture
  const armLen=h*0.34,armW=h*0.06;
  let aL=moving?-swing:Math.sin(t*2.4)*0.12+0.15;
  let aR=moving?swing:-Math.sin(t*2.4)*0.12-0.15;
  if(act==='wave')aR=2.6+Math.sin(t*9)*0.45;
  if(act==='eat')aR=2.15+Math.sin(t*3.2)*0.35;
  if(talking&&act==='talk'){aR=-0.7+Math.sin(t*6)*0.35;aL=0.55+Math.cos(t*6)*0.3}
  const handL=limb(ctx,x-h*0.14,shoulderY+h*0.03,armLen,aL,armW,main);
  const handR=limb(ctx,x+h*0.14,shoulderY+h*0.03,armLen,aR,armW,main);
  ctx.fillStyle=skin;
  for(const hd of [handL,handR]){ctx.beginPath();ctx.arc(hd[0],hd[1],h*0.04,0,7);ctx.fill()}
  // head (separate, bob + tilt)
  ctx.save();ctx.translate(x,headY);ctx.rotate(Math.sin(t*(talking?4:1.8))*0.05);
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
  const blink=(t%3.4)>3.22;
  ctx.fillStyle=dark;
  for(const ex of [-0.36,0.36]){
    if(blink)ctx.fillRect(headR*ex-headR*0.11,-headR*0.05,headR*0.22,headR*0.045);
    else{ctx.beginPath();ctx.arc(headR*ex,-headR*0.08,headR*0.1,0,7);ctx.fill()}
  }
  // mouth: opens/closes while talking (lip movement)
  const open=talking?Math.abs(Math.sin(t*11))*headR*0.34+headR*0.05:headR*0.05;
  ctx.fillStyle='#8d3b3b';ctx.beginPath();
  ctx.ellipse(0,headR*0.42,headR*0.3,open,0,0,7);ctx.fill();
  ctx.restore();
  ctx.restore();
}

// scenes: [{title,text/dialogue,character(name),action,hue,bgPrompt,seconds}]
export async function renderScenesVideo(scenes,{aspect='16:9',voiceover=true,preset=VOICE_PRESETS[0],captions=false,onProgress,signal,maxScenes=6}={}){
  signal?.throwIfCancelled?.();
  const [W,H]=aspect==='9:16'?[480,854]:aspect==='1:1'?[640,640]:[854,480];
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  const list=(scenes||[]).filter(s=>s&&(s.text||s.dialogue||s.title)).slice(0,maxScenes);
  if(!list.length)throw new Error('ভিডিওর দৃশ্য নেই');
  // preload backgrounds + characters + voice
  onProgress?.('🖼 ব্যাকগ্রাউন্ড ছবি তৈরি হচ্ছে… (প্রতি দৃশ্য সর্বোচ্চ ২০ সেকেন্ড, না হলে আঁকা ব্যাকগ্রাউন্ড)');
  let imgDone=0;
  const prepared=await Promise.all(list.map(async s=>{
    signal?.throwIfCancelled?.();
    const [bg,ch]=await Promise.all([
      s.bgImg?loadImg(s.bgImg,TIMEOUTS.imageScene)
        :s.bgPrompt?loadImg(imageUrl(s.bgPrompt,W,H),TIMEOUTS.imageScene):null,
      s.characterImg?loadImg(s.characterImg,TIMEOUTS.imageScene):null]);
    imgDone++;onProgress?.(`🖼 ব্যাকগ্রাউন্ড তৈরি… (${imgDone}/${list.length} দৃশ্য)`);
    return {...s,title:correctTitle(s.title||''),text:correctBengali(s.text||''),narration:correctBengali(s.narration||''),dialogue:correctBengali(s.dialogue||''),bg,ch,seconds:Math.min(12,Math.max(3,s.seconds||(s.narration&&s.dialogue?6:4.5)))};
  }));
  let actx=null,dest=null,buffers=[];
  if(voiceover){
    try{actx=new (window.AudioContext||window.webkitAudioContext)();await actx.resume().catch(()=>{});
      dest=actx.createMediaStreamDestination();
      onProgress?.('🎙 ভয়েস তৈরি হচ্ছে… (প্রতি দৃশ্য সর্বোচ্চ ১৫ সেকেন্ড, না হলে ভয়েস ছাড়াই ভিডিও হবে)');
      let voiceDone=0;
      buffers=await mapLimit(prepared,3,async s=>{
        signal?.throwIfCancelled?.();
        const parts=[];
        if(s.narration)parts.push([s.narration,preset]);
        if(s.dialogue&&s.dialogue!==s.narration)parts.push([s.dialogue,voiceForSpeaker(s.speaker||s.character,preset)]);
        if(!parts.length)parts.push([s.text||s.title,preset]);
        // whole scene (narration+dialogue together) hard-capped at 15s
        const bufs=await withTimeout(async()=>{
          const out=[];
          for(const [t,p] of parts){
            const b=await voiceBuffer(actx,t,p,TIMEOUTS.voiceScene);
            if(b)out.push(b);
          }
          return out;
        },TIMEOUTS.voiceScene,{fallback:[],signal,label:'দৃশ্যের ভয়েস'});
        const vdur=bufs.reduce((a,b)=>a+b.duration,0);
        if(vdur)s.seconds=Math.min(20,Math.max(s.seconds,vdur+0.4));
        voiceDone++;onProgress?.(`🎙 ভয়েস তৈরি… (${voiceDone}/${prepared.length} দৃশ্য)`);
        return bufs;
      });
    }catch{actx=null}
  }
  const {rec,done}=recorderFor(canvas,dest?.stream);
  rec.start(250);
  const total=prepared.reduce((a,s)=>a+s.seconds,0);let elapsed=0;
  for(let i=0;i<prepared.length;i++){
    const s=prepared[i];
    if(actx&&buffers[i]?.length){let at=actx.currentTime;
      for(const b of buffers[i]){const src=actx.createBufferSource();src.buffer=b;
        src.connect(dest);src.start(at);at+=b.duration;}}
    const t0=performance.now();
    for(;;){
      if(signal?.cancelled){try{rec.stop()}catch{} actx?.close().catch(()=>{});
        signal.throwIfCancelled();}
      const t=(performance.now()-t0)/1000;
      if(t>=s.seconds||t>s.seconds+2)break; // hard cap per scene
      const p=t/s.seconds;
      drawBackground(ctx,W,H,s,s.bg,p);
      {
        // Animated puppets: speaker + listener, both moving (v3.8).
        const names=[s.character||'রফিক',s.listener||CHARACTERS[(i+3)%10].name];
        const act=actionKind(s.action);
        const moving=act==='walk'||act==='run';
        const talking=!!(s.dialogue||s.narration||s.text);
        const cx=moving?W*(0.18+0.42*p):W*0.38;
        if(s.characterImg&&s.ch){ // chosen candidate image: segmented head/body movement
          const chH=H*0.6,chW=chH*s.ch.width/s.ch.height;
          const bob=Math.abs(Math.sin(t*(moving?7:3)))*H*0.018;
          const gy=H*0.94;
          ctx.drawImage(s.ch,0,s.ch.height*0.34,s.ch.width,s.ch.height*0.66,cx-chW/2,gy-chH*0.66-bob*0.4,chW,chH*0.66);
          ctx.save();ctx.translate(cx,gy-chH-bob);ctx.rotate(Math.sin(t*4)*0.04);
          ctx.drawImage(s.ch,0,0,s.ch.width,s.ch.height*0.36,-chW/2,0,chW,chH*0.36);ctx.restore();
          if(talking){ctx.fillStyle='#8d3b3b';ctx.beginPath();
            ctx.ellipse(cx,gy-chH*0.82-bob,H*0.016,Math.abs(Math.sin(t*11))*H*0.02+3,0,0,7);ctx.fill()}
        }else{
          drawPuppet(ctx,{name:names[0],x:cx,ground:H*0.94,h:H*0.62,t,
            action:s.action,talking});
        }
        // listener reacts: nod / wave back, mouth moves when it's their turn implied
        drawPuppet(ctx,{name:names[1],x:W*0.68,ground:H*0.94,h:H*0.58,t:t+0.7,
          action:act==='wave'?'হাত নাড়ে':'কথা বলে',talking:false,flip:true});
        if(captions&&s.dialogue){ // speech bubble only when captions asked
          ctx.font=`${Math.round(H*0.04)}px system-ui,'Noto Sans Bengali',sans-serif`;
          const bw=Math.min(W*0.52,ctx.measureText(s.dialogue).width+40);
          const bx=Math.min(W-bw-14,cx+W*0.08),by=H*0.1;
          ctx.fillStyle='rgba(255,255,255,.95)';
          ctx.beginPath();if(ctx.roundRect)ctx.roundRect(bx,by,bw,H*0.17,16);else ctx.rect(bx,by,bw,H*0.17);ctx.fill();
          ctx.fillStyle='#16324a';ctx.textAlign='center';
          wrap(ctx,s.dialogue,bx+bw/2,by+H*0.055,bw-24,H*0.05,2);
        }
      }
      if(captions&&s.title){ctx.font=`bold ${Math.round(H*0.055)}px system-ui,'Noto Sans Bengali',sans-serif`;
        ctx.textAlign='center';ctx.fillStyle='rgba(0,0,0,.45)';
        ctx.fillRect(0,H*0.03,W,H*0.1);ctx.fillStyle='#fff';
        ctx.fillText(String(s.title).slice(0,60),W/2,H*0.105);}
      if(captions)subtitle(ctx,W,H,s.dialogue||s.narration||s.text); // no captions by default (user order)
      if(Math.floor(t*4)!==Math.floor((t-0.02)*4))onProgress?.(`🎬 ভিডিও রেন্ডার হচ্ছে… ${Math.min(99,Math.round((elapsed+t)/total*100))}% (দৃশ্য ${i+1}/${prepared.length}, স্ক্রিন অন রাখুন)`);
      await raf();
    }
    elapsed+=s.seconds;
  }
  rec.stop(); const blob=await done;
  actx?.close().catch(()=>{});
  return {url:URL.createObjectURL(blob),blob,seconds:Math.round(total)};
}
export function scenesFromText(text,count=sceneCountForRequest(text)){
  const clean=String(text||'').replace(/ভিডিও\s*(বানাও|তৈরি করো|তৈরি|বানিয়ে দাও|দাও)|কার্টুন\s*ভিডিও/gi,' ').replace(/^[:：\s]+/,'').trim();
  const parts=correctBengali(clean).split(/(?<=[।.!?\n])\s*/).map(s=>s.trim()).filter(s=>s.length>2).slice(0,count);
  const chars=CHARACTERS.map(c=>c.name);
  const scenes=(parts.length?parts:[clean||'গ্রামের এক পরিবারের ছোট্ট গল্প']).map((p,i)=>({
    title:i===0?'🏡 বাংলা গ্রাম কার্টুন গল্প':'',text:p,
    narration:i===0?p:'',dialogue:i===0?'':p,
    character:chars[i%2],speaker:chars[i%2],listener:chars[(i+1)%2],
    action:i%2?'হাঁটে':'কথা বলে',hue:110+i*14,seconds:5.5}));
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
  const {rec,done}=recorderFor(canvas,audioStream);
  rec.start(250);
  try{await v.play()}catch{try{rec.stop()}catch{} URL.revokeObjectURL(url);throw new Error('ভিডিও চালানো যায়নি — আবার চেষ্টা করুন')}
  const t0=performance.now(),span=(end-start)/(edit.speed||1);
  for(;;){
    if(signal?.cancelled){v.pause();try{rec.stop()}catch{}
      URL.revokeObjectURL(url);signal.throwIfCancelled();}
    const t=(performance.now()-t0)/1000;
    if(v.currentTime>=end||v.ended||t>span+3)break;
    // cover-fit draw
    const s=Math.max(W/v.videoWidth,H/v.videoHeight);
    ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
    ctx.drawImage(v,(W-v.videoWidth*s)/2,(H-v.videoHeight*s)/2,v.videoWidth*s,v.videoHeight*s);
    if(edit.title){ctx.font=`bold ${Math.round(H*0.05)}px system-ui,'Noto Sans Bengali',sans-serif`;
      ctx.textAlign='center';ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillRect(0,H*0.03,W,H*0.095);
      ctx.fillStyle='#fff';ctx.fillText(correctTitle(edit.title).slice(0,60),W/2,H*0.095);}
    subtitle(ctx,W,H,correctBengali(edit.subtitle||''));
    if(Math.floor(t*4)!==Math.floor((t-0.02)*4))onProgress?.(`✂️ ভিডিও এডিট হচ্ছে… ${Math.min(99,Math.round(t/span*100))}% (স্ক্রিন অন রাখুন)`);
    await raf();
  }
  v.pause();rec.stop();
  const blob=await done;URL.revokeObjectURL(url);
  return {url:URL.createObjectURL(blob),blob,seconds:Math.round(span)};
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
      action:String(x.action||'কথা বলে'),hue:110+i*14,seconds:5.5}));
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
