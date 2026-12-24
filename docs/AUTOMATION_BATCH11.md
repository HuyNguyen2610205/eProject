# GiveAid – Báo cáo B11

Chạy riêng `run-automation.cmd -Suite batch -Batch B11 -NoOpen`. Runner dò 820 bài trong 17 lô, chọn 50 ID B11 và chạy 38 bài Vitest trước 12 bài Playwright. 49 đạt, 1 trượt, 0 bỏ qua, 0 dùng lại kết quả. Không chạy lại 770 bài cũ.

| ID | Nội dung | Đạt |
| --- | --- | ---: |
| 001–010 | Thẻ chiến dịch công khai, liên kết, huy hiệu và nút quyên góp | 9/10 |
| 011–020 | Chi tiết và báo cáo admin, lịch sử, tải lại, ngày tháng | 10/10 |
| 021–028 | Tìm kiếm và kết hợp bộ lọc chiến dịch | 8/8 |
| 029–038 | Ước tính tác động theo mức tiền, lĩnh vực và ngôn ngữ | 10/10 |
| 039–041 | Admin chọn trạng thái mặc định, mở báo cáo, lọc thành viên | 3/3 |
| 042–044 | Nhà từ thiện xem chứng nhận, gửi đề xuất chờ duyệt và về hồ sơ | 3/3 |
| 045–047 | Thành viên xem lịch sử trống, xác nhận mật khẩu, mở đúng chiến dịch khi quyên góp | 3/3 |
| 048–050 | Khách xem chiến dịch tạm dừng, lưu trữ và được yêu cầu đăng nhập trên mobile | 3/3 |

## B11-010 · Low · Lỗi hiển thị

Với `raisedAmount = 0` và `goalAmount = 0`, [CampaignCard](../frontend/src/components/causes/CampaignCard.tsx#L23) hiển thị cả 0% và huy hiệu Funded (Đạt mục tiêu). Phép so sánh số tiền đã huy động với mục tiêu cho kết quả đúng khi cả hai bằng 0. Kỳ vọng không hiển thị huy hiệu nếu chưa có mục tiêu dương.

[campaignAdapter](../frontend/src/utils/campaignAdapter.ts#L55) chuyển mục tiêu thiếu hoặc không dương thành 0. [DTO tạo và sửa](../backend/Services/Donation/Donation.Api/DTOs/Requests/CreateCauseRequest.cs#L43) yêu cầu mục tiêu từ 1. Đã tái hiện ở cấp component và [chạy riêng B11-010](../test-results/auto-1797692019165/retry-B11-010.json). Chưa quan sát thấy dữ liệu như vậy trong E2E. Không sửa mã nghiệp vụ.

## Coverage frontend

Gộp 24 tệp Istanbul của lượt 720 bài với 4 tệp Vitest B11. B10 chỉ có integration backend. Có tính phần thực thi của bài trượt, không tính lượt thử lại hay E2E.

| Branch Coverage | Trước | Sau |
| --- | ---: | ---: |
| CampaignReadOnly | 0/34 | 34/34 |
| CampaignCard | 0/44 | 39/44 |
| charityCalculations | 5/153 | 107/153 |
| Frontend | 1.755/5.306 (33,07%) | 1.930/5.306 (36,37%) |

Line Coverage tăng từ 40,77% lên 42,69%. Function Coverage tăng từ 32,06% lên 32,84%. [Chi tiết số liệu](../test-results/auto-1797692019165/frontend-comparison.json).

## Thực thi

Lần dò ban đầu dừng trước khi chạy vì mock i18n thiếu hàm khởi tạo. Đã sửa mock trong test. TypeScript, Oxlint, build và 12/12 bài kiểm tra runner đạt.

Lượt hoàn chỉnh mất 171,9 giây với 2 worker frontend và 1 worker Chromium. 34 mẫu đo ghi nhận CPU trung bình 34,35%, đỉnh 72%, Docker đỉnh 19,35%, RAM trống tối thiểu 5,53 GiB và ổ đĩa trống tối thiểu 31,64 GiB. E2E dùng môi trường cô lập, không thực hiện thanh toán thật. Đã dọn container và giải phóng khóa runner.

[Báo cáo HTML](../test-results/auto-1797692019165/index.html) · [Kết quả từng bài](../test-results/auto-1797692019165/cases.json) · [Danh sách lỗi](../test-results/auto-1797692019165/bugs.json)
