const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {createBackend,AREAS}=require('./backend');
async function fixture(t,options={}){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'hen-keo-recovery-'));
 let backend=createBackend(root,options);
 const server=http.createServer(async(req,res)=>{if(!await backend.handle(req,res)){res.writeHead(404);res.end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));backend.close();fs.rmSync(root,{recursive:true,force:true})});
 return {get backend(){return backend},restart(){backend.close();backend=createBackend(root,options)},async request(url,data,cookie,method=data?'POST':'GET'){
 const res=await fetch('http://127.0.0.1:'+server.address().port+url,{method,headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:data?JSON.stringify(data):undefined});
 return {status:res.status,body:await res.json(),setCookie:res.headers.get('set-cookie'),cookie:res.headers.get('set-cookie')?.split(';')[0]};
 }};
}
const account={acceptTerms:true,username:'sample',password:'old-password',name:'Sample',age:20,gender:'Nam',area:AREAS[0]};
test('Optional email persists, stays private, and never migrates over username on restart',async t=>{
 const f=await fixture(t);
 let r=await f.request('/api/register',account);assert.equal(r.status,200);assert.equal(r.body.user.email,'');
 assert.equal((await f.request('/api/password-recovery/check',{acceptTerms:true,username:'sample',email:''})).status,400);
 assert.equal((await f.request('/api/register',{...account,acceptTerms:true,username:'invalid',email:'bad-email'})).status,400);
 const cookie=r.cookie;
 r=await f.request('/api/profile',{...account,email:' Sample@Gmail.com '},cookie,'PUT');assert.equal(r.status,200);assert.equal(r.body.user.email,'sample@gmail.com');
 f.restart();
 r=await f.request('/api/login',{acceptTerms:true,username:'sample',password:'old-password'});assert.equal(r.status,200);assert.equal(r.body.user.email,'sample@gmail.com');
 assert.equal((await f.request('/api/state')).body.user,null);
 assert(!JSON.stringify((await f.request('/api/state')).body).includes('sample@gmail.com'));
 r=await f.request('/api/profile',account,cookie,'PUT');assert.equal(r.body.user.email,'sample@gmail.com');
});
test('Recovery rejects mismatches, expiry, email changes and replay; success revokes sessions',async t=>{
 const f=await fixture(t),reg=await f.request('/api/register',{...account,email:'sample@gmail.com'});
 const check=email=>f.request('/api/password-recovery/check',{acceptTerms:true,username:'sample',email});
 const reset=(token,confirmPassword='new-password')=>f.request('/api/password-recovery/reset',{token,password:'new-password',confirmPassword});
 assert.equal((await check('other@gmail.com')).status,400);
 assert.equal((await reset('invalid')).status,400);
 let token=(await check('sample@gmail.com')).body.token;assert(token);
 assert(!JSON.stringify(f.backend.db.prepare('SELECT * FROM password_resets').all()).includes(token));
 assert.equal((await reset(token,'different')).status,400);
 f.backend.db.prepare('UPDATE password_resets SET expires_at=0').run();assert.equal((await reset(token)).status,400);
 token=(await check('sample@gmail.com')).body.token;
 await f.request('/api/profile',{...account,email:'changed@gmail.com'},reg.cookie,'PUT');assert.equal((await reset(token)).status,400);
 token=(await check('changed@gmail.com')).body.token;f.restart();
 assert.equal((await reset(token)).status,200);assert.equal((await reset(token)).status,400);
 assert.equal((await f.request('/api/state',undefined,reg.cookie)).body.user,null);
 assert.equal((await f.request('/api/login',{acceptTerms:true,username:'sample',password:'old-password'})).status,401);
 assert.equal((await f.request('/api/login',{acceptTerms:true,username:'sample',password:'new-password'})).status,200);
 for(let i=0;i<10;i++)await check('wrong@gmail.com');
 assert.equal((await check('changed@gmail.com')).status,429);
});
test('No-price event, food and service persist separately from free posts',async t=>{
 const f=await fixture(t),reg=await f.request('/api/register',account),cookie=reg.cookie;
 const event={title:'No price',category:'Khác',area:AREAS[0],location:'Campus',date:new Date(Date.now()+86400000).toISOString(),capacity:4,noPrice:true};
 const created=await f.request('/api/events',event,cookie);assert.equal(created.status,201);
 const free=await f.request('/api/events',{...event,noPrice:false,price:0},cookie);assert.equal(free.status,201);
 for(const kind of ['food','service']){
 const r=await f.request('/api/foods',{title:kind,kind,category:kind==='food'?'Đồ ăn':'Khác',area:AREAS[0],noPrice:true,price:999,images:[]},cookie);
 assert.equal(r.status,201);
 }
 f.restart();const state=(await f.request('/api/state',undefined,cookie)).body;
 assert.equal(state.events.find(e=>e.id===created.body.id).price,null);
 assert.equal(state.events.find(e=>e.id===free.body.id).price,0);
 for(const kind of ['food','service'])assert.equal(state.foods.find(p=>p.title===kind).price,null);
});

test('HTTPS deployment sets Secure cookies on login and logout',async t=>{
 const f=await fixture(t,{secureCookies:true});
 const reg=await f.request('/api/register',account);assert.equal(reg.status,200);assert.match(reg.setCookie,/; Secure(?:;|$)/);
 const session=f.backend.db.prepare('SELECT COUNT(*) AS n FROM sessions').get();assert.equal(session.n,1);
 const response=await f.request('/api/logout',{},reg.cookie);
 assert.equal(response.status,200);assert.match(response.setCookie,/; Secure(?:;|$)/);
 assert.equal(f.backend.db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,0);
});

test('Registration requires explicit terms consent and records the policy version',async t=>{
 const f=await fixture(t);
 assert.equal((await f.request('/api/register',{...account,acceptTerms:false})).status,400);
 assert.equal((await f.request('/api/register',{...account,acceptTerms:'true'})).status,400);
 const missing={...account};delete missing.acceptTerms;
 assert.equal((await f.request('/api/register',missing)).status,400);
 const registered=await f.request('/api/register',{...account,acceptTerms:true});assert.equal(registered.status,200);
 const row=f.backend.db.prepare('SELECT terms_version,terms_accepted_at FROM users WHERE id=?').get(registered.body.user.id);
 assert.equal(row.terms_version,'2026-11-03.2');assert(row.terms_accepted_at>0);
 f.restart();assert.equal(f.backend.db.prepare('SELECT terms_version FROM users WHERE id=?').get(registered.body.user.id).terms_version,'2026-11-03.2');
});

test('Telegram consent is optional, revocable, audited, and gates actual event delivery',async t=>{
 const oldFetch=global.fetch,oldToken=process.env.TELEGRAM_BOT_TOKEN,oldId=process.env.TELEGRAM_CHAT_ID;
 const deliveries=[];process.env.TELEGRAM_BOT_TOKEN='test-token';process.env.TELEGRAM_CHAT_ID='123';
 global.fetch=(url,options)=>String(url).startsWith('https://api.telegram.org/')?(deliveries.push(JSON.parse(options.body)),Promise.resolve({ok:true})):oldFetch(url,options);
 t.after(()=>{global.fetch=oldFetch;if(oldToken===undefined)delete process.env.TELEGRAM_BOT_TOKEN;else process.env.TELEGRAM_BOT_TOKEN=oldToken;if(oldId===undefined)delete process.env.TELEGRAM_CHAT_ID;else process.env.TELEGRAM_CHAT_ID=oldId});
 const f=await fixture(t);
 const registered=await f.request('/api/register',{...account,acceptTerms:true});
 assert.equal(registered.status,200);assert.equal(registered.body.user.telegramConsent,false);assert.equal(deliveries.length,0);
 const event={title:'Privacy test event',category:AREAS[0]===undefined?'':undefined,area:AREAS[0],location:'Campus',date:new Date(Date.now()+86400000).toISOString(),capacity:3,price:0};
 event.category='Khác';
 assert.equal((await f.request('/api/events',event,registered.cookie)).status,201);assert.equal(deliveries.length,0);
 let result=await f.request('/api/profile',{...account,telegramConsent:true},registered.cookie,'PUT');
 assert.equal(result.status,200);assert.equal(result.body.user.telegramConsent,true);f.restart();
 assert.equal((await f.request('/api/login',{username:account.username,password:account.password})).status,200);
 assert.equal(deliveries.length,1);assert(!JSON.stringify(deliveries).includes(account.password));
 assert.equal((await f.request('/api/events',event,registered.cookie)).status,201);assert.equal(deliveries.length,2);
 result=await f.request('/api/profile',{...account,telegramConsent:false},registered.cookie,'PUT');assert.equal(result.status,200);
 assert.equal((await f.request('/api/events',event,registered.cookie)).status,201);assert.equal(deliveries.length,2);
 assert.equal((await f.request('/api/profile',{...account,telegramConsent:'true'},registered.cookie,'PUT')).status,400);
 const choices=f.backend.db.prepare("SELECT accepted,policy_version FROM privacy_choices WHERE user_id=? ORDER BY id").all(registered.body.user.id);
 assert.deepEqual(choices.map(r=>r.accepted),[0,1,0]);assert(choices.every(r=>r.policy_version==='2026-11-03.2'));
 const selected=await f.request('/api/register',{...account,username:'optionalyes',acceptTerms:true,telegramConsent:true});
 assert.equal(selected.body.user.telegramConsent,true);assert.equal(deliveries.length,3);
});
