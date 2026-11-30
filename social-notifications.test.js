const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {createBackend,AREAS}=require('./backend');
test('Reactions notify anonymously; late members see history; group reminders are hourly and unread only',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'hk-social-')),backend=createBackend(root);
 const server=http.createServer((req,res)=>backend.handle(req,res));await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>server.close(r));backend.close();fs.rmSync(root,{recursive:true,force:true})});
 async function req(route,method='GET',body,cookie){const r=await fetch('http://127.0.0.1:'+server.address().port+route,{method,headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
 const account={acceptTerms:true,username:'owner',password:'password',name:'Owner',age:20,gender:'Nam',area:AREAS[0]};
 const a=await req('/api/register','POST',account),b=await req('/api/register','POST',{...account,acceptTerms:true,username:'member'}),c=await req('/api/register','POST',{...account,acceptTerms:true,username:'late'});
 const event=(await req('/api/events','POST',{title:'Group title',category:'Chơi game',area:AREAS[0],location:'Campus',date:new Date(Date.now()+86400000).toISOString(),price:0,capacity:5},a.cookie)).body.id;
 const room=(await req('/api/chats','POST',{eventId:event},a.cookie)).body.id;
 async function approve(user){await req('/api/events/'+event+'/join','PUT',{active:true},user.cookie);assert.equal((await req('/api/events/'+event+'/requests/'+user.body.user.id,'PUT',{action:'approve'},a.cookie)).status,200)}
 await approve(b);
 let rooms=(await req('/api/chats','GET',null,b.cookie)).body.items;assert.equal(rooms.find(r=>r.id===room).unread,1);
 await req('/api/chats/'+room+'/read','PUT',{lastId:0},b.cookie);
 assert.equal((await req('/api/chats','GET',null,b.cookie)).body.items.find(r=>r.id===room).unread,0);
 for(let i=0;i<105;i++)backend.db.prepare('INSERT INTO chat_messages(room_id,user_id,body,created_at) VALUES(?,?,?,?)').run(room,a.body.user.id,'Old '+i,Date.now());
 await approve(c);
 assert.equal((await req('/api/chats','GET',null,c.cookie)).body.items.find(r=>r.id===room).unread,105);
 let messages=(await req('/api/chats/'+room+'/messages','GET',null,c.cookie)).body.items;assert.equal(messages.length,100);
 const old=(await req('/api/chats/'+room+'/messages?before='+messages[0].id,'GET',null,c.cookie)).body.items;assert.equal(old.length,5);assert.equal(old[0].body,'Old 0');
 const reminders=()=>req('/api/chats/reminders','POST',{},c.cookie);
 assert.equal((await reminders()).body.items.length,0);
 backend.db.prepare('UPDATE chat_reminders SET pending_since=?').run(Date.now()-3600001);
 assert.equal((await reminders()).body.items.length,1);assert.equal((await reminders()).body.items.length,0);
 backend.db.prepare('UPDATE chat_reminders SET pending_since=?,last_sent_at=?').run(Date.now()-3600001,Date.now()-3600001);
 assert.equal((await reminders()).body.items.length,0);
 backend.db.prepare('INSERT INTO chat_messages(room_id,user_id,body,created_at) VALUES(?,?,?,?)').run(room,a.body.user.id,'New',Date.now());
 assert.equal((await reminders()).body.items.length,1);
 await req('/api/chats/'+room+'/read','PUT',{lastId:999999},c.cookie);
 backend.db.prepare('UPDATE chat_reminders SET pending_since=?,last_sent_at=?').run(Date.now()-3600001,Date.now()-3600001);
 assert.equal((await reminders()).body.items.length,0);
 const visitor='12345678-1234-1234-1234-123456789abc';
 await req('/api/events/'+event+'/heart','PUT',{visitor,active:true});await req('/api/events/'+event+'/heart','PUT',{visitor,active:true});
 await req('/api/events/'+event+'/save','PUT',{active:true},b.cookie);await req('/api/events/'+event+'/save','PUT',{active:true},b.cookie);
 const food=(await req('/api/foods','POST',{title:'Lunch',category:'Đồ ăn',area:AREAS[0],images:[]},a.cookie)).body.id;
 await req('/api/foods/'+food+'/heart','PUT',{visitor,active:true});
 const notices=(await req('/api/notifications','GET',null,a.cookie)).body.items;
 assert.equal(notices.filter(n=>n.kind==='post_liked'&&n.eventId===event).length,1);
 assert.equal(notices.filter(n=>n.kind==='post_saved').length,1);
 assert.equal(notices.filter(n=>n.kind==='post_liked'&&n.foodId===food).length,1);
 for(const n of notices.filter(n=>n.kind==='post_liked'||n.kind==='post_saved')){assert.equal(n.readAt,null);assert(n.message.startsWith('Bài đăng '));assert(!n.message.includes('member'))}
 const reaction=backend.db.prepare("SELECT actor_id FROM notifications WHERE kind='post_saved'").get();assert.equal(reaction.actor_id,null);
});
