# GiveAid – Báo cáo B14

## Hồi quy sau khi sửa

Chạy `run-automation.cmd -Suite all -NoOpen` trên môi trường riêng. [Báo cáo toàn bộ](../test-results/auto-1797745919475/index.html) ghi nhận 970/970 ID khác nhau đạt trong 20 lô, không bỏ qua hoặc sử dụng lại kết quả. Có 172 bài unit .NET, 228 bài Vitest, 400 bài integration và 170 bài Playwright Chromium. Riêng B14 đạt 50/50.

- B14-018 chỉ gửi một yêu cầu từ biểu mẫu. Hai yêu cầu độc lập cùng mã chiến dịch trả 201 và 400, chỉ tạo một bản ghi. Backend xử lý riêng xung đột chỉ mục duy nhất của slug.
- B14-036 chỉ gửi một yêu cầu thanh toán mô phỏng, ghi một giao dịch. Các bài thử lại sau mất phản hồi và thay đổi số tiền vẫn đạt.
- B14-001 kiểm tra nhãn NGO bằng tiếng Anh và tiếng Việt. B14-027 và các bài hoàn tất thanh toán kiểm tra chỉ có một vùng nội dung chính.

Thời gian 20 phút 49 giây. CPU trung bình 29,18%, cao nhất 91%. RAM trống tối thiểu 4,569 GiB. [Coverage](../test-results/auto-1797745919475/coverage.json) frontend đạt 42,67% dòng, 36,36% nhánh và 32,84% hàm. Lint còn cảnh báo có từ trước về cập nhật state trong effect tự điền thông tin tại DonatePage.tsx.

## Kết quả ban đầu trước khi sửa

Đã chạy hai lượt bằng `run-automation.cmd -Suite batch -Batch B14 -NoOpen`. Mỗi lượt có môi trường riêng, dùng tài khoản seed, SQL kiểm thử, Mailpit và MockCard. Chromium chạy 1 worker. Runner đã dọn container của hai lượt và giải phóng khóa. Không sửa mã nghiệp vụ.

| Vai trò | Mã | Phạm vi | Đạt lượt cuối |
| --- | --- | --- | ---: |
| Admin | 001–014 | Tìm, sửa và thay đổi trạng thái NGO, kiểm tra chương trình phụ thuộc, đối tác, thư viện ảnh | 14/14 |
| Nhà từ thiện | 015–025 | Phục hồi báo cáo và chứng nhận, gửi đề xuất, đăng ký chương trình và xem quyết định xét duyệt | 10/11 |
| Thành viên | 026–038 | Liên kết quyên góp, xác thực thẻ mẫu, ẩn danh, mất phản hồi, gửi lặp, chuyển sang cam kết tháng và chia sẻ | 12/13 |
| Khách | 039–050 | Tìm chương trình, lọc trạng thái, liên kết trực tiếp, tiếp tục sau đăng nhập, danh sách NGO và nhà tài trợ khi API gián đoạn | 12/12 |

[Lượt đầu](../test-results/auto-1797744967376/index.html) đạt 40/50. Đã chỉnh cách kiểm tra địa chỉ NGO, dấu ngoặc kép trong lời nhắn, phần tử hiển thị chiến dịch, trường chủ thẻ và phần tử nhận tiêu điểm trong cảnh báo. Tám bài liên quan đạt khi chạy lại. Hai bài gửi lặp được bổ sung đối chứng bằng chuột và kiểm tra kết quả lưu.

[Lượt cuối](../test-results/auto-1797745421605/index.html) đạt 48/50 (96%). Đủ 50 ID Playwright khác nhau, không bỏ qua, không dùng lại kết quả. [Từng bài](../test-results/auto-1797745421605/cases.json) · [Danh sách lỗi tự động](../test-results/auto-1797745421605/bugs.json) · [Tài nguyên](../test-results/auto-1797745421605/summary.json).

## Phân loại sau khi kiểm tra bằng chứng

Trong cả hai bài, nhấp đúp chuột bằng Playwright chỉ gửi một yêu cầu. Lỗi xảy ra khi gọi hai lần `click()` trên cùng nút trong một lượt JavaScript, trước khi giao diện kịp vô hiệu hóa nút. Đây là điều kiện mô phỏng, chưa tái hiện bằng nhấp đúp thông thường.

### B14-018 – Medium – Gửi đề xuất đồng thời trả HTTP 500

Nhà từ thiện mở biểu mẫu đề xuất, nhập tên mới và mô tả hợp lệ, gửi hai sự kiện đồng bộ. Kỳ vọng một lần tạo thành công. Hai POST tới `/api/donations/campaigns` trả 201 và 500. Sau tải lại có một đề xuất. [Log Donation](../test-results/e2e_46e35546d18a/Donation.log) dòng 3504 xác nhận vi phạm chỉ mục duy nhất `IX_Causes_Slug`. Cần chặn gửi lặp ở giao diện và xử lý xung đột tại API.

### B14-036 – Low – Xác nhận thanh toán gửi thừa yêu cầu

Thành viên chọn chiến dịch ACTIVE, nhập 19,25 USD và dùng thẻ mẫu. Hai sự kiện xác nhận đồng bộ phát ra hai POST tới `/api/donations`. Kỳ vọng một yêu cầu. Hai phản hồi có cùng mã giao dịch và hồ sơ chỉ có một dòng tương ứng. Không thấy ghi nhận quyên góp trùng. B14-034 và B14-035 cũng đạt khi thử lại sau mất phản hồi và khi thay đổi số tiền.

### Hai phát hiện giao diện ngoài tiêu chí chấm bài

- Low – Trang NGO tiếng Anh vẫn hiển thị “Chưa gán chiến dịch” khi chưa liên kết chiến dịch. Xem [AdminNgosPage.tsx](../frontend/src/pages/admin/AdminNgosPage.tsx#L409).
- Low – Trang quyên góp có hai vùng nội dung chính lồng nhau, có thể ảnh hưởng điều hướng bằng trình đọc màn hình. Xem [PublicLayout.tsx](../frontend/src/layouts/PublicLayout.tsx) và [DonatePage.tsx](../frontend/src/pages/DonatePage.tsx#L992). Chưa kiểm tra bằng trình đọc màn hình thực tế.

## Tài nguyên và giới hạn

Lượt cuối mất 356,674 giây gồm chuẩn bị, chạy và dọn dẹp. Playwright chạy khoảng 3,9 phút. Trong 70 mẫu, CPU trung bình 46,2%, đỉnh 100%, RAM trống thấp nhất 4,609 GiB, Docker cao nhất 19,45%, ổ đĩa trống thấp nhất 33,01 GiB.

Danh mục gồm 400 unit/component, 400 integration và 170 E2E, tổng 970/1.000. Chưa chạy lại 920 bài cũ hoặc đo lại coverage mã nguồn trong lượt này. TypeScript E2E, lint các tệp kiểm thử và runner, 12/12 bài kiểm tra kế hoạch runner đều đạt.
