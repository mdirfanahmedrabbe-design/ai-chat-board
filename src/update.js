// In-app update (v3.3): checks version.json in the GitHub repo.
// Same package + same signing key => new APK installs OVER the old one,
// chats/memory/settings all stay. Never delete the app to update.
export const APP_VERSION='4.8.0';
export const APP_VERSION_CODE=27;
export const VERSION_URL='https://raw.githubusercontent.com/mdirfanahmedrabbe-design/ai-chat-board/main/version.json';

export function cmpVersion(a,b){
  const pa=String(a||'0').split('.').map(n=>parseInt(n)||0);
  const pb=String(b||'0').split('.').map(n=>parseInt(n)||0);
  for(let i=0;i<Math.max(pa.length,pb.length);i++){
    if((pa[i]||0)!==(pb[i]||0))return (pa[i]||0)-(pb[i]||0);
  }
  return 0;
}
export async function checkUpdate(){
  const r=await fetch(VERSION_URL+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Object.assign(new Error('আপডেট তথ্য পাওয়া যায়নি'),{status:r.status});
  const v=await r.json();
  const newer=cmpVersion(v.version,APP_VERSION)>0&&
    (Number(v.versionCode)||0)>APP_VERSION_CODE&&
    (!v.package||v.package==='com.hafijur.aichatboard')&&
    /^https:\/\//.test(v.apkUrl||'');
  return {current:APP_VERSION,latest:v.version||'',versionCode:v.versionCode||null,
    apkUrl:v.apkUrl||'',notes_bn:v.notes_bn||'',newer};
}
export function nextVersion(v=APP_VERSION){
  const p=String(v).split('.').map(n=>parseInt(n)||0);
  while(p.length<3)p.push(0);
  p[2]++; return p.join('.');
}
