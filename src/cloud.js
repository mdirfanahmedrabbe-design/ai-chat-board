// Cloud memory (v3.3): memory lives in Cloudflare KV via llm-proxy /memory,
// so deleting chats, updating the app, or reinstalling never loses it.
// Local + cloud merge (union + dedupe + tombstones) — nothing is overwritten.
import {LLM_PROXY,APP_KEY} from './ai.js';
import {mergeMemory,mergeRules,mergeSummaries,chatsSummary} from './memory.js';
import {mergeProjects,cloudProjects} from './studioProject.js';
import {cloudCharacters,mergeCharacters,loadLibrary,loadDeleted,saveLibrary} from './rig.js';

async function call(method,body){
  const r=await fetch(LLM_PROXY+'/memory',{method,
    headers:{authorization:`Bearer ${APP_KEY}`,'content-type':'application/json'},
    body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(30000)});
  const b=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error('ক্লাউডে সেভ করা যায়নি'),{status:r.status});
  return b;
}
export const fetchCloudMemory=()=>call('GET');
export const deleteCloudMemory=()=>call('DELETE');

export function buildPayload({memory,rules,chats,tasks,studioProjects,characters}){
  return {version:1,updatedAt:new Date().toISOString(),
    notes:memory?.notes||[],deleted:memory?.deleted||[],
    rules:rules||'',chatsSummary:chatsSummary(chats),
    tasks:(tasks||[]).slice(0,50),
    studioProjects:cloudProjects(studioProjects),
    characters:cloudCharacters(characters||loadLibrary()),
    deletedCharacters:loadDeleted()};
}
// Merge a cloud payload into local state; returns merged pieces.
export function mergeCloud(local,cloud){
  if(!cloud||cloud.empty)return null;
  const memory=mergeMemory(local.memory,
    {notes:cloud.notes||[],deleted:cloud.deleted||[]});
  const rules=mergeRules(local.rules,cloud.rules||'');
  const summaries=mergeSummaries(chatsSummary(local.chats),cloud.chatsSummary||[]);
  const taskKey=t=>String(t.goal||'')+'|'+String(t.at||'');
  const seen=new Set((local.tasks||[]).map(taskKey));
  const tasks=[...(local.tasks||[]),
    ...(cloud.tasks||[]).filter(t=>t&&!seen.has(taskKey(t)))].slice(0,50);
  const studioProjects=mergeProjects(local.studioProjects||[],
    cloud.studioProjects||[]);
  const characters=mergeCharacters(local.characters||loadLibrary(),
    cloud.characters||[],cloud.deletedCharacters||[]);
  saveLibrary(characters);
  return {memory,rules,summaries,tasks,studioProjects,characters,
    cloudUpdatedAt:cloud.updatedAt||null};
}
// Push merged state; server also merges, returns final stored payload.
export async function pushCloudMemory(state){
  const payload=buildPayload(state);
  const saved=await call('PUT',payload);
  return saved;
}
