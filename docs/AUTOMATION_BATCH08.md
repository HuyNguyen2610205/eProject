# GiveAid – Báo cáo B08

Đã chạy riêng 50 bài integration mới bằng `run-automation.cmd -Suite batch -Batch B08 -NoOpen`. Kết quả 48 đạt (96%), 2 lỗi, 0 bỏ qua, 0 dùng lại kết quả. Danh mục hiện có 670/1.000 bài. Chưa chạy lại 620 bài cũ trong lượt này.

| Nhóm | Đạt |
| --- | ---: |
| 001–025 · Chiến dịch, phân quyền, lịch sử trạng thái, duyệt và từ chối đồng thời | 25/25 |
| 026–040 · Lịch sử cá nhân, báo cáo, biên nhận và phân trang giao dịch quản trị | 14/15 |
| 041–047 · Theo dõi giao dịch và thay liên kết mô phỏng | 7/7 |
| 048–050 · Thanh toán mô phỏng và khóa chống tạo giao dịch trùng | 2/3 |

## Hai lỗi ứng dụng tái hiện được

Chạy lại bằng `run-automation.cmd -Suite retry -RunId auto-1797686849589 -NoOpen` trong môi trường test mới mất 61,05 giây. Cả hai bài đều lỗi như lần đầu. Mức độ dưới đây được đánh giá thủ công. Nguyên nhân dự kiến dựa trên đối chiếu mã nguồn.

- **B08-030 · Low** — Đăng nhập thành viên có một giao dịch, gọi `GET /api/donations/my-history?page=30000000&pageSize=100`. API trả 500. Mong đợi 400 hoặc 200 với trang rỗng. Giá trị bỏ qua 2.999.999.900 vượt Int32 tại [DonationService.cs](../backend/Services/Donation/Donation.Api/Services/Implementations/DonationService.cs#L397). Chỉ tái hiện với số trang rất lớn trong bài này.
- **B08-050 · Medium** — Gửi `POST /api/donations` với MockCard hợp lệ, bỏ khóa trong body và đặt header `Idempotency-Key` bằng 101 ký tự x. API trả 500 thay vì 400. Kiểm tra SQL không thấy giao dịch được lưu. [Controller](../backend/Services/Donation/Donation.Api/Controllers/DonationsController.cs#L36) lấy khóa từ header sau bước kiểm tra model, trong khi [DTO](../backend/Services/Donation/Donation.Api/DTOs/Requests/DonateRequest.cs#L50) và [database](../backend/Services/Donation/Donation.Api/Data/DonationDbContext.cs#L76) giới hạn 100 ký tự. Hai bài dùng lại khóa hợp lệ và kiểm tra xung đột đều đạt.

## Độ bao phủ nhánh

Gộp các nhánh đã thực thi từ lượt 620 bài `auto-1797686049038` và [coverage B08](../test-results/auto-1797686849589/combined/coverage.json), gồm cả phần đã chạy của hai bài lỗi, loại lượt retry. Đây là số liệu tích lũy.

| Phạm vi | Trước B08 | Sau khi gộp |
| --- | ---: | ---: |
| CausesController | 41/84 (48,81%) | 61/84 (72,62%) |
| DonationsController | 25/54 (46,30%) | 37/54 (68,52%) |
| DonationService | 201/262 (76,72%) | 214/262 (81,68%) |
| CauseService | 217/249 (87,15%) | 220/249 (88,35%) |
| Donation.Api | 59,71% | 64,14% |

Donation.Api tăng độ bao phủ dòng từ 81,37% lên 83,83% và phương thức từ 90,60% lên 91,91%.

## Môi trường và tài nguyên

Lượt B08 mất 59,17 giây với 1 worker và 11 mẫu đo. CPU trung bình 23,55%, đỉnh 53%. CPU Docker đỉnh 20,83%. RAM trống thấp nhất 5,32 GiB và ổ đĩa trống thấp nhất 32,51 GiB. Dùng SQL kiểm thử cô lập và thanh toán mô phỏng. Sau retry, khóa runner đã được giải phóng và các container test đã được dọn.

Build thành công, 10/10 bài tự kiểm tra runner đạt, Oxlint đạt trên các tệp JavaScript đã sửa. Không sửa mã nghiệp vụ.

Báo cáo HTML cục bộ gồm [lượt B08](../test-results/auto-1797686849589/index.html) và [lượt chạy lại hai lỗi](../test-results/auto-1797686913144/index.html).
