// Composio client (v3.6): Gmail/Drive/Sheets/Calendar/Slack/Notion/GitHub/
// YouTube সহ ১,৫০০+ অ্যাপের ভেতরে AI কাজ করতে পারে। Composio key সার্ভারে
// (Cloudflare secret COMPOSIO_KEY), অ্যাপ পাঠায় শুধু APP_KEY।
// প্রতিটা অ্যাপ একবার OAuth দিয়ে connect করতে হয় (ব্যবহারকারী নিজে অনুমতি দেন)।
import {LLM_PROXY,APP_KEY} from './ai.js';

export const POPULAR_TOOLKITS=[
  {slug:'gmail',name:'Gmail',emoji:'📧',desc:'ইমেইল পড়া, খোঁজা, পাঠানো'},
  {slug:'googledrive',name:'Google Drive',emoji:'📁',desc:'ফাইল খোঁজা, পড়া, আপলোড'},
  {slug:'googlesheets',name:'Google Sheets',emoji:'📊',desc:'স্প্রেডশিট পড়া ও লেখা'},
  {slug:'googlecalendar',name:'Google Calendar',emoji:'📅',desc:'ইভেন্ট দেখা ও তৈরি'},
  {slug:'googledocs',name:'Google Docs',emoji:'📄',desc:'ডকুমেন্ট পড়া ও লেখা'},
  {slug:'slack',name:'Slack',emoji:'💬',desc:'মেসেজ পড়া ও পাঠানো'},
  {slug:'notion',name:'Notion',emoji:'📓',desc:'পেজ ও ডাটাবেস'},
  {slug:'github',name:'GitHub',emoji:'🐙',desc:'repo, issue, PR'},
  {slug:'youtube',name:'YouTube',emoji:'▶️',desc:'ভিডিও খোঁজা ও তথ্য'},
  {slug:'telegram',name:'Telegram',emoji:'✈️',desc:'মেসেজ পাঠানো'},
  {slug:'whatsapp',name:'WhatsApp',emoji:'🟢',desc:'মেসেজ পাঠানো'},
  {slug:'facebook',name:'Facebook',emoji:'🔵',desc:'পেজ ও পোস্ট'},
  {slug:'instagram',name:'Instagram',emoji:'📸',desc:'পোস্ট ও মিডিয়া'},
  {slug:'twitter',name:'X (Twitter)',emoji:'🐦',desc:'পোস্ট ও খোঁজা'},
  {slug:'linkedin',name:'LinkedIn',emoji:'💼',desc:'প্রোফাইল ও পোস্ট'},
  {slug:'trello',name:'Trello',emoji:'🗂',desc:'বোর্ড ও কার্ড'},
  {slug:'airtable',name:'Airtable',emoji:'🗃',desc:'ডাটাবেস টেবিল'},
  {slug:'hubspot',name:'HubSpot',emoji:'🧲',desc:'CRM ও কন্টাক্ট'},
  {slug:'shopify',name:'Shopify',emoji:'🛍',desc:'দোকান ও অর্ডার'},
  {slug:'stripe',name:'Stripe',emoji:'💳',desc:'পেমেন্ট তথ্য'},
  {slug:'discord',name:'Discord',emoji:'🎮',desc:'সার্ভার ও মেসেজ'},
  {slug:'zoom',name:'Zoom',emoji:'🎥',desc:'মিটিং তৈরি'},
  {slug:'dropbox',name:'Dropbox',emoji:'📦',desc:'ফাইল সংরক্ষণ'},
  {slug:'outlook',name:'Outlook',emoji:'📨',desc:'ইমেইল ও ক্যালেন্ডার'},
];

export const DANGEROUS_RE=/(^|_)(SEND|DELETE|REMOVE|DESTROY|PAY|TRANSFER|REFUND|PURCHASE|UPLOAD|POST|PUBLISH|CREATE_POST|CREATE_MESSAGE|SEND_MESSAGE|SEND_EMAIL|UPDATE|EDIT|PATCH|CANCEL|REVOKE|UNSUBSCRIBE)(_|$)/i;
export const isDangerousTool=slug=>DANGEROUS_RE.test(String(slug||''));

async function call(path,{method='GET',body}={}){
  const r=await fetch(LLM_PROXY+'/composio'+path,{method,
    headers:{authorization:`Bearer ${APP_KEY}`,'content-type':'application/json'},
    body:body?JSON.stringify(body):undefined});
  const b=await r.json().catch(()=>({}));
  if(r.status===428||b.needsConfirm)return b; // safety confirm flow
  if(!r.ok)throw new Error(b?.error||('HTTP '+r.status));
  return b;
}
export const composioStatus=()=>call('/status');
export const listToolkits=(search='',limit=60)=>
  call('/toolkits?limit='+limit+(search?'&search='+encodeURIComponent(search):''));
export const listConnections=()=>call('/connections');
export const connectToolkit=toolkit=>call('/connect',{method:'POST',body:{toolkit}});
export const searchTools=({toolkit='',query='',limit=30}={})=>{
  const q=new URLSearchParams({limit:String(limit)});
  if(toolkit)q.set('toolkit',toolkit);
  if(query)q.set('query',query);
  return call('/tools?'+q);
};
export const executeTool=({tool_slug,arguments:args={},confirm=false,connected_account_id}) =>
  call('/execute',{method:'POST',
    body:{tool_slug,arguments:args,confirm,connected_account_id}});
