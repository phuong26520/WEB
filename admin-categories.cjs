const fs=require('fs');function edit(f,fn){fs.writeFileSync(f,fn(fs.readFileSync(f,'utf8')))}
edit('backend.js',s=>{
s=s.replace("if(p==='/api/admin/posts'&&req.method==='GET'){const type=", "if(p==='/api/admin/posts'&&req.method==='GET'){const category=text(url.searchParams.get('category')||'all','phân loại',40);if(!['all','Cà phê','Ăn uống','Đi chơi','Thể thao','Chơi game','Nhậu','Khác','Đồ ăn','Nước uống'].includes(category))fail('Phân loại không hợp lệ.');const type=");
s=s.replace("WHERE (?='all' OR type=?) AND (instr", "WHERE (?='all' OR type=?) AND (?='all' OR category=?) AND (instr");
s=s.replace("type,type,q.toLowerCase(),q.toLowerCase(),q,offset)", "type,type,category,category,q.toLowerCase(),q.toLowerCase(),q,offset)");return s;
});
edit('admin.html',s=>s.replace('</select></label><button class="primary">Tìm kiếm','</select></label><label id="post-category-label" hidden>Phân loại<select id="admin-post-category"><option value="all">Tất cả phân loại</option></select></label><button class="primary">Tìm kiếm'));
edit('admin.js',s=>s.replace("'&type='+$('#admin-post-type').value", "'&type='+$('#admin-post-type').value+'&category='+encodeURIComponent($('#admin-post-category').value)").replace("$('#post-type-label').hidden=tab!=='posts';", "$('#post-type-label').hidden=tab!=='posts';$('#post-category-label').hidden=tab!=='posts';"));
