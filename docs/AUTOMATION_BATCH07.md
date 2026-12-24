# B07 – Chương trình, đăng ký tình nguyện và phiên đăng nhập

Chạy mục 6 → B07 trong `run-automation.cmd` hoặc `.\run-automation.cmd -Suite batch -Batch B07`. Bộ kiểm thử dùng Gateway, SQL Server tạm và tài khoản giả. Không thay đổi mã nghiệp vụ hay cấu hình production.

| ID | Phạm vi | Đạt | Trượt |
|---|---|---:|---:|
| B07-001–018 | Bộ lọc, phân quyền, ngày, trạng thái và liên kết NGO | 16 | 2 |
| B07-019–032 | Điều kiện đăng ký, gửi đơn đồng thời, quyền xem và xét duyệt | 14 | 0 |
| B07-033–050 | Cookie, gia hạn và thu hồi phiên, xác thực tài khoản | 18 | 0 |

## Lỗi ứng dụng còn mở

Cả hai lỗi tái hiện 2/2 lượt qua Gateway với tài khoản admin. SQL xác nhận ngày thực sự được lưu sai. Cần chặn nghiệm thu các thao tác này cho đến khi sửa và kiểm thử lại.

- **B07-010 · Medium**. POST `/api/content/programmes` với NGO hoạt động, tiêu đề và ngày kết thúc hợp lệ, bỏ trường `startDate`. Mong đợi HTTP 400 và không tạo chương trình. Thực tế HTTP 201, ngày bắt đầu là `0001-01-01`.
- **B07-014 · High**. PUT `/api/content/programmes/{id}` với mã NGO, tiêu đề hiện có và thiếu cả hai ngày. Mong đợi HTTP 400 và giữ nguyên lịch. Thực tế HTTP 200, cả hai ngày đã lưu bị thay bằng `0001-01-01`. Chương trình có thể bị coi là hết hạn đăng ký.

[DTO tạo và sửa](../backend/Services/Content/Content.Api/DTOs/ProgrammeDtos.cs#L45) dùng DateOnly không nullable. Trường bị bỏ qua nhận giá trị mặc định, vẫn qua kiểm tra Required và thứ tự hai ngày. [Biểu mẫu admin](../frontend/src/pages/admin/AdminProgrammesPage.tsx#L189) có kiểm tra ngày trước khi gửi. B07 chứng minh lỗi ở API, chưa tái hiện qua giao diện. Phân loại thủ công ở đây bổ sung cho bugs.json thô.

## Coverage nhánh

So sánh [lượt 570 bài](../test-results/auto-1797685047571/coverage.json) với [coverage backend gộp thêm B07](../test-results/auto-1797685812972/combined/coverage.json). Gộp theo điểm thực thi Coverlet, gồm cả đường chạy của bài trượt.

| Phạm vi | Trước | Sau |
|---|---:|---:|
| ProgrammesController | 25/52 | 40/52 |
| ProgrammeService | 83/134 | 108/134 |
| AuthController | 29/90 | 53/90 |
| AuthService | 96/150 | 98/150 |
| Content.Api | 45,44% | 52,20% |
| Identity.Api | 53,04% | 56,63% |

## Bằng chứng và tài nguyên

- [Lượt B07](../test-results/auto-1797685812972/index.html) đạt 48/50 trong 53,72 giây. Không bỏ qua, không dùng lại checkpoint. Một worker, 10 mẫu, CPU trung bình 27,8%, đỉnh 52%, RAM trống thấp nhất 5,218 GiB, Docker đỉnh 20,9%, đĩa trống tối thiểu 32,21 GiB.
- [Lượt chạy lại hai bài trượt](../test-results/auto-1797685872311/index.html) mất 60,9 giây gồm dò danh mục, khởi động và dọn môi trường. Cả hai trượt với cùng mã HTTP và giá trị ngày.
- Build không có lỗi hoặc cảnh báo, lint runner đạt, 9/9 bài tự kiểm tra runner đạt và tính riêng. Danh mục đã đối chiếu 620 ID duy nhất, gồm 362 unit/component, 235 integration và 23 E2E trong 14 lô. Đợt này chỉ chạy B07 và chạy lại hai bài trượt.
