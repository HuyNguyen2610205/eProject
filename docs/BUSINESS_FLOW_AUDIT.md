# Business Flow Audit — Give-AID

Ngày kiểm tra 23/12/2026 · Nhánh `codex/dashboard-real-data` · Phạm vi đồ án với MockCard, SQL Server, Redis, RabbitMQ và Mailpit.

## Tiêu chí và giới hạn

Điểm là nhận định kỹ thuật về luồng nghiệp vụ trong phạm vi đồ án. Tỷ lệ test đạt chỉ là một nguồn bằng chứng. Mỗi nhóm bên dưới được đánh giá theo hành trình chính, điều kiện chặn, tính nhất quán sau khi ghi và bằng chứng hồi quy. Không đủ cơ sở kết luận về thanh toán thật, vận hành nhiều bản sao dưới tải kéo dài hay khôi phục sau sự cố hạ tầng diện rộng.

## Các hành trình đã rà

| Nhóm | Kết quả mong đợi và bằng chứng |
| --- | --- |
| Tài khoản và phiên | Xác minh email, đăng nhập, đổi và đặt lại mật khẩu, hết phiên, đăng xuất. Đối chiếu AccountTests, SessionTests, EmailTests và auth-security. |
| Phân quyền | Tách quyền khách, thành viên, nhà từ thiện và quản trị viên. Kiểm tra quyền sở hữu và truy cập chức năng quản trị qua GatewayTests, RoleGatewayTests, MemberGatewayTests, seeded-roles. |
| Nhà từ thiện | Nộp, từ chối, nộp lại, xét lại, cấp quyền, ghi audit. ReviewGatewayTests kiểm tra cả hai thứ tự duyệt và từ chối. |
| Chiến dịch | Bản nháp, gửi duyệt, công khai, tạm dừng, kết thúc, lưu trữ, khôi phục. Kiểm tra expectedStatus, thời hạn và cấm xóa khi đã có giao dịch. Xem CampaignPhase1/2IntegrationTests, CampaignDraftArchivePhase2Tests. |
| Quyên góp | Yêu cầu đăng nhập, thẻ giả lập, gửi trùng, mất phản hồi, cam kết tháng, biên nhận và tra cứu. DonationGatewayTests, DonationIntegrationTests và B14-034 đến B14-037. Cam kết tháng không tự trừ tiền thật. |
| Báo cáo | Trạng thái giao dịch, số tiền, tính ẩn danh, phân trang, tác động và danh sách người ủng hộ. DonorTests, ImpactTests, AdminDonorDirectoryTests. |
| Tình nguyện | Đăng ký, chặn trùng, kiểm tra ngày UTC, trạng thái chương trình và NGO, duyệt hoặc từ chối. ProgrammeTests, ProgrammeAndNgoPhase3Tests và B14-023 đến B14-025. |
| Hỗ trợ | Tạo câu hỏi, quyền xem, trả lời, giải quyết, mở lại và lịch sử. QueryPhase4IntegrationTests, B13-010 đến B13-013. |
| Nội dung | Trạng thái hiển thị của NGO, chương trình, đối tác, thư viện và nội dung giới thiệu. CmsTests, ContentTests, AboutCmsIntegrationTests. |
| Thông báo | Ghi sự kiện cùng giao dịch, xử lý lại và kiểm tra email trong Mailpit. RabbitMqOutboxAndNotificationTests, NotificationConsumerTests và BW-15/17. |

## Phát hiện và cách xử lý

| Mức | Tình huống | Thay đổi và kiểm chứng |
| --- | --- | --- |
| Cao | Xét lại hồ sơ bị từ chối sau khi đã có hồ sơ thay thế có thể cấp quyền sai. | Chặn hồ sơ cũ với HTTP 409. Giữ quyền xét lại hồ sơ mới nhất theo B04-015. Khóa theo tài khoản khi nộp và duyệt để hai lượt gửi cùng lúc không tạo hai hồ sơ chờ. Kiểm tra quyền, số đơn và nhật ký. |
| Cao | Đơn chờ vẫn được duyệt sau khi chương trình hoàn thành, hủy, lưu trữ, quá hạn hoặc NGO ngừng hoạt động. | Dùng chung quy tắc đăng ký và duyệt. Giữ khóa đọc chương trình và NGO tới khi ghi xong. Ngày kết thúc vẫn hợp lệ theo UTC. Chặn duyệt và giữ khả năng từ chối. |
| Cao | Hai quyết định trên cùng đơn có thể ghi đè nhau. | EF kiểm tra trạng thái gốc khi ghi. Chỉ quyết định thắng được lưu cùng outbox. Kiểm tra bằng hai DbContext và hai yêu cầu HTTP. |
| Vừa | Danh sách công khai có thể giữ số lượt đăng ký cũ tới ba phút. | Xóa cache sau khi ghi thành công. Test đọc cache trước và sau đăng ký, kể cả gửi trùng. Bộ đếm là số đơn, không phải số người đã duyệt. |
| Vừa | Mở lại cùng câu hỏi từ hai phiên có thể ghi hai lần chuyển trạng thái. | Kiểm tra trạng thái và thời điểm giải quyết khi lưu. SQL Server xác nhận một lần mở lại và chỉ một dòng lịch sử. |
| Vừa | Giao diện có thể giữ quyết định cũ khi một quản trị viên khác đã xử lý đơn. | Làm mới dữ liệu chương trình và danh sách đơn sau cả thành công lẫn thất bại. Hiển thị lý do ngừng duyệt bằng VI/EN. |
| Tài liệu | Ma trận kiểm thử gộp khách và người tạo giao dịch. | Tách tra cứu công khai với token khỏi thao tác tạo giao dịch yêu cầu đăng nhập trong [ma trận](AUTOMATION_COVERAGE.md). |

Trước khi sửa, sáu ca API mới trượt ở luồng hồ sơ cũ và năm điều kiện đóng chương trình. Hai ca yêu cầu song song đã có thể đạt ngay từ đầu do thứ tự thực thi. Test giữ dữ liệu cũ trong hai DbContext bổ sung kiểm chứng độc lập với tốc độ gửi yêu cầu. Với câu hỏi hỗ trợ, EF InMemory không hoàn tác đầy đủ dòng con nên bài kiểm tra lịch sử chạy trên SQL Server thật trong Testcontainers.

## Phạm vi chạy lại

```powershell
dotnet test backend/eProject.slnx -c Release -p:BaseOutputPath=bin/FlowReview/
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run typecheck
node --test scripts/automation-plan.test.mjs
pwsh -NoProfile -File scripts/run-isolated-e2e.ps1
```

Các ca `FlowAudit_` thuộc bộ hiện hành. Các lô có số lượng cố định và mốc 1.000 ca lịch sử giữ nguyên. Chạy E2E riêng trên cổng thử nghiệm, không chạy hai lượt E2E cùng lúc. Các hạn mức cao hơn chỉ áp dụng cho máy chủ test dùng chung IP. Test chuyên biệt vẫn xác minh phản hồi 429. Không thay đổi cấu hình production hay cấu trúc bảng SQL.

## Bằng chứng thực thi

- Bản Release riêng qua 245/245 unit test .NET và 409/409 integration test. Trong đó có 9 ca integration và 1 ca unit mới mang tiền tố `FlowAudit_`.
- Vitest đạt 400/400 trong 42 tệp. TypeScript và build frontend đạt. Bộ điều phối đạt 14/14.
- Lượt integration đầu có 86 ca gặp HTTP 429 do cùng IP. Sau khi cấu hình lại TestServer, chạy lại toàn bộ thành công. Test kiểm tra giới hạn riêng vẫn hoạt động.

- Chromium chạy đủ 206 ca có sẵn, đạt 203. B13-012 và B13-013 gặp HTTP 429 khi tạo câu hỏi. B15-017 gặp ERR_CONNECTION_REFUSED lúc tải lại trang. Sau khi tăng hạn mức tạo câu hỏi trong môi trường E2E, lượt cô lập mới đạt 8/8, gồm cả ba ca trên, bốn ca liên quan và một ca mới cho chương trình bị hủy. Lỗi kết nối không tái diễn, chưa xác định nguyên nhân.
- Hai lượt bao phủ 207 kịch bản Chromium khác nhau đã đạt ít nhất một lần. Lượt đầu chạy trước khi bổ sung kiểm soát đồng thời cho hộp thư. Lượt sau dùng bản mới nhất, có kiểm tra lại luồng trả lời và mở lại. Chưa chạy lại toàn bộ 207 ca cùng lúc trên bản cuối.
- Oxlint không báo lỗi trên các tệp giao diện đã kiểm tra. Có một cảnh báo về Date.now trong hàm xuất CSV ở AdminProgrammesPage.tsx. Không thay đổi thao tác xuất CSV.

### Chạy lại nhóm E2E đã xác minh trên bản cuối

```powershell
pwsh -NoProfile -File scripts/run-isolated-e2e.ps1 -Grep 'FlowAudit_|B13-010|B13-011|B13-012|B13-013|B15-006|B15-017|BW-15'
```

### Đánh giá sau sửa

| Tiêu chí | Điểm | Căn cứ |
| --- | ---: | --- |
| Hành trình nghiệp vụ và phân quyền | 4,0/4 | Luồng chính của bốn vai trò đều có kiểm thử qua API và trình duyệt. |
| Quy tắc trạng thái, xử lý lỗi và nhất quán dữ liệu | 2,8/3 | Đã kiểm chứng quyết định xung đột và giao dịch trùng. Chưa thử tải đồng thời kéo dài trên nhiều bản sao. |
| Kiểm thử hồi quy | 1,8/2 | Các ca trượt đều qua khi chạy lại. Còn một lỗi kết nối chưa xác định nguyên nhân và chưa có một lượt toàn bộ trên bản cuối. |
| Tài liệu và khả năng tái hiện | 0,9/1 | Có ma trận, lệnh chạy và kết quả. Một số kết quả cũ trong tài liệu dự án vẫn là số liệu lịch sử. |
| **Tổng** | **9,5/10** | **Đánh giá trong phạm vi đồ án.** |

Xem kết quả cục bộ trong test-results/e2e_b23a00ec2ec2/results-1/quality-summary.json và test-results/e2e_e63572f77997/results-1/quality-summary.json. Tệp TRX của bản cuối có tiền tố flow-review trong TestResults của từng dự án .NET. Các tệp kết quả này chỉ nằm trên máy kiểm thử. Không đưa thông tin đăng nhập hoặc trace thô lên kho mã.
