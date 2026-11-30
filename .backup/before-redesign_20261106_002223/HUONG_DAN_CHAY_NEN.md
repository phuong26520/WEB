# Giữ web chạy sau khi đóng SSH

PM2 quản lý tiến trình web, systemd khởi động PM2 cùng VPS.
Cấu hình ecosystem.config.cjs nằm cạnh server.js, chạy một tiến trình để tránh trùng cổng.

Upload ecosystem.config.cjs vào /root/henkeo. Trong SSH root chạy:

cd /root/henkeo
pm2 startOrReload ecosystem.config.cjs --update-env
pm2 startup systemd -u root --hp /root
pm2 save
systemctl enable pm2-root
systemctl start pm2-root

Nếu pm2 startup in ra lệnh cần chạy bổ sung, chạy lệnh đó rồi pm2 save.
Không chạy thêm node server.js hay npm start khi PM2 đã quản lý web.

Kiểm tra trước khi đóng SSH:

pm2 status
systemctl is-active pm2-root
systemctl is-enabled pm2-root
curl -I http://127.0.0.1:3000/
curl -I https://henkeo.net/

PM2 phải online; service phải active và enabled.
Nếu curl chưa thành công hoặc service lỗi, lấy log:

pm2 logs henkeo --lines 50 --nostream
journalctl -u pm2-root -n 50 --no-pager

Sau đó đóng SSH, mở https://henkeo.net từ trình duyệt để kiểm tra.
Nếu vẫn không được, đăng nhập lại SSH và chạy các lệnh kiểm tra/log ở trên.
Đóng SSH không tắt VPS. Nếu cả SSH cũng mất kết nối và IP không truy cập được,
kiểm tra trạng thái máy trong bảng điều khiển nhà cung cấp VPS.

Cập nhật code lần sau:
cd /root/henkeo
pm2 reload ecosystem.config.cjs --update-env
pm2 save

Không cần reboot VPS để áp dụng cấu hình này. Giữ nguyên data/ và uploads/.
