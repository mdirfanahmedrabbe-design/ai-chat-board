// Cartoon video studio: canvas animation + Bengali voice + subtitles
export const VOICE_PRESETS=[{id:'female',label:'মেয়ে কণ্ঠ',voice:'nova',lang:'bn'},{id:'male',label:'ছেলে কণ্ঠ',voice:'onyx',lang:'bn'}];
export const pickVoicePreset=q=>VOICE_PRESETS[/ছেলে|পুরুষ|male voice/i.test(q)&&!/female/i.test(q)?1:0];
export const isVoiceRequest=q=>/(ভয়েস|voice|কণ্ঠ|অডিও).*(বানাও|তৈরি|দাও|করো)/i.test(q);
export const voiceTextFrom=q=>q.replace(/^.*?(ভয়েস|voice|কণ্ঠ|অডিও)[^:：]*(বানাও|তৈরি করো|দাও|করো)?\s*[:：\-]?/i,'').trim();
export const isVideoMakeRequest=q=>/(ভিডিও|কার্টুন|video|cartoon).*(বানা|তৈরি|make|create)/i.test(q);
export const isRecreateRequest=q=>/আবার (বানা|তৈরি)|একই (রকম|ধরনের)|recreate/i.test(q);
export const isEditRequest=q=>/এডিট|কাটো|কেটে|ট্রিম|স্পিড|সাবটাইটেল|শিরোনাম|মিউট|edit|trim/i.test(q);
export const isCharacterRequest=q=>/(ক্যারেক্টার|character).*(বানাও|তৈরি|দাও|বাছাই)/i.test(q);
export const isBackgroundRequest=q=>/(ব্যাকগ্রাউন্ড|background).*(বানাও|তৈরি|দাও|বাছাই)/i.test(q);
const C=(name,girl,dress,cap,o={})=>({name,girl,dress,cap,...o});
export const CHARACTERS=[C('রফিক',0,'#2e8b57','#fff'),C('টুনটুনি',1,'#e8559a','#8e44ad',{kid:1}),C('সুমি',1,'#d63031','#f39c12'),C('হাসান',0,'#2980b9','#222'),C('ইমরান',0,'#e67e22','#fff',{kid:1}),C('আবদুল',0,'#8d6e63','#eee',{beard:'#333'}),C('দাদু',0,'#f5f5f5','#fff',{beard:'#ddd'}),C('সাকিব',0,'#16a085','#fff',{kid:1}),C('বিলাল',0,'#6c5ce7','#222'),C('ওমর',0,'#c0392b','#fff')];
const find=n=>CHARACTERS.find(c=>n&&n.includes(c.name))||CHARACTERS[0];
const E=(x,cx,cy,rx,ry,f)=>{x.fillStyle=f;x.beginPath();x.ellipse(cx,cy,rx,ry,0,0,7);x.fill()};
const P=(x,pts,f)=>{x.fillStyle=f;x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.fill()};
const L=(x,a,b,w,c)=>{x.strokeStyle=c;x.lineWidth=w;x.lineCap='round';x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke()};
function person(x,c,px,py,h,t,talk,walk,dir){
 x.save();x.translate(px,py);const s=h/300*(c.kid?.8:1);x.scale(s,s);
 const step=walk?Math.sin(t*9)*22:0,bob=Math.sin(t*(walk?18:2.5))*3,skin='#f2bd8c';
 E(x,0,0,70,12,'#0003');
 L(x,[-20,-70],[-20-step,-6],22,'#34495e');L(x,[20,-70],[20+step,-6],22,'#34495e');x.translate(0,bob);
 P(x,[[-35,-170],[35,-170],[58,-55],[-58,-55]],c.dress);
 const arm=talk?Math.sin(t*5)*30:step;
 L(x,[-35,-155],[-68,-100+arm*.4],20,c.dress);L(x,[35,-155],[68,-105-arm],20,c.dress);
 E(x,-68,-96+arm*.4,11,11,skin);E(x,68,-101-arm,11,11,skin);
 if(c.girl)P(x,[[0,-305],[-72,-245],[-65,-140],[65,-140],[72,-245]],c.cap);
 E(x,0,-222,58,62,c.girl?c.cap:skin);E(x,0,-216,c.girl?47:56,54,skin);
 if(!c.girl){E(x,0,-268,52,20,'#2d1b12');E(x,0,-280,40,18,c.cap)}
 if(c.beard)E(x,0,-177,40,28,c.beard);
 const blink=(t%3.2)<.12,look=(dir||1)*4;
 for(const k of[-20,20]){E(x,k,-225,12,blink?2:15,'#fff');if(!blink){E(x,k+look,-223,7,9,'#2b1a10');E(x,k+look+2,-227,2,2,'#fff')}
  L(x,[k-11,-248],[k+11,-250],4,'#3b2416');E(x,k*1.7,-200,9,6,'#ff6b6b55')}
 E(x,0,-191,15,talk?4+Math.abs(Math.sin(t*14))*11:3,'#8b1e2d');x.restore();
}
function scenery(x,W,H,hue,text,t){
 const night=/রাত|চাঁদ/.test(text),winter=/শীত|কুয়াশা/.test(text),room=/ঘরের|রান্না|উনুন|চুলা/.test(text);
 const g=x.createLinearGradient(0,0,0,H*.65);g.addColorStop(0,night?'#0b1d4d':`hsl(${200+hue%20},80%,65%)`);g.addColorStop(1,night?'#35508f':'#ffe9c2');x.fillStyle=g;x.fillRect(0,0,W,H);
 if(room){x.fillStyle='#d9a066';x.fillRect(0,0,W,H*.68);x.fillStyle='#8a5a36';x.fillRect(0,H*.68,W,H);
  x.fillStyle='#87ceeb';x.fillRect(W*.1,H*.15,W*.18,H*.22);L(x,[W*.19,H*.15],[W*.19,H*.37],8,'#6d4223');
  E(x,W*.86,H*.73,70,45,'#a0522d');for(const i of[-1,0,1])E(x,W*.86+i*22,H*.69-Math.abs(Math.sin(t*8+i))*22,11,26,'#ff9f1c');return}
 E(x,W*.82,H*.16,45,45,night?'#f4f1de':'#ffd43b');
 for(let i=0;i<3;i++){const cx=((i*W*.4+t*14)%(W+240))-120;for(const k of[-45,0,45])E(x,cx+k,H*(.13+i*.05)-(k?0:16),48,26,night?'#ffffff22':'#fffc')}
 E(x,W*.2,H*.68,W*.45,H*.17,'#5f9e57');E(x,W*.8,H*.69,W*.5,H*.14,'#4d8c4a');
 x.fillStyle='#8cc152';x.fillRect(0,H*.65,W,H);
 P(x,[[W*.42,H*.65],[W*.52,H*.65],[W*.72,H],[W*.3,H]],'#d2a86e');
 x.fillStyle='#e8c39e';x.fillRect(W*.06,H*.47,W*.23,H*.21);P(x,[[W*.03,H*.48],[W*.1,H*.36],[W*.26,H*.36],[W*.32,H*.48]],'#b5473a');
 x.fillStyle='#6d4223';x.fillRect(W*.15,H*.55,W*.05,H*.13);x.fillRect(W*.08,H*.53,W*.045,H*.06);
 for(const [a,b] of[[.72,.66],[.93,.7],[.36,.64]]){L(x,[W*a,H*b],[W*a,H*(b-.24)],18,'#7b4f2a');for(const k of[[-40,10],[40,10],[0,-28],[0,12]])E(x,W*a+k[0],H*(b-.26)+k[1],50,40,'#2f7d32')}
 E(x,W*.87,H*.87,W*.17,H*.07,'#5dade2');
 for(let i=0;i<60;i++){const a=(i*137)%W,b=H*.72+(i*53)%(H*.27);L(x,[a,b],[a+Math.sin(t*2+i)*4,b-14],3,'#5a8f29')}
 if(winter){x.fillStyle='#ffffff55';x.fillRect(0,H*.35,W,H*.45)}
}
export const scenesFromText=q=>{const body=q.replace(/^.*?(বানাও|তৈরি করো|বানিয়ে দাও)\s*[:：\-]?/,'').trim()||q;
 return (body.match(/[^।!?\n]+[।!?]?/g)||[body]).map(s=>s.trim()).filter(Boolean).slice(0,12).map((s,i)=>({text:s,dialogue:s,character:CHARACTERS[i%3].name,hue:i*25,seconds:4}))};
export function parseStoryboard(txt,fallback){try{const a=JSON.parse(txt.slice(txt.indexOf('['),txt.lastIndexOf(']')+1));if(!a.length)throw 0;
 return a.slice(0,12).map((s,i)=>({...s,text:s.description||s.title||'',dialogue:s.dialogue||'',hue:s.hue||i*25,seconds:+s.seconds||4}))}catch{return fallback}}
async function getAudio(url){const r=await fetch(url,{signal:AbortSignal.timeout(20000)});const b=await r.arrayBuffer();if(!r.ok||!(r.headers.get('content-type')||'').includes('audio')||b.byteLength<1000)throw new Error('TTS');return b}
export async function makeVoice(text,preset=VOICE_PRESETS[0]){const s=String(text||'').trim();if(!s)throw new Error('ভয়েসের লেখা দিন');
 const done=(parts,by)=>({url:URL.createObjectURL(new Blob(parts,{type:'audio/mpeg'})),by:by+' '+preset.label,downloadable:true,preset});
 try{return done([await getAudio(`https://gen.pollinations.ai/audio/${encodeURIComponent(s.slice(0,600))}?voice=${preset.voice}`)],'Pollinations')}catch{}
 const parts=[];for(const p of s.match(/[\s\S]{1,180}(\s|$)|[\s\S]{1,180}/g))parts.push(await getAudio(`https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(p)}&tl=${preset.lang}&client=tw-ob`));return done(parts,'Google')}
const SIZE={'16:9':[1280,720],'9:16':[720,1280],'1:1':[900,900]};
const image=src=>new Promise(ok=>{if(!src)return ok(null);const i=new Image();i.crossOrigin='anonymous';i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=src});
const cover=(x,m,W,H,z=1)=>{const w=m.videoWidth||m.width,h=m.videoHeight||m.height,s=Math.max(W/w,H/h)*z;x.drawImage(m,(W-w*s)/2,(H-h*s)/2,w*s,h*s)};
function caption(x,W,H,text,top){if(!text)return;x.font=`bold ${Math.round(W*(W>H?.03:.048))}px sans-serif`;x.textAlign='center';
 const lines=[''];for(const w of text.split(/\s+/)){const n=(lines.at(-1)+' '+w).trim();x.measureText(n).width>W*.88&&lines.at(-1)?lines.push(w):lines[lines.length-1]=n}
 const lh=W*(W>H?.042:.065);lines.slice(0,4).forEach((l,i,a)=>{const y=top?H*.1+i*lh:H*.95-(a.length-1-i)*lh;x.lineWidth=8;x.strokeStyle='#000';x.lineJoin='round';x.strokeText(l,W/2,y);x.fillStyle=top?'#ffe066':'#fff';x.fillText(l,W/2,y)})}
function recorder(cv,tracks){const type=['video/webm;codecs=vp8,opus','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));if(!type)throw new Error('এই ফোনে ভিডিও রেকর্ড সাপোর্ট নেই');
 const st=cv.captureStream(30);tracks.forEach(t=>st.addTrack(t));const rec=new MediaRecorder(st,{mimeType:type,videoBitsPerSecond:4e6}),data=[];rec.ondataavailable=e=>data.push(e.data);rec.start(500);
 return()=>new Promise(ok=>{rec.onstop=()=>ok(URL.createObjectURL(new Blob(data,{type:'video/webm'})));rec.stop()})}
const loop=(dur,draw)=>new Promise(ok=>{const t0=performance.now();const f=()=>{const t=(performance.now()-t0)/1000;draw(Math.min(t,dur));t<dur?setTimeout(f,33):ok()};f()});
export async function renderScenesVideo(scenes,{aspect='16:9',preset=VOICE_PRESETS[0],onProgress}={}){
 const [W,H]=SIZE[aspect]||SIZE['16:9'],cv=Object.assign(document.createElement('canvas'),{width:W,height:H}),x=cv.getContext('2d');
 const ac=new AudioContext(),out=ac.createMediaStreamDestination();await ac.resume();
 onProgress?.('🎙 কণ্ঠ তৈরি হচ্ছে…');
 const ready=await Promise.all(scenes.map(async s=>{let buf=null;const me=find(s.character);
  try{if(s.dialogue){const v=await makeVoice(s.dialogue,VOICE_PRESETS[me.girl?0:1]);buf=await ac.decodeAudioData(await(await fetch(v.url)).arrayBuffer())}}catch{}
  return{...s,me,buf,bg:await image(s.bgImg)}}));
 const stop=recorder(cv,out.stream.getAudioTracks());let total=0;
 for(const [i,s] of ready.entries()){onProgress?.(`🎬 দৃশ্য ${i+1}/${ready.length}`);
  const dur=Math.max(s.buf?s.buf.duration+1.2:0,s.seconds||4),other=CHARACTERS[(CHARACTERS.indexOf(s.me)+1+i%2)%CHARACTERS.length];
  if(s.buf){const n=ac.createBufferSource();n.buffer=s.buf;n.connect(out);n.start(ac.currentTime+.4)}
  await loop(dur,t=>{const talk=t>.4&&t<(s.buf?s.buf.duration+.4:dur-.5),walk=(i===0||/হাঁট|যায়|আসে/.test(s.action||s.text))&&t<2;
   const close=i%3===2,z=(close?1.45:1)+t/dur*.08;x.save();x.translate(W/2,H*.7);x.scale(z,z);x.translate(-W/2,-H*.7);
   s.bg?cover(x,s.bg,W,H):scenery(x,W,H,s.hue||0,(s.text||'')+(s.dialogue||''),t+total);
   const h=Math.min(H*.55,W*.7),enter=walk?(1-t/2)*W*.3:0;
   person(x,s.me,W*.34-enter,H*.9,h,t,talk,walk,1);person(x,other,W*.68,H*.9,h,t+1.3,false,false,-1);x.restore();
   caption(x,W,H,s.dialogue);if(i===0&&s.title)caption(x,W,H,s.title,true);
   const fade=Math.max(1-t/.3,1-(dur-t)/.3,0);x.fillStyle=`rgba(0,0,0,${fade})`;x.fillRect(0,0,W,H)});
  total+=dur}
 const url=await stop();ac.close();return{url,seconds:Math.round(total)}}
export function parseEdit(q,duration){const n=q.replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));const r=n.match(/(\d+(?:\.\d+)?)\s*(?:-|–|থেকে|to)\s*(\d+(?:\.\d+)?)/),sp=n.match(/(\d+(?:\.\d+)?)\s*x/i),after=k=>(q.match(new RegExp(k+'\\s*[:：]\\s*([^,\\n]+)'))||[])[1]||'';
 return{start:r?+r[1]:0,end:r?Math.min(+r[2],duration||+r[2]):0,speed:sp?Math.min(4,Math.max(.25,+sp[1])):1,aspect:/9:16|খাড়া|শর্টস/.test(n)?'9:16':/1:1|বর্গ/.test(n)?'1:1':'',subtitle:after('সাবটাইটেল'),title:after('শিরোনাম'),mute:/মিউট|শব্দ বন্ধ|mute/i.test(q)}}
export async function editVideoFile(file,e,{onProgress}={}){
 const v=document.createElement('video');v.src=URL.createObjectURL(file);v.playsInline=true;await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error('ভিডিও খোলা যাচ্ছে না'))});
 const [W,H]=SIZE[e.aspect]||[v.videoWidth,v.videoHeight],cv=Object.assign(document.createElement('canvas'),{width:W,height:H}),x=cv.getContext('2d');
 let tracks=[],ac;if(!e.mute){ac=new AudioContext();const d=ac.createMediaStreamDestination();ac.createMediaElementSource(v).connect(d);await ac.resume();tracks=d.stream.getAudioTracks()}else v.muted=true;
 if(e.start){v.currentTime=e.start;await new Promise(ok=>v.onseeked=ok)}
 const end=e.end>e.start?e.end:v.duration;v.playbackRate=e.speed;await v.play();const stop=recorder(cv,tracks);
 await new Promise(ok=>{const f=()=>{cover(x,v,W,H);caption(x,W,H,e.subtitle);if(v.currentTime-e.start<3)caption(x,W,H,e.title,true);onProgress?.(`✂️ এডিট ${Math.round((v.currentTime-e.start)/(end-e.start)*100)}%`);v.currentTime<end&&!v.ended?setTimeout(f,33):ok()};f()});
 v.pause();const url=await stop();ac?.close();return{url,seconds:Math.round((end-e.start)/e.speed)}}
const still=(draw,w,h)=>{const c=Object.assign(document.createElement('canvas'),{width:w,height:h});draw(c.getContext('2d'));return c.toDataURL('image/jpeg',.85)};
export const characterCandidates=(desc,n=4)=>{const s=Math.max(0,CHARACTERS.findIndex(c=>desc.includes(c.name)));return Array.from({length:n},(_,i)=>{const c=CHARACTERS[(s+i)%CHARACTERS.length];return{no:i+1,name:c.name,url:still(x=>{x.fillStyle='#cdeeff';x.fillRect(0,0,320,360);person(x,c,160,345,310,1,false,false,1)},320,360)}})};
export const backgroundCandidates=(desc,n=4)=>Array.from({length:n},(_,i)=>({no:i+1,name:'গ্রাম '+(i+1),url:still(x=>scenery(x,1280,720,i*25,desc+['','রাত','শীত','রান্না'][i],1),1280,720)}));
