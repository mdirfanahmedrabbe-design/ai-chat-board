// Cartoon Studio project model (v4.0): pure logic, testable in node.
// Project = scenes with background, characters (position/size/flip),
// action, dialogue/narration, voice, music, sfx, transition, camera.
// Saved local (localStorage) + cloud memory payload (studioProjects).
import {CHARACTERS,VILLAGE_STYLE,villageBgPrompt,VOICE_PRESETS,voiceForSpeaker} from './studio.js';

export const ACTIONS=[
  {id:'talk',label:'🗣 কথা বলে'},{id:'walk',label:'🚶 হাঁটে'},
  {id:'wave',label:'👋 হাত নাড়ে'},{id:'sit',label:'🪑 বসে'},
  {id:'eat',label:'🍽 খায়/রান্না'},{id:'run',label:'🏃 দৌড়ায়'},
  {id:'idle',label:'🧍 দাঁড়িয়ে থাকে'}];
export const TRANSITIONS=[
  {id:'none',label:'কোনোটা নয়'},{id:'fade',label:'🌫 ফেড'},
  {id:'slide',label:'➡ স্লাইড'},{id:'zoom',label:'🔍 জুম'}];
export const CAMERAS=[
  {id:'pan-zoom',label:'🎥 প্যান + জুম'},{id:'static',label:'📷 স্থির'},
  {id:'zoom-in',label:'🔎 জুম ইন'},{id:'zoom-out',label:'🔭 জুম আউট'},
  {id:'pan-left',label:'⬅ বামে প্যান'},{id:'pan-right',label:'➡ ডানে প্যান'}];
export const MUSIC=[
  {id:'none',label:'🔇 গান নেই'},
  {id:'gram-shokal',label:'🌅 গ্রামের সকাল (হালকা বাঁশি-ধাঁচ)'},
  {id:'golpo',label:'📖 গল্পের আবহ (নরম)'},
  {id:'anondo',label:'🎉 আনন্দের সুর'},
  {id:'abeg',label:'💧 আবেগের সুর'}];
export const SFX=[
  {id:'none',label:'🔇 শব্দ নেই'},{id:'birds',label:'🐦 পাখির ডাক'},
  {id:'rain',label:'🌧 বৃষ্টি'},{id:'river',label:'🌊 নদীর পানি'},
  {id:'wind',label:'🍃 বাতাস'},{id:'crickets',label:'🦗 ঝিঁঝিঁ পোকা'}];
export const BACKGROUNDS=VILLAGE_STYLE.locations.map((l,i)=>({
  id:l.id,name_bn:l.name_bn,en:l.en,hue:[95,200,110,35,45,195,130,55][i%8]}));
export const ASPECTS=[{id:'16:9',label:'16:9 (YouTube)'},
  {id:'9:16',label:'9:16 (Shorts/Reels)'},{id:'1:1',label:'1:1 (বর্গ)'}];

const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,Number(v)||0));

export function newScene(i=0,over={}){
  const bg=BACKGROUNDS[i%BACKGROUNDS.length];
  const c1=CHARACTERS[i%2],c2=CHARACTERS[(i+1)%2];
  return {id:uid(),title:'',location:bg.name_bn,bgId:bg.id,bgImg:'',bgPrompt:'',
    hue:bg.hue,seconds:10,action:'talk',transition:'fade',camera:'pan-zoom',
    narration:'',dialogue:'',sfx:'none',
    characters:[
      {name:c1.name,img:'',x:0.37,size:0.78,flip:false,action:'talk',
        voice:voiceForSpeaker(c1.name).id},
      {name:c2.name,img:'',x:0.67,size:0.72,flip:true,action:'idle',
        voice:voiceForSpeaker(c2.name).id}],
    ...over};
}
export function newProject(name='আমার কার্টুন গল্প'){
  const now=new Date().toISOString();
  return {id:uid(),name,createdAt:now,updatedAt:now,aspect:'16:9',
    music:'golpo',musicVolume:0.35,captions:false,targetMinutes:1,
    story:'',scenes:[newScene(0),newScene(1),newScene(2),
      newScene(3),newScene(4),newScene(5)]};
}
export function normalizeProject(p){
  if(!p||typeof p!=='object')return newProject();
  const base=newProject(p.name||'আমার কার্টুন গল্প');
  const scenes=(Array.isArray(p.scenes)&&p.scenes.length?p.scenes:base.scenes)
    .slice(0,120).map((s,i)=>{
      const d=newScene(i);
      const chars=(Array.isArray(s.characters)&&s.characters.length
        ?s.characters:d.characters).slice(0,4).map((c,j)=>({
          name:String(c.name||CHARACTERS[j%10].name),img:String(c.img||''),
          x:clamp(c.x??(j?0.67:0.37),0.05,0.95),
          size:clamp(c.size??0.75,0.3,1.05),flip:!!c.flip,
          action:ACTIONS.some(a=>a.id===c.action)?c.action:'talk',
          voice:VOICE_PRESETS.some(v=>v.id===c.voice)?c.voice:'gram-golpo'}));
      return {...d,...s,id:s.id||uid(),
        seconds:clamp(s.seconds??10,2,60),
        action:ACTIONS.some(a=>a.id===s.action)?s.action:'talk',
        transition:TRANSITIONS.some(t=>t.id===s.transition)?s.transition:'fade',
        camera:CAMERAS.some(c=>c.id===s.camera)?s.camera:'pan-zoom',
        sfx:SFX.some(x=>x.id===s.sfx)?s.sfx:'none',
        narration:String(s.narration||''),dialogue:String(s.dialogue||''),
        bgImg:String(s.bgImg||''),characters:chars};
    });
  return {...base,...p,id:p.id||uid(),scenes,
    aspect:ASPECTS.some(a=>a.id===p.aspect)?p.aspect:'16:9',
    music:MUSIC.some(m=>m.id===p.music)?p.music:'golpo',
    musicVolume:clamp(p.musicVolume??0.35,0,1),
    captions:!!p.captions,targetMinutes:clamp(p.targetMinutes??1,0.25,15),
    updatedAt:p.updatedAt||base.updatedAt};
}
export const totalSeconds=p=>(p?.scenes||[])
  .reduce((a,s)=>a+(Number(s.seconds)||10),0);
export const fmtDuration=sec=>{
  sec=Math.round(sec||0);
  return Math.floor(sec/60)+' মিনিট '+(sec%60)+' সেকেন্ড';};

// Fit project to exactly N minutes: expand scenes (rotate locations /
// actions, keep first+last) or trim, then set equal scene seconds.
export function applyMinutesTarget(project,minutes){
  const p=normalizeProject(project);
  const mins=clamp(minutes,0.25,15);
  const want=Math.max(2,Math.round(mins*6)); // ~10s per scene
  let scenes=[...p.scenes];
  if(scenes.length>want)scenes=scenes.slice(0,want);
  let i=0;
  while(scenes.length<want){
    const src=scenes[i%Math.max(1,p.scenes.length)]||newScene(i);
    const bg=BACKGROUNDS[(scenes.length)%BACKGROUNDS.length];
    const copy=JSON.parse(JSON.stringify(src));
    copy.id=uid();copy.bgId=bg.id;copy.location=bg.name_bn;copy.hue=bg.hue;
    copy.bgImg='';copy.bgPrompt='';
    copy.action=ACTIONS[(i+1)%ACTIONS.length].id;
    copy.characters=copy.characters.map((c,j)=>({...c,
      action:j===0?copy.action:'idle'}));
    scenes.splice(Math.max(1,scenes.length-1),0,copy);
    i++;
  }
  const per=(mins*60)/scenes.length;
  scenes=scenes.map(s=>({...s,seconds:Math.round(per*10)/10}));
  return {...p,scenes,targetMinutes:mins,updatedAt:new Date().toISOString()};
}

// Convert project -> renderScenesVideo scenes (studio.js engine).
export function projectToScenes(p){
  const proj=normalizeProject(p);
  return proj.scenes.map((s,i)=>{
    const main=s.characters[0]||{name:'রফিক'};
    const bg=BACKGROUNDS.find(b=>b.id===s.bgId);
    return {title:s.title||'',text:s.dialogue||s.narration||s.title||'গ্রামের পরিবারের গল্প এগিয়ে চলল।',
      narration:s.narration,dialogue:s.dialogue,
      character:main.name,speaker:main.name,
      listener:s.characters[1]?.name||'',
      characterImg:main.img||'',action:s.action,seconds:s.seconds,
      location:s.location||bg?.name_bn||'',hue:s.hue??bg?.hue??110,
      bgImg:s.bgImg||'',
      bgPrompt:s.bgImg?'':(s.bgPrompt||villageBgPrompt(
        {location:s.location||bg?.name_bn},i)),
      characters:s.characters,transition:s.transition,
      camera:s.camera,sfx:s.sfx,
      voiceId:main.voice};
  });
}

// ---- storage (local + cloud merge) ----
export const STUDIO_KEY='acb.studio.v1';
const stripBig=(p,cap=180000)=>{ // keep localStorage/cloud light on 3GB phone
  const c=JSON.parse(JSON.stringify(p));
  for(const s of c.scenes||[]){
    if(s.bgImg&&s.bgImg.length>cap)s.bgImg='';
    for(const ch of s.characters||[])if(ch.img&&ch.img.length>cap)ch.img='';
  }
  return c;
};
export function loadProjects(storage){
  try{
    const raw=(storage||globalThis.localStorage)?.getItem(STUDIO_KEY);
    const arr=raw?JSON.parse(raw):[];
    return (Array.isArray(arr)?arr:[]).map(normalizeProject).slice(0,20);
  }catch{return[]}
}
export function saveProjects(projects,storage){
  const list=(projects||[]).slice(0,20).map(p=>stripBig(normalizeProject(p)));
  try{(storage||globalThis.localStorage)?.setItem(STUDIO_KEY,JSON.stringify(list));
    return {ok:true,projects:list}}
  catch{ // quota: drop images, keep structure/text
    try{const bare=list.map(p=>stripBig(p,0));
      (storage||globalThis.localStorage)?.setItem(STUDIO_KEY,JSON.stringify(bare));
      return {ok:true,projects:bare,stripped:true}}
    catch{return {ok:false,projects:list}}
  }
}
export function mergeProjects(a,b){
  const byId=new Map();
  for(const p of [...(a||[]),...(b||[])]){
    if(!p||!p.id)continue;
    const prev=byId.get(p.id);
    if(!prev||String(p.updatedAt||'')>String(prev.updatedAt||''))
      byId.set(p.id,normalizeProject(p));
  }
  return [...byId.values()]
    .sort((x,y)=>String(y.updatedAt).localeCompare(String(x.updatedAt)))
    .slice(0,20);
}
export const cloudProjects=projects=>
  (projects||[]).slice(0,10).map(p=>stripBig(normalizeProject(p),60000));

// ---- chat commands: agent operates the studio from chat ----
const bnNum=s=>Number(String(s||'').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)));
export function parseStudioCommand(q){
  const s=String(q||'').trim();
  if(!/স্টুডিও|studio/i.test(s))return null;
  let m;
  if(/খোল|খুল|দেখাও|open|যাও/i.test(s)&&!/দৃশ্য|গান|মিউজিক|মিনিট|এক্সপোর্ট|ভিডিও\s*বানাও/i.test(s))
    return {type:'open'};
  if((m=s.match(/(\d+|[০-৯]+)\s*(মিনিট|minute|min)/i)))
    return {type:'minutes',minutes:clamp(bnNum(m[1]),0.25,15)};
  if(/দৃশ্য\s*(যোগ|বাড়াও|add)/i.test(s))return {type:'add-scene'};
  if(/দৃশ্য\s*(মুছ|বাদ|delete|remove)/i.test(s))return {type:'delete-scene'};
  if(/দৃশ্য\s*(কপি|ডুপ্লিকেট|duplicate)/i.test(s))return {type:'duplicate-scene'};
  if(/গান\s*(বন্ধ|নেই|off)|মিউজিক\s*(বন্ধ|off)/i.test(s))
    return {type:'music',music:'none'};
  if(/গান|মিউজিক|music/i.test(s)){
    if(/আনন্দ/.test(s))return {type:'music',music:'anondo'};
    if(/আবেগ/.test(s))return {type:'music',music:'abeg'};
    if(/সকাল/.test(s))return {type:'music',music:'gram-shokal'};
    return {type:'music',music:'golpo'};
  }
  if(/এক্সপোর্ট|export|ভিডিও\s*(বানাও|তৈরি|দাও)/i.test(s))
    return {type:'export'};
  if(/সেভ|save/i.test(s))return {type:'save'};
  if(/নতুন\s*(প্রজেক্ট|গল্প)|new\s*project/i.test(s))
    return {type:'new-project'};
  return {type:'open'};
}
export function applyStudioCommand(project,cmd){
  let p=normalizeProject(project);
  const touch=()=>{p={...p,updatedAt:new Date().toISOString()}};
  switch(cmd?.type){
    case 'minutes':return applyMinutesTarget(p,cmd.minutes);
    case 'add-scene':
      p.scenes=[...p.scenes,newScene(p.scenes.length)];touch();return p;
    case 'delete-scene':
      if(p.scenes.length>1)p.scenes=p.scenes.slice(0,-1);touch();return p;
    case 'duplicate-scene':{
      const last=JSON.parse(JSON.stringify(p.scenes[p.scenes.length-1]));
      last.id=uid();p.scenes=[...p.scenes,last];touch();return p;}
    case 'music':p.music=cmd.music;touch();return p;
    case 'new-project':return newProject();
    default:return p;
  }
}
