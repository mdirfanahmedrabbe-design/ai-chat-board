import React,{useEffect,useRef,useState} from 'react';
import {FREE_MODELS,KEY_PROVIDERS,ask,askRaw,askVision,maskKey,BASE_SYSTEM} from './ai.js';
import {processFile} from './files.js';
import {loadMemory,saveMemory,addNote,learnFromText,memoryPrompt,searchNotes,exportMemory,importMemory,notesFromSummary} from './memory.js';
import {runAgent,DEFAULT_RULES} from './agent.js';
import {testToken,testServer} from './github.js';
import {imageUrl,isImageRequest,extractMedia} from './media.js';
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
export default function App(){
  const [chats,setChats]=useState(()=>load('acb.chats',[]));
  const [active,setActive]=useState(()=>load('acb.active',null));
  const [input,setInput]=useState(''); const [busy,setBusy]=useState(false);
  const [choice,setChoice]=useState(()=>load('acb.choice','auto'));
  const [keys,setKeys]=useState(()=>load('acb.keys',{}));
  const [status,setStatus]=useState({});
  const [view,setView]=useState('chat'); const [copied,setCopied]=useState('');
  const [ghToken,setGhToken]=useState(()=>load('acb.ghtoken',''));
  const [rules,setRules]=useState(()=>load('acb.rules',DEFAULT_RULES));
  const [ghMsg,setGhMsg]=useState('');
  const [goal,setGoal]=useState(''); const [repo,setRepo]=useState(()=>load('acb.repo','mdirfanahmedrabbe-design/My-would-'));
  const [agentLog,setAgentLog]=useState(()=>load('acb.agentlog',[]));
  const [agentBusy,setAgentBusy]=useState(false); const stopRef=useRef(false);
  const [memory,setMemory]=useState(()=>loadMemory());
  const [tasks,setTasks]=useState(()=>load('acb.tasks',[]));
  const [memQ,setMemQ]=useState(''); const [memMsg,setMemMsg]=useState('');
  const [attach,setAttach]=useState(null); const [fullImg,setFullImg]=useState('');
  const endRef=useRef(null);
  useEffect(()=>{localStorage.setItem('acb.chats',JSON.stringify(chats))},[chats]);
  useEffect(()=>{localStorage.setItem('acb.active',JSON.stringify(active))},[active]);
  useEffect(()=>{localStorage.setItem('acb.choice',JSON.stringify(choice))},[choice]);
  useEffect(()=>{localStorage.setItem('acb.keys',JSON.stringify(keys))},[keys]);
  useEffect(()=>{localStorage.setItem('acb.ghtoken',JSON.stringify(ghToken))},[ghToken]);
  useEffect(()=>{localStorage.setItem('acb.rules',JSON.stringify(rules))},[rules]);
  useEffect(()=>{localStorage.setItem('acb.repo',JSON.stringify(repo))},[repo]);
  useEffect(()=>{localStorage.setItem('acb.agentlog',JSON.stringify(agentLog.slice(-80)))},[agentLog]);
  useEffect(()=>{saveMemory(memory)},[memory]);
  useEffect(()=>{localStorage.setItem('acb.tasks',JSON.stringify(tasks.slice(0,50)))},[tasks]);
  // first v3 run: learn from all old chats (আগের সব চ্যাট মনে রাখা)
  useEffect(()=>{if(!memory.migrated){let m={...memory,migrated:true};
    for(const c of chats)for(const msg of c.msgs||[])if(msg.role==='user')m=learnFromText(m,msg.content,'আগের চ্যাট');
    setMemory(m);}},[]);
  useEffect(()=>{endRef.current?.scrollIntoView({behavior:'smooth'})},[chats,busy]);
  // back button: view history
  useEffect(()=>{history.pushState({view},'');const f=e=>setView(e.state?.view||'chat');addEventListener('popstate',f);return()=>removeEventListener('popstate',f)},[view]);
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
  async function send(){
    const q=input.trim(); if((!q&&!attach)||busy)return; setInput(''); setBusy(true); if(q)setMemory(m=>learnFromText(m,q));
    const att=attach; setAttach(null);
    let c=chat; if(!c){c={id:Date.now()+'',title:q.slice(0,40),msgs:[]};setActive(c.id)}
    const withQ={...c,title:c.msgs.length?c.title:(q||'ছবি').slice(0,40),msgs:[...c.msgs,{role:'user',content:q||'এই ফাইলটা দেখো',image:att?.dataUrl||'',file:att?{name:att.name,summary:att.summary,frames:att.frames||[]}:null}]};
    setChats(prev=>[withQ,...prev.filter(x=>x.id!==c.id)]);
    try{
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
      const cacheKey='acb.cache.'+q; const cached=!att&&q.length<200?load(cacheKey,null):null;
      const {text,by,ms}=cached?{...cached,by:cached.by+' (ক্যাশ)'}:await ask(hist,{choice,keys,system:BASE_SYSTEM+memoryPrompt(memory,q),onStatus:(id,s)=>setStatus(p=>({...p,[id]:s}))});
      if(!cached&&!att&&q.length<200)try{localStorage.setItem(cacheKey,JSON.stringify({text,by}))}catch{}
      const done={...withQ,msgs:[...withQ.msgs,{role:'assistant',content:text,by,ms}]};
      setChats(prev=>[done,...prev.filter(x=>x.id!==c.id)]);
    }catch(e){
      const done={...withQ,msgs:[...withQ.msgs,{role:'assistant',content:'⚠️ '+e.message,by:'সিস্টেম'}]};
      setChats(prev=>[done,...prev.filter(x=>x.id!==c.id)]);
    }finally{setBusy(false)}
  }
  async function startAgent(){
    const g=goal.trim(); if(!g||agentBusy)return;
    stopRef.current=false; setAgentBusy(true);
    setAgentLog(prev=>[...prev,{kind:'goal',text:'🎯 কাজ: '+g}]);
    try{
      const st=await runAgent({goal:g,repo:repo.trim(),rules,token:ghToken.trim(),keys,choice,memoryText:memoryPrompt(memory,g),
        onStatus:(id,st)=>setStatus(p=>({...p,[id]:st})),
        shouldStop:()=>stopRef.current,
        onLog:e=>setAgentLog(prev=>[...prev,e])});
      setTasks(prev=>[{goal:g,repo:repo.trim(),at:new Date().toISOString(),done:!!st?.done,
        files:st?.filesChanged||[]},...prev]);
      setMemory(m=>addNote(m,`কাজ: ${g} (${repo.trim()}) — ${st?.done?'শেষ':'অসম্পূর্ণ'}${st?.filesChanged?.length?', ফাইল: '+st.filesChanged.join(', '):''}`,'কাজ','কাজ মোড'));
    }catch(e){setAgentLog(prev=>[...prev,{kind:'error',text:'⚠️ '+e.message}])}
    finally{setAgentBusy(false)}
  }
  const dot=s=>s==='healthy'?'🟢':s==='limited'||s==='error'?'🔴':s==='trying'?'🟡':'⚪';
  return <div className="app">
    <header>
      <button className="icon" onClick={()=>setView(view==='list'?'chat':'list')}>☰</button>
      <div><h1>AI Chat Board</h1><small>ফ্রি AI • সব মনে রাখে • APK বানায়</small></div>
      <button className="icon" title="কাজ মোড" onClick={()=>setView(view==='agent'?'chat':'agent')}>🛠</button>
      <button className="icon" title="মেমোরি" onClick={()=>setView(view==='memory'?'chat':'memory')}>🧠</button>
      <button className="icon" onClick={newChat}>＋</button>
      <button className="icon" onClick={()=>setView(view==='settings'?'chat':'settings')}>⚙️</button>
    </header>
    {view==='list'&&<main className="panel"><h2>আগের চ্যাট (সব সেভ থাকে)</h2>
      <input className="textin" placeholder="চ্যাট খুঁজুন…" value={memQ} onChange={e=>setMemQ(e.target.value)}/>
      <button className="big" onClick={newChat}>＋ নতুন চ্যাট</button>
      {chats.filter(c=>!memQ||c.title.includes(memQ)||(c.msgs||[]).some(m=>String(m.content).includes(memQ))).map(c=><div key={c.id} className="row"><button className="grow" onClick={()=>{setActive(c.id);setView('chat')}}>{c.title}</button>
      <button onClick={()=>setChats(chats.filter(x=>x.id!==c.id))}>🗑</button></div>)}
      {!chats.length&&<p>এখনো কোনো চ্যাট নেই।</p>}</main>}
    {view==='settings'&&<main className="panel"><h2>AI সেটিংস</h2>
      <label>মডেল বাছুন</label>
      <select value={choice} onChange={e=>setChoice(e.target.value)}>
        <option value="auto">অটো (সেরা — একটা ব্যস্ত হলে পরেরটা)</option>
        {FREE_MODELS.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      <h3>🤖 AI তালিকা — মোট {FREE_MODELS.length}টা key-ছাড়া ফ্রি মডেল + {Object.values(KEY_PROVIDERS).reduce((a,p)=>a+(p.models?.length||1),0)}টা ঐচ্ছিক key মডেল</h3>
      <p className="note">সবগুলো অটো ঘুরবে — একটার লিমিট শেষ হলে পরেরটা, সারাদিন কাজ চলবে। 🟢 ঠিক 🔴 লিমিট 🟡 চলছে ⚪ পরীক্ষা হয়নি</p>
      {FREE_MODELS.map(m=><p key={m.id}>{dot(status[m.id])} {m.label}</p>)}
      <h3>নিজের ফ্রি key (ঐচ্ছিক — আরো লিমিট পেতে)</h3>
      {Object.entries(KEY_PROVIDERS).map(([pid,p])=><div key={pid} className="keybox">
        <b>{p.label}</b> ({p.models?.length||1} মডেল) <a href={p.keyUrl} target="_blank">ফ্রি key নিন</a><br/><small>{(p.models||[]).join(', ')}</small>
        {(keys[pid]||[]).map((k,i)=><p key={i}>{dot(status[`${pid}-${i}`])} {maskKey(k)} <button onClick={()=>setKeys({...keys,[pid]:keys[pid].filter((_,j)=>j!==i)})}>মুছুন</button></p>)}
        <textarea placeholder="প্রতি লাইনে একটা key বসান" id={'k-'+pid}/>
        <button className="big" onClick={()=>{const v=document.getElementById('k-'+pid).value.split('\n').map(s=>s.trim()).filter(Boolean);if(v.length)setKeys({...keys,[pid]:[...new Set([...(keys[pid]||[]),...v])]});document.getElementById('k-'+pid).value=''}}>key সেভ করুন</button>
      </div>)}
      <h3>🐙 GitHub — সার্ভার মোড (ready) ✅</h3>
      <div className="keybox">
        <p>✅ সব তৈরি — আপনাকে কিছুই বসাতে হবে না। AI সার্ভারের মাধ্যমে আপনার GitHub প্রজেক্টে কাজ করবে।</p>
        <button className="big alt" onClick={async()=>{try{const h=await testServer();setGhMsg(h.tokenSet?'✅ সার্ভার ঠিক আছে, GitHub যুক্ত':'⚠️ সার্ভার চালু, token বসানো বাকি')}catch(e){setGhMsg('⚠️ '+e.message)}}}>সার্ভার পরীক্ষা করুন</button>
        {ghMsg&&<p>{ghMsg}</p>}
        <details><summary>অ্যাডভান্সড: নিজের token ব্যবহার (ঐচ্ছিক)</summary>
        <p>নিজের token বসালে সরাসরি সেটা দিয়ে কাজ হবে। token শুধু এই ফোনেই থাকবে।</p>
        <ol className="steps">
          <li><a href="https://github.com/settings/tokens" target="_blank">github.com/settings/tokens</a> খুলুন</li>
          <li>Generate new token (classic) চাপুন</li>
          <li>নাম দিন, <b>repo</b> আর <b>workflow</b> দুই ঘরেই টিক দিন (APK বিল্ডের জন্য workflow লাগবে)</li>
          <li>Generate করে token কপি করে নিচে বসান</li>
        </ol>
        {ghToken&&<p>✅ token সেভ আছে: {maskKey(ghToken)} <button onClick={()=>{setGhToken('');setGhMsg('')}}>মুছুন</button></p>}
        <textarea placeholder="GitHub token বসান (ghp_…)" id="gh-token" rows={2}/>
        <button className="big" onClick={async()=>{const v=document.getElementById('gh-token').value.trim();if(v){setGhToken(v);document.getElementById('gh-token').value='';try{const u=await testToken(v);setGhMsg('✅ যুক্ত হয়েছে: @'+u.login)}catch(e){setGhMsg('⚠️ '+e.message)}}}}>token সেভ ও পরীক্ষা করুন</button>
        {ghToken&&<button className="big alt" onClick={async()=>{try{const u=await testToken(ghToken);setGhMsg('✅ ঠিক আছে: @'+u.login)}catch(e){setGhMsg('⚠️ '+e.message)}}}>আবার পরীক্ষা করুন</button>}
        </details>
      </div>
      <h3>📜 আমার নিয়ম (AI সব কাজে মানবে)</h3>
      <textarea rows={6} value={rules} onChange={e=>setRules(e.target.value)}/>
      <button className="big alt" onClick={()=>setRules(DEFAULT_RULES)}>আগের নিয়ম ফিরিয়ে আনুন</button>
      <p className="note">সৎ কথা: ফ্রি AI-র লিমিট আছে। এই অ্যাপ অনেকগুলো ফ্রি মডেল ঘুরিয়ে ব্যবহার করে, তাই লিমিট সহজে শেষ হয় না — একটা ব্যস্ত হলে অটোমেটিক পরেরটা উত্তর দেয়।</p>
    </main>}
    {view==='memory'&&<main className="panel"><h2>🧠 মেমোরি — সব মনে রাখে</h2>
      <p className="note">আগে-পরের সব চ্যাট ও কাজ থেকে তথ্য, পছন্দ আর নিয়ম এখানে থাকে। প্রতিটা চ্যাট/কাজে AI এগুলো দেখে উত্তর দেয়। মেমোরি শুধু এই ফোনেই থাকে, অ্যাপ আপডেটেও মুছবে না।</p>
      <input className="textin" placeholder="মেমোরি খুঁজুন…" value={memQ} onChange={e=>setMemQ(e.target.value)}/>
      <textarea rows={2} id="mem-new" placeholder="নিজে মনে রাখতে লিখুন — যেমন: আমার দোকানের নাম ডেমো ফ্যাশন"/>
      <button className="big" onClick={()=>{const v=document.getElementById('mem-new').value.trim();if(v){setMemory(m=>addNote(m,v,'তথ্য','নিজে লিখেছেন'));document.getElementById('mem-new').value='';setMemMsg('✅ মনে রাখা হয়েছে')}}}>🧠 মনে রাখুন</button>
      {memMsg&&<p>{memMsg}</p>}
      <h3>মনে রাখা বিষয় ({memory.notes.length})</h3>
      {searchNotes(memory,memQ).map(n=><div key={n.id} className="row"><span className="grow"><b>[{n.kind}]</b> {n.text}<br/><small>{n.source} • {new Date(n.at).toLocaleDateString('bn-BD')}</small></span>
        <button onClick={()=>setMemory(m=>({...m,notes:m.notes.filter(x=>x.id!==n.id)}))}>🗑</button></div>)}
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
        setMemMsg('✅ মেমোরি Import হয়েছে: '+r.memory.notes.length+' বিষয়')}catch(e){setMemMsg('⚠️ '+e.message)}}}>⬆ মেমোরি Import করুন</button>
    </main>}
    {view==='agent'&&<main className="panel"><h2>🛠 কাজ মোড (Agent)</h2>
      <p className="note">কাজ লিখে দিন — AI ধাপে ধাপে আপনার GitHub প্রজেক্টে কাজ করবে। এক AI-র লিমিট শেষ হলে আরেক AI সেখান থেকেই সঙ্গে সঙ্গে শুরু করবে, কাজ থামবে না। ✅ GitHub সার্ভার মোডে যুক্ত — কিছু বসাতে হবে না।</p>
      <label>Repo (owner/name)</label>
      <input className="textin" value={repo} onChange={e=>setRepo(e.target.value)} placeholder="mdirfanahmedrabbe-design/My-would-"/>
      <label>কাজটা লিখুন</label>
      <textarea rows={3} value={goal} onChange={e=>setGoal(e.target.value)} placeholder="যেমন: আমার জন্য একটা হিসাবের অ্যাপ বানাও, GitHub-এ নতুন repo করে APK তৈরি করে দাও"/>
      {!agentBusy?<button className="big" onClick={startAgent} disabled={!goal.trim()}>▶ কাজ শুরু করুন</button>
        :<button className="big stop" onClick={()=>{stopRef.current=true}}>⏹ কাজ থামান</button>}
      <div className="agentlog">
        {agentLog.map((e,i)=><div key={i}><p className={'log-'+e.kind}>{e.text}{e.url&&<> <a href={e.url} target="_blank">commit দেখুন</a></>}{e.by&&<small> ({e.by})</small>}</p>
          {e.image&&<><img className="chatimg" src={e.image} alt="ছবি" onClick={()=>setFullImg(e.image)}/><a className="dlbtn" href={e.image} download target="_blank">⬇ ছবি ডাউনলোড</a></>}
          {e.video&&extractMedia(e.video).map((md,j)=>md.type==='youtube'
            ?<iframe key={j} className="chatvid" src={md.url} allowFullScreen title="ভিডিও"/>
            :<video key={j} className="chatvid" src={md.url} controls/>)}</div>)}
        {agentBusy&&<p className="typing">AI কাজ করছে…</p>}
      </div>
      {!!agentLog.length&&<button className="big alt" onClick={()=>setAgentLog([])}>লগ মুছুন</button>}
    </main>}
    {view==='chat'&&<>
      <main className="msgs">
        {!msgs.length&&<div className="welcome"><h2>কী জানতে চান?</h2><p>গল্প, পড়াশোনা, ব্যবসা, লেখা, কোড — সব প্রশ্ন করুন। কোনো key লাগবে না।</p>
        {['বাংলায় একটা ছোট গল্প লিখুন','ছবি বানাও: গ্রামের মাঠে পাঞ্জাবি-টুপি পরা ছেলে, কার্টুন স্টাইল','অ্যাপের ডিজাইন সাজাও — আমার অ্যাপটা কেমন হবে, রঙ/পেজ/বাটন সাজিয়ে অপশন দাও','মডেল বাছাই — কোন মডেল/ধরন ভালো হবে, সুবিধা-অসুবিধাসহ বুঝিয়ে দাও'].map(s=><button key={s} className="chip" onClick={()=>setInput(s)}>{s}</button>)}</div>}
        {msgs.map((m,i)=><div key={i} className={'msg '+m.role}><div className="bubble">{m.content}
          {m.file&&<div className="filecard">{m.file.summary}
            {!!m.file.frames?.length&&<div className="frames">{m.file.frames.map((f,j)=><img key={j} src={f} alt="ফ্রেম" onClick={()=>setFullImg(f)}/>)}</div>}</div>}
          {m.image&&<><img className="chatimg" src={m.image} alt="ছবি" onClick={()=>setFullImg(m.image)}/>
          <a className="dlbtn" href={m.image} download target="_blank">⬇ ছবি ডাউনলোড</a></>}
          {extractMedia(m.content).map((md,j)=>md.type==='image'
            ?<img key={j} className="chatimg" src={md.url} alt="ছবি" onClick={()=>setFullImg(md.url)}/>
            :md.type==='video'?<video key={j} className="chatvid" src={md.url} controls/>
            :<iframe key={j} className="chatvid" src={md.url} allowFullScreen title="ভিডিও"/>)}
          </div>
          {m.role==='assistant'&&<div className="meta"><span>🤖 {m.by}{m.ms?` • ${(m.ms/1000).toFixed(1)} সেকেন্ড`:''}</span>
          <button onClick={()=>{navigator.clipboard?.writeText(m.content);setCopied(i);setTimeout(()=>setCopied(''),1500)}}>{copied===i?'✅ কপি হয়েছে':'📋 কপি'}</button></div>}
        </div>)}
        {busy&&<div className="msg assistant"><div className="bubble typing">AI লিখছে…</div></div>}
        <div ref={endRef}/>
      </main>
{attach&&<div className="attachbar">{attach.dataUrl?<img src={attach.dataUrl} alt=""/>:<span style={{fontSize:26}}>📄</span>}<span>{attach.summary||attach.name}</span>
        <button onClick={()=>setAttach(null)}>✕</button></div>}
      <footer>
        <label className="icon attachbtn" title="ছবি/ভিডিও/ফাইল দিন">📎<input type="file" accept="image/*,video/*,.pdf,.txt,.md,.json,.csv,.zip" hidden
          onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;
            setAttach({name:f.name,size:f.size,summary:'⏳ ফাইল পড়ছি…',images:[]});
            try{setAttach(await processFile(f))}catch(err){setAttach({name:f.name,size:f.size,summary:'⚠️ ফাইল পড়া যায়নি: '+err.message,images:[]})}}}/></label>
        <textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="প্রশ্ন লিখুন…"
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}} rows={2}/>
        <button className="send" onClick={send} disabled={busy||(!input.trim()&&!attach)}>পাঠান ➤</button>
      </footer>
    </>}
    {fullImg&&<div className="fullimg" onClick={()=>setFullImg('')}><img src={fullImg} alt="বড় ছবি"/></div>}
  </div>;
}
