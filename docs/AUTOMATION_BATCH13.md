# GiveAid – Báo cáo B13

Chạy `run-automation.cmd -Suite batch -Batch B13 -NoOpen` hai lượt trên Chromium. Runner nhận diện 920 bài và chọn 50 ID khác nhau từ B13-001 đến B13-050. Lượt cuối đạt 50/50, không bỏ qua và không dùng lại kết quả. Không chạy lại 870 bài trước.

| Vai trò | ID | Luồng kiểm thử | Đạt lượt cuối |
| --- | --- | --- | ---: |
| Admin | 001–014 | Lọc và xuất CSV, ẩn danh, lịch sử, liên kết biên lai, phản hồi Help Desk, đổi chế độ xem chiến dịch | 14/14 |
| Nhà từ thiện | 015–025 | Gửi lại bản nháp, duyệt và lưu trữ, tách đóng góp cá nhân khỏi tiền chiến dịch, chứng nhận, phân quyền | 11/11 |
| Thành viên | 026–038 | Biên lai và cam kết hằng tháng, làm mới, tra cứu theo quyền sở hữu, sự kiện, hồ sơ, mật khẩu, đơn nhà từ thiện | 13/13 |
| Khách | 039–050 | Khôi phục tài khoản, quay lại sau đăng nhập, chiến dịch đã kết thúc, sắp xếp, tra cứu từ email, thử lại sau gián đoạn | 12/12 |

## Phân loại kết quả

[Lượt đầu](../test-results/auto-1797743872527/index.html) đạt 47/50. B13-005 đến B13-007 dùng chung bộ chọn đếm 16 hàng của toàn trang thay vì 1 hàng của bảng nhà tài trợ. Đã giới hạn bộ chọn trong vùng Donor results và chờ phản hồi bộ lọc 30 ngày trước khi mở lịch sử. Đây là lỗi mã kiểm thử. Không sửa mã nghiệp vụ.

[Lượt chạy lại](../test-results/auto-1797744237675/index.html) không ghi nhận bug ứng dụng trong phạm vi B13. Xem [từng bài](../test-results/auto-1797744237675/cases.json), [tài nguyên](../test-results/auto-1797744237675/summary.json) và [danh sách lỗi](../test-results/auto-1797744237675/bugs.json).

Thời gian toàn lượt 247,445 giây, riêng Playwright khoảng 2,7 phút với 1 worker. Trong 49 mẫu, CPU trung bình 39,53%, đỉnh 96%, RAM trống thấp nhất 5,811 GiB, Docker cao nhất 19,29%, ổ đĩa trống thấp nhất 33,28 GiB.

Mỗi lượt có dữ liệu riêng, thanh toán MockCard và Mailpit. Runner đã gỡ container E2E của hai lượt và giải phóng khóa. Các tình huống gián đoạn dùng phản hồi 503 mô phỏng trong Playwright. Bài in biên lai kiểm tra lệnh in và nội dung được chọn, không kiểm tra bố cục PDF.

Danh mục đạt 920/1.000 bài, gồm 400 unit/component, 400 integration và 120 E2E. Còn 80 bài theo kế hoạch. Tỷ lệ này đo số lượng bài đã xây dựng. Lô E2E riêng không đo lại độ bao phủ dòng, nhánh hoặc hàm.
