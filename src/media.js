export const imageUrl=p=>`https://image.pollinations.ai/prompt/${encodeURIComponent(p)}?width=1024&height=768&nologo=true`;
export const isImageRequest=q=>/(ছবি|image).*(বানাও|তৈরি|দাও|আঁকো|generate)/i.test(q);
export const extractMedia=s=>(String(s||'').match(/https?:\/\/[^\s)"'<>]+/g)||[]).map(url=>{const y=url.match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/);
 if(y)return{type:'youtube',url,id:y[1],embed:'https://www.youtube.com/embed/'+y[1]};
 const type=/\.(png|jpe?g|gif|webp)|image\.pollinations/i.test(url)?'image':/\.(mp4|webm)/i.test(url)?'video':/\.(mp3|wav|ogg)/i.test(url)?'audio':null;return type&&{type,url}}).filter(Boolean);
