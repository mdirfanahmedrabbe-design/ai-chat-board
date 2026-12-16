import React,{useEffect,useRef,useState} from 'react';
import {loadLibrary,saveCharacter,renameCharacter,deleteCharacter,
  makeCharacter,analyzeImageElement,drawRiggedCharacter,
  processedCharacterDataUrl,prepareRigImage,autoRig,preloadRigParts,
  updateCharacterRig}
  from './rig.js';
import {processCharacterUpload,UPLOAD_FORMATS_BN,PART_LABEL_BN}
  from './uploadChar.js';
import {imageUrl} from './media.js';
import {CHARACTERS,characterDesignPrompt} from './studio.js';
import {friendlyErrorBn} from './clean.js';

const ACTIONS=[['হাঁটে','🚶 হাঁটা'],['কথা বলে','🗣 কথা'],['হাত নাড়ে','👋 হাত নাড়া'],
  ['বসে','🪑 বসা'],['দৌড়ায়','🏃 দৌড়'],['খায়','🍽 খাওয়া'],
  ['মুখ ঘোরায়','↩️ মুখ ঘোরানো'],['মাটি খোঁড়ে','⛏ মাটি খোঁড়া'],
  ['লাফ দেয়','💦 লাফ+ছিটা'],['মাছ লাফ দেয়','🐟 মাছ লাফ'],
  ['দাঁড়িয়ে থাকে','🧍 শ্বাস/দাঁড়ানো']];
const JOINT_LABELS={headCenter:'মাথা',neck:'ঘাড়',shoulderL:'বাম কাঁধ',
  shoulderR:'ডান কাঁধ',elbowL:'বাম কনুই',elbowR:'ডান কনুই',
  wristL:'বাম কবজি',wristR:'ডান কবজি',hipL:'বাম কোমর',hipR:'ডান কোমর',
  kneeL:'বাম হাঁটু',kneeR:'ডান হাঁটু',ankleL:'বাম গোড়ালি',ankleR:'ডান গোড়ালি',
  mouth:'মুখ'};

function Preview({character,action}){
  const ref=useRef(null);
  useEffect(()=>{
    let raf,img=new Image(); img.crossOrigin='anonymous';
    preloadRigParts(character.rig);
    const start=performance.now();
    const loop=now=>{
      const c=ref.current; if(!c)return;
      const ctx=c.getContext('2d'),t=(now-start)/1000;
      const g=ctx.createLinearGradient(0,0,0,c.height);
      g.addColorStop(0,'#bfe8ff');g.addColorStop(0.72,'#dff5d2');
      g.addColorStop(0.73,'#8fce6e');g.addColorStop(1,'#6db354');
      ctx.fillStyle=g;ctx.fillRect(0,0,c.width,c.height);
      drawRiggedCharacter(ctx,
        img.complete&&img.naturalWidth?img:null,character.rig,
        {x:c.width/2,ground:c.height*0.96,h:c.height*0.9,t,
         action,talking:action==='কথা বলে'});
      raf=requestAnimationFrame(loop);
    };
    img.src=character.img||'';
    raf=requestAnimationFrame(loop);
    return ()=>cancelAnimationFrame(raf);
  },[character,action]);
  return <canvas ref={ref} width={300} height={340}
    style={{width:'100%',maxWidth:300,borderRadius:14,display:'block',margin:'0 auto'}}
    aria-label={character.name+' নড়াচড়ার প্রিভিউ'}/>;
}
// Drag joints on the character image; saved to library (local + cloud).
function JointEditor({character,onSave}){
  const ref=useRef(null);
  const [joints,setJoints]=useState(()=>({...character.rig.joints}));
  const drag=useRef(null);
  useEffect(()=>{setJoints({...character.rig.joints})},[character.id]);
  useEffect(()=>{
    const c=ref.current;if(!c)return;
    const ctx=c.getContext('2d');
    const img=new Image();img.crossOrigin='anonymous';
    const draw=()=>{
      ctx.fillStyle='#16233c';ctx.fillRect(0,0,c.width,c.height);
      if(img.complete&&img.naturalWidth){
        const s=Math.min(c.width/img.naturalWidth,c.height/img.naturalHeight);
        const w=img.naturalWidth*s,h=img.naturalHeight*s;
        ctx.drawImage(img,(c.width-w)/2,(c.height-h)/2,w,h);
        c._box={x:(c.width-w)/2,y:(c.height-h)/2,w,h};
      }else c._box={x:40,y:10,w:c.width-80,h:c.height-20};
      const b=c._box;
      ctx.strokeStyle='rgba(110,200,255,.7)';ctx.lineWidth=2;
      const line=(a,b2)=>{if(joints[a]&&joints[b2]){ctx.beginPath();
        ctx.moveTo(b.x+joints[a].x*b.w,b.y+joints[a].y*b.h);
        ctx.lineTo(b.x+joints[b2].x*b.w,b.y+joints[b2].y*b.h);ctx.stroke()}};
      line('headCenter','neck');line('neck','shoulderL');line('neck','shoulderR');
      line('shoulderL','elbowL');line('elbowL','wristL');
      line('shoulderR','elbowR');line('elbowR','wristR');
      line('neck','hipL');line('neck','hipR');
      line('hipL','kneeL');line('kneeL','ankleL');
      line('hipR','kneeR');line('kneeR','ankleR');
      for(const [k,j] of Object.entries(joints)){
        if(!JOINT_LABELS[k]||!j)continue;
        ctx.fillStyle=drag.current===k?'#ffd54d':'#ff5d73';
        ctx.beginPath();ctx.arc(b.x+j.x*b.w,b.y+j.y*b.h,9,0,7);ctx.fill();
        ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
      }
    };
    img.onload=draw;img.src=character.img||'';draw();
  },[character,joints]);
  const pos=e=>{
    const c=ref.current,r=c.getBoundingClientRect(),b=c._box;
    const cx=(e.touches?.[0]?.clientX??e.clientX)-r.left;
    const cy=(e.touches?.[0]?.clientY??e.clientY)-r.top;
    return {x:(cx*(c.width/r.width)-b.x)/b.w,
      y:(cy*(c.height/r.height)-b.y)/b.h};
  };
  const down=e=>{
    const p=pos(e);let best=null,bd=0.09;
    for(const [k,j] of Object.entries(joints)){
      if(!JOINT_LABELS[k]||!j)continue;
      const d=Math.hypot(j.x-p.x,(j.y-p.y)*1.3);
      if(d<bd){bd=d;best=k}
    }
    drag.current=best;
    if(best){e.preventDefault();move(e)}
  };
  const move=e=>{
    if(!drag.current)return;
    e.preventDefault();
    const p=pos(e),k=drag.current;
    setJoints(js=>({...js,[k]:{
      x:Math.max(0,Math.min(1,Math.round(p.x*1000)/1000)),
      y:Math.max(0,Math.min(1,Math.round(p.y*1000)/1000))}}));
  };
  return <div>
    <p className="note">🔴 লাল বিন্দুগুলো টেনে জয়েন্ট ঠিক জায়গায় বসান
      (মাথা, ঘাড়, কাঁধ, কনুই, কবজি, কোমর, হাঁটু, গোড়ালি, মুখ), তারপর সেভ করুন।</p>
    <canvas ref={ref} width={320} height={400}
      style={{width:'100%',maxWidth:320,borderRadius:14,display:'block',
        margin:'0 auto',touchAction:'none'}}
      onPointerDown={down} onPointerMove={move}
      onPointerUp={()=>{drag.current=null}}
      onPointerLeave={()=>{drag.current=null}}
      aria-label="জয়েন্ট টেনে ঠিক করুন"/>
    <button className="big" onClick={()=>onSave(joints)}>
      💾 জয়েন্ট সেভ করুন</button>
  </div>;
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
  const [editJoints,setEditJoints]=useState(false);
  const refresh=()=>{const l=loadLibrary();setList(l);onChange?.(l);return l};
  useEffect(()=>{ // seed the 10 built-in characters into the saved library
    let l=loadLibrary();
    for(const c of CHARACTERS)
      if(!l.some(x=>x.name===c.name))
        saveCharacter(makeCharacter({name:c.name,img:c.img,
          style:'builtin',source:'builtin'}));
    l=refresh(); setSel(s=>s||l.find(c=>c.rig?.uploaded)||l[0]||null);
  },[]);
  async function saveUploaded(result){
    let rig=result.rig;
    if(!rig){ // single image / PSD composite -> auto-rig
      const img=await loadImg(result.img);
      if(!img)throw new Error('ছবিটা খোলা যায়নি — আবার চেষ্টা করুন');
      rig=autoRig({name:result.name,analysis:analyzeImageElement(img)});
      rig={...rig,version:3,uploaded:true,format:result.format,
        method:'uploaded-'+result.format+'-autorig'};
      prepareRigImage(img,rig);
      result={...result,img:processedCharacterDataUrl(img,rig)||result.img};
    }
    const rec=saveCharacter({...makeCharacter({name:result.name,
      img:result.img,style:'upload-'+result.format,source:'upload',rig}),
      format:result.format});
    await preloadRigParts(rec.rig);
    refresh();setSel(rec);setEditJoints(false);
    return rec;
  }
  async function uploadFiles(e){
    const files=[...(e.target.files||[])];
    e.target.value='';
    if(!files.length)return;
    setBusy('📤 ক্যারেক্টার আপলোড হচ্ছে, rig পড়া হচ্ছে…');setMsg('');
    try{
      const result=await processCharacterUpload(files,{name:name.trim()});
      const rec=await saveUploaded(result);
      setMsg('✅ "'+rec.name+'" লাইব্রেরিতে সেভ হয়েছে (ফোন + ক্লাউড)। '+
        result.report_bn);
    }catch(err){setMsg('⚠️ '+friendlyErrorBn(err))}
    setBusy('');
  }
  async function createFromImage(imgUrl,source,clothing=''){
    const nm=name.trim()||'নতুন ক্যারেক্টার';
    setBusy('🎭 এজেন্ট ছবি থেকে ক্যারেক্টার বানিয়ে অটো-রিগ করছে…');
    const img=await loadImg(imgUrl);
    if(!img){setBusy('');setMsg('ছবিটা খোলা যায়নি — আবার চেষ্টা করুন');return}
    const rig=autoRig({name:nm,analysis:analyzeImageElement(img)});
    prepareRigImage(img,rig);
    const clean=processedCharacterDataUrl(img,rig);
    const rec=saveCharacter(makeCharacter({name:nm,img:clean||imgUrl,
      style:'custom',clothing:clothing||desc,source,rig}));
    setBusy('');setMsg('✅ "'+rec.name+'" তৈরি, অটো-রিগ হয়েছে, লাইব্রেরিতে সেভ।');
    refresh();setSel(rec);
  }
  async function createAi(){
    const nm=name.trim()||'নতুন ক্যারেক্টার';
    setBusy('🎭 ক্যারেক্টার ডিজাইনার এজেন্ট ছবি বানাচ্ছে…');
    const url=imageUrl(characterDesignPrompt(nm)+(desc?', '+desc:''),512,768);
    await createFromImage(url,'agent-ai',desc);
  }
  return <main className="panel">
    <h2>🎭 ক্যারেক্টার লাইব্রেরি — সব সেভ থাকে</h2>
    <p className="note">{UPLOAD_FORMATS_BN}</p>
    <h3>📤 নিজের rigging ক্যারেক্টার আপলোড করুন</h3>
    <input className="textin" placeholder="ক্যারেক্টারের নাম (না দিলে ফাইলের নাম হবে)"
      value={name} onChange={e=>setName(e.target.value)}/>
    <label className="big" style={{display:'block',textAlign:'center',
      cursor:'pointer',fontSize:'1.05em',padding:'16px 10px'}}>
      📤 ক্যারেক্টার আপলোড করুন
      <span style={{display:'block',fontSize:'0.8em',fontWeight:'normal'}}>
        PNG/JPG • পার্টসের ZIP • PSD • GLB • Spine • DragonBones
        (একসাথে অনেক ফাইলও সিলেক্ট করা যাবে)</span>
      <input type="file" multiple hidden onChange={uploadFiles}
        accept="image/*,.zip,.psd,.glb,.json,.atlas,.txt"/></label>
    {busy&&<p className="typing">{busy}</p>}
    {msg&&<p className="note">{msg}</p>}
    <h3>সেভ করা ক্যারেক্টার ({list.length})</h3>
    <div className="candgrid">{list.map(c=>
      <button key={c.id} className="cand" onClick={()=>{setSel(c);setEditJoints(false)}}>
        <img src={c.img} alt={c.name}/>
        <span>{c.rig?.uploaded?'📤 ':''}{c.name}
          {c.format?' • '+c.format:''}
          {c.uses?' • '+c.uses+' বার ব্যবহৃত':''}</span>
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
      <button className="big alt" onClick={()=>setEditJoints(v=>!v)}>
        🦴 জয়েন্ট টেনে ঠিক করুন</button>
      {editJoints&&<JointEditor character={sel} onSave={joints=>{
        const rig={...sel.rig,joints,mouth:joints.mouth||sel.rig.mouth,
          eyeL:sel.rig.eyeL,eyeR:sel.rig.eyeR};
        // part pivots follow the dragged joints
        if(rig.partImages){
          const piv={head:joints.neck,armL:joints.shoulderL,
            armR:joints.shoulderR,legL:joints.hipL,legR:joints.hipR,
            mouth:joints.mouth};
          rig.partImages={...rig.partImages};
          for(const [id,p] of Object.entries(piv))
            if(rig.partImages[id]&&p)
              rig.partImages[id]={...rig.partImages[id],pivot:{...p}};
        }
        const rec=updateCharacterRig(sel.id,rig);
        refresh();if(rec)setSel(rec);setEditJoints(false);
        setMsg('✅ জয়েন্ট সেভ হয়েছে (ফোন + ক্লাউড)।');
      }}/>}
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
      <p className="note">
        {sel.rig?.uploaded?'📤 আপনার আপলোড করা ক্যারেক্টার':'সেভ করা ক্যারেক্টার'}
        {sel.format?' • ফরম্যাট: '+sel.format:''}
        {sel.rig?.partImages?' • পার্টস: '+
          Object.keys(sel.rig.partImages)
            .map(id=>PART_LABEL_BN[id]||id).join(', '):''}
        {sel.rig?.bones?.length?' • '+sel.rig.bones.length+' bone':''}
        {sel.rig?.animations?.length?' • অ্যানিমেশন: '+
          sel.rig.animations.join(', '):''}
      </p>
    </>}
    <details style={{marginTop:18}}>
      <summary>🤖 এজেন্ট দিয়ে ক্যারেক্টার বানানো (ঐচ্ছিক)</summary>
      <p className="note">আপনার আপলোড করা ক্যারেক্টারই ভিডিওতে আগে ব্যবহার হবে।
        চাইলে এজেন্টও ছবি দিয়ে ক্যারেক্টার বানিয়ে লাইব্রেরিতে সেভ করতে পারে।</p>
      <input className="textin" placeholder="কেমন দেখতে? (যেমন: সবুজ পাঞ্জাবি, সাদা টুপি)"
        value={desc} onChange={e=>setDesc(e.target.value)}/>
      <button className="big alt" disabled={!!busy} onClick={createAi}>
        🎭 এজেন্ট ছবি দিয়ে ক্যারেক্টার তৈরি + অটো-রিগ</button>
    </details>
  </main>;
}
