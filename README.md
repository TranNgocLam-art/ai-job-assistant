# AI Job Assistant (bản lõi)

## Cách nhanh
Bấm đúp start.bat rồi mở http://localhost:8000

## Cài đặt thủ công (PowerShell)
Cài Python 3.11+, Node.js LTS, Git. Giải nén, mở PowerShell trong thư mục `ai-job-assistant`:

    py -m venv .venv
    .venv\Scripts\python -m pip install -r backend\requirements.txt
    copy .env.example .env
    notepad .env        # AI_PROVIDER = gemini, openai hoặc claude; điền AI_API_KEY, AI_MODEL

Backend (database jobs_v2.db tự tạo):

    .venv\Scripts\python -m uvicorn app.main:app --app-dir backend --reload

Frontend (cửa sổ khác):

    cd frontend
    npm install
    npm run dev

Mở http://localhost:5173

## Kiểm thử
    $env:PYTHONPATH="backend"; .venv\Scripts\python -m pytest tests

## Đưa lên GitHub
    git init; git add .; git commit -m "AI Job Assistant core"
    git branch -M main; git remote add origin <URL_REPO>; git push -u origin main
Kiểm tra `git status` để chắc chắn `.env` không bị đưa lên.

## Triển khai online
Chưa hướng dẫn. Đăng ký đang mở cho mọi người và giới hạn số lần thử chỉ lưu trong bộ nhớ (mất khi khởi động lại); cần khóa đăng ký hoặc xác minh email, chuyển giới hạn sang kho lưu bền, dùng HTTPS và đặt COOKIE_SECURE=1 trước khi đưa lên mạng.

## Đã có
Phân tích tin (dán văn bản, PDF, DOCX, TXT, ảnh), xuất CV PDF (nút Xuất PDF rồi chọn "Save as PDF"), tải/sửa CV, chấm điểm, email (nhiều kiểu, lưu nháp), theo dõi và lọc công việc đã lưu, phỏng vấn, chatbot, tối ưu CV (văn bản), lộ trình và checklist, dashboard, nhắc lịch trong ứng dụng, xóa dữ liệu, đăng ký/đăng nhập, chi tiết hồ sơ ứng tuyển và CV đã gửi, đổi giao diện, kiểm tra kết nối AI.

## Chưa có
Tìm việc từ nguồn bên ngoài; phân tích từ URL; hồ sơ theo từng trường; mẫu trình bày CV và so sánh song song; biểu đồ theo tuần; thông báo đẩy/Telegram; trang chủ; migration, các bảng riêng theo yêu cầu; frontend test; docker-compose; dữ liệu mẫu.

## Bảo mật đã áp dụng
Mật khẩu băm scrypt; cookie HttpOnly, SameSite=Strict; giới hạn đăng nhập, đăng ký, gọi AI; kiểm tra Host và header chống CSRF; giới hạn dung lượng, kiểm tra định dạng file; tách dữ liệu theo người dùng. CV và database chưa được mã hóa trên đĩa. CV chỉ gửi tới nhà cung cấp AI khi bạn dùng chức năng AI cần CV.
