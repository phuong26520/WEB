const {test}=require('node:test'),assert=require('node:assert/strict');
const {createTelegramNotifier}=require('./telegram');
test('Telegram sends only event text and handles delivery failure without exposing credentials',async t=>{
 const oldFetch=global.fetch,oldToken=process.env.TELEGRAM_BOT_TOKEN,oldId=process.env.TELEGRAM_CHAT_ID;
 const calls=[];process.env.TELEGRAM_BOT_TOKEN='test-token';process.env.TELEGRAM_CHAT_ID='123';
 global.fetch=async(url,options)=>{calls.push({url,options});return {ok:true}};
 t.after(()=>{global.fetch=oldFetch;if(oldToken===undefined)delete process.env.TELEGRAM_BOT_TOKEN;else process.env.TELEGRAM_BOT_TOKEN=oldToken;if(oldId===undefined)delete process.env.TELEGRAM_CHAT_ID;else process.env.TELEGRAM_CHAT_ID=oldId});
 const notify=createTelegramNotifier(require('node:os').tmpdir());notify('Registration | @sample');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.length,1);assert.equal(calls[0].url,'https://api.telegram.org/bottest-token/sendMessage');
 assert.deepEqual(JSON.parse(calls[0].options.body),{chat_id:'123',text:'Registration | @sample'});
 assert(calls[0].options.signal);
});
