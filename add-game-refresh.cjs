const fs=require('fs');function edit(f,fn){fs.writeFileSync(f,fn(fs.readFileSync(f,'utf8')))}
for(const f of ['app.js','index.html'])edit(f,s=>s.replaceAll("'Thể thao','Nhậu'","'Thể thao','Chơi game','Nhậu'").replace('<option>Thể thao</option><option>Nhậu</option>','<option>Thể thao</option><option>Chơi game</option><option>Nhậu</option>'));
edit('backend.js',s=>s.replaceAll("'Thể thao','Nhậu'","'Thể thao','Chơi game','Nhậu'").replace("'Nhậu':'photo-1528605248644-14dd04022da1'","'Chơi game':'photo-1542751371-adc38448a05e','Nhậu':'photo-1528605248644-14dd04022da1'"));
edit('storage.js',s=>{
s=s.replace("'Thể thao':photos.walk,'Nhậu'","'Thể thao':photos.walk,'Chơi game':'photo-1542751371-adc38448a05e','Nhậu'");
s=s.replace("let serverUser=null,","let stateRequest=0;\nlet serverUser=null,");
s=s.replace("async function refreshServer(){const state=await api('/api/state');", "async function refreshServer({background=false}={}){const request=++stateRequest;const state=await api('/api/state');if(request!==stateRequest)return;const before={events:JSON.stringify(events),foods:JSON.stringify(foods),requests:JSON.stringify(serverRequests),saved:JSON.stringify(saved),joined:JSON.stringify(joined),notices:JSON.stringify(serverNotices),user:serverUser?.id};");
s=s.replace("serverReady=true;render()}","serverReady=true;if(background)patchLiveSections(before);else render()}");
s=s.replace(/^setInterval\(\(\)=>\{if\(serverUser&&location.hash==='#mine'[^\n]+\n/m,'');
s=s.replace(/^setInterval\(\(\)=>\{if\(serverUser&&!document.hidden&&!safetyDialog.open\)[^\n]+\n/m,'');
s=s.replace("window.addEventListener('focus',()=>{if(serverUser)pollNotifications().catch(()=>{})});",'');
s=s.replace("window.addEventListener('hashchange',()=>{if(serverReady)refreshServer().catch(()=>{})});","window.addEventListener('hashchange',()=>{if(serverReady)refreshServer({background:true}).catch(()=>{})});");
s=s.replace('${requestBadge(event)}<p class="detail-description">','<div id="event-detail-status">${requestBadge(event)}</div><p class="detail-description">');
s=s.replace('<p>${money(event.price)} / người · ${event.count}/${event.capacity} người đã xác nhận</p>','<p id="event-detail-count">${money(event.price)} / người · ${event.count}/${event.capacity} người đã xác nhận</p>');
return s;
});
