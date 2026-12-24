# GiveAid – Kết quả B10

Chạy riêng B10 bằng `run-automation.cmd -Suite batch -Batch B10 -NoOpen` với 1 worker và dữ liệu Identity cô lập. Không sửa mã nghiệp vụ. Danh mục hiện có 770 bài, 17 lô, còn 230 bài theo kế hoạch. Lượt này không chạy lại 720 bài cũ.

| Phạm vi | Kết quả cuối |
| --- | ---: |
| B10-001–012 · Vai trò, cấp và thu hồi quyền, dữ liệu sau đăng nhập | 12/12 |
| B10-013–024 · Thành viên, khóa tài khoản, tìm kiếm và phân trang | 12/12 |
| B10-025–042 · Đăng ký đồng thời, xác thực email, khôi phục và phiên đăng nhập | 18/18 |
| B10-043–050 · Hồ sơ, tài khoản bị khóa hoặc xóa và đồng bộ giữa thiết bị | 8/8 |

[Lượt đầu](../test-results/auto-1797691498603/index.html) đạt 48/50 sau 95,5 giây. B10-034 và B10-035 trả HTTP 404 do mã test gọi sai đường dẫn gửi lại thư xác thực. Đã sửa đường dẫn trong AccountTests.cs thành `/api/auth/resend-verification-email` theo controller và frontend, giữ nguyên các điều kiện kiểm tra.

[Lượt chạy lại](../test-results/auto-1797691605791/index.html) đạt 50/50 sau 68,2 giây. Có 50 ID riêng biệt, không bỏ qua, không dùng lại kết quả. Không phát hiện lỗi ứng dụng trong phạm vi B10. Build không lỗi, không cảnh báo. 12/12 bài tự kiểm tra runner và Oxlint trên các tệp JavaScript đã sửa đều đạt.

## Coverage

Gộp dữ liệu Coverlet của lượt 720 bài `auto-1797690365817` và lượt B10 đạt 50/50, không tính lượt đầu của B10. Không thiếu tệp coverage. Xem [JSON tích lũy](../test-results/auto-1797691605791/combined/coverage.json).

| Branch Coverage | Trước | Sau |
| --- | ---: | ---: |
| RolesController | 14/24 | 17/24 |
| AuthController | 53/90 | 59/90 |
| AuthService | 98/150 | 113/150 |
| UsersController | 8/12 | 9/12 |
| UserService | 35/40 | 37/40 |
| Identity.Api | 521/920 (56,63%) | 552/920 (60,00%) |

Identity.Api tăng độ bao phủ dòng từ 58,57% lên 60,28% và phương thức từ 82,32% lên 83,54%.

## Tài nguyên lượt cuối

13 mẫu đo ghi nhận CPU trung bình 23,54%, đỉnh 63%, Docker đỉnh 21,14%, RAM trống tối thiểu 5,93 GiB và ổ đĩa trống tối thiểu 31,70 GiB. Runner đã giải phóng khóa và dọn các container kiểm thử.
