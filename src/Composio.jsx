import React,{useEffect,useState} from 'react';
import {POPULAR_TOOLKITS,composioStatus,listToolkits,listConnections,
  connectToolkit,searchTools} from './composio.js';

// 🔌 Composio screen: connect apps once (OAuth), then AI agents work inside them.
export default function Composio({onAsk}){
  const [status,setStatus]=useState(null);
  const [conns,setConns]=useState([]);
  const [q,setQ]=useState('');
  const [found,setFound]=useState(null);
  const [msg,setMsg]=useState('');
  const [busy,setBusy]=useState('');
  const [toolsOf,setToolsOf]=useState(null);

  async function refresh(){
    try{
      const [st,cn]=await Promise.all([composioStatus(),listConnections().catch(()=>({connections:[]}))]);
      setStatus(st); setConns(cn.connections||[]);
    }catch(e){setMsg('⚠️ '+e.message)}
  }
  useEffect(()=>{refresh()},[]);
  const connectedSlugs=new Set(conns.filter(c=>/active/i.test(c.status||''))
    .map(c=>String(c.toolkit).toLowerCase()));

  async function connect(slug){
    setBusy(slug); setMsg('');
    try{
      const r=await connectToolkit(slug);
      if(r.redirect_url){
        setMsg('🔗 '+slug+' connect লিংক খুলছে — লগইন করে অনুমতি দিন, তারপর ফিরে এসে "অবস্থা দেখুন" চাপুন।');
        window.open(r.redirect_url,'_blank');
      }else setMsg('⚠️ connect লিংক পাওয়া যায়নি');
    }catch(e){setMsg('⚠️ '+e.message)}
    setBusy('');
  }
  async function search(){
    if(!q.trim()){setFound(null);return}
    setBusy('search');
    try{const r=await listToolkits(q.trim());setFound(r.toolkits||[])}
    catch(e){setMsg('⚠️ '+e.message)}
    setBusy('');
  }
  async function showTools(slug){
    setBusy('tools-'+slug);
    try{const r=await searchTools({toolkit:slug,limit:20});
      setToolsOf({slug,tools:r.tools||[]});}
    catch(e){setMsg('⚠️ '+e.message)}
    setBusy('');
  }
  const card=t=>{const on=connectedSlugs.has(t.slug.toLowerCase());
    return <div key={t.slug} className="keybox">
      <b>{t.emoji||'🔌'} {t.name}</b> {on?'🟢 যুক্ত':'⚪ যুক্ত নয়'}
      <p className="note">{t.desc||t.description||''}</p>
      <div className="row">
        <button className="grow" disabled={busy===t.slug} onClick={()=>connect(t.slug)}>
          {busy===t.slug?'লিংক বানাচ্ছি…':on?'🔄 আবার connect':'🔗 Connect করুন'}</button>
        <button className="grow" onClick={()=>showTools(t.slug)}>🧰 কাজের তালিকা</button>
        <button className="grow" onClick={()=>onAsk?.(t.name+'-এ এই কাজটা করে দাও: ')}>🤖 কাজ দিন</button>
      </div>
    </div>};

  return <main className="panel"><h2>🔌 Composio — সব অ্যাপ এক জায়গায়</h2>
    <p className="note">Gmail, Drive, Sheets, Calendar, Slack, Notion, GitHub, YouTube সহ ১,৫০০+ অ্যাপ।
      প্রতিটা অ্যাপ <b>একবার</b> Connect করে অনুমতি দিলেই ৫০০ বিশেষজ্ঞ এজেন্ট সেই অ্যাপের ভেতরে গিয়ে
      আপনার কথামতো কাজ করতে পারবে। পাঠানো/মোছার মতো কাজে আগে আপনার নিশ্চিত অনুমতি চাইবে।</p>
    {status&&<p>{status.keySet?'🟢 Composio সার্ভারে যুক্ত — আপনাকে key বসাতে হবে না'
      :'🟡 Composio key সার্ভারে বসানো বাকি — Muse বসিয়ে দিলেই চালু হবে'}</p>}
    {msg&&<p className="note">{msg}</p>}
    <button className="big alt" onClick={refresh}>🔍 অবস্থা দেখুন (কোন অ্যাপ যুক্ত)</button>
    {!!conns.length&&<><h3>যুক্ত অ্যাকাউন্ট ({conns.length})</h3>
      {conns.map((c,i)=><p key={i}>{/active/i.test(c.status||'')?'🟢':'🟡'} <b>{c.toolkit}</b> — {c.status||'অবস্থা অজানা'}</p>)}</>}
    <h3>অ্যাপ খুঁজুন</h3>
    <div className="row">
      <input className="textin grow" placeholder="যেমন: gmail, notion, shopify…" value={q}
        onChange={e=>setQ(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter')search()}}/>
      <button onClick={search} disabled={busy==='search'}>খুঁজুন</button>
    </div>
    {found&&<>{found.length?found.map(t=>card({...t,desc:t.description}))
      :<p>কোনো অ্যাপ পাওয়া যায়নি — অন্য নামে খুঁজুন।</p>}
      <button className="big alt" onClick={()=>{setFound(null);setQ('')}}>জনপ্রিয় অ্যাপগুলো দেখান</button></>}
    {!found&&<><h3>জনপ্রিয় অ্যাপ</h3>{POPULAR_TOOLKITS.map(card)}</>}
    {toolsOf&&<div className="keybox"><h3>🧰 {toolsOf.slug}-এ যা যা করা যায় ({toolsOf.tools.length})</h3>
      {toolsOf.tools.map(t=><p key={t.slug}><b>{t.slug}</b>{t.dangerous?' ⚠️ অনুমতি লাগবে':''}<br/>
        <small>{t.description}</small></p>)}
      {!toolsOf.tools.length&&<p>তালিকা পাওয়া যায়নি।</p>}
      <button className="big alt" onClick={()=>setToolsOf(null)}>বন্ধ করুন</button></div>}
  </main>;
}
