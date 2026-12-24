# Đăng lên web
1. Đưa mã lên GitHub (không kèm .env).
2. Chọn dịch vụ chạy được Dockerfile, có HTTPS và ổ đĩa lưu bền gắn vào /data (thiếu ổ đĩa sẽ mất dữ liệu khi khởi động lại).
3. Khai báo biến môi trường: AI_PROVIDER, AI_API_KEY, AI_MODEL, PUBLIC_URL=https://ten-mien, ALLOWED_HOSTS=ten-mien (không có https://).
4. Google Cloud Console: tạo OAuth client loại Web, redirect URI: PUBLIC_URL/api/auth/oauth/google/callback
5. Meta for Developers: tạo app có Facebook Login, redirect URI: PUBLIC_URL/api/auth/oauth/facebook/callback
6. Điền GOOGLE_CLIENT_ID/SECRET, FACEBOOK_CLIENT_ID/SECRET. Trang chính sách: PUBLIC_URL/privacy.html (nhớ thêm email liên hệ).
Thử ở máy: PUBLIC_URL=http://localhost:8000 và thêm redirect URI tương ứng.
