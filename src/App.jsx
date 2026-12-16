import React,{useEffect,useRef,useState} from 'react';
import {FREE_MODELS,KEY_PROVIDERS,ask,maskKey} from './ai.js';
import {runAgent,DEFAULT_RULES} from './agent.js';
import {testToken} from './github.js';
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
  const endRef=useRef(null);
  useEffect(()=>{localStorage.setItem('acb.chats',JSON.stringify(chats))},[chats]);
  useEffect(()=>{localStorage.setItem('acb.active',JSON.stringify(active))},[active]);
  useEffect(()=>{localStorage.setItem('acb.choice',JSON.stringify(choice))},[choice]);
  useEffect(()=>{localStorage.setItem('acb.keys',JSON.stringify(keys))},[keys]);
  useEffect(()=>{localStorage.setItem('acb.ghtoken',JSON.stringify(ghToken))},[ghToken]);
  useEffect(()=>{localStorage.setItem('acb.rules',JSON.stringify(rules))},[rules]);
  useEffect(()=>{localStorage.setItem('acb.repo',JSON.stringify(repo))},[repo]);
  useEffect(()=>{localStorage.setItem('acb.agentlog',JSON.stringify(agentLog.slice(-80)))},[agentLog]);
  useEffect(()=>{endRef.current?.scrollIntoView({behavior:'smooth'})},[chats,busy]);
  // back button: view history
  useEffect(()=>{history.pushState({view},'');const f=e=>setView(e.state?.view||'chat');addEventListener('popstate',f);return()=>removeEventListener('popstate',f)},[view]);
  const chat=chats.find(c=>c.id===active);
  const msgs=chat?.msgs||[];
  function newChat(){const c={id:Date.now()+'',title:'নতুন চ্যাট',msgs:[]};setChats([c,...chats]);setActive(c.id);setView('chat')}
  async function send(){
    const q=input.trim(); if(!q||busy)return; setInput(''); setBusy(true);
    let c=chat; if(!c){c={id:Date.now()+'',title:q.slice(0,40),msgs:[]};setActive(c.id)}
    const withQ={...c,title:c.msgs.length?c.title:q.slice(0,40),msgs:[...c.msgs,{role:'user',content:q}]};
    setChats(prev=>[withQ,...prev.filter(x=>x.id!==c.id)]);
    try{
      const hist=withQ.msgs.slice(-12).map(m=>({role:m.role,content:m.content}));
      const {text,by}=await ask(hist,{choice,keys,onStatus:(id,s)=>setStatus(p=>({...p,[id]:s}))});
      const done={...withQ,msgs:[...withQ.msgs,{role:'assistant',content:text,by}]};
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
      await runAgent({goal:g,repo:repo.trim(),rules,token:ghToken.trim(),keys,choice,
        onStatus:(id,st)=>setStatus(p=>({...p,[id]:st})),
        shouldStop:()=>stopRef.current,
        onLog:e=>setAgentLog(prev=>[...prev,e])});
    }catch(e){setAgentLog(prev=>[...prev,{kind:'error',text:'⚠️ '+e.message}])}
    finally{setAgentBusy(false)}
  }
  const dot=s=>s==='healthy'?'🟢':s==='limited'||s==='error'?'🔴':s==='trying'?'🟡':'⚪';
  return <div className="app">
    <header>
      <button className="icon" onClick={()=>setView(view==='list'?'chat':'list')}>☰</button>
      <div><h1>AI Chat Board</h1><small>ফ্রি AI • key লাগবে না • অটো rotation</small></div>
      <button className="icon" title="কাজ মোড" onClick={()=>setView(view==='agent'?'chat':'agent')}>🛠</button>
      <button className="icon" onClick={newChat}>＋</button>
      <button className="icon" onClick={()=>setView(view==='settings'?'chat':'settings')}>⚙️</button>
    </header>
    {view==='list'&&<main className="panel"><h2>আগের চ্যাট</h2>
      <button className="big" onClick={newChat}>＋ নতুন চ্যাট</button>
      {chats.map(c=><div key={c.id} className="row"><button className="grow" onClick={()=>{setActive(c.id);setView('chat')}}>{c.title}</button>
      <button onClick={()=>setChats(chats.filter(x=>x.id!==c.id))}>🗑</button></div>)}
      {!chats.length&&<p>এখনো কোনো চ্যাট নেই।</p>}</main>}
    {view==='settings'&&<main className="panel"><h2>AI সেটিংস</h2>
      <label>মডেল বাছুন</label>
      <select value={choice} onChange={e=>setChoice(e.target.value)}>
        <option value="auto">অটো (সেরা — একটা ব্যস্ত হলে পরেরটা)</option>
        {FREE_MODELS.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      <h3>ফ্রি AI অবস্থা</h3>
      {FREE_MODELS.map(m=><p key={m.id}>{dot(status[m.id])} {m.label}</p>)}
      <h3>নিজের ফ্রি key (ঐচ্ছিক — আরো লিমিট পেতে)</h3>
      {Object.entries(KEY_PROVIDERS).map(([pid,p])=><div key={pid} className="keybox">
        <b>{p.label}</b> <a href={p.keyUrl} target="_blank">ফ্রি key নিন</a>
        {(keys[pid]||[]).map((k,i)=><p key={i}>{dot(status[`${pid}-${i}`])} {maskKey(k)} <button onClick={()=>setKeys({...keys,[pid]:keys[pid].filter((_,j)=>j!==i)})}>মুছুন</button></p>)}
        <textarea placeholder="প্রতি লাইনে একটা key বসান" id={'k-'+pid}/>
        <button className="big" onClick={()=>{const v=document.getElementById('k-'+pid).value.split('\n').map(s=>s.trim()).filter(Boolean);if(v.length)setKeys({...keys,[pid]:[...new Set([...(keys[pid]||[]),...v])]});document.getElementById('k-'+pid).value=''}}>key সেভ করুন</button>
      </div>)}
      <h3>🐙 GitHub যুক্ত করুন (কাজ মোডের জন্য)</h3>
      <div className="keybox">
        <p>AI আপনার GitHub প্রজেক্টে কাজ করতে হলে নিজের token লাগবে। token শুধু এই ফোনেই থাকবে।</p>
        <ol className="steps">
          <li><a href="https://github.com/settings/tokens" target="_blank">github.com/settings/tokens</a> খুলুন</li>
          <li>Generate new token (classic) চাপুন</li>
          <li>নাম দিন, <b>repo</b> ঘরে টিক দিন</li>
          <li>Generate করে token কপি করে নিচে বসান</li>
        </ol>
        {ghToken&&<p>✅ token সেভ আছে: {maskKey(ghToken)} <button onClick={()=>{setGhToken('');setGhMsg('')}}>মুছুন</button></p>}
        <textarea placeholder="GitHub token বসান (ghp_…)" id="gh-token" rows={2}/>
        <button className="big" onClick={async()=>{const v=document.getElementById('gh-token').value.trim();if(v){setGhToken(v);document.getElementById('gh-token').value='';try{const u=await testToken(v);setGhMsg('✅ যুক্ত হয়েছে: @'+u.login)}catch(e){setGhMsg('⚠️ '+e.message)}}}}>token সেভ ও পরীক্ষা করুন</button>
        {ghToken&&<button className="big alt" onClick={async()=>{try{const u=await testToken(ghToken);setGhMsg('✅ ঠিক আছে: @'+u.login)}catch(e){setGhMsg('⚠️ '+e.message)}}}>আবার পরীক্ষা করুন</button>}
        {ghMsg&&<p>{ghMsg}</p>}
      </div>
      <h3>📜 আমার নিয়ম (AI সব কাজে মানবে)</h3>
      <textarea rows={6} value={rules} onChange={e=>setRules(e.target.value)}/>
      <button className="big alt" onClick={()=>setRules(DEFAULT_RULES)}>আগের নিয়ম ফিরিয়ে আনুন</button>
      <p className="note">সৎ কথা: ফ্রি AI-র লিমিট আছে। এই অ্যাপ অনেকগুলো ফ্রি মডেল ঘুরিয়ে ব্যবহার করে, তাই লিমিট সহজে শেষ হয় না — একটা ব্যস্ত হলে অটোমেটিক পরেরটা উত্তর দেয়।</p>
    </main>}
    {view==='agent'&&<main className="panel"><h2>🛠 কাজ মোড (Agent)</h2>
      <p className="note">কাজ লিখে দিন — AI ধাপে ধাপে আপনার GitHub প্রজেক্টে কাজ করবে। এক AI-র লিমিট শেষ হলে আরেক AI সেখান থেকেই সঙ্গে সঙ্গে শুরু করবে, কাজ থামবে না। {!ghToken&&'⚠️ এখনো GitHub token বসানো নেই — পড়া যাবে, লিখতে সেটিংসে token বসান।'}</p>
      <label>Repo (owner/name)</label>
      <input className="textin" value={repo} onChange={e=>setRepo(e.target.value)} placeholder="mdirfanahmedrabbe-design/My-would-"/>
      <label>কাজটা লিখুন</label>
      <textarea rows={3} value={goal} onChange={e=>setGoal(e.target.value)} placeholder="যেমন: My-would- repo-তে README.md ফাইলে অ্যাপের বিবরণ বাংলায় লিখে commit করো"/>
      {!agentBusy?<button className="big" onClick={startAgent} disabled={!goal.trim()}>▶ কাজ শুরু করুন</button>
        :<button className="big stop" onClick={()=>{stopRef.current=true}}>⏹ কাজ থামান</button>}
      <div className="agentlog">
        {agentLog.map((e,i)=><p key={i} className={'log-'+e.kind}>{e.text}{e.url&&<> <a href={e.url} target="_blank">commit দেখুন</a></>}{e.by&&<small> ({e.by})</small>}</p>)}
        {agentBusy&&<p className="typing">AI কাজ করছে…</p>}
      </div>
      {!!agentLog.length&&<button className="big alt" onClick={()=>setAgentLog([])}>লগ মুছুন</button>}
    </main>}
    {view==='chat'&&<>
      <main className="msgs">
        {!msgs.length&&<div className="welcome"><h2>কী জানতে চান?</h2><p>গল্প, পড়াশোনা, ব্যবসা, লেখা, কোড — সব প্রশ্ন করুন। কোনো key লাগবে না।</p>
        {['বাংলায় একটা ছোট গল্প লিখুন','অনলাইনে আয় শুরু করব কীভাবে?','SSC পরীক্ষার পড়ার রুটিন বানান'].map(s=><button key={s} className="chip" onClick={()=>setInput(s)}>{s}</button>)}</div>}
        {msgs.map((m,i)=><div key={i} className={'msg '+m.role}><div className="bubble">{m.content}</div>
          {m.role==='assistant'&&<div className="meta"><span>🤖 {m.by}</span>
          <button onClick={()=>{navigator.clipboard?.writeText(m.content);setCopied(i);setTimeout(()=>setCopied(''),1500)}}>{copied===i?'✅ কপি হয়েছে':'📋 কপি'}</button></div>}
        </div>)}
        {busy&&<div className="msg assistant"><div className="bubble typing">AI লিখছে…</div></div>}
        <div ref={endRef}/>
      </main>
      <footer>
        <textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="প্রশ্ন লিখুন…"
          onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}} rows={2}/>
        <button className="send" onClick={send} disabled={busy||!input.trim()}>পাঠান ➤</button>
      </footer>
    </>}
  </div>;
}
