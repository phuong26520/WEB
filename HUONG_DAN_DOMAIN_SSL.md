# Đưa henkeo.net lên VPS và cài SSL

Code tự chọn chế độ bằng thư mục chứa server.js, không dựa vào lệnh cd:
- C:\Users\Public\Downloads\testcode\WEB_SET_KEO: localhost:3000 và IP LAN cho Android cùng Wi-Fi; không yêu cầu HTTPS.
- Thư mục khác (ví dụ /root/henkeo): https://henkeo.net; Node chỉ nghe 127.0.0.1:3000, Nginx nhận truy cập bên ngoài.
Biến isLocalDemo nằm trong runtime-config.js. API và ảnh dùng đường dẫn tương đối nên đi theo domain đang mở.
Database luôn ở data/ cạnh backend.js. Không thay data/ hoặc uploads/ khi cập nhật code.

1. DNS tại nơi quản lý domain
Tạo hai bản ghi:
A      @      IP_VPS
CNAME  www    henkeo.net
IP VPS trước đây là 103.195.236.79; kiểm tra IP hiện tại trong trang quản lý VPS trước khi dùng.
Xóa bản ghi A/AAAA cũ bị trùng hoặc trỏ sai. Chỉ thêm AAAA nếu VPS có IPv6 đã cấu hình.
Nếu dùng Cloudflare, tạm chọn DNS only khi cấp chứng chỉ lần đầu.
Chờ DNS cập nhật. Trên VPS kiểm tra:
getent ahostsv4 henkeo.net
getent ahostsv4 www.henkeo.net
Cả hai phải trỏ tới VPS trước khi chạy Certbot.

2. Upload mã nguồn
Upload server.js, backend.js, runtime-config.js và thư mục deploy/ vào /root/henkeo.
Nếu chưa cập nhật các tính năng Email / giá tiền, upload thêm app.js, storage.js, style.css.
Giữ nguyên data/ và uploads/.

3. Cài Nginx và công cụ SSL trên Ubuntu
apt update
apt install -y nginx certbot python3-certbot-nginx
ufw allow 'Nginx Full'
Mở TCP 80 và 443 cả trong firewall của nhà cung cấp VPS nếu có.
Giữ nguyên cổng SSH; không chạy lại ufw enable chỉ để cài SSL.

4. Cài cấu hình proxy HTTP ban đầu
cp /root/henkeo/deploy/henkeo.net.conf /etc/nginx/sites-available/henkeo.net
ln -sfn /etc/nginx/sites-available/henkeo.net /etc/nginx/sites-enabled/henkeo.net
nginx -t

Chỉ tiếp tục nếu nginx -t thành công:
systemctl enable --now nginx
systemctl reload nginx
pm2 restart henkeo
pm2 save
pm2 logs henkeo --lines 15 --nostream

Log phải hiện MODE: DOMAIN và LIVE: https://henkeo.net.
Kiểm tra backend và proxy:
curl -I http://127.0.0.1:3000/
curl -I http://henkeo.net/
Giai đoạn này HTTP chỉ để kiểm tra; cookie production yêu cầu HTTPS nên đăng nhập sau bước SSL.

5. Cấp SSL miễn phí và tự chuyển HTTP sang HTTPS
certbot --nginx -d henkeo.net -d www.henkeo.net --redirect
Nhập email liên hệ chứng chỉ và đồng ý điều khoản khi được hỏi.
Lệnh chỉ thành công khi DNS của cả hai tên đã trỏ đúng và port 80 truy cập được từ Internet.
Nếu chưa dùng www: bỏ www khỏi server_name trong cấu hình Nginx và chỉ dùng certbot --nginx -d henkeo.net --redirect.

6. Kiểm tra SSL và gia hạn
nginx -t
curl -I https://henkeo.net/
curl -I http://henkeo.net/
certbot renew --dry-run
systemctl status certbot.timer --no-pager

HTTPS phải trả 200; HTTP chuyển hướng sang HTTPS. Certbot tự gia hạn qua timer.
Mở https://henkeo.net và https://henkeo.net/admin để kiểm tra đăng nhập.
SSL kết thúc tại Nginx; Node bên trong vẫn dùng HTTP 127.0.0.1:3000.
Sau khi đã có SSL, không copy lại cấu hình HTTP ban đầu đè cấu hình Nginx vì Certbot đã thêm phần HTTPS.

Khi gặp lỗi:
- 502 Bad Gateway: pm2 status; pm2 logs henkeo --lines 30 --nostream; curl -I http://127.0.0.1:3000/
- Certbot timeout: kiểm tra DNS, bản ghi AAAA, firewall 80/443.
- Lỗi nginx -t: xem thông báo dòng lỗi; đừng reload khi cấu hình chưa hợp lệ.
- Sau cập nhật chỉ restart PM2; không cần cấp lại chứng chỉ.
