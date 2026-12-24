# GiveAid · Chạy thử 320 bài ngày 19/12/2026

Lượt `auto-1797667630534` đã hoàn thành tám lô, 320 ID duy nhất. Lượt chính có 318 đạt, 2 lỗi và 0 bỏ qua. Một lỗi do runner đã được xác minh lại riêng. Còn một lỗi ứng dụng. Không thay đổi mã nghiệp vụ, DB chính hoặc cấu hình production.

| Nhóm | Đạt lần đầu | Lỗi lần đầu | Ghi chú |
|---|---:|---:|---|
| Frontend Vitest | 138/140 | 2 | 21 file, kiểm tra lại 3/3 bài trong components.test.tsx đạt |
| Unit .NET | 122/122 | 0 | Chia nhóm theo phương thức, giữ các dòng dữ liệu cùng nhau |
| API/integration | 35/35 | 0 | Testcontainers cô lập |
| Chromium | 23/23 | 0 | 1 worker, E2E riêng cho admin, nhà từ thiện, thành viên và khách |
| Tổng | 318/320 | 2 | Sau đối chiếu từng ID có 319 đạt, 1 lỗi. Chưa có lượt chạy liền 319/320 trên runner cuối |

## Phát hiện

1. **B01-027 · ứng dụng · Low.** Thẻ mô phỏng 02/28 được kiểm tra vào 2028-02-29T23:59:59.999Z. Kỳ vọng còn hạn đến trước đầu tháng kế tiếp, nhận false. Hàm isValidExpiryDate lấy mốc 23:59:59.000 UTC. Chưa sửa. Bài này chỉ xác nhận lỗi frontend.
2. **vitest-d5f7d5627577ed22 · runner · Medium.** Bài kiểm tra liên kết Mailpit trong AppHeader kỳ vọng cổng 8025 nhưng runner đã truyền cổng 18025 của E2E. Đã giới hạn cấu hình 18025 cho build E2E. Chạy lại riêng file qua adapter với cấu hình unit mặc định, 3/3 đạt. Lưu kết quả gốc và lần kiểm tra lại riêng biệt.
3. Preflight đầu tiên dừng trước khi cấp bài do Docker events không hỗ trợ trường ID trong mẫu định dạng. Đã dùng đầu ra JSON và chạy lại có giám sát. Không tính lượt này vào 320 bài.

## Bằng chứng điều phối

- Khởi chạy `node scripts/automation.mjs --trial --pause-after=1`, sau đó `node scripts/automation.mjs --resume=auto-1797667630534`. Đã giữ 50 kết quả đầu. Đối chiếu 320 lần giao ID duy nhất với 320 kết quả trong 34 nhóm. Lỗi không ngăn các nhóm độc lập chạy tiếp.
- Dùng bản sao checkpoint hỏng và nhật ký chính để xác minh phục hồi đầy đủ cả hai lỗi, từ chối khi build khác hoặc mất nhật ký. Không mô phỏng mất điện hay OOM thật. Đã thử logic tăng, giảm, dừng bằng mẫu tài nguyên giả và chia 1.000 ID giả thành 20 lô. Không tính dữ liệu giả vào kết quả.
- Hai worker unit, một worker integration và một worker E2E. Không tăng số worker trong lượt này. Lô 01–06 có lần lượt 50, 50, 50, 50, 50, 12 ID. Lô 07 có 35 và lô 08 có 23 ID. Thời gian tổng 405,51 giây gồm hai lần chuẩn bị và khoảng dừng. Integration mất 64,85 giây và E2E gồm dựng, chạy và dọn mất 141,97 giây.
- 80 mẫu, CPU trung bình 30,69%, đỉnh 86%, RAM trống thấp nhất 4,573 GiB, Docker tối đa 22,46%, đĩa trống thấp nhất 30,67 GiB. Mẫu 5 giây có thể bỏ sót đỉnh ngắn. Sau E2E không còn listener trên 11 cổng và chỉ còn 3 container dev ban đầu.
- Sau lượt chính đã giới hạn một testhost .NET ghi vào cùng DLL khi thu Coverlet, bổ sung gộp coverage, kiểm tra phục hồi và giữ báo cáo khi từ chối resume. Đã kiểm tra hàm tổng hợp và khôi phục trên artifact thật. Typecheck frontend, lint các file JavaScript và reporter, kiểm tra cú pháp và 2 bài kiểm tra runner đều đạt. Build frontend và backend đạt trong lượt chính.

## Coverage của lượt chính

| Phạm vi | Line % | Branch % | Function hoặc Method % |
|---|---:|---:|---:|
| Frontend | 35,87 | 30,28 | 29,04 |
| Content | 67,18 | 25,47 | 70,98 |
| Donation | 80,94 | 44,22 | 90,60 |
| GiveAid.Shared | 83,39 | 37,57 | 91,84 |
| Identity | 39,48 | 17,00 | 53,04 |
| Notification | 68,23 | 22,79 | 73,62 |
| ApiGateway | 48,84 | 16,67 | 3,85 |

Chưa đạt tiêu chí coverage. Số liệu .NET dùng các điểm đo trong Coverlet, có khả năng sai lệch do nhiều testhost chạy song song trên cùng bản build ở lượt đầu. Không gộp E2E hoặc lượt kiểm tra lại vào coverage.

## Phạm vi và giới hạn

[Hướng dẫn chạy](AUTOMATION_TEST_RUNBOOK.md). Lệnh thử là `node scripts/automation.mjs --trial`. Lệnh mặc định chặn khi thiếu danh mục 1.000 bài. Còn cần thêm 680 tình huống nếu giữ đủ 320 bài. Chưa chứng minh ma trận vai trò, quan hệ phụ thuộc hoặc khả năng chịu tải cho toàn bộ 1.000 bài. Thực tế runner cấp và xác nhận theo nhóm fixture, không dừng giữa từng ID của tiến trình con khi áp lực nhẹ. Nếu gián đoạn trong một nhóm có ghi dữ liệu, phải đối soát trước khi chạy lượt sạch. Cleanup từng bài phụ thuộc fixture của suite. Chưa kiểm chứng mất worker giữa giao dịch.

Bằng chứng cục bộ ở `test-results/auto-1797667630534/` gồm index.html, cases.json, bugs.json, summary.json, coverage.json, coverage/index.html, recheck-1797668070866/summary.json và recovery-check-1797668117248/proof.json. Sau khi runner thay đổi, dùng lượt mới vì resume yêu cầu dấu vân tay khớp.
