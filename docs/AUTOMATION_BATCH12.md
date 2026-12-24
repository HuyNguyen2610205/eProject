# GiveAid – Báo cáo B12

Chạy riêng `run-automation.cmd -Suite batch -Batch B12 -NoOpen` hai lần. Runner dò 870 bài trong 18 lô và chọn đúng 50 ID B12. Lượt cuối đạt 48/50 (96%), 0 bỏ qua, 0 dùng lại. Không chạy lại 820 bài trước.

| ID | Nội dung | Đạt |
| --- | --- | ---: |
| 001–015 | Integration qua Gateway và SQL test, phân quyền, phân hạng, ẩn danh, tổng hợp và phân trang | 13/15 |
| 016–024 | E2E admin, sổ giao dịch, CSV, biên nhận, lịch sử người quyên góp, chiến dịch và phục hồi sau lỗi | 9/9 |
| 025–032 | E2E nhà từ thiện, đề xuất, xét duyệt, báo cáo và chứng nhận | 8/8 |
| 033–041 | E2E thành viên, hồ sơ, sự kiện, lịch sử, số tiền, hỗ trợ và đăng xuất | 9/9 |
| 042–050 | E2E khách, giới hạn truy cập, tìm chiến dịch, liên hệ, đăng ký và xác thực | 9/9 |

## Hai lỗi API admin tái hiện cả hai lượt

Tạo một giao dịch thành công trên dữ liệu test, đăng nhập admin, gửi GET với `page=30000000&pageSize=100`. Hai API dưới đây trả HTTP 500. Kỳ vọng HTTP 400 hoặc HTTP 200 với danh sách rỗng.

- **B12-014 · Low** — Sổ giao dịch `/api/donations/admin/all?causeId={campaignId}&page=30000000&pageSize=100`. Xem [DonationService.cs dòng 480](../backend/Services/Donation/Donation.Api/Services/Implementations/DonationService.cs#L480).
- **B12-015 · Low** — Lịch sử của người quyên góp `/api/donations/admin/donors/{giftId}/gifts?page=30000000&pageSize=100`. Xem [DonationService.cs dòng 582](../backend/Services/Donation/Donation.Api/Services/Implementations/DonationService.cs#L582).

Cả hai vị trí tính `(page - 1) * pageSize` bằng Int32. Kết quả đúng 2.999.999.900 vượt giới hạn Int32. Đánh giá Low do cần số trang rất lớn, lỗi ở thao tác đọc dành cho admin. Chưa ghi nhận lỗi này qua giao diện phân trang thông thường. Không sửa mã nghiệp vụ.

## Kiểm tra và tài nguyên

[Lượt đầu](../test-results/auto-1797695390084/index.html) đạt 46/50 trong 219,2 giây. Đã sửa hai lỗi bộ chọn Playwright trong B12-018 (hai nút đóng cùng tên) và B12-050 (liên kết đăng nhập nằm ngoài vùng main), sau đó chạy lại toàn bộ B12. Cả hai bài đã đạt.

[Lượt cuối](../test-results/auto-1797695620866/index.html) mất 186,1 giây. Hai tầng chạy tuần tự với 1 worker mỗi tầng. 37 mẫu đo ghi nhận CPU trung bình 26,32%, đỉnh 81%, Docker đỉnh 20,92%, RAM trống tối thiểu 4,74 GiB và ổ đĩa trống tối thiểu 28,28 GiB. Build, TypeScript E2E, Oxlint và 12/12 bài tự kiểm tra runner đạt. E2E chạy trên Chromium với dữ liệu cô lập, không thanh toán thật. Runner đã dọn container và giải phóng khóa.

[Kết quả từng bài](../test-results/auto-1797695620866/cases.json) · [Lỗi](../test-results/auto-1797695620866/bugs.json) · [Tổng hợp](../test-results/auto-1797695620866/summary.json)

Danh mục gồm 400 unit/component, 400 integration và 70 E2E. Còn 130 E2E để đạt mục tiêu 1.000 bài.
