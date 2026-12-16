import React,{useEffect,useRef,useState} from 'react';
import {FREE_MODELS,KEY_PROVIDERS,SERVER_PROVIDERS,serverProviders,ask,askRaw,askVision,maskKey,BASE_SYSTEM,correctBengali} from './ai.js';
import {processFile} from './files.js';
import {loadMemory,saveMemory,addNote,deleteNote,learnFromText,memoryPrompt,searchNotes,exportMemory,importMemory,notesFromSummary} from './memory.js';
import {fetchCloudMemory,pushCloudMemory,deleteCloudMemory,mergeCloud} from './cloud.js';
import {APP_VERSION,checkUpdate} from './update.js';
import {diagnostics,selfCheckPrompt,parseSuggestions,upgradeGoal,SELF_REPO} from './upgrade.js';
import {EXPERTS,CATEGORIES,pickExpert,pickTeam,MODEL_PREFS} from './experts.js';
import {runTeam} from './team.js';
import {runAgent,DEFAULT_RULES} from './agent.js';
import {testToken,testServer} from './github.js';
import {composioStatus} from './composio.js';
import {imageUrl,isImageRequest,extractMedia,youtubeIdFrom,youtubeEmbedUrl,youtubeWatchUrl,youtubeThumb,embedBlocked,openExternal,saveDownload,copyText} from './media.js';
import {extractUrls,classifyUrl,openLink,linkContext,linkQuestion} from './link.js';
import {WAIT_LABEL,cleanLinkAnswer,withYoutubeHint,cleanLinkNote,cleanLinkSummary,cleanTechnicalText,cleanByLabel,friendlyErrorBn} from './clean.js';
import {REFERENCE_VIDEOS,collectReference,analysisPrompt,fallbackAnalysis,teamDiscussion,discussionPrompt,wantsCaptions} from './watch.js';
import {TIMEOUTS,runStage,watchReferencesTimed,createCancelToken,isCancelled,sceneCountForRequest,limitScenes,parseDurationMinutes,targetSecondsForRequest} from './pipeline.js';
import {parseStudioCommand,loadProjects,saveProjects,mergeProjects} from './studioProject.js';
import {calc,isCalcRequest,qrUrl,isQrRequest,genPassword,isPasswordRequest,
  palette,randomBaseColor,isPaletteRequest,translateFree,isTranslateRequest} from './tools.js';
const Tools=React.lazy(()=>import('./Tools.jsx'));
const Training=React.lazy(()=>import('./Training.jsx'));
const Composio=React.lazy(()=>import('./Composio.jsx'));
const Studio=React.lazy(()=>import('./Studio.jsx'));
const Characters=React.lazy(()=>import('./Characters.jsx'));
import {loadLibrary} from './rig.js';
import {makeVoice,pickVoicePreset,voiceTextFrom,isVoiceRequest,VOICE_PRESETS,
  renderScenesVideo,durationClaimBn,scenesFromText,editVideoFile,parseEdit,parseStoryboard,
  isVideoMakeRequest,isRecreateRequest,isEditRequest,CHARACTERS,characterCandidates,backgroundCandidates,isCharacterRequest,isBackgroundRequest,
  VILLAGE_STYLE,useVillageStyle,applyVillageStyle,villageStoryboardPrompt,expandScenes,extractReferenceStyle} from './studio.js';

// v4.0.1 clean UI: chat page only (messages+input). Everything else
// lives in the ⋮ three-dot menu, each feature its own separate page.
const PAGES=[
  {id:'chat',icon:'💬',label:'চ্যাট',desc:'AI-এর সঙ্গে কথা বলুন'},
  {id:'list',icon:'🗂',label:'চ্যাট তালিকা',desc:'আগের সব চ্যাট'},
  {id:'studio',icon:'🎬',label:'কার্টুন স্টুডিও',desc:'ভিডিও তৈরি করুন'},
  {id:'characters',icon:'🎭',label:'ক্যারেক্টার লাইব্রেরি',desc:'সব ক্যারেক্টার সেভ থাকে'},
  {id:'agent',icon:'🛠',label:'কাজ',desc:'GitHub-এ এজেন্টের কাজ'},
  {id:'team',icon:'👥',label:'টিম / এজেন্ট',desc:'৫০০ বিশেষজ্ঞ এজেন্ট'},
  {id:'tools',icon:'🧰',label:'টুলস',desc:'ছবি/PDF/QR/হিসাব সহ সব টুল'},
  {id:'training',icon:'📚',label:'ট্রেনিং',desc:'টিউটোরিয়াল ও পাঠ'},
  {id:'composio',icon:'🔌',label:'Composio',desc:'Gmail/Drive সহ অ্যাপ যুক্ত করুন'},
  {id:'memory',icon:'🧠',label:'মেমোরি',desc:'AI যা মনে রেখেছে'},
  {id:'upgrade',icon:'🔄',label:'আপগ্রেড',desc:'নিজে নিজে উন্নতি'},
  {id:'settings',icon:'⚙️',label:'সেটিংস',desc:'মডেল ও অ্যাকাউন্ট'},
];
// YouTube in chat (v3.8.1, Error 153 fix): the APK WebView is file://, so an
// embedded player has no valid referer and YouTube errors. There we show a
// thumbnail + play card that opens the YouTube app/browser. On a real https
// origin the nocookie iframe (rel=0&playsinline=1, referrerPolicy) is used.
function YouTubeCard({id,url,embed,thumbnail,title}){
  const vid=id||youtubeIdFrom(url)||youtubeIdFrom(embed);
  if(!vid)return null;
  const watch=youtubeWatchUrl(vid);
  if(!embedBlocked())
    return <iframe className="chatvid" src={youtubeEmbedUrl(vid)} title={title||'YouTube ভিডিও'}
      referrerPolicy="strict-origin-when-cross-origin" allowFullScreen
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"/>;
  return <button type="button" className="ytcard" onClick={()=>openExternal(watch)}
    aria-label="YouTube-এ ভিডিও চালান">
    <img src={thumbnail||youtubeThumb(vid)} alt={title||'YouTube ভিডিওর ছবি'}/>
    <span className="ytplay">▶</span>
    <span className="ytlabel">▶ YouTube-এ ভিডিও দেখুন</span>
  </button>;
}
// Made-video player (v3.9.2): poster = real first frame, preload metadata.
// preload="none" + no poster made Android WebView show a black-oval
// placeholder at 0:00 even though the video was fine. MediaRecorder WebM
// has no duration metadata (Infinity) — seek trick forces real duration.
function VideoPlayer({src,poster,fileName}){
  const [err,setErr]=useState(false);
  return <><video preload="metadata" poster={poster||undefined} className="chatvid"
    src={src} controls playsInline
    onLoadedMetadata={e=>{const v=e.currentTarget;
      if(!isFinite(v.duration)){try{v.currentTime=1e7;
        const f=()=>{v.removeEventListener('durationchange',f);
          try{v.currentTime=0}catch{}};
        v.addEventListener('durationchange',f);}catch{}}}}
    onError={()=>setErr(true)}/>
    {err&&<div className="linknote">ভিডিও চলছে না? ডাউনলোড করে দেখুন</div>}
    <button className="dlbtn" onClick={()=>saveDownload(src,fileName||'ai-chat-board-video.webm')}>⬇ ভিডিও ডাউনলোড</button></>;
}
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{
  try{localStorage.setItem(k,JSON.stringify(Array.isArray(v)?v.slice(0,10):v))}catch{}}};
// blob: URLs die on restart and data: images blow the storage quota —
// strip them from persisted chats/log (text/memory always stay).
const stripHeavy=x=>JSON.parse(JSON.stringify(x,(k,v)=>
  typeof v==='string'&&(v.startsWith('blob:')||(v.startsWith('data:')&&v.length>120000))?'':v));
// v4.4: never show codes/"ব্যস্ত"/raw server text to the user.
export function friendlyError(e){return friendlyErrorBn(e)}
export default function App(){
  const [chats,setChats]=useState(()=>{const v=load('acb.chats',[]);return Array.isArray(v)?v.filter(c=>c&&Array.isArray(c.msgs)):[]});
  const [active,setActive]=useState(()=>load('acb.active',null));
  const [input,setInput]=useState(''); const [busy,setBusy]=useState(false);
  const [choice,setChoice]=useState(()=>load('acb.choice','auto'));
  const [keys,setKeys]=useState(()=>{const v=load('acb.keys',{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{}});
  const [status,setStatus]=useState({}); const [srv,setSrv]=useState([]);
  useEffect(()=>{serverProviders().then(setSrv)},[]);
  const [view,setView]=useState('chat'); const [menuOpen,setMenuOpen]=useState(false); const [copied,setCopied]=useState('');
  const [ghToken,setGhToken]=useState(()=>load('acb.ghtoken',''));
  const [rules,setRules]=useState(()=>load('acb.rules',DEFAULT_RULES));
  const [ghMsg,setGhMsg]=useState('');
  const [compMsg,setCompMsg]=useState('');
  const [goal,setGoal]=useState(''); const [repo,setRepo]=useState(()=>load('acb.repo','mdirfanahmedrabbe-design/My-would-'));
  const [agentLog,setAgentLog]=useState(()=>load('acb.agentlog',[]));
  const [agentBusy,setAgentBusy]=useState(false); const stopRef=useRef(false);
  const [memory,setMemory]=useState(()=>loadMemory());
  const [tasks,setTasks]=useState(()=>load('acb.tasks',[]));
  const [memQ,setMemQ]=useState(''); const [memMsg,setMemMsg]=useState('');
  const [attach,setAttach]=useState(null); const [fullImg,setFullImg]=useState('');
  const [cloudMsg,setCloudMsg]=useState(''); const cloudReady=useRef(false);
  const [update,setUpdate]=useState(null); const [updateMsg,setUpdateMsg]=useState('');
  const [upgrade,setUpgrade]=useState(()=>load('acb.upgrade',{auto:true,lastCheck:'',suggestions:[],log:[]}));
  const [upgradeBusy,setUpgradeBusy]=useState(false);
  const [busyLabel,setBusyLabel]=useState('AI লিখছে…');
  // v3.9.1 video job: visible step + elapsed + cancel (never hangs)
  const [job,setJob]=useState(null); const jobTokenRef=useRef(null);
  useEffect(()=>{
    if(!job)return;
    const id=setInterval(()=>setJob(j=>j?{...j,elapsed:Math.floor((Date.now()-j.startedAt)/1000)}:j),1000);
    return ()=>clearInterval(id);
  },[!!job]);
  function startJob(steps){
    const token=createCancelToken(); jobTokenRef.current=token;
    setJob({label:'শুরু হচ্ছে…',step:1,steps,startedAt:Date.now(),elapsed:0});
    const progress=(label,step)=>{
      setBusyLabel(label);
      setJob(j=>j?{...j,label,step:step??j.step,
        elapsed:Math.floor((Date.now()-j.startedAt)/1000)}:j);
    };
    return {token,progress};
  }
  function endJob(){jobTokenRef.current=null;setJob(null)}
  // render progress labels -> job steps (images/voice/render)
  const renderProgress=(progress,base)=>label=>{
    const step=/ব্যাকগ্রাউন্ড|ছবি/.test(label)?base
      :/ভয়েস/.test(label)?base+1:base+2;
    progress(label,step);
  };
  const [teamQ,setTeamQ]=useState(''); const [teamResult,setTeamResult]=useState('');
  const [workMode,setWorkMode]=useState(()=>load('acb.workmode','github'));
  const [charLib,setCharLib]=useState(()=>load('acb.charlib',[]));
  const [bgLib,setBgLib]=useState(()=>load('acb.bglib',[]));
  const [pendingVideo,setPendingVideo]=useState('');
  const [trainingLog,setTrainingLog]=useState(()=>load('acb.training',[]));
  const [studioProjects,setStudioProjects]=useState(()=>loadProjects());
  const [characters,setCharacters]=useState(()=>loadLibrary());
  const [studioCmd,setStudioCmd]=useState(null);
  useEffect(()=>{save('acb.training',trainingLog.slice(0,50))},[trainingLog]);
  useEffect(()=>{save('acb.charlib',charLib)},[charLib]);
  useEffect(()=>{save('acb.bglib',bgLib)},[bgLib]);
  useEffect(()=>{save('acb.workmode',workMode)},[workMode]);
  useEffect(()=>{save('acb.upgrade',upgrade)},[upgrade]);
  const upLog=text=>setUpgrade(u=>({...u,log:[{at:new Date().toISOString(),text},...(u.log||[])].slice(0,40)}));
  const endRef=useRef(null);
  useEffect(()=>{save('acb.chats',stripHeavy(chats.slice(0,40)))},[chats]);
  useEffect(()=>{save('acb.active',active)},[active]);
  useEffect(()=>{save('acb.choice',choice)},[choice]);
  useEffect(()=>{save('acb.keys',keys)},[keys]);
  useEffect(()=>{save('acb.ghtoken',ghToken)},[ghToken]);
  useEffect(()=>{save('acb.rules',rules)},[rules]);
  useEffect(()=>{save('acb.repo',repo)},[repo]);
  useEffect(()=>{save('acb.agentlog',stripHeavy(agentLog.slice(-80)))},[agentLog]);
  useEffect(()=>{saveMemory(memory)},[memory]);
  useEffect(()=>{save('acb.tasks',tasks.slice(0,50))},[tasks]);
  // first v3 run: learn from all old chats (আগের সব চ্যাট মনে রাখা)
  useEffect(()=>{if(!memory.migrated){let m={...memory,migrated:true};
    for(const c of chats)for(const msg of c.msgs||[])if(msg.role==='user')m=learnFromText(m,msg.content,'আগের চ্যাট');
    setMemory(m);}},[]);
  useEffect(()=>{endRef.current?.scrollIntoView({behavior:'smooth'})},[chats,busy]);
  // v3.3 cloud memory: restore+merge on open (fresh install / chat deleted /
  // app updated — memory comes back), then sync changes back to cloud.
  async function cloudRestore(manual=false){
    try{
      const cloud=await fetchCloudMemory();
      const merged=mergeCloud({memory,rules,chats,tasks,studioProjects,characters},cloud);
      if(merged){
        setMemory(merged.memory); setRules(merged.rules);
        if(merged.tasks.length)setTasks(merged.tasks);
        if(merged.studioProjects?.length){setStudioProjects(merged.studioProjects);
          saveProjects(merged.studioProjects)}
        if(merged.characters?.length)setCharacters(merged.characters);
        setCloudMsg('☁️ ক্লাউড মেমোরি মিলিয়ে নেওয়া হয়েছে — মোট '+merged.memory.notes.length+' বিষয় মনে আছে');
      }else if(manual)setCloudMsg('☁️ ক্লাউডে এখনো মেমোরি নেই — এখনই পাঠানো হচ্ছে');
      cloudReady.current=true;
      return merged||true;
    }catch(e){
      setCloudMsg('☁️ ক্লাউড মেমোরি এখনো চালু হয়নি — ফোনের মেমোরি ঠিক আছে');
      return null;
    }
  }
  async function cloudPush(manual=false){
    try{
      const saved=await pushCloudMemory({memory,rules,chats,tasks,studioProjects,characters:loadLibrary()});
      if(saved?.notes)setMemory(m=>{
        const merged=mergeCloud({memory:m,rules,chats,tasks,studioProjects,characters:loadLibrary()},saved)?.memory;
        if(!merged)return m;
        const sig=x=>x.notes.map(n=>n.text).join('|')+'#'+(x.deleted||[]).join('|');
        return sig(merged)===sig(m)?m:merged;});
      setCloudMsg('☁️ ক্লাউডে সেভ হয়েছে '+new Date().toLocaleTimeString('bn-BD')+' — চ্যাট মুছলেও/আপডেট করলেও মনে থাকবে');
      return true;
    }catch(e){ if(manual)setCloudMsg('☁️ ক্লাউডে সেভ হয়নি — ফোনের মেমোরি ঠিক আছে'); return false; }
  }
  useEffect(()=>{cloudRestore().then(ok=>{if(ok!==null)cloudPush()})},[]);
  const syncTimer=useRef(null);
  useEffect(()=>{
    if(!cloudReady.current)return;
    clearTimeout(syncTimer.current);
    syncTimer.current=setTimeout(()=>cloudPush(),3000);
  },[memory,rules,tasks,studioProjects,characters]);
  // in-app update check on open
  useEffect(()=>{checkUpdate().then(u=>{if(u.newer)setUpdate(u)}).catch(()=>{})},[]);
  // daily self-check (once a day on open)
  useEffect(()=>{
    const today=new Date().toDateString();
    if(upgrade.lastCheck!==today)setTimeout(()=>selfCheck(true),4000);
  },[]);
  // back button: view history
  useEffect(()=>{if(view!=='chat')history.pushState({view},'');const f=()=>setView('chat');addEventListener('popstate',f);return()=>removeEventListener('popstate',f)},[view]);
  const chat=chats.find(c=>c.id===active);
  const msgs=chat?.msgs||[];
  async function summarizeToMemory(c){
    if(!c||(c.msgs||[]).length<4)return;
    try{const {text}=await askRaw([{role:'user',content:'এই চ্যাট থেকে ব্যবহারকারী সম্পর্কে মনে রাখার মতো তথ্য/পছন্দ/নিয়ম প্রতি লাইনে একটা করে বাংলায় লেখো, শুধু তালিকা। কিছু না থাকলে লেখো: নেই\n\n'+c.msgs.slice(-16).map(m=>(m.role==='user'?'ব্যবহারকারী: ':'AI: ')+String(m.content).slice(0,400)).join('\n')}],
      {choice,keys,system:'তুমি মেমোরি সারসংক্ষেপ লেখো। শুধু তথ্যের তালিকা দাও।'});
      let m=memory; for(const t of notesFromSummary(text))m=addNote(m,t,'সারসংক্ষেপ','চ্যাট: '+c.title);
      if(m!==memory)setMemory(m);
    }catch{}
  }
  function newChat(){summarizeToMemory(chat);const c={id:Date.now()+'',title:'নতুন চ্যাট',msgs:[]};setChats([c,...chats]);setActive(c.id);setView('chat')}
  const pushDone=(c,msg)=>setChats(prev=>{const cur=prev.find(x=>x.id===c.id)||c;
    const done={...cur,msgs:[...cur.msgs,msg]};
    return [done,...prev.filter(x=>x.id!==c.id)]});
  async function doVoice(c,q){
    const preset=pickVoicePreset(q); const text=voiceTextFrom(q);
    setBusyLabel('🎙 '+preset.label+' তৈরি হচ্ছে…');
    const v=await makeVoice(text,preset);
    pushDone(c,{role:'assistant',content:'🎙 ভয়েস তৈরি হয়েছে ('+preset.label+')। নিচে শুনুন'+(v.downloadable?', ডাউনলোডও করা যাবে।':''),audio:v.url,by:v.by,expert:'🎨 অডিও ও ভয়েস শিল্পী'});
  }

  // v3.8: agents WATCH references (frames+metadata+transcript attempt),
  // analyse with vision, save to memory/training, discuss, then render.
  async function watchReferences(urls,token,progress){
    // Parallel + cached + hard 45s total: slow vision/link services
    // degrade to fallback analysis, video still gets made.
    const analyses=await watchReferencesTimed(urls,{
      collect:collectReference,
      vision:async(frames,ref)=>{
        const v=await askVision(frames,analysisPrompt(ref),
          {timeoutMs:TIMEOUTS.visionFrame});
        return correctBengali(v.text);
      },
      fallbackAnalysis,storage:localStorage,signal:token,
      onProgress:label=>progress(label,1),
    });
    for(const a of analyses){
      if(a.cached)continue; // already in memory/training from before
      setMemory(m=>addNote(m,'রেফারেন্স ভিডিও দেখা হয়েছে: '+(a.title||a.url)+' — '+String(a.analysis).replace(/\n+/g,' ').slice(0,420),'শেখা','রেফারেন্স: '+a.url));
      setTrainingLog(prev=>[{url:a.url,title:a.title||a.url,summary:a.analysis,at:new Date().toISOString()},...prev].slice(0,50));
    }
    return analyses;
  }
  async function showDiscussion(c,analyses,scenes,captions,token,progress,step=3){
    progress('👥 এজেন্টরা নিজেদের মধ্যে আলোচনা করছে…',step);
    const deterministic=teamDiscussion({analyses,scenes,captions});
    const text=await runStage({
      label:'👥 এজেন্টরা নিজেদের মধ্যে আলোচনা করছে…',
      ms:TIMEOUTS.discussion,signal:token,fallback:deterministic,
      onProgress:label=>progress(label,step),
      run:async()=>{
        const {text:llm}=await askRaw(
          [{role:'user',content:discussionPrompt(analyses,scenes)}],
          {choice,keys,deadlineMs:TIMEOUTS.discussion,perAttemptMs:15000,
           system:'তুমি ভিডিও টিমের কোঅর্ডিনেটর। শুদ্ধ বাংলায় টিমের আলোচনা লেখো।'});
        return llm&&llm.length>120
          ?'👥 এজেন্টদের আলোচনা:\n'+correctBengali(llm):deterministic;
      },
    });
    token?.throwIfCancelled();
    pushDone(c,{role:'assistant',content:text,by:'ভিডিও টিম',expert:'👥 কোঅর্ডিনেটর ও পরিচালক'});
  }
  async function doMakeVideo(c,q,refUrls=null){
    const village=useVillageStyle(q);
    const preset=pickVoicePreset(q);
    const captions=wantsCaptions(q);
    const count=sceneCountForRequest(q); // default 6 scenes ~1 min; "৫ মিনিট" = 30 scenes
    const targetSeconds=targetSecondsForRequest(q);
    const mins=parseDurationMinutes(q);
    const {token,progress}=startJob(6);
    try{
      const analyses=await watchReferences(
        refUrls?.length?refUrls:REFERENCE_VIDEOS.map(r=>r.url),token,progress);
      const localScenes=expandScenes(limitScenes(scenesFromText(q,count),q),count);
      progress(village?'🏡 গল্পের দৃশ্য সাজানো হচ্ছে…':'🎬 ভিডিওর দৃশ্য সাজানো হচ্ছে…',2);
      let scenes=await runStage({
        label:'🎬 গল্পের দৃশ্য সাজানো হচ্ছে… ('+count+' দৃশ্য, প্রায় '+Math.round(targetSeconds/60*10)/10+' মিনিটের ভিডিও)',
        ms:Math.min(180000,TIMEOUTS.storyboard+count*3000),signal:token,fallback:localScenes,
        onProgress:label=>progress(label,2),
        run:async()=>{
          const refNote='\n\nরেফারেন্স বিশ্লেষণ (এজেন্টরা দেখেছে, একই ধরনে নিজের বদলানো কাজ, ক্যাপশন নয়, ক্যারেক্টার হাঁটবে/কথা বলবে/মুখ নড়বে):\n'+analyses.map(a=>'- '+(a.title||a.url)+': '+String(a.analysis).slice(0,500)).join('\n');
          const {text}=await askRaw([{role:'user',content:(village?villageStoryboardPrompt(q,count)
            :'এই লেখা থেকে কার্টুন ভিডিওর storyboard JSON তালিকা দাও। প্রতিটা দৃশ্য: {"title":"","description":"","dialogue":"বাংলা সংলাপ","character":"রফিক/টুনটুনি/সুমি/হাসান/ইমরান/আবদুল/দাদু/সাকিব/বিলাল/ওমর","action":"হাঁটে/কথা বলে/হাত নাড়ে/বসে/খায়"}। ঠিক '+count+'টা দৃশ্য। শুধু JSON তালিকা।\n\nলেখা: '+q)+refNote}],
            {choice,keys,deadlineMs:TIMEOUTS.storyboard,perAttemptMs:20000,
             system:'তুমি ভিডিও এডিটিং বিশেষজ্ঞ। শুধু JSON তালিকা দাও। সব ক্যারেক্টার মুসলিম: মেয়েরা হিজাব, ছেলেরা পাঞ্জাবি-টুপি।'});
          let out=parseStoryboard(text,localScenes,count);
          if(village)out=applyVillageStyle(out,q);
          else out=out.map(sc=>({...sc,bgPrompt:'beautiful Bangladesh village cartoon background, '+(sc.text||sc.dialogue).slice(0,70)}));
          return expandScenes(limitScenes(out,q),count);
        },
      });
      if(!scenes?.length)scenes=localScenes;
      scenes=expandScenes(scenes,count);
      const aspect=/9:16|খাড়া|reels|শর্টস/i.test(q)?'9:16':/1:1|বর্গ/i.test(q)?'1:1':'16:9';
      if(charLib[0])scenes=scenes.map(sc=>({...sc,characterImg:charLib[0].url,character:charLib[0].name}));
      if(bgLib[0])scenes=scenes.map(sc=>({...sc,bgImg:bgLib[0].url}));
      await showDiscussion(c,analyses,scenes,captions,token,progress,3);
      progress('🖼 ব্যাকগ্রাউন্ড ছবি তৈরি হচ্ছে…',4);
      const referenceStyle=extractReferenceStyle(analyses);
      let r=await renderScenesVideo(scenes,{aspect,preset,captions,targetSeconds,referenceStyle,
        signal:token,maxScenes:count,onProgress:renderProgress(progress,4)});
      if(mins&&!r.durationOk){ // QA failed: redo automatically once
        progress('🔍 QA এজেন্ট: দৈর্ঘ্য কম হয়েছে, আবার বানাচ্ছি…',4);
        r=await renderScenesVideo(scenes,{aspect,preset,captions,targetSeconds,referenceStyle,
          signal:token,maxScenes:count,onProgress:renderProgress(progress,4)});
      }
      token.throwIfCancelled();
      pushDone(c,{role:'assistant',content:(village
        ?'🏡 '+VILLAGE_STYLE.name_bn+' স্টাইলে ভিডিও তৈরি হয়েছে ('+r.actualSeconds+' সেকেন্ড, '+r.scenesRendered+' দৃশ্য)। গ্রামের বাড়ি-পুকুর-ক্ষেতের ব্যাকগ্রাউন্ড, মুসলিম গ্রামবাসী ক্যারেক্টার, উষ্ণ মেয়ের ভয়েসওভার + সংলাপ ভয়েসসহ, ক্যাপশন ছাড়া। প্রতিটা ক্যারেক্টার হাঁটে, কথা বললে মুখ নড়ে, হাত নাড়ে। এটা নিজের বদলানো মৌলিক কাজ, কোনো চ্যানেলের হুবহু কপি নয়।'
        :'🎬 ভিডিও তৈরি হয়েছে ('+r.actualSeconds+' সেকেন্ড, '+r.scenesRendered+' দৃশ্য, ভয়েসসহ, ক্যাপশন ছাড়া, মুভিং-টকিং ক্যারেক্টারসহ)।')
        +' নিচে দেখুন ও ডাউনলোড করুন। '+(mins?durationClaimBn(targetSeconds,r.actualSeconds)+' ':'আরো লম্বা চাইলে বলুন "৫ মিনিটের ভিডিও বানাও"। ')+r.qa.report_bn+' সৎভাবে বলি: এটা ফোনে তৈরি 2D অ্যানিমেশন, তাই রেফারেন্সের স্টুডিও-মানের ভিডিওর হুবহু এক হবে না — তবে একই ধরনের গ্রাম, ক্যারেক্টার, ব্যাকগ্রাউন্ড ও ভয়েসে যতটা সম্ভব কাছাকাছি করা হয়েছে। ক্যারেক্টার/ব্যাকগ্রাউন্ড বদলাতে বলুন: "ক্যারেক্টার বানাও" বা "ব্যাকগ্রাউন্ড বানাও"।',
        video:r.url,videoPoster:r.poster,videoName:r.fileName,by:'ভিডিও স্টুডিও',expert:'🎨 ভিডিও এডিটিং বিশেষজ্ঞ'});
    }finally{endJob()}
  }
  async function doEditVideo(c,q,att){
    if(!att?.file)throw new Error('আগে 📎 দিয়ে ভিডিও আপলোড করুন, তারপর বলুন কী এডিট করব');
    const edit=parseEdit(q,att.duration||0);
    const {token,progress}=startJob(1);
    try{
      progress('✂️ ভিডিও এডিট শুরু হচ্ছে…',1);
      const r=await editVideoFile(att.file,edit,
        {signal:token,onProgress:label=>progress(label,1)});
      token.throwIfCancelled();
      const bits=[edit.start||edit.end?`কাটা: ${edit.start}–${edit.end||'শেষ'} সেকেন্ড`:'',
        edit.speed!==1?'স্পিড: '+edit.speed+'x':'',edit.aspect,
        edit.subtitle?'সাবটাইটেল বসানো':'',edit.title?'শিরোনাম বসানো':'',edit.mute?'শব্দ বন্ধ':''].filter(Boolean).join(' • ');
      pushDone(c,{role:'assistant',content:'✂️ এডিট করা ভিডিও তৈরি ('+r.seconds+' সেকেন্ড)। '+bits+'। নিচে দেখুন ও ডাউনলোড করুন।',video:r.url,videoPoster:r.poster,videoName:r.fileName,by:'ভিডিও স্টুডিও',expert:'🎨 ভিডিও এডিটিং বিশেষজ্ঞ'});
    }finally{endJob()}
  }
  async function doRecreate(c,q,att){
    if(!att||att.kind!=='video')throw new Error('আগে 📎 দিয়ে কার্টুন ভিডিও আপলোড করুন, তারপর বলুন আবার বানাতে');
    const count=sceneCountForRequest(q);
    const {token,progress}=startJob(5);
    try{
    progress('🎞 ভিডিওর দৃশ্য ও সংলাপ বিশ্লেষণ হচ্ছে… (সর্বোচ্চ ৪৫ সেকেন্ড)',1);
    let scenes=null;
    scenes=await runStage({
      label:'🎞 ভিডিওর দৃশ্য ও সংলাপ বিশ্লেষণ হচ্ছে…',
      ms:TIMEOUTS.storyboard,signal:token,fallback:null,
      onProgress:label=>progress(label,1),
      run:async()=>{
      const names=CHARACTERS.map(x=>x.name).join('/');
      const prompt='এগুলো একটা কার্টুন ভিডিওর ফ্রেম। দৃশ্য অনুযায়ী storyboard JSON তালিকা দাও: [{"title":"","description":"দৃশ্যে কী হচ্ছে","dialogue":"বাংলা সংলাপ (নিজের ভাষায়, হুবহু কপি নয়)","character":"'+names+' থেকে একজন","action":"হাঁটে/কথা বলে"}]। ঠিক '+count+'টা দৃশ্য। শুধু JSON। '+(q||'');
      const v=att.images?.length
        ?await askVision(att.images,prompt,{timeoutMs:TIMEOUTS.storyboard})
        :await askRaw([{role:'user',content:prompt+'\nভিডিওর তথ্য: '+att.summary}],
          {choice,keys,deadlineMs:TIMEOUTS.storyboard,perAttemptMs:20000,
           system:'তুমি অ্যানিমেশন বিশেষজ্ঞ। শুধু JSON তালিকা দাও।'});
      return parseStoryboard(v.text,null,count);
      },
    });
    if(!scenes)scenes=(att.frames||[1,2,3]).slice(0,count).map((f,i)=>({
      title:i===0?'🎬 আমার কার্টুন':'',text:'দৃশ্য '+(i+1),dialogue:'চলো, গল্পটা এগিয়ে নিই!',
      character:CHARACTERS[i%10].name,action:i%2?'হাঁটে':'কথা বলে',hue:190+i*18,seconds:4.5}));
    if(useVillageStyle(q))scenes=applyVillageStyle(scenes,q);
    const preset=pickVoicePreset(q); const captions=wantsCaptions(q);
    await showDiscussion(c,[{title:att.name||'আপলোড করা ভিডিও',url:'',analysis:'আপলোড করা ভিডিওর ফ্রেম দেখে দৃশ্য সাজানো হয়েছে।'}],scenes,captions,token,progress,2);
    scenes=expandScenes(scenes,count);
    const r=await renderScenesVideo(scenes,{preset,captions,signal:token,maxScenes:count,targetSeconds:targetSecondsForRequest(q),referenceStyle:extractReferenceStyle([{title:att.name||'',analysis:att.summary||''}]),onProgress:renderProgress(progress,3)});
    token.throwIfCancelled();
    pushDone(c,{role:'assistant',
      content:'🎬 আপনার নিজের ক্যারেক্টার দিয়ে একই ধরনের নতুন কার্টুন ভিডিও তৈরি ('+r.actualSeconds+' সেকেন্ড, '+r.scenesRendered+' দৃশ্য)।\n⚠️ এটা হুবহু কপি নয় — অন্যের কপিরাইট ক্যারেক্টার/ব্যাকগ্রাউন্ড ব্যবহার করা হয়নি; আপনার নিজের মুসলিম ক্যারেক্টার ('+[...new Set(scenes.map(x=>x.character))].join(', ')+') ও নিজের আঁকা ব্যাকগ্রাউন্ড দিয়ে একই ধরনের গল্প নতুন করে বানানো হয়েছে। ভয়েস আছে, ক্যাপশন নেই, ক্যারেক্টার হাঁটে ও মুখ নেড়ে কথা বলে। '+r.qa.report_bn+' নিচে দেখুন ও ডাউনলোড করুন।',
      video:r.url,videoPoster:r.poster,videoName:r.fileName,by:'কার্টুন স্টুডিও',expert:'🎨 অ্যানিমেশন ও কার্টুন বিশেষজ্ঞ'});
    }finally{endJob()}
  }
  function doPropose(c,q,kind){
    const desc=q.replace(/ক্যারেক্টার\s*(বানাও|তৈরি করো|দাও|বাছাই)|ব্যাকগ্রাউন্ড\s*(বানাও|তৈরি করো|দাও|বাছাই)|character|background/gi,' ').trim()||(kind==='character'?'Bengali village Muslim family member, 2D cartoon':'');
    const cands=kind==='character'?characterCandidates(desc,4):backgroundCandidates(desc,4);
    pushDone(c,{role:'assistant',
      content:(kind==='character'?'🎭 বাংলা গ্রাম কার্টুন স্টাইলে ক্যারেক্টারের ৪টা অপশন বানালাম':'🖼 বাংলা গ্রাম কার্টুন স্টাইলে ব্যাকগ্রাউন্ডের ৪টা অপশন বানালাম (বাড়ি-উঠান/পুকুর/ক্ষেত/রান্নাঘর…)')+' — পছন্দের নম্বরে চাপ দিন। বাছাই হলে লাইব্রেরিতে সেভ হবে'+(pendingVideo?' এবং সেইটা দিয়ে ভিডিও বানাব।':'।'),
      candidates:cands,by:'ছবি AI',expert:kind==='character'?'🎨 অ্যানিমেশন ও কার্টুন বিশেষজ্ঞ':'🎨 গ্রাফিক ডিজাইনার'});
  }
  async function pickCandidate(cand){
    const item={url:cand.url,name:(cand.kind==='character'?'আমার ক্যারেক্টার ':'আমার ব্যাকগ্রাউন্ড ')+cand.no,at:Date.now()};
    if(cand.kind==='character'){setCharLib(prev=>[item,...prev].slice(0,20));
      import('./rig.js').then(r=>{r.saveCharacter(r.makeCharacter(
        {name:item.name,img:item.url,style:'picked',source:'picked'}));
        setCharacters(r.loadLibrary())}).catch(()=>{});
      setMemory(m=>addNote(m,'পছন্দের ক্যারেক্টার বাছাই করেছেন (নম্বর '+cand.no+')','পছন্দ','ক্যারেক্টার লাইব্রেরি'));}
    else{setBgLib(prev=>[item,...prev].slice(0,20));
      setMemory(m=>addNote(m,'পছন্দের ব্যাকগ্রাউন্ড বাছাই করেছেন (নম্বর '+cand.no+')','পছন্দ','ব্যাকগ্রাউন্ড লাইব্রেরি'));}
    const c=chat; if(!c)return;
    pushDone(c,{role:'assistant',content:'✅ নম্বর '+cand.no+' বাছাই হয়েছে, লাইব্রেরিতে সেভ হলো।'+(pendingVideo?' এখন সেইটা দিয়ে ভিডিও বানাচ্ছি…':' এখন বলুন: ভিডিও বানাও: আপনার গল্প'),by:'সিস্টেম'});
    if(pendingVideo){const q=pendingVideo;setPendingVideo('');setBusy(true);
      try{await doMakeVideo(c,q)}catch(e){pushDone(c,{role:'assistant',content:isCancelled(e)?'⏹ ভিডিও বানানো থামানো হয়েছে।':'⚠️ '+friendlyError(e),by:'সিস্টেম'})}
      finally{setBusy(false);setBusyLabel('AI লিখছে…')}}
  }
  // v3.5 link reader: any link (webpage/YouTube/Facebook/TikTok/Instagram/
  // image/video/audio/PDF) is opened and seen — text, thumbnail, frames,
  // transcript — then AI answers from its real content.
  async function doLink(c,q,urls){
    const url=urls[0];
    setBusyLabel('🔗 লিংক খুলছি…');
    const r=await openLink(url);
    const question=linkQuestion(q,url);
    const card={kind:r.kind,id:r.id||'',url:r.url,finalUrl:r.finalUrl,title:r.title,
      author:r.author||'',summary:cleanLinkSummary(r),thumbnail:r.thumbnail,embed:r.embed,
      loginWall:r.loginWall,note_bn:cleanLinkNote(r.note_bn),frames:r.frames||[]};
    let answer='',by='',ms;
    const visionImgs=r.kind==='image'?[r.url]:(r.text||r.transcript)?[]
      :r.frames?.length?r.frames
      :(!r.text&&!r.transcript&&r.thumbnail?[r.thumbnail]:[]);
    if(visionImgs.length){
      try{
        setBusyLabel('👀 AI দেখে বুঝছে…');
        const v=await askVision(visionImgs,
          (r.kind==='video'?'এগুলো লিংকের ভিডিওর ফ্রেম। ':'এটা লিংকের ছবি। ')
          +question+'\nলিংকের তথ্য: '+r.summary
          +(r.description?'\nবর্ণনা: '+r.description:''));
        answer=v.text;by=v.by;ms=v.ms;
      }catch{/* vision busy/unreachable image: fall back to text answer */}
    }
    if(!answer){
      setBusyLabel('AI লিখছে…');
      const expert=pickExpert(question);
      const res=await ask(
        [{role:'user',content:linkContext(r)+'\n\nব্যবহারকারীর প্রশ্ন: '+question}],
        {choice:choice==='auto'?(MODEL_PREFS[expert.modelPref]||MODEL_PREFS.general)[0]:choice,
         keys,system:expert.system+'\n'+BASE_SYSTEM+memoryPrompt(memory,question)
           +'\nশুধু লিংকের তথ্য থেকেই উত্তর দাও, বাইরের আন্দাজ নয়। যা পাওয়া যায়নি সৎভাবে জানাও। কখনো বলবে না লিংক খুলতে বা ব্রাউজ করতে পারো না — অ্যাপ লিংক খুলে তথ্য দিয়েছে।',
         onStatus:(id,s)=>setStatus(p=>({...p,[id]:s})),
         onWait:()=>setBusyLabel(WAIT_LABEL)});
      answer=res.text;by=res.by;ms=res.ms;
    }
    // v4.4: clean Bengali summary only — no URL echo, no codes/counts.
    answer=cleanLinkAnswer(answer);
    if(r.kind==='youtube')answer=withYoutubeHint(answer);
    if(urls.length>1)answer+='\n\n(আরো '+(urls.length-1)+'টা লিংক ছিল — একটা করে পাঠালে প্রতিটা খুলে দেখব।)';
    pushDone(c,{role:'assistant',content:answer,by,ms,expert:'🔗 লিংক পাঠক',
      link:card,image:r.kind==='image'?r.url:'',
      video:r.videoUrl||'',audio:r.audioUrl||''});
  }
  // 🎓 Learn from a tutorial link: open it, distill a lesson, save to
  // memory (cloud-synced) + training log. Agents use it in later tasks.
  async function learnFromLink(url){
    const r=await openLink(url);
    const {text,by}=await askRaw([{role:'user',content:
      linkContext(r)+'\n\nএই টিউটোরিয়াল থেকে শেখার মতো মূল শিক্ষা বাংলায় পয়েন্ট আকারে লেখো (সর্বোচ্চ ৮ পয়েন্ট), যাতে পরে কাজে ব্যবহার করা যায়। শুধু পয়েন্টগুলো দাও।'}],
      {choice,keys,system:'তুমি ট্রেনিং শিক্ষক। টিউটোরিয়াল থেকে কাজের শিক্ষা বের করো।',
       onStatus:(id,st)=>setStatus(p=>({...p,[id]:st}))});
    const title=r.title||url; const lesson=correctBengali(text);
    setMemory(m=>addNote(m,'শেখা টিউটোরিয়াল: '+title+' — '+lesson.replace(/\n+/g,' ').slice(0,500),
      'শেখা','টিউটোরিয়াল: '+url));
    setTrainingLog(prev=>[{url,title,summary:lesson,at:new Date().toISOString()},...prev].slice(0,50));
    return '🎓 শেখা হয়েছে ('+by+'): '+title+'\n'+lesson+'\n✅ মেমোরিতে (ক্লাউডসহ) সেভ হয়েছে — পরের কাজে এজেন্টরা এটা ব্যবহার করবে।';
  }
  async function summarizeText(text){
    const {text:out}=await askRaw([{role:'user',content:
      'এই লেখার সারসংক্ষেপ বাংলায় দাও: প্রথমে ২-৩ লাইনে মূল কথা, তারপর পয়েন্ট আকারে গুরুত্বপূর্ণ তথ্য।\n\n'+String(text).slice(0,12000)}],
      {choice,keys,system:'তুমি সারসংক্ষেপ বিশেষজ্ঞ। সহজ বাংলায় লেখো।',
       onStatus:(id,st)=>setStatus(p=>({...p,[id]:st}))});
    return correctBengali(out);
  }
  async function translateFallback(text,from,to){
    const names={bn:'বাংলা',en:'English',ar:'আরবি',hi:'হিন্দি',ur:'উর্দু'};
    const {text:out}=await askRaw([{role:'user',content:
      `এই লেখা ${names[from]||from} থেকে ${names[to]||to} ভাষায় অনুবাদ করো। শুধু অনুবাদটাই দাও:\n\n${text}`}],
      {choice,keys,system:'তুমি অনুবাদক। শুধু অনুবাদ দাও, ব্যাখ্যা নয়।'});
    return correctBengali(out);
  }
  async function send(){
    const q=input.trim(); if((!q&&!attach)||busy)return; setInput(''); setBusy(true); if(q)setMemory(m=>learnFromText(m,q));
    const att=attach; setAttach(null);
    let c=chat; if(!c){c={id:Date.now()+'',title:q.slice(0,40),msgs:[]};setActive(c.id)}
    const withQ={...c,title:c.msgs.length?c.title:(q||'ছবি').slice(0,40),msgs:[...c.msgs,{role:'user',content:q||'এই ফাইলটা দেখো',image:att?.dataUrl||'',file:att?{name:att.name,summary:att.summary,frames:att.frames||[]}:null}]};
    setChats(prev=>[withQ,...prev.filter(x=>x.id!==c.id)]);
    try{
      const urls=extractUrls(q);
      // 🎓 learn from tutorial link
      if(urls.length&&!att&&/শেখো|শিখে|শেখাও|টিউটোরিয়াল|training|learn/i.test(q)){
        setBusyLabel('🎓 টিউটোরিয়াল খুলে শিখছি…');
        const learned=await learnFromLink(urls[0]);
        pushDone(withQ,{role:'assistant',content:learned,by:'ট্রেনিং',expert:'📚 ট্রেনিং লাইব্রেরি'});
        return;
      }
      // 🔗 ANY link MUST open before LLM/tool commands (v3.6.1 fix).
      // "আবার চেষ্টা করো" with no URL re-opens the last link in this chat.
      let linkUrls=urls;
      if(!linkUrls.length&&!att&&/আবার\s*(চেষ্টা|খোল|দেখ)|retry|try again/i.test(q)){
        for(let i=withQ.msgs.length-2;i>=0;i--){
          const u=extractUrls(withQ.msgs[i].content||'');
          if(u.length){linkUrls=u;break}
        }
      }
      if(linkUrls.length&&!att&&(isVideoMakeRequest(q)||isRecreateRequest(q))){
        await doMakeVideo(withQ,q,linkUrls);return;
      }
      if(linkUrls.length&&!att&&!isQrRequest(q)){
        if(classifyUrl(linkUrls[0]).kind==='video'&&(isRecreateRequest(q)||isEditRequest(q))){
          try{
            setBusyLabel('🎬 লিংকের ভিডিও নামানো হচ্ছে…');
            const resp=await fetch(linkUrls[0]);
            if(!resp.ok)throw Object.assign(new Error('ভিডিও নামানো যায়নি'),{status:resp.status});
            const blob=await resp.blob();
            if(blob.size>80*1024*1024)throw new Error('ভিডিও অনেক বড়');
            const att2=await processFile(new File([blob],'link-video.mp4',{type:blob.type||'video/mp4'}));
            if(isRecreateRequest(q))await doRecreate(withQ,q,att2);
            else await doEditVideo(withQ,q,att2);
            return;
          }catch{/* download blocked: link reader below still opens it */}
        }
        await doLink(withQ,q,linkUrls);return;
      }
      // 🎬 studio chat commands (agent operates the studio)
      if(!att){const scmd=parseStudioCommand(q);
        if(scmd){setStudioCmd({cmd:scmd,nonce:Date.now()});setView('studio');
          pushDone(withQ,{role:'assistant',
            content:'🎬 কার্টুন স্টুডিও খুলে দিয়েছি'+
              (scmd.type==='export'?' — প্রজেক্ট থেকে ভিডিও তৈরি হচ্ছে':
               scmd.type==='minutes'?' — ভিডিও '+scmd.minutes+' মিনিটের করা হয়েছে':
               scmd.type==='open'?' — গল্প, দৃশ্য, ক্যারেক্টার, গান সব সাজাতে পারবেন':
               ' — কাজটা করা হয়েছে')+'।',
            by:'কার্টুন স্টুডিও',expert:'🎬 পরিচালক'});
          return;}}
      // 🧰 tool chat commands
      if(!att&&isCalcRequest(q)){
        const expr=q.replace(/^(হিসাব|ক্যালকুলেটর|calc)[:：]?/i,'').replace(/[=？?]$/,'').trim();
        let out; try{out='🧮 '+expr+' = '+calc(expr).toLocaleString('bn-BD')}
        catch(e){out='⚠️ '+friendlyError(e)}
        pushDone(withQ,{role:'assistant',content:out,by:'ক্যালকুলেটর',expert:'🧰 টুলস'});return;
      }
      if(!att&&isQrRequest(q)){
        const data=q.replace(/qr\s*(বানাও|তৈরি|দাও|কোড)|কিউআর\s*(বানাও|তৈরি|দাও|কোড)?/gi,'').replace(/^[:：]/,'').trim()||urls[0]||'';
        if(data){pushDone(withQ,{role:'assistant',content:'🔳 QR কোড তৈরি হয়েছে — স্ক্যান করলেই খুলবে।',
          image:qrUrl(data),by:'QR টুল',expert:'🧰 টুলস'});return}
      }
      if(!att&&isPasswordRequest(q)){
        const pw=genPassword(16);
        pushDone(withQ,{role:'assistant',content:'🔑 শক্ত পাসওয়ার্ড তৈরি:\n'+pw+'\nনিরাপদ জায়গায় রাখুন, কারো সঙ্গে ভাগ করবেন না।',
          by:'পাসওয়ার্ড টুল',expert:'🧰 টুলস'});return;
      }
      if(!att&&isPaletteRequest(q)){
        const hex=(q.match(/#[0-9a-f]{6}/i)||[])[0]||randomBaseColor();
        pushDone(withQ,{role:'assistant',content:'🎨 রঙের প্যালেট ('+hex+' থেকে):\n'+palette(hex).join('  '),
          by:'প্যালেট টুল',expert:'🧰 টুলস'});return;
      }
      if(!att&&isTranslateRequest(q)&&q.length>12){
        const to=/ইংরেজি|english/i.test(q)?'en':/আরবি|arabic/i.test(q)?'ar':/হিন্দি|hindi/i.test(q)?'hi':'bn';
        const from=to==='bn'?'en':'bn';
        const text=q.replace(/অনুবাদ\s*(করো|করুন|দাও)?|translate|ইংরেজিতে|বাংলায়|আরবিতে|হিন্দিতে/gi,'')
          .replace(/^[:：]/,'').trim();
        if(text){setBusyLabel('🌐 অনুবাদ হচ্ছে…');
          let out; try{out=await translateFree(text,from,to)}
          catch{out=await translateFallback(text,from,to)}
          pushDone(withQ,{role:'assistant',content:'🌐 '+out,by:'অনুবাদ টুল',expert:'🧰 টুলস'});return}
      }
      if(!att&&/সারসংক্ষেপ|summar/i.test(q)&&q.length>80){
        setBusyLabel('📋 সারসংক্ষেপ হচ্ছে…');
        const out=await summarizeText(q.replace(/^.*?সারসংক্ষেপ\s*(করো|করুন|দাও)?[:：]?/,''));
        pushDone(withQ,{role:'assistant',content:'📋 '+out,by:'সারসংক্ষেপ টুল',expert:'🧰 টুলস'});return;
      }
      if(!att&&/টুলস|ছবি এডিট|pdf টুল|নোট|কাজের তালিকা/i.test(q)&&q.length<40){
        setView('tools');
        pushDone(withQ,{role:'assistant',content:'🧰 টুলস স্ক্রিন খুলে দিয়েছি — ছবি এডিটর, PDF, QR, ক্যালকুলেটর, নোট, কাজের তালিকা সহ ১৪টা টুল আছে।',
          by:'টুলস',expert:'🧰 টুলস'});return;
      }
      if(att?.kind==='video'&&isRecreateRequest(q)){await doRecreate(withQ,q,att);return}
      if(att?.kind==='video'&&(isEditRequest(q)||isVideoMakeRequest(q))){await doEditVideo(withQ,q,att);return}
      if(!att&&isCharacterRequest(q)){if(isVideoMakeRequest(q))setPendingVideo(q);doPropose(withQ,q,'character');return}
      if(!att&&isBackgroundRequest(q)){doPropose(withQ,q,'background');return}
      if(!att&&isVideoMakeRequest(q)){await doMakeVideo(withQ,q);return}
      if(!att&&isVoiceRequest(q)){await doVoice(withQ,q);return}
      if(isImageRequest(q)&&!att){
        const url=imageUrl(q.replace(/ছবি\s*(বানাও|তৈরি করো|দাও|আঁকো)/g,'').trim()||q);
        const done={...withQ,msgs:[...withQ.msgs,{role:'assistant',content:'🖼 ছবি তৈরি হয়েছে। ছবিতে চাপ দিলে বড় দেখা যাবে, নিচে ডাউনলোডও আছে।',image:url,by:'ফ্রি ছবি AI'}]};
        setChats(prev=>[done,...prev.filter(x=>x.id!==c.id)]); return;
      }
      if(att?.images?.length){
        try{
          const v=await askVision(att.images,(att.kind==='video'?'এগুলো একটা ভিডিওর ফ্রেম। ভিডিওতে কী হচ্ছে বর্ণনা করো। ':'ছবিটা দেখে বর্ণনা করো। ')+(q||'কী আছে এতে?'));
          const done={...withQ,msgs:[...withQ.msgs,{role:'assistant',content:v.text,by:v.by,ms:v.ms}]};
          setChats(prev=>[done,...prev.filter(x=>x.id!==c.id)]); return;
        }catch(e){/* vision busy: honest fallback below */}
      }
      const hist=withQ.msgs.slice(-12).map(m=>({role:m.role,content:m.content}));
      if(att)hist.push({role:'user',content:`ব্যবহারকারী ফাইল দিয়েছেন। ${att.summary}\n${att.text?('ভেতরের লেখা:\n'+att.text.slice(0,8000)):'(ছবি/ভিডিও সরাসরি দেখা যাচ্ছে না এখন — সৎভাবে বলো)'}\nপ্রশ্ন: ${q||'এই ফাইলে কী আছে, সারসংক্ষেপ দাও'}`});
      const cacheKey='acb.cache.'+q;
      const timeSensitive=/আজ|এখন|খবর|দাম|আবহাওয়া|today|news|price|weather/i.test(q);
      const cachedRaw=!att&&q.length<200&&!timeSensitive?load(cacheKey,null):null;
      const cached=cachedRaw&&Date.now()-(cachedRaw.at||0)<7*864e5?cachedRaw:null;
      const expert=pickExpert(q||att?.summary||'');
      const expertChoice=choice==='auto'?(MODEL_PREFS[expert.modelPref]||MODEL_PREFS.general)[0]:choice;
      let know=''; try{know=(await import('./knowledge.js')).knowledgePrompt(q)}catch{}
      const {text,by,ms}=cached?{...cached,text:correctBengali(cached.text),by:cached.by}:await ask(hist,{choice:expertChoice,keys,system:expert.system+'\n'+BASE_SYSTEM+memoryPrompt(memory,q)+know,onStatus:(id,s)=>setStatus(p=>({...p,[id]:s})),
        onWait:()=>setBusyLabel(WAIT_LABEL)});
      if(!cached&&!att&&q.length<200)try{localStorage.setItem(cacheKey,JSON.stringify({text,by,at:Date.now()}))}catch{}
      const done={...withQ,msgs:[...withQ.msgs,{role:'assistant',content:text,by,ms,expert:expert.emoji+' '+expert.name_bn}]};
      setChats(prev=>[done,...prev.filter(x=>x.id!==c.id)]);
    }catch(e){
      const done=isCancelled(e)
        ?{...withQ,msgs:[...withQ.msgs,{role:'assistant',content:'⏹ ভিডিও বানানো থামানো হয়েছে। আবার বললেই নতুন করে শুরু হবে — রেফারেন্স দেখা থাকলে দ্রুত হবে।',by:'সিস্টেম'}]}
        :{...withQ,msgs:[...withQ.msgs,{role:'assistant',content:'⚠️ '+friendlyError(e),by:'সিস্টেম',error:true,retry:q}]};
      setChats(prev=>[done,...prev.filter(x=>x.id!==c.id)]);
    }finally{setBusy(false);setBusyLabel('AI লিখছে…')}
  }
  async function selfCheck(auto=false){
    if(upgradeBusy)return; setUpgradeBusy(true);
    try{
      const diag=diagnostics({status,agentLog,memory,chats,tasks,srv});
      const {text,by}=await askRaw([{role:'user',content:selfCheckPrompt(diag)}],
        {choice,keys,system:'তুমি অ্যাপের উন্নতি পরীক্ষক। শুধু JSON তালিকা দাও।',
         onStatus:(id,st)=>setStatus(p=>({...p,[id]:st}))});
      const sugg=parseSuggestions(text);
      setUpgrade(u=>({...u,lastCheck:new Date().toDateString(),suggestions:sugg,
        log:[{at:new Date().toISOString(),text:'🔍 নিজের পরীক্ষা শেষ ('+by+') — '+sugg.length+'টা উন্নতির প্রস্তাব'},...(u.log||[])].slice(0,40)}));
      const small=sugg.find(x=>x.small);
      if(auto&&upgrade.auto&&small){
        upLog('🤖 অটো আপগ্রেড চালু — ছোট উন্নতি নিজে করছি: '+small.title_bn);
        await implementUpgrade(small);
      }
    }catch(e){upLog('⚠️ নিজের পরীক্ষা হয়নি: '+friendlyError(e))}
    finally{setUpgradeBusy(false)}
  }
  async function implementUpgrade(sugg){
    if(agentBusy)return;
    setView('agent'); setGoal(upgradeGoal(sugg));
    upLog('🛠 উন্নতি শুরু: '+sugg.title_bn);
    // run directly with the recipe goal
    stopRef.current=false; setAgentBusy(true);
    const g=upgradeGoal(sugg);
    setAgentLog(prev=>[...prev,{kind:'goal',text:'🎯 নিজের আপগ্রেড: '+sugg.title_bn}]);
    try{
      const st=await runAgent({goal:g,repo:SELF_REPO,rules,token:ghToken.trim(),keys,choice,
        memoryText:memoryPrompt(memory,g),
        onStatus:(id,st2)=>setStatus(p=>({...p,[id]:st2})),
        shouldStop:()=>stopRef.current,
        onLog:e=>setAgentLog(prev=>[...prev,e])});
      upLog(st?.done?'✅ আপগ্রেড কাজ শেষ — নতুন APK তৈরি হলে আপডেট বাটনে পাবেন':'⏳ আপগ্রেড অসম্পূর্ণ — কাজ মোডের লগ দেখুন');
      setMemory(m=>addNote(m,'নিজের আপগ্রেড: '+sugg.title_bn+' — '+(st?.done?'শেষ':'অসম্পূর্ণ'),'কাজ','আপগ্রেড'));
    }catch(e){upLog('⚠️ আপগ্রেড হয়নি: '+friendlyError(e))}
    finally{setAgentBusy(false)}
  }
  async function startTeam(){
    const g=goal.trim(); if(!g||agentBusy)return;
    stopRef.current=false; setAgentBusy(true); setTeamResult('');
    setAgentLog(prev=>[...prev,{kind:'goal',text:'👥 টিমের কাজ: '+g}]);
    try{
      const r=await runTeam({task:g,keys,choice,rules,memoryText:memoryPrompt(memory,g),
        onStatus:(id,st)=>setStatus(p=>({...p,[id]:st})),
        shouldStop:()=>stopRef.current,
        onLog:e=>setAgentLog(prev=>[...prev,e])});
      setTeamResult(r.text);
      setTasks(prev=>[{goal:g,repo:'৫০০ বিশেষজ্ঞ টিম',at:new Date().toISOString(),done:true,files:[]},...prev]);
      setMemory(m=>addNote(m,'টিমের কাজ: '+g+' — শেষ ('+r.team.map(e=>e.name_bn).join(', ')+')','কাজ','টিম'));
    }catch(e){setAgentLog(prev=>[...prev,{kind:'error',text:'⚠️ '+friendlyError(e)}])}
    finally{setAgentBusy(false)}
  }
  async function startAgent(){
    const g=goal.trim(); if(!g||agentBusy)return;
    stopRef.current=false; setAgentBusy(true);
    setAgentLog(prev=>[...prev,{kind:'goal',text:'🎯 কাজ: '+g},
      {kind:'step',text:'👥 এই কাজের টিম: '+pickTeam(g).map(e=>e.emoji+' '+e.name_bn).join(', ')}]);
    try{
      const st=await runAgent({goal:g,repo:repo.trim(),rules,token:ghToken.trim(),keys,choice,memoryText:memoryPrompt(memory,g),
        onStatus:(id,st)=>setStatus(p=>({...p,[id]:st})),
        shouldStop:()=>stopRef.current,
        onLog:e=>setAgentLog(prev=>[...prev,e])});
      setTasks(prev=>[{goal:g,repo:repo.trim(),at:new Date().toISOString(),done:!!st?.done,
        files:st?.filesChanged||[]},...prev]);
      setMemory(m=>addNote(m,`কাজ: ${g} (${repo.trim()}) — ${st?.done?'শেষ':'অসম্পূর্ণ'}${st?.filesChanged?.length?', ফাইল: '+st.filesChanged.join(', '):''}`,'কাজ','কাজ মোড'));
    }catch(e){setAgentLog(prev=>[...prev,{kind:'error',text:'⚠️ '+friendlyError(e)}])}
    finally{setAgentBusy(false)}
  }
  const dot=s=>s==='healthy'?'🟢':s==='limited'||s==='error'?'🔴':s==='trying'?'🟡':'⚪';
  return <div className="app">
    <header>
      {view!=='chat'
        ?<button className="icon" aria-label="চ্যাটে ফিরুন"
            onClick={()=>{setMenuOpen(false);setView('chat')}}>←</button>
        :null}
      <div className="htitle">
        <h1>{view==='chat'?'AI Chat Board':
          (PAGES.find(p=>p.id===view)?.label||'AI Chat Board')}</h1>
        <small>v{APP_VERSION} • ফ্রি AI • সব মনে রাখে</small></div>
      {view==='chat'&&<button className="icon" aria-label="নতুন চ্যাট"
        onClick={newChat}>＋</button>}
      <button className="icon dots" aria-label="মেনু"
        aria-expanded={menuOpen}
        onClick={()=>setMenuOpen(o=>!o)}>⋮</button>
    </header>
    {menuOpen&&<>
      <div className="menuback" onClick={()=>setMenuOpen(false)}/>
      <nav className="dotmenu" aria-label="সব পেজ">
        <button className="menuitem" onClick={()=>{setMenuOpen(false);newChat()}}>
          <span className="menuicon">✏️</span>
          <span><b>নতুন চ্যাট</b><small>নতুন কথোপকথন শুরু করুন</small></span>
        </button>
        {PAGES.map(p=><button key={p.id}
          className={'menuitem'+(view===p.id?' on':'')}
          onClick={()=>{setMenuOpen(false);setView(p.id)}}>
          <span className="menuicon">{p.icon}</span>
          <span><b>{p.label}</b><small>{p.desc}</small></span>
          {view===p.id&&<span className="menutick">✓</span>}
        </button>)}
      </nav>
    </>}
    {update&&<div className="updatebar">
      <b>🎉 নতুন আপডেট আছে: v{update.latest}</b>
      {update.notes_bn&&<p>{update.notes_bn}</p>}
      <p>অ্যাপ মুছতে হবে না — নতুন APK আগেরটার ওপরেই বসবে, চ্যাট/মেমোরি সব থাকবে।</p>
      {update.apkUrl?<a className="big dl" href={update.apkUrl} onClick={e=>{e.preventDefault();openExternal(update.apkUrl)}}>⬇ নতুন APK নামান ও আপডেট করুন</a>
        :<p>APK লিংক শীঘ্রই আসছে।</p>}
      <button className="big alt" onClick={()=>setUpdate(null)}>পরে করব</button>
    </div>}
    {view==='list'&&<main className="panel"><h2>আগের চ্যাট (সব সেভ থাকে)</h2>
      <input className="textin" placeholder="চ্যাট খুঁজুন…" value={memQ} onChange={e=>setMemQ(e.target.value)}/>
      <button className="big" onClick={newChat}>＋ নতুন চ্যাট</button>
      {chats.filter(c=>!memQ||c.title.includes(memQ)||(c.msgs||[]).some(m=>String(m.content).includes(memQ))).map(c=><div key={c.id} className="row"><button className="grow" onClick={()=>{setActive(c.id);setView('chat')}}>{c.title}</button>
      <button onClick={()=>{if(confirm('এই চ্যাট মুছবেন? মেমোরি কিন্তু থেকে যাবে।'))setChats(chats.filter(x=>x.id!==c.id))}}>🗑</button></div>)}
      {!chats.length&&<p>এখনো কোনো চ্যাট নেই।</p>}</main>}
    {view==='settings'&&<main className="panel"><h2>AI সেটিংস</h2>
      <label>মডেল বাছুন</label>
      <select value={choice} onChange={e=>setChoice(e.target.value)}>
        <option value="auto">অটো (সেরা — একটা সাড়া না দিলে পরেরটা)</option>
        {FREE_MODELS.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      <h3>🤖 AI তালিকা — মোট {FREE_MODELS.length}টা key-ছাড়া + {srv.reduce((a,p)=>a+p.models.length,0)}টা সার্ভার মডেল চালু ({srv.length}/{SERVER_PROVIDERS.length} প্রোভাইডার বসানো, মোট {SERVER_PROVIDERS.reduce((a,p)=>a+p.models.length,0)}টা সার্ভার মডেলের ব্যবস্থা)</h3>
      <p className="note">✅ সার্ভার মোড: সব ফ্রি AI-র key সার্ভারে বসানো, আপনাকে কিছুই বসাতে হবে না।</p>
      {srv.map(p=><p key={p.id}>{dot(status['srv-'+p.id])} {p.label} (সার্ভার) — {p.models.length} মডেল</p>)}
      <p className="note">সবগুলো অটো ঘুরবে — একটার লিমিট শেষ হলে পরেরটা, সারাদিন কাজ চলবে। 🟢 ঠিক 🔴 লিমিট 🟡 চলছে ⚪ পরীক্ষা হয়নি</p>
      {FREE_MODELS.map(m=><p key={m.id}>{dot(status[m.id])} {m.label}</p>)}
      <h3>নিজের ফ্রি key (ঐচ্ছিক — আরো লিমিট পেতে)</h3>
      {Object.entries(KEY_PROVIDERS).map(([pid,p])=><details key={pid} className="keybox"><summary><b>{p.label}</b> — নিজের key (ঐচ্ছিক)</summary>
        <b>{p.label}</b> ({p.models?.length||1} মডেল) <a href={p.keyUrl} onClick={e=>{e.preventDefault();openExternal(p.keyUrl)}}>ফ্রি key নিন</a><br/><small>{(p.models||[]).join(', ')}</small>
        {(keys[pid]||[]).map((k,i)=><p key={i}>{dot(status[`${pid}-${i}`])} {maskKey(k)} <button onClick={()=>setKeys({...keys,[pid]:keys[pid].filter((_,j)=>j!==i)})}>মুছুন</button></p>)}
        <textarea placeholder="প্রতি লাইনে একটা key বসান" id={'k-'+pid}/>
        <button className="big" onClick={()=>{const v=document.getElementById('k-'+pid).value.split('\n').map(s=>s.trim()).filter(Boolean);if(v.length)setKeys({...keys,[pid]:[...new Set([...(keys[pid]||[]),...v])]});document.getElementById('k-'+pid).value=''}}>key সেভ করুন</button>
      </details>)}
      <h3>🔌 যুক্ত সেবা — GitHub + Composio</h3>
      <div className="keybox">
        <p>🐙 <b>GitHub</b> — সার্ভার মোডে যুক্ত ✅ (repo-তে কোড, commit, APK বিল্ড)</p>
        <p>🔌 <b>Composio</b> — {compMsg||'Gmail/Drive/Sheets/Calendar/Slack/Notion/YouTube সহ ১,৫০০+ অ্যাপ'}</p>
        <button className="big alt" onClick={async()=>{try{const c=await composioStatus();
          setCompMsg(c.keySet?'🟢 সার্ভারে যুক্ত — 🔌 বাটনে গিয়ে অ্যাপগুলো একবার করে Connect করুন'
            :'🟡 key সার্ভারে বসানো বাকি — Muse বসিয়ে দিলেই চালু হবে')}
          catch(e){setCompMsg('⚠️ '+friendlyError(e))}}}>Composio অবস্থা দেখুন</button>
        <button className="big" onClick={()=>setView('composio')}>🔌 Composio অ্যাপগুলো খুলুন</button>
      </div>
      <h3>🐙 GitHub — সার্ভার মোড (ready) ✅</h3>
      <div className="keybox">
        <p>✅ সব তৈরি — আপনাকে কিছুই বসাতে হবে না। AI সার্ভারের মাধ্যমে আপনার GitHub প্রজেক্টে কাজ করবে।</p>
        <button className="big alt" onClick={async()=>{try{const h=await testServer();setGhMsg(h.tokenSet?'✅ সার্ভার ঠিক আছে, GitHub যুক্ত':'⚠️ সার্ভার চালু, token বসানো বাকি')}catch(e){setGhMsg('⚠️ '+friendlyError(e))}}}>সার্ভার পরীক্ষা করুন</button>
        {ghMsg&&<p>{ghMsg}</p>}
        <details><summary>অ্যাডভান্সড: নিজের token ব্যবহার (ঐচ্ছিক)</summary>
        <p>নিজের token বসালে সরাসরি সেটা দিয়ে কাজ হবে। token শুধু এই ফোনেই থাকবে।</p>
        <ol className="steps">
          <li><a href="https://github.com/settings/tokens" onClick={e=>{e.preventDefault();openExternal('https://github.com/settings/tokens')}}>github.com/settings/tokens</a> খুলুন</li>
          <li>Generate new token (classic) চাপুন</li>
          <li>নাম দিন, <b>repo</b> আর <b>workflow</b> দুই ঘরেই টিক দিন (APK বিল্ডের জন্য workflow লাগবে)</li>
          <li>Generate করে token কপি করে নিচে বসান</li>
        </ol>
        {ghToken&&<p>✅ token সেভ আছে: {maskKey(ghToken)} <button onClick={()=>{setGhToken('');setGhMsg('')}}>মুছুন</button></p>}
        <textarea placeholder="GitHub token বসান (ghp_…)" id="gh-token" rows={2}/>
        <button className="big" onClick={async()=>{const v=document.getElementById('gh-token').value.trim();if(v){setGhToken(v);document.getElementById('gh-token').value='';try{const u=await testToken(v);setGhMsg('✅ যুক্ত হয়েছে: @'+u.login)}catch(e){setGhMsg('⚠️ '+friendlyError(e))}}}}>token সেভ ও পরীক্ষা করুন</button>
        {ghToken&&<button className="big alt" onClick={async()=>{try{const u=await testToken(ghToken);setGhMsg('✅ ঠিক আছে: @'+u.login)}catch(e){setGhMsg('⚠️ '+friendlyError(e))}}}>আবার পরীক্ষা করুন</button>}
        </details>
      </div>
      <h3>📜 আমার নিয়ম (AI সব কাজে মানবে)</h3>
      <textarea rows={6} value={rules} onChange={e=>setRules(e.target.value)}/>
      <button className="big alt" onClick={()=>setRules(DEFAULT_RULES)}>আগের নিয়ম ফিরিয়ে আনুন</button>
      <p className="note">সৎ কথা: ফ্রি AI-র লিমিট আছে। এই অ্যাপ অনেকগুলো ফ্রি মডেল ঘুরিয়ে ব্যবহার করে, তাই সহজে থামে না — একটা সাড়া না দিলে অটোমেটিক পরেরটা উত্তর দেয়।</p>
    </main>}
    {view==='memory'&&<main className="panel"><h2>🧠 মেমোরি — সব মনে রাখে</h2>
      <p className="note">আগে-পরের সব চ্যাট ও কাজ থেকে তথ্য, পছন্দ আর নিয়ম এখানে থাকে। প্রতিটা চ্যাট/কাজে AI এগুলো দেখে উত্তর দেয়। মেমোরি ফোনে + <b>ক্লাউডে</b> দুই জায়গাতেই থাকে — চ্যাট মুছলে, অ্যাপ আপডেট করলে, এমনকি আবার ইনস্টল করলেও সব মনে থাকবে।</p>
      {cloudMsg&&<p className="note">{cloudMsg}</p>}
      <button className="big alt" onClick={async()=>{await cloudRestore(true);await cloudPush(true)}}>☁️ ক্লাউডের সঙ্গে এখনই মিলিয়ে নিন</button>
      <input className="textin" placeholder="মেমোরি খুঁজুন…" value={memQ} onChange={e=>setMemQ(e.target.value)}/>
      <textarea rows={2} id="mem-new" placeholder="নিজে মনে রাখতে লিখুন — যেমন: আমার দোকানের নাম ডেমো ফ্যাশন"/>
      <button className="big" onClick={()=>{const v=document.getElementById('mem-new').value.trim();if(v){setMemory(m=>addNote(m,v,'তথ্য','নিজে লিখেছেন'));document.getElementById('mem-new').value='';setMemMsg('✅ মনে রাখা হয়েছে')}}}>🧠 মনে রাখুন</button>
      {memMsg&&<p>{memMsg}</p>}
      <h3>মনে রাখা বিষয় ({memory.notes.length})</h3>
      {searchNotes(memory,memQ).map(n=><div key={n.id} className="row"><span className="grow"><b>[{n.kind}]</b> {n.text}<br/><small>{n.source} • {new Date(n.at).toLocaleDateString('bn-BD')}</small></span>
        <button onClick={()=>setMemory(m=>deleteNote(m,n))}>🗑</button></div>)}
      {!memory.notes.length&&<p>এখনো কিছু মনে রাখা হয়নি — চ্যাটে বলুন "মনে রাখো: …"</p>}
      <h3>আগের কাজ ({tasks.length})</h3>
      {tasks.map((t,i)=><p key={i}>{t.done?'✅':'⏳'} {t.goal} <small>({t.repo})</small></p>)}
      <h3>মেমোরি Export / Import</h3>
      <button className="big alt" onClick={()=>{const blob=new Blob([exportMemory(memory,chats,tasks)],{type:'application/json'});
        const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ai-chat-board-memory.json';a.click();
        setMemMsg('✅ মেমোরি ফাইল নামানো হয়েছে — যত্নে রাখুন')}}>⬇ মেমোরি Export করুন</button>
      <textarea rows={3} id="mem-import" placeholder="Export করা JSON এখানে বসিয়ে Import চাপুন"/>
      <button className="big alt" onClick={()=>{try{const r=importMemory(document.getElementById('mem-import').value);
        setMemory(r.memory);if(r.chats)setChats(r.chats);if(r.tasks)setTasks(r.tasks);
        setMemMsg('✅ মেমোরি Import হয়েছে: '+r.memory.notes.length+' বিষয়')}catch(e){setMemMsg('⚠️ '+friendlyError(e))}}}>⬆ মেমোরি Import করুন</button>
      <h3>সব মেমোরি মোছা (আলাদা বাটন)</h3>
      <p className="note">চ্যাট মোছা আর মেমোরি মোছা আলাদা। এটা চাপলে ফোন + ক্লাউড দুই জায়গা থেকেই সব মেমোরি মুছে যাবে।</p>
      <button className="big stop" onClick={async()=>{
        if(!confirm('সত্যিই সব মেমোরি মুছবেন? ফোন ও ক্লাউড দুই জায়গা থেকেই মুছে যাবে।'))return;
        if(!confirm('আবার নিশ্চিত করুন — এটা ফেরানো যাবে না।'))return;
        setMemory({notes:[],deleted:[],migrated:true});
        try{await deleteCloudMemory();setMemMsg('🗑 সব মেমোরি মোছা হয়েছে (ফোন + ক্লাউড)')}
        catch(e){setMemMsg('ফোনের মেমোরি মোছা হয়েছে, ক্লাউডে হয়নি')}
      }}>🗑 সব মেমোরি মুছুন</button>
    </main>}
    {view==='upgrade'&&<main className="panel"><h2>🔄 নিজে নিজে আপগ্রেড</h2>
      <p className="note">অ্যাপ প্রতিদিন একবার নিজের অবস্থা (ভুল, লিমিট, মেমোরি) দেখে উন্নতির প্রস্তাব দেয়। ছোট ঠিকঠাক নিজে GitHub-এ করে নতুন APK বিল্ড পর্যন্ত এগিয়ে নেয়। নতুন APK আগেরটার ওপরেই বসবে — অ্যাপ মুছতে হবে না, মেমোরি থাকবে।</p>
      <p>বর্তমান version: <b>v{APP_VERSION}</b></p>
      <button className="big alt" onClick={async()=>{
        try{const u=await checkUpdate();
          if(u.newer){setUpdate(u);setUpdateMsg('🎉 নতুন version v'+u.latest+' আছে — উপরে বাটন দেখুন')}
          else setUpdateMsg('✅ আপনার অ্যাপই সবশেষ version (v'+u.current+')');
        }catch(e){setUpdateMsg('⚠️ '+friendlyError(e))}}}>🔍 আপডেট আছে কিনা দেখুন</button>
      {updateMsg&&<p>{updateMsg}</p>}
      <label className="row" style={{alignItems:'center'}}>
        <input type="checkbox" checked={!!upgrade.auto} style={{width:26,height:26}}
          onChange={e=>setUpgrade(u=>({...u,auto:e.target.checked}))}/>
        <span className="grow">🤖 অটো আপগ্রেড চালু (ছোট উন্নতি নিজে নিজে করবে)</span>
      </label>
      <button className="big" disabled={upgradeBusy} onClick={()=>selfCheck(false)}>
        {upgradeBusy?'পরীক্ষা চলছে…':'🔍 এখনই নিজের পরীক্ষা করুন'}</button>
      {!!upgrade.suggestions?.length&&<><h3>উন্নতির প্রস্তাব</h3>
        {upgrade.suggestions.map((sg,i)=><div key={i} className="keybox">
          <b>{sg.small?'🟢 ছোট':'🟡 বড়'} — {sg.title_bn}</b>
          <p>{sg.detail_bn}</p>
          <button className="big alt" disabled={agentBusy} onClick={()=>implementUpgrade(sg)}>🛠 এটা এখনই করো</button>
        </div>)}</>}
      <h3>আপগ্রেড লগ</h3>
      {(upgrade.log||[]).map((l,i)=><p key={i}>{l.text}<br/><small>{new Date(l.at).toLocaleString('bn-BD')}</small></p>)}
      {!upgrade.log?.length&&<p>এখনো কোনো পরীক্ষা হয়নি।</p>}
    </main>}
    {view==='team'&&<main className="panel"><h2>👥 ৫০০ বিশেষজ্ঞ এজেন্ট টিম</h2>
      <p className="note">প্রতিটা কাজে কোঅর্ডিনেটর উপযুক্ত ৫-১০ জন বিশেষজ্ঞ বেছে কাজ ভাগ করে দেয়, সবাই একসাথে নিজের সেরা মডেলে কাজ করে, শেষে কোঅর্ডিনেটর মিলিয়ে পেশাদার উত্তর দেয়। চ্যাটে প্রশ্ন করলেও সঠিক বিশেষজ্ঞই উত্তর দেবে — নাম দেখা যাবে।</p>
      {!!charLib.length&&<><h3>🎭 আমার ক্যারেক্টার লাইব্রেরি ({charLib.length})</h3>
      <div className="candgrid">{charLib.map((x,i)=><div key={i} className="cand"><img src={x.url} alt={x.name}/><span>{x.name}</span></div>)}</div></>}
      {!!bgLib.length&&<><h3>🖼 আমার ব্যাকগ্রাউন্ড লাইব্রেরি ({bgLib.length})</h3>
      <div className="candgrid">{bgLib.map((x,i)=><div key={i} className="cand"><img src={x.url} alt={x.name}/><span>{x.name}</span></div>)}</div></>}
      {CATEGORIES.map(c=><p key={c.name}>{c.emoji} <b>{c.name}</b> — {c.count} জন</p>)}
      <input className="textin" placeholder="বিশেষজ্ঞ খুঁজুন… (যেমন: ডাটা, কার্টুন, হিসাব)" value={teamQ} onChange={e=>setTeamQ(e.target.value)}/>
      {EXPERTS.filter(e=>!teamQ||(e.name_bn+e.name_en+e.category+e.keywords).toLowerCase().includes(teamQ.toLowerCase()))
        .slice(0,60).map(e=><div key={e.id} className="row"><span className="grow">{e.emoji} <b>{e.no}. {e.name_bn}</b> <small>({e.name_en})</small><br/>
          <small>{e.category} • মডেল: {e.modelPref}</small></span>
          <button onClick={()=>{setInput(e.name_bn+' হিসেবে সাহায্য করুন: ');setView('chat')}}>জিজ্ঞেস করুন</button></div>)}
    </main>}
    {view==='agent'&&<main className="panel"><h2>🛠 কাজ মোড (Agent)</h2>
      <p className="note">কাজ লিখে দিন — AI ধাপে ধাপে আপনার GitHub প্রজেক্টে কাজ করবে। এক AI-র লিমিট শেষ হলে আরেক AI সেখান থেকেই সঙ্গে সঙ্গে শুরু করবে, কাজ থামবে না। ✅ GitHub সার্ভার মোডে যুক্ত — কিছু বসাতে হবে না।</p>
      <div className="row">
        <button className="grow" style={workMode==='github'?{background:'#0e7c66'}:{}} onClick={()=>setWorkMode('github')}>🛠 GitHub কাজ</button>
        <button className="grow" style={workMode==='team'?{background:'#0e7c66'}:{}} onClick={()=>setWorkMode('team')}>👥 ৫০০ বিশেষজ্ঞ টিম</button>
      </div>
      {workMode==='team'&&<p className="note">টিম মোড: কোঅর্ডিনেটর ৫-১০ জন বিশেষজ্ঞ বেছে কাজ ভাগ করবে, সবাই একসাথে কাজ করে মিলিয়ে পেশাদার উত্তর দেবে — যেকোনো প্রশ্ন/কাজ।</p>}
      <label>Repo (owner/name)</label>
      <input className="textin" value={repo} onChange={e=>setRepo(e.target.value)} placeholder="mdirfanahmedrabbe-design/My-would-"/>
      <label>কাজটা লিখুন</label>
      <textarea rows={3} value={goal} onChange={e=>setGoal(e.target.value)} placeholder="যেমন: আমার জন্য একটা হিসাবের অ্যাপ বানাও, GitHub-এ নতুন repo করে APK তৈরি করে দাও"/>
      {!agentBusy?<button className="big" onClick={workMode==='team'?startTeam:startAgent} disabled={!goal.trim()}>{workMode==='team'?'👥 টিম দিয়ে কাজ শুরু করুন':'▶ কাজ শুরু করুন'}</button>
        :<button className="big stop" onClick={()=>{stopRef.current=true}}>⏹ কাজ থামান</button>}
      <div className="agentlog">
        {agentLog.map((e,i)=><div key={i}><p className={'log-'+e.kind}>{e.text}{e.url&&<> <a href={e.url} onClick={ev=>{ev.preventDefault();openExternal(e.url)}}>commit দেখুন</a></>}{e.by&&<small> ({e.by})</small>}</p>
          {e.image&&<><img loading="lazy" className="chatimg" src={e.image} alt="ছবি" onClick={()=>setFullImg(e.image)}/><button className="dlbtn" onClick={()=>saveDownload(e.image,'ai-chat-board-image.jpg')}>⬇ ছবি ডাউনলোড</button></>}
{e.video&&String(e.video).startsWith('blob:')
            ?<VideoPlayer src={e.video} poster={e.videoPoster} fileName={e.videoName}/>
            :e.video&&extractMedia(e.video).map((md,j)=>md.type==='youtube'
            ?<YouTubeCard key={j} id={md.id} thumbnail={md.thumbnail}/>
            :<video key={j} className="chatvid" src={md.url} controls/>)}
          {!!e.candidates?.length&&<div className="candgrid">{e.candidates.map(cd=>
            <button key={cd.no} className="cand" onClick={()=>{pickCandidate(cd);
              setAgentLog(prev=>[...prev,{kind:'done',text:'✅ নম্বর '+cd.no+' বাছাই হয়েছে, লাইব্রেরিতে সেভ। কাজ এগিয়ে নিতে আবার ▶ চাপুন।'}]);
              setGoal(g=>(g?g+'\n':'')+'বাছাই করা '+(cd.kind==='character'?'ক্যারেক্টার':'ব্যাকগ্রাউন্ড')+' নম্বর '+cd.no+' ব্যবহার করো: '+cd.url);}}>
              <img src={cd.url} alt={'অপশন '+cd.no}/><span>{cd.no} নম্বর — এটা বাছুন</span></button>)}</div>}
          {e.audio&&<><audio className="chataudio" src={e.audio} controls/>
            <button className="dlbtn" onClick={()=>saveDownload(e.audio,'ai-chat-board-voice.mp3')}>⬇ ভয়েস ডাউনলোড</button></>}</div>)}
        {agentBusy&&<p className="typing">AI কাজ করছে…</p>}
      </div>
      {teamResult&&<div className="keybox"><h3>👥 টিমের চূড়ান্ত উত্তর</h3>
        <div style={{whiteSpace:'pre-wrap',lineHeight:1.65}}>{teamResult}</div>
        <button className="big alt" onClick={()=>copyText(teamResult)}>📋 উত্তর কপি করুন</button></div>}
      {!!agentLog.length&&<button className="big alt" onClick={()=>setAgentLog([])}>লগ মুছুন</button>}
    </main>}
    {view==='studio'&&<React.Suspense fallback={<main className="panel"><p>🎬 কার্টুন স্টুডিও খুলছে…</p></main>}>
      <Studio command={studioCmd}
        onProjectsChange={ps=>setStudioProjects(
          mergeProjects(ps,studioProjects))}/></React.Suspense>}
    {view==='characters'&&<React.Suspense fallback={<main className="panel"><p>🎭 ক্যারেক্টার লাইব্রেরি খুলছে…</p></main>}>
      <Characters onChange={setCharacters}
        onUse={c=>{setCharLib(prev=>[{name:c.name,url:c.img},
          ...prev.filter(x=>x.name!==c.name)].slice(0,20));
          setInput('"'+c.name+'" ক্যারেক্টার দিয়ে ২ মিনিটের ভিডিও বানাও');
          setView('chat')}}/></React.Suspense>}
    {view==='composio'&&<React.Suspense fallback={<main className="panel"><p>🔌 Composio খুলছে…</p></main>}>
      <Composio onAsk={t=>{setGoal(t);setView('agent')}}/></React.Suspense>}
    {view==='tools'&&<React.Suspense fallback={<main className="panel"><p>🧰 টুলস খুলছে…</p></main>}>
      <Tools onSummarize={summarizeText} onTranslateFallback={translateFallback}/></React.Suspense>}
    {view==='training'&&<React.Suspense fallback={<main className="panel"><p>📚 ট্রেনিং লাইব্রেরি খুলছে…</p></main>}>
      <Training trainingLog={trainingLog} onLearn={learnFromLink}
        onUseLesson={l=>{setGoal(l.title+' — এই পাঠ অনুযায়ী আমার কাজটা করে দাও');setView('agent')}}/></React.Suspense>}
    {view==='chat'&&<>
      <main className="msgs">
        {!msgs.length&&<div className="welcome"><h2>কী জানতে চান?</h2>
        <p>নিচে লিখুন। সব ফিচার উপরে ডানদিকের ⋮ মেনুতে আছে।</p>
        {['বাংলায় একটা ছোট গল্প লিখুন',
          'ভিডিও বানাও: গরিব বউয়ের ভালো মন — গ্রামের গল্প',
          'যেকোনো লিংক পাঠালে খুলে দেখে বলব ভেতরে কী আছে']
          .map(s=><button key={s} className="chip"
            onClick={()=>setInput(s)}>{s}</button>)}</div>}
        {msgs.map((m,i)=><div key={i} className={'msg '+m.role}><div className="bubble">{m.link?cleanLinkAnswer(m.content):m.content}
          {m.file&&<div className="filecard">{cleanTechnicalText(m.file.summary)}
            {!!m.file.frames?.length&&<div className="frames">{m.file.frames.map((f,j)=><img key={j} src={f} alt="ফ্রেম" onClick={()=>setFullImg(f)}/>)}</div>}</div>}
          {m.image&&<><img loading="lazy" className="chatimg" src={m.image} alt="ছবি" onClick={()=>setFullImg(m.image)}/>
          <button className="dlbtn" onClick={()=>saveDownload(m.image,'ai-chat-board-image.jpg')}>⬇ ছবি ডাউনলোড</button></>}
{!!m.candidates?.length&&<div className="candgrid">{m.candidates.map(cd=>
            <button key={cd.no} className="cand" onClick={()=>pickCandidate(cd)}>
              <img src={cd.url} alt={'অপশন '+cd.no}/><span>{cd.no} নম্বর — এটা বাছুন</span></button>)}</div>}
          {m.video&&<VideoPlayer src={m.video} poster={m.videoPoster} fileName={m.videoName}/>}
          {m.audio&&<><audio className="chataudio" src={m.audio} controls/>
          <button className="dlbtn" onClick={()=>saveDownload(m.audio,'ai-chat-board-voice.mp3')}>⬇ ভয়েস ডাউনলোড (MP3)</button></>}
          {m.link&&<div className="linkcard">
            {m.link.thumbnail&&m.link.kind!=='image'&&m.link.kind!=='youtube'&&<img loading="lazy" className="chatimg" src={m.link.thumbnail} alt="লিংকের ছবি" onClick={()=>setFullImg(m.link.thumbnail)}/>}
            {m.link.kind==='youtube'
              ?<YouTubeCard id={m.link.id} url={m.link.url} embed={m.link.embed} thumbnail={m.link.thumbnail} title={m.link.title}/>
              :m.link.embed&&!embedBlocked()?<iframe className="chatvid" src={m.link.embed} allowFullScreen title="লিংকের ভিডিও"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"/>:null}
            {!!m.link.frames?.length&&<div className="frames">{m.link.frames.map((f,j)=><img key={j} src={f} alt="ফ্রেম" onClick={()=>setFullImg(f)}/>)}</div>}
            {m.link.title&&<div className="linktitle">{cleanTechnicalText(m.link.title)}</div>}
            {m.link.author&&<div><small>{cleanTechnicalText(m.link.author)}</small></div>}
            {!m.link.title&&<div>{cleanLinkSummary(m.link)}</div>}
            {cleanLinkNote(m.link.note_bn)&&<div className="linknote">ℹ️ {cleanLinkNote(m.link.note_bn)}</div>}
            <a className="dlbtn" href={m.link.url} target="_blank" rel="noreferrer" onClick={e=>{e.preventDefault();openExternal(m.link.url)}}>🔗 মূল লিংক খুলুন</a>
          </div>}
          {!m.link&&extractMedia(m.content).map((md,j)=>md.type==='image'
            ?<img key={j} className="chatimg" src={md.url} alt="ছবি" onClick={()=>setFullImg(md.url)}/>
            :md.type==='video'?<video key={j} preload="metadata" className="chatvid" src={md.url} controls playsInline/>
            :<YouTubeCard key={j} id={md.id} thumbnail={md.thumbnail}/>)}
          </div>
          {m.role==='assistant'&&<div className="meta"><span>{m.expert?'👤 '+m.expert+' • ':''}🤖 {cleanByLabel(m.by)}{m.ms?` • ${(m.ms/1000).toFixed(1)} সেকেন্ড`:''}</span>
          <button onClick={()=>{copyText(m.content);setCopied(i);setTimeout(()=>setCopied(''),1500)}}>{copied===i?'✅ কপি হয়েছে':'📋 কপি'}</button>
          {m.error&&m.retry&&<button onClick={()=>{setInput(m.retry)}}>🔁 আবার চেষ্টা</button>}</div>}
        </div>)}
        {busy&&<div className="msg assistant"><div className="bubble typing">
          {job?<>
            <div>{job.label}</div>
            <div className="jobmeta">ধাপ {job.step.toLocaleString('bn-BD')}/{job.steps.toLocaleString('bn-BD')}
              {' • '}কেটেছে {job.elapsed.toLocaleString('bn-BD')} সেকেন্ড
              {' • '}প্রতিটা ধাপের সময়সীমা আছে, আটকে থাকবে না</div>
            <div className="jobbar"><span style={{width:Math.round(job.step/job.steps*100)+'%'}}/></div>
            <button className="dlbtn stopbtn" onClick={()=>{
              jobTokenRef.current?.cancel();
              setBusyLabel('⏹ থামানো হচ্ছে…');
              setJob(j=>j?{...j,label:'⏹ থামানো হচ্ছে…'}:j);
            }}>⏹ ভিডিও বানানো থামান</button>
          </>:busyLabel}
        </div></div>}
        <div ref={endRef}/>
      </main>
{attach&&<div className="attachbar">{attach.dataUrl?<img src={attach.dataUrl} alt=""/>:<span style={{fontSize:26}}>📄</span>}<span>{attach.summary||attach.name}</span>
        <button onClick={()=>setAttach(null)}>✕</button></div>}
      <footer>
        <label className="icon attachbtn" title="ছবি/ভিডিও/ফাইল দিন">📎<input type="file" accept="image/*,video/*,.pdf,.txt,.md,.json,.csv,.zip" hidden
          onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;
            setAttach({name:f.name,size:f.size,summary:'⏳ ফাইল পড়ছি…',images:[]});
            try{setAttach(await processFile(f))}catch(err){setAttach({name:f.name,size:f.size,summary:'⚠️ ফাইল পড়া যায়নি',images:[]})}}}/></label>
        <textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="প্রশ্ন বা যেকোনো লিংক লিখুন…"
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}}} rows={2}/>
        <button className="send" onClick={send} disabled={busy||(!input.trim()&&!attach)}>পাঠান ➤</button>
      </footer>
    </>}
    {fullImg&&<div className="fullimg" onClick={()=>setFullImg('')}><img src={fullImg} alt="বড় ছবি"/></div>}
  </div>;
}
