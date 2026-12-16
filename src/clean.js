// Clean user-facing text (v4.4): the user must NEVER see technical
// codes (429/HTTP/...), "ব্যস্ত" spam, character counts, raw repeated
// URLs or model ids in chat/link answers. Everything shown to the user
// passes through here — including old saved chats at render time.
export const WAIT_LABEL='⏳ একটু অপেক্ষা করুন, কাজ চলছে…';
export const YOUTUBE_HINT='এই ধরনের ভিডিও বানাতে চাইলে বলুন: ২ মিনিটের ভিডিও বানাও';

// A bare number (500 টাকা, 404 পৃষ্ঠা) is NOT a code — only code-shaped
// contexts count: HTTP 429, (429), কোড 429, 429 উত্তর, Error 153...
const CODE_RE=/(?:HTTP|error|status|কোড|code)\s*[:#]?\s*(?:400|401|402|403|404|409|410|422|428|429|500|502|503|504)\b|\((?:400|401|402|403|404|409|410|422|428|429|500|502|503|504)\)|\b(?:400|401|402|403|404|409|410|422|428|429|500|502|503|504)\s*(?:উত্তর|error)/i;
const TECH_LINE_RE=new RegExp([
  'HTTP\\s*\\d{3}', CODE_RE.source,
  'সাইটটা[^\\n]*উত্তর দিয়েছে', 'পুরোটা পড়া নাও যেতে পারে',
  '\\d[\\d,]*\\s*অক্ষর', 'transcript', 'oEmbed', 'noembed',
  'allorigins', 'r\\.jina', 'বিকল্প পাঠক', 'সার্ভার HTTP',
  'rate.?limit', 'FREE_LIMIT', 'PROMOTION_MODEL_LIMIT',
  'Failed to fetch', 'NetworkError', 'AbortError',
  'সব ফ্রি AI[^\\n]*ব্যস্ত', 'AI[^\\n]*ব্যস্ত', 'ব্যস্ত থাকায়',
  'লিমিটে', 'লিমিট শেষ', 'এরর-ছবি', 'Error\\s*\\d+',
  '^\\s*(?:400|401|402|403|404|409|410|422|428|429|500|502|503|504)\\s*$',
].join('|'),'i');
export const isTechnicalText=t=>TECH_LINE_RE.test(String(t||''));

// Remove raw URLs (the মূল লিংক button carries the link; repeating the
// long URL in the answer is noise). Markdown links keep their label.
export function stripRawUrls(text){
  return String(text||'')
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)\s]+\)/g,'$1')
    .replace(/https?:\/\/[^\s<>"'()\[\]{}]+/gi,'')
    .replace(/\bwww\.[^\s<>"'()\[\]{}]+/gi,'')
    .replace(/[ \t]{2,}/g,' ')
    .replace(/[ \t]+\n/g,'\n')
    .replace(/\n{3,}/g,'\n\n')
    .trim();
}
// Drop whole technical lines, strip URLs, collapse blank lines.
export function cleanTechnicalText(text){
  const lines=String(text||'').split('\n')
    .filter(l=>!TECH_LINE_RE.test(l));
  return stripRawUrls(lines.join('\n'))
    .replace(/^[•·\-–—\s]+$/gm,'')
    .replace(/\n{3,}/g,'\n\n').trim();
}
// Link answer: clean Bengali summary only — no URL echo, no codes,
// no "🌐 ওয়েবপেজ • <url> • N অক্ষর" header lines.
export function cleanLinkAnswer(text){
  let t=cleanTechnicalText(text);
  t=t.split('\n').filter(l=>
    !/^(🌐|▶️|📘|🎵|📸|🖼|🎬|🎙|📄|📝|🔗|ℹ️)\s*(ওয়েবপেজ|YouTube ভিডিও|Facebook লিংক|TikTok ভিডিও|Instagram লিংক|ছবির লিংক|ভিডিওর লিংক|অডিওর লিংক|PDF লিংক|লেখার লিংক|ডাটা লিংক|লিংক)\b/.test(l.trim())
  ).join('\n').replace(/\n{3,}/g,'\n\n').trim();
  return t;
}
export function withYoutubeHint(text){
  const t=String(text||'').trim();
  if(t.includes('২ মিনিটের ভিডিও বানাও'))return t;
  return (t?t+'\n\n':'')+YOUTUBE_HINT;
}
// Server/internal notes: keep only plain, useful Bengali (e.g. login
// wall, scanned PDF). Anything with a code/count/URL disappears.
export function cleanLinkNote(note){
  const n=String(note||'').trim();
  if(!n||isTechnicalText(n)||/https?:\/\//i.test(n))return '';
  if(/লগইন/.test(n))return 'লগইন ছাড়া ভেতরের সবটা দেখা যায় না — প্রকাশ্য অংশটুকু থেকে বলা হয়েছে।';
  return cleanTechnicalText(n);
}
const KIND_BN={webpage:'🌐 ওয়েবপেজ',youtube:'▶️ YouTube ভিডিও',
  facebook:'📘 Facebook ভিডিও',tiktok:'🎵 TikTok ভিডিও',
  instagram:'📸 Instagram পোস্ট',image:'🖼 ছবি',video:'🎬 ভিডিও',
  audio:'🎙 অডিও',pdf:'📄 PDF',text:'📝 লেখা',json:'📝 লেখা',other:'🔗 লিংক'};
// Card/agent summary: kind + title (+ channel) only. Never the raw URL,
// never a character count, never a status code. Old saved summaries
// (with url/count) are rebuilt from kind/title/author instead.
export function cleanLinkSummary(link){
  if(!link)return '';
  const kind=KIND_BN[link.kind]||KIND_BN.other;
  const title=cleanTechnicalText(link.title||'');
  const author=cleanTechnicalText(link.author||'');
  const bits=[kind];
  if(title)bits.push(title);
  if(author&&author!==title)bits.push(author);
  if(bits.length===1){
    const old=cleanTechnicalText(link.summary||'');
    // keep an old summary only if it is plain words (no url/count/code
    // survived cleaning) and not just the kind label repeated
    if(old&&old!==kind&&old.length>kind.length+2)return old;
  }
  return bits.join(' • ');
}
// Model/provider ids are technical — show a plain label instead.
export function cleanByLabel(by){
  const b=String(by||'').trim();
  if(!b)return 'AI সহায়ক';
  if(/@cf\/|\(সার্ভার\)|llama|qwen|nemotron|gpt-oss|gemma|deepseek|mistral|glm|flint|solar|kilo|ovh|pollinations|openrouter/i.test(b))
    return 'AI সহায়ক';
  return b.replace(/\s*\(ক্যাশ\)\s*/g,'').trim()||'AI সহায়ক';
}
// One friendly Bengali error for anything that reaches the user.
// Raw messages with codes/URLs/stacks never pass through.
export function friendlyErrorBn(e){
  const m=String(e?.message||e||'');
  if(/timeout|timed out|AbortError|সময় শেষ|দেরি হচ্ছে/i.test(m))
    return 'সময় বেশি লাগছে — ইন্টারনেট ধীর হতে পারে। আপনার লেখা সেভ আছে।';
  if(/Failed to fetch|NetworkError|network|ইন্টারনেট|সংযোগ/i.test(m))
    return 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না। নেট চালু হলেই আবার বলুন, আপনার লেখা সেভ আছে।';
  if(e?.allBusy||e?.status===429||e?.status===402||CODE_RE.test(m)||/ব্যস্ত|লিমিট|busy|rate/i.test(m))
    return 'এখন উত্তর দেওয়া যাচ্ছে না। আপনার লেখা সেভ আছে — একটু পরে আবার বললেই উত্তর দেব।';
  if(/HTTP|সার্ভার|server/i.test(m))
    return 'এখন কাজটা করা যাচ্ছে না। আপনার লেখা সেভ আছে।';
  const clean=cleanTechnicalText(m);
  if(clean&&clean.length<=220&&/[\u0980-\u09FF]/.test(clean))return clean;
  return 'কিছু একটা ভুল হয়েছে। আপনার লেখা সেভ আছে।';
}
