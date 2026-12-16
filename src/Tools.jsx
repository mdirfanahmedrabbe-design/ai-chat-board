import React,{useEffect,useState} from 'react';
import {TOOLS_LIST,calc,UNITS,convertUnit,CURRENCIES,currencyRates,convertCurrency,
  qrUrl,genPassword,palette,randomBaseColor,textConvert,translateFree,
  makeTextPdf,runJsSandbox,editImage,bnDigits} from './tools.js';
import {processFile} from './files.js';
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const dl=(href,name)=>{const a=document.createElement('a');a.href=href;a.download=name;a.click()};

export default function Tools({onSummarize,onTranslateFallback}){
  const [tool,setTool]=useState('calc');
  const [msg,setMsg]=useState('');
  const say=m=>setMsg(m);
  // calculator
  const [expr,setExpr]=useState('');const [calcOut,setCalcOut]=useState('');
  // unit
  const [uCat,setUCat]=useState('length');const [uVal,setUVal]=useState('1');
  const [uFrom,setUFrom]=useState('km');const [uTo,setUTo]=useState('mile');
  // currency
  const [rates,setRates]=useState(null);const [cVal,setCVal]=useState('100');
  const [cFrom,setCFrom]=useState('USD');const [cTo,setCTo]=useState('BDT');
  useEffect(()=>{if(tool==='currency'&&!rates)currencyRates().then(setRates)},[tool]);
  // qr / password / palette
  const [qrText,setQrText]=useState('');const [qrImg,setQrImg]=useState('');
  const [pw,setPw]=useState('');const [pwLen,setPwLen]=useState(16);
  const [base,setBase]=useState('#0e7c66');const [colors,setColors]=useState(()=>palette('#0e7c66'));
  // notes / todo
  const [notes,setNotes]=useState(()=>load('acb.notes',[]));
  const [todos,setTodos]=useState(()=>load('acb.todos',[]));
  useEffect(()=>save('acb.notes',notes),[notes]);
  useEffect(()=>save('acb.todos',todos),[todos]);
  // translate / summarize / convert / code
  const [trText,setTrText]=useState('');const [trFrom,setTrFrom]=useState('bn');
  const [trTo,setTrTo]=useState('en');const [trOut,setTrOut]=useState('');
  const [sumText,setSumText]=useState('');const [sumOut,setSumOut]=useState('');const [sumBusy,setSumBusy]=useState(false);
  const [cvText,setCvText]=useState('');const [cvMode,setCvMode]=useState('csv2json');const [cvOut,setCvOut]=useState('');
  const [code,setCode]=useState("console.log('আসসালামু আলাইকুম');\nlet sum=0; for(let i=1;i<=10;i++) sum+=i;\nconsole.log('১ থেকে ১০ যোগফল:',sum);");
  const [codeOut,setCodeOut]=useState('');
  // image editor
  const [imgSrc,setImgSrc]=useState('');const [imgOut,setImgOut]=useState('');
  const [crop,setCrop]=useState('none');const [filter,setFilter]=useState('none');
  const [imgText,setImgText]=useState('');const [bright,setBright]=useState(100);
  // pdf
  const [pdfTextOut,setPdfTextOut]=useState('');const [pdfMake,setPdfMake]=useState('');

  const unitKeys=Object.keys(UNITS[uCat].units);
  return <main className="panel"><h2>🧰 টুলস — {TOOLS_LIST.length}টা কাজের টুল</h2>
    <p className="note">সব টুল অ্যাপের ভেতরেই চলে। চ্যাটেও বলতে পারেন: "হিসাব: ১২৫০+৩৪০", "QR বানাও: …", "পাসওয়ার্ড বানাও", "রঙের প্যালেট"।</p>
    <div className="toolgrid">
      {TOOLS_LIST.map(([id,label])=><button key={id} className={tool===id?'toolbtn on':'toolbtn'}
        onClick={()=>{setTool(id);setMsg('')}}>{label}</button>)}
    </div>
    {msg&&<p className="note">{msg}</p>}

    {tool==='calc'&&<div className="keybox"><h3>🧮 ক্যালকুলেটর</h3>
      <input className="textin" value={expr} onChange={e=>setExpr(e.target.value)}
        placeholder="যেমন: (১২৫০ + ৩৪০) × ২"/>
      <button className="big" onClick={()=>{try{setCalcOut('= '+calc(expr).toLocaleString('bn-BD'))}
        catch(e){setCalcOut('⚠️ '+e.message)}}}>হিসাব করুন</button>
      {calcOut&&<p className="bigout">{calcOut}</p>}</div>}

    {tool==='unit'&&<div className="keybox"><h3>📏 একক রূপান্তর</h3>
      <select value={uCat} onChange={e=>{setUCat(e.target.value);
        const k=Object.keys(UNITS[e.target.value].units);setUFrom(k[0]);setUTo(k[1]||k[0])}}>
        {Object.entries(UNITS).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}
      </select>
      <input className="textin" value={uVal} onChange={e=>setUVal(e.target.value)} placeholder="সংখ্যা"/>
      <div className="row">
        <select className="grow" value={uFrom} onChange={e=>setUFrom(e.target.value)}>
          {unitKeys.map(k=><option key={k} value={k}>{UNITS[uCat].units[k][0]}</option>)}</select>
        <select className="grow" value={uTo} onChange={e=>setUTo(e.target.value)}>
          {unitKeys.map(k=><option key={k} value={k}>{UNITS[uCat].units[k][0]}</option>)}</select>
      </div>
      <p className="bigout">{(()=>{try{return bnDigits(uVal)+' '+UNITS[uCat].units[uFrom][0]
        +' = '+convertUnit(uVal,uCat,uFrom,uTo).toLocaleString('en')+' '+UNITS[uCat].units[uTo][0]}
        catch(e){return '⚠️ '+e.message}})()}</p></div>}

    {tool==='currency'&&<div className="keybox"><h3>💱 মুদ্রা রূপান্তর</h3>
      <p className="note">{rates?(rates.live?'✅ আজকের লাইভ রেট':'⚠️ লাইভ রেট পাওয়া যায়নি, কাছাকাছি রেট'):'রেট আনা হচ্ছে…'}</p>
      <input className="textin" value={cVal} onChange={e=>setCVal(e.target.value)} placeholder="পরিমাণ"/>
      <div className="row">
        <select className="grow" value={cFrom} onChange={e=>setCFrom(e.target.value)}>
          {Object.entries(CURRENCIES).map(([k,v])=><option key={k} value={k}>{v} ({k})</option>)}</select>
        <select className="grow" value={cTo} onChange={e=>setCTo(e.target.value)}>
          {Object.entries(CURRENCIES).map(([k,v])=><option key={k} value={k}>{v} ({k})</option>)}</select>
      </div>
      {rates&&<p className="bigout">{cVal} {cFrom} = {convertCurrency(cVal,cFrom,cTo,rates.rates).toLocaleString('en')} {cTo}</p>}</div>}

    {tool==='qr'&&<div className="keybox"><h3>🔳 QR কোড বানানো</h3>
      <textarea rows={2} value={qrText} onChange={e=>setQrText(e.target.value)}
        placeholder="লিংক / ফোন নম্বর / লেখা — যার QR বানাবেন"/>
      <button className="big" disabled={!qrText.trim()} onClick={()=>setQrImg(qrUrl(qrText.trim()))}>QR বানান</button>
      {qrImg&&<><img className="chatimg" src={qrImg} alt="QR কোড"/>
        <a className="dlbtn" href={qrImg} download="qr-code.png" target="_blank">⬇ QR ডাউনলোড</a></>}</div>}

    {tool==='password'&&<div className="keybox"><h3>🔑 শক্ত পাসওয়ার্ড বানানো</h3>
      <label>দৈর্ঘ্য: {pwLen}</label>
      <input type="range" min={8} max={32} value={pwLen} style={{width:'100%'}}
        onChange={e=>setPwLen(+e.target.value)}/>
      <button className="big" onClick={()=>setPw(genPassword(pwLen))}>পাসওয়ার্ড বানান</button>
      {pw&&<><p className="bigout" style={{wordBreak:'break-all'}}>{pw}</p>
        <button className="big alt" onClick={()=>{navigator.clipboard?.writeText(pw);say('✅ কপি হয়েছে — নিরাপদ জায়গায় রাখুন, কারো সঙ্গে ভাগ করবেন না')}}>📋 কপি করুন</button></>}</div>}

    {tool==='palette'&&<div className="keybox"><h3>🎨 রঙের প্যালেট</h3>
      <div className="row"><input type="color" value={base} style={{width:70,height:52}}
        onChange={e=>{setBase(e.target.value);setColors(palette(e.target.value))}}/>
        <button className="grow" onClick={()=>{const b=randomBaseColor();setBase(b);setColors(palette(b))}}>🎲 নতুন রঙ</button></div>
      <div className="swatches">{colors.map(c=><button key={c} className="swatch"
        style={{background:c}} onClick={()=>{navigator.clipboard?.writeText(c);say('✅ '+c+' কপি হয়েছে')}}>
        <span>{c}</span></button>)}</div>
      <p className="note">রঙে চাপ দিলে কোড কপি হবে।</p></div>}

    {tool==='notes'&&<div className="keybox"><h3>📝 নোট ({notes.length})</h3>
      <textarea rows={3} id="note-new" placeholder="নোট লিখুন…"/>
      <button className="big" onClick={()=>{const v=document.getElementById('note-new').value.trim();
        if(v){setNotes([{text:v,at:Date.now()},...notes]);document.getElementById('note-new').value=''}}}>নোট সেভ করুন</button>
      {notes.map((n,i)=><div key={i} className="row"><span className="grow" style={{whiteSpace:'pre-wrap'}}>{n.text}
        <br/><small>{new Date(n.at).toLocaleString('bn-BD')}</small></span>
        <button onClick={()=>navigator.clipboard?.writeText(n.text)}>📋</button>
        <button onClick={()=>setNotes(notes.filter((_,j)=>j!==i))}>🗑</button></div>)}</div>}

    {tool==='todo'&&<div className="keybox"><h3>✅ কাজের তালিকা ({todos.filter(t=>!t.done).length} বাকি)</h3>
      <input className="textin" id="todo-new" placeholder="কাজ লিখুন…"
        onKeyDown={e=>{if(e.key==='Enter')document.getElementById('todo-add').click()}}/>
      <button className="big" id="todo-add" onClick={()=>{const v=document.getElementById('todo-new').value.trim();
        if(v){setTodos([{text:v,done:false,at:Date.now()},...todos]);document.getElementById('todo-new').value=''}}}>কাজ যোগ করুন</button>
      {todos.map((t,i)=><div key={i} className="row" style={{alignItems:'center'}}>
        <input type="checkbox" checked={t.done} style={{width:26,height:26}}
          onChange={()=>setTodos(todos.map((x,j)=>j===i?{...x,done:!x.done}:x))}/>
        <span className="grow" style={t.done?{textDecoration:'line-through',opacity:.6}:{}}>{t.text}</span>
        <button onClick={()=>setTodos(todos.filter((_,j)=>j!==i))}>🗑</button></div>)}</div>}

    {tool==='translate'&&<div className="keybox"><h3>🌐 অনুবাদ</h3>
      <div className="row">
        <select className="grow" value={trFrom} onChange={e=>setTrFrom(e.target.value)}>
          <option value="bn">বাংলা</option><option value="en">English</option>
          <option value="ar">আরবি</option><option value="hi">হিন্দি</option><option value="ur">উর্দু</option></select>
        <button onClick={()=>{setTrFrom(trTo);setTrTo(trFrom)}}>⇄</button>
        <select className="grow" value={trTo} onChange={e=>setTrTo(e.target.value)}>
          <option value="en">English</option><option value="bn">বাংলা</option>
          <option value="ar">আরবি</option><option value="hi">হিন্দি</option><option value="ur">উর্দু</option></select>
      </div>
      <textarea rows={3} value={trText} onChange={e=>setTrText(e.target.value)} placeholder="অনুবাদের লেখা…"/>
      <button className="big" disabled={!trText.trim()} onClick={async()=>{
        setTrOut('অনুবাদ হচ্ছে…');
        try{setTrOut(await translateFree(trText,trFrom,trTo))}
        catch{try{setTrOut(await onTranslateFallback(trText,trFrom,trTo))}
          catch(e){setTrOut('⚠️ '+e.message)}}}}>অনুবাদ করুন</button>
      {trOut&&<><p className="bigout" style={{whiteSpace:'pre-wrap'}}>{trOut}</p>
        <button className="big alt" onClick={()=>navigator.clipboard?.writeText(trOut)}>📋 কপি করুন</button></>}</div>}

    {tool==='summarize'&&<div className="keybox"><h3>📋 সারসংক্ষেপ</h3>
      <textarea rows={6} value={sumText} onChange={e=>setSumText(e.target.value)}
        placeholder="লম্বা লেখা বসান — AI ছোট করে মূল কথা বলবে"/>
      <button className="big" disabled={!sumText.trim()||sumBusy} onClick={async()=>{
        setSumBusy(true);setSumOut('AI পড়ছে…');
        try{setSumOut(await onSummarize(sumText))}catch(e){setSumOut('⚠️ '+e.message)}
        finally{setSumBusy(false)}}}>সারসংক্ষেপ করুন</button>
      {sumOut&&<p style={{whiteSpace:'pre-wrap',lineHeight:1.65}}>{sumOut}</p>}</div>}

    {tool==='code'&&<div className="keybox"><h3>▶️ JavaScript কোড চালানো (নিরাপদ ঘরে)</h3>
      <textarea rows={6} value={code} onChange={e=>setCode(e.target.value)}
        style={{fontFamily:'monospace',fontSize:14}}/>
      <button className="big" onClick={async()=>{setCodeOut('চলছে…');setCodeOut(await runJsSandbox(code))}}>▶ চালান</button>
      {codeOut&&<pre className="codeout">{codeOut}</pre>}</div>}

    {tool==='convert'&&<div className="keybox"><h3>🔄 ফাইল/লেখা রূপান্তর</h3>
      <select value={cvMode} onChange={e=>setCvMode(e.target.value)}>
        <option value="csv2json">CSV → JSON</option><option value="json2csv">JSON → CSV</option>
        <option value="upper">বড় হাতের লেখা</option><option value="lower">ছোট হাতের লেখা</option>
        <option value="title">প্রতি শব্দের প্রথম অক্ষর বড়</option>
        <option value="base64">Base64 বানানো</option><option value="unbase64">Base64 খোলা</option>
        <option value="urlenc">URL Encode</option><option value="urldec">URL Decode</option>
        <option value="count">শব্দ/অক্ষর গোনা</option>
      </select>
      <textarea rows={5} value={cvText} onChange={e=>setCvText(e.target.value)} placeholder="লেখা/ডাটা বসান…"/>
      <button className="big" disabled={!cvText} onClick={()=>{
        try{setCvOut(textConvert(cvText,cvMode))}catch(e){setCvOut('⚠️ '+e.message)}}}>রূপান্তর করুন</button>
      {cvOut&&<><pre className="codeout">{cvOut}</pre>
        <button className="big alt" onClick={()=>navigator.clipboard?.writeText(cvOut)}>📋 কপি করুন</button>
        <button className="big alt" onClick={()=>dl(URL.createObjectURL(new Blob([cvOut],{type:'text/plain'})),
          cvMode==='csv2json'?'data.json':cvMode==='json2csv'?'data.csv':'converted.txt')}>⬇ ফাইল নামান</button></>}</div>}

    {tool==='image'&&<div className="keybox"><h3>🖼 ছবি এডিটর</h3>
      <label className="big alt" style={{display:'block',textAlign:'center',cursor:'pointer'}}>
        📎 ছবি বাছুন<input type="file" accept="image/*" hidden onChange={e=>{
          const f=e.target.files?.[0];if(!f)return;
          const r=new FileReader();r.onload=()=>{setImgSrc(r.result);setImgOut('')};r.readAsDataURL(f)}}/>
      </label>
      <input className="textin" placeholder="অথবা ছবির লিংক বসান" onChange={e=>{setImgSrc(e.target.value.trim());setImgOut('')}}/>
      {imgSrc&&<img className="chatimg" src={imgSrc} alt="আসল ছবি"/>}
      <div className="row">
        <select className="grow" value={crop} onChange={e=>setCrop(e.target.value)}>
          <option value="none">Crop: আগের মতো</option><option value="1:1">Crop 1:1 (বর্গ)</option>
          <option value="16:9">Crop 16:9</option><option value="9:16">Crop 9:16 (শর্টস)</option>
          <option value="4:3">Crop 4:3</option></select>
        <select className="grow" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="none">Filter: নেই</option><option value="vivid">উজ্জ্বল রঙ</option>
          <option value="gray">সাদা-কালো</option><option value="bw">গাঢ় সাদা-কালো</option>
          <option value="sepia">পুরোনো ভাব (Sepia)</option><option value="soft">নরম আলো</option></select>
      </div>
      <label>আলো: {bright}%</label>
      <input type="range" min={50} max={160} value={bright} style={{width:'100%'}}
        onChange={e=>setBright(+e.target.value)}/>
      <input className="textin" value={imgText} onChange={e=>setImgText(e.target.value)}
        placeholder="ছবির ওপর লেখা (ঐচ্ছিক)"/>
      <button className="big" disabled={!imgSrc} onClick={async()=>{
        try{setImgOut(await editImage(imgSrc,{crop,filter,text:imgText,brightness:bright}))}
        catch(e){say('⚠️ '+e.message)}}}>✂️ এডিট করুন</button>
      {imgOut&&<><img className="chatimg" src={imgOut} alt="এডিট করা ছবি"/>
        <button className="big alt" onClick={()=>dl(imgOut,'edited-image.png')}>⬇ ছবি ডাউনলোড</button></>}
      <p className="note">মুখের ছবিতে মুখ বদলানো হয় না — শুধু crop, আলো, রঙ আর লেখা।</p></div>}

    {tool==='pdf'&&<div className="keybox"><h3>📄 PDF টুলস</h3>
      <label className="big alt" style={{display:'block',textAlign:'center',cursor:'pointer'}}>
        📎 PDF বাছুন — ভেতরের লেখা বের হবে<input type="file" accept=".pdf,application/pdf" hidden
        onChange={async e=>{const f=e.target.files?.[0];if(!f)return;
          setPdfTextOut('পড়ছি…');
          try{const r=await processFile(f);setPdfTextOut(r.text||('⚠️ '+r.summary))}
          catch(err){setPdfTextOut('⚠️ '+err.message)}}}/></label>
      {pdfTextOut&&<><pre className="codeout">{pdfTextOut.slice(0,6000)}</pre>
        <button className="big alt" onClick={()=>navigator.clipboard?.writeText(pdfTextOut)}>📋 লেখা কপি করুন</button></>}
      <h4>লেখা থেকে PDF বানানো</h4>
      <textarea rows={5} value={pdfMake} onChange={e=>setPdfMake(e.target.value)}
        placeholder="PDF-এ যা থাকবে লিখুন (ইংরেজি/সংখ্যা ভালো আসবে)"/>
      <button className="big" disabled={!pdfMake.trim()} onClick={()=>{
        dl(URL.createObjectURL(makeTextPdf(pdfMake,'AI Chat Board')),'ai-chat-board.pdf');
        say('✅ PDF তৈরি হয়েছে। নোট: বাংলা লেখা এই সহজ PDF-এ ঠিকমতো নাও আসতে পারে।')}}>📄 PDF বানিয়ে নামান</button></div>}
  </main>;
}
