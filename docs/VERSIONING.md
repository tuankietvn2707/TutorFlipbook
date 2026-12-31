# Phiên bản TutorFlipbook

Nguồn phiên bản hiển thị là `src/version.ts`. Mỗi commit cục bộ thay đổi ứng dụng tăng một lần, ví dụ `v1.2.8 → v1.2.9 → v1.3.0`. Không tăng khi chỉ sửa tài liệu, kiểm thử, chạy build hoặc triển khai lại cùng commit. Phiên bản trong package.json là metadata của gói nội bộ.

Chạy `npm run prepare` sau khi clone nếu cài bằng Bun với tùy chọn bỏ qua scripts. Lệnh này chỉ đặt core.hooksPath trong repository hiện tại khi không có cấu hình hook riêng. Nếu đã có pre-commit khác, thêm `node scripts/version.mjs bump` vào hook đó. Không chạy trên CI hoặc Vercel. Commit tạo trực tiếp trên GitHub hoặc bỏ qua hook không tự tăng số. Khi hợp nhất nhiều nhánh song song, kiểm tra phiên bản cuối trước khi phát hành.

Vite xuất /version.json từ cùng nguồn với giao diện. Khi có phiên bản mới, thư viện đưa ra lựa chọn cập nhật. Ứng dụng không tự tải lại trong giờ dạy.
