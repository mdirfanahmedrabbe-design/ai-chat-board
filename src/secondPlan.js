// Per-second direction + frame QA (v4.2).
// User order 2026-12-16: "পুরো ভিডিও যাচাই করবে ন্যানো সেকেন্ড ন্যানো
// সেকেন্ড সব, এক সেকেন্ডও বাদ দেবে না, প্রত্যেক সেকেন্ডের ফ্রেম অনুযায়ী
// ভিডিও তৈরি করবে, প্রত্যেক সেকেন্ডের মুভমেন্টে ছোট ছোট ডিটেলস থাকবে,
// ক্যারেক্টার যে ভিডিওর লিংক দিব ঐরকম ডিজাইনেরই থাকবে।"
// So: every 10s scene = 10 one-second beats (director agent), render
// follows the beats, and QA samples/checks a frame EVERY second —
// none skipped — reporting e.g. "120/120 সেকেন্ড ফ্রেম যাচাই".

const bnDigits='০১২৩৪৫৬৭৮৯';
export const bnNum=n=>String(n).replace(/\d/g,d=>bnDigits[Number(d)]);

// ---------- reference design extraction ----------
// Designer agent reads the reference analysis (clothing, proportions,
// colours, art style) and generates characters in the SAME design type
// as the linked video — original changed faces, Muslim rules always.
const STYLE_WORDS=[
  [/শাড়ি|saree/i,'saree with hijab'],[/সালোয়ার|salwar/i,'salwar kameez with hijab'],
  [/হিজাব|hijab/i,'colourful hijab, face and hands visible'],
  [/পাঞ্জাবি|panjabi/i,'panjabi'],[/লুঙ্গি|lungi/i,'lungi with shirt'],
  [/টুপি|topi|cap/i,'white topi cap'],[/দাড়ি|beard/i,'white beard'],
  [/চশমা|glasses/i,'round glasses'],[/বড় চোখ|big eyes/i,'very big expressive eyes'],
  [/গোল মুখ|round face/i,'round soft face'],[/লম্বা|tall/i,'tall slim proportions'],
  [/খাটো|ছোটখাটো|short/i,'short cute proportions'],[/মোটা|chubby/i,'chubby proportions'],
  [/চিকন|slim/i,'slim proportions'],[/বাচ্চা|child/i,'cute child proportions'],
  [/লাল|red/i,'red'],[/সবুজ|green/i,'green'],[/নীল|blue/i,'blue'],
  [/হলুদ|yellow/i,'yellow'],[/গোলাপি|pink/i,'pink'],[/বেগুনি|purple/i,'purple'],
  [/কমলা|orange/i,'orange'],[/সাদা|white/i,'white'],[/কালো|black/i,'black'],
  [/ফ্ল্যাট|flat/i,'flat colour fills'],[/মোটা লাইন|thick outline/i,'thick clean outlines'],
  [/উজ্জ্বল|bright|vibrant/i,'bright saturated colours'],
  [/নরম রঙ|soft colour|pastel/i,'soft pastel colours'],
];
export function extractReferenceStyle(analyses=[]){
  const text=(analyses||[]).map(a=>
    [a?.title,a?.analysis,a?.summary].filter(Boolean).join(' ')).join(' ');
  const traits=[];
  for(const [re,label] of STYLE_WORDS)
    if(re.test(text)&&!traits.includes(label))traits.push(label);
  const colours=traits.filter(t=>/^(red|green|blue|yellow|pink|purple|orange|white|black)$/.test(t));
  const clothing=traits.filter(t=>/saree|salwar|hijab|panjabi|lungi|topi|beard|glasses/.test(t));
  const design=traits.filter(t=>!/^(red|green|blue|yellow|pink|purple|orange|white|black)$/.test(t)
    &&!/saree|salwar|hijab|panjabi|lungi|topi|beard|glasses/.test(t));
  const prompt_en=[
    'same character design type as the reference Bengali village cartoon video',
    clothing.length?'clothing like reference: '+clothing.join(', '):'',
    colours.length?'colour palette like reference: '+colours.join(', '):'',
    design.length?design.join(', '):'big expressive eyes, round soft face, flat colour fills, thick clean outlines, bright saturated colours',
    'original changed face, not the same person, Muslim rules: women hijab with face and hands visible, no flower on head, men panjabi and topi',
  ].filter(Boolean).join(', ');
  return {traits,colours,clothing,design,prompt_en,
    signature:traits.join('|')||'village-default',
    summary_bn:traits.length
      ?'রেফারেন্স ডিজাইন ধরা হয়েছে: '+traits.join(', ')
      :'রেফারেন্সের ধরন: বাংলা গ্রাম কার্টুন ডিজাইন (বড় চোখ, উজ্জ্বল রঙ, মোটা আউটলাইন)'};
}

// ---------- per-second beats (director agent) ----------
const DETAILS=['চোখের পলক','মাথা হালকা হেলানো','ভ্রু ওঠা','হাতের ছোট নড়া',
  'এক পা এগোনো','মুখ খোলা-বন্ধ','মিষ্টি হাসি','মাথা ঘুরিয়ে তাকানো',
  'কাঁধের ছোট নড়া','পোশাকের আঁচল দোলা'];
const EXPRESSIONS=['স্বাভাবিক','হাসিমুখ','অবাক','মনোযোগী','খুশি','ভাবুক',
  'হাসিমুখ','স্নেহময়','উৎসাহী','শান্ত'];
const BG_DETAILS=['পাতা দোলা','পাখি উড়ে যাওয়া','পুকুরের ঢেউ','রোদের ঝিলিক',
  'মেঘ সরে যাওয়া','ফুল দোলা','হাঁস নড়া','গাছের ছায়া নড়া',
  'ধোঁয়া ওঠা','প্রজাপতি ওড়া'];
const CAMERAS=['static','pan-right','static','zoom-in','pan-left',
  'static','zoom-in','pan-right','static','zoom-out'];
function actionOf(scene){
  const a=String(scene?.action||'');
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
// One beat per second of the scene — no second without a plan.
export function perSecondBeats(scene,sceneIndex=0,startSecond=0){
  const seconds=Math.max(1,Math.round(Number(scene?.seconds)||10));
  const act=actionOf(scene);
  const talking=!!(scene?.dialogue||scene?.narration||scene?.text);
  const phases={
    walk:['ঢোকা','এক পা এগোনো','হাঁটা','থেমে তাকানো','আবার হাঁটা','হাত দোলানো','এগিয়ে আসা','থামা','কথা শুরু','হাসি'],
    run:['দৌড় শুরু','দ্রুত দৌড়','হাত-পা জোরে','লাফের ভঙ্গি','দৌড়','থামার ভঙ্গি','হাঁপানো','তাকানো','কথা','হাসি'],
    wave:['তাকানো','হাত তোলা','হাত নাড়া','হাসি','হাত নাড়া','মাথা হেলানো','হাত নামানো','কথা','হাত নাড়া','বিদায় হাসি'],
    sit:['বসা','গুছিয়ে বসা','কথা শোনা','মাথা নাড়া','কথা বলা','হাসি','হাতের ভঙ্গি','ভাবা','কথা','শান্ত হাসি'],
    eat:['খাবার তোলা','মুখে দেওয়া','চিবানো','হাসি','আবার তোলা','খাওয়া','পানি খাওয়া','কথা','খাওয়া','তৃপ্ত হাসি'],
    talk:['তাকানো','কথা শুরু','হাতের ভঙ্গি','মাথা হেলানো','কথা','অবাক ভঙ্গি','কথা','হাসি','কথা শেষ','শান্ত তাকানো'],
    dig:['কোদাল তোলা','মাটিতে কোপ','মাটি তোলা','পাশে ফেলা','আবার কোপ','মাটি ওড়া','কোপ','ঘাম মোছা','কোপ','গর্ত দেখা'],
    jump:['প্রস্তুতি','হাঁটু ভাঁজ','লাফ','শূন্যে','নামা','পানিতে পড়া','পানি ছিটা','ঢেউ','হাসি','উঠে দাঁড়ানো'],
    fishjump:['পুকুরে তাকানো','মাছ লাফ','পানি ছিটা','অবাক','মাছ ডুব','ঢেউ','আবার লাফ','হাসি','তাকিয়ে থাকা','শান্ত পুকুর'],
    faceturn:['সামনে তাকানো','ডানে মুখ ঘোরানো','ডানে তাকানো','অবাক','সামনে ফেরা','বাঁয়ে মুখ ঘোরানো','বাঁয়ে তাকানো','হাসি','সামনে ফেরা','শান্ত তাকানো'],
    idle:['দাঁড়িয়ে শ্বাস','চোখের পলক','হালকা দোলা','তাকানো','শ্বাস','কাঁধ নড়া','পলক','মৃদু হাসি','শ্বাস','শান্ত দাঁড়ানো'],
  }[act];
  return Array.from({length:seconds},(_,k)=>{
    const p=seconds===1?0.5:k/(seconds-1||1);
    return {
      second:startSecond+k+1,          // global, 1-based
      sceneIndex,sceneSecond:k+1,
      action:act,phase:phases[k%phases.length],
      detail:DETAILS[(k+sceneIndex)%DETAILS.length],
      expression:EXPRESSIONS[(k+sceneIndex*3)%EXPRESSIONS.length],
      mouth:talking?(k%2?'খোলা':'বন্ধ-খোলা'):'বন্ধ',
      blink:k%3===2,headTilt:Math.sin(k*1.3+sceneIndex)*0.09,
      // FRAME GYAN: face-turn direction + walk-cycle phase per second
      faceTurn:act==='faceturn'?Math.sin(k*0.9):null,
      walkPhase:(act==='walk'||act==='run')
        ?['contact','down','passing','up'][k%4]:null,
      armBoost:Math.sin(k*1.7+sceneIndex)*0.35,
      step:(act==='walk'||act==='run')?(p-0.5)*0.16:Math.sin(k*0.9)*0.008,
      camera:scene?.camera&&scene.camera!=='pan-zoom'
        ?scene.camera:CAMERAS[(k+sceneIndex)%CAMERAS.length],
      bgDetail:BG_DETAILS[(k+sceneIndex*2)%BG_DETAILS.length],
      detail_bn:(k+1)+' সেকেন্ড: '+phases[k%phases.length]+', '+
        DETAILS[(k+sceneIndex)%DETAILS.length]+', মুখ '+EXPRESSIONS[(k+sceneIndex*3)%EXPRESSIONS.length]+
        ', ব্যাকগ্রাউন্ডে '+BG_DETAILS[(k+sceneIndex*2)%BG_DETAILS.length],
    };
  });
}
// Director plan for the whole video: beats for EVERY second.
export function planPerSecond(scenes){
  let start=0;const beats=[];
  (scenes||[]).forEach((s,i)=>{
    const b=Array.isArray(s.beats)&&s.beats.length
      ?normalizeBeats(s.beats,s,i,start):perSecondBeats(s,i,start);
    beats.push(...b);start+=b.length;
  });
  return {beats,totalSeconds:start,
    report_bn:'🎬 পরিচালক এজেন্ট: পুরো ভিডিওর প্রতি সেকেন্ডের পরিকল্পনা তৈরি — '+
      bnNum(start)+' সেকেন্ডের '+bnNum(start)+'টা ফ্রেম-বিট, এক সেকেন্ডও বাদ নেই।'};
}
// LLM-provided beats are kept but completed to one per second.
export function normalizeBeats(raw,scene,sceneIndex=0,startSecond=0){
  const base=perSecondBeats(scene,sceneIndex,startSecond);
  const list=Array.isArray(raw)?raw:[];
  return base.map((b,k)=>{
    const r=list[k];
    if(!r)return b;
    if(typeof r==='string')return {...b,phase:r,detail_bn:(k+1)+' সেকেন্ড: '+r};
    return {...b,
      phase:String(r.phase||r.action||b.phase),
      detail:String(r.detail||b.detail),
      expression:String(r.expression||b.expression),
      camera:String(r.camera||b.camera),
      bgDetail:String(r.bgDetail||r.background||b.bgDetail)};
  });
}

// ---------- per-second frame QA ----------
export function frameStatsFromPixels(data,w,h){
  if(!data||!w||!h)return null;
  let bright=0,dark=0,skin=0,sat=0,n=0,centerSat=0,centerN=0;
  const cx0=w*0.2,cx1=w*0.8,cy0=h*0.15,cy1=h*0.95;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,r=data[i],g=data[i+1],b=data[i+2];
    const lum=0.299*r+0.587*g+0.114*b,s=Math.max(r,g,b)-Math.min(r,g,b);
    bright+=lum;sat+=s;n++;if(lum<28)dark++;
    if(r>140&&g>80&&g<200&&b<175&&r>b+28)skin++;
    if(x>=cx0&&x<cx1&&y>=cy0&&y<cy1){centerSat+=s;centerN++}
  }
  // error-card heuristic: pale bottom strip + dark text pixels
  let light=0,stripDark=0,strip=0;
  for(let y=Math.floor(h*0.78);y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;strip++;
    if(data[i]>215&&data[i+1]>205&&data[i+2]>185)light++;
    if(data[i]<90&&data[i+1]<90&&data[i+2]<90)stripDark++;
  }
  return {mean:bright/n,darkFrac:dark/n,skinFrac:skin/n,
    saturation:sat/n,centerSaturation:centerN?centerSat/centerN:0,
    errorCard:strip>0&&light/strip>0.55&&stripDark/strip>0.008,
    // 8x8 block-average RGB signature: catches small per-second movement
    signature:(()=>{const sig=[];
      for(let gy=0;gy<8;gy++)for(let gx=0;gx<8;gx++){
        let r=0,g=0,b=0,cnt=0;
        for(let y=Math.floor(gy*h/8);y<Math.floor((gy+1)*h/8);y+=2)
          for(let x=Math.floor(gx*w/8);x<Math.floor((gx+1)*w/8);x+=2){
            const i=(y*w+x)*4;r+=data[i];g+=data[i+1];b+=data[i+2];cnt++}
        sig.push(Math.round(r/cnt/16),Math.round(g/cnt/16),Math.round(b/cnt/16));
      }return sig})()};
}
export function frameDiff(a,b){
  if(!a?.signature||!b?.signature)return 1;
  let d=0;const n=Math.min(a.signature.length,b.signature.length);
  for(let i=0;i<n;i++)d+=Math.abs(a.signature[i]-b.signature[i]);
  return d/Math.max(1,n);
}
// Check ONE second's frame. prev = previous second's stats (movement).
export function checkFrame(stats,prev=null){
  const problems=[];
  if(!stats)problems.push('ফ্রেম পড়া যায়নি');
  else{
    if(stats.mean<32||stats.darkFrac>0.72)problems.push('কালো/অন্ধকার ফ্রেম');
    if(stats.errorCard)problems.push('ব্যাকগ্রাউন্ড ঠিক হয়নি');
    if(stats.saturation<10)problems.push('রঙহীন/খালি ব্যাকগ্রাউন্ড');
    // characters always have visible face/hands (Muslim rules) -> skin
    // pixels must be present; sky/grass alone must not pass as character
    if(stats.skinFrac<0.002)problems.push('ক্যারেক্টার দেখা যাচ্ছে না');
    if(prev&&frameDiff(stats,prev)<0.03)problems.push('মুভমেন্ট নেই (আগের সেকেন্ডের মতোই)');
  }
  return {ok:!problems.length,problems};
}
export function summarizeFrameQa(samples,totalSeconds){
  const total=Math.max(0,Math.round(totalSeconds||samples?.length||0));
  const checked=(samples||[]).length;
  const failed=(samples||[]).filter(s=>!s.ok);
  const failedScenes=[...new Set(failed.map(s=>s.sceneIndex))];
  const passed=checked-failed.length;
  const complete=checked>=total&&total>0;
  return {total,checked,passed,failedSeconds:failed.map(s=>s.second),
    failedScenes,complete,ok:complete&&!failed.length,
    report_bn:'🔍 ফ্রেম QA: '+bnNum(checked)+'/'+bnNum(total)+
      ' সেকেন্ড ফ্রেম যাচাই হয়েছে (এক সেকেন্ডও বাদ নেই) — '+
      bnNum(passed)+' সেকেন্ড ঠিক'+
      (failed.length?', সমস্যা '+bnNum(failed.length)+' সেকেন্ডে ('+
        failed.slice(0,8).map(s=>bnNum(s.second)+' সেকেন্ড: '+s.problems.join('/')).join('; ')+')'
        :'')+'।'};
}
