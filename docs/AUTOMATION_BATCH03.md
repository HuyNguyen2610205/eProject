# GiveAid · B03 · 50 bài frontend

Chạy từ thư mục gốc bằng `node scripts/automation.mjs --batch=03`. Hai lượt auto-1797670145254 và auto-1797670195533 đều chạy mới đủ 50 ID, 48 đạt, 2 thất bại, 0 bỏ qua. Đã đối chiếu từng ID và trạng thái. Mã thoát 1 do lỗi kiểm thử chức năng. Không sửa mã ứng dụng.

| ID | Phạm vi | Đạt |
|---|---|---:|
| B03-001 đến 016 | Khởi tạo phiên, đổi tài khoản, đăng ký, đăng xuất, phản hồi đến muộn, cache riêng | 15/16 |
| B03-017 đến 023 | Yêu cầu khôi phục mật khẩu, giới hạn gửi, thử lại | 7/7 |
| B03-024 đến 034 | Đặt lại mật khẩu, xử lý URL, quyền riêng tư, kiểm tra dữ liệu và điều hướng | 10/11 |
| B03-035 đến 050 | Thao tác chiến dịch, hộp thoại, cập nhật cache, lỗi 403/409, gửi trùng, thử lại | 16/16 |

## Phát hiện

**B03-016 · đề xuất High · quản lý phiên frontend.** [Bài kiểm tra](../frontend/src/__tests__/batch03/session.test.tsx) bắt đầu đăng nhập, giữ phản hồi, gọi đăng xuất và đợi hoàn tất, sau đó mới trả phản hồi đăng nhập thành công. Mong đợi vẫn đăng xuất và không còn access token trong bộ nhớ. Thực tế cả trạng thái đăng nhập và sự hiện diện của token đều là true. [AuthProvider](../frontend/src/context/AuthContext.tsx#L64) ghi kết quả đăng nhập sau khi chờ API mà không đối chiếu số phiên như khi tải hồ sơ. Đã xác nhận ở mức provider bằng phản hồi mô phỏng. Chưa chứng minh người dùng có thể tạo đúng thứ tự này qua giao diện hoặc máy chủ sẽ chấp nhận token cũ. Cần xác minh thêm bằng trình duyệt và dịch vụ thật trong môi trường test trước khi kết luận phạm vi ảnh hưởng.

**B03-034 · đề xuất Medium · thông báo khôi phục mật khẩu.** [Bài kiểm tra](../frontend/src/__tests__/batch03/recovery.test.tsx) gửi biểu mẫu hợp lệ và mô phỏng HTTP 429 với Retry-After bằng 17 giây. Mong đợi thông báo giới hạn tần suất và thời gian chờ như trang quên mật khẩu. [Trang đặt lại mật khẩu](../frontend/src/pages/ResetPasswordPage.tsx#L103) dùng thông báo resetPassword.invalidLink chung cho mọi phản hồi lỗi dưới 500. Chưa có bằng chứng liên kết bị vô hiệu hóa ở backend.

Phân loại trên là đánh giá thủ công. Báo cáo tự động giữ nguyên bằng chứng gốc. Các bài chạy Vitest trên jsdom với API mô phỏng. Không gửi email, thay đổi dữ liệu thật hay thực hiện thanh toán.

## Coverage frontend

Hợp các điểm đo V8 của lượt auto-1797669496450 và lượt xác nhận B03, không cộng lượt lặp. Đường đi làm bài thất bại vẫn được tính coverage. Riêng B03 chạm 7,77% dòng, 3,83% nhánh và 4,99% hàm trên toàn frontend.

| Phạm vi | Dòng trước → gộp | Nhánh trước → gộp | Hàm trước → gộp |
|---|---:|---:|---:|
| Toàn frontend | 35,89 → 40,62% | 30,37 → 33,00% | 29,11 → 32,06% |
| AuthContext | 0 → 98,68% | 0 → 79,62% | 0 → 100% |
| ForgotPasswordPage | 0 → 100% | 0 → 94,44% | 0 → 100% |
| ResetPasswordPage | 0 → 93,10% | 0 → 83,78% | 0 → 100% |
| CampaignActionDialog | 4,16 → 100% | 0 → 100% | 0 → 100% |

## Tài nguyên và bằng chứng

Hai worker, 5 mẫu mỗi lượt. Lượt đầu mất 26,03 giây, CPU trung bình 47,6%, đỉnh 93%, RAM trống thấp nhất 8,236 GiB. Lượt xác nhận mất 25,88 giây, CPU trung bình 25,6%, đỉnh 33%, RAM trống thấp nhất 8,34 GiB. Docker tối đa 4,24%, đĩa trống ít nhất 29 GiB. Không tăng worker. Không ghi nhận quá tải kéo dài. Typecheck ban đầu phát hiện thiếu slug trong dữ liệu mẫu, đã bổ sung vào test. Typecheck và lint cuối cùng đạt, 4 kiểm tra runner đạt. Không còn khóa điều phối sau khi chạy.

Bằng chứng tại `test-results/auto-1797670195533/` gồm index.html, bugs.json, cases.json, coverage/index.html và coverage-comparison.json. Danh mục có 420 ID phân biệt, còn 580. Chưa chạy gộp 420 bài. Lệnh --current giữ nguyên 370 bài trước đó. Không chạy lô tiếp theo.
