const E=(id,emoji,name_bn,category,keywords,modelPref='general')=>({id,emoji,name_bn,name_en:id,category,keywords,modelPref,system:`তুমি একজন ${name_bn}। বাংলায় সংক্ষেপে ও সঠিক উত্তর দাও।`});
export const EXPERTS=[E('general','🤖','সাধারণ সহকারী','সাধারণ',''),E('video','🎬','ভিডিও ও কার্টুন বিশেষজ্ঞ','ভিডিও','ভিডিও কার্টুন video'),E('story','✍️','গল্প লেখক','লেখা','গল্প স্ক্রিপ্ট story'),E('code','💻','প্রোগ্রামার','প্রযুক্তি','কোড অ্যাপ code github','coding'),E('business','📈','ব্যবসা পরামর্শক','ব্যবসা','ব্যবসা বিক্রি মার্কেটিং'),E('teacher','📚','শিক্ষক','শিক্ষা','পড়া অঙ্ক শেখাও','reasoning'),E('health','🩺','স্বাস্থ্য তথ্য সহায়ক','স্বাস্থ্য','স্বাস্থ্য রোগ')];
export const CATEGORIES=EXPERTS.map(e=>({name:e.category,emoji:e.emoji,count:1}));
const score=(e,q)=>e.keywords.split(' ').filter(k=>k&&q.toLowerCase().includes(k)).length;
export const pickTeam=(q,n=3)=>[...EXPERTS].sort((a,b)=>score(b,q)-score(a,q)).slice(0,n);
export const pickExpert=q=>pickTeam(String(q),1)[0];
export const MODEL_PREFS={general:['auto'],coding:['auto'],reasoning:['auto']};
