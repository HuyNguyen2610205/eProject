# GiveAid · B02 · 50 bài Identity

Chạy riêng bằng `node scripts/automation.mjs --batch=02` từ thư mục gốc. Hai lượt auto-1797669278072 và auto-1797669356854 đều đạt 48/50, lỗi 2, không bỏ qua hoặc dùng kết quả từ checkpoint. Đối chiếu từng ID, trạng thái và coverage khớp giữa hai lượt. Lượt sau xác nhận lại sau khi tách hàm kiểm kê .NET của runner. Mã thoát 1 đúng với hai bài lỗi.

| ID | Nội dung | Đạt |
|---|---|---:|
| B02-001 đến 024 | Vai trò, ma trận quyền, bảo vệ admin cuối, thu hồi phiên, audit | 24/24 |
| B02-025 đến 044 | Gửi đơn, xem trạng thái, lọc, phê duyệt và từ chối hồ sơ | 18/20 |
| B02-045 đến 050 | Định danh, email, danh sách vai trò và quyền của phiên | 6/6 |

## Hai lỗi ứng dụng cần xem xét

**B02-041 · đề xuất High.** Khi phê duyệt hồ sơ Pending, [bài kiểm tra](../backend/Tests/GiveAid.Tests/Batch02/ReviewTests.cs#L231) mô phỏng UserManager trả IdentityResult.Failed với ConcurrencyFailure. Đã xác minh không có quyền Philanthropist nhưng đọc lại hồ sơ thấy Approved. Mong đợi giữ Pending và báo thất bại. [Controller](../backend/Services/Identity/Identity.Api/Controllers/PhilanthropistRequestsController.cs#L187) đổi trạng thái và không kiểm tra kết quả AddToRoleAsync trước khi lưu. Đây là lỗi xử lý kết quả thất bại được mô phỏng, chưa đo tần suất xảy ra với SQL thật.

**B02-044 · đề xuất High.** [Bài kiểm tra](../backend/Tests/GiveAid.Tests/Batch02/ReviewTests.cs#L277) duyệt thành công rồi gọi từ chối trên cùng hồ sơ, tương ứng một quyết định cũ gửi muộn. Tài khoản vẫn giữ quyền Philanthropist trong khi hồ sơ đổi thành Rejected. Mong đợi từ chối thao tác đã lỗi thời và giữ Approved. [Controller](../backend/Services/Identity/Identity.Api/Controllers/PhilanthropistRequestsController.cs#L249) không kiểm tra trạng thái trước khi đổi. Giao diện chỉ hiện nút từ chối cho Pending. Đã tái hiện tuần tự ở controller, chưa chạy đồng thời qua HTTP.

Hai lỗi ảnh hưởng tính nhất quán giữa quyền và quyết định duyệt. Đề xuất chặn nghiệm thu luồng xét duyệt cho đến khi xử lý. Chưa sửa mã nghiệp vụ. Báo cáo tự động lưu nguyên trạng thái chưa phân loại, phân tích thủ công ở đây.

## Độ bao phủ

Đối chiếu Coverlet của lượt 320 bài auto-1797668643418 với lượt đầu B02 theo điểm đo của Identity.Api.dll. Mẫu số trùng nhau. Cột gộp lấy hợp các điểm đã chạy, bao gồm đường đi của bài lỗi. Đây là phép tổng hợp hai lượt, chưa chạy liền 370 bài.

| Phạm vi | Dòng trước → gộp | Nhánh trước → gộp | Phương thức trước → gộp |
|---|---:|---:|---:|
| Identity.Api | 42,78 → 54,26% | 36,24 → 49,55% | 56,20 → 77,62% |
| RoleService | 20,90 → 94,53% | 19,35 → 90,32% | 8,70 → 82,61% |
| PhilanthropistRequestsController | 0 → 100% | 0 → 84,29% | 0 → 100% |
| CurrentUserExtensions | 0 → 100% | 0 → 100% | 0 → 100% |

Riêng B02 đạt 17,10% dòng, 14,65% nhánh và 30,90% phương thức của Identity. Chưa đạt mục tiêu toàn service. Dữ liệu nằm trong test-results/auto-1797669278072/coverage-comparison.json, mỗi bộ ba là số điểm đã chạm, tổng số điểm và phần trăm.

## Môi trường và giới hạn

Mỗi bài có EF Core InMemory riêng, dùng ASP.NET Identity và gọi trực tiếp service hoặc controller. Không kiểm chứng middleware phân quyền, giao dịch SQL hoặc trình duyệt. Không dùng dữ liệu thật và không thanh toán. Một testhost .NET để tránh Coverlet ghi đồng thời. Lượt xác nhận mất 40,86 giây, CPU trung bình 19,75%, đỉnh 50%, RAM trống thấp nhất 7,223 GiB, Docker cao nhất 4,24%, đĩa trống tối thiểu 29,48 GiB trên 8 mẫu. Không còn khóa runner. Backend build, lint runner và 3 bài tự kiểm tra bộ điều phối đạt.

Danh mục hiện có 370 ID phân biệt, còn 630 nếu giữ được toàn bộ. Lệnh `--trial` giữ phạm vi 320 bài cũ. Không chạy lô tiếp theo.
