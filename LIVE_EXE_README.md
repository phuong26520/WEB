# Live EXE connector

EXE chạy thư viện TikTok Live trên máy người dùng và gửi event về relay VPS. VPS tiếp tục xử lý tên quà, TTS, quyền và chuyển event xuống Android.

## Chạy thử bằng Node.js

1. Sao chép `live-exe-config.example.json` thành `live-exe-config.json`.
2. Điền `account`, `host_name` và `producer_token` do máy chủ cấp.
3. Chạy `npm.cmd run start:exe`.

EXE dùng `producer_id` riêng và relay chỉ cho một producer hoạt động trên mỗi tài khoản. Khi VPS đã có connector cho cùng tài khoản, EXE sẽ bị từ chối với `PRODUCER_ALREADY_ACTIVE`.

## Đóng gói Windows

Mã connector hiện chạy bằng Node.js. Khi chuẩn bị phát hành file `.exe`, đóng gói `exe-live-bridge.cjs` cùng các file runtime của project bằng công cụ đóng gói Node đã được kiểm duyệt. Không đưa `producer_token` cố định vào file phát hành. Token phải nằm trong file cấu hình cục bộ hoặc biến môi trường.
