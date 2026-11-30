'use strict';
const fs=require('node:fs'),path=require('node:path');
function createTelegramNotifier(root){
 let file={};const filename=path.join(root,'.local','telegram.json');
 try{file=JSON.parse(fs.readFileSync(filename,'utf8').replace(/^\uFEFF/,''))}catch(error){if(error.code!=='ENOENT')console.error('Telegram configuration could not be loaded')}
 const token=process.env.TELEGRAM_BOT_TOKEN||file.botToken,chatId=process.env.TELEGRAM_CHAT_ID||file.chatId;
 return function notifyTelegram(message){
 if(!token||!chatId)return;
 fetch('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:chatId,text:message}),signal:AbortSignal.timeout(5000)})
 .then(response=>{if(!response.ok)console.error('Telegram delivery failed:',response.status)}).catch(()=>console.error('Telegram delivery unavailable'));
 };
}
module.exports={createTelegramNotifier};
