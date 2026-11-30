# Cập nhật chat và thông báo

Upload backend.js, storage.js, mobile.css, sw.js, telegram.js vào /root/henkeo.
Tạo thư mục /root/henkeo/.local và upload file .local/telegram.json từ máy Windows vào đó.
Đây là file riêng chứa token bot; không đặt trong uploads hoặc thư mục public.
File .local/ đã được bỏ qua trong Git. Có thể dùng TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID thay file JSON.

Trên VPS:
chmod 700 /root/henkeo/.local
chmod 600 /root/henkeo/.local/telegram.json
pm2 restart henkeo

Mở bot Telegram và bấm Start trước khi thử đăng ký, đăng nhập hoặc đăng bài.
Thông báo Telegram chỉ gồm loại sự kiện, tài khoản, tên/tên bài; không chứa mật khẩu.
Nếu gửi lỗi, web vẫn hoạt động và log chỉ báo lỗi giao nhận, không in token.
Không cần thay database, data/ hay uploads/.

Chat: khung tin nhắn cuộn độc lập, có nút xem tin cũ hơn khi trên 100 tin.
Người được duyệt vào nhóm xem lịch sử cũ và có badge nhắc một lần, kể cả nhóm chưa có tin.
Mở nhóm sẽ ghi nhận đã xem. Không có quyền tham gia thì không được xem lịch sử.

Tim/lưu: chuông của chủ bài nhận lời nhắc không có danh tính người tương tác.
Thông báo nhỏ phía trên hiển thị 3 giây khi có thông báo mới, không đánh dấu đã đọc.
Thông báo Chrome cần HTTPS và quyền trình duyệt. Popup Đồng ý/Từ chối xuất hiện khi đăng/tham gia kèo hoặc đăng bài; từ chối sẽ được hỏi lại ở lần sau.
Nếu Chrome đã chặn thông báo, người dùng cần tự bật trong Cài đặt trang web.

Chat nhóm trên Chrome: tối đa một lần mỗi giờ mỗi nhóm, chỉ nhắc khi còn tin mới chưa đọc từ người khác.
Không hiển thị nội dung từng tin nhắn. Không nhắc lại cùng các tin đã nhắc.
Nhắc này dùng polling khi web còn mở (bao gồm tab nền); đóng web hoàn toàn sẽ không có push nền.
Muốn nhận khi đóng web cần triển khai Web Push riêng. Trình duyệt có thể trì hoãn polling khi ở nền.
Nhấn thông báo nhóm sẽ mở đúng nhóm chat.
 