// Rigging-character upload (v4.8) — user order 2026-12-16:
// "তোমার ক্যারেক্টার তৈরি করতে হবে না, সেটার মধ্যে ক্যারেক্টার আপলোড করা
// যাবে, rigging ক্যারেক্টার আপলোড করবো" — the USER uploads his own
// rigging character; agent creation is secondary/optional.
// Supported (own parsers, no new dependency):
//  - single PNG/JPG/WebP image -> auto-rig (existing pipeline)
//  - ZIP of part PNGs (head/body/left-arm/... Bengali or English names)
//  - layered PSD (8-bit RGB/grey, raw + RLE/PackBits channels; layer
//    names = parts, layer boxes = part positions; unnamed layers are
//    composited into one image and auto-rigged)
//  - GLB (glTF binary): parsed, 3D point/wireframe preview saved,
//    used in videos as a rotating 3D preview (honest: not textured
//    skinned animation)
//  - Spine JSON + .atlas + texture PNG (ZIP or multi-select): regions
//    cropped to parts, attachment positions kept, bones saved
//  - DragonBones JSON + texture atlas JSON + PNG: same part pipeline
// Uploaded characters are saved permanently (local + cloud) with their
// parts/joints, joints are drag-editable, and videos use the library
// (uploaded first) before any agent creation.
import {autoRig,estimateJoints,kindOf} from './rig.js';

export const UPLOAD_FORMATS_BN=
  '📤 নিজের rigging ক্যারেক্টার আপলোড করুন — PNG/JPG ছবি, পার্টসের ZIP '+
  '(head/body/left-arm/right-arm/left-leg/right-leg/mouth বা মাথা/শরীর/বাম-হাত…), '+
  'layered PSD, GLB (3D), Spine (JSON+atlas+PNG) বা DragonBones (JSON+atlas+PNG)। '+
  'আপলোড করা ক্যারেক্টার লাইব্রেরিতে সেভ থাকবে (ফোন + ক্লাউড), জয়েন্ট টেনে ঠিক করা যাবে, '+
  'ভিডিওতে এই ক্যারেক্টারই আগে ব্যবহার হবে। এজেন্টের ক্যারেক্টার বানানো এখন ঐচ্ছিক।';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const r3=v=>Math.round(v*1000)/1000;

// ---- part-name classification (English + Bengali) ----
export function classifyPartName(name=''){
  const raw=String(name||'').toLowerCase()
    .replace(/\.[a-z0-9]+$/,'').replace(/[\s_]+/g,'-');
  const has=(...ws)=>ws.some(w=>raw.includes(w));
  const left=has('left','-l','l-','বাম','বাঁ');
  const right=has('right','-r','r-','ডান');
  if(has('mouth','মুখ','ঠোঁট','lips','lip'))return 'mouth';
  if(has('head','মাথা','face','মুখমণ্ডল','hair','চুল','hijab','হিজাব'))return 'head';
  if(has('arm','hand','হাত','বাহু','sleeve','হাতা'))
    return left?'armL':right?'armR':'armR';
  if(has('leg','foot','feet','পা','পায়ের','shoe','জুতা','জুতো'))
    return left?'legL':right?'legR':'legR';
  if(has('body','torso','chest','শরীর','বুক','পেট','dress','জামা',
    'panjabi','পাঞ্জাবি','sari','শাড়ি','cloth','পোশাক'))return 'torso';
  return null;
}
export const PART_IDS=['legL','legR','armL','torso','armR','head','mouth'];
export const PART_LABEL_BN={head:'মাথা',torso:'শরীর',armL:'বাম হাত',
  armR:'ডান হাত',legL:'বাম পা',legR:'ডান পা',mouth:'মুখ'};
// Default part layout on a 2:3 character canvas (normalized rect+pivot).
export const DEFAULT_PART_LAYOUT={
  head:{x:0.22,y:0.01,w:0.56,h:0.31,pivot:{x:0.50,y:0.31}},
  torso:{x:0.23,y:0.29,w:0.54,h:0.31,pivot:{x:0.50,y:0.58}},
  armL:{x:0.01,y:0.31,w:0.25,h:0.32,pivot:{x:0.25,y:0.34}},
  armR:{x:0.74,y:0.31,w:0.25,h:0.32,pivot:{x:0.75,y:0.34}},
  legL:{x:0.25,y:0.57,w:0.23,h:0.42,pivot:{x:0.38,y:0.58}},
  legR:{x:0.52,y:0.57,w:0.23,h:0.42,pivot:{x:0.62,y:0.58}},
  mouth:{x:0.41,y:0.19,w:0.18,h:0.08,pivot:{x:0.50,y:0.23}},
};
export function partRect(id,placed=null){
  const d=DEFAULT_PART_LAYOUT[id]||DEFAULT_PART_LAYOUT.torso;
  if(!placed)return {...d,pivot:{...d.pivot}};
  const x=clamp(placed.x??d.x,-0.2,1.1),y=clamp(placed.y??d.y,-0.2,1.1);
  const w=clamp(placed.w??d.w,0.03,1.2),h=clamp(placed.h??d.h,0.03,1.2);
  return {x:r3(x),y:r3(y),w:r3(w),h:r3(h),
    pivot:placed.pivot?{x:r3(clamp(placed.pivot.x,0,1)),
      y:r3(clamp(placed.pivot.y,0,1))}:{...d.pivot},
    rotation:placed.rotation||0};
}
// Joints nudged to match uploaded part positions (drag-editable after).
export function jointsForParts(partImages,kind='male'){
  const j=estimateJoints(kind);
  const P=id=>partImages?.[id];
  if(P('head')){j.neck={x:P('head').pivot.x,y:P('head').pivot.y};
    j.chin={x:P('head').pivot.x,y:r3(P('head').y+P('head').h)};
    j.headCenter={x:r3(P('head').x+P('head').w/2),y:r3(P('head').y+P('head').h/2)}}
  if(P('armL'))j.shoulderL={...P('armL').pivot};
  if(P('armR'))j.shoulderR={...P('armR').pivot};
  if(P('legL'))j.hipL={...P('legL').pivot};
  if(P('legR'))j.hipR={...P('legR').pivot};
  if(P('mouth'))j.mouth={x:r3(P('mouth').x+P('mouth').w/2),
    y:r3(P('mouth').y+P('mouth').h/2)};
  j.elbowL={x:r3(j.shoulderL.x-0.05),y:r3(j.shoulderL.y+0.14)};
  j.elbowR={x:r3(j.shoulderR.x+0.05),y:r3(j.shoulderR.y+0.14)};
  j.wristL={x:r3(j.shoulderL.x-0.07),y:r3(j.shoulderL.y+0.27)};
  j.wristR={x:r3(j.shoulderR.x+0.07),y:r3(j.shoulderR.y+0.27)};
  j.kneeL={x:j.hipL.x,y:r3(j.hipL.y+0.20)};
  j.kneeR={x:j.hipR.x,y:r3(j.hipR.y+0.20)};
  j.ankleL={x:j.hipL.x,y:0.97};j.ankleR={x:j.hipR.x,y:0.97};
  return j;
}
export function uploadedRig({name='',format='parts',partImages=null,
  bones=null,animations=null,glb=null}={}){
  const kind=kindOf(name);
  const joints=partImages?jointsForParts(partImages,kind):estimateJoints(kind);
  const base=autoRig({name,kind});
  return {...base,version:3,uploaded:true,format,joints,
    mouth:joints.mouth,eyeL:joints.eyeL,eyeR:joints.eyeR,
    ...(partImages?{partImages}:{}),
    ...(bones?{bones}:{}),...(animations?{animations}:{}),
    ...(glb?{glb}:{}),
    method:'uploaded-'+format};
}

// ---- ZIP reading (store + deflate) ----
export function zipEntries(buf){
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
  return out.filter(e=>!e.name.endsWith('/')&&!e.name.includes('__MACOSX'));
}
export async function zipReadBytes(buf,e){
  const dv=new DataView(buf);let off=e.lho;
  if(dv.getUint32(off,true)!==0x04034b50)throw new Error('ZIP পড়া যায়নি');
  const nl=dv.getUint16(off+26,true),xl=dv.getUint16(off+28,true);
  const data=new Uint8Array(buf,off+30+nl+xl,e.csize);
  if(e.method===0)return new Uint8Array(data);
  if(e.method===8){
    const ds=new DecompressionStream('deflate-raw');
    return new Uint8Array(await new Response(
      new Blob([data]).stream().pipeThrough(ds)).arrayBuffer());
  }
  throw new Error('ZIP-এর এই compression পড়া যায় না');
}
export const bytesToDataUrl=(bytes,mime='image/png')=>{
  let bin='';const CH=0x8000;
  for(let i=0;i<bytes.length;i+=CH)
    bin+=String.fromCharCode(...bytes.subarray(i,i+CH));
  return 'data:'+mime+';base64,'+btoa(bin);
};
export const mimeOf=name=>/\.jpe?g$/i.test(name)?'image/jpeg'
  :/\.webp$/i.test(name)?'image/webp':/\.gif$/i.test(name)?'image/gif'
  :'image/png';

// ---- Spine atlas + JSON ----
export function parseAtlas(text){
  const regions={};let page=null,cur=null;
  for(const rawLine of String(text||'').split(/\r?\n/)){
    const line=rawLine.trim();if(!line){cur=null;continue}
    const kv=line.match(/^([\w ]+):\s*(.+)$/);
    if(kv&&cur){
      const k=kv[1].trim(),v=kv[2].trim();
      if(k==='xy'){const[a,b]=v.split(',').map(Number);cur.x=a;cur.y=b}
      else if(k==='size'){const[a,b]=v.split(',').map(Number);cur.w=a;cur.h=b}
      else if(k==='orig'){const[a,b]=v.split(',').map(Number);cur.origW=a;cur.origH=b}
      else if(k==='offset'){const[a,b]=v.split(',').map(Number);cur.offsetX=a;cur.offsetY=b}
      else if(k==='rotate')cur.rotate=v==='true'?90:(parseFloat(v)||0);
      continue;
    }
    if(kv&&!cur)continue; // page properties (size/format/filter/repeat)
    if(/\.(png|jpe?g|webp)$/i.test(line)){page=line;cur=null;continue}
    cur={name:line,page,x:0,y:0,w:0,h:0,rotate:0};
    regions[line]=cur;
  }
  return regions;
}
export function parseSpine(obj){
  if(!obj||!Array.isArray(obj.bones))return null;
  const bones=obj.bones.map(b=>({name:b.name,parent:b.parent||null,
    x:b.x||0,y:b.y||0,rotation:b.rotation||0}));
  const slots=(obj.slots||[]).map(s=>({name:s.name,bone:s.bone,
    attachment:s.attachment||null}));
  const attachments=[];
  const skins=Array.isArray(obj.skins)?obj.skins
    :Object.entries(obj.skins||{}).map(([name,att])=>({name,attachments:att}));
  for(const skin of skins)
    for(const [slot,atts] of Object.entries(skin.attachments||{}))
      for(const [attName,a] of Object.entries(atts||{})){
        if(a.type&&a.type!=='region')continue;
        attachments.push({slot,name:attName,path:a.path||attName,
          x:a.x||0,y:a.y||0,width:a.width||0,height:a.height||0,
          rotation:a.rotation||0});
      }
  return {format:'spine',bones,slots,attachments,
    width:obj.skeleton?.width||0,height:obj.skeleton?.height||0,
    animations:Object.keys(obj.animations||{})};
}
// ---- DragonBones JSON (+ texture atlas JSON) ----
export function parseDragonBones(obj){
  const arm=obj?.armature?.[0];
  if(!arm)return null;
  const bones=(arm.bone||[]).map(b=>({name:b.name,parent:b.parent||null,
    x:b.transform?.x||0,y:b.transform?.y||0,
    rotation:b.transform?.skX||0}));
  const slots=(arm.slot||[]).map(s=>({name:s.name,bone:s.parent,
    attachment:null}));
  const attachments=[];
  for(const skin of arm.skin||[])
    for(const slot of skin.slot||[])
      for(const d of slot.display||[]){
        if(d.type&&d.type!=='image')continue;
        attachments.push({slot:slot.name,name:d.name,path:d.path||d.name,
          x:d.transform?.x||0,y:d.transform?.y||0,
          width:0,height:0,rotation:d.transform?.skX||0});
      }
  return {format:'dragonbones',bones,slots,attachments,width:0,height:0,
    animations:(arm.animation||[]).map(a=>a.name).filter(Boolean)};
}
export function parseDbAtlas(obj){
  const regions={};
  for(const s of obj?.SubTexture||[])
    regions[s.name]={name:s.name,x:s.x||0,y:s.y||0,w:s.width||0,h:s.height||0,
      rotate:s.rotated?90:0,origW:s.frameWidth||s.width,origH:s.frameHeight||s.height,
      offsetX:-(s.frameX||0),offsetY:-(s.frameY||0)};
  return regions;
}
// Attachments -> part placements normalized to skeleton bounds.
// Spine/DB coords: origin at character centre-ish, y up.
export function placementsFromAttachments(parsed,regions){
  const items=[];
  for(const a of parsed.attachments){
    const region=regions[a.path]||regions[a.name]||
      Object.values(regions).find(r=>r.name.endsWith('/'+a.path));
    if(!region||!region.w)continue;
    const id=classifyPartName(a.slot)||classifyPartName(a.name);
    if(!id)continue;
    items.push({id,region,att:a,
      w:a.width||region.origW||region.w,h:a.height||region.origH||region.h});
  }
  if(!items.length)return [];
  let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
  for(const it of items){
    minX=Math.min(minX,it.att.x-it.w/2);maxX=Math.max(maxX,it.att.x+it.w/2);
    minY=Math.min(minY,it.att.y-it.h/2);maxY=Math.max(maxY,it.att.y+it.h/2);
  }
  const W=Math.max(1,maxX-minX),H=Math.max(1,maxY-minY);
  return items.map(it=>({id:it.id,region:it.region,
    placed:{x:(it.att.x-it.w/2-minX)/W,y:1-(it.att.y+it.h/2-minY)/H,
      w:it.w/W,h:it.h/H,rotation:-(it.att.rotation||0)}}));
}

// ---- GLB (glTF binary) ----
export function parseGLB(buf){
  const dv=new DataView(buf);
  if(buf.byteLength<20||dv.getUint32(0,true)!==0x46546c67)
    throw new Error('GLB ফাইল নয়');
  let off=12,json=null,bin=null;
  while(off+8<=buf.byteLength){
    const len=dv.getUint32(off,true),type=dv.getUint32(off+4,true);
    const chunk=new Uint8Array(buf,off+8,len);
    if(type===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(chunk));
    else if(type===0x004e4942)bin=chunk;
    off+=8+len;
  }
  if(!json)throw new Error('GLB-তে তথ্য পাওয়া যায়নি');
  const readAccessor=idx=>{
    const acc=json.accessors?.[idx];if(!acc||!bin)return null;
    const view=json.bufferViews?.[acc.bufferView];if(!view)return null;
    const comp={5120:Int8Array,5121:Uint8Array,5122:Int16Array,
      5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[acc.componentType];
    if(!comp)return null;
    const ncomp={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[acc.type]||1;
    const start=(view.byteOffset||0)+(acc.byteOffset||0);
    const stride=view.byteStride||comp.BYTES_PER_ELEMENT*ncomp;
    const out=new Float32Array(acc.count*ncomp);
    const src=new comp(bin.buffer,bin.byteOffset,bin.byteLength/comp.BYTES_PER_ELEMENT);
    for(let i=0;i<acc.count;i++)
      for(let k=0;k<ncomp;k++)
        out[i*ncomp+k]=src[(start+i*stride)/comp.BYTES_PER_ELEMENT+k];
    return out;
  };
  let points=[],tris=[];
  for(const mesh of json.meshes||[])
    for(const prim of mesh.primitives||[]){
      const pos=readAccessor(prim.attributes?.POSITION);
      if(!pos)continue;
      const base=points.length/3;
      points.push(...pos);
      const idx=prim.indices!=null?readAccessor(prim.indices):null;
      if(idx)for(let i=0;i+2<idx.length;i+=3)
        tris.push(base+idx[i],base+idx[i+1],base+idx[i+2]);
      else for(let i=0;i+2<pos.length/3;i+=3)
        tris.push(base+i,base+i+1,base+i+2);
    }
  const count=points.length/3;
  let min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
  for(let i=0;i<count;i++)for(let k=0;k<3;k++){
    min[k]=Math.min(min[k],points[i*3+k]);max[k]=Math.max(max[k],points[i*3+k])}
  const size=[0,1,2].map(k=>Math.max(1e-6,max[k]-min[k]));
  const scale=1/Math.max(...size);
  const norm=i=>[0,1,2].map(k=>r3((points[i*3+k]-(min[k]+max[k])/2)*scale));
  let pts=[],triOut=[];
  if(count<=2600){
    for(let i=0;i<count;i++)pts.push(...norm(i));
    triOut=tris.slice(0,3600);
  }else{ // downsample points only (wireframe would need remapping)
    const step=Math.ceil(count/1400);
    for(let i=0;i<count;i+=step)pts.push(...norm(i));
  }
  const bones=(json.skins?.[0]?.joints||[])
    .map(j=>json.nodes?.[j]?.name).filter(Boolean);
  return {format:'glb',meshes:(json.meshes||[]).length,vertices:count,
    nodes:(json.nodes||[]).map(n=>n.name).filter(Boolean).slice(0,40),
    bones,animations:(json.animations||[]).map(a=>a.name).filter(Boolean),
    points:pts,tris:triOut,
    images:(json.images||[]).map(i=>i.mimeType||'image/png')};
}

// ---- PSD (layered, own minimal parser) ----
function packBitsDecode(data,expected){
  const out=new Uint8Array(expected);let o=0,i=0;
  while(i<data.length&&o<expected){
    const n=data[i]>127?data[i]-256:data[i];i++;
    if(n>=0){const c=Math.min(n+1,expected-o);
      out.set(data.subarray(i,i+c),o);o+=c;i+=n+1}
    else if(n!==-128){const c=Math.min(-n+1,expected-o);
      out.fill(data[i],o,o+c);o+=c;i++}
  }
  return out;
}
export function parsePSD(buf){
  const dv=new DataView(buf),u8=new Uint8Array(buf);
  const sig=String.fromCharCode(...u8.subarray(0,4));
  if(sig!=='8BPS')throw new Error('PSD ফাইল নয়');
  const channels=dv.getUint16(12),height=dv.getUint32(14),
    width=dv.getUint32(18),depth=dv.getUint16(22),colorMode=dv.getUint16(24);
  let off=26;
  off+=4+dv.getUint32(off);            // color mode data
  off+=4+dv.getUint32(off);            // image resources
  const layerMaskLen=dv.getUint32(off);off+=4;
  const layerMaskEnd=off+layerMaskLen;
  const layers=[];
  if(layerMaskLen>0){
    const layerInfoLen=dv.getUint32(off);off+=4;
    const layerInfoEnd=off+layerInfoLen;
    let count=dv.getInt16(off);off+=2;count=Math.abs(count);
    const records=[];
    for(let li=0;li<count;li++){
      const top=dv.getInt32(off),left=dv.getInt32(off+4),
        bottom=dv.getInt32(off+8),right=dv.getInt32(off+12);off+=16;
      const nch=dv.getUint16(off);off+=2;
      const chans=[];
      for(let c=0;c<nch;c++){chans.push({id:dv.getInt16(off),
        length:dv.getUint32(off+2)});off+=6}
      off+=8; // blend sig + key
      const opacity=u8[off],flags=u8[off+2];off+=4;
      const extraLen=dv.getUint32(off);off+=4;
      const extraEnd=off+extraLen;
      off+=4+dv.getUint32(off);        // layer mask data
      off+=4+dv.getUint32(off);        // blending ranges
      const nameLen=u8[off];off+=1;
      const name=new TextDecoder().decode(u8.subarray(off,off+nameLen));
      off+=nameLen;
      const padded=Math.ceil((nameLen+1)/4)*4-1-nameLen;
      off+=Math.max(0,padded);
      // unicode name in additional info 'luni' if present
      let uniName=null;let p=off;
      while(p+12<=extraEnd){
        const s=String.fromCharCode(...u8.subarray(p,p+4));
        if(s!=='8BIM'&&s!=='8B64')break;
        const key=String.fromCharCode(...u8.subarray(p+4,p+8));
        const len=dv.getUint32(p+8);
        if(key==='luni'&&len>=4){
          const n=dv.getUint32(p+12);let s2='';
          for(let k=0;k<n;k++)s2+=String.fromCharCode(dv.getUint16(p+16+k*2));
          uniName=s2;
        }
        p+=12+len+(len%2);
      }
      off=extraEnd;
      records.push({name:uniName||name,left,top,right,bottom,
        width:Math.max(0,right-left),height:Math.max(0,bottom-top),
        opacity,visible:!(flags&2),chans});
    }
    // channel image data follows the records
    for(const rec of records){
      const planes={};
      for(const ch of rec.chans){
        const comp=dv.getUint16(off);
        const dataLen=Math.max(0,ch.length-2);
        const data=u8.subarray(off+2,off+2+dataLen);
        const px=rec.width*rec.height;
        if(px>0&&depth===8){
          if(comp===0)planes[ch.id]=data.subarray(0,px);
          else if(comp===1){
            const rows=rec.height;let p=rows*2;const out=new Uint8Array(px);
            for(let y=0;y<rows;y++){
              const rl=dv.getUint16(off+2+y*2);
              out.set(packBitsDecode(data.subarray(p,p+rl),rec.width),
                y*rec.width);
              p+=rl;
            }
            planes[ch.id]=out;
          }
        }else if(px>0&&depth===16&&comp===0){
          const out=new Uint8Array(px);
          for(let i=0;i<px;i++)out[i]=data[i*2];
          planes[ch.id]=out;
        }
        off+=ch.length;
      }
      rec.pixels=planesToRgba(planes,rec.width,rec.height,colorMode);
      delete rec.chans;
      layers.push(rec);
    }
    off=layerInfoEnd;
  }
  // composite (merged) image after layer/mask section
  let composite=null;
  try{
    off=layerMaskEnd;
    if(off+2<=buf.byteLength){
      const comp=dv.getUint16(off);off+=2;
      const planes={};const px=width*height;
      if(comp===1){ // RLE: all row counts first, then rows per channel
        const counts=[];for(let c=0;c<channels;c++)
          for(let y=0;y<height;y++){counts.push(dv.getUint16(off));off+=2}
        let ci=0;
        for(let c=0;c<channels;c++){
          const out=new Uint8Array(px);
          for(let y=0;y<height;y++){
            const rl=counts[ci++];
            out.set(packBitsDecode(u8.subarray(off,off+rl),width),y*width);
            off+=rl;
          }
          planes[c]=out;
        }
      }else if(comp===0){
        for(let c=0;c<channels;c++){
          planes[c]=depth===16
            ?Uint8Array.from({length:px},(_,i)=>u8[off+i*2])
            :u8.subarray(off,off+px);
          off+=px*(depth===16?2:1);
        }
      }
      composite=planesToRgba(planes,width,height,colorMode);
    }
  }catch{composite=null}
  return {format:'psd',width,height,depth,colorMode,layers,composite};
}
function planesToRgba(planes,w,h,colorMode){
  if(!w||!h||!planes||!Object.keys(planes).length)return null;
  const out=new Uint8ClampedArray(w*h*4);
  const R=planes[0],G=planes[1],B=planes[2],A=planes[-1];
  for(let i=0;i<w*h;i++){
    if(colorMode===1||(!G&&!B)){const v=R?R[i]:0;
      out[i*4]=v;out[i*4+1]=v;out[i*4+2]=v}
    else{out[i*4]=R?R[i]:0;out[i*4+1]=G?G[i]:0;out[i*4+2]=B?B[i]:0}
    out[i*4+3]=A?A[i]:255;
  }
  return out;
}

// ---- browser composition helpers ----
const loadImg=url=>new Promise(res=>{const i=new Image();
  i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=()=>res(null);
  i.src=url;setTimeout(()=>res(null),30000)});
function canvasOf(w,h){const c=document.createElement('canvas');
  c.width=Math.max(2,Math.round(w));c.height=Math.max(2,Math.round(h));return c}
export async function shrinkDataUrl(url,maxDim=360){
  const img=await loadImg(url);if(!img)return url;
  const s=Math.min(1,maxDim/Math.max(img.naturalWidth,img.naturalHeight));
  if(s>=1&&url.startsWith('data:image/png'))return url;
  const c=canvasOf(img.naturalWidth*s,img.naturalHeight*s);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return c.toDataURL('image/png');
}
// parts: [{id,img(dataUrl),placed?}] -> {img whole, partImages rig map}
export async function composeParts(parts){
  const W=512,H=768,whole=canvasOf(W,H),wctx=whole.getContext('2d');
  const partImages={};
  const ordered=[...parts].sort((a,b)=>
    PART_IDS.indexOf(a.id)-PART_IDS.indexOf(b.id));
  for(const p of ordered){
    const rect=partRect(p.id,p.placed);
    const img=await loadImg(p.img);if(!img)continue;
    const small=await shrinkDataUrl(p.img,340);
    partImages[p.id]={img:small,...rect};
    wctx.drawImage(img,rect.x*W,rect.y*H,rect.w*W,rect.h*H);
  }
  if(!Object.keys(partImages).length)return null;
  const thumb=canvasOf(320,480);
  thumb.getContext('2d').drawImage(whole,0,0,320,480);
  return {img:thumb.toDataURL('image/png'),partImages};
}
export function pixelsToDataUrl(pixels,w,h,maxDim=512){
  const c=canvasOf(w,h);
  c.getContext('2d').putImageData(
    new ImageData(new Uint8ClampedArray(pixels),w,h),0,0);
  const s=Math.min(1,maxDim/Math.max(w,h));
  if(s>=1)return c.toDataURL('image/png');
  const out=canvasOf(w*s,h*s);
  out.getContext('2d').drawImage(c,0,0,out.width,out.height);
  return out.toDataURL('image/png');
}
export async function cropRegionDataUrl(textureUrl,region){
  const img=await loadImg(textureUrl);if(!img)return null;
  const c=canvasOf(region.w,region.h),ctx=c.getContext('2d');
  if(region.rotate===90||region.rotate===-90){
    const t=canvasOf(region.h,region.w);
    t.getContext('2d').drawImage(img,region.x,region.y,region.h,region.w,
      0,0,region.h,region.w);
    ctx.translate(region.w/2,region.h/2);ctx.rotate(-Math.PI/2);
    ctx.drawImage(t,-region.h/2,-region.w/2);
  }else{
    ctx.drawImage(img,region.x,region.y,region.w,region.h,
      0,0,region.w,region.h);
  }
  return shrinkDataUrl(c.toDataURL('image/png'),340);
}
// GLB preview snapshot (rotating wireframe drawn by rig.js in videos;
// this still is the library thumbnail).
export function glbPreviewDataUrl(glb){
  const W=360,H=480,c=canvasOf(W,H),ctx=c.getContext('2d');
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#20304d');g.addColorStop(1,'#101a2c');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  drawGlbPoints(ctx,glb,{x:W/2,ground:H*0.94,h:H*0.86,t:0.6});
  return c.toDataURL('image/png');
}
export function drawGlbPoints(ctx,glb,{x,ground,h,t=0}={}){
  const pts=glb?.points||[];if(pts.length<9)return false;
  const ang=t*0.9,cos=Math.cos(ang),sin=Math.sin(ang);
  const proj=i=>{
    const px=pts[i],py=pts[i+1],pz=pts[i+2];
    const rx=px*cos-pz*sin,rz=px*sin+pz*cos;
    const s=h/(1.15+rz*0.35);
    return [x+rx*s,ground-h/2-py*s,rz];
  };
  ctx.save();
  ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();
  ctx.ellipse(x,ground+h*0.015,h*0.24,h*0.035,0,0,7);ctx.fill();
  const tris=glb.tris||[];
  if(tris.length>=3){
    ctx.strokeStyle='rgba(110,200,255,.55)';
    ctx.lineWidth=Math.max(1,h*0.0022);
    ctx.beginPath();
    for(let i=0;i+2<tris.length;i+=3){
      const a=proj(tris[i]*3),b=proj(tris[i+1]*3),cc=proj(tris[i+2]*3);
      ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
      ctx.lineTo(cc[0],cc[1]);ctx.closePath();
    }
    ctx.stroke();
  }
  ctx.fillStyle='rgba(180,230,255,.9)';
  const r=Math.max(1.1,h*0.0035);
  for(let i=0;i+2<pts.length;i+=3){
    const p=proj(i);ctx.beginPath();ctx.arc(p[0],p[1],r,0,7);ctx.fill();
  }
  ctx.restore();
  return true;
}

// ---- top-level upload processing (browser File list) ----
// Returns {name,img,format,rig,report_bn} or throws friendly Bengali.
export async function processCharacterUpload(files,{name=''}={}){
  const list=[...(files||[])].filter(Boolean);
  if(!list.length)throw new Error('কোনো ফাইল পাওয়া যায়নি');
  const total=list.reduce((a,f)=>a+(f.size||0),0);
  if(total>30*1024*1024)
    throw new Error('ফাইল অনেক বড় ('+Math.round(total/1048576)+
      ' MB)। সর্বোচ্চ ৩০ MB পর্যন্ত দিন।');
  const entries=[]; // {name,bytes}
  for(const f of list){
    const buf=await f.arrayBuffer();
    if(/\.zip$/i.test(f.name)){
      for(const e of zipEntries(buf))
        entries.push({name:e.name.split('/').pop(),
          bytes:await zipReadBytes(buf,e)});
    }else entries.push({name:f.name,bytes:new Uint8Array(buf)});
  }
  const baseName=name.trim()||
    list[0].name.replace(/\.[^.]+$/,'').replace(/[-_]+/g,' ').trim()||
    'আপলোড ক্যারেক্টার';
  const byExt=re=>entries.filter(e=>re.test(e.name));
  const images=byExt(/\.(png|jpe?g|webp|gif)$/i);
  const imgUrl=e=>bytesToDataUrl(e.bytes,mimeOf(e.name));

  // GLB
  const glbFile=byExt(/\.glb$/i)[0]||
    entries.find(e=>e.bytes.length>4&&
      String.fromCharCode(...e.bytes.subarray(0,4))==='glTF');
  if(glbFile){
    const glb=parseGLB(glbFile.bytes.buffer.slice(
      glbFile.bytes.byteOffset,glbFile.bytes.byteOffset+glbFile.bytes.byteLength));
    if(!glb.vertices)throw new Error('GLB-তে 3D মডেল পাওয়া যায়নি');
    const rig=uploadedRig({name:baseName,format:'glb',
      bones:glb.bones,animations:glb.animations,glb});
    return {name:baseName,img:glbPreviewDataUrl(glb),format:'glb',rig,
      report_bn:'🧊 GLB 3D ক্যারেক্টার আপলোড হয়েছে — '+glb.meshes+' mesh, '+
        glb.vertices+' vertex'+(glb.bones.length?', '+glb.bones.length+' bone':'')+
        (glb.animations.length?', অ্যানিমেশন: '+glb.animations.join(', '):'')+
        '। ভিডিওতে ঘূর্ণায়মান 3D প্রিভিউ হিসেবে চলবে (টেক্সচারসহ স্কিন অ্যানিমেশন নয়)।'};
  }
  // PSD
  const psdFile=byExt(/\.psd$/i)[0]||
    entries.find(e=>String.fromCharCode(...e.bytes.subarray(0,4))==='8BPS');
  if(psdFile){
    const psd=parsePSD(psdFile.bytes.buffer.slice(
      psdFile.bytes.byteOffset,psdFile.bytes.byteOffset+psdFile.bytes.byteLength));
    const partLayers=psd.layers.filter(l=>l.visible&&l.pixels&&
      classifyPartName(l.name));
    if(partLayers.length>=2){
      const parts=partLayers.map(l=>({id:classifyPartName(l.name),
        img:pixelsToDataUrl(l.pixels,l.width,l.height),
        placed:{x:l.left/psd.width,y:l.top/psd.height,
          w:l.width/psd.width,h:l.height/psd.height}}));
      const composed=await composeParts(parts);
      if(composed)return {name:baseName,img:composed.img,format:'psd',
        rig:uploadedRig({name:baseName,format:'psd',
          partImages:composed.partImages}),
        report_bn:'🎨 PSD আপলোড হয়েছে — '+psd.layers.length+' layer থেকে '+
          Object.keys(composed.partImages).length+
          'টা পার্ট (মাথা/শরীর/হাত/পা) আলাদা করে rig করা হয়েছে, লেয়ারের জায়গা অনুযায়ী।'};
    }
    const whole=psd.composite
      ?pixelsToDataUrl(psd.composite,psd.width,psd.height):null;
    if(!whole)throw new Error('PSD পড়া যায়নি — 8-bit RGB PSD দিন, '+
      'বা layer-এর নাম head/body/left-arm এভাবে দিন');
    return {name:baseName,img:whole,format:'psd-single',rig:null,
      report_bn:'🎨 PSD-র পুরো ছবি নেওয়া হয়েছে ('+psd.layers.length+
        ' layer) — অটো-রিগ করা হচ্ছে। পার্টস আলাদা চাইলে layer-এর নাম '+
        'head/body/left-arm/right-arm/left-leg/right-leg দিন।'};
  }
  // Spine / DragonBones JSON
  for(const jf of byExt(/\.json$/i)){
    let obj=null;try{obj=JSON.parse(new TextDecoder().decode(jf.bytes))}catch{}
    if(!obj)continue;
    const parsed=parseSpine(obj)||parseDragonBones(obj);
    if(!parsed)continue;
    let regions={};
    const atlasFile=byExt(/\.atlas(\.txt)?$/i)[0];
    if(atlasFile)regions=parseAtlas(new TextDecoder().decode(atlasFile.bytes));
    for(const aj of byExt(/\.json$/i)){
      if(aj===jf)continue;
      try{const o=JSON.parse(new TextDecoder().decode(aj.bytes));
        if(o.SubTexture)regions={...regions,...parseDbAtlas(o)}}catch{}
    }
    const texture=images[0];
    if(!texture||!Object.keys(regions).length)
      throw new Error((parsed.format==='spine'?'Spine':'DragonBones')+
        ' JSON পেয়েছি, কিন্তু atlas + texture PNG লাগবে — সব ফাইল একসাথে ZIP করে বা একসাথে সিলেক্ট করে আপলোড করুন');
    const placements=placementsFromAttachments(parsed,regions);
    if(!placements.length)
      throw new Error('atlas-এ মাথা/শরীর/হাত/পা নামের পার্ট পাওয়া যায়নি — '+
        'slot/attachment-এর নাম head/body/left-arm এভাবে থাকতে হবে');
    const texUrl=imgUrl(texture),parts=[];
    for(const p of placements){
      const url=await cropRegionDataUrl(texUrl,p.region);
      if(url)parts.push({id:p.id,img:url,placed:p.placed});
    }
    const composed=await composeParts(parts);
    if(!composed)throw new Error('texture থেকে পার্ট কাটা যায়নি');
    return {name:baseName,img:composed.img,format:parsed.format,
      rig:uploadedRig({name:baseName,format:parsed.format,
        partImages:composed.partImages,bones:parsed.bones,
        animations:parsed.animations}),
      report_bn:'🦴 '+(parsed.format==='spine'?'Spine':'DragonBones')+
        ' ক্যারেক্টার আপলোড হয়েছে — '+parsed.bones.length+' bone, '+
        Object.keys(composed.partImages).length+'টা পার্ট atlas থেকে কেটে rig করা হয়েছে'+
        (parsed.animations.length?', অ্যানিমেশন: '+parsed.animations.join(', '):'')+'।'};
  }
  // ZIP / multi part images
  const partImgs=images.map(e=>({id:classifyPartName(e.name),e}))
    .filter(x=>x.id);
  const uniqueParts=[...new Map(partImgs.map(x=>[x.id,x])).values()];
  if(uniqueParts.length>=2){
    const composed=await composeParts(uniqueParts.map(x=>
      ({id:x.id,img:imgUrl(x.e)})));
    if(composed)return {name:baseName,img:composed.img,format:'parts-zip',
      rig:uploadedRig({name:baseName,format:'parts-zip',
        partImages:composed.partImages}),
      report_bn:'🧩 পার্টস আপলোড হয়েছে — '+
        Object.keys(composed.partImages).map(id=>PART_LABEL_BN[id]).join(', ')+
        ' — প্রতিটা পার্ট আলাদা rig করা, জয়েন্ট টেনে ঠিক করা যাবে।'};
  }
  // single image
  if(images.length===1)
    return {name:baseName,img:await shrinkDataUrl(imgUrl(images[0]),640),
      format:'image',rig:null,
      report_bn:'🖼 ছবি আপলোড হয়েছে — অটো-রিগ করা হচ্ছে।'};
  if(images.length>1)
    throw new Error('ছবিগুলোর নামে পার্ট বোঝা যায়নি — ফাইলের নাম '+
      'head.png, body.png, left-arm.png, right-arm.png, left-leg.png, '+
      'right-leg.png, mouth.png এভাবে দিয়ে ZIP করুন');
  throw new Error('এই ফাইল পড়া যায় না — PNG/JPG, পার্টসের ZIP, PSD, '+
    'GLB, Spine বা DragonBones ফাইল দিন');
}
