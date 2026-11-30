'use strict';
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
const filename=path.join(__dirname,'data','hen-keo.sqlite');
console.log('Code directory:',__dirname);console.log('Database:',filename);
if(!fs.existsSync(filename)){console.error('Database does not exist. No new database was created.');process.exitCode=1}else{
 const db=new DatabaseSync(filename,{readOnly:true});
 try{console.log('Integrity:',db.prepare('PRAGMA integrity_check').get());for(const table of ['users','events','foods'])console.log(table+':',db.prepare('SELECT COUNT(*) AS count FROM '+table).get().count);console.log('Initial seed:',db.prepare("SELECT * FROM app_meta WHERE key='initial_seed'").get()||null);console.log('Database files:',fs.readdirSync(path.dirname(filename)).filter(n=>n.startsWith('hen-keo.sqlite')).map(n=>({file:n,bytes:fs.statSync(path.join(path.dirname(filename),n)).size})));}finally{db.close()}
}
