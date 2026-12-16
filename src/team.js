// Coordinator: task -> pick 5-10 experts -> divide subtasks -> parallel
// expert work (best model per role) -> coordinator merges professional output.
import {askRaw} from './ai.js';
import {pickTeam,MODEL_PREFS} from './experts.js';
import {cleanBengaliAnswer} from './spell.js';

export function localDivision(task,team){
  return team.filter(e=>e.name_en!=='Coordinator Planner').map(e=>({
    agentId:e.id,title:e.name_bn+'-এর অংশ',
    instruction:`কাজ: ${task}\nতুমি ${e.name_bn}। তোমার বিশেষত্ব অনুযায়ী এই কাজের তোমার অংশটা পেশাদারভাবে করো। সংক্ষেপে, পয়েন্ট আকারে, কাজের জিনিস দাও।`}));
}
export function parseDivision(text,team){
  const t=String(text||'').replace(/```(?:json)?/gi,'');
  const a=t.indexOf('['),b=t.lastIndexOf(']');
  if(a<0||b<=a)throw new Error('ভাগ পড়া যায়নি');
  const arr=JSON.parse(t.slice(a,b+1));
  const byId=Object.fromEntries(team.map(e=>[e.id,e]));
  const out=arr.filter(x=>x&&byId[x.agentId]&&x.instruction)
    .map(x=>({agentId:x.agentId,title:String(x.title||byId[x.agentId].name_bn).slice(0,100),
      instruction:String(x.instruction).slice(0,1200)}));
  if(out.length<2)throw new Error('ভাগ খুব ছোট');
  return out.slice(0,10);
}
async function pool(items,limit,fn){
  const out=new Array(items.length); let i=0;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    while(i<items.length){const idx=i++;out[idx]=await fn(items[idx],idx);}
  }));
  return out;
}
export async function runTeam({task,keys={},choice='auto',rules='',memoryText='',
  onLog,onStatus,shouldStop}){
  const team=pickTeam(task);
  let know=''; try{know=(await import('./knowledge.js')).knowledgePrompt(task);
    if(know)onLog?.({kind:'step',text:'📚 ট্রেনিং লাইব্রেরি থেকে প্রাসঙ্গিক পাঠ পড়ে টিম কাজ শুরু করছে'});}catch{}
  memoryText=memoryText+know;
  const coordinator=team.find(e=>e.name_en==='Coordinator Planner')||team[0];
  onLog?.({kind:'goal',text:`👥 টিম (${team.length} জন): `+
    team.map(e=>e.emoji+' '+e.name_bn).join(', ')});
  onLog?.({kind:'step',text:`🧭 কোঅর্ডিনেটর (${coordinator.name_bn}) কাজ ভাগ করছেন…`});
  let subtasks;
  try{
    const {text}=await askRaw([{role:'user',content:
      `কাজ: ${task}\nটিম:\n${team.map(e=>`- ${e.id}: ${e.name_bn} (${e.category})`).join('\n')}
কাজটা টিমের মধ্যে ভাগ করো। প্রত্যেককে তার বিশেষত্বের অংশ দাও। শুধু JSON তালিকা:
[{"agentId":"expert-1","title":"অংশের নাম","instruction":"কী করতে হবে"}]`}],
      {keys,choice:MODEL_PREFS.reasoning[0],noRace:true,onStatus,
       system:coordinator.system+memoryText});
    subtasks=parseDivision(text,team);
  }catch(e){
    subtasks=localDivision(task,team);
    onLog?.({kind:'wait',text:'↩️ কোঅর্ডিনেটর নিজে ভাগ করে দিলেন ('+subtasks.length+' অংশ)'});
  }
  subtasks.forEach(st=>{
    const e=team.find(x=>x.id===st.agentId);
    onLog?.({kind:'step',text:`📌 ${e.emoji} ${e.name_bn} → ${st.title}`});
  });
  const byId=Object.fromEntries(team.map(e=>[e.id,e]));
  const parts=await pool(subtasks,3,async st=>{
    if(shouldStop?.())return {...st,text:'(থামানো হয়েছে)',by:''};
    const e=byId[st.agentId];
    try{
      const r=await askRaw([{role:'user',content:st.instruction}],
        {keys,choice:(MODEL_PREFS[e.modelPref]||MODEL_PREFS.general)[0],
         noRace:true,onStatus,autoRetryMs:180000,deadlineMs:180000,perAttemptMs:35000,
         onWait:w=>onLog?.({kind:'wait',text:w.label}),
         system:e.system+(rules?'\nব্যবহারকারীর নিয়ম:\n'+rules:'')+memoryText,
         onSwitch:(prev,next)=>onLog?.({kind:'switch',
           text:`🔄 ${e.name_bn}: ${prev}-এর লিমিট শেষ, ${next} সেখান থেকেই শুরু করল`})});
      onLog?.({kind:'done',text:`✅ ${e.emoji} ${e.name_bn} শেষ (${r.by})`});
      return {...st,text:cleanBengaliAnswer(r.text),by:r.by,expert:e};
    }catch(err){
      onLog?.({kind:'error',text:`⚠️ ${e.name_bn}: ${err.message}`});
      return {...st,text:'',by:'',expert:e,error:err.message};
    }
  });
  const ok=parts.filter(p=>p.text);
  if(!ok.length)throw new Error('টিম অনেকক্ষণ নিজে নিজে চেষ্টা করেও কোনো ফ্রি AI পায়নি — কাজটা সেভ আছে');
  onLog?.({kind:'step',text:'🧭 কোঅর্ডিনেটর সবার কাজ মিলিয়ে চূড়ান্ত উত্তর সাজাচ্ছেন…'});
  let final='';
  try{
    const r=await askRaw([{role:'user',content:
      `মূল কাজ: ${task}\n\nটিমের অংশগুলো:\n`+
      ok.map(p=>`## ${p.expert.name_bn} — ${p.title}\n${p.text.slice(0,1800)}`).join('\n\n')+
      `\n\nসব মিলিয়ে একটা পেশাদার, সম্পূর্ণ চূড়ান্ত উত্তর শুদ্ধ বানানের বাংলায় সাজাও (হইছে নয় হয়েছে, কিভাবে নয় কীভাবে)। শিরোনাম ও পয়েন্ট ব্যবহার করো, পুনরাবৃত্তি বাদ দাও, শেষে "পরবর্তী ধাপ" দাও।`}],
      {keys,choice:MODEL_PREFS.reasoning[0],noRace:true,onStatus,
       system:coordinator.system+memoryText});
    final=cleanBengaliAnswer(r.text);
  }catch{
    final=ok.map(p=>`## ${p.expert.emoji} ${p.expert.name_bn} — ${p.title}\n${p.text}`).join('\n\n');
  }
  onLog?.({kind:'done',text:'✅ টিমের কাজ শেষ — '+ok.length+'/'+parts.length+' অংশ সম্পূর্ণ'});
  return {text:final,team,parts};
}
