'use strict';
const path=require('node:path');
const LOCAL_DEMO_ROOT='C:\\Users\\Public\\Downloads\\testcode\\WEB_SET_KEO';
const DOMAIN='henkeo.net';
function runtimeConfig(root=__dirname){
 const normalize=value=>path.win32.normalize(value).replace(/[\\/]+$/,'').toLowerCase();
 const isLocalDemo=normalize(root)===normalize(LOCAL_DEMO_ROOT);
 return {isLocalDemo,domain:DOMAIN,port:3000,host:isLocalDemo?'0.0.0.0':'127.0.0.1',publicOrigin:isLocalDemo?'http://localhost:3000':'https://'+DOMAIN,secureCookies:!isLocalDemo};
}
module.exports={runtimeConfig,LOCAL_DEMO_ROOT,DOMAIN};
