const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {createBackend,AREAS}=require('./backend');
test('Restart keeps original user and admin tokens, scopes and expiry without extending revoked sessions',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'henkeo-sessions-'));
 let backend=createBackend(root);
 const server=http.createServer(async(req,res)=>{if(!await backend.handle(req,res)){res.writeHead(404);res.end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));backend.close();fs.rmSync(root,{recursive:true,force:true})});
 async function req(url,data,cookie){
 const response=await fetch('http://127.0.0.1:'+server.address().port+url,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:data?JSON.stringify(data):undefined});
 return {status:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0],setCookie:response.headers.get('set-cookie')};
 }
 const account={acceptTerms:true,username:'owner',password:'password',name:'Owner',age:20,gender:'Nam',area:AREAS[0]};
 const owner=await req('/api/register',account);
 backend.db.prepare("UPDATE users SET role='admin' WHERE id=?").run(owner.body.user.id);
 const admin=await req('/api/admin/login',{acceptTerms:true,username:'owner',password:'password'});
 const member=await req('/api/register',{...account,acceptTerms:true,username:'member'});
 const temporary=await req('/api/login',{acceptTerms:true,username:'member',password:'password',remember:false});
 assert.match(member.setCookie,/Max-Age=2592000/);assert(!temporary.setCookie.includes('Max-Age'));
 const before=backend.db.prepare('SELECT * FROM sessions ORDER BY token_hash').all();
 for(let i=0;i<3;i++){
 backend.close();backend=createBackend(root);
 assert.deepEqual(backend.db.prepare('SELECT * FROM sessions ORDER BY token_hash').all(),before);
 assert.equal((await req('/api/state',undefined,owner.cookie)).body.user.id,owner.body.user.id);
 assert.equal((await req('/api/state',undefined,member.cookie)).body.user.id,member.body.user.id);
 assert.equal((await req('/api/state',undefined,temporary.cookie)).body.user.id,member.body.user.id);
 assert.equal((await req('/api/admin/state',undefined,admin.cookie)).body.user.id,owner.body.user.id);
 const both=member.cookie+'; '+admin.cookie;
 assert.equal((await req('/api/state',undefined,both)).body.user.id,member.body.user.id);
 assert.equal((await req('/api/admin/state',undefined,both)).body.user.id,owner.body.user.id);
 assert.equal((await req('/api/admin/state',undefined,owner.cookie)).body.user,null);
 assert.equal((await req('/api/state',undefined,admin.cookie)).body.user,null);
 }
 await req('/api/admin/logout',{},admin.cookie);
 backend.close();backend=createBackend(root);
 assert.equal((await req('/api/admin/state',undefined,admin.cookie)).body.user,null);
 assert.equal((await req('/api/state',undefined,owner.cookie)).body.user.id,owner.body.user.id);
 backend.db.prepare('UPDATE sessions SET expires_at=0 WHERE user_id=?').run(member.body.user.id);
 backend.close();backend=createBackend(root);
 assert.equal((await req('/api/state',undefined,member.cookie)).body.user,null);
 assert.equal((await req('/api/state',undefined,temporary.cookie)).body.user,null);
 await req('/api/logout',{},owner.cookie);
 backend.close();backend=createBackend(root);
 assert.equal((await req('/api/state',undefined,owner.cookie)).body.user,null);
});
