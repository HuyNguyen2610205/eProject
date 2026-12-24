# B04 – Kiểm thử tích hợp Gateway và Identity

Chạy `node scripts/automation.mjs --batch=04` hai lượt độc lập, một worker, SQL Server và dịch vụ phụ trợ trong Testcontainers. Mỗi lượt dùng tài khoản giả, không thanh toán và không tái sử dụng checkpoint. Sau kiểm thử, các container tạm đã thoát. Mã nghiệp vụ giữ nguyên.

| Phạm vi | ID | Đạt mỗi lượt | Trượt |
|---|---|---:|---|
| Đăng ký và xét duyệt nhà từ thiện | 001–018 | 17/18 | B04-017 |
| Vai trò và quyền | 019–032 | 14/14 | |
| Danh sách và khóa thành viên | 033–042 | 9/10 | B04-041 |
| Hồ sơ cá nhân | 043–050 | 8/8 | |

## Hai lỗi ứng dụng còn mở

- **B04-017 · Medium**. Hai admin đăng nhập riêng cùng gửi PUT tới `/api/users/philanthropist-requests/{id}/approve` cho cùng hồ sơ chờ duyệt. Cả hai lượt đều có một HTTP 200 và một HTTP 500. Mong đợi yêu cầu thứ hai trả lỗi nghiệp vụ 400 hoặc xung đột 409. SQL xác nhận đã cấp vai trò và chỉ có một bản ghi xét duyệt. Cần kiểm tra đoạn cấp quyền trong `PhilanthropistRequestsController.cs` và xử lý xung đột giao dịch. Chưa xác định ngoại lệ gốc.
- **B04-041 · High**. Admin gửi PUT tới `/api/users/{id}/lock?days=-1` cho thành viên đang hoạt động. Cả hai lượt đều trả HTTP 200, SQL có IsActive=false dù LockoutEnd đã qua. Tài khoản bị vô hiệu hóa và có thể bị bỏ sót khi lọc tài khoản đang khóa. Mong đợi HTTP 400 và dữ liệu giữ nguyên. `UserService.LockUserAsync` cộng trực tiếp số ngày rồi đặt IsActive=false.

Hai lỗi chặn nghiệm thu các luồng liên quan. Không có dấu hiệu mất cô lập hoặc quá tải cần dừng các bài độc lập. Không ghi nhận lỗi test hoặc hạ tầng trong hai lượt.

## Tài nguyên và bằng chứng

| Thư mục trong test-results | Đạt / trượt / bỏ qua | Giây | CPU TB / đỉnh | RAM trống thấp nhất | RAM Docker đỉnh | Đĩa trống thấp nhất |
|---|---|---:|---|---:|---:|---:|
| [auto-1797671426540](../test-results/auto-1797671426540/index.html) | 48 / 2 / 0 | 55,96 | 44,27% / 85% | 4,986 GiB | 20,94% | 28,81 GiB |
| [auto-1797671512338](../test-results/auto-1797671512338/index.html) | 48 / 2 / 0 | 48,49 | 17,33% / 49% | 4,966 GiB | 20,89% | 28,81 GiB |

Số liệu lấy từ 11 và 9 mẫu theo thứ tự trên. Mỗi thư mục có summary.json, bugs.json và kết quả TRX trong thư mục attempt. Runner trả mã 1 vì có bài trượt. Phân loại thủ công ở trên bổ sung cho bugs.json thô.

## Coverage và tiến độ

Gộp các điểm đã thực thi trong báo cáo backend của lượt 420 bài `auto-1797670337224` và lượt B04 đầu tiên. [Dữ liệu gộp](../test-results/auto-1797671426540/combined/coverage.json) bao gồm cả đường chạy của bài trượt.

| Module | Dòng | Nhánh | Phương thức |
|---|---|---|---|
| Identity | 54,38% → 56,92% | 49,78% → 52,64% | 77,72% → 80,63% |
| Gateway | 48,84% giữ nguyên | 16,67% giữ nguyên | 3,85% giữ nguyên |

Danh mục có 470 ID khác nhau. Đã kiểm tra lập kế hoạch bằng log dò test thực tế cho 362 unit/component, 85 integration và 23 E2E. Chỉ chạy B04 trong đợt này. Năm bài tự kiểm tra runner đều đạt và được tính riêng. Còn 530 bài để đạt mục tiêu 1.000.
