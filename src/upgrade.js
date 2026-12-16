// Self-upgrade (v3.3): দিনে একবার নিজের অবস্থা দেখে, উন্নতির প্রস্তাব দেয়,
// ছোট ঠিকঠাক নিজে GitHub-এ করে নতুন APK বিল্ড পর্যন্ত এগিয়ে নেয়।
import {APP_VERSION,APP_VERSION_CODE,nextVersion} from './update.js';

export const SELF_REPO='mdirfanahmedrabbe-design/ai-chat-board';

export function diagnostics({status={},agentLog=[],memory,chats,tasks,srv=[]}){
  const vals=Object.values(status);
  return {
    version:APP_VERSION,versionCode:APP_VERSION_CODE,
    modelsHealthy:vals.filter(s=>s==='healthy').length,
    modelsLimited:vals.filter(s=>s==='limited'||s==='error').length,
    serverProviders:srv.length,
    memoryNotes:memory?.notes?.length||0,
    chats:chats?.length||0,tasks:tasks?.length||0,
    recentErrors:(agentLog||[]).filter(e=>e.kind==='error')
      .slice(-5).map(e=>String(e.text).slice(0,200)),
  };
}
export function selfCheckPrompt(diag){
  return `তুমি AI Chat Board অ্যাপের নিজের উন্নতি পরীক্ষক। অ্যাপের বর্তমান অবস্থা:
${JSON.stringify(diag,null,1)}
এই অ্যাপের (React+Vite WebView, বাংলা UI, ফ্রি AI rotation, GitHub agent, ক্লাউড মেমোরি) জন্য ঠিক ৩টা উন্নতির প্রস্তাব দাও।
শুধু JSON তালিকা দেবে, অন্য কিছু নয়:
[{"title_bn":"ছোট শিরোনাম","detail_bn":"কী বদলাবে, কেন ভালো","small":true}]
small=true শুধু যদি এক ফাইলের ছোট বদল (লেখা/UI/ছোট bug) হয়। বড় বদলে small=false।`;
}
export function parseSuggestions(text){
  const t=String(text||'').replace(/```(?:json)?/gi,'');
  const start=t.indexOf('['),end=t.lastIndexOf(']');
  if(start<0||end<=start)throw new Error('প্রস্তাব পড়া যায়নি');
  const arr=JSON.parse(t.slice(start,end+1));
  return arr.filter(s=>s&&s.title_bn).slice(0,3)
    .map(s=>({title_bn:String(s.title_bn).slice(0,120),
      detail_bn:String(s.detail_bn||'').slice(0,400),small:!!s.small}));
}
// Recipe goal handed to the agent: small fix + version bump + APK build.
export function upgradeGoal(suggestion){
  const nv=nextVersion();
  return `নিজের অ্যাপ AI Chat Board-এর ছোট উন্নতি করো: "${suggestion.title_bn}" — ${suggestion.detail_bn}
Repo: ${SELF_REPO} (এটাই মূল repo)। ধারা:
1. দরকারি ফাইল পড়ে বুঝে শুধু এই ছোট বদলটাই করো (src/ এর ভেতরে), অন্য কিছু ভাঙবে না, delete নয়।
2. package.json-এ version ${nv} করো।
3. version.json আপডেট করো: version "${nv}", versionCode ${APP_VERSION_CODE+1}, notes_bn-এ এই উন্নতির কথা বাংলায়, apkUrl আগেরটাই রাখো (নতুন APK লিংক পরে বসবে)।
4. src/update.js-এ APP_VERSION '${nv}' আর APP_VERSION_CODE ${APP_VERSION_CODE+1} করো।
5. add_apk_workflow (আগে থাকলে আবার দিলেও সমস্যা নেই) → trigger_build {repo:"${SELF_REPO}",app_name:"AI Chat Board",package_name:"com.hafijur.aichatboard",version_name:"${nv}"} → wait_build → সফল হলে get_artifact_link।
6. done-এ বাংলায় বলো কী বদলাল, নতুন version ${nv}, APK নামানোর নির্দেশ। বিল্ড ব্যর্থ হলে কারণ ঠিক করে আবার trigger করো।`;
}
