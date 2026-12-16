// Link reader (v3.5): যেকোনো লিংক দিলে AI খুলে দেখবে — ভিডিও, ছবি, লেখা সব।
// Webpage/PDF/social metadata is read server-side via llm-proxy POST /fetch
// (SSRF-guarded). Direct image/video/audio links play inline in chat;
// video frames + thumbnails go to vision AI. Login-walled pages (Facebook/
// Instagram private etc.) return public metadata only, with an honest note.
import {LLM_PROXY,APP_KEY} from './ai.js';
import {pdfText,videoFramesFromUrl} from './files.js';

export function extractUrls(text){
  const out=[]; const seen=new Set();
  const re=/(?:https?:\/\/|www\.)[^\s<>"'()\[\]{}]+/gi;
  for(const m of String(text||'').matchAll(re)){
    let u=m[0].replace(/[.,!?;:।…]+$/,'').replace(/["'»”’]+$/,'');
    if(/^www\./i.test(u))u='https://'+u;
    try{new URL(u)}catch{continue}
    if(!seen.has(u)){seen.add(u);out.push(u)}
  }
  return out.slice(0,3);
}
export const hasLink=text=>extractUrls(text).length>0;

export function classifyUrl(raw){
  let u; try{u=new URL(raw)}catch{return {kind:'webpage',url:raw}}
  const host=u.hostname.toLowerCase().replace(/^www\.|^m\./,'');
  const path=u.pathname;
  const yt=raw.match(/(?:youtube\.com\/(?:watch\?[^#]*v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{6,})/i);
  if(yt&&(host==='youtube.com'||host==='youtu.be'||host.endsWith('.youtube.com')))
    return {kind:'youtube',url:raw,id:yt[1],embed:'https://www.youtube.com/embed/'+yt[1],
      thumbnail:'https://i.ytimg.com/vi/'+yt[1]+'/hqdefault.jpg'};
  if(host==='tiktok.com'||host.endsWith('.tiktok.com')){
    const id=(path.match(/\/video\/(\d+)/)||[])[1]||'';
    return {kind:'tiktok',url:raw,id,embed:id?'https://www.tiktok.com/embed/v2/'+id:''};
  }
  if(host==='instagram.com'||host.endsWith('.instagram.com')){
    const m=path.match(/\/(p|reel|reels|tv)\/([\w-]+)/);
    return {kind:'instagram',url:raw,id:m?.[2]||'',
      embed:m?`https://www.instagram.com/${m[1]==='reels'?'reel':m[1]}/${m[2]}/embed`:''};
  }
  if(host==='facebook.com'||host.endsWith('.facebook.com')||host==='fb.watch'||host==='fb.com')
    return {kind:'facebook',url:raw,
      embed:'https://www.facebook.com/plugins/video.php?href='+encodeURIComponent(raw)+'&show_text=false'};
  const ext=(path.match(/\.([a-z0-9]{2,5})$/i)||[])[1]?.toLowerCase()||'';
  if(['png','jpg','jpeg','webp','gif','bmp','avif','svg'].includes(ext))return {kind:'image',url:raw};
  if(['mp4','webm','mov','m4v','ogv'].includes(ext))return {kind:'video',url:raw};
  if(['mp3','wav','ogg','m4a','aac','flac'].includes(ext))return {kind:'audio',url:raw};
  if(ext==='pdf')return {kind:'pdf',url:raw};
  return {kind:'webpage',url:raw};
}

const KIND_BN={webpage:'🌐 ওয়েবপেজ',youtube:'▶️ YouTube ভিডিও',facebook:'📘 Facebook লিংক',
  tiktok:'🎵 TikTok ভিডিও',instagram:'📸 Instagram লিংক',image:'🖼 ছবির লিংক',
  video:'🎬 ভিডিওর লিংক',audio:'🎙 অডিওর লিংক',pdf:'📄 PDF লিংক',text:'📝 লেখার লিংক',
  json:'📝 ডাটা লিংক',other:'🔗 লিংক'};

async function proxyFetch(url){
  const r=await fetch(LLM_PROXY+'/fetch',{method:'POST',
    headers:{authorization:`Bearer ${APP_KEY}`,'content-type':'application/json'},
    body:JSON.stringify({url}),signal:AbortSignal.timeout(45000)});
  const b=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(b?.error||('সার্ভার HTTP '+r.status));
  return b;
}
// Fallback reader if the proxy is unreachable / not yet updated (v3.5):
// r.jina.ai returns page text for public pages. Marked honestly in summary.
async function fallbackRead(url){
  const r=await fetch('https://r.jina.ai/'+url,{signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw new Error('বিকল্প পাঠক HTTP '+r.status);
  const text=(await r.text()).slice(0,20000);
  const title=(text.match(/^Title:\s*(.+)$/m)||[])[1]||'';
  return {ok:true,url,finalUrl:url,kind:'webpage',title,description:'',text,
    images:[],links:[],ogImage:'',loginWall:false,source:'বিকল্প পাঠক (r.jina.ai)'};
}

const b64ToBuf=b64=>{
  const bin=atob(b64),buf=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);
  return buf.buffer;
};

// Open any link and return everything the AI + chat UI need.
export async function openLink(rawUrl){
  const cls=classifyUrl(rawUrl);
  const base={kind:cls.kind,url:rawUrl,finalUrl:rawUrl,title:'',description:'',
    text:'',transcript:'',images:[],links:[],thumbnail:cls.thumbnail||'',
    embed:cls.embed||'',loginWall:false,note_bn:'',frames:[],source:'সার্ভার'};
  if(cls.kind==='image')
    return {...base,thumbnail:rawUrl,images:[rawUrl],
      summary:KIND_BN.image+' — ছবিটা চ্যাটে দেখানো হয়েছে, AI দেখে বলছে'};
  if(cls.kind==='audio')
    return {...base,audioUrl:rawUrl,summary:KIND_BN.audio+' — চ্যাটে শোনা যাবে'};
  if(cls.kind==='video'){
    let frames=[],duration=0,w=0,h=0,frameNote='';
    try{({frames,duration,w,h}=await videoFramesFromUrl(rawUrl))}
    catch{frameNote='ভিডিওর ফ্রেম বের করা যায়নি (সাইট অনুমতি দেয়নি) — ভিডিওটা চ্যাটে চালিয়ে দেখুন, অথবা ফাইল আপলোড করুন'}
    return {...base,videoUrl:rawUrl,frames,images:frames,duration,
      note_bn:frameNote,
      summary:`${KIND_BN.video}${duration?` • ${Math.round(duration)} সেকেন্ড`:''}${w?` • ${w}×${h}`:''} • ${frames.length}টা ফ্রেম বের করা হয়েছে`};
  }
  // webpage / pdf / youtube / facebook / tiktok / instagram / extensionless media
  let d;
  try{d=await proxyFetch(rawUrl)}
  catch(e){
    if(cls.kind!=='webpage')throw new Error('লিংকটা খোলা যায়নি: '+e.message);
    try{d=await fallbackRead(rawUrl)}
    catch{throw new Error('লিংকটা খোলা যায়নি: '+e.message)}
  }
  const out={...base,kind:d.kind||cls.kind,finalUrl:d.finalUrl||rawUrl,
    title:d.title||'',description:d.description||'',text:d.text||'',
    transcript:d.transcript||'',images:d.images||[],links:d.links||[],
    thumbnail:d.ogImage||cls.thumbnail||'',author:d.author||'',
    loginWall:!!d.loginWall,note_bn:d.note_bn||'',source:d.source||'সার্ভার',
    truncated:!!d.truncated};
  if(out.thumbnail&&!out.images.includes(out.thumbnail))out.images=[out.thumbnail,...out.images];
  if(out.kind==='image'){out.thumbnail=out.finalUrl;out.images=[out.finalUrl]}
  if(out.kind==='video')out.videoUrl=out.finalUrl;
  if(out.kind==='audio')out.audioUrl=out.finalUrl;
  if(out.kind==='pdf'){
    if(d.base64){
      out.text=await pdfText(b64ToBuf(d.base64)).catch(()=>'');
      if(!out.text)out.note_bn='PDF থেকে লেখা বের করা যায়নি (স্ক্যান করা PDF হতে পারে)';
    }else if(!out.note_bn)out.note_bn='PDF-টা পড়া যায়নি';
  }
  const bits=[KIND_BN[out.kind]||KIND_BN.other];
  if(out.title)bits.push(out.title);
  if(out.author)bits.push(out.author);
  if(out.transcript)bits.push('ভিডিওর লেখা (transcript) পাওয়া গেছে');
  else if(out.text)bits.push(out.text.length+' অক্ষর লেখা পড়া হয়েছে');
  if(out.loginWall)bits.push('লগইন ছাড়া ভেতরটা দেখা যায় না');
  out.summary=bits.join(' • ');
  return out;
}

// Context block handed to the LLM so it answers from the link's real content.
export function linkContext(r){
  const parts=[`ব্যবহারকারী একটা লিংক দিয়েছেন: ${r.url}`,
    `ধরন: ${KIND_BN[r.kind]||r.kind}`];
  if(r.title)parts.push('শিরোনাম: '+r.title);
  if(r.author)parts.push('লেখক/চ্যানেল: '+r.author);
  if(r.description)parts.push('বর্ণনা: '+r.description);
  if(r.transcript)parts.push('ভিডিওর লেখা (transcript):\n'+r.transcript.slice(0,9000));
  if(r.text)parts.push('পেজের লেখা:\n'+r.text.slice(0,9000));
  if(r.links?.length)parts.push('পেজের গুরুত্বপূর্ণ লিংক:\n'
    +r.links.slice(0,12).map(l=>`- ${l.text||l.href}: ${l.href}`).join('\n'));
  if(r.loginWall)parts.push('সতর্কতা: এই পেজ লগইন ছাড়া ভেতরটা দেখায় না, শুধু উপরের প্রকাশ্য তথ্যটুকু পাওয়া গেছে। যা জানা নেই তা আন্দাজে বলবে না, সৎভাবে জানাবে।');
  if(r.note_bn)parts.push('নোট: '+r.note_bn);
  if(!r.text&&!r.transcript&&!r.description)
    parts.push('পেজ থেকে লেখা পাওয়া যায়নি। শিরোনাম/ছবি থেকে যা বোঝা যায় তাই বলো, বাকিটা সৎভাবে জানাও।');
  return parts.join('\n\n');
}
export const linkQuestion=(q,url)=>{
  const rest=String(q||'').split(url).join(' ').replace(/\s+/g,' ').trim();
  return rest||'এই লিংকে কী আছে? বাংলায় সহজ করে সারসংক্ষেপ ও মূল কথাগুলো বলো।';
};
