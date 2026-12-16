// Auto-rig character system (v4.5) — own code, FRAME GYAN "1 click
// rigging" concept: agent creates a character from an image (AI-made or
// uploaded), auto-rig estimates joints, splits head/body/arms/legs with
// pivots, animates walk/talk/wave/sit/run/eat. ALL characters are saved
// permanently (local + cloud memory, tombstones) and reused in videos.
import {drawGlbPoints,PART_IDS} from './uploadChar.js';
export const LIB_KEY='acb.characters.library.v1';
export const LIB_DELETED_KEY='acb.characters.deleted.v1';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const r3=v=>Math.round(v*1000)/1000;
export function kindOf(name=''){
  const n=String(name||'');
  if(/দাদু|নানু|বুড়ো|বৃদ্ধ/.test(n))return 'old';
  if(/টুনটুনি|সুমি|বউ|মা|মেয়ে|আপু|নারী|স্ত্রী|হিজাব/.test(n))return 'female';
  if(/বাচ্চা|শিশু|ছোট্ট/.test(n))return 'child';
  return 'male';
}
// Proportion-based joints (normalized 0..1 of image). Cartoon heads are
// big: head ~30% of height. Child bigger head, old slightly stooped.
export function estimateJoints(kind='male'){
  const head=kind==='child'?0.34:kind==='female'?0.30:0.29;
  const neck=head+0.02, shoulder=neck+0.035, hip=0.56, knee=0.77;
  const cx=0.5, shW=kind==='female'?0.17:0.19, hipW=0.11;
  return {
    headTop:{x:cx,y:0.02}, headCenter:{x:cx,y:head*0.52},
    neck:{x:cx,y:neck}, chin:{x:cx,y:head},
    shoulderL:{x:cx-shW,y:shoulder}, shoulderR:{x:cx+shW,y:shoulder},
    elbowL:{x:cx-shW-0.07,y:shoulder+0.13}, elbowR:{x:cx+shW+0.07,y:shoulder+0.13},
    wristL:{x:cx-shW-0.09,y:shoulder+0.26}, wristR:{x:cx+shW+0.09,y:shoulder+0.26},
    hipL:{x:cx-hipW,y:hip}, hipR:{x:cx+hipW,y:hip}, hipCenter:{x:cx,y:hip},
    kneeL:{x:cx-hipW,y:knee}, kneeR:{x:cx+hipW,y:knee},
    ankleL:{x:cx-hipW-0.01,y:0.97}, ankleR:{x:cx+hipW+0.01,y:0.97},
    mouth:{x:cx,y:head*0.78}, eyeL:{x:cx-0.055,y:head*0.52},
    eyeR:{x:cx+0.055,y:head*0.52},
  };
}
// Refine from pixels: bounding box of non-background (not near-white,
// not transparent) pixels + widest row in shoulder band. Pure/testable.
export function analyzePixels(data,w,h){
  if(!data||!w||!h)return null;
  let minX=w,maxX=-1,minY=h,maxY=-1;
  const rowCount=new Array(h).fill(0);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,a=data[i+3];
    if(a<24)continue;
    if(data[i]>242&&data[i+1]>242&&data[i+2]>242)continue; // white bg
    if(x<minX)minX=x; if(x>maxX)maxX=x;
    if(y<minY)minY=y; if(y>maxY)maxY=y;
    rowCount[y]++;
  }
  if(maxX<0)return null;
  return {bbox:{x:minX/w,y:minY/h,w:(maxX-minX+1)/w,h:(maxY-minY+1)/h},
    rowCount:rowCount.map(c=>c/w)};
}
export function jointsFromAnalysis(analysis,kind='male'){
  const j=estimateJoints(kind);
  if(!analysis?.bbox)return j;
  const b=analysis.bbox;
  // Map proportion joints into the detected character box.
  const map=p=>({x:r3(b.x+p.x*b.w),y:r3(b.y+p.y*b.h)});
  for(const k of Object.keys(j))j[k]=map(j[k]);
  // Shoulder width from widest row in the 28–42% band of the box.
  if(analysis.rowCount?.length){
    const H=analysis.rowCount.length;
    let best=0;
    for(let y=Math.floor(H*(b.y+b.h*0.28));y<H*(b.y+b.h*0.42);y++)
      best=Math.max(best,analysis.rowCount[y]||0);
    if(best>0.05){
      const half=clamp(best/2,0.08,0.34), cx=b.x+b.w/2;
      j.shoulderL.x=r3(cx-half); j.shoulderR.x=r3(cx+half);
      j.elbowL.x=r3(cx-half-0.05); j.elbowR.x=r3(cx+half+0.05);
      j.wristL.x=r3(cx-half-0.07); j.wristR.x=r3(cx+half+0.07);
    }
  }
  return j;
}
// Parts = image rectangles + pivot joint each part rotates around.
export function partsFromJoints(j){
  const top=j.headTop.y, chin=j.chin.y, hip=j.hipCenter.y;
  const cx=j.hipCenter.x;
  const part=(id,x,y,w,h,pivot)=>({id,
    rect:{x:r3(clamp(x,0,1)),y:r3(clamp(y,0,1)),
      w:r3(clamp(w,0.02,1)),h:r3(clamp(h,0.02,1))},
    pivot:{x:r3(pivot.x),y:r3(pivot.y)}});
  return [
    part('legL',cx-0.20,hip-0.02,0.20,1-hip+0.02,j.hipL),
    part('legR',cx,hip-0.02,0.20,1-hip+0.02,j.hipR),
    part('armL',j.wristL.x-0.07,j.shoulderL.y-0.03,
      j.shoulderL.x-j.wristL.x+0.14,j.wristL.y-j.shoulderL.y+0.08,j.shoulderL),
    part('torso',cx-0.24,chin-0.02,0.48,hip-chin+0.06,j.hipCenter),
    part('armR',j.shoulderR.x-0.07,j.shoulderR.y-0.03,
      j.wristR.x-j.shoulderR.x+0.14,j.wristR.y-j.shoulderR.y+0.08,j.shoulderR),
    part('head',cx-0.26,top-0.01,0.52,chin-top+0.05,j.neck),
  ];
}
export function autoRig({name='',kind,analysis=null}={}){
  const k=kind||kindOf(name);
  const joints=jointsFromAnalysis(analysis,k);
  return {version:2,kind:k,joints,parts:partsFromJoints(joints),
    mouth:joints.mouth,eyeL:joints.eyeL,eyeR:joints.eyeR,
    method:analysis?'image-analysis+proportions':'proportions'};
}
const slug=s=>String(s||'character').trim().toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'')||'character';
export function makeCharacter({name,img,style='',clothing='',source='agent',
  kind,analysis=null,rig=null}={}){
  const nm=String(name||'ক্যারেক্টার').trim()||'ক্যারেক্টার';
  return {id:'char-'+slug(nm)+'-'+slug(style||source).slice(0,24),
    name:nm,img:String(img||''),style:String(style||''),
    clothing:String(clothing||''),source,kind:kind||kindOf(nm),
    rig:rig||autoRig({name:nm,kind,analysis}),
    createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),
    uses:0};
}
// ---- permanent library (local; cloud merge below) ----
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
export function loadDeleted(){const v=read(LIB_DELETED_KEY,[]);
  return Array.isArray(v)?v:[]}
export function reprocessCharacter(c){
  if(!c||c.rig?.version>=2)return c;
  const joints=c.rig?.joints||estimateJoints(c.kind||kindOf(c.name));
  return {...c,rig:{...(c.rig||{}),version:2,kind:c.rig?.kind||c.kind||kindOf(c.name),
    joints,parts:partsFromJoints(joints),mouth:joints.mouth,
    eyeL:joints.eyeL,eyeR:joints.eyeR,method:'reprocessed-v2-alpha-mask'},
    reprocessedAt:new Date().toISOString()};
}
export function loadLibrary(){
  const v=read(LIB_KEY,[]); const del=new Set(loadDeleted());
  const list=(Array.isArray(v)?v:[]).filter(c=>c&&c.id&&(c.img||c.rig?.partImages||c.rig?.glb)&&!del.has(c.id));
  const fixed=list.map(reprocessCharacter); // v4.7: old white-box rigs auto-fixed
  if(fixed.some((c,i)=>c!==list[i]))write(LIB_KEY,fixed.slice(0,60));
  return fixed;
}
export function saveLibrary(list){return write(LIB_KEY,(list||[]).slice(0,60))}
// Save (or update same id/name+style) — agents call this automatically.
export function saveCharacter(character){
  if(!character?.img)return null;
  const list=loadLibrary();
  const i=list.findIndex(c=>c.id===character.id||
    (c.name===character.name&&(c.style||'')===(character.style||'')));
  const prev=i>=0?list[i]:null;
  const rec={...prev,...character,
    id:prev?.id||character.id,
    createdAt:prev?.createdAt||character.createdAt,
    uses:(prev?.uses||0)+(character.uses||0),
    updatedAt:new Date().toISOString()};
  if(i>=0)list[i]=rec; else list.unshift(rec);
  // explicit save revives a tombstoned id
  write(LIB_DELETED_KEY,loadDeleted().filter(id=>id!==rec.id));
  saveLibrary(list);
  return rec;
}
export function renameCharacter(id,name){
  const list=loadLibrary(); const c=list.find(x=>x.id===id);
  if(!c||!String(name||'').trim())return null;
  c.name=String(name).trim(); c.updatedAt=new Date().toISOString();
  saveLibrary(list); return c;
}
export function deleteCharacter(id){
  saveLibrary(loadLibrary().filter(c=>c.id!==id));
  const del=loadDeleted(); if(!del.includes(id))del.push(id);
  write(LIB_DELETED_KEY,del.slice(-200));
}
export function findCharacter(name,style=''){
  const n=String(name||'').trim(); if(!n)return null;
  const list=loadLibrary();
  return list.find(c=>c.name===n&&(!style||(c.style||'')===style))||
    list.find(c=>c.name===n)||
    list.find(c=>n.includes(c.name)||c.name.includes(n))||null;
}
export function touchCharacter(id){
  const list=loadLibrary(); const c=list.find(x=>x.id===id);
  if(c){c.uses=(c.uses||0)+1;c.updatedAt=new Date().toISOString();
    saveLibrary(list)}
  return c||null;
}
// Cloud: keep payload light — URL images always, data: only if small.
export function cloudCharacters(list){
  return (list||[]).slice(0,40).map(c=>{
    const parts=c.rig?.partImages;
    const partsSize=parts?Object.values(parts)
      .reduce((a,p)=>a+(p.img?.length||0),0):0;
    // uploaded rigged characters: parts ARE the character — keep them
    // in cloud when the whole payload stays light (<800KB of data URLs)
    if(parts&&partsSize<800000)
      return {...c,img:c.img&&c.img.length>260000?'':c.img};
    const glb=c.rig?.glb;
    if(glb){ // GLB preview points are small; thumbnail may be dropped
      const slim={...c,img:c.img&&c.img.length>260000?'':c.img};
      return slim.img?slim:{...slim,img:c.img};
    }
    return {...c,
      img:c.img&&c.img.startsWith('data:')&&c.img.length>180000?'':c.img};
  }).filter(c=>c.img||c.rig?.partImages||c.rig?.glb);
}
// v4.8: videos use the LIBRARY first (user uploads his rigging
// character; agent creation is optional/secondary). Exact name ->
// uploaded pool (deterministic per story name) -> built-in kind match
// -> any saved. AI creation only when the library is empty.
export function pickLibraryCharacter(name,list=loadLibrary()){
  const chars=(list||[]).filter(c=>c&&c.img);
  if(!chars.length)return null;
  const exact=findCharacter(name);
  if(exact&&chars.some(c=>c.id===exact.id))return exact;
  const uploaded=chars.filter(c=>c.source==='upload'||c.rig?.uploaded);
  const hash=Math.abs([...String(name||'রফিক')]
    .reduce((a,ch)=>a+ch.charCodeAt(0),0));
  if(uploaded.length)return uploaded[hash%uploaded.length];
  const kind=kindOf(name);
  return chars.find(c=>(c.kind||kindOf(c.name))===kind)||chars[hash%chars.length];
}
// Drag-edited joints / part positions persist (local + cloud via sync).
export function updateCharacterRig(id,rig){
  const list=loadLibrary();const c=list.find(x=>x.id===id);
  if(!c||!rig)return null;
  c.rig=rig;c.updatedAt=new Date().toISOString();
  saveLibrary(list);return c;
}
export function mergeCharacters(local,cloud,deleted=[]){
  const del=new Set([...(deleted||[]),...loadDeleted()]);
  const byId=new Map();
  for(const c of [...(cloud||[]),...(local||[])]){
    if(!c?.id||(!c.img&&!c.rig?.partImages&&!c.rig?.glb)||del.has(c.id))continue;
    const prev=byId.get(c.id);
    if(!prev||String(c.updatedAt||'')>=String(prev.updatedAt||''))
      byId.set(c.id,{...prev,...c,uses:Math.max(prev?.uses||0,c.uses||0)});
  }
  return [...byId.values()]
    .sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))
    .slice(0,60);
}
// ---- pose: joint angles per action (radians, + = swing forward) ----
// FRAME GYAN techniques (v4.6): proper walk-cycle phases
// (contact/down/passing/up), face turn, digging, jump+splash, idle
// breathing — agents pick these actions in per-second beats.
export const RIG_ACTIONS=['হাঁটে','কথা বলে','হাত নাড়ে','বসে','দৌড়ায়','খায়',
  'মুখ ঘোরায়','মাটি খোঁড়ে','লাফ দেয়','মাছ লাফ দেয়','দাঁড়িয়ে থাকে'];
export function rigActionKind(action){
  const a=String(action||'');
  if(/মাছ|fish/i.test(a))return 'fishjump';
  if(/খোঁড়|খুঁড়|dig|কোদাল/i.test(a))return 'dig';
  if(/লাফ|jump/i.test(a))return 'jump';
  if(/মুখ\s*ঘোর|ঘুরিয়ে\s*তাক|face\s*turn|তাকায়/i.test(a))return 'faceturn';
  if(/দাঁড়িয়ে|idle|অপেক্ষা|শ্বাস/i.test(a))return 'idle';
  if(/দৌড়|run/i.test(a))return 'run';
  if(/হাঁট|walk|যায়|আসে|এগো/i.test(a))return 'walk';
  if(/হাত\s*নাড়|wave|বিদায়|সালাম/i.test(a))return 'wave';
  if(/বস|sit/i.test(a))return 'sit';
  if(/খা|eat|রান্না|cook/i.test(a))return 'eat';
  return 'talk';
}
// One walk cycle = contact -> down -> passing -> up (per leg, offset half
// cycle). Returns phase names + body height so agents/QA can name them.
export function walkCycle(t=0,speed=7){
  const c=((t*speed)/(Math.PI*2))%1, cc=c<0?c+1:c;
  const name=f=>f<0.25?'contact':f<0.5?'down':f<0.75?'passing':'up';
  const nameBn=f=>({contact:'পা মাটিতে (contact)',down:'শরীর নামে (down)',
    passing:'পা পার হয় (passing)',up:'শরীর ওঠে (up)'}[name(f)]);
  return {cycle:cc,phaseL:name(cc),phaseR:name((cc+0.5)%1),
    phaseBn:nameBn(cc),
    // body lowest at down, highest at up — classic walk bob
    height:Math.sin(cc*Math.PI*4)*0.5+0.5};
}
export function poseFor(action='talk',t=0,{talking=false,beat=null}={}){
  const act=rigActionKind(action);
  const moving=act==='walk'||act==='run';
  const speed=act==='run'?11:7;
  const swing=moving?Math.sin(t*speed)*0.6:0;
  const pose={act,
    legL:swing,legR:-swing,
    armL:moving?-swing*0.8:Math.sin(t*2.4)*0.10+0.06,
    armR:moving?swing*0.8:-Math.sin(t*2.4)*0.10-0.06,
    headTilt:Math.sin(t*(talking?4:1.8))*0.05+(beat?.headTilt||0),
    bob:moving?Math.abs(Math.sin(t*speed))*0.028:Math.sin(t*2.2)*0.008,
    crouch:act==='sit'?0.30:0,
    mouthOpen:talking?Math.abs(Math.sin(t*11))*0.9+0.1:0.08,
    blink:beat?!!beat.blink&&(t%1)<0.16:(t%3.4)>3.22};
  // FRAME GYAN v4.6 fields (all actions get breathing; idle shows it most)
  const wc=walkCycle(t,speed);
  pose.walkPhase=wc.phaseL; pose.walkPhaseBn=wc.phaseBn;
  pose.breath=Math.sin(t*1.9)*0.5+0.5;           // idle breathing 0..1
  pose.torsoLean=0; pose.headTurn=0; pose.jumpY=0; pose.splash=0;
  pose.legLiftL=0; pose.legLiftR=0; pose.digCycle=0;
  if(moving){ // contact/down/passing/up: passing leg lifts, body dips/rises
    pose.bob=(wc.height*0.030+0.006)*(act==='run'?1.5:1);
    pose.legLiftL=Math.max(0,Math.sin(t*speed))*0.045;
    pose.legLiftR=Math.max(0,-Math.sin(t*speed))*0.045;
    pose.torsoLean=act==='run'?0.14:0.05;
  }
  if(act==='idle'||act==='talk')pose.bob=Math.sin(t*1.9)*0.010;
  if(act==='faceturn'||beat?.faceTurn!=null)
    pose.headTurn=beat?.faceTurn!=null?clamp(beat.faceTurn,-1,1)
      :Math.sin(t*1.6);                            // -1 left .. +1 right
  if(act==='dig'){ // bend, thrust arms down-forward, lift, repeat
    const d=(t*0.9)%1; pose.digCycle=d;
    const thrust=Math.sin(d*Math.PI*2);
    pose.torsoLean=0.42+thrust*0.22; pose.crouch=0.16+Math.max(0,thrust)*0.10;
    pose.armL=-0.85+thrust*0.55; pose.armR=0.95-thrust*0.55;
    pose.legL=0.22; pose.legR=-0.18; pose.headTilt=0.28+thrust*0.10;
    pose.bob=Math.max(0,-thrust)*0.012;
  }
  if(act==='jump'||act==='fishjump'){ // crouch -> airborne -> splash land
    const d=(t*0.55)%1, air=clamp((d-0.22)/0.5,0,1);
    pose.jumpY=Math.sin(air*Math.PI)*0.30;
    pose.crouch=d<0.22?0.26*(d/0.22):d>0.72&&d<0.86?0.20:0.04;
    pose.armL=pose.jumpY>0.05?2.3:0.2; pose.armR=pose.jumpY>0.05?-2.5:-0.2;
    pose.legL=pose.jumpY>0.05?0.45:0.08; pose.legR=pose.jumpY>0.05?-0.35:-0.08;
    pose.splash=(d>0.72&&d<0.97)?1-(d-0.72)/0.25:0; // water burst on landing
    pose.fish=act==='fishjump';
  }
  if(act==='wave')pose.armR=-2.55+Math.sin(t*9)*0.45;
  if(act==='eat')pose.armR=-2.0+Math.sin(t*3.2)*0.35;
  if(act==='sit'){pose.legL=1.15;pose.legR=0.95}
  if(talking&&act==='talk'){
    pose.armR=-0.55+Math.sin(t*6)*0.32;
    pose.armL=0.45+Math.cos(t*6)*0.28;
  }
  if(beat){pose.armR+=(beat.armBoost||0)*0.35;
    pose.armL-=(beat.armBoost||0)*0.2}
  return pose;
}
// ---- v4.7 background removal: edge flood-fill, never white boxes ----
// Old bug: only pure white (>238) was keyed, so cream/grey AI backgrounds
// stayed opaque inside rotating part rectangles = white boxes. Now the
// background colour is sampled from the image border and flood-filled
// from the edges (handles white/cream/grey gradients, JPEG noise and
// solid chroma magenta/green), edges are feathered + despilled, alpha
// coverage is validated, parts are alpha-masked silhouettes (not
// rectangles), and if removal fails the WHOLE image animates gently —
// rectangular parts are never shown.
const median=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[b.length>>1]:0};
export function sampleBorderColor(data,w,h){
  const R=[],G=[],B=[];
  const push=(x,y)=>{const i=(y*w+x)*4;if(data[i+3]>24){R.push(data[i]);G.push(data[i+1]);B.push(data[i+2])}};
  for(let x=0;x<w;x+=Math.max(1,w>>6)){push(x,0);push(x,h-1)}
  for(let y=0;y<h;y+=Math.max(1,h>>6)){push(0,y);push(w-1,y)}
  return R.length?{r:median(R),g:median(G),b:median(B)}:{r:255,g:255,b:255};
}
const colorDist=(r,g,b,c)=>Math.sqrt((r-c.r)**2+(g-c.g)**2+(b-c.b)**2);
export function isBackgroundPixel(r,g,b,bg){
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=mx-mn;
  const d=colorDist(r,g,b,bg);
  const bgMx=Math.max(bg.r,bg.g,bg.b),bgSat=bgMx-Math.min(bg.r,bg.g,bg.b);
  if(bgSat>70)return d<105;                       // chroma magenta/green
  if(bgMx>185&&bgSat<42)                          // white/cream/light grey
    return d<88&&(mx>178&&sat<52||d<42);
  return d<52;                                    // any solid border colour
}
export function validateAlpha(data,w,h){
  let transparent=0,fg=0,white=0,borderT=0,borderN=0,cornerW=0,cornerN=0;
  const cw=Math.max(2,Math.round(w*0.14)),ch=Math.max(2,Math.round(h*0.14));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,a=data[i+3];
    const isWhite=a>160&&data[i]>238&&data[i+1]>238&&data[i+2]>238;
    if(a<24)transparent++;else fg++;
    if(isWhite)white++;
    if(x===0||y===0||x===w-1||y===h-1){borderN++;if(a<24)borderT++}
    if((x<cw||x>=w-cw)&&(y<ch||y>=h-ch)){cornerN++;if(isWhite)cornerW++}
  }
  const n=w*h,stats={transparentRatio:transparent/n,foregroundRatio:fg/n,
    opaqueWhiteRatio:white/n,borderTransparentRatio:borderN?borderT/borderN:0,
    cornerWhiteRatio:cornerN?cornerW/cornerN:0};
  stats.ok=stats.borderTransparentRatio>0.92&&stats.foregroundRatio>0.04&&
    stats.foregroundRatio<0.90&&stats.cornerWhiteRatio<0.02;
  return stats;
}
// QA: white-rectangle artifact detector for a rendered/prepared frame.
export function detectWhiteRectangles(data,w,h){
  const s=validateAlpha(data,w,h);
  return {...s,rectangular:s.cornerWhiteRatio>0.05||
    (s.borderTransparentRatio<0.5&&s.opaqueWhiteRatio>0.25)};
}
export function removeBackgroundPixels(input,w,h){
  const data=new Uint8ClampedArray(input);
  const bg=sampleBorderColor(data,w,h);
  const before=validateAlpha(data,w,h);
  if(before.borderTransparentRatio>0.92&&before.foregroundRatio<0.9)
    return {data,bg,removedRatio:before.transparentRatio,stats:before,ok:before.ok};
  const removed=new Uint8Array(w*h),stack=[];
  const tryPush=(x,y,pr,pg,pb)=>{
    if(x<0||y<0||x>=w||y>=h)return;
    const p=y*w+x;if(removed[p])return;
    const i=p*4;if(data[i+3]<24){removed[p]=1;stack.push(p);return}
    const r=data[i],g=data[i+1],b=data[i+2];
    // bg-like, or a smooth gradient step from an already-removed pixel
    const local=pr==null?0:Math.abs(r-pr)+Math.abs(g-pg)+Math.abs(b-pb);
    if(isBackgroundPixel(r,g,b,bg)||(local<26&&colorDist(r,g,b,bg)<120)){
      removed[p]=1;stack.push(p);
    }
  };
  for(let x=0;x<w;x++){tryPush(x,0);tryPush(x,h-1)}
  for(let y=0;y<h;y++){tryPush(0,y);tryPush(w-1,y)}
  while(stack.length){
    const p=stack.pop(),x=p%w,y=(p/w)|0,i=p*4;
    tryPush(x+1,y,data[i],data[i+1],data[i+2]);
    tryPush(x-1,y,data[i],data[i+1],data[i+2]);
    tryPush(x,y+1,data[i],data[i+1],data[i+2]);
    tryPush(x,y-1,data[i],data[i+1],data[i+2]);
  }
  // Enclosed background pockets (between hand/sleeve, arm/torso, legs)
  // never touch the border, so flood-fill misses them — they were the
  // last white specks. Remove small bg-coloured components; large
  // white clothing components are preserved.
  {
    const seen=new Uint8Array(w*h),maxPocket=Math.max(240,w*h*0.025);
    for(let start=0;start<w*h;start++){
      if(removed[start]||seen[start])continue;
      const si=start*4;
      if(data[si+3]<24||!isBackgroundPixel(data[si],data[si+1],data[si+2],bg))continue;
      const comp=[],stack2=[start];seen[start]=1;
      while(stack2.length){const q=stack2.pop();comp.push(q);
        const qx=q%w,qy=(q/w)|0;
        for(const nb of [q-1,q+1,q-w,q+w]){
          if(nb<0||nb>=w*h||seen[nb]||removed[nb])continue;
          if(Math.abs((nb%w)-qx)>1)continue;
          const ni=nb*4;
          if(data[ni+3]>=24&&isBackgroundPixel(data[ni],data[ni+1],data[ni+2],bg)){
            seen[nb]=1;stack2.push(nb)}
        }
        if(comp.length>maxPocket)break;
      }
      if(comp.length<=maxPocket)for(const q of comp)removed[q]=1;
    }
  }
  let removedCount=0;
  for(let p=0;p<w*h;p++)if(removed[p]){data[p*4+3]=0;removedCount++}
  // feather + despill the silhouette edge (pixels touching removed bg)
  const bgMx=Math.max(bg.r,bg.g,bg.b),bgSat=bgMx-Math.min(bg.r,bg.g,bg.b);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=y*w+x;if(removed[p])continue;
    const near=(x>0&&removed[p-1])||(x<w-1&&removed[p+1])||
      (y>0&&removed[p-w])||(y<h-1&&removed[p+w]);
    if(!near)continue;
    const i=p*4,d=colorDist(data[i],data[i+1],data[i+2],bg);
    if(d<70)data[i+3]=Math.round(data[i+3]*clamp((d-18)/52,0.08,1));
    if(bgSat>70){ // pull chroma fringe toward neutral
      const avg=(data[i]+data[i+1]+data[i+2])/3;
      for(let k=0;k<3;k++)if(Math.abs(data[i+k]-avg)>40)
        data[i+k]=Math.round(data[i+k]*0.55+avg*0.45);
    }
  }
  const stats=validateAlpha(data,w,h);
  return {data,bg,removedRatio:removedCount/(w*h),stats,ok:stats.ok};
}
// Alpha-masked part silhouettes: every foreground pixel is assigned to
// head/torso/arm/leg zones (with joint overlap), so a rotating part can
// only ever show character pixels — never a rectangle of background.
const segDist=(x,y,a,b)=>{
  const vx=b.x-a.x,vy=b.y-a.y,L=vx*vx+vy*vy||1e-9;
  const t=clamp(((x-a.x)*vx+(y-a.y)*vy)/L,0,1);
  return Math.hypot(x-(a.x+vx*t),y-(a.y+vy*t));
};
export function partForPoint(x,y,j){
  const cx=j.hipCenter.x,chin=j.chin.y,hip=j.hipCenter.y;
  if(y<=chin+0.035)return 'head';
  const armL=segDist(x,y,j.shoulderL,j.wristL),armR=segDist(x,y,j.shoulderR,j.wristR);
  if(y>j.shoulderL.y-0.03&&y<j.wristL.y+0.07&&Math.abs(x-cx)>0.145){
    if(x<cx&&armL<0.105)return 'armL';
    if(x>=cx&&armR<0.105)return 'armR';
  }
  if(y>=hip-0.015)return x<cx?'legL':'legR';
  return 'torso';
}
export function maskPartPixels(data,w,h,rig){
  const j=rig?.joints||estimateJoints(rig?.kind);
  const ids=['legL','legR','armL','torso','armR','head'];
  const parts={};for(const id of ids)parts[id]=new Uint8ClampedArray(data.length);
  const put=(id,i)=>{parts[id][i]=data[i];parts[id][i+1]=data[i+1];
    parts[id][i+2]=data[i+2];parts[id][i+3]=data[i+3]};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;if(data[i+3]<8)continue;
    const u=x/w,v=y/h,id=partForPoint(u,v,j);put(id,i);
    // joint overlap so rotations never open a gap
    if(Math.abs(v-j.chin.y)<0.028)put(id==='head'?'torso':'head',i);
    if(Math.abs(v-j.hipCenter.y)<0.028&&id!=='armL'&&id!=='armR')
      put(id==='torso'?(u<j.hipCenter.x?'legL':'legR'):'torso',i);
    if((id==='armL'||id==='armR')&&v<j.shoulderL.y+0.05)put('torso',i);
  }
  // Hidden-area fill (Kavya auto-cut / GameShipKit cut-into-parts):
  // extend each part's own clothing/skin colour into the transparent
  // area around its joint, so when the part rotates the area it used
  // to cover shows filled clothing — never a hole or background box.
  const jointZones={head:[j.neck],torso:[j.neck,j.hipCenter,j.shoulderL,j.shoulderR],
    armL:[j.shoulderL],armR:[j.shoulderR],legL:[j.hipL],legR:[j.hipR]};
  for(const id of ids){
    const px=parts[id],zones=jointZones[id]||[];
    const steps=Math.max(3,Math.round(w*0.045));
    for(let step=0;step<steps;step++){
      const add=[];
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=(y*w+x)*4;if(px[i+3]>=8)continue;
        const u=x/w,v=y/h;
        if(!zones.some(z=>Math.hypot(u-z.x,(v-z.y)*h/w)<0.16))continue;
        for(const nb of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
          const [nx,ny]=nb;if(nx<0||ny<0||nx>=w||ny>=h)continue;
          const ni=(ny*w+nx)*4;
          if(px[ni+3]>=8){add.push([i,ni]);break}
        }
      }
      if(!add.length)break;
      for(const [i,ni] of add){px[i]=px[ni];px[i+1]=px[ni+1];
        px[i+2]=px[ni+2];px[i+3]=255}
    }
  }
  return parts;
}
// Mesh-like bending (Rigby2D bending meshes / GameShipKit triangle
// mesh): a limb is drawn in horizontal mesh strips whose rotation
// grows along the limb, so elbows/knees bend instead of the whole
// part rotating like a stiff paper doll. Pure geometry, testable.
export function meshStripAngles(angle,strips=14,bend=0.55){
  return Array.from({length:strips},(_,i)=>{
    const f=strips<=1?1:i/(strips-1);
    return angle*(1-bend+bend*f*f);
  });
}
export function prepareRigImage(img,rig=null){
  if(!img||typeof document==='undefined')return img;
  const rigKey=(rig?.version||0)+'|'+(rig?.kind||'');
  if(img._rigCanvas&&img._rigKey===rigKey)return img._rigCanvas;
  try{
    const nw=img.naturalWidth||img.width,nh=img.naturalHeight||img.height;
    if(!nw||!nh)return img;
    const scale=Math.min(1,640/Math.max(nw,nh));
    const w=Math.max(2,Math.round(nw*scale)),h=Math.max(2,Math.round(nh*scale));
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(img,0,0,w,h);
    const raw=ctx.getImageData(0,0,w,h); // throws if canvas tainted
    const out=removeBackgroundPixels(raw.data,w,h);
    ctx.putImageData(new ImageData(out.data,w,h),0,0);
    c._stats=out.stats;c._ok=out.ok;c._bg=out.bg;
    c._parts=null;
    if(out.ok){ // build masked part canvases only when removal is proven
      const masked=maskPartPixels(out.data,w,h,rig||img._rig||{});
      c._parts={};
      for(const [id,px] of Object.entries(masked)){
        const pc=document.createElement('canvas');pc.width=w;pc.height=h;
        pc.getContext('2d').putImageData(new ImageData(px,w,h),0,0);
        c._parts[id]=pc;
      }
    }
    c._rig=rig||img._rig;c._character=img._character;
    img._rigCanvas=c;img._rigKey=rigKey;img._rigOk=out.ok;
    img._rigStats=out.stats;
    return c;
  }catch{
    img._rigOk=false;img._rigStats=null; // tainted/unreadable -> fallback
    return img;
  }
}
// Processed transparent PNG for permanent saving (null if removal failed).
export function processedCharacterDataUrl(img,rig=null,maxW=420){
  try{
    const c=prepareRigImage(img,rig);
    if(!c||c===img||!c._ok)return null;
    if(c.width<=maxW)return c.toDataURL('image/png');
    const s=maxW/c.width,out=document.createElement('canvas');
    out.width=maxW;out.height=Math.round(c.height*s);
    out.getContext('2d').drawImage(c,0,0,out.width,out.height);
    return out.toDataURL('image/png');
  }catch{return null}
}
export function analyzeImageElement(img){
  try{
    const w=96,h=Math.max(24,Math.round(96*(img.naturalHeight||img.height)/
      Math.max(1,img.naturalWidth||img.width)));
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(img,0,0,w,h);
    const raw=ctx.getImageData(0,0,w,h);
    const out=removeBackgroundPixels(raw.data,w,h);
    return analyzePixels(out.ok?out.data:raw.data,w,h);
  }catch{return null}
}
// Draw rigged character: masked parts rotate around their pivots. If
// background removal did not validate, the whole image sways gently —
// white rectangular parts are impossible by construction.
// x=centre, ground=feet y, h=height px.
// Uploaded part images (v4.8): cache + preload so video frames never
// miss a part while its data URL is still decoding.
const partImgCache=new Map();
export function partImageEl(url){
  if(!url)return null;
  let el=partImgCache.get(url);
  if(!el){el=new Image();el.crossOrigin='anonymous';el.src=url;
    partImgCache.set(url,el)}
  return el.complete&&el.naturalWidth?el:null;
}
export async function preloadRigParts(rig){
  const urls=Object.values(rig?.partImages||{}).map(p=>p.img).filter(Boolean);
  await Promise.all(urls.map(url=>new Promise(res=>{
    const el=partImageEl(url);
    if(el)return res();
    const raw=partImgCache.get(url);
    if(!raw)return res();
    raw.addEventListener('load',res,{once:true});
    raw.addEventListener('error',res,{once:true});
    setTimeout(res,8000);
  })));
}
export function drawRiggedCharacter(ctx,img,rig,{x,ground,h,t=0,
  action='talk',talking=false,flip=false,beat=null}={}){
  if(!rig?.parts&&!rig?.partImages&&!rig?.glb)return false;
  // GLB uploaded character: rotating 3D preview points/wireframe.
  if(rig.glb?.points?.length){
    const pose=poseFor(action,t,{talking,beat});
    ctx.save();
    if(flip){ctx.translate(x*2,0);ctx.scale(-1,1)}
    drawGlbPoints(ctx,rig.glb,{x,ground:ground-(pose.jumpY||0)*h,
      h:h*(1-pose.crouch*0.4),t});
    drawActionEffects(ctx,{x,ground,h,t,pose});
    ctx.restore();
    return true;
  }
  if(!img)return false;
  const src=prepareRigImage(img,rig);
  const iw=src.width||img.width,ih=src.height||img.height;
  if(!iw||!ih)return false;
  const pose=poseFor(action,t,{talking,beat});
  const w=h*iw/ih, top=ground-h*(1-pose.crouch)+pose.bob*h-(pose.jumpY||0)*h;
  const px=u=>x-w/2+u*w, py=v=>top+v*h*(1-pose.crouch*0.4);
  ctx.save();
  if(flip){ctx.translate(x*2,0);ctx.scale(-1,1)}
  ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();
  ctx.ellipse(x,ground+h*0.015,h*0.24,h*0.035,0,0,7);ctx.fill();
  if(rig.partImages){
    // Uploaded rigging character: each saved part rotates around its
    // (drag-editable) pivot with the same pose actions.
    const angles={legL:pose.legL,legR:pose.legR,armL:pose.armL,
      armR:pose.armR,torso:Math.sin(t*2)*0.015+(pose.torsoLean||0),
      head:pose.headTilt+(pose.torsoLean||0)*0.4,mouth:pose.headTilt};
    let drew=0;
    for(const id of PART_IDS){
      const part=rig.partImages[id];if(!part)continue;
      const el=partImageEl(part.img);if(!el)continue;
      const lift=id==='legL'?pose.legLiftL:id==='legR'?pose.legLiftR:0;
      ctx.save();
      ctx.translate(px(part.pivot.x),py(part.pivot.y));
      ctx.rotate((angles[id]||0)+((part.rotation||0)*Math.PI/180));
      if(id==='head'&&pose.headTurn)
        ctx.transform(1-Math.abs(pose.headTurn)*0.38,0,pose.headTurn*0.10,1,
          pose.headTurn*w*0.045,0);
      if(id==='torso')ctx.scale(1+pose.breath*0.022,1+pose.breath*0.012);
      if(id==='mouth')ctx.scale(1,0.35+pose.mouthOpen*0.9);
      ctx.translate(-px(part.pivot.x),-py(part.pivot.y));
      ctx.drawImage(el,px(part.x),py(part.y)-(lift||0)*h,
        part.w*w,part.h*h*(1-pose.crouch*0.4));
      ctx.restore();drew++;
    }
    if(drew){
      if(pose.blink&&!rig.partImages.mouth){
        ctx.fillStyle='#f2c79b';
        for(const e of [rig.eyeL,rig.eyeR].filter(Boolean))
          ctx.fillRect(px(e.x)-h*0.022,py(e.y)-h*0.012,h*0.044,h*0.024);
      }
      drawActionEffects(ctx,{x,ground,h,t,pose});
      ctx.restore();
      return true;
    }
    // parts still decoding -> whole-image fallback below this frame
  }
  if(!src._ok||!src._parts){
    // FALLBACK: whole image, gentle sway/breathing, rounded clip.
    ctx.translate(x,ground);ctx.rotate(Math.sin(t*1.9)*0.018);
    ctx.scale(1+pose.breath*0.012,1+pose.breath*0.008);ctx.translate(-x,-ground);
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(x-w/2,top,w,ground-top,Math.min(28,w*0.09));
    else ctx.rect(x-w/2,top,w,ground-top);
    ctx.clip();
    ctx.drawImage(src,x-w/2,top,w,ground-top);
    ctx.restore();
    return true;
  }
  const angles={legL:pose.legL,legR:pose.legR,armL:pose.armL,
    armR:pose.armR,torso:Math.sin(t*2)*0.015+(pose.torsoLean||0),
    head:pose.headTilt+(pose.torsoLean||0)*0.4};
  for(const part of rig.parts){
    const pc=src._parts[part.id];if(!pc)continue;
    const ang=angles[part.id]||0;
    ctx.save();
    ctx.translate(px(part.pivot.x),py(part.pivot.y));
    ctx.rotate(ang);
    if(part.id==='head'&&pose.headTurn)
      ctx.transform(1-Math.abs(pose.headTurn)*0.38,0,pose.headTurn*0.10,1,
        pose.headTurn*w*0.045,0);
    if(part.id==='torso')ctx.scale(1+pose.breath*0.022,1+pose.breath*0.012);
    ctx.translate(-px(part.pivot.x),-py(part.pivot.y));
    const lift=part.id==='legL'?pose.legLiftL:part.id==='legR'?pose.legLiftR:0;
    const destH=h*(1-pose.crouch*0.4);
    if(part.id.startsWith('arm')||part.id.startsWith('leg')){
      // mesh strips: rotation already applied above is the base angle;
      // add progressive extra bend per strip below the pivot.
      const strips=14,stripH=ih/strips,angles=meshStripAngles(ang,strips);
      for(let si=0;si<strips;si++){
        const sy=si*stripH,extra=angles[si]-ang;
        if(Math.abs(extra)<0.001){
          ctx.drawImage(pc,0,sy,iw,stripH+1,px(0),
            py(sy/ih)-(lift||0)*h,w,destH/strips+1);
        }else{
          ctx.save();
          ctx.translate(px(part.pivot.x),py(part.pivot.y));
          ctx.rotate(extra);
          ctx.translate(-px(part.pivot.x),-py(part.pivot.y));
          ctx.drawImage(pc,0,sy,iw,stripH+1,px(0),
            py(sy/ih)-(lift||0)*h,w,destH/strips+1);
          ctx.restore();
        }
      }
    }else{
      ctx.drawImage(pc,px(0),py(0)-(lift||0)*h,w,destH);
    }
    ctx.restore();
  }
  const m=rig.mouth||rig.joints?.mouth;
  if(m&&talking){
    ctx.fillStyle='#8d3b3b';ctx.beginPath();
    ctx.ellipse(px(m.x),py(m.y),h*0.020,
      pose.mouthOpen*h*0.026+2,0,0,7);ctx.fill();
  }
  if(pose.blink){
    ctx.fillStyle='#f2c79b';
    for(const e of [rig.eyeL,rig.eyeR].filter(Boolean))
      ctx.fillRect(px(e.x)-h*0.022,py(e.y)-h*0.012,h*0.044,h*0.024);
  }
  drawActionEffects(ctx,{x,ground,h,t,pose});
  ctx.restore();
  return true;
}
// Splash droplets + ripples (jump landing / fish jump), dirt clods (dig).
export function drawActionEffects(ctx,{x,ground,h,t=0,pose}={}){
  if(!pose)return;
  if(pose.fish){ // fish arcs out of the water beside the character
    const fx=x+h*0.42,fy=ground-Math.sin(((t*0.55)%1)*Math.PI)*h*0.34;
    ctx.save();ctx.translate(fx,fy);ctx.rotate(Math.cos(t*3.4)*0.7);
    ctx.fillStyle='#5db9e8';ctx.beginPath();
    ctx.ellipse(0,0,h*0.11,h*0.045,0,0,7);ctx.fill();
    ctx.beginPath();ctx.moveTo(-h*0.10,0);ctx.lineTo(-h*0.17,-h*0.06);
    ctx.lineTo(-h*0.17,h*0.06);ctx.closePath();ctx.fill();
    ctx.fillStyle='#123';ctx.beginPath();ctx.arc(h*0.06,-h*0.012,h*0.012,0,7);ctx.fill();
    ctx.restore();
  }
  if(pose.splash>0){
    const s=pose.splash;
    ctx.strokeStyle='rgba(90,180,240,'+(0.85*s)+')';ctx.lineWidth=Math.max(2,h*0.008);
    for(let i=0;i<3;i++){ctx.beginPath();
      ctx.ellipse(x,ground+h*0.01,h*(0.16+i*0.13)*(1.3-s*0.5),h*0.035,0,0,7);ctx.stroke()}
    ctx.fillStyle='rgba(140,210,255,'+(0.95*s)+')';
    for(let i=0;i<14;i++){const a=(i/14)*Math.PI-Math.PI;
      const d=h*0.30*s*(0.5+((i*37)%10)/14);
      ctx.beginPath();ctx.arc(x+Math.cos(a)*d,
        ground-Math.abs(Math.sin(a))*d*0.8-h*0.02,h*0.014,0,7);ctx.fill()}
  }
  if(pose.act==='dig'){
    ctx.fillStyle='#8a5a33';
    for(let i=0;i<8;i++){const ph=((t*0.9)+i/8)%1;
      ctx.beginPath();ctx.arc(x+h*0.30+ph*h*0.22,
        ground-Math.sin(ph*Math.PI)*h*0.16,h*0.016,0,7);ctx.fill()}
    ctx.fillStyle='#6e4525';ctx.beginPath();
    ctx.ellipse(x+h*0.34,ground+h*0.008,h*0.13,h*0.03,0,0,7);ctx.fill();
  }
}
export const FRAME_GYAN_REPORT_BN=
  '🎓 FRAME GYAN কৌশল শেখানো হয়েছে: লেয়ার অর্ডার, walk cycle-এর contact/down/passing/up ধাপ, '+
  'মুখ ঘোরানো, মাটি খোঁড়া, লাফ ও পানি ছিটা, শ্বাসের মুভমেন্ট, ক্যারেক্টারের অনুপাত (চোখ-নাক-ঠোঁট)। '+
  'এজেন্টরা প্রতি সেকেন্ডের বিটে এই অ্যাকশনগুলো ব্যবহার করবে।';
export const RIG_REPORT_BN=
  '🎭 অটো-রিগ: ছবি থেকে মাথা/ঘাড়/কাঁধ/কনুই/কবজি/কোমর/হাঁটু/গোড়ালির জয়েন্ট বসিয়ে '+
  'মাথা-শরীর-হাত-পা আলাদা অংশে ভাগ করা হয়েছে — হাঁটা, কথা (মুখ নড়ে), হাত নাড়া, বসা, দৌড়, খাওয়া সব জয়েন্ট নড়ে। '+
  'সব ক্যারেক্টার লাইব্রেরিতে সেভ থাকে (ফোন + ক্লাউড), আপডেট/চ্যাট মোছায় হারায় না, যেকোনো ভিডিওতে আবার ব্যবহার হয়।';
