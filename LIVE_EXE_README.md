# Live EXE connector

EXE chạy thư viện TikTok Live trên máy người dùng và gửi event về relay VPS. VPS tiếp tục xử lý tên quà, TTS, quyền và chuyển event xuống Android.

## Chạy thử bằng Node.js

1. Sao chep live-exe-config.example.json thanh live-exe-config.json.
2. Dien account la username TikTok can theo doi.
3. Cap LIVE_PRODUCER_TOKEN qua bien moi truong truoc khi chay. Relay VPS co dinh la wss://henkeo.net/live/ws. Token xac thuc phai duoc cap qua bien moi truong, khong ghi vao file cau hinh.
4. Chay npm.cmd run start:exe.

EXE dùng `producer_id` riêng và relay chỉ cho một producer hoạt động trên mỗi tài khoản. Khi VPS đã có connector cho cùng tài khoản, EXE sẽ bị từ chối với `PRODUCER_ALREADY_ACTIVE`.

## Bản Windows EXE

Repository có sẵn `live-exe.exe`. Đặt `live-exe-config.json` cạnh file EXE rồi chạy `run-live-exe.cmd` hoặc chạy trực tiếp `live-exe.exe`. Không đưa `producer_token` cố định vào file phát hành. Token phải nằm trong file cấu hình cục bộ hoặc biến môi trường.

Binary được bundle cả thư viện TikTok Live. Nếu build lại, tạo bundle CommonJS trước rồi mới đóng gói bằng pkg để hỗ trợ thư viện ESM.
