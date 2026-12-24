# GiveAid – B16

Chạy riêng `run-automation.cmd -Suite batch -Batch B16 -NoOpen`. Lượt cuối đạt 49/50 (98%), không bỏ qua hay dùng lại kết quả. Không sửa mã nghiệp vụ.

| ID | Phạm vi | Đạt |
|---|---|---:|
| B16-001–010 | Đăng ký, kiểm tra trường nhập, phục hồi sau lỗi, giữ đích điều hướng | 10/10 |
| B16-011–020 | Biên tập chiến dịch, lưu nháp, ngày giờ, slug, xác nhận công bố, lỗi lưu | 10/10 |
| B16-021–030 | Hộp thoại quyên góp, số tiền, thẻ mẫu, ẩn danh, cam kết tháng, thử lại | 9/10 |
| B16-031–040 | Identity, ánh xạ danh tính và quyền, hồ sơ, phiên đăng nhập | 10/10 |
| B16-041–050 | Notification, kiểm soát xử lý trùng, lưu giữ, phân loại lỗi và thử lại | 10/10 |

## B16-022 – High nếu luồng được mở cho người dùng

Trong [DonationModal](../frontend/src/components/donation/DonationModal.tsx#L105), nhập `12.50` USD, tiếp tục tới bước thanh toán rồi xác nhận bằng thẻ mẫu. Mong đợi số tiền 12,50 USD hoặc chặn đầu vào không hợp lệ. Thực tế hàm xử lý xóa dấu thập phân, làm đối số amount gửi tới hàm donate giả lập thành 1250 USD, gấp 100 lần. Không có giao dịch thật. Component được gắn trong providers nhưng chưa tìm thấy nơi gọi openDonationModal trong giao diện hiện tại. Chưa xác nhận lỗi trên trang /donate riêng biệt.

[Lượt đầu](../test-results/auto-1797750092595/index.html) xác nhận sai giá trị hiển thị. Lượt kiểm tra trung gian thiếu bước chuyển màn hình trong test. Sau khi bổ sung bước này, [lượt cuối](../test-results/auto-1797750264693/index.html) xác nhận sai số tiền truyền vào dịch vụ. [Chi tiết kết quả](../test-results/auto-1797750264693/cases.json) · [Lỗi](../test-results/auto-1797750264693/bugs.json).

## Coverage

Đã tổng hợp lại dữ liệu thô của lượt 1.000 bài auto-1797748452538, sau đó gộp dữ liệu của B16 auto-1797750264693. Không chạy lại toàn bộ 1.050 bài. Coverage tính cả đường đi đã thực thi của bài trượt. Không có tệp đo bị thiếu. Mẫu số dòng, nhánh, hàm sau chuẩn hóa không thay đổi giữa hai mốc. Không cộng phần trăm các lô.

| Phạm vi | Nhánh cũ | Nhánh 1.000 chuẩn hóa | Nhánh gộp | Dòng gộp | Hàm gộp |
|---|---:|---:|---:|---:|---:|
| Frontend | 36,36% | 36,36% | 44,27% | 49,97% | 37,20% |
| Identity | 60,00% | 76,60% | 80,67% | 82,56% | 88,61% |
| Notification | 49,10% | 77,84% | 80,40% | 90,94% | 94,07% |
| Gateway | 20,00% | 84,38% | 84,38% | 100% | 100% |
| Content | 58,64% | 85,97% | 85,97% | 98,14% | 97,40% |
| Donation | 64,64% | 79,93% | 79,93% | 94,18% | 98,28% |
| Shared | 64,29% | 64,29% | 64,29% | 84,56% | 96,60% |

Tăng thực tế 420 nhánh frontend, 28 nhánh Identity và 9 nhánh Notification. Ba component trước đây có 0 nhánh được Vitest ghi nhận nay đạt 192/218 ở AdminCampaignEditorPage, 100/140 ở RegisterPage và 126/174 ở DonationModal. Chưa đạt ngưỡng chung ở frontend, Identity và Shared. Chưa xác nhận ngưỡng riêng cho từng nghiệp vụ trọng yếu.

Đã loại 11 tệp sinh tự động gồm 5 OpenAPI, 2 RegexGenerator, 2 EF Designer và 2 EF ModelSnapshot. Giữ mã migration thực thi. Xem [bảng so sánh](../test-results/auto-1797750264693/comparison.json), [mốc chuẩn hóa](../test-results/auto-1797750264693/baseline-normalized/coverage.json), [coverage gộp](../test-results/auto-1797750264693/combined/coverage.json) và [HTML frontend gộp](../test-results/auto-1797750264693/combined/coverage/index.html).

## Xác minh

Lượt cuối 60,825 giây, CPU trung bình 25,33%, đỉnh 37%, RAM trống tối thiểu 7,473 GiB. Build .NET, TypeScript frontend, lint các tệp liên quan và 13/13 bài kiểm tra runner đạt. Các bài kiểm tra runner không tính vào B16. Đã kiểm tra danh mục thật với hai chế độ. `-Suite all` chọn 1.050 ID trong 21 lô, `-Suite goal` chọn 1.000 ID đến B15 trong 20 lô.
