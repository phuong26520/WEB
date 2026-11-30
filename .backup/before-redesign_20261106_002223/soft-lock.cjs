const fs=require('fs');function edit(f,fn){fs.writeFileSync(f,fn(fs.readFileSync(f,'utf8')))}
edit('nearby.js',s=>s.replaceAll('Khu vực đã chọn:','Khu vực bạn ở:'));
edit('backend.js',s=>{
s=s.replace('role:u.role,name:u.name','role:u.role,locked:!!u.locked,name:u.name').replace('s.expires_at>? AND u.locked=0','s.expires_at>?');
s=s.replace(";if(u.locked)fail('Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.',403)",'');
s=s.replace(";if(d.locked)run('DELETE FROM sessions WHERE user_id=?',lock[1])",'');
s=s.replace("if(p==='/api/events'&&req.method==='POST'){const d=", "if(p==='/api/events'&&req.method==='POST'){if(u.locked)fail('Tài khoản đang bị hạn chế tạo kèo.',403);const d=");
s=s.replace("if(action[2]==='join'){if(e.user_id===u.id)","if(action[2]==='join'){if(d.active&&u.locked)fail('Tài khoản đang bị hạn chế đăng ký tham gia kèo.',403);if(e.user_id===u.id)");
const marker=" if(p==='/api/admin/posts'&&req.method==='GET')";
s=s.replace(marker,` const deleteUser=p.match(/^\\/api\\/admin\\/users\\/([^/]+)$/);if(deleteUser&&req.method==='DELETE'){const target=get('SELECT id,role FROM users WHERE id=?',deleteUser[1]);if(!target)fail('Không tìm thấy tài khoản.',404);if(target.role==='admin'||target.id===u.id)fail('Không thể xóa tài khoản quản trị bằng chức năng này.');const images=all('SELECT filename FROM uploads WHERE user_id=?',target.id);transaction(()=>{run('DELETE FROM events WHERE user_id=?',target.id);run('DELETE FROM foods WHERE user_id=?',target.id);run('DELETE FROM uploads WHERE user_id=?',target.id);run('DELETE FROM users WHERE id=?',target.id);run('INSERT INTO admin_audit(admin_id,action,target_id,created_at) VALUES(?,?,?,?)',u.id,'delete_user',target.id,Date.now())});for(const image of images)try{fs.unlinkSync(path.join(uploadDir,image.filename))}catch(e){if(e.code!=='ENOENT')console.error('Could not remove deleted account image')}send(res,200,{ok:true});return true}
`+marker);return s;
});
edit('admin.html',s=>s.replace('<h2>Xóa bài đăng?</h2>','<h2 id="admin-confirm-title">Xóa bài đăng?</h2>').replace('<p class="subtitle">Bài đăng và dữ liệu','<p class="subtitle" id="admin-delete-copy">Bài đăng và dữ liệu'));
edit('admin.js',s=>{
s=s.replace("r.locked?'Đã khóa':'Hoạt động'","r.locked?'Hạn chế tạo / tham gia kèo':'Hoạt động'");
s=s.replace("${r.locked?'Mở khóa':'Khóa tài khoản'}</button>","${r.locked?'Mở khóa':'Khóa tài khoản'}</button><button class=\"outline reject-button\" data-delete-user=\"${esc(r.id)}\" ${r.role==='admin'?'disabled':''}>Xóa tài khoản</button>");
s=s.replace('button.dataset.lock||button.dataset.hide||button.dataset.delete','button.dataset.lock||button.dataset.hide||button.dataset.delete||button.dataset.deleteUser');
s=s.replace("if(button.dataset.delete){pendingDelete=row;$('#admin-delete-title').textContent=row.title;", "if(button.dataset.delete||button.dataset.deleteUser){pendingDelete={...row,deleteAccount:!!button.dataset.deleteUser};$('#admin-confirm-title').textContent=pendingDelete.deleteAccount?'Xóa tài khoản?':'Xóa bài đăng?';$('#admin-delete-title').textContent=pendingDelete.deleteAccount?'@'+row.username+' · '+row.name:row.title;$('#admin-delete-copy').textContent=pendingDelete.deleteAccount?'Tài khoản sẽ bị đăng xuất trên mọi thiết bị. Hồ sơ, bài đăng, ảnh và bình luận liên quan của tài khoản sẽ bị xóa vĩnh viễn.':'Bài đăng và dữ liệu liên quan sẽ bị xóa vĩnh viễn. Nếu muốn giữ lại, hãy dùng Ẩn bài.';");
s=s.replace("await api('/api/admin/posts/'+pendingDelete.type+'/'+encodeURIComponent(pendingDelete.id),{method:'DELETE'})", "await api(pendingDelete.deleteAccount?'/api/admin/users/'+encodeURIComponent(pendingDelete.id):'/api/admin/posts/'+pendingDelete.type+'/'+encodeURIComponent(pendingDelete.id),{method:'DELETE'})");
s=s.replace("toast('Đã xóa bài đăng.')","toast('Đã xóa dữ liệu được chọn.')");return s;
});
edit('storage.js',s=>{
s=s.replace('user:serverUser?.id};','user:serverUser?.id,locked:serverUser?.locked};');
s=s.replace('serverReady=true;if(background)','serverReady=true;if(background&&before.user&&!serverUser){document.querySelectorAll(\'dialog[open]\').forEach(d=>d.close());render();toast(\'Phiên đăng nhập đã kết thúc.\');return}if(background)');
s=s.replace("if(isJoin&&active){actionBusy=false;openSafetyReminder(id);return}","if(isJoin&&active){actionBusy=false;if(serverUser?.locked){toast('Tài khoản đang bị hạn chế đăng ký tham gia kèo.');return}openSafetyReminder(id);return}");
s=s.replace("if(el.dataset.save||el.dataset.join){ev.preventDefault();", "if(el.classList.contains('create')&&serverUser?.locked&&location.hash!=='#food'){ev.preventDefault();ev.stopImmediatePropagation();toast('Tài khoản đang bị hạn chế tạo kèo.');return}if(el.dataset.save||el.dataset.join){ev.preventDefault();");
s=s.replace("!pending&&!approved&&full?'disabled'", "!pending&&!approved&&(full||serverUser?.locked)?'disabled'");
s=s.replace("approved?'Rời kèo':full?'Kèo đã đủ người'", "approved?'Rời kèo':serverUser?.locked?'Tạm khóa đăng ký kèo':full?'Kèo đã đủ người'");
s=s.replace("join.disabled=!pending&&!approved&&full", "join.disabled=!pending&&!approved&&(full||!!serverUser?.locked)");
s=s.replace("requestsChanged=before.requests!==JSON.stringify(serverRequests);", "requestsChanged=before.requests!==JSON.stringify(serverRequests),restrictionChanged=before.locked!==serverUser?.locked;");
s=s.replace("&&id&&(eventsChanged||requestsChanged)","&&id&&(eventsChanged||requestsChanged||restrictionChanged)");
return s;
});
