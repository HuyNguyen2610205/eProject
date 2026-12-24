# B05 – Gateway

Chạy `node scripts/automation.mjs --batch=05` từ thư mục gốc. Một worker chạy 50 bài xUnit qua TestServer với middleware Gateway và YARP thật. Mỗi bài có host riêng. Bộ chuyển tiếp trong bộ nhớ ghi nhận yêu cầu và mô phỏng phản hồi dịch vụ. Bộ giới hạn dùng kho trong bộ nhớ của Development. Không truy cập cơ sở dữ liệu, thanh toán thật hoặc gửi email. Không thay đổi mã nghiệp vụ.

| ID | Phạm vi | Đạt lượt cuối |
|---|---|---:|
| B05-001 đến 010 | Health, đường dẫn không tồn tại, CORS, preflight, phản hồi 401 và 403 | 10/10 |
| B05-011 đến 021 | Phiên hết hạn, nhận diện người dùng, vai trò, quyền, issuer và audience | 11/11 |
| B05-022 đến 032 | Phân quyền và định tuyến, tham số truy vấn, cookie | 11/11 |
| B05-033 đến 042 | Hạn mức đăng nhập, email, tra cứu, hỗ trợ, hạn mức chung và Retry-After | 10/10 |
| B05-043 đến 050 | Unicode, cookie, lỗi dịch vụ, phục hồi kết nối, tệp nhị phân | 8/8 |

## Kết quả và phân loại

| Báo cáo | Đạt | Trượt | Bỏ qua | Thời gian |
|---|---:|---:|---:|---:|
| [Lượt đầu](../test-results/auto-1797672629976/index.html) | 45 | 5 | 0 | 45,87 giây |
| [Sau hiệu chỉnh bài test](../test-results/auto-1797672726363/index.html) | 50 | 0 | 0 | 36,19 giây |
| [Sau bổ sung kiểm soát thời điểm bắt đầu](../test-results/auto-1797672786328/index.html) | 50 | 0 | 0 | 31,29 giây |

B05-034, 036, 038 và 040 ban đầu kỳ vọng Retry-After bằng gần cả thời lượng cửa sổ. Đã đối chiếu với RedisFixedWindowStore và sửa test để kiểm tra thời gian còn lại đến ranh giới khung cố định theo Unix time. B05-042 ban đầu dùng cấu hình Development 50 lượt/phút khi kiểm tra giá trị mặc định 3 lượt/5 phút. Đã bỏ hai giá trị ghi đè trong host riêng của ca này. Các bài hạn mức tránh bắt đầu chuỗi yêu cầu trong giây cuối phút. Không ghi nhận lỗi ứng dụng, môi trường hay hạ tầng. Chưa kiểm tra Redis phân tán hoặc dịch vụ thật trong B05.

Lượt cuối không dùng lại checkpoint. Sáu mẫu ghi nhận CPU trung bình 34,5%, đỉnh 66%, RAM trống tối thiểu 7,105 GiB, mức sử dụng bộ nhớ Docker cao nhất 4,48%, đĩa trống tối thiểu 28,58 GiB. Build không có lỗi hoặc cảnh báo. Sáu bài tự kiểm tra runner và lint các script thay đổi đều đạt.

## Coverage

So sánh [lượt 470 bài trước](../test-results/auto-1797671669449/coverage.json) với [coverage backend gộp thêm B05](../test-results/auto-1797672786328/combined/coverage.json). Đếm hợp các điểm được thực thi trong dữ liệu Coverlet.

| Phạm vi | Dòng | Nhánh | Phương thức |
|---|---|---|---|
| Gateway Program.cs | 210/218 → 218/218 | 45/64 → 54/64 | 1/1 giữ nguyên |
| ApiGateway.dll | 48,84% → 50,70% | 16,67% → 20% | 3,85% giữ nguyên |

OpenApiXmlCommentSupport.generated.cs có 212 dòng, 206 nhánh và 25 phương thức chưa được chạy. Báo cáo module vẫn bao gồm mã tự sinh. Còn 10 nhánh chưa phủ trong Program.cs.

Runner đã lập được danh mục 520 ID từ log dò test, gồm 362 unit/component, 135 integration và 23 E2E trong 12 lô. Đợt này chỉ chạy B05. Còn 480 bài đến mục tiêu 1.000.
