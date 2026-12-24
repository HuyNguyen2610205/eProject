# GiveAid · Lô 01 · 19/12/2026

Lượt batch01-1797667179033 chạy 50 ID mới, 49 đạt, 1 thất bại, 0 bỏ qua. Dừng sau lô 01. Không thay đổi mã ứng dụng. Dùng jsdom, MemoryRouter, phiên giả và dữ liệu cục bộ, không kết nối DB, không gọi cổng thanh toán. Không kiểm chứng API hay E2E ở lượt này.

## Rà soát trước khi bổ sung

Dùng node scripts/pilot.mjs --inventory (pilot-1797666983756). Ghép danh sách theo runner, file và tên đầy đủ, 270 khóa khác nhau trùng khớp danh mục pilot-1797666474949. Đây là kiểm kê và đối chiếu phạm vi, không chạy lại 270 bài hoặc chứng minh mọi assertion đều độc lập về ngữ nghĩa.

| Nhóm | Đã có | Nhận xét |
|---|---:|---|
| xUnit | 122 | Đã có chính sách mật khẩu, trạng thái, giao dịch và chống trùng ở service. Không dùng chúng thay cho kiểm tra giao diện. |
| Integration | 35 | Có Gateway, SQL, message broker, phân quyền và thay đổi chiến dịch. Không dựng lại các service trong lô frontend. |
| Vitest | 90 | 18 file. p1Security có Luhn và mật khẩu thông thường, v22Features có 429 dạng số, contentLists có CSV cơ bản, campaignLifecycle có 5 trạng thái và ngày UTC. Ưu tiên các biên khác và điều hướng từng guard. |
| Playwright | 23 | 12 file Chromium, có phiên, phân trang và dữ liệu theo vai trò. Không nhân số bài theo trình duyệt. |

Sau bổ sung có 320 định danh, gồm 140 Vitest. Pilot là tập con đã có. Chưa kết luận 320 bài đạt.

## Kết quả

| ID | Nội dung | Đạt |
|---|---|---:|
| 001–014 | AdminRoute, GuestRoute, ProtectedRoute, trạng thái đang tải và URL quay lại | 14/14 |
| 015–022 | Chiến dịch cũ, độ ưu tiên trạng thái, hiển thị, phê duyệt, UTC | 8/8 |
| 023–030 | Thẻ mô phỏng, hạn dùng, CVV | 7/8 |
| 031–036 | Phản hồi và độ mạnh mật khẩu | 6/6 |
| 037–044 | HTTP 429, thời gian chờ và thông báo | 8/8 |
| 045–050 | CSV, dữ liệu có tiền tố công thức và thu hồi URL tải | 6/6 |

**B01-027 · ứng dụng · Low.** Với thẻ 02/28 và thời gian 2028-02-29T23:59:59.999Z, kỳ vọng còn hạn tới trước 00:00 UTC tháng kế tiếp, nhận false. Hàm isValidExpiryDate tại frontend/src/utils/cardValidation.ts lấy mốc 23:59:59.000 nên loại sớm 999 ms. DonatePage và DonationModal dùng chung hàm này. Đọc CardValidationHelper.cs thấy cùng cách tính của backend, chưa chạy kiểm thử backend cho lỗi này. Đề xuất so sánh nhỏ hơn đầu tháng tiếp theo sau khi được duyệt. Chưa đạt toàn bộ lô.

**Lỗi test đã xử lý.** Lượt batch01-1797667147145 có 3 truy vấn mơ hồ vì spinner và vùng chờ cùng mang role status. Đã đổi sang tìm nội dung trong vùng chờ và chạy lại 14 bài bằng lượt mới. Không tính thêm ID. Chưa phát hiện lỗi môi trường hay hạ tầng ảnh hưởng kết quả chính.

## Coverage V8

Dùng ánh xạ AST của Vitest 3.2.7, tính cả file chưa nạp. Chỉ đo 50 bài mới trên 151 file TS/TSX ứng dụng. Không suy ra coverage của 90 bài cũ. Mục tiêu tổng 85/75/85 và logic trọng yếu 90/85/90 chưa được chứng minh.

| Phạm vi | Line % | Branch % | Function % |
|---|---:|---:|---:|
| Frontend | 3,42 (145/4234) | 2,38 (126/5290) | 2,03 (29/1422) |
| AdminRoute | 100 | 87,5 | 100 |
| GuestRoute, ProtectedRoute, adminCsv và campaignLifecycle mỗi file | 100 | 100 | 100 |
| campaignResolution | 65,38 | 62,5 | 80 |
| cardValidation | 100 | 77,77 | 100 |
| passwordPolicy | 90,32 | 88,46 | 100 |
| rateLimit | 88,46 | 82,35 | 100 |

## Runner và phục hồi

- Từ thư mục gốc dùng node scripts/batch01.mjs để chạy riêng lô 01. Thêm --pauseFirst để dừng sau file đầu. Dùng node scripts/batch01.mjs --resume=batch01-1797667179033 để đọc lại lượt chính. Lượt đã đủ ID chỉ tổng hợp lại và giữ mã thoát 1 nếu còn lỗi. npm --prefix frontend run test:coverage dành cho toàn bộ Vitest, chưa chạy trong lô này.
- Một worker, khởi động giám sát 30 giây, bài 10 giây, hook và teardown 15 giây, giới hạn 60 giây không có tiến triển, 300 giây chạy lô trừ thời gian nhóm đã ghi nhận. Chờ monitor tối đa 15 giây trước khi dừng cây tiến trình. Không thay timeout backend và Playwright.
- Ghi sự kiện đầu và cuối mỗi ID. Checkpoint nguyên tử theo file sau khi Vitest kết thúc và có kết quả cùng coverage. Sau 14 ID đã dừng, tiếp tục 36 ID còn lại. Đối chiếu 100 sự kiện, mỗi ID đúng một đầu và một cuối, không lặp trong lượt chính. Trên bản sao batch01-1797667224541 làm hỏng summary.json và tổng hợp lại, khớp toàn bộ trừ mã lượt, giữ nguyên lỗi.
- Nếu mất worker giữa file, file chưa có checkpoint phải chạy lại trọn nhóm để bảo toàn coverage, giữ bằng chứng attempt cũ. Không tái sử dụng cơ chế này cho giao dịch có ghi dữ liệu. Chưa thử cưỡng bức mất worker, mất điện hay timeout thật. Manifest thay đổi hoặc bằng chứng không hợp lệ sẽ chặn resume.
- 12,58 giây tổng thời gian ba nhóm, gồm chạy Vitest và tạo coverage từng nhóm, không gồm khởi động monitor, chờ duyệt, dựng HTML tổng và dọn cuối. Bài dài nhất 47,76 ms. 5 mẫu máy trong hai phiên, CPU trung bình 24,6%, đỉnh 34%, RAM trống thấp nhất 7,968 GiB, Docker tối đa 4,22%, đĩa trống tối thiểu 30,78 GiB. Mẫu 5 giây có thể bỏ sót đỉnh ngắn. Ba container dev còn nguyên. Không tăng worker.
- Typecheck frontend và oxlint trên file test, cấu hình Vitest và runner đạt. Báo cáo nằm trong test-results/batch01-1797667179033 gồm summary.json, coverage/index.html, coverage/coverage-summary.json, các commit và thư mục attempt. Dữ liệu cục bộ có thể không đi kèm Git.
