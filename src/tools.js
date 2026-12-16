// Feature pack tools (v3.5): calculator, converters, QR, palette, password,
// file converter, translator, simple PDF maker, JS sandbox, image editor.
// All run in-app; only QR image + live currency + translation use free APIs.
export const bnDigits=s=>String(s).replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));

// --- Calculator: safe parser, no eval ---
export function calc(expr){
  const s=bnDigits(expr).replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-')
    .replace(/,/g,'').trim();
  if(!s||!/^[\d\s.+\-*/%^()]+$/.test(s))throw new Error('হিসাবটা বুঝতে পারিনি — যেমন: ১২৫০ + ৩৪০ × ২');
  let i=0;
  const peek=()=>s[i], eat=c=>{if(s[i]===c){i++;return true}return false};
  const skip=()=>{while(s[i]===' ')i++};
  function expr_(){let v=term();for(;;){skip();if(eat('+'))v+=term();else if(eat('-'))v-=term();else return v}}
  function term(){let v=factor();for(;;){skip();
    if(eat('*'))v*=factor();else if(eat('/')){const d=factor();if(!d)throw new Error('শূন্য দিয়ে ভাগ করা যায় না');v/=d}
    else if(eat('%'))v%=factor();else return v}}
  function factor(){let v=unary();skip();if(eat('^'))v=Math.pow(v,factor());return v}
  function unary(){skip();if(eat('-'))return -unary();if(eat('+'))return unary();return primary()}
  function primary(){skip();
    if(eat('(')){const v=expr_();skip();if(!eat(')'))throw new Error('বন্ধনী মেলেনি');return v}
    const m=s.slice(i).match(/^\d*\.?\d+/);if(!m)throw new Error('সংখ্যা পাওয়া যায়নি');
    i+=m[0].length;return parseFloat(m[0])}
  const v=expr_();skip();
  if(i<s.length)throw new Error('হিসাবে ভুল আছে: '+s.slice(i));
  if(!Number.isFinite(v))throw new Error('হিসাবের উত্তর অসীম');
  return Math.round(v*1e10)/1e10;
}
export const isCalcRequest=q=>/^(হিসাব|ক্যালকুলেটর|calc)/i.test(String(q||'').trim())
  ||/^[\d০-৯\s.+\-*/×÷%^()]+[=？?]?$/.test(String(q||'').trim())&&/[-+*/×÷^%]/.test(q);

// --- Unit converter ---
export const UNITS={
  length:{label:'দৈর্ঘ্য',units:{m:['মিটার',1],km:['কিলোমিটার',1000],cm:['সেন্টিমিটার',0.01],
    mm:['মিলিমিটার',0.001],inch:['ইঞ্চি',0.0254],foot:['ফুট',0.3048],mile:['মাইল',1609.34],
    goj:['গজ',0.9144],hat:['হাত',0.4572]}},
  weight:{label:'ওজন',units:{kg:['কেজি',1],g:['গ্রাম',0.001],ton:['টন',1000],
    lb:['পাউন্ড',0.4536],mon:['মণ',37.324],seer:['সের',0.9331],vori:['ভরি',0.011664]}},
  area:{label:'জমি/ক্ষেত্রফল',units:{sqm:['বর্গমিটার',1],sqft:['বর্গফুট',0.0929],
    shotok:['শতক/শতাংশ',40.4686],katha:['কাঠা',66.89],bigha:['বিঘা',1337.8],acre:['একর',4046.86]}},
  data:{label:'ডাটা',units:{MB:['MB',1],GB:['GB',1024],KB:['KB',1/1024],TB:['TB',1048576]}},
  temp:{label:'তাপমাত্রা',units:{C:['°C',null],F:['°F',null],K:['Kelvin',null]}},
};
export function convertUnit(value,cat,from,to){
  const v=parseFloat(bnDigits(value)); if(!Number.isFinite(v))throw new Error('সংখ্যা দিন');
  if(cat==='temp'){
    const c=from==='C'?v:from==='F'?(v-32)*5/9:v-273.15;
    return Math.round((to==='C'?c:to==='F'?c*9/5+32:c+273.15)*100)/100;
  }
  const u=UNITS[cat]?.units; if(!u||!u[from]||!u[to])throw new Error('একক বুঝিনি');
  return Math.round(v*u[from][1]/u[to][1]*1e6)/1e6;
}
// --- Currency (live free rate, static fallback) ---
export const CURRENCIES={BDT:'টাকা ৳',USD:'ডলার $',EUR:'ইউরো €',GBP:'পাউন্ড £',
  INR:'রুপি ₹',SAR:'রিয়াল',AED:'দিরহাম',MYR:'রিঙ্গিত',SGD:'সিঙ্গাপুর ডলার',JPY:'ইয়েন ¥'};
const FALLBACK_RATES={USD:1,BDT:122,EUR:0.92,GBP:0.79,INR:85,SAR:3.75,AED:3.67,MYR:4.4,SGD:1.34,JPY:155};
export async function currencyRates(){
  try{
    const r=await fetch('https://open.er-api.com/v6/latest/USD',{signal:AbortSignal.timeout(10000)});
    const b=await r.json();
    if(b?.rates?.BDT)return {rates:b.rates,live:true,at:b.time_last_update_utc||''};
  }catch{}
  return {rates:FALLBACK_RATES,live:false,at:''};
}
export const convertCurrency=(amount,from,to,rates)=>
  Math.round(parseFloat(bnDigits(amount))/rates[from]*rates[to]*100)/100;

// --- QR (free image API) ---
export const qrUrl=(text,size=512)=>
  `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=12&data=${encodeURIComponent(text)}`;
export const isQrRequest=q=>/qr\s*(বানাও|তৈরি|দাও|কোড)|কিউআর/i.test(q||'');

// --- Password generator ---
export function genPassword(len=16,{symbols=true,digits=true,upper=true}={}){
  let pool='abcdefghjkmnpqrstuvwxyz';
  if(upper)pool+='ABCDEFGHJKMNPQRSTUVWXYZ';
  if(digits)pool+='23456789';
  if(symbols)pool+='!@#$%&*?';
  const buf=new Uint32Array(len);crypto.getRandomValues(buf);
  return [...buf].map(n=>pool[n%pool.length]).join('');
}
export const isPasswordRequest=q=>/পাসওয়ার্ড\s*(বানাও|তৈরি|দাও)|password\s*(make|generate)/i.test(q||'');

// --- Color palette ---
const hexToHsl=hex=>{const n=parseInt(hex.replace('#',''),16);
  let r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0;const l=(mx+mn)/2;
  const d=mx-mn,s=d?d/(1-Math.abs(2*l-1)):0;
  if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360}
  return [h,s*100,l*100]};
const hslToHex=(h,s,l)=>{h=((h%360)+360)%360;s/=100;l/=100;
  const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l);
  const f=n=>Math.round(255*(l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)))));
  return '#'+[f(0),f(8),f(4)].map(x=>x.toString(16).padStart(2,'0')).join('')};
export function palette(base='#0e7c66'){
  const [h,s,l]=hexToHsl(base);
  return [hslToHex(h,s,Math.max(12,l-22)),base.toLowerCase(),hslToHex(h,s,Math.min(78,l+24)),
    hslToHex(h+150,Math.min(85,s+10),l),hslToHex(h+210,Math.min(85,s+10),Math.min(70,l+12)),
    hslToHex(h,Math.max(8,s-38),92)];
}
export const randomBaseColor=()=>'#'+Math.floor(Math.random()*0xffffff).toString(16).padStart(6,'0');
export const isPaletteRequest=q=>/প্যালেট|রঙের\s*সেট|color\s*palette/i.test(q||'');

// --- File/text converter ---
export function csvToJson(csv){
  const rows=String(csv).trim().split(/\r?\n/).map(r=>r.split(',').map(c=>c.trim()));
  if(rows.length<2)throw new Error('CSV-তে শিরোনাম + অন্তত এক সারি লাগবে');
  const head=rows[0];
  return JSON.stringify(rows.slice(1).map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]??'']))),null,2);
}
export function jsonToCsv(json){
  const arr=JSON.parse(json);
  if(!Array.isArray(arr)||!arr.length)throw new Error('JSON তালিকা (array) লাগবে');
  const head=[...new Set(arr.flatMap(o=>Object.keys(o||{})))];
  const esc=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return [head.join(','),...arr.map(o=>head.map(h=>esc(o?.[h])).join(','))].join('\n');
}
export function textConvert(text,mode){
  const t=String(text||'');
  switch(mode){
    case 'upper':return t.toUpperCase();
    case 'lower':return t.toLowerCase();
    case 'title':return t.replace(/\b\w/g,c=>c.toUpperCase());
    case 'base64':return btoa(String.fromCharCode(...new TextEncoder().encode(t)));
    case 'unbase64':return new TextDecoder().decode(Uint8Array.from(atob(t.trim()),c=>c.charCodeAt(0)));
    case 'urlenc':return encodeURIComponent(t);
    case 'urldec':return decodeURIComponent(t);
    case 'json2csv':return jsonToCsv(t);
    case 'csv2json':return csvToJson(t);
    case 'count':return `অক্ষর: ${t.length}\nশব্দ: ${t.trim()?t.trim().split(/\s+/).length:0}\nলাইন: ${t.split('\n').length}`;
    default:throw new Error('অজানা রূপান্তর');
  }
}

// --- Translator (free MyMemory, LLM fallback handled by caller) ---
export async function translateFree(text,from='bn',to='en'){
  const r=await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(String(text).slice(0,450))}&langpair=${from}|${to}`,
    {signal:AbortSignal.timeout(15000)});
  const b=await r.json().catch(()=>({}));
  const t=b?.responseData?.translatedText;
  if(!r.ok||!t||/INVALID|QUERY LENGTH/i.test(t))throw new Error('অনুবাদ সেবা সাড়া দেয়নি');
  return t;
}
export const isTranslateRequest=q=>/অনুবাদ|translate/i.test(q||'');

// --- Simple PDF maker (text -> PDF; Latin/digits render, Bengali noted) ---
export function makeTextPdf(text,title='Document'){
  const esc=s=>String(s).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)')
    .replace(/[^\x20-\x7E]/g,'?');
  const lines=[];
  for(const raw of String(text||'').split('\n')){
    let line=raw;
    while(line.length>92){lines.push(line.slice(0,92));line=line.slice(92)}
    lines.push(line);
  }
  const pages=[];for(let i=0;i<lines.length;i+=42)pages.push(lines.slice(i,i+42));
  if(!pages.length)pages.push(['']);
  const objs=[];const add=s=>{objs.push(s);return objs.length};
  const fontId=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds=[];
  for(const pg of pages){
    const content='BT /F1 16 Tf 50 800 Td ('+esc(title.slice(0,60))+') Tj '
      +'/F1 11 Tf 0 -26 Td '+pg.map(l=>'('+esc(l)+') Tj 0 -16 Td').join(' ')+' ET';
    const cid=add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    pageIds.push(add(`<< /Type /Page /Parent PAGES /MediaBox [0 0 595 842] /Contents ${cid} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`));
  }
  const pagesId=add(`<< /Type /Pages /Kids [${pageIds.map(id=>id+' 0 R').join(' ')}] /Count ${pageIds.length} >>`);
  const catalogId=add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let pdf='%PDF-1.4\n';const offsets=[];
  objs.forEach((o,i)=>{offsets[i]=pdf.length;
    pdf+=`${i+1} 0 obj\n${o.replace('PAGES',pagesId+' 0 R')}\nendobj\n`});
  const xref=pdf.length;
  pdf+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`
    +offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')
    +`trailer\n<< /Size ${objs.length+1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf],{type:'application/pdf'});
}

// --- JS sandbox runner (isolated iframe, console capture) ---
export function runJsSandbox(code,timeoutMs=5000){
  return new Promise(resolve=>{
    const logs=[];let done=false;
    const frame=document.createElement('iframe');
    frame.sandbox='allow-scripts';frame.style.display='none';
    const finish=extra=>{if(done)return;done=true;
      removeEventListener('message',onMsg);frame.remove();
      resolve([...logs,...(extra?[extra]:[])].join('\n')||'(কোনো output নেই)')};
    const onMsg=e=>{
      if(e.source!==frame.contentWindow)return;
      if(e.data?.type==='log')logs.push(e.data.text);
      if(e.data?.type==='done')finish(e.data.text);
    };
    addEventListener('message',onMsg);
    frame.srcdoc=`<script>
      const send=(type,text)=>parent.postMessage({type,text:String(text)},'*');
      console.log=(...a)=>send('log',a.map(x=>typeof x==='object'?JSON.stringify(x):x).join(' '));
      console.error=console.warn=console.log;
      try{const r=eval(${JSON.stringify(String(code))});
        send('done',r!==undefined?'➜ '+ (typeof r==='object'?JSON.stringify(r):r):'');
      }catch(e){send('done','⚠️ ভুল: '+e.message)}
    <\/script>`;
    document.body.appendChild(frame);
    setTimeout(()=>finish('⏳ সময় শেষ (৫ সেকেন্ড) — কোড আটকে গেছে হতে পারে'),timeoutMs);
  });
}

// --- Image editor (crop / filter / text overlay on canvas) ---
export function editImage(src,{crop='none',filter='none',text='',brightness=100}={}){
  return new Promise((res,rej)=>{
    const im=new Image();im.crossOrigin='anonymous';
    im.onload=()=>{
      let sx=0,sy=0,sw=im.width,sh=im.height;
      const ratios={'1:1':1,'16:9':16/9,'9:16':9/16,'4:3':4/3};
      if(ratios[crop]){
        const r=ratios[crop];
        if(sw/sh>r){sw=sh*r;sx=(im.width-sw)/2}else{sh=sw/r;sy=(im.height-sh)/2}
      }
      const scale=Math.min(1,1280/Math.max(sw,sh));
      const c=document.createElement('canvas');
      c.width=Math.round(sw*scale);c.height=Math.round(sh*scale);
      const x=c.getContext('2d');
      const filters={none:'',gray:'grayscale(1)',sepia:'sepia(0.8)',
        vivid:'saturate(1.7) contrast(1.1)',soft:'contrast(0.85) brightness(1.08)',
        bw:'grayscale(1) contrast(1.3)'};
      x.filter=`${filters[filter]||''} brightness(${brightness}%)`.trim();
      x.drawImage(im,sx,sy,sw,sh,0,0,c.width,c.height);
      x.filter='none';
      if(text){
        const fs=Math.max(24,c.width/14);
        x.font=`bold ${fs}px system-ui,sans-serif`;x.textAlign='center';
        x.shadowColor='rgba(0,0,0,.8)';x.shadowBlur=8;
        x.fillStyle='#fff';
        x.fillText(text,c.width/2,c.height-fs*0.7,c.width*0.92);
      }
      try{res(c.toDataURL('image/png'))}
      catch{rej(new Error('এই ছবি এডিট করা যাচ্ছে না (সাইট অনুমতি দেয়নি) — ছবি আপলোড করে দিন'))}
    };
    im.onerror=()=>rej(new Error('ছবি খোলা যায়নি'));
    im.src=src;
  });
}
export const TOOLS_LIST=[
  ['image','🖼 ছবি এডিটর'],['pdf','📄 PDF টুলস'],['qr','🔳 QR বানানো'],
  ['unit','📏 একক রূপান্তর'],['currency','💱 মুদ্রা রূপান্তর'],['calc','🧮 ক্যালকুলেটর'],
  ['notes','📝 নোট'],['todo','✅ কাজের তালিকা'],['translate','🌐 অনুবাদ'],
  ['summarize','📋 সারসংক্ষেপ'],['code','▶️ JS কোড চালানো'],['palette','🎨 রঙের প্যালেট'],
  ['password','🔑 পাসওয়ার্ড বানানো'],['convert','🔄 ফাইল/লেখা রূপান্তর'],
];
