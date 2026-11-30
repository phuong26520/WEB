const {test}=require('node:test');
const assert=require('node:assert/strict');
const {runtimeConfig,LOCAL_DEMO_ROOT}=require('./runtime-config');
test('Exact demo folder allows localhost and Android over LAN',()=>{
 for(const root of [LOCAL_DEMO_ROOT,LOCAL_DEMO_ROOT+'\\',LOCAL_DEMO_ROOT.toLowerCase(),LOCAL_DEMO_ROOT.replaceAll('\\','/')] ){
 const config=runtimeConfig(root);assert.equal(config.isLocalDemo,true);assert.equal(config.host,'0.0.0.0');assert.equal(config.publicOrigin,'http://localhost:3000');assert.equal(config.secureCookies,false);
 }
});
test('VPS and other folders use domain behind a loopback proxy',()=>{
 for(const root of ['/root/henkeo','/var/www/henkeo',LOCAL_DEMO_ROOT+'-copy',LOCAL_DEMO_ROOT+'\\nested']){
 const config=runtimeConfig(root);assert.equal(config.isLocalDemo,false);assert.equal(config.host,'127.0.0.1');assert.equal(config.publicOrigin,'https://henkeo.net');assert.equal(config.secureCookies,true);
 }
});
