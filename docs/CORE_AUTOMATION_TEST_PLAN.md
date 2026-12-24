# Give-AID · Kế hoạch kiểm thử tự động các chức năng chính

**Mục tiêu** — Xác nhận bốn nhóm người dùng có thể hoàn thành các việc chính trước khi trình diễn đồ án. Bộ kiểm thử gồm 10 ca Playwright Chromium đã có trong dự án. Một số ca kiểm tra nhiều bước liên tiếp.

**Phạm vi** — Chỉ chạy các ca dưới đây. Không chạy toàn bộ 206 ca cũ, kiểm thử tải, so sánh giao diện, quản trị CMS, bộ lọc nâng cao hay thanh toán thật. Dùng MockCard, Mailpit và dữ liệu mẫu trong môi trường riêng.

## 1. Các ca cần chạy

| Mã | Vai trò và thao tác | Điều kiện đạt | Ca Playwright |
|---|---|---|---|
| C01 | Khách chọn quyên góp trên điện thoại | Chuyển đến đăng nhập trước khi thanh toán | [B11-050](../frontend/e2e/batch11.spec.ts#L140) |
| C02 | Khách mở chiến dịch tạm dừng | Xem được chi tiết nhưng không thể bắt đầu thanh toán | [B11-048](../frontend/e2e/batch11.spec.ts#L127) |
| C03 | Thành viên đăng ký, xác minh email, đăng nhập, tải lại và đăng xuất | Chặn đăng nhập trước xác minh, giữ phiên khi tải lại và kết thúc phiên khi đăng xuất | [Scenarios 1–7](../frontend/e2e/workflows/auth-security.spec.ts#L11) |
| C04 | Thành viên quyên góp 12,50 USD, tra biên nhận, đăng ký chương trình và thử vào trang quản trị | Thẻ sai bị chặn, số tiền và email chính xác, người ngoài không xem được biên nhận chỉ bằng mã, chặn đăng ký trùng và truy cập quản trị | [Scenarios 10–15](../frontend/e2e/workflows/donation-programmes-admin.spec.ts#L14) |
| C05 | Thành viên bấm xác nhận thanh toán hai lần | Trình duyệt chỉ gửi một yêu cầu thanh toán | [B14-036](../frontend/e2e/batch14.spec.ts#L551) |
| C06 | Thành viên thử lại sau khi mất phản hồi thanh toán thành công | Trả lại đúng mã giao dịch cũ, lịch sử chỉ có một dòng cho mã đó | [B14-034](../frontend/e2e/batch14.spec.ts#L517) |
| C07 | Thành viên nộp lại hồ sơ nhà từ thiện sau khi bị từ chối | Hiện lý do từ chối, cho nộp lại và chỉ cho in chứng nhận hợp lệ sau duyệt | [Philanthropist can reapply](../frontend/e2e/workflows/philanthropist.spec.ts#L4) |
| C08 | Nhà từ thiện gửi đề xuất chiến dịch | Đề xuất chờ duyệt chưa hiển thị công khai | [B11-043](../frontend/e2e/batch11.spec.ts#L72) |
| C09 | Quản trị viên chuyển trạng thái chiến dịch | Trạng thái và lịch sử nhất quán, khách không truy cập được nội dung đã ẩn | [Admin follows the campaign lifecycle](../frontend/e2e/workflows/admin-campaign-publication.spec.ts#L84) |
| C10 | Quản trị viên duyệt tình nguyện viên, trả lời và mở lại yêu cầu hỗ trợ | Kết quả duyệt và trạng thái xử lý yêu cầu phản ánh đúng thao tác | [BW-15/17](../frontend/e2e/workflows/business-workflows-phase1-4.spec.ts#L68) |

## 2. Cách chạy

Chạy từ thư mục gốc với PowerShell 7.4 trở lên, Docker Desktop ở chế độ Linux containers, .NET 10, Node.js 24, các thư viện frontend và Chromium của Playwright đã cài. Không chạy cùng lúc với một phiên kiểm thử cô lập khác hay `run-demo.cmd`. Không cần khởi động `start.ps1` để chạy 10 ca này.

```powershell
$filter = 'B11-050|Scenarios.1-7|Scenarios.10-15|B14-034|B14-036|Philanthropist.can.reapply|B11-043|Admin.follows.the.campaign.lifecycle|BW-15|B11-048'

# Chỉ liệt kê, dự kiến đúng 10 ca trong 7 tệp
Push-Location frontend
try { node scripts/run-e2e.mjs full --list --grep $filter }
finally { Pop-Location }

# Chạy 10 ca trong môi trường riêng
pwsh -NoProfile -File ./scripts/run-isolated-e2e.ps1 -Grep $filter
```

Nếu danh sách khác 10 ca, kiểm tra tên ca và bộ lọc trước khi chạy. Tham số `full` chọn tập nguồn để tìm ca, còn `--grep` giới hạn những ca được chạy. Giữ nguyên bộ lọc. Runner tạo cơ sở dữ liệu riêng, khởi động dịch vụ, chạy tuần tự và thu hồi môi trường khi kết thúc.

## 3. Tiêu chí nghiệm thu

- Chạy trước buổi demo và sau thay đổi ở đăng nhập, phân quyền, quyên góp hoặc xét duyệt. Yêu cầu **10/10 đạt**, không bỏ qua ca nào. Ghi riêng ca phải chạy lại mới đạt.
- Lưu mã phiên, phiên bản mã nguồn, kết quả từng ca và bước lỗi đầu tiên. Đọc `test-results/e2e_<id>/results-1/quality-summary.json` và `test-results/e2e_<id>/report-1/index.html`.
- Nếu lỗi, phân biệt lỗi khởi tạo môi trường với lỗi chức năng. Kiểm tra trace, sửa nguyên nhân, chạy lại ca lỗi rồi xác nhận lại cả 10 ca. Không cộng kết quả từ nhiều lượt thành một lượt đạt.

## 4. Kiểm tra riêng cho buổi trình diễn

Ba nút đăng nhập nhanh chỉ có trong bản phát triển. Trước buổi demo, mở `http://localhost:5173/login` sau khi chạy `start.ps1`. Dùng phiên trình duyệt riêng cho từng vai trò. Kiểm tra cả ba đều vào trang chủ khi đăng nhập trực tiếp, tải lại vẫn giữ phiên, thành viên không thấy mục quản trị, nhà từ thiện vào được cổng riêng và quản trị viên mở được dashboard. Đây là bước kiểm tra thủ công bổ sung, không tính vào 10 ca tự động.
