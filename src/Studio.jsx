// 🎬 Cartoon Studio (v4.0) — full studio inside the app, STPro-style dark:
// library (backgrounds/characters/music), stage canvas centre with
// moving-talking puppets, scene settings, timeline at the bottom.
// Mobile-first (3GB phone): lazy-loaded, drawn backgrounds by default,
// AI images only on demand, chunked export via studio.js engine.
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {friendlyErrorBn} from './clean.js';
import {CHARACTERS,VOICE_PRESETS,VILLAGE_STYLE,drawStudioFrame,
  loadStudioImage,renderScenesVideo,makeVoice,characterCandidates,
  villageStoryboardPrompt,parseStoryboard,scenesFromText,
  startMusic} from './studio.js';
import {ACTIONS,TRANSITIONS,CAMERAS,MUSIC,SFX,BACKGROUNDS,ASPECTS,
  newProject,newScene,normalizeProject,totalSeconds,fmtDuration,
  applyMinutesTarget,projectToScenes,loadProjects,saveProjects,
  applyStudioCommand} from './studioProject.js';
import {imageUrl,saveDownload} from './media.js';
import {askRaw} from './ai.js';
import {loadLibrary} from './rig.js';
import {createCancelToken,isCancelled} from './pipeline.js';

const bn=n=>Number(n).toLocaleString('bn-BD');
async function fileToDataUrl(file,max=800){
  const url=URL.createObjectURL(file);
  try{
    const img=await loadStudioImage(url,15000);
    if(!img)throw new Error('ছবি পড়া যায়নি');
    const sc=Math.min(1,max/Math.max(img.width,img.height));
    const c=document.createElement('canvas');
    c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',0.82);
  }finally{URL.revokeObjectURL(url)}
}

export default function Studio({command,onProjectsChange}){
  const [projects,setProjects]=useState(()=>loadProjects());
  const [proj,setProj]=useState(()=>projects[0]||newProject());
  const [sel,setSel]=useState(0);
  const [tab,setTab]=useState('scene'); // scene|library|story|project
  const [playing,setPlaying]=useState(false);
  const [msg,setMsg]=useState('');
  const [busy,setBusy]=useState('');
  const [progress,setProgress]=useState('');
  const [result,setResult]=useState(null);
  const canvasRef=useRef(null);
  const playRef=useRef({raf:0,start:0,scene:0});
  const imgCache=useRef(new Map());
  const cancelRef=useRef(null);
  const scene=proj.scenes[Math.min(sel,proj.scenes.length-1)]||proj.scenes[0];
  const total=useMemo(()=>totalSeconds(proj),[proj]);

  const update=(p,save=true)=>{
    const np=normalizeProject({...p,updatedAt:new Date().toISOString()});
    setProj(np);
    if(save){
      setProjects(prev=>{
        const list=[np,...prev.filter(x=>x.id!==np.id)];
        const r=saveProjects(list);
        onProjectsChange?.(r.projects);
        return r.projects.length?r.projects:list;
      });
    }
    return np;
  };
  const updateScene=(patch)=>{
    const scenes=proj.scenes.map((s,i)=>i===sel?{...s,...patch}:s);
    update({...proj,scenes});
  };
  const updateChar=(j,patch)=>{
    const characters=scene.characters.map((c,k)=>k===j?{...c,...patch}:c);
    updateScene({characters});
  };

  // chat commands from App (agent operates studio)
  useEffect(()=>{
    if(!command?.cmd)return;
    const cmd=command.cmd;
    if(cmd.type==='export'){doExport();return}
    if(cmd.type==='save'){update(proj);setMsg('💾 প্রজেক্ট সেভ হয়েছে (ফোন + ক্লাউড মেমোরি)');return}
    const np=applyStudioCommand(proj,cmd);
    update(np);setSel(0);
    setMsg('🎬 স্টুডিওতে করা হয়েছে: '+cmd.type+
      (cmd.minutes?' ('+bn(cmd.minutes)+' মিনিট)':''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[command?.nonce]);

  // ---- stage preview ----
  const cachedImg=async(src)=>{
    if(!src)return null;
    if(imgCache.current.has(src))return imgCache.current.get(src);
    const im=await loadStudioImage(src,20000);
    imgCache.current.set(src,im);
    return im;
  };
  const drawAt=async(si,t)=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const scenes=projectToScenes(proj);
    const s={...scenes[si]};
    s.bg=await cachedImg(s.bgImg||'');
    s.charImgs=await Promise.all((s.characters||[])
      .map(c=>cachedImg(c.img||'')));
    const ctx=canvas.getContext('2d');
    drawStudioFrame(ctx,canvas.width,canvas.height,s,si,t,proj.captions);
  };
  useEffect(()=>{ if(!playing)drawAt(sel,0.8); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [proj,sel,playing]);
  const stopPreview=()=>{
    cancelAnimationFrame(playRef.current.raf);setPlaying(false);
  };
  const playPreview=()=>{
    if(playing){stopPreview();return}
    setPlaying(true);
    const scenes=projectToScenes(proj);
    let si=sel,t0=performance.now();
    const step=async(now)=>{
      const s=scenes[si];if(!s){stopPreview();return}
      const t=(now-t0)/1000;
      if(t>=s.seconds){si++;t0=now;
        if(si>=scenes.length){stopPreview();setSel(0);return}
        setSel(si);}
      await drawAt(si,Math.min(t,s.seconds-0.01));
      playRef.current.raf=requestAnimationFrame(step);
    };
    playRef.current.raf=requestAnimationFrame(step);
  };
  useEffect(()=>()=>cancelAnimationFrame(playRef.current.raf),[]);

  // ---- story -> scenes (AI) ----
  const storyToScenes=async()=>{
    const story=proj.story.trim();
    if(!story){setMsg('আগে গল্পটা লিখুন (গল্প ট্যাবে)');return}
    setBusy('🤖 এজেন্টরা গল্প থেকে দৃশ্য সাজাচ্ছে…');
    try{
      const count=Math.max(2,Math.round(proj.targetMinutes*6));
      let raw='';
      try{raw=(await askRaw([{role:'user',
        content:villageStoryboardPrompt(story,count)}],
        {deadlineMs:45000,perAttemptMs:30000})).text}catch{}
      const made=raw?parseStoryboard(raw,scenesFromText(story,count),count)
        :scenesFromText(story,count);
      const scenes=made.map((m,i)=>{
        const base=newScene(i);
        return {...base,title:m.title||'',location:m.location||base.location,
          narration:m.narration||'',dialogue:m.dialogue||m.text||'',
          action:m.action||'talk',seconds:10,
          characters:base.characters.map((c,j)=>j===0
            ?{...c,name:m.character||c.name,action:m.action||'talk'}:c)};
      });
      update(applyMinutesTarget({...proj,scenes},proj.targetMinutes));
      setSel(0);setTab('scene');
      setMsg('✅ '+bn(scenes.length)+'টা দৃশ্য তৈরি — টাইমলাইনে দেখুন, বদলাতে পারবেন');
    }catch(e){setMsg('⚠️ '+friendlyErrorBn(e))}
    finally{setBusy('')}
  };

  // ---- export ----
  const doExport=async()=>{
    if(busy)return;
    setResult(null);setBusy('🎬 ভিডিও তৈরি হচ্ছে…');setProgress('');
    const token=createCancelToken();cancelRef.current=token;
    try{
      const r=await renderScenesVideo(projectToScenes(proj),{
        aspect:proj.aspect,captions:proj.captions,maxScenes:120,targetSeconds:Math.round(proj.targetMinutes*60),
        music:proj.music,musicVolume:proj.musicVolume,
        signal:token,onProgress:setProgress});
      setResult(r);
      setMsg('✅ ভিডিও তৈরি ('+bn(r.actualSeconds)+' সেকেন্ড, '+
        r.ext.toUpperCase()+') — '+r.qa.report_bn+' নিচে দেখুন ও ডাউনলোড করুন');
    }catch(e){
      setMsg(isCancelled(e)?'⏹ ভিডিও বানানো থামানো হয়েছে':'⚠️ '+friendlyErrorBn(e));
    }finally{setBusy('');setProgress('');cancelRef.current=null}
  };

  const previewVoice=async()=>{
    const text=scene.dialogue||scene.narration;
    if(!text){setMsg('আগে সংলাপ বা ভয়েসওভার লিখুন');return}
    setBusy('🎙 ভয়েস তৈরি হচ্ছে…');
    try{
      const preset=VOICE_PRESETS.find(v=>v.id===scene.characters[0]?.voice)
        ||VOICE_PRESETS[0];
      const v=await makeVoice(text,preset,{timeoutMs:30000});
      if(v.url){const a=new Audio(v.url);a.play().catch(()=>{})}
      setMsg('🎙 '+v.by);
    }catch(e){setMsg('⚠️ '+friendlyErrorBn(e))}
    finally{setBusy('')}
  };
  const previewMusic=()=>{
    try{
      const actx=new (window.AudioContext||window.webkitAudioContext)();
      const stop=startMusic(actx,actx.destination,
        {id:proj.music,volume:proj.musicVolume});
      setMsg('🎵 গান বাজছে… ৬ সেকেন্ড');
      setTimeout(()=>{stop();actx.close().catch(()=>{})},6000);
    }catch{setMsg('গান বাজানো যায়নি')}
  };

  const [W,H]=proj.aspect==='9:16'?[480,854]
    :proj.aspect==='1:1'?[640,640]:[854,480];

  return <main className="panel studio">
    <h2>🎬 কার্টুন স্টুডিও</h2>
    <p className="note">নিজের স্টুডিও: গল্প → দৃশ্য → ক্যারেক্টার/ব্যাকগ্রাউন্ড/
      ভয়েস/গান সাজান → প্রিভিউ → ভিডিও। সব ফ্রি, ক্যাপশন ছাড়া।
      মোট: <b>{fmtDuration(total)}</b> ({bn(proj.scenes.length)} দৃশ্য)</p>
    {msg&&<p className="keybox">{msg}</p>}
    {busy&&<p className="typing">{busy}</p>}
    {progress&&<p className="note">{progress}</p>}

    {/* stage */}
    <canvas ref={canvasRef} width={W} height={H} className="stage"/>
    <div className="row">
      <button className="grow" onClick={playPreview}>
        {playing?'⏸ প্রিভিউ থামান':'▶ প্রিভিউ চালান'}</button>
      <button className="grow" onClick={previewVoice}>🎙 ভয়েস শুনুন</button>
      <button className="grow" onClick={previewMusic}>🎵 গান শুনুন</button>
    </div>
    <div className="row">
      <button className="big grow" disabled={!!busy} onClick={doExport}>
        🎬 ভিডিও তৈরি করুন (এক্সপোর্ট)</button>
      {busy&&<button className="big stop" style={{width:'auto'}}
        onClick={()=>cancelRef.current?.cancel()}>⏹ থামান</button>}
    </div>
    {result&&<div className="keybox">
      <video className="chatvid" src={result.url} poster={result.poster||undefined}
        controls playsInline preload="metadata"/>
      <button className="big" onClick={()=>saveDownload(result.url,
        'cartoon-studio-'+Date.now()+'.'+result.ext)}>
        ⬇ ভিডিও ডাউনলোড ({result.ext.toUpperCase()})</button>
    </div>}

    {/* tabs */}
    <nav className="navrow" style={{margin:'10px -16px'}}>
      {[['scene','🎞 দৃশ্য'],['library','📚 লাইব্রেরি'],
        ['story','📖 গল্প'],['project','💾 প্রজেক্ট']]
        .map(([v,l])=><button key={v}
          className={'navbtn'+(tab===v?' on':'')}
          onClick={()=>setTab(v)}>{l}</button>)}
    </nav>

    {tab==='story'&&<div>
      <label>গল্প লিখুন (বা বিষয়)</label>
      <textarea rows={5} value={proj.story}
        placeholder="যেমন: গরিব বউয়ের ভালো মন — শাশুড়ি প্রথমে রাগী, শেষে বউয়ের ভালোবাসায় মন বদলে যায়, শিক্ষা থাকে"
        onChange={e=>update({...proj,story:e.target.value},false)}/>
      <label>ভিডিও কত মিনিটের হবে?</label>
      <div className="row">
        {[1,2,3,5,10].map(m=><button key={m} className="grow"
          style={proj.targetMinutes===m?{background:'#0e7c66'}:{}}
          onClick={()=>update(applyMinutesTarget(proj,m))}>
          {bn(m)} মিনিট</button>)}
      </div>
      <button className="big" disabled={!!busy} onClick={storyToScenes}>
        🤖 গল্প থেকে দৃশ্য সাজাও</button>
      <p className="note">স্টাইল: {VILLAGE_STYLE.name_bn} — হিজাব/পাঞ্জাবি-টুপির
        ক্যারেক্টার, গ্রামের ব্যাকগ্রাউন্ড, উষ্ণ মেয়ের ভয়েসওভার।</p>
    </div>}

    {tab==='library'&&<div>
      <h3>🖼 ব্যাকগ্রাউন্ড (দৃশ্য {bn(sel+1)}-এ বসবে)</h3>
      <div className="toolgrid">
        {BACKGROUNDS.map(b=><button key={b.id}
          className={'toolbtn'+(scene.bgId===b.id&&!scene.bgImg?' on':'')}
          onClick={()=>updateScene({bgId:b.id,location:b.name_bn,
            hue:b.hue,bgImg:'',bgPrompt:''})}>{b.name_bn}</button>)}
      </div>
      <div className="row">
        <button className="grow" onClick={()=>{
          const bg=BACKGROUNDS.find(b=>b.id===scene.bgId)||BACKGROUNDS[0];
          updateScene({bgImg:imageUrl(VILLAGE_STYLE.background_en+', '+bg.en,854,480)});
          setMsg('🖼 AI ব্যাকগ্রাউন্ড বসানো হয়েছে — প্রিভিউতে দেখুন');}}>
          🤖 AI ব্যাকগ্রাউন্ড বানাও</button>
        <label className="grow toolbtn" style={{textAlign:'center',cursor:'pointer'}}>
          ⬆ ছবি আপলোড
          <input type="file" accept="image/*" hidden onChange={async e=>{
            const f=e.target.files?.[0];if(!f)return;
            try{updateScene({bgImg:await fileToDataUrl(f)})}
            catch(err){setMsg('⚠️ '+friendlyErrorBn(err))}e.target.value=''}}/>
        </label>
      </div>
      <h3>🎭 ক্যারেক্টার (প্রথমজন বদলাবে) — লাইব্রেরি আগে</h3>
      <div className="candgrid" style={{gridTemplateColumns:'repeat(5,1fr)'}}>
        {[...loadLibrary()].sort((a,b)=>
          (b.rig?.uploaded?1:0)-(a.rig?.uploaded?1:0))
          .filter(c=>c.img).slice(0,15).map(c=><button key={c.id} className="cand"
          onClick={()=>updateChar(0,{name:c.name,img:''})}>
          <img src={c.img} alt={c.name}/>
          <span>{c.rig?.uploaded?'📤 ':''}{c.name}</span></button>)}
        {CHARACTERS.filter(c=>!loadLibrary().some(x=>x.name===c.name))
          .map(c=><button key={c.id} className="cand"
          onClick={()=>updateChar(0,{name:c.name,img:''})}>
          <img src={c.img} alt={c.name}/><span>{c.name}</span></button>)}
      </div>
      <div className="row">
        <button className="grow" onClick={()=>{
          const cand=characterCandidates(scene.characters[0]?.name||'গ্রামের মেয়ে',1)[0];
          if(cand)updateChar(0,{img:cand.url});
          setMsg('🎭 AI ক্যারেক্টার বসানো হয়েছে');}}>
          🤖 AI ক্যারেক্টার বানাও</button>
        <label className="grow toolbtn" style={{textAlign:'center',cursor:'pointer'}}>
          ⬆ ক্যারেক্টার আপলোড
          <input type="file" accept="image/*" hidden onChange={async e=>{
            const f=e.target.files?.[0];if(!f)return;
            try{updateChar(0,{img:await fileToDataUrl(f)})}
            catch(err){setMsg('⚠️ '+friendlyErrorBn(err))}e.target.value=''}}/>
        </label>
      </div>
      <h3>🎵 গান ও শব্দ</h3>
      <label>ব্যাকগ্রাউন্ড গান (অ্যাপের নিজের তৈরি সুর, ফ্রি)</label>
      <select value={proj.music}
        onChange={e=>update({...proj,music:e.target.value})}>
        {MUSIC.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      <label>গানের আওয়াজ: {bn(Math.round(proj.musicVolume*100))}%</label>
      <input type="range" min="0" max="1" step="0.05" style={{width:'100%'}}
        value={proj.musicVolume}
        onChange={e=>update({...proj,musicVolume:Number(e.target.value)},false)}/>
      <label>এই দৃশ্যের শব্দ (সাউন্ড এফেক্ট)</label>
      <select value={scene.sfx} onChange={e=>updateScene({sfx:e.target.value})}>
        {SFX.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}
      </select>
    </div>}

    {tab==='scene'&&<div>
      <h3>🎞 দৃশ্য {bn(sel+1)} সেটিংস</h3>
      <label>ভয়েসওভার (গল্প বলা)</label>
      <textarea rows={2} value={scene.narration}
        placeholder="উষ্ণ মেয়ের ভয়েসে বলা হবে…"
        onChange={e=>updateScene({narration:e.target.value})}/>
      <label>সংলাপ (ক্যারেক্টার বলবে, মুখ নড়বে)</label>
      <textarea rows={2} value={scene.dialogue}
        placeholder="যেমন: মা, আমি সব কাজ করে দিচ্ছি, আপনি বিশ্রাম নিন।"
        onChange={e=>updateScene({dialogue:e.target.value})}/>
      <div className="row">
        <div className="grow"><label>কাজ (অ্যাকশন)</label>
          <select value={scene.action} onChange={e=>updateScene({
            action:e.target.value,
            characters:scene.characters.map((c,j)=>j===0
              ?{...c,action:e.target.value}:c)})}>
            {ACTIONS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
          </select></div>
        <div className="grow"><label>দৈর্ঘ্য: {bn(scene.seconds)} সেকেন্ড</label>
          <input type="range" min="3" max="30" step="1" style={{width:'100%'}}
            value={scene.seconds}
            onChange={e=>updateScene({seconds:Number(e.target.value)})}/></div>
      </div>
      <div className="row">
        <div className="grow"><label>ট্রানজিশন</label>
          <select value={scene.transition}
            onChange={e=>updateScene({transition:e.target.value})}>
            {TRANSITIONS.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}
          </select></div>
        <div className="grow"><label>ক্যামেরা</label>
          <select value={scene.camera}
            onChange={e=>updateScene({camera:e.target.value})}>
            {CAMERAS.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}
          </select></div>
      </div>
      <h3>🎭 এই দৃশ্যের ক্যারেক্টার</h3>
      {scene.characters.map((c,j)=><div key={j} className="keybox">
        <div className="row">
          <select className="grow" value={c.name}
            onChange={e=>updateChar(j,{name:e.target.value,img:''})}>
            {[...new Set([...loadLibrary().map(x=>x.name),
              ...CHARACTERS.map(x=>x.name),c.name])]
              .map(n=><option key={n} value={n}>{n}</option>)}
          </select>
          <select className="grow" value={c.action}
            onChange={e=>updateChar(j,{action:e.target.value})}>
            {ACTIONS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
          {scene.characters.length>1&&<button onClick={()=>
            updateScene({characters:scene.characters.filter((_,k)=>k!==j)})}>🗑</button>}
        </div>
        <label>ভয়েস</label>
        <select value={c.voice} onChange={e=>updateChar(j,{voice:e.target.value})}>
          {VOICE_PRESETS.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}
        </select>
        <label>জায়গা (বাম↔ডান)</label>
        <input type="range" min="0.08" max="0.92" step="0.01" style={{width:'100%'}}
          value={c.x} onChange={e=>updateChar(j,{x:Number(e.target.value)})}/>
        <label>আকার</label>
        <input type="range" min="0.35" max="1" step="0.01" style={{width:'100%'}}
          value={c.size} onChange={e=>updateChar(j,{size:Number(e.target.value)})}/>
        <button className="toolbtn" onClick={()=>updateChar(j,{flip:!c.flip})}>
          ↔ মুখ ঘোরান {c.flip?'(ঘোরানো আছে)':''}</button>
      </div>)}
      {scene.characters.length<4&&<button className="big alt" onClick={()=>
        updateScene({characters:[...scene.characters,
          {name:CHARACTERS[scene.characters.length%10].name,img:'',
            x:0.5,size:0.65,flip:false,action:'idle',voice:'meye'}]})}>
        ＋ ক্যারেক্টার যোগ করুন</button>}
    </div>}

    {tab==='project'&&<div>
      <label>প্রজেক্টের নাম</label>
      <input className="textin" value={proj.name}
        onChange={e=>update({...proj,name:e.target.value},false)}/>
      <label>ভিডিওর আকার</label>
      <select value={proj.aspect}
        onChange={e=>update({...proj,aspect:e.target.value})}>
        {ASPECTS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
      </select>
      <label className="row" style={{alignItems:'center'}}>
        <input type="checkbox" checked={proj.captions}
          onChange={e=>update({...proj,captions:e.target.checked})}/>
        <span>ক্যাপশন বসাও (ডিফল্ট: ক্যাপশন নেই)</span></label>
      <button className="big" onClick={()=>{update(proj);
        setMsg('💾 সেভ হয়েছে — ফোনে + ক্লাউড মেমোরিতে')}}>
        💾 প্রজেক্ট সেভ করুন</button>
      <button className="big alt" onClick={()=>{
        const p=newProject();update(p);setSel(0);setResult(null);
        setMsg('🆕 নতুন প্রজেক্ট তৈরি')}}>🆕 নতুন প্রজেক্ট</button>
      <h3>আমার প্রজেক্ট ({bn(projects.length)})</h3>
      {projects.map(p=><div key={p.id} className="row">
        <button className="grow" onClick={()=>{setProj(normalizeProject(p));
          setSel(0);setResult(null)}}>
          {p.id===proj.id?'▶ ':''}{p.name} — {bn(p.scenes.length)} দৃশ্য,
          {' '}{fmtDuration(totalSeconds(p))}</button>
        <button onClick={()=>{if(confirm('প্রজেক্ট মুছবেন?')){
          const list=projects.filter(x=>x.id!==p.id);
          const r=saveProjects(list);setProjects(r.projects);
          onProjectsChange?.(r.projects)}}}>🗑</button>
      </div>)}
      <p className="note">চ্যাট থেকেও স্টুডিও চালানো যায়: "স্টুডিও খোলো",
        "স্টুডিওতে ৫ মিনিটের ভিডিও", "স্টুডিওতে দৃশ্য যোগ করো",
        "স্টুডিওতে গান বন্ধ করো", "স্টুডিও থেকে ভিডিও বানাও"।</p>
    </div>}

    {/* timeline */}
    <h3>🎞 টাইমলাইন — দৃশ্য বাছুন</h3>
    <div className="timeline">
      {proj.scenes.map((s,i)=><button key={s.id}
        className={'tlcard'+(i===sel?' on':'')}
        onClick={()=>{stopPreview();setSel(i)}}>
        <b>{bn(i+1)}</b>
        <span>{s.location||'দৃশ্য'}</span>
        <small>{bn(s.seconds)} সে. • {s.characters[0]?.name||''}</small>
      </button>)}
      <button className="tlcard add" onClick={()=>{
        const scenes=[...proj.scenes,newScene(proj.scenes.length)];
        update({...proj,scenes});setSel(scenes.length-1)}}>＋<span>দৃশ্য</span></button>
    </div>
    <div className="row">
      <button className="grow" disabled={sel===0} onClick={()=>{
        const scenes=[...proj.scenes];
        [scenes[sel-1],scenes[sel]]=[scenes[sel],scenes[sel-1]];
        update({...proj,scenes});setSel(sel-1)}}>⬅ আগে</button>
      <button className="grow" disabled={sel>=proj.scenes.length-1} onClick={()=>{
        const scenes=[...proj.scenes];
        [scenes[sel+1],scenes[sel]]=[scenes[sel],scenes[sel+1]];
        update({...proj,scenes});setSel(sel+1)}}>পরে ➡</button>
      <button className="grow" onClick={()=>{
        const copy=JSON.parse(JSON.stringify(scene));
        copy.id=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
        const scenes=[...proj.scenes];scenes.splice(sel+1,0,copy);
        update({...proj,scenes});setSel(sel+1)}}>⧉ কপি</button>
      <button className="grow" disabled={proj.scenes.length<=1} onClick={()=>{
        const scenes=proj.scenes.filter((_,i)=>i!==sel);
        update({...proj,scenes});setSel(Math.max(0,sel-1))}}>🗑 মুছুন</button>
    </div>
    <p className="note">সৎ সীমা: ফোনের 2D পাপেট অ্যানিমেশন — ক্যারেক্টার
      হাঁটে/কথা বললে মুখ নড়ে/হাত নাড়ে, কিন্তু স্টুডিওর হাতে-আঁকা
      কার্টুনের হুবহু মান নয়। লম্বা ভিডিও রেন্ডারে ততক্ষণই লাগে
      (স্ক্রিন অন রাখুন)। MP4 সাপোর্ট থাকলে MP4, নাহলে WebM।</p>
  </main>;
}
