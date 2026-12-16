import React,{useState} from 'react';
import {LESSONS,LESSON_COUNT,KNOWLEDGE_CATEGORIES,lessonsByCat,searchLessons} from './knowledge.js';

// 📚 Knowledge / training library + training log (v3.5).
// Agents consult relevant lessons before tasks; tutorial links the user
// gives are learned (open_link -> distilled lesson -> cloud memory + log).
export default function Training({trainingLog,onLearn,onUseLesson}){
  const [cat,setCat]=useState('all');
  const [q,setQ]=useState('');
  const [open,setOpen]=useState(null);
  const [learnUrl,setLearnUrl]=useState('');
  const [learnMsg,setLearnMsg]=useState('');
  const [busy,setBusy]=useState(false);
  const list=q?searchLessons(q):cat==='all'?LESSONS:lessonsByCat(cat);
  return <main className="panel"><h2>📚 ট্রেনিং লাইব্রেরি — {LESSON_COUNT}টা পেশাদার পাঠ</h2>
    <p className="note">ক্যারেক্টার, অ্যাপ, ভিডিও, ভয়েস, ডিজাইন, কোডিং, ডাটা ও ব্যবসা — প্রতিটা কাজের আগে এজেন্টরা এখান থেকে প্রাসঙ্গিক পাঠ পড়ে নেয়। সৎ হিসাব: এখানে {LESSON_COUNT}টা আসল পাঠ আছে, কোটি নয় — মান আগে।</p>
    <div className="keybox"><h3>🔗 টিউটোরিয়াল লিংক দিয়ে শেখান</h3>
      <p className="note">যেকোনো টিউটোরিয়ালের লিংক (ওয়েবসাইট/YouTube/PDF) দিন — AI খুলে পড়ে শিখে মেমোরিতে (ক্লাউডসহ) রেখে দেবে, পরে কাজে ব্যবহার করবে। চ্যাটেও বলতে পারেন: "শেখো: লিংক"।</p>
      <input className="textin" value={learnUrl} onChange={e=>setLearnUrl(e.target.value)}
        placeholder="টিউটোরিয়ালের লিংক বসান…"/>
      <button className="big" disabled={!learnUrl.trim()||busy} onClick={async()=>{
        setBusy(true);setLearnMsg('🔗 লিংক খুলে শিখছি…');
        try{setLearnMsg(await onLearn(learnUrl.trim()));setLearnUrl('')}
        catch(e){setLearnMsg('⚠️ '+e.message)}
        finally{setBusy(false)}}}>🎓 শিখে মেমোরিতে রাখুন</button>
      {learnMsg&&<p style={{whiteSpace:'pre-wrap',lineHeight:1.65}}>{learnMsg}</p>}
    </div>
    <h3>🎓 ট্রেনিং লগ ({trainingLog.length})</h3>
    {trainingLog.map((t,i)=><div key={i} className="keybox">
      <b>{t.title||t.url}</b>
      <p style={{whiteSpace:'pre-wrap',lineHeight:1.6}}>{t.summary}</p>
      <small>{new Date(t.at).toLocaleString('bn-BD')} • <a href={t.url} target="_blank">মূল লিংক</a></small>
    </div>)}
    {!trainingLog.length&&<p>এখনো কোনো টিউটোরিয়াল শেখানো হয়নি।</p>}
    <h3>পাঠের তালিকা</h3>
    <input className="textin" placeholder="পাঠ খুঁজুন… (যেমন: হিজাব, APK, হিসাব)" value={q}
      onChange={e=>setQ(e.target.value)}/>
    <div className="toolgrid">
      <button className={cat==='all'?'toolbtn on':'toolbtn'} onClick={()=>setCat('all')}>সব ({LESSON_COUNT})</button>
      {KNOWLEDGE_CATEGORIES.map(c=><button key={c.id} className={cat===c.id?'toolbtn on':'toolbtn'}
        onClick={()=>setCat(c.id)}>{c.emoji} {c.name} ({lessonsByCat(c.id).length})</button>)}
    </div>
    {list.map(l=><div key={l.id} className="keybox">
      <button className="grow" style={{background:'none',border:0,color:'#fff',textAlign:'left',fontSize:16,padding:0,width:'100%'}}
        onClick={()=>setOpen(open===l.id?null:l.id)}>
        {KNOWLEDGE_CATEGORIES.find(c=>c.id===l.cat)?.emoji} <b>{l.title}</b> {open===l.id?'▲':'▼'}
      </button>
      {open===l.id&&<><div style={{whiteSpace:'pre-wrap',lineHeight:1.7,marginTop:8}}>{l.body}</div>
        <button className="big alt" onClick={()=>onUseLesson(l)}>🛠 এই পাঠ দিয়ে কাজ করো</button></>}
    </div>)}
    {!list.length&&<p>কোনো পাঠ পাওয়া যায়নি।</p>}
  </main>;
}
