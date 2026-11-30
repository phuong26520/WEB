# Hẹn Kèo

Yêu cầu Node.js 24 trở lên (dùng SQLite tích hợp, không cần cài thêm thư viện).

Chạy: `node server.js`, mở http://localhost:3000. Điện thoại cùng Wi-Fi dùng địa chỉ LAN được in khi khởi động. Live reload hoạt động khi sửa các file giao diện.

## Lưu trữ

- `data/hen-keo.sqlite`: SQLite lưu tài khoản, hồ sơ, phiên đăng nhập, kèo, thành viên, kèo đã lưu, bài đồ ăn và liên kết ảnh.
- `uploads/`: ảnh avatar / món ăn tải lên. File dùng tên UUID, database lưu đường dẫn tương đối. Ảnh món ăn có nút tải về trong chi tiết bài.
- Mật khẩu băm scrypt với salt riêng. Phiên đăng nhập dùng cookie HttpOnly, SameSite; database chỉ lưu hash token.
- Khu vực ưu tiên 613 Âu Cơ. Không dùng GPS.
- Ảnh JPG/PNG/WebP/GIF, tối đa 20 MB mỗi ảnh; không giới hạn số ảnh của một bài. Giới hạn thực tế tùy dung lượng ổ đĩa.
- Dữ liệu localStorage/IndexedDB cũ giữ nguyên, không tự nhập vào tài khoản để tránh gán nhầm dữ liệu. Giao diện mới đọc dữ liệu từ server. Theme vẫn lưu cục bộ.

Đăng ký tài khoản trong mục Tôi; dùng cùng tài khoản để truy cập từ nhiều thiết bị. Tài khoản dùng Username, chưa có khôi phục mật khẩu. Khi đưa lên Internet cần HTTPS để bảo vệ đăng nhập.

Sao lưu: dừng server rồi sao chép toàn bộ `data/` và `uploads/` cùng nhau. Không chỉ sao chép file SQLite khi server đang ghi dữ liệu (WAL có thể chứa dữ liệu mới).

Kiểm thử: `node --test backend.test.js price.test.js admin.test.js`.


## Quản trị và bình luận

Mở /admin, đăng nhập tài khoản có role admin. Công cụ tạo quản trị: `node admin-user.cjs <username>`; mật khẩu ngẫu nhiên chỉ in một lần, không ghi vào source. Công cụ từ chối ghi đè tài khoản có sẵn.

Admin tìm tài khoản theo Username/họ tên (có thể gõ không dấu), khóa/mở khóa; khóa vẫn giữ đăng nhập, chỉ chặn tạo kèo và đăng ký tham gia kèo. Xóa tài khoản mới thu hồi phiên và xóa dữ liệu liên quan sau bước xác nhận. Không được tự khóa tài khoản đang quản trị.

Bài đăng hiển thị mới nhất, tìm theo tên/Username/ID, lọc Kèo hoặc Đồ ăn/Nước và chọn phân loại như Cà phê, Chơi game, Nhậu... Có thể ẩn, hiện lại, hoặc xác nhận xóa vĩnh viễn. Xóa bài sẽ xóa liên kết, bình luận/thành viên/thông báo liên quan; ảnh không còn dùng ở bài hay avatar nào sẽ được dọn khỏi uploads. Các thao tác được lưu trong admin_audit.

Bình luận món nằm trong food_comments; mọi người xem khi mở chi tiết món, cần đăng nhập để gửi. Bài bị ẩn không thể xem/gửi bình luận.


Giao diện tự lấy dữ liệu mới mỗi 30 giây, chỉ cập nhật danh sách/trạng thái có thay đổi; không reload trang, không thay form đang nhập. Chơi game có trong loại kèo và có ảnh mặc định riêng.



Email và khôi phục mật khẩu: Email tùy chọn nằm dưới Họ và tên ở đăng ký và profile. Tài khoản cũ cần lưu email trước khi sử dụng Quên mật khẩu. Luồng khôi phục đối chiếu tài khoản và email, sau đó cho nhập mật khẩu mới và xác nhận; không gửi OTP. Phiên khôi phục có hạn 5 phút, dùng một lần; đổi mật khẩu xóa các phiên đăng nhập cũ. Email chỉ trả về cho chủ tài khoản.

Ô Không cần giá có ở đăng kèo, món ăn/nước uống và thuê làm. Bỏ qua ô giá khi tích; bài không có giá hiển thị liên hệ người đăng, tách biệt với giá 0 (miễn phí).

Cập nhật VPS: upload backend.js, storage.js, app.js, style.css vào đúng thư mục chứa server.js rồi chạy pm2 restart henkeo. Giữ nguyên data/ và uploads/ trên VPS; schema tự cập nhật khi khởi động. Không cần cấu hình gửi email hay cài thư viện mới.


Domain henkeo.net: xem HUONG_DAN_DOMAIN_SSL.md và deploy/henkeo.net.conf. runtime-config.js tự nhận diện thư mục demo Windows; các thư mục khác chạy sau Nginx và dùng cookie HTTPS.
