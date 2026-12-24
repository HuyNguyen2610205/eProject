# B06 – Nội dung và thông báo

Chạy bằng mục 6 → B06 trong `run-automation.cmd` hoặc `.\run-automation.cmd -Suite batch -Batch B06`. Mỗi lượt dùng Testcontainers, SQL Server tạm và Mailpit. Tài khoản và dữ liệu do test tạo. Không gửi thư thật hoặc thực hiện thanh toán.

| ID | Phạm vi | Đạt | Trượt |
|---|---|---:|---:|
| B06-001–012 | Biên tập, hiển thị và phân quyền trang giới thiệu | 12 | 0 |
| B06-013–026 | Đối tác, thứ tự, ẩn/hiện và tính toàn vẹn khi sửa/xóa | 14 | 0 |
| B06-027–038 | Ảnh, bộ lọc, thứ tự, liên kết chương trình | 11 | 1 |
| B06-039–050 | API gửi thư, nội dung và liên kết xác thực, đặt lại mật khẩu trong Mailpit | 12 | 0 |

## B06-034 · Lỗi ứng dụng · Medium · Chưa sửa

1. Tạo chương trình và giữ lại ID như khi admin mở biểu mẫu thêm ảnh.
2. Xóa chương trình trong SQL test, sau đó dùng tài khoản admin gửi POST `/api/content/galleries` kèm ID cũ, tiêu đề và đường dẫn ảnh hợp lệ.
3. Mong đợi API báo tham chiếu không hợp lệ với HTTP 400, 404, 409 hoặc 422, không tạo ảnh.

Hai lượt cùng trả HTTP 500. Truy vấn trực tiếp bảng Galleries xác nhận không có ảnh mới. Tác động là admin gặp lỗi máy chủ khi lưu biểu mẫu đã lỗi thời. Phát hiện qua API, chưa xác minh thông báo hiển thị trên trình duyệt.

[ContentCmsService.cs](../backend/Services/Content/Content.Api/Services/Implementations/ContentCmsService.cs#L243) lưu ảnh trước khi đọc chương trình. [ContentDbContext.cs](../backend/Services/Content/Content.Api/Data/ContentDbContext.cs#L96) khai báo khóa ngoại. Đây là nguyên nhân nghi ngờ, chưa có ngoại lệ SQL gốc trong báo cáo test. Phân loại ở đây bổ sung cho bugs.json tự động.

## Bằng chứng

- [Lượt B06](../test-results/auto-1797684823697/index.html) đạt 49/50, không bỏ qua, không dùng lại checkpoint. Tổng 59,05 giây với 1 worker. 11 mẫu ghi CPU trung bình 16,64%, đỉnh 52%, RAM trống thấp nhất 5,947 GiB, Docker đỉnh 20,83%, đĩa trống tối thiểu 33,42 GiB.
- [Chạy riêng B06-034](../test-results/auto-1797684894970/index.html) trượt 1/1 sau 55,7 giây gồm khởi động, kiểm kê và dọn môi trường.
- Build không cảnh báo hoặc lỗi. Lint runner đạt và 8/8 bài tự kiểm tra runner đạt, tính riêng.

## Coverage backend

Gộp điểm thực thi của [lượt 520 bài](../test-results/auto-1797683777476/coverage.json) và B06, bao gồm đường chạy của bài trượt. [Báo cáo gộp](../test-results/auto-1797684823697/combined/coverage.json).

| Module | Dòng | Nhánh | Phương thức |
|---|---|---|---|
| Content.Api | 67,24% → 80,17% | 39,08% → 45,09% | 70,98% → 88,54% |
| Notification.Api | 68,56% → 70,44% | 46,95% → 49,28% | 73,62% → 76,69% |

Runner dò được 570 ID riêng biệt trong 13 lô, gồm 362 unit/component, 185 integration và 23 E2E. Chỉ chạy B06 và chạy lại bài trượt trong đợt này. Còn 430 bài đến mục tiêu 1.000.
