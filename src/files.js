// Read user files in-app: image, video frames, PDF/text, ZIP listing.
const readAs=(f,m)=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r[m](f)});
export async function processFile(f){
  const name=f.name,size=f.size,type=f.type||'';
  const limit=type.startsWith('video/')?50*1024*1024:15*1024*1024;
  if(size>limit)throw new Error('ফাইল অনেক বড় ('+Math.round(size/1048576)+' MB)। সর্বোচ্চ '+(limit/1048576)+' MB পর্যন্ত দিন।');
  if(type.startsWith('image/')){
    const url=await readAs(f,'readAsDataURL');
    const small=await shrinkImage(url).catch(()=>url);
    return {kind:'image',name,size,dataUrl:small,images:[small],summary:'🖼 ছবি: '+name};
  }
  if(type.startsWith('video/')){
    const url=URL.createObjectURL(f);
    const {frames,duration,w,h}=await videoFrames(url).catch(()=>({frames:[],duration:0,w:0,h:0}));
    return {kind:'video',name,size,dataUrl:'',videoUrl:url,frames,images:frames,file:f,duration,w,h,
      summary:`🎬 ভিডিও: ${name} • ${Math.round(duration)} সেকেন্ড`};
  }
  if(/\.zip$/i.test(name)||type.includes('zip')){
    const buf=await readAs(f,'readAsArrayBuffer');
    const list=zipList(buf);
    let text='';
    for(const e of list.filter(x=>/\.(txt|md|json|csv|html|js|jsx|css)$/i.test(x.name)).slice(0,5)){
      try{text+=`\n--- ${e.name} ---\n`+(await zipReadText(buf,e)).slice(0,3000)}catch{}
    }
    return {kind:'zip',name,size,images:[],text,
      summary:`🗜 ZIP: ${name} • ভেতরে ${list.length}টা ফাইল:\n`+list.slice(0,40).map(x=>`• ${x.name} (${Math.round(x.size/1024)} KB)`).join('\n')};
  }
  if(/\.pdf$/i.test(name)||type.includes('pdf')){
    const buf=await readAs(f,'readAsArrayBuffer');
    const text=await pdfText(buf).catch(()=>'');
    return {kind:'pdf',name,size,images:[],text,
      summary:`📄 PDF: ${name}${text?'':' • লেখা পড়া যায়নি (স্ক্যান করা PDF হতে পারে)'}`};
  }
  if(type.startsWith('audio/'))return {kind:'audio',name,size,images:[],text:'',
    summary:'🎙 অডিও: '+name+' — ভয়েস/লেখা পেতে বলুন কী জানতে চান'};
  if(!/\.(txt|md|json|csv|html|js|jsx|css|xml|log)$/i.test(name)&&!type.startsWith('text/'))
    throw new Error('এই ধরনের ফাইল পড়া যায় না ('+name+')। ছবি, ভিডিও, PDF, TXT, JSON, CSV বা ZIP দিন।');
  const text=await readAs(f,'readAsText').catch(()=>'');
  return {kind:'text',name,size,images:[],text:String(text).slice(0,30000),
    summary:`📝 ফাইল: ${name}`};
}
function shrinkImage(url){
  return new Promise((res,rej)=>{const im=new Image();im.onload=()=>{
    const s=Math.min(1,1024/Math.max(im.width,im.height));
    const c=document.createElement('canvas');c.width=im.width*s;c.height=im.height*s;
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    res(c.toDataURL('image/jpeg',0.82));};im.onerror=rej;im.src=url;});
}
function videoFrames(url,remote=false){
  return new Promise((res,rej)=>{
    const v=document.createElement('video');v.muted=true;v.playsInline=true;
    if(remote)v.crossOrigin='anonymous';
    v.src=url;
    v.onloadedmetadata=async()=>{
      const dur=v.duration||0,frames=[],n=Math.min(5,Math.max(3,Math.floor(dur/10)+3));
      const c=document.createElement('canvas');
      const s=Math.min(1,640/Math.max(v.videoWidth,1));
      c.width=v.videoWidth*s;c.height=v.videoHeight*s;
      for(let i=0;i<n;i++){
        v.currentTime=dur*(i+0.5)/n;
        await new Promise(r=>{v.onseeked=r;setTimeout(r,1500)});
        c.getContext('2d').drawImage(v,0,0,c.width,c.height);
        frames.push(c.toDataURL('image/jpeg',0.75));
      }
      res({frames,duration:dur,w:v.videoWidth,h:v.videoHeight});
    };
    v.onerror=rej; setTimeout(()=>rej(new Error('ভিডিও পড়তে দেরি হচ্ছে')),25000);
  });
}
function zipList(buf){
  const dv=new DataView(buf),out=[];let i=buf.byteLength-22;
  while(i>=0&&dv.getUint32(i,true)!==0x06054b50)i--;
  if(i<0)return out;
  let off=dv.getUint32(i+16,true);const count=dv.getUint16(i+10,true);
  const dec=new TextDecoder();
  for(let k=0;k<count&&off+46<=buf.byteLength;k++){
    if(dv.getUint32(off,true)!==0x02014b50)break;
    const method=dv.getUint16(off+10,true),csize=dv.getUint32(off+20,true),
      size=dv.getUint32(off+24,true),nl=dv.getUint16(off+28,true),
      xl=dv.getUint16(off+30,true),cl=dv.getUint16(off+32,true),
      lho=dv.getUint32(off+42,true);
    const name=dec.decode(new Uint8Array(buf,off+46,nl));
    out.push({name,size,csize,method,lho});off+=46+nl+xl+cl;
  }
  return out;
}
async function inflate(bytes){
  const ds=new DecompressionStream('deflate-raw');
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer());
}
async function zipReadText(buf,e){
  const dv=new DataView(buf);let off=e.lho;
  const nl=dv.getUint16(off+26,true),xl=dv.getUint16(off+28,true);
  const data=new Uint8Array(buf,off+30+nl+xl,e.csize);
  const raw=e.method===8?await inflate(data):data;
  return new TextDecoder().decode(raw);
}
export async function pdfText(buf){
  const raw=new TextDecoder('latin1').decode(buf);let out='';
  const streams=[...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].slice(0,30);
  for(const m of streams){
    let s=m[1];
    try{
      const bytes=Uint8Array.from(s,c=>c.charCodeAt(0)&255);
      const ds=new DecompressionStream('deflate');
      s=new TextDecoder('latin1').decode(await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer());
    }catch{}
    for(const t of s.matchAll(/\((?:\\.|[^()\\])*\)\s*Tj/g))out+=t[0].slice(1,t[0].lastIndexOf(')'))+' ';
    for(const t of s.matchAll(/\[((?:\\.|[^\]])*)\]\s*TJ/g))
      for(const u of t[1].matchAll(/\((?:\\.|[^()\\])*\)/g))out+=u[0].slice(1,-1);
    out+='\n';
  }
  return out.replace(/\\[nrt()\\]/g,' ').replace(/\s+/g,' ').trim().slice(0,30000);
}
// v3.5 link reader: frames from a direct video URL (CORS permitting).
export const videoFramesFromUrl=url=>videoFrames(url,true);
