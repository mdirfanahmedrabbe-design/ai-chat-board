// GitHub API client. Default: server mode (ready) via proxy — user enters nothing.
// Owner's GitHub token stays hidden in Cloudflare secret; app sends only APP_KEY.
// Optional advanced: own token from phone localStorage goes direct.
const API='https://api.github.com';
export const PROXY_URL='https://ai-chat-github.mdrabbekhan00.workers.dev/gh';
const APP_KEY='bca9619605f8816bf3b38597b09a11b1762d68bc51a29f62';
const b64enc=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const b64dec=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g,'')),c=>c.charCodeAt(0)));
async function gh(path,{token,method='GET',body}={}){
  let r;
  if(token){ // advanced: own token, direct
    const h={accept:'application/vnd.github+json','x-github-api-version':'2022-11-28',authorization:`Bearer ${token}`};
    if(body)h['content-type']='application/json';
    r=await fetch(API+path,{method,headers:h,body:body?JSON.stringify(body):undefined});
  }else{ // server mode (default, ready)
    r=await fetch(PROXY_URL,{method:'POST',
      headers:{authorization:`Bearer ${APP_KEY}`,'content-type':'application/json'},
      body:JSON.stringify({method,path,body})});
  }
  const b=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(`GitHub ${r.status}: ${b.message||b.error||'error'}`);
  return b;
}
export async function testServer(){
  const r=await fetch(PROXY_URL.replace(/\/gh$/,'/health'));
  const b=await r.json().catch(()=>({}));
  if(!r.ok||!b.ok)throw new Error('সার্ভার সাড়া দিচ্ছে না');
  return b;
}
export async function testToken(token){
  const u=await gh('/user',{token});
  return {login:u.login,name:u.name||u.login};
}
const needToken=t=>{}; // server mode ready — nothing to enter
export const TOOLS={
  async list_repos(args,token){
    const repos=await gh('/user/repos?per_page=50&sort=updated',{token});
    return repos.map(r=>({repo:r.full_name,private:r.private,desc:r.description||'',updated:r.updated_at}));
  },
  async list_files({repo,path=''},token){
    const items=await gh(`/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`,{token});
    const arr=Array.isArray(items)?items:[items];
    return arr.slice(0,100).map(i=>({name:i.name,path:i.path,type:i.type,size:i.size}));
  },
  async read_file({repo,path},token){
    const f=await gh(`/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`,{token});
    if(f.type!=='file')throw new Error(path+' ফাইল নয়');
    const text=b64dec(f.content||'');
    return {path,sha:f.sha,size:f.size,content:text.slice(0,6000),truncated:text.length>6000};
  },
  async create_or_update_file({repo,path,content,message},token){
    needToken(token);
    if(content==null)throw new Error('content নেই');
    let sha=null;
    try{const f=await gh(`/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`,{token});sha=f.sha;}catch(e){if(!/404/.test(e.message))throw e;}
    const r=await gh(`/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`,
      {token,method:'PUT',body:{message:message||`AI Chat Board: update ${path}`,content:b64enc(String(content)),...(sha?{sha}:{})}});
    return {path,commit:r.commit?.sha?.slice(0,7),commit_url:r.commit?.html_url,created:!sha};
  },
  async create_repo({name,description='',private:isPrivate=false},token){
    needToken(token);
    const r=await gh('/user/repos',{token,method:'POST',body:{name,description,private:!!isPrivate,auto_init:true}});
    return {repo:r.full_name,url:r.html_url,private:r.private};
  },
  async list_commits({repo},token){
    const cs=await gh(`/repos/${repo}/commits?per_page=10`,{token});
    return cs.map(c=>({sha:c.sha.slice(0,7),message:c.commit.message.split('\n')[0],date:c.commit.author.date,url:c.html_url}));
  },
};
export async function execTool(name,args,token){
  if(/delete|remove/i.test(name))throw new Error('মোছার কাজ নিষেধ — AI কিছু মুছতে পারবে না।');
  const fn=TOOLS[name]; if(!fn)throw new Error('অজানা tool: '+name);
  return fn(args||{},token);
}

// --- APK building via GitHub Actions ---
import {WORKFLOW_YAML,WORKFLOW_PATH} from './workflow.js';
import {imageUrl} from './media.js';
import {openLink,linkContext} from './link.js';
import {searchTools,executeTool,listConnections,connectToolkit} from './composio.js';
import {characterCandidates,backgroundCandidates} from './studio.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function latestRun(repo,token){
  const d=await gh(`/repos/${repo}/actions/runs?per_page=5`,{token});
  return d.workflow_runs?.[0]||null;
}
Object.assign(TOOLS,{
  async add_apk_workflow({repo},token){
    needToken(token);
    try{
      const r=await TOOLS.create_or_update_file({repo,path:WORKFLOW_PATH,content:WORKFLOW_YAML,
        message:'AI Chat Board: add APK build workflow'},token);
      return {...r,workflow:'build-apk.yml',note_bn:'APK বিল্ড workflow যোগ হয়েছে'};
    }catch(e){
      if(/404|403|workflow/i.test(e.message))throw new Error('Workflow যোগ করা যায়নি — সার্ভারের token-এ workflow permission লাগতে পারে। মূল ভুল: '+e.message);
      throw e;
    }
  },
  async trigger_build({repo,workflow='build-apk.yml',ref='main',app_name,package_name,version_name,version_code},token){
    needToken(token);
    const inputs={}; if(app_name)inputs.app_name=String(app_name);
    if(package_name)inputs.package_name=String(package_name);
    if(version_name)inputs.version_name=String(version_name);
    if(version_code)inputs.version_code=String(version_code);
    await gh(`/repos/${repo}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`,
      {token,method:'POST',body:{ref,inputs}});
    await sleep(4000);
    const run=await latestRun(repo,token).catch(()=>null);
    return {triggered:true,run_id:run?.id||null,status:run?.status||'queued',
      runs_url:`https://github.com/${repo}/actions`,
      note_bn:'APK বিল্ড শুরু হয়েছে — সাধারণত ৩-৮ মিনিট লাগে। wait_build দিয়ে অপেক্ষা করো।'};
  },
  async check_build({repo,run_id},token){
    const run=run_id?await gh(`/repos/${repo}/actions/runs/${run_id}`,{token}):await latestRun(repo,token);
    if(!run)throw new Error('কোনো বিল্ড পাওয়া যায়নি — আগে trigger_build করো');
    return {run_id:run.id,status:run.status,conclusion:run.conclusion,url:run.html_url,
      created_at:run.created_at,note_bn:run.status==='completed'
        ?(run.conclusion==='success'?'✅ বিল্ড সফল — get_artifact_link দিয়ে APK লিংক নাও':'❌ বিল্ড ব্যর্থ — run পেজে log দেখো')
        :'⏳ বিল্ড চলছে…'};
  },
  async wait_build({repo,run_id,timeout_min=9},token){
    const end=Date.now()+Math.min(timeout_min,12)*60000;
    for(;;){
      const r=await TOOLS.check_build({repo,run_id},token);
      if(r.status==='completed')return r;
      if(Date.now()>end)return {...r,note_bn:'⏳ এখনো চলছে — পরে check_build দিয়ে দেখো: '+r.url};
      await sleep(20000);
    }
  },
  async get_artifact_link({repo,run_id},token){
    let run=null;
    if(run_id)run=await gh(`/repos/${repo}/actions/runs/${run_id}`,{token});
    else{const d=await gh(`/repos/${repo}/actions/runs?per_page=10&status=success`,{token});
      run=d.workflow_runs?.[0]||null;}
    if(!run)throw new Error('সফল বিল্ড পাওয়া যায়নি — আগে বিল্ড শেষ হতে দাও');
    const d=await gh(`/repos/${repo}/actions/runs/${run.id}/artifacts`,{token});
    const arts=(d.artifacts||[]).filter(a=>!a.expired);
    if(!arts.length)throw new Error('Artifact নেই/মেয়াদ শেষ — আবার বিল্ড করো');
    return {run_id:run.id,run_url:run.html_url,
      artifacts:arts.map(a=>({name:a.name,size_mb:+(a.size_in_bytes/1048576).toFixed(2),
        download_api:a.archive_download_url,expires_at:a.expires_at})),
      download_bn:`APK নামাতে: ${run.html_url} খুলুন → নিচে Artifacts → "app-apk" চাপুন → zip খুলে app.apk ইনস্টল করুন। (GitHub-এ লগইন লাগবে, লিংক ৩০ দিন থাকে)`};
  },
});
Object.assign(TOOLS,{
  async generate_image({prompt,width=1024,height=1024}){
    if(!prompt)throw new Error('ছবির বর্ণনা (prompt) নেই');
    return {image_url:imageUrl(String(prompt),width,height),prompt:String(prompt),
      note_bn:'ছবি তৈরি হয়েছে — চ্যাটে দেখানো হচ্ছে'};
  },
  async make_video({text}){ if(!text)throw new Error('ভিডিওর লেখা নেই');
    return {video_text:String(text),note_bn:'ভিডিও বানানো হচ্ছে — চ্যাটে দেখা যাবে'}; },
  async make_voice({text,style=''}){ if(!text)throw new Error('ভয়েসের লেখা নেই');
    return {voice_text:String(text),style:String(style),note_bn:'ভয়েস বানানো হচ্ছে'}; },
  async propose_characters({description,count=4}){
    if(!description)throw new Error('ক্যারেক্টারের বর্ণনা নেই');
    return {candidates:characterCandidates(String(description),count),
      note_bn:'ক্যারেক্টারের ছবি বানানো হয়েছে — ব্যবহারকারী নম্বর বেছে নিলে সেই ক্যারেক্টার লাইব্রেরিতে সেভ হয়ে কাজ এগোবে'};
  },
  async propose_backgrounds({description,count=4}){
    if(!description)throw new Error('ব্যাকগ্রাউন্ডের বর্ণনা নেই');
    return {candidates:backgroundCandidates(String(description),count),
      note_bn:'ব্যাকগ্রাউন্ডের ছবি বানানো হয়েছে — ব্যবহারকারী নম্বর বেছে নিলে সেভ হয়ে কাজ এগোবে'};
  },
  async show_video({url,title=''}){
    if(!url)throw new Error('ভিডিওর লিংক নেই');
    return {video_url:String(url),title:String(title||''),note_bn:'ভিডিও চ্যাটে দেখানো হচ্ছে'};
  },
  async open_link({url}){
    if(!url)throw new Error('লিংক (url) নেই');
    const r=await openLink(String(url));
    return {kind:r.kind,url:r.url,final_url:r.finalUrl,title:r.title,
      author:r.author||'',summary:r.summary,login_wall:r.loginWall,
      content:linkContext(r).slice(0,6000),
      images:(r.images||[]).slice(0,6),
      links:(r.links||[]).slice(0,10),
      ...(r.thumbnail?{image_url:r.thumbnail}:{}),
      ...(r.videoUrl||r.embed?{video_url:r.videoUrl||r.url}:{}),
      note_bn:r.note_bn||'লিংক খুলে পড়া হয়েছে'};
  },
});
Object.assign(TOOLS,{
  async composio_search({query='',toolkit=''}){
    const r=await searchTools({query,toolkit,limit:20});
    return {tools:(r.tools||[]).map(t=>({slug:t.slug,toolkit:t.toolkit,
      description:t.description,dangerous:t.dangerous,
      input_parameters:t.input_parameters})),
      note_bn:'Composio tool পাওয়া গেছে — ঠিক slug আর input_parameters অনুযায়ী composio_execute চালাও'};
  },
  async composio_connections(){
    const r=await listConnections();
    return {connections:r.connections||[],
      note_bn:'যুক্ত অ্যাকাউন্টের তালিকা — যেটা যুক্ত নয়, composio_connect দিয়ে লিংক বানিয়ে ব্যবহারকারীকে দাও'};
  },
  async composio_connect({toolkit}){
    if(!toolkit)throw new Error('toolkit slug লাগবে (যেমন gmail)');
    const r=await connectToolkit(String(toolkit).toLowerCase());
    return {...r,note_bn:'ব্যবহারকারীকে এই connect লিংক খুলে একবার অনুমতি দিতে বলো: '+(r.redirect_url||'')};
  },
  async composio_execute({tool_slug,arguments:args={},confirm=false}){
    if(!tool_slug)throw new Error('tool_slug লাগবে — আগে composio_search করো');
    const r=await executeTool({tool_slug,arguments:args,confirm:confirm===true});
    if(r.needsConfirm)return {needsConfirm:true,tool_slug,
      note_bn:r.note_bn+' ব্যবহারকারী নিজে স্পষ্ট করে পাঠাতে/মুছতে বললেই confirm:true দেবে, নাহলে done দিয়ে অনুমতি চাও।'};
    return {tool_slug,ok:r.ok,data:JSON.stringify(r.data).slice(0,3500),
      error:r.error,note_bn:r.ok?'✅ Composio কাজ শেষ':'⚠️ Composio কাজে ভুল: '+(r.error||'')};
  },
});
export const TOOL_NAMES=Object.keys(TOOLS);
