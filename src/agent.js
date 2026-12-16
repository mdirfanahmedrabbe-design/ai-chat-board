// Agent mode (কাজ মোড): multi-step loop. If a provider hits its limit MID-TASK,
// the next provider receives the FULL task state (goal, steps done, files, last
// result) and resumes from the same point immediately — work never stops.
import {askRaw} from './ai.js';
import {execTool,TOOL_NAMES} from './github.js';
import {correctBengali} from './spell.js';
import {friendlyErrorBn,cleanLinkNote} from './clean.js';

import {VIDEO_SOP_BN} from './sop.js';
export const DEFAULT_RULES=VIDEO_SOP_BN+'\n'+`- সব উত্তর ও ব্যাখ্যা বাংলায়, সহজ ভাষায়, শুদ্ধ বানানে (হইছে নয় হয়েছে, কিভাবে নয় কীভাবে, ব্যাবহার নয় ব্যবহার)। শিরোনাম/ভয়েসওভারেও শুদ্ধ বাংলা।
- সব ক্যারেক্টার মুসলিম: মেয়েরা হিজাব (মুখ ও হাত দেখা যাবে, মাথায় ফুল নয়), ছেলেরা পাঞ্জাবি-টুপি।
- অ্যাপ সম্পূর্ণ ফ্রি থাকবে, ব্যবহারকারীকে কোনো key বসাতে হবে না।
- ছোট ছোট commit করবে, প্রতিটি পরিবর্তন পরিষ্কার message দিয়ে।
- কিছু মুছবে না (delete নিষেধ)।
- ভিডিও বানাতে বললেই ডিফল্ট স্টাইল: বাংলা গ্রাম কার্টুন গল্প (গ্রামের পরিবারের আবেগী/নৈতিক গল্প, টিনের বাড়ি-উঠান/পুকুর/ধানক্ষেত/রান্নাঘর/বাজার ব্যাকগ্রাউন্ড, 2D মুসলিম গ্রামবাসী ক্যারেক্টার, উষ্ণ মেয়ের বাংলা ভয়েসওভার  + সংলাপ ভয়েস, ক্যাপশন নয় — স্পষ্ট করে চাইলেই কেবল ক্যাপশন)। অন্য স্টাইল স্পষ্ট করে বললেই কেবল বদলাবে। রেফারেন্স চ্যানেলের ক্যারেক্টার/আর্ট/ভয়েস/গল্প হুবহু কপি নয় — একই ধরনের নিজের বদলানো মৌলিক কাজ।`;

export function parseAction(text){
  if(!text)throw new Error('খালি উত্তর');
  let t=text.replace(/```(?:json)?/gi,'').trim();
  const start=t.indexOf('{'); if(start<0)throw new Error('JSON পাওয়া যায়নি: '+t.slice(0,120));
  // find matching closing brace (string-aware)
  let depth=0,inStr=false,esc=false;
  for(let i=start;i<t.length;i++){
    const c=t[i];
    if(esc){esc=false;continue}
    if(c==='\\'&&inStr){esc=true;continue}
    if(c==='"')inStr=!inStr;
    else if(!inStr&&c==='{')depth++;
    else if(!inStr&&c==='}'&&--depth===0){
      const obj=JSON.parse(t.slice(start,i+1));
      if(!obj.tool)throw new Error('tool নেই JSON-এ');
      return {tool:String(obj.tool),args:obj.args||{},thought_bn:obj.thought_bn||obj.thought||''};
    }
  }
  throw new Error('অসম্পূর্ণ JSON');
}

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function statePrompt(state){
  const steps=state.steps.map((s,i)=>`${i+1}. [${s.tool}] ${s.thought_bn||''} → ${String(s.resultSummary||'').slice(0,300)}`).join('\n');
  return `লক্ষ্য (goal): ${state.goal}
মূল repo: ${state.repo||'(বলা নেই)'}
এ পর্যন্ত করা ধাপ:\n${steps||'(এখনো কিছু হয়নি)'}
পড়া ফাইল: ${state.filesRead.join(', ')||'নেই'}
বদলানো ফাইল: ${state.filesChanged.join(', ')||'নেই'}
শেষ ফলাফল: ${String(state.lastResult||'').slice(0,4000)}`;
}
function systemPrompt(rules,memoryText=''){
  return `তুমি AI Chat Board-এর কাজের এজেন্ট। ব্যবহারকারীর GitHub প্রজেক্টে তার কথা ও নিয়ম অনুযায়ী কাজ করো।
ব্যবহারকারীর নিয়ম (অবশ্যই মানবে):\n${rules}${memoryText}
প্রতিটি উত্তরে শুধু একটা JSON দেবে, অন্য কিছু নয়:
{"tool":"<tool>","args":{...},"thought_bn":"বাংলায় ছোট করে কী করছ"}
Tools:
- list_repos {owner?} — repo তালিকা
- list_files {repo:"owner/name",path:""} — ফোল্ডারের ফাইল
- read_file {repo,path} — ফাইল পড়া
- create_or_update_file {repo,path,content,message} — ফাইল তৈরি/বদল + commit (পুরো নতুন content দেবে)
- create_repo {name,description,private} — নতুন repo
- list_commits {repo} — শেষ commit গুলো
- add_apk_workflow {repo} — repo-তে APK বিল্ড workflow যোগ (GitHub Actions)
- propose_characters {description,count} — বাংলা গ্রাম কার্টুন স্টাইলে ক্যারেক্টারের ছবির অপশন বানাও, ব্যবহারকারী নম্বর বেছে নেবেন (মুসলিম নিয়ম: মেয়েরা হিজাব, ছেলেরা পাঞ্জাবি-টুপি)
- propose_backgrounds {description,count} — বাংলা গ্রাম কার্টুন স্টাইলে ব্যাকগ্রাউন্ডের অপশন বানাও (বাড়ি-উঠান/পুকুর/ক্ষেত/রান্নাঘর/বাজার), ব্যবহারকারী বেছে নেবেন
- make_video {text} — টেক্সট/গল্প থেকে ভিডিও বানাও (ডিফল্ট: বাংলা গ্রাম কার্টুন গল্প স্টাইল, চ্যাটে দেখা যাবে)
- make_voice {text,style} — মানুষের মতো ভয়েস বানাও (মেয়ে/ছেলে/বাচ্চা/বুড়ো/খবর/গল্প)
- generate_image {prompt} — ছবি বানাও (অ্যাপের ডিজাইন/মকআপ/ক্যারেক্টার), চ্যাটে দেখা যাবে
- show_video {url,title} — ভিডিও চ্যাটে দেখাও (mp4/webm/YouTube)
- composio_search {query,toolkit?} — Composio-তে অ্যাপের কাজ খোঁজো (Gmail/Drive/Sheets/Calendar/Slack/Notion/YouTube ইত্যাদি ১,৫০০+ অ্যাপ)
- composio_connections {} — কোন অ্যাপ যুক্ত আছে দেখো
- composio_connect {toolkit} — অ্যাপ যুক্ত করার লিংক বানাও (ব্যবহারকারী একবার অনুমতি দেবেন)
- composio_execute {tool_slug,arguments,confirm?} — যুক্ত অ্যাপের ভেতরে কাজ করো। পাঠানো/মোছা/বদলানোর কাজে ব্যবহারকারী নিজে স্পষ্ট বললেই confirm:true, নাহলে done দিয়ে অনুমতি চাও
- open_link {url} — যেকোনো লিংক খুলে দেখো (ওয়েবপেজ/YouTube/Facebook/TikTok/Instagram/ছবি/ভিডিও/PDF): শিরোনাম, লেখা, transcript, ছবি ফেরত আসে; লগইন-দেওয়াল পেজে প্রকাশ্য তথ্যটুকুই পাবে, আন্দাজ করবে না
- trigger_build {repo,app_name,package_name,version_name} — APK বিল্ড শুরু
- check_build {repo,run_id?} — বিল্ড অবস্থা
- wait_build {repo,run_id?} — বিল্ড শেষ পর্যন্ত অপেক্ষা (কয়েক মিনিট)
- get_artifact_link {repo,run_id?} — তৈরি APK নামানোর নির্দেশ/লিংক
- done {summary_bn} — কাজ শেষ হলে বাংলায় সারসংক্ষেপ, APK লিংক থাকলে অবশ্যই দেবে
Composio ধারা: composio_connections দেখো → যুক্ত না থাকলে composio_connect লিংক দিয়ে done-এ ব্যবহারকারীকে অনুমতি দিতে বলো → composio_search দিয়ে ঠিক tool slug ও input_parameters বের করো → composio_execute।
নতুন অ্যাপ বানানোর ধারা: create_repo → package.json, index.html, src/main.jsx, src/App.jsx, src/style.css, vite.config.js লেখো (ছোট, সম্পূর্ণ, চলবে এমন কোড; vite base './') → add_apk_workflow → trigger_build → wait_build → সফল হলে get_artifact_link → done-এ ডাউনলোড নির্দেশ দাও। বিল্ড ব্যর্থ হলে log-এর কারণ আন্দাজে ঠিক করে আবার trigger করো।
নিয়ম: আগে পড়ে বুঝে তারপর লেখো। delete করা যাবে না। এক ধাপে একটাই tool। কাজ শেষ না হলে done দেবে না।`;
}

// onLog({kind:'step'|'switch'|'wait'|'done'|'error', text, ...})
export async function runAgent({goal,repo='',rules=DEFAULT_RULES,token='',keys={},choice='auto',onLog,onStatus,shouldStop,memoryText=''}){
  const state={goal,repo,steps:[],filesRead:[],filesChanged:[],lastResult:''};
  // Agents consult the training library before working (lazy chunk).
  let know=''; try{know=(await import('./knowledge.js')).knowledgePrompt(goal);
    if(know)onLog?.({kind:'step',text:'📚 ট্রেনিং লাইব্রেরি থেকে প্রাসঙ্গিক পাঠ পড়ে নেওয়া হয়েছে'});}catch{}
  const sys=systemPrompt(rules,memoryText+know);
  let parseFails=0;
  for(let step=1;step<=30;step++){
    if(shouldStop?.()){onLog?.({kind:'error',text:'⏹ আপনি কাজ থামিয়েছেন।'});return state;}
    // --- get next action, rotating providers; if ALL busy, backoff and retry ---
    let reply=null;
    for(let round=0;round<8;round++){
      if(shouldStop?.()){onLog?.({kind:'error',text:'⏹ আপনি কাজ থামিয়েছেন।'});return state;}
      try{
        reply=await askRaw([{role:'user',content:statePrompt(state)+'\n\nপরের ধাপের JSON দাও।'}],
          {choice,keys,system:sys,onStatus,
           onSwitch:(prev,next)=>onLog?.({kind:'switch',text:`🔄 ${prev}-এর লিমিট শেষ, ${next} সেখান থেকেই কাজ শুরু করল`})});
        break;
      }catch(e){
        if(!e.allBusy)throw e;
        const wait=Math.min(15*(round+1),60);
        onLog?.({kind:'wait',text:'⏳ একটু অপেক্ষা করুন, কাজ চলছে…'});
        await sleep(wait*1000);
      }
    }
    if(!reply){onLog?.({kind:'error',text:'⚠️ এখন কাজটা এগোনো যাচ্ছে না — পরে আবার শুরু করুন।'});return state;}
    let action;
    try{action=parseAction(reply.text);parseFails=0;}
    catch(e){
      if(++parseFails>3){onLog?.({kind:'error',text:'⚠️ কাজটা ঠিকমতো এগোয়নি, থামল। আবার চেষ্টা করুন।'});return state;}
      state.lastResult='ভুল ফরম্যাট: '+e.message+'। শুধু JSON দাও।';
      onLog?.({kind:'wait',text:'↩️ AI-র উত্তর ঠিক ফরম্যাটে ছিল না, আবার বলা হচ্ছে…'});
      continue;
    }
    if(action.tool==='done'){
      onLog?.({kind:'done',text:'✅ কাজ শেষ: '+correctBengali(action.args.summary_bn||action.thought_bn||''),by:reply.by});
      state.done=true; return state;
    }
    onLog?.({kind:'step',text:`ধাপ ${step}: ${correctBengali(action.thought_bn||action.tool)}`,tool:action.tool,by:reply.by});
    try{
      const result=await execTool(action.tool,action.args,token);
      const summary=JSON.stringify(result).slice(0,500);
      if(action.tool==='read_file')state.filesRead.push(action.args.path);
      if(['add_apk_workflow','trigger_build','check_build','wait_build','get_artifact_link'].includes(action.tool))
        onLog?.({kind:'build',text:'📦 '+(result.note_bn||result.download_bn||action.tool),url:result.run_url||result.url||result.runs_url});
      if(result.image_url)onLog?.({kind:'image',text:'🖼 '+result.prompt,image:result.image_url});
      if(result.candidates)onLog?.({kind:'candidates',text:'👆 পছন্দের নম্বরে চাপ দিন — বাছাই হলেই সেভ হয়ে কাজ এগোবে',candidates:result.candidates});
      if(action.tool==='make_video')onLog?.({kind:'make_video',text:'🎬 ভিডিও বানানো হচ্ছে…',videoText:action.args.text||state.goal});
      if(action.tool==='make_voice')onLog?.({kind:'make_voice',text:'🎙 ভয়েস বানানো হচ্ছে…',voiceText:action.args.text||'',voiceStyle:action.args.style||''});
      if(result.video_url)onLog?.({kind:'video',text:'🎬 '+(result.title||result.video_url),video:result.video_url});
      if(action.tool.startsWith('composio_'))onLog?.({kind:'step',text:'🔌 '+(result.note_bn||action.tool)});
      if(action.tool==='open_link')onLog?.({kind:'link',text:'🔗 '+result.summary+(cleanLinkNote(result.note_bn)?' — '+cleanLinkNote(result.note_bn):'')});
      if(action.tool==='create_or_update_file'){
        state.filesChanged.push(action.args.path);
        onLog?.({kind:'commit',text:`📝 ${action.args.path} ${result.created?'তৈরি':'আপডেট'} — commit ${result.commit||''}`,url:result.commit_url});
      }
      state.steps.push({tool:action.tool,thought_bn:action.thought_bn,resultSummary:summary});
      state.lastResult=JSON.stringify(result).slice(0,4000);
    }catch(e){
      state.steps.push({tool:action.tool,thought_bn:action.thought_bn,resultSummary:'ভুল: '+e.message});
      state.lastResult='Tool ভুল: '+e.message+'। অন্য উপায়ে চেষ্টা করো বা done দিয়ে জানাও।';
      onLog?.({kind:'error',text:'⚠️ '+friendlyErrorBn(e)});
      if(/token লাগবে|workflow.*permission/.test(e.message)){onLog?.({kind:'error',text:'🔑 সার্ভারে GitHub token বসানো হয়নি — Muse-কে জানান, সার্ভারে বসিয়ে দেবে।'});return state;}
    }
  }
  onLog?.({kind:'error',text:'⚠️ ৩০ ধাপ শেষ, কাজ পুরো হয়নি। আবার কাজ দিলে সেখান থেকে এগোবে।'});
  return state;
}
export {TOOL_NAMES};
