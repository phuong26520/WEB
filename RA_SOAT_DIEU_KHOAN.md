# Rà soát điều khoản Hẹn Kèo — 03/11/2026

Đã đọc:
- https://vanban.chinhphu.vn/?pageid=27160&docid=214590 : Luật 91/2025/QH15, ban hành 26/06/2025, hiệu lực 01/01/2026.
- https://congbao.chinhphu.vn/van-ban/luat-so-91-2025-qh15-45578.htm
- Bản công báo có lớp văn bản: https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/6/45578/57730-1-2025971-97291-2025-qh15.pdf
Bản trích phục vụ nghiên cứu lưu riêng trong .local/legal-research/, không phục vụ qua web.

Điểm đối chiếu:
- Điều 3: phạm vi/mục đích rõ, lưu phù hợp mục đích.
- Điều 4: biết, đồng ý/rút lại, xem/sửa/cung cấp/xóa/hạn chế/phản đối và khiếu nại.
- Điều 9 khoản 2–4: thông tin về dữ liệu, mục đích, bên kiểm soát và quyền; đồng ý kiểm chứng được; theo từng mục đích; không ép mục đích khác; im lặng không là đồng ý.
- Điều 10: rút lại/hạn chế, tiếp nhận yêu cầu kiểm chứng được.
- Điều 11, 13–16: thu thập, sửa, xóa, cung cấp/công khai.
- Điều 20–22: chuyển xuyên biên giới, đánh giá tác động và cập nhật.
- Điều 23: kiểm tra nghĩa vụ thông báo sự cố theo điều kiện luật quy định.
- Điều 24: dữ liệu trẻ em; công bố đời sống riêng tư trẻ từ đủ 7 tuổi cần đồng ý trẻ và người đại diện.
- Điều 38–39: hiệu lực, một số ngoại lệ/chuyển tiếp có điều kiện; không tự suy ra web nhỏ hay không có doanh thu thì miễn mọi nghĩa vụ.
- Điều 8 nêu mức phạt tối đa và phân biệt tổ chức/cá nhân, không có nghĩa mọi form thiếu checkbox tự động bị phạt 3 tỷ.

Đã thực hiện:
- Viết terms.html có mục lục, bảng dữ liệu/mục đích và nguồn chính thức; không khẳng định hoàn toàn tuân thủ.
- Tách đồng ý Telegram khỏi checkbox xử lý dữ liệu cho dịch vụ chính, mặc định tắt.
- Cho bật/tắt Telegram trong profile, kiểm tra phía server, lưu privacy_choices theo phiên bản 2026-11-03.2.
- Tài khoản cũ mặc định không gửi Telegram; không tự ghi lại bằng chứng đồng ý mới.
- Chính sách nêu đúng hạn phiên 1/30 ngày, mã reset 5 phút, cache 30 ngày, bài khôi phục chưa có lịch xóa chung.
- Không tự tạo email, pháp nhân, địa chỉ hoặc cam kết về vị trí nhà cung cấp VPS.

Chủ web cần bổ sung:
1. Tên pháp lý cá nhân/đơn vị vận hành; địa chỉ và email liên hệ dữ liệu.
2. Nhà cung cấp VPS, vị trí lưu trữ thực tế, phạm vi người quản trị có quyền truy cập.
3. Chu kỳ xóa nhật ký, tin nhắn, mục khôi phục và bản sao lưu; triển khai thực tế trước khi cam kết ngày cụ thể.
4. Quy trình xác minh và xử lý quyền dữ liệu theo thời hạn pháp luật áp dụng, cả các bản đã gửi Telegram.
5. Quy trình người đại diện/trẻ em. Form hiện nhận tuổi 1–120 chưa phải cơ chế xác minh tuổi/người đại diện. Không chỉ viết chính sách rồi coi đã xử lý.
6. Rà soát nghĩa vụ đánh giá tác động xử lý và chuyển xuyên biên giới, kể cả Telegram; đồng ý không thay hồ sơ và điều kiện luật định.
7. Phân loại website theo quy định mạng xã hội, thương mại điện tử và nghĩa vụ chuyên ngành nếu mở rộng các tính năng bán hàng. Chưa xác minh đầy đủ nghị định hướng dẫn/đăng ký/giấy phép trong đợt này; cần chuyên gia xác định theo mô hình thực tế. Không lấy mốc 2027 trong ảnh mạng xã hội làm căn cứ.
8. Tài khoản cũ chỉ có bản đồng ý cũ hoặc chưa có; chưa triển khai màn xin lại đồng ý trên mỗi thay đổi mục đích.

Giới hạn:
Nghiên cứu này xác minh Luật 91/2025/QH15 từ văn bản gốc; không phải rà soát toàn bộ pháp luật/nghị định hướng dẫn hoặc ý kiến pháp lý chính thức. Không tuyên bố điều khoản/checkbox đủ để miễn trách nhiệm.

Upload:
terms.html, app.js, storage.js, backend.js (và các file giao diện từ đợt trước nếu chưa cập nhật).
Giữ nguyên data/ và uploads/. Đảm bảo telegram.js vẫn tồn tại vì backend phụ thuộc module này.
pm2 restart henkeo
Kiểm tra /dieu-khoan, đăng ký không đồng ý bị từ chối, Telegram mặc định tắt, bật/tắt trong Tôi.
