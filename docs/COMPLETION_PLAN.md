# Kế hoạch hoàn thiện Give-AID

**Cập nhật:** 08/12/2026 · **Nhánh:** `develop` · **HEAD lúc rà soát:** `f1095bc`

## Trạng thái bàn giao

**Bản web đã qua các kiểm tra local trong phạm vi hiện tại và chưa chốt bàn giao.** Workspace còn thay đổi chưa commit. Kết quả GitHub Actions của v2.4 thuộc phiên bản trước các thay đổi nghiệp vụ và cấu hình RAM hiện tại. Các điều kiện còn mở nằm trong checklist bên dưới. [GitHub Actions](../.github/workflows/ci.yml)

Phạm vi kế hoạch là **bản web để demo và bàn giao đồ án**, đối chiếu theo FR/AC trong repo. **Invite Friend (FR-18, AC-16) nằm ngoài phạm vi và không tính vào nghiệm thu.** Quyên góp dùng thanh toán giả lập, Monthly Pledge là cam kết. Newsletter và PDF Statement giữ trạng thái *Coming Soon* theo BIZ-19/20. Staging/Production và Android có checklist riêng nếu được đưa vào bản giao. Hai tệp đề gốc `NGO-website.doc` và `Project Specification - NGO.DOC` chưa có trong workspace để đối chiếu độc lập. [Báo cáo dự án và ma trận nghiệm thu](PROJECT_REPORT.md)

## Lượt kiểm thử mới nhất ngày 08/12/2026

Hai bộ chạy lần lượt trên các stack thử nghiệm tách biệt, với SQL Server Docker, RabbitMQ, Redis và Mailpit theo giới hạn trong Compose. Playwright có tài khoản Admin riêng và dùng DB sạch. Stack dev tiếp tục chạy trong lúc đo. [Docker Compose](../docker-compose.yml) · [Cấu hình RAM và cách áp dụng](DEPLOYMENT_GUIDE.md#34-theo-dõi-và-giới-hạn-ram-trên-windows-với-docker-desktop-wsl-2)

| Hạng mục | Kết quả |
| --- | --- |
| Integration | **25/25 đạt**, 0 lỗi, 0 skip trong tập đã chọn, 41 giây. Loại khỏi lượt chạy ca `CleanupE2eScript_GuardsEnvironments_AndDeletesOnlyTargetRunRowsAcrossDatabases` vì ca này có tạo bản ghi lời mời. |
| Playwright Chromium | **7/7 đạt**, 0 lỗi, 0 skip, khoảng 1,3 phút. |

Bằng chứng local nằm tại `%USERPROFILE%/GiveAid-test-results/ram-20261208-161641/`. Các tệp chính gồm `integration/integration.trx`, `playwright/playwright-report/index.html` và `summary.json`. Kết quả áp dụng cho workspace ngày 08/12/2026.

### RAM đỉnh, OOM và khởi động lại

| Tiến trình hoặc container | Giới hạn | Đỉnh integration | Đỉnh Playwright |
| --- | ---: | ---: | ---: |
| Vmmem | 6 GiB cho WSL | 2.879,51 MiB | 2.847,19 MiB |
| SQL Server Docker | 3.072 MiB | 2.067,80 MiB | 717,38 MiB |
| RabbitMQ | 768 MiB | 227,21 MiB | 222,92 MiB |
| Redis | 512 MiB | 10,94 MiB | 10,83 MiB |
| Mailpit | 384 MiB | 20,29 MiB | 26,63 MiB |

Vmmem được lấy mẫu working set mỗi 0,5 giây. Đỉnh RAM container lấy từ `memory.peak` của cgroup v2. Docker Engine báo 5,79 GiB RAM khả dụng của VM WSL. Cả hai lượt đều ghi nhận **0 OOM, 0 sự kiện chạm trần RAM và 0 restart** trên các container thử nghiệm. Các container dev không phát sinh OOM hoặc restart. Bộ đếm `oom_kill` của WSL bằng 0 và Gateway dev trả HTTP 200 sau lượt kiểm thử.

## Bằng chứng đã xác minh trước đó

| Hạng mục | Kết quả local trước lượt kiểm thử RAM |
| --- | --- |
| Build và unit | Backend Release build đạt. Backend unit 106/106. Frontend cài sạch trên Node 24, build và typecheck đạt, Vitest 24/24. Lint có 0 lỗi, 26 cảnh báo. Bài kiểm thử heartbeat từng lỗi thời gian trong lượt chạy song song và đạt khi chạy lại riêng bộ unit. |
| Trình duyệt trên DB nâng cấp | Playwright 7/7, 0 skip trên DB khôi phục từ bản sao lưu ngày 01/12. |
| Nâng cấp DB | Khôi phục được cả bốn DB từ bản `20261201_231236`. Cả hai lượt migration giữ 19 campaign, 40 quyên góp, 4 chương trình, 9 đơn đăng ký và 5 câu hỏi cũ. Playwright trên bản khôi phục xác nhận tạo được campaign, quyên góp, đăng ký chương trình và câu hỏi mới. |
| Áp dụng RAM và sao lưu dev | Xác minh đủ 4 bản sao SQL và 3 bản sao volume Docker. Sau khi khởi động lại WSL, Docker Desktop và project, số bản ghi trên cả 7 bảng SQL đối chiếu giữ nguyên. Mailpit còn đủ 2 thư cũ theo ID và RabbitMQ mở lại đúng node với 6 hàng đợi bền vững. Bản sao lưu và manifest SHA‑256 nằm tại `%USERPROFILE%/GiveAid-backups/ram-rollout-20261208-160641/`. |

## Việc cần làm theo thứ tự

### P0 · Sửa danh sách nhà hảo tâm

- [x] API chỉ dành cho Admin tổng hợp các giao dịch thành công theo email đã chuẩn hóa. Danh sách và lịch sử có phân trang riêng. Tổng tiền tính từ giá trị quyên góp, tách phí xử lý. Mỗi khoản lịch sử hiển thị loại đóng góp của chính khoản đó. API sổ giao dịch giữ hợp đồng hiện có. [AdminDonationsPage](../frontend/src/pages/admin/AdminDonationsPage.tsx) · [DonationService](../backend/Services/Donation/Donation.Api/Services/Implementations/DonationService.cs)
- [x] Bộ lọc 30/90 ngày dùng khoảng thời gian lùi từ thời điểm hiện tại theo UTC và ngày của lần quyên góp thành công gần nhất. CSV dùng cùng truy vấn và bộ lọc của danh sách. Kiểm thử xác nhận 17 giao dịch trên hai trang, số tiền và lịch sử khớp, có Monthly Pledge, có giao dịch thất bại và có dữ liệu sát mốc 30/90 ngày. Thay bộ lọc sổ giao dịch giữ nguyên bộ lọc và dữ liệu của danh sách nhà hảo tâm. [Kiểm thử backend](../backend/Tests/GiveAid.IntegrationTests/AdminDonorDirectoryTests.cs) · [Kiểm thử frontend](../frontend/src/__tests__/adminDonorDirectory.test.tsx)

### P0 · Chốt những thao tác Admin được bàn giao

- [x] Sửa chuỗi tiếng Việt lỗi mã hóa trên hai màn hình. Nhãn, lỗi và xác nhận thao tác dùng bộ dịch VI/EN hiện có. Đã bỏ các nút chưa có nghiệp vụ và giữ việc xem biên lai quyên góp từ sổ giao dịch. [AdminDonationsPage](../frontend/src/pages/admin/AdminDonationsPage.tsx) · [AdminUsersPage](../frontend/src/pages/admin/AdminUsersPage.tsx) · [Bản dịch VI](../frontend/src/i18n/locales/vi/admin.json) · [Bản dịch EN](../frontend/src/i18n/locales/en/admin.json)
- [x] Màn Thành viên dùng phân trang, lọc khóa tài khoản và tìm theo tên/email phía server. Kiểm thử trên hơn 50 tài khoản đã xác nhận tìm được tài khoản ở ngoài trang đầu, truy vấn lại thấy trạng thái khóa/mở khóa và vai trò sau khi cập nhật. [AdminUsersPage](../frontend/src/pages/admin/AdminUsersPage.tsx) · [Kiểm thử backend](../backend/Tests/GiveAid.IntegrationTests/AdminMemberDirectoryTests.cs)

### P0 · Nghiệm thu bản web trên đúng commit

- [x] Đồng bộ Node 24 trong README, frontend và hai job CI. `npm ci` thành công trong thư mục sạch. [CI](../.github/workflows/ci.yml) · [Lockfile](../frontend/package-lock.json)
- [ ] Chốt commit bàn giao cùng tập tin cần theo dõi bằng Git. Đối chiếu mã nguồn và cấu hình RAM, các test Admin mới, các test `*Phase*` và `Biz21*` trong hai project .NET, spec `business-workflows-phase1-4.spec.ts`, test frontend, bốn migration `20261204_*.sql` và file cấu hình `deployment/rabbitmq/30-memory.conf`. Giữ file `.env` và `.wslconfig` cá nhân ngoài commit.
- [x] Đồng bộ bộ lọc phạm vi ở các job kiểm thử trong CI. Backend integration loại cả ca cleanup có dữ liệu lời mời. Đã kiểm tra bộ lọc chọn đúng 25 integration test và 7 kịch bản Playwright. [GitHub Actions](../.github/workflows/ci.yml)
- [ ] Xác nhận lượt GitHub Actions trên SHA bàn giao và lưu báo cáo kiểm thử cùng SHA đó. [GitHub Actions](../.github/workflows/ci.yml)
- [x] Chạy đủ 7 Playwright với Admin hợp lệ trên hạ tầng thử nghiệm riêng. Một lượt kiểm tra riêng xác nhận BW-15/17 báo lỗi khi thiếu thông tin Admin với `E2E_REQUIRE_ADMIN=true`. Cleanup được thử trên hai câu hỏi có cùng tiêu đề. Câu có email thuộc lượt chạy bị xóa cùng lịch sử trạng thái, câu ngoài lượt chạy được giữ. [Playwright](../frontend/e2e/business-workflows-phase1-4.spec.ts) · [Cleanup](../database/scripts/cleanup-e2e-data.ps1)
- [x] Khôi phục bản sao DB có dữ liệu từ trước 04/12, chạy migration hai lần, đối chiếu số bản ghi và các giá trị được bổ sung. Kiểm thử tạo bản ghi mới cho campaign, donation, programme registration và query qua trình duyệt trên DB đã nâng cấp. [Migrations](../database/migrations) · [Hướng dẫn triển khai](DEPLOYMENT_GUIDE.md)
- [x] Chạy lại integration và Playwright với giới hạn RAM mới. Lưu đỉnh working set của Vmmem, đỉnh RAM cgroup và bằng chứng 0 OOM, 0 restart trong cả hai lượt.

### P1 · Hoàn tất hồ sơ và tiêu chí chất lượng

- [ ] Bổ sung bằng chứng demo theo ba vai trò khách, User và Admin, ưu tiên About CMS, Partners, Gallery và duyệt Nhà từ thiện. Lưu kịch bản, kết quả và commit dùng để demo. [Kịch bản demo](DEMO_SCRIPT.md) · [Ma trận kiểm thử](TESTING_DOCUMENTATION.md)
- [ ] Đo AC-20 theo từng luồng ưu tiên trên dữ liệu demo, ghi mốc bắt đầu, mốc hoàn thành, số đo và điều kiện chạy. Báo cáo cũ ghi AC-20 đạt dựa trên tổng thời lượng Playwright. Cần bằng chứng đo trực tiếp để đối chiếu với ngưỡng `≤ 3 giây`. [Báo cáo dự án, AC-20](PROJECT_REPORT.md)
- [ ] Đồng bộ README, báo cáo dự án và hồ sơ QA theo SHA bàn giao. Cập nhật số test mới và đính kèm `.trx`, báo cáo Playwright và số liệu RAM/OOM vào bộ bằng chứng có thể truy cập từ máy khác. README hiện dẫn trực tiếp đến kế hoạch bàn giao. [README](../README.md) · [Báo cáo dự án](PROJECT_REPORT.md) · [Hồ sơ kiểm thử](TESTING_DOCUMENTATION.md)
- [ ] Xử lý hoặc ghi nhận quyết định chấp nhận rủi ro cho ba mục mức cao từ `npm audit --omit=dev` ngày 08/12 (`follow-redirects`, `react-router`, `react-router-dom`). Rà 26 cảnh báo lint, ưu tiên dependency của React hooks và cập nhật trạng thái trong effect ở các màn quyên góp/quản trị. [Lockfile frontend](../frontend/package-lock.json)
- [ ] Đính kèm chứng nhận chính thức khi Aptech cấp sau buổi đánh giá. [Mục chứng nhận trong báo cáo](PROJECT_REPORT.md#1-certificate-of-completion-vị-trí-đính-kèm-chứng-nhận)

### Theo phạm vi · Staging/Production và Android

- [ ] Nếu bàn giao môi trường triển khai, chạy smoke test qua HTTPS với CORS/cookie thực tế và SMTP TLS trên staging. Kiểm tra email xác minh, đặt lại mật khẩu, biên lai và thông báo nghiệp vụ. Diễn tập backup/restore trước khi duyệt triển khai. [Hướng dẫn triển khai](DEPLOYMENT_GUIDE.md)
- [ ] Nếu bàn giao Android, chốt URL Gateway HTTPS cho WebView, chạy build sạch và thử cài trên thiết bị/emulator. Xác minh login, refresh cookie, mở link từ email và luồng quyên góp giả lập. Lưu APK/AAB và hướng dẫn build theo cùng commit bản giao. [Capacitor config](../frontend/capacitor.config.ts) · [Gradle](../frontend/android/app/build.gradle)

## Lệnh kiểm tra lại

Từ thư mục gốc, chạy trên checkout sạch của commit sẽ bàn giao. Playwright cần stack thử nghiệm cô lập và `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` cấp qua môi trường. Khi đo lại RAM, dùng các giới hạn trong Compose cho cả bốn container thử nghiệm, kể cả SQL Server trong profile `db`, rồi lưu mẫu Vmmem, `memory.peak`, `memory.events` và `RestartCount` cùng báo cáo test. [Hướng dẫn theo dõi bộ nhớ](DEPLOYMENT_GUIDE.md)

```powershell
dotnet build backend/eProject.slnx -c Release --nologo
dotnet test backend/Tests/GiveAid.Tests/GiveAid.Tests.csproj -c Release --no-build --filter 'FullyQualifiedName!~Invitation&FullyQualifiedName!~InviteFriend'
dotnet test backend/Tests/GiveAid.IntegrationTests/GiveAid.IntegrationTests.csproj -c Release --no-build --filter 'FullyQualifiedName!~Invitation&FullyQualifiedName!~InviteFriend&FullyQualifiedName!~CleanupE2eScript_GuardsEnvironments'
npm --prefix frontend ci
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test -- --testNamePattern '^(?!.*[Ii]nvit(e|ation)).*$'
npm --prefix frontend run build
$env:E2E_REQUIRE_ADMIN = 'true'
npm --prefix frontend run e2e -- --grep-invert '[Ii]nvit(e|ation)'
```

**Điều kiện chốt bản web:** hoàn tất các mục P0, có kết quả CI và demo trên cùng commit, đo được AC-20, và hồ sơ bàn giao phản ánh đúng các chức năng có thể dùng. Chứng nhận Aptech là đầu việc hồ sơ sau đánh giá.
