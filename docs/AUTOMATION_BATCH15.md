# GiveAid – Báo cáo B15

Chạy riêng `run-automation.cmd -Suite batch -Batch B15 -NoOpen` trên Chromium với 1 worker. Đạt 30/30 ngay lượt đầu, đủ các mã B15-001 đến B15-030, không bỏ qua, không dùng lại kết quả. Không phát hiện lỗi ứng dụng trong lô này. Không thay đổi mã nghiệp vụ.

| Vai trò | Mã | Kết quả | Nội dung |
| --- | --- | ---: | --- |
| Admin | 001–008 | 8/8 | Khôi phục thống kê, bộ lọc giao dịch, liên kết biên lai, lịch sử nhà tài trợ, xuất CSV, Help Desk và CMS |
| Nhà từ thiện | 009–015 | 7/7 | Đối chiếu đề xuất sau mất phản hồi, thử lại khi mất kết nối, duyệt, tạm dừng, khôi phục, cập nhật chứng nhận và kiểm tra quyền xem đề xuất bị từ chối |
| Thành viên | 016–023 | 8/8 | Đơn đăng ký, cập nhật hồ sơ, lịch sử, tạm dừng giữa lúc thanh toán, thẻ bị từ chối, timeout và số tiền dùng dấu phẩy |
| Khách | 024–030 | 7/7 | Phân biệt nội dung lỗi và không tồn tại, khôi phục chi tiết chiến dịch, sao chép thủ công, đăng nhập tiếp tục quyên góp, gửi lại xác minh và thông báo giới hạn tra cứu |

## Kết quả đáng chú ý

- B15-009 chuyển yêu cầu gửi duyệt tới backend rồi mô phỏng mất phản hồi. Tải lại cho thấy đúng một đề xuất chờ duyệt.
- B15-020 tạm dừng chiến dịch qua API admin khi thành viên đang ở bước thanh toán. Backend từ chối giao dịch, số tiền giữ nguyên ở 0 USD. Sau khi tiếp tục, số tiền tăng đúng 18,75 USD.
- B15-021 và B15-022 phân biệt thanh toán bị từ chối và lỗi kết nối. Sau khi sửa thông tin thẻ, lần gửi mới dùng khóa mới. Khi chỉ mất kết nối, lần thử lại giữ nguyên khóa chống ghi trùng.

Các tình huống gián đoạn dùng Playwright mô phỏng lỗi HTTP, mất kết nối và từ chối quyền clipboard. Không dừng service thật. Môi trường dùng dữ liệu seed riêng, SQL kiểm thử, Mailpit và MockCard. Sau khi chạy không còn container hay volume mang tên môi trường B15 và khóa runner đã được giải phóng.

## Tài nguyên và báo cáo

Tổng thời gian 171,026 giây, riêng Playwright khoảng 1,6 phút. Trong 34 mẫu, CPU trung bình 25,88%, đỉnh 68%, RAM trống thấp nhất 4,777 GiB, Docker cao nhất 19,43%, ổ đĩa trống thấp nhất 28,91 GiB. TypeScript E2E, lint các tệp liên quan và 12/12 bài kiểm tra runner đều đạt.

[HTML](../test-results/auto-1797747514423/index.html) · [Từng bài](../test-results/auto-1797747514423/cases.json) · [Tài nguyên](../test-results/auto-1797747514423/summary.json) · [Danh sách lỗi](../test-results/auto-1797747514423/bugs.json)

## Mốc 1.000 bài

Đã xác minh danh mục thực tế với bộ lập lịch ở chế độ goal. Có 1.000 ID khác nhau, 20 lô × 50 bài, gồm 172 unit .NET, 228 Vitest, 400 integration và 200 E2E. Lượt B15 không chạy lại 970 bài trước, không đo lại coverage mã nguồn và không kiểm tra trình duyệt khác. Lệnh chạy toàn bộ là `run-automation.cmd -Suite goal`.
