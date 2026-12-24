# GiveAid – Kết quả B09

Chạy `run-automation.cmd -Suite batch -Batch B09 -NoOpen` trên môi trường integration cô lập. Dữ liệu SQL tạo riêng theo từng bài, thanh toán mô phỏng. Chỉ chạy B09 và thử lại bài lỗi. Runner đã dò 720 bài trong 16 lô, còn 280 bài theo kế hoạch.

| Phạm vi | Đạt | Trượt |
| --- | ---: | ---: |
| B09-001–020 · NGO, liên kết danh mục, bộ nhớ đệm và phân quyền | 20 | 0 |
| B09-021–040 · Help Desk, quyền sở hữu, tìm kiếm, phân trang và lịch sử | 19 | 1 |
| B09-041–050 · Báo cáo tác động, đối soát, phí và làm tròn | 10 | 0 |
| Tổng | 49 | 1 |

## B09-028 · Lỗi ứng dụng · Low

Đăng nhập admin, có ít nhất một yêu cầu hỗ trợ, gọi `GET /api/content/queries/admin/all?page=30000000&pageSize=100`. Cả lượt đầu và lượt riêng đều trả HTTP 500. Kỳ vọng HTTP 400 hoặc HTTP 200 với danh sách rỗng.

[QueryService.cs](../backend/Services/Content/Content.Api/Services/Implementations/QueryService.cs#L82) tính vị trí bắt đầu bằng phép nhân Int32. Kết quả toán học 2.999.999.900 vượt giới hạn Int32. Đây là nguyên nhân khả dĩ theo mã nguồn. Mức Low vì cần số trang cực lớn trên API cũ. API `admin/inbox` có giới hạn trang và đã đạt B09-031. Chưa chỉnh mã nghiệp vụ.

## Coverage tích lũy

Gộp dữ liệu Coverlet của lượt 670 bài `auto-1797687068363` với lượt B09, bao gồm nhánh đã thực thi trong bài lỗi, không tính lượt thử lại. Không thiếu tệp coverage.

| Branch Coverage | Trước | Sau |
| --- | ---: | ---: |
| NgoService | 42/62 | 62/62 |
| NgosController | 11/18 | 17/18 |
| QueriesController | 32/52 | 40/52 |
| QueryService | 23/28 | 25/28 |
| PhilanthropyMetricsController | 14/26 | 14/26 |
| Content.Api | 342/646 (52,94%) | 378/646 (58,51%) |

Content.Api tăng độ bao phủ dòng từ 84,56% lên 86,64%, phương thức từ 90,02% lên 91,48%. Các kịch bản tác động xác minh thêm quy tắc tính toán nhưng chưa đi qua nhánh mới của controller.

## Thực thi

Lượt chính mất 52,7 giây, 1 worker, 10 mẫu tài nguyên, 0 bỏ qua, 0 dùng lại. CPU trung bình 21,2%, cao nhất 43%. CPU Docker cao nhất 21,15%. RAM trống tối thiểu 6,29 GiB, ổ đĩa trống tối thiểu 32,29 GiB. Build không có lỗi hay cảnh báo. 11/11 bài tự kiểm tra runner và Oxlint đạt.

Lượt riêng mất 55,7 giây với `run-automation.cmd -Suite retry -RunId auto-1797687858163 -NoOpen`.

Xem [HTML B09](../test-results/auto-1797687858163/index.html), [HTML chạy lại](../test-results/auto-1797687918869/index.html) và [coverage gộp](../test-results/auto-1797687858163/combined/coverage.json).
