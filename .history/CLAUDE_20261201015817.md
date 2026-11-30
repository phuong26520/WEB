# Quy tắc làm việc bắt buộc (Dành cho CLAUDE)

1. **Phạm vi dự án:** Gồm 2 thư mục liên kết:
   - Web/Bridge: `C:\Users\Public\Downloads\testcode\WEB_SET_KEO`
   - Android App: `C:\Users\Public\Downloads\testcode\TIKTOK_LIVE_ALERTS\android`
2. **Sửa lỗi theo review:** Khi được yêu cầu sửa lỗi theo review, đọc file `C:\Users\Public\Downloads\testcode\WEB_SET_KEO\cần_sửa.txt` và xử lý triệt để từng mục.
3. **Kiểm tra trước khi commit:**
   - Chỉ sửa các file liên quan trực tiếp đến yêu cầu, giữ nguyên cấu trúc/code style hiện tại.
   - Code Web/JS: kiểm tra lỗi cú pháp (`node --check` hoặc test).
   - Code Android: chạy `./gradlew assembleDebug` đảm bảo build thành công.
4. **Thao tác Git trên cả 2 dự án:**
   - Thư mục Web (`C:\Users\Public\Downloads\testcode\WEB_SET_KEO`) và thư mục App (`C:\Users\Public\Downloads\testcode\TIKTOK_LIVE_ALERTS\android`) đều đã khởi tạo Git độc lập.
   - Khi thao tác Git cho App từ bên ngoài, bắt buộc chạy kèm đường dẫn:
     `cd /d "C:\Users\Public\Downloads\testcode\TIKTOK_LIVE_ALERTS\android" && git add <file> && git commit -m "[AI] <mô tả>"`

5. **Báo cáo `.ai-review.md` tập trung:** Ngay sau khi commit xong, bắt buộc ghi đè file `C:\Users\Public\Downloads\testcode\WEB_SET_KEO\.ai-review.md` (lấy giờ hệ thống theo GMT+7) theo đúng mẫu:
   - Thời gian: [Giờ:Phút Ngày/Tháng/Năm]
   - Mục tiêu: [1 câu tóm tắt yêu cầu vừa làm]
   - Commit mới nhất: [Thư mục dự án]: `[Mã commit hash vừa tạo]`
   - File đã sửa:
     - `<đường_dẫn_file>`: [1 dòng ngắn gọn mô tả thay đổi]
   - Kiểm tra: [Kết quả kiểm tra cú pháp / `assembleDebug`]
   - Chưa hoàn tất: [Liệt kê trung thực các phần còn dở dang hoặc ghi "Không có"]
6. **Giao tiếp:** Trả lời ngắn gọn, đi thẳng vào vấn đề, không giải thích dài dòng.
