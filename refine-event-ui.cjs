const fs=require('fs');function edit(file,fn){fs.writeFileSync(file,fn(fs.readFileSync(file,'utf8')))}
edit('index.html',s=>s.replace('placeholder="Ví dụ: 100 → 100.000đ" required aria-describedby="event-price-help"','placeholder="Ví dụ: 100000" required').replace('<span class="helper" id="event-price-help">Nhập 100 = 100.000đ. Nhập 0 nếu miễn phí.</span>','').replace('<input type="datetime-local" name="date" required>','<div class="date-input-row"><input type="datetime-local" name="date" required><button type="button" class="outline date-done" id="event-date-done">Xong</button></div>').replace('<label>Một lời rủ rê','<label>Ảnh kèo<input type="file" name="cover" id="event-cover" accept="image/jpeg,image/png,image/webp,image/gif"></label><div class="event-cover-preview"><img id="event-cover-preview" alt="Ảnh bìa kèo"><button type="button" class="outline" id="event-cover-remove" hidden>Bỏ ảnh đã chọn</button></div><label>Một lời rủ rê'));
edit('app.js',s=>s.replace('const photo=(id,w=800)=>`https://images.unsplash.com/${id}?w=${w}&auto=format&fit=crop&q=80`;','const photo=(id,w=800)=>typeof id===\'string\'&&/^\\/uploads\\/[a-f0-9-]+\\.(jpg|png|webp|gif)$/.test(id)?id:`https://images.unsplash.com/${id}?w=${w}&auto=format&fit=crop&q=80`;'));
edit('backend.js',s=>{
s=s.replace(" const run=(sql,...args)"," db.exec('CREATE TABLE IF NOT EXISTS event_images(event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,upload_id TEXT NOT NULL REFERENCES uploads(id))');\n const run=(sql,...args)");
s=s.replace("run('UPDATE events SET category=? WHERE category=?','Khác','Workshop');","run('UPDATE events SET category=? WHERE category=?','Khác','Workshop');run('UPDATE events SET image=? WHERE category=? AND image=?','photo-1528605248644-14dd04022da1','Nhậu','photo-1513558161293-cdaf765edfd7');");
s=s.replace("COALESCE(u.name,e.host) AS owner_name,(SELECT COUNT(*)", "COALESCE(u.name,e.host) AS owner_name,(SELECT '/uploads/'||p.filename FROM event_images ei JOIN uploads p ON p.id=ei.upload_id WHERE ei.event_id=e.id) AS cover_url,(SELECT COUNT(*)");
s=s.replace('description:e.description,image:e.image','description:e.description,image:e.cover_url||e.image');
s=s.replace("'Nhậu':'photo-1513558161293-cdaf765edfd7'","'Nhậu':'photo-1528605248644-14dd04022da1'");
const start=s.indexOf(" if(p==='/api/events'&&req.method==='POST')"),end=s.indexOf(' const review=',start);if(start<0||end<0)throw Error('Event route marker');let route=s.slice(start,end);
route=route.replace("run('INSERT INTO events VALUES", "const imageId=d.imageId===undefined||d.imageId===null?'':text(d.imageId,'ảnh kèo',100,true);transaction(()=>{if(imageId&&!get('SELECT id FROM uploads WHERE id=? AND user_id=?',imageId,u.id))fail('Ảnh kèo không thuộc tài khoản của bạn.');run('INSERT INTO events VALUES");
route=route.replace("image,Date.now());send(res,201,{id});", "image,Date.now());if(imageId)run('INSERT INTO event_images VALUES(?,?)',id,imageId)});send(res,201,{id});");s=s.slice(0,start)+route+s.slice(end);return s;
});
edit('storage.js',s=>{
s=s.replace("payload.price=parseEventPrice(payload.price);await api('/api/events'", "payload.price=parseEventPrice(payload.price);delete payload.cover;if(eventCoverFile)payload.imageId=(await uploadImage(eventCoverFile)).id;await api('/api/events'");
s=s.replace("'Người tạo sẽ duyệt đăng ký. Chỉ người đã được duyệt mới được tính vào số chỗ.'","''");
s=s.replace('<p class="safety-event">${esc(event.title)}</p>','<h3 class="safety-event">${esc(event.title)}</h3>');
s=s.replace('id="safety-continue" hidden>Đã đọc, tiếp tục đăng ký','id="safety-continue" disabled>Tiếp tục đăng ký');
s=s.replace("$('#safety-continue').hidden=false","$('#safety-continue').disabled=false");
s=s.replace('class="detail-photo" src="${photo(event.image)}"','class="detail-photo" data-cover-kind="${esc(event.category)}" src="${photo(event.image)}"');
return s;
});
