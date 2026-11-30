const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {createBackend,AREAS}=require('./backend');
test('Image cache supports validators, HEAD, downloads, restart and new avatar URLs',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'henkeo-cache-'));let backend=createBackend(root);
 const server=http.createServer(async(req,res)=>{if(!await backend.handle(req,res)){res.writeHead(404);res.end()}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));backend.close();fs.rmSync(root,{recursive:true,force:true})});
 const base='http://127.0.0.1:'+server.address().port;
 const reg=await fetch(base+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acceptTerms:true,username:'images',password:'password',name:'Images',age:20,gender:'Nam',area:AREAS[0]})});
 const cookie=reg.headers.get('set-cookie').split(';')[0];await reg.json();
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aPI8AAAAASUVORK5CYII=','base64');
 async function upload(){const r=await fetch(base+'/api/uploads',{method:'POST',headers:{cookie,'Content-Type':'image/png'},body:bytes});assert.equal(r.status,201);return (await r.json()).url}
 const url=await upload();
 let response=await fetch(base+url);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'public, max-age=2592000, immutable');
 const etag=response.headers.get('etag');assert(etag);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
 response=await fetch(base+url,{headers:{'If-None-Match':'W/'+etag}});assert.equal(response.status,304);assert.equal((await response.arrayBuffer()).byteLength,0);
 response=await fetch(base+url,{method:'HEAD'});assert.equal(response.status,200);assert.equal(Number(response.headers.get('content-length')),bytes.length);assert.equal((await response.arrayBuffer()).byteLength,0);
 response=await fetch(base+url,{headers:{'If-None-Match':'"different"'}});assert.equal(response.status,200);await response.arrayBuffer();
 backend.close();backend=createBackend(root);
 response=await fetch(base+url,{headers:{'If-None-Match':etag}});assert.equal(response.status,304);
 response=await fetch(base+url+'?download=1',{headers:{'If-None-Match':etag}});assert.equal(response.status,200);assert.match(response.headers.get('content-disposition'),/^attachment/);assert.equal(response.headers.get('cache-control'),'private, no-store');await response.arrayBuffer();
 const newUrl=await upload();assert.notEqual(newUrl,url);
 response=await fetch(base+newUrl,{headers:{'If-None-Match':etag}});assert.equal(response.status,200);assert.notEqual(response.headers.get('etag'),etag);await response.arrayBuffer();
 response=await fetch(base+'/api/state',{headers:{cookie}});assert.equal(response.headers.get('cache-control'),'no-store');await response.json();
 response=await fetch(base+'/uploads/00000000-0000-0000-0000-000000000000.png');assert.equal(response.status,404);await response.json();
});
