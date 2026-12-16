// Auto-rig character system (v4.5) — own code, FRAME GYAN "1 click
// rigging" concept: agent creates a character from an image (AI-made or
// uploaded), auto-rig estimates joints, splits head/body/arms/legs with
// pivots, animates walk/talk/wave/sit/run/eat. ALL characters are saved
// permanently (local + cloud memory, tombstones) and reused in videos.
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
  return {version:1,kind:k,joints,parts:partsFromJoints(joints),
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
export function loadLibrary(){
  const v=read(LIB_KEY,[]); const del=new Set(loadDeleted());
  return (Array.isArray(v)?v:[]).filter(c=>c&&c.id&&c.img&&!del.has(c.id));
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
  return (list||[]).slice(0,40).map(c=>({...c,
    img:c.img&&c.img.startsWith('data:')&&c.img.length>180000?'':c.img}))
    .filter(c=>c.img);
}
export function mergeCharacters(local,cloud,deleted=[]){
  const del=new Set([...(deleted||[]),...loadDeleted()]);
  const byId=new Map();
  for(const c of [...(cloud||[]),...(local||[])]){
    if(!c?.id||!c.img||del.has(c.id))continue;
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
    pose.armL=-0.85+thrust*0.55; pose.armR=-0.95+thrust*0.55;
    pose.legL=0.22; pose.legR=-0.18; pose.headTilt=0.28+thrust*0.10;
    pose.bob=Math.max(0,-thrust)*0.012;
  }
  if(act==='jump'||act==='fishjump'){ // crouch -> airborne -> splash land
    const d=(t*0.55)%1, air=clamp((d-0.22)/0.5,0,1);
    pose.jumpY=Math.sin(air*Math.PI)*0.30;
    pose.crouch=d<0.22?0.26*(d/0.22):d>0.72&&d<0.86?0.20:0.04;
    pose.armL=pose.jumpY>0.05?2.3:-0.2; pose.armR=pose.jumpY>0.05?2.5:0.2;
    pose.legL=pose.jumpY>0.05?0.45:0.08; pose.legR=pose.jumpY>0.05?-0.35:-0.08;
    pose.splash=(d>0.72&&d<0.97)?1-(d-0.72)/0.25:0; // water burst on landing
    pose.fish=act==='fishjump';
  }
  if(act==='wave')pose.armR=2.55+Math.sin(t*9)*0.45;
  if(act==='eat')pose.armR=2.0+Math.sin(t*3.2)*0.35;
  if(act==='sit'){pose.legL=1.15;pose.legR=0.95}
  if(talking&&act==='talk'){
    pose.armR=-0.55+Math.sin(t*6)*0.32;
    pose.armL=0.45+Math.cos(t*6)*0.28;
  }
  if(beat){pose.armR+=(beat.armBoost||0)*0.35;
    pose.armL-=(beat.armBoost||0)*0.2}
  return pose;
}
// White-background character image -> transparent canvas (chroma key),
// cached on the image element. Browser only.
export function prepareRigImage(img){
  if(!img||typeof document==='undefined')return img;
  if(img._rigCanvas)return img._rigCanvas;
  try{
    const w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
    if(!w||!h)return img;
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(img,0,0);
    const d=ctx.getImageData(0,0,w,h),px=d.data;
    let keyed=0;
    for(let i=0;i<px.length;i+=4){
      const r=px[i],g=px[i+1],b=px[i+2];
      const mx=Math.max(r,g,b),mn=Math.min(r,g,b);
      if(mx>238&&mx-mn<18){px[i+3]=0;keyed++}
      else if(mx>222&&mx-mn<14)px[i+3]=Math.round(px[i+3]*(238-mx)/16);
    }
    if(keyed>w*h*0.05)ctx.putImageData(d,0,0);
    c._rig=img._rig;c._character=img._character;
    img._rigCanvas=c; return c;
  }catch{return img}
}
export function analyzeImageElement(img){
  try{
    const w=96,h=Math.max(24,Math.round(96*(img.naturalHeight||img.height)/
      Math.max(1,img.naturalWidth||img.width)));
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(img,0,0,w,h);
    return analyzePixels(ctx.getImageData(0,0,w,h).data,w,h);
  }catch{return null}
}
// Draw rigged character: parts rotate around their pivots.
// x=centre, ground=feet y, h=height px.
export function drawRiggedCharacter(ctx,img,rig,{x,ground,h,t=0,
  action='talk',talking=false,flip=false,beat=null}={}){
  if(!img||!rig?.parts)return false;
  const src=prepareRigImage(img);
  const iw=src.width||img.width,ih=src.height||img.height;
  if(!iw||!ih)return false;
  const pose=poseFor(action,t,{talking,beat});
  const w=h*iw/ih, top=ground-h*(1-pose.crouch)+pose.bob*h-(pose.jumpY||0)*h;
  const px=u=>x-w/2+u*w, py=v=>top+v*h*(1-pose.crouch*0.4);
  ctx.save();
  if(flip){ctx.translate(x*2,0);ctx.scale(-1,1)}
  ctx.fillStyle='rgba(0,0,0,.22)';ctx.beginPath();
  ctx.ellipse(x,ground+h*0.015,h*0.24,h*0.035,0,0,7);ctx.fill();
  const angles={legL:pose.legL,legR:pose.legR,armL:pose.armL,
    armR:pose.armR,torso:Math.sin(t*2)*0.015+(pose.torsoLean||0),
    head:pose.headTilt+(pose.torsoLean||0)*0.4};
  for(const part of rig.parts){
    const r=part.rect,ang=angles[part.id]||0;
    ctx.save();
    ctx.translate(px(part.pivot.x),py(part.pivot.y));
    ctx.rotate(ang);
    // face turn: head narrows + shifts toward look direction
    if(part.id==='head'&&pose.headTurn)
      ctx.transform(1-Math.abs(pose.headTurn)*0.38,0,pose.headTurn*0.10,1,
        pose.headTurn*w*0.045,0);
    // idle breathing: chest/torso gently expands
    if(part.id==='torso')ctx.scale(1+pose.breath*0.022,1+pose.breath*0.012);
    ctx.translate(-px(part.pivot.x),-py(part.pivot.y));
    const lift=part.id==='legL'?pose.legLiftL:part.id==='legR'?pose.legLiftR:0;
    ctx.drawImage(src,r.x*iw,r.y*ih,r.w*iw,r.h*ih,
      px(r.x),py(r.y)-(lift||0)*h,r.w*w,r.h*h*(1-pose.crouch*0.4));
    ctx.restore();
  }
  // mouth moves while talking; eyelids blink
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
