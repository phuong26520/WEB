
/* Avatar crop is staged until the profile is saved. */
document.addEventListener('change',async event=>{
 const input=event.target;if(!input.matches('#profile-form input[name="avatar"]'))return;
 const file=input.files?.[0],form=input.form;input.value='';if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){toast('Chọn ảnh JPG, PNG hoặc WebP dưới 2 MB.');return}
 const url=URL.createObjectURL(file),img=new Image();img.src=url;
 try{await img.decode()}catch{URL.revokeObjectURL(url);toast('Không đọc được ảnh.');return}
 const d=document.createElement('dialog');d.className='avatar-crop-dialog';
 d.innerHTML='<div class="dialog-top"><h2>Cắt ảnh đại diện</h2><button type="button" class="close" aria-label="Đóng">×</button></div><p class="helper">Kéo ảnh để chọn vị trí, điều chỉnh thanh trượt để phóng to.</p><canvas class="avatar-crop-canvas" width="320" height="320" aria-label="Vùng cắt ảnh tròn"></canvas><label>Phóng to<input type="range" min="1" max="4" step="0.01" value="1"></label><div class="form-grid"><button type="button" class="outline" data-crop-cancel>Hủy</button><button type="button" class="primary" data-crop-save>Dùng ảnh này</button></div>';
 document.body.append(d);const canvas=d.querySelector('canvas'),ctx=canvas.getContext('2d'),slider=d.querySelector('input');
 const base=320/Math.min(img.naturalWidth,img.naturalHeight);let zoom=1,x=0,y=0,drag=null;
 function clamp(){const w=img.naturalWidth*base*zoom,h=img.naturalHeight*base*zoom;x=Math.max(-(w-320)/2,Math.min((w-320)/2,x));y=Math.max(-(h-320)/2,Math.min((h-320)/2,y))}
 function draw(){clamp();ctx.clearRect(0,0,320,320);ctx.drawImage(img,(320-img.naturalWidth*base*zoom)/2+x,(320-img.naturalHeight*base*zoom)/2+y,img.naturalWidth*base*zoom,img.naturalHeight*base*zoom);ctx.fillStyle='#0009';ctx.beginPath();ctx.rect(0,0,320,320);ctx.arc(160,160,158,0,Math.PI*2,true);ctx.fill('evenodd');ctx.beginPath();ctx.arc(160,160,158,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke()}
 slider.oninput=()=>{const next=Number(slider.value),ratio=next/zoom;x*=ratio;y*=ratio;zoom=next;draw()};
 canvas.onpointerdown=e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const ratio=320/canvas.getBoundingClientRect().width;x+=(e.clientX-drag.x)*ratio;y+=(e.clientY-drag.y)*ratio;drag.x=e.clientX;drag.y=e.clientY;draw()};
 canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
 d.querySelector('.close').onclick=d.querySelector('[data-crop-cancel]').onclick=()=>d.close();
 d.addEventListener('close',()=>{URL.revokeObjectURL(url);d.remove()},{once:true});
 d.querySelector('[data-crop-save]').onclick=async()=>{const button=d.querySelector('[data-crop-save]');button.disabled=true;const output=document.createElement('canvas');output.width=output.height=512;output.getContext('2d').drawImage(img,((320-img.naturalWidth*base*zoom)/2+x)*1.6,((320-img.naturalHeight*base*zoom)/2+y)*1.6,img.naturalWidth*base*zoom*1.6,img.naturalHeight*base*zoom*1.6);const blob=await new Promise(resolve=>output.toBlob(resolve,'image/jpeg',.92));if(!blob){button.disabled=false;return}form.croppedAvatar=new File([blob],'avatar.jpg',{type:'image/jpeg'});try{const uploaded=await uploadImage(form.croppedAvatar);const saved=await api('/api/profile/avatar',{method:'PUT',body:JSON.stringify({avatar:uploaded.url})});serverUser=saved.user;profile=saved.user;form.croppedAvatar=null;document.querySelectorAll('.my-avatar').forEach(el=>{el.innerHTML='<img src="'+esc(uploaded.url)+'" alt="Ảnh đại diện">'});}catch(err){toast(err.message);button.disabled=false;return}let preview=form.querySelector('.avatar-crop-preview');if(!preview){preview=document.createElement('img');preview.className='avatar-crop-preview';input.after(preview)}preview.src=output.toDataURL('image/jpeg',.85);d.close()};
 d.showModal();draw();
});
