import React,{useEffect,useRef,useState} from 'react';
import {loadLibrary,saveCharacter,renameCharacter,deleteCharacter,
  makeCharacter,analyzeImageElement,drawRiggedCharacter,RIG_REPORT_BN,
  processedCharacterDataUrl,prepareRigImage}
  from './rig.js';
import {imageUrl} from './media.js';
import {CHARACTERS,characterDesignPrompt} from './studio.js';
import {friendlyErrorBn} from './clean.js';

const ACTIONS=[['হাঁটে','🚶 হাঁটা'],['কথা বলে','🗣 কথা'],['হাত নাড়ে','👋 হাত নাড়া'],
  ['বসে','🪑 বসা'],['দৌড়ায়','🏃 দৌড়'],['খায়','🍽 খাওয়া'],
  ['মুখ ঘোরায়','↩️ মুখ ঘোরানো'],['মাটি খোঁড়ে','⛏ মাটি খোঁড়া'],
  ['লাফ দেয়','💦 লাফ+ছিটা'],['মাছ লাফ দেয়','🐟 মাছ লাফ'],
  ['দাঁড়িয়ে থাকে','🧍 শ্বাস/দাঁড়ানো']];

function Preview({character,action}){
  const ref=useRef(null);
  useEffect(()=>{
    let raf,img=new Image(); img.crossOrigin='anonymous';
    const start=performance.now();
    const loop=now=>{
      const c=ref.current; if(!c)return;
      const ctx=c.getContext('2d'),t=(now-start)/1000;
      const g=ctx.createLinearGradient(0,0,0,c.height);
      g.addColorStop(0,'#bfe8ff');g.addColorStop(0.72,'#dff5d2');
      g.addColorStop(0.73,'#8fce6e');g.addColorStop(1,'#6db354');
      ctx.fillStyle=g;ctx.fillRect(0,0,c.width,c.height);
      if(img.complete&&img.naturalWidth)
        drawRiggedCharacter(ctx,img,character.rig,
          {x:c.width/2,ground:c.height*0.96,h:c.height*0.9,t,
           action,talking:action==='কথা বলে'});
      raf=requestAnimationFrame(loop);
    };
    img.src=character.img;
    raf=requestAnimationFrame(loop);
    return ()=>cancelAnimationFrame(raf);
  },[character,action]);
  return <canvas ref={ref} width={300} height={340}
    style={{width:'100%',maxWidth:300,borderRadius:14,display:'block',margin:'0 auto'}}
    aria-label={character.name+' নড়াচড়ার প্রিভিউ'}/>;
}
const loadImg=url=>new Promise(res=>{const i=new Image();
  i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=()=>res(null);
  i.src=url;setTimeout(()=>res(null),30000)});

export default function Characters({onUse,onChange}){
  const [list,setList]=useState(()=>loadLibrary());
  const [sel,setSel]=useState(null);
  const [action,setAction]=useState('হাঁটে');
  const [name,setName]=useState(''); const [desc,setDesc]=useState('');
  const [busy,setBusy]=useState(''); const [msg,setMsg]=useState('');
  const refresh=()=>{const l=loadLibrary();setList(l);onChange?.(l);return l};
  useEffect(()=>{ // seed the 10 built-in characters into the saved library
    let l=loadLibrary();
    for(const c of CHARACTERS)
      if(!l.some(x=>x.name===c.name))
        saveCharacter(makeCharacter({name:c.name,img:c.img,
          style:'builtin',source:'builtin'}));
    l=refresh(); setSel(s=>s||l[0]||null);
  },[]);
  async function createFromImage(imgUrl,source,clothing=''){
    const nm=name.trim()||'নতুন ক্যারেক্টার';
    setBusy('🎭 এজেন্ট ছবি থেকে ক্যারেক্টার বানিয়ে অটো-রিগ করছে…');
    const img=await loadImg(imgUrl);
    if(!img){setBusy('');setMsg('ছবিটা খোলা যায়নি — আবার চেষ্টা করুন');return}
    const rig=(await import('./rig.js')).autoRig({name:nm,
      analysis:analyzeImageElement(img)});
    prepareRigImage(img,rig); // flood-fill bg removal + alpha validation
    const clean=processedCharacterDataUrl(img,rig); // transparent PNG
    const rec=saveCharacter(makeCharacter({name:nm,img:clean||imgUrl,
      style:'custom',clothing:clothing||desc,source,rig}));
    setBusy('');setMsg('✅ "'+rec.name+'" তৈরি, ব্যাকগ্রাউন্ড সরিয়ে অটো-রিগ হয়েছে, লাইব্রেরিতে সেভ (ফোন + ক্লাউড)।');
    refresh();setSel(rec);
  }
  async function createAi(){
    const nm=name.trim()||'নতুন ক্যারেক্টার';
    setBusy('🎭 ক্যারেক্টার ডিজাইনার এজেন্ট ছবি বানাচ্ছে…');
    const url=imageUrl(characterDesignPrompt(nm)+
      (desc?', '+desc:''),512,768);
    await createFromImage(url,'agent-ai',desc);
  }
  function upload(e){
    const f=e.target.files?.[0]; if(!f)return;
    const r=new FileReader();
    r.onload=async()=>{
      // downscale so local+cloud storage stays light on a 3GB phone
      const img=await loadImg(r.result);
      if(!img){setMsg('ছবিটা পড়া যায়নি');return}
      const scale=Math.min(1,512/Math.max(img.naturalWidth,img.naturalHeight));
      const c=document.createElement('canvas');
      c.width=Math.round(img.naturalWidth*scale);
      c.height=Math.round(img.naturalHeight*scale);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      createFromImage(c.toDataURL('image/png'),'upload');
    };
    r.readAsDataURL(f);
  }
  return <main className="panel">
    <h2>🎭 ক্যারেক্টার লাইব্রেরি — সব সেভ থাকে</h2>
    <p className="note">{RIG_REPORT_BN}</p>
    <h3>নতুন ক্যারেক্টার (এজেন্ট বানাবে)</h3>
    <input className="textin" placeholder="ক্যারেক্টারের নাম (যেমন: করিম চাচা)"
      value={name} onChange={e=>setName(e.target.value)}/>
    <input className="textin" placeholder="কেমন দেখতে? (যেমন: সবুজ পাঞ্জাবি, সাদা টুপি, হাসিখুশি)"
      value={desc} onChange={e=>setDesc(e.target.value)}/>
    <button className="big" disabled={!!busy} onClick={createAi}>
      🎭 ছবি দিয়ে ক্যারেক্টার তৈরি + অটো-রিগ</button>
    <label className="big alt" style={{display:'block',textAlign:'center',cursor:'pointer'}}>
      🖼 নিজের ছবি আপলোড করে ক্যারেক্টার বানান
      <input type="file" accept="image/*" hidden onChange={upload}/></label>
    {busy&&<p className="typing">{busy}</p>}
    {msg&&<p className="note">{msg}</p>}
    <h3>সেভ করা ক্যারেক্টার ({list.length})</h3>
    <div className="candgrid">{list.map(c=>
      <button key={c.id} className="cand" onClick={()=>setSel(c)}>
        <img src={c.img} alt={c.name}/>
        <span>{c.name}{c.uses?' • '+c.uses+' বার ব্যবহৃত':''}</span>
      </button>)}</div>
    {sel&&<><h3>{sel.name} — নড়াচড়া দেখুন</h3>
      <Preview character={sel} action={action}/>
      <div className="row" style={{flexWrap:'wrap'}}>
        {ACTIONS.map(([a,label])=><button key={a}
          style={action===a?{background:'#0e7c66'}:{}}
          onClick={()=>setAction(a)}>{label}</button>)}
      </div>
      <button className="big" onClick={()=>onUse?.(sel)}>
        🎬 এই ক্যারেক্টার দিয়ে ভিডিও বানান</button>
      <div className="row">
        <button className="grow" onClick={()=>{
          const n=prompt('নতুন নাম লিখুন',sel.name);
          if(n){const r=renameCharacter(sel.id,n);refresh();setSel(r)}}}>
          ✏️ নাম বদলান</button>
        <button className="grow" onClick={()=>{
          if(confirm('"'+sel.name+'" ক্যারেক্টার মুছে ফেলবেন? ফোন ও ক্লাউড দুই জায়গা থেকেই মুছবে।')){
            deleteCharacter(sel.id);const l=refresh();setSel(l[0]||null);
            setMsg('🗑 ক্যারেক্টার মোছা হয়েছে')}}}>🗑 মুছুন</button>
      </div>
      <p className="note">পোশাক/স্টাইল: {sel.clothing||sel.style||'—'} •
        রিগ: মাথা-শরীর-হাত-পা আলাদা, জয়েন্ট বসানো</p>
    </>}
  </main>;
}
