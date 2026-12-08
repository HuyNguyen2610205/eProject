# Kế hoạch hoàn thiện Give-AID

**Cập nhật:** 08/12/2026 · **Nhánh bàn giao:** `develop` · **Commit đã nghiệm thu:** [`dc63593`](https://github.com/HuyNguyen2610205/eProject/commit/dc635932bc928c5f0c1c74e22d88e68085812243) · **Commit mã nguồn sau merge:** [`1b8fdea`](https://github.com/HuyNguyen2610205/eProject/commit/1b8fdea919fa6f64456fa9d10f2aa482d6223502)

## Trạng thái bàn giao

**Bản web đã qua CI và có hồ sơ demo, AC-20.** Rà soát commit f5f4b5f ghi nhận hai lỗi nghiệp vụ Admin. AC-03 đã đạt trên DB thử nghiệm. Admin Dashboard đã đạt kiểm thử trên ba bộ dữ liệu qua Gateway. Các quyết định về rủi ro phụ thuộc vẫn còn mở. [Checklist chất lượng và hồ sơ](#p1--hoàn-tất-hồ-sơ-và-tiêu-chí-chất-lượng)

Phạm vi kế hoạch là **bản web để demo và bàn giao đồ án**, đối chiếu theo FR/AC trong repo. **Invite Friend (FR-18, AC-16) nằm ngoài phạm vi và không tính vào nghiệm thu.** Quyên góp dùng thanh toán giả lập, Monthly Pledge là cam kết. Newsletter và PDF Statement giữ trạng thái *Coming Soon* theo BIZ-19/20. Staging/Production và Android có checklist riêng nếu được đưa vào bản giao. Hai tệp đề gốc `NGO-website.doc` và `Project Specification - NGO.DOC` chưa có trong workspace để đối chiếu độc lập. [Báo cáo dự án và ma trận nghiệm thu](PROJECT_REPORT.md)

## Bằng chứng CI trên commit bàn giao

Bản web trên [`1b8fdea`](https://github.com/HuyNguyen2610205/eProject/commit/1b8fdea919fa6f64456fa9d10f2aa482d6223502) đã tích hợp ba PR theo thứ tự bên dưới. CI #39 đã xác nhận mã nguồn sau merge. CI #41 chạy lại trên `dc63593` và đạt **5/5 job** cùng kết quả bên dưới. Gitleaks, lint, typecheck và build đều đạt. [GitHub Actions #41](https://github.com/HuyNguyen2610205/eProject/actions/runs/48067632782)

| Bộ kiểm thử | Kết quả |
| --- | ---: |
| Backend unit (.NET) | 106/106 |
| Backend integration qua Gateway và DB thử nghiệm | 27/27 |
| Frontend Vitest | 51/51 |
| Playwright Chromium trên DB thử nghiệm, có phiên Admin | 9/9 |
| **Tổng trong phạm vi bàn giao** | **193/193** |

- [PR #2](https://github.com/HuyNguyen2610205/eProject/pull/2) · Admin Đối tác, Admin Gallery và Chương trình hiển thị dữ liệu API. Ca mô phỏng kiểm tra lỗi tải, thử lại và bộ lọc. Playwright xác nhận thêm, xóa và tải lại trên DB riêng.
- [PR #3](https://github.com/HuyNguyen2610205/eProject/pull/3) · Phiên khách thấy nhà tài trợ theo thứ tự Admin đặt trong mục riêng tại `/partners`. Qua Gateway, hai phiên độc lập xác nhận thêm, sửa, đổi thứ tự, ẩn và xóa. Danh sách đầy đủ yêu cầu quyền Admin.
- [PR #4](https://github.com/HuyNguyen2610205/eProject/pull/4) · Vitest mô phỏng 5xx, timeout, mất mạng, phục hồi 503 → 200 bằng nút Thử lại ở VI/EN và chuyển slug khi phản hồi cũ đến muộn. Integration xác nhận HTTP 200 với bài đã xuất bản và 404 với bài ẩn hoặc slug không tồn tại.

Bộ lọc loại Invite Friend cùng ca cleanup có dữ liệu lời mời. Báo cáo của lượt chạy gồm `unit-test-results`, `integration-test-results` và `playwright-report`. [GitHub Actions #41](https://github.com/HuyNguyen2610205/eProject/actions/runs/48067632782)

## Kiểm thử local và RAM trên commit mã nguồn 1b8fdea, ngày 08/12/2026

Hai bộ chạy lần lượt trên các stack thử nghiệm tách biệt, với SQL Server Docker, RabbitMQ, Redis và Mailpit theo giới hạn trong Compose. Playwright có tài khoản Admin riêng và dùng DB sạch. Stack dev tiếp tục chạy trong lúc đo. [Docker Compose](../docker-compose.yml) · [Cấu hình RAM và cách áp dụng](DEPLOYMENT_GUIDE.md#34-theo-dõi-và-giới-hạn-ram-trên-windows-với-docker-desktop-wsl-2)

| Hạng mục | Kết quả |
| --- | --- |
| Integration | **27/27 đạt**, 0 lỗi, 0 skip trong tập đã chọn, 37 giây. Loại khỏi lượt chạy ca `CleanupE2eScript_GuardsEnvironments_AndDeletesOnlyTargetRunRowsAcrossDatabases` vì ca này có tạo bản ghi lời mời. |
| Playwright Chromium | **9/9 đạt**, 0 lỗi, 0 skip, khoảng 1,1 phút. |

Báo cáo cho [`1b8fdea`](https://github.com/HuyNguyen2610205/eProject/commit/1b8fdea919fa6f64456fa9d10f2aa482d6223502) nằm tại `%USERPROFILE%/GiveAid-test-results/ram-20261208-200719/`. Thư mục chứa `integration/integration.trx`, `playwright/playwright-report/index.html` và các tệp `container-ram.csv`, `vmmem.csv` cho từng bộ. Lượt đo trước merge vẫn được lưu tại `ram-20261208-161641/`.

### RAM đỉnh, OOM và khởi động lại

| Tiến trình hoặc container | Giới hạn | Đỉnh integration | Đỉnh Playwright |
| --- | ---: | ---: | ---: |
| Vmmem | 6 GiB cho WSL | 2.792,75 MiB | 2.824,62 MiB |
| SQL Server Docker | 3.072 MiB | 738,28 MiB | 715,73 MiB |
| RabbitMQ | 768 MiB | 223,17 MiB | 228,55 MiB |
| Redis | 512 MiB | 10,53 MiB | 10,90 MiB |
| Mailpit | 384 MiB | 20,64 MiB | 26,17 MiB |

Vmmem được lấy mẫu working set mỗi 0,5 giây. Đỉnh RAM container lấy từ `memory.peak` của cgroup v2. Docker Engine báo 5,79 GiB RAM khả dụng của VM WSL. Cả hai lượt đều ghi nhận **0 OOM, 0 sự kiện chạm trần RAM và 0 restart** trên các container thử nghiệm. Các container dev không phát sinh OOM hoặc restart.

## Bằng chứng đã xác minh trước đó

Trước ba PR, commit `891ecd8` đạt 162/162 test và 5/5 job. Khi kiểm thử lại #4 trên nhánh đã đồng bộ, một ca heartbeat của backend thất bại ở lượt đầu và đạt khi chạy lại cùng SHA. Lượt CI trên commit mã nguồn sau merge đạt ngay ở lần chạy đầu. [CI gốc #29](https://github.com/HuyNguyen2610205/eProject/actions/runs/48029856066) · [CI PR #4](https://github.com/HuyNguyen2610205/eProject/actions/runs/48065372009)

| Hạng mục | Kết quả local trước lượt kiểm thử RAM |
| --- | --- |
| Build và unit | Backend Release build đạt. Backend unit 106/106. Frontend cài sạch trên Node 24, build và typecheck đạt, Vitest 24/24. Lint có 0 lỗi, 26 cảnh báo. Bài kiểm thử heartbeat từng lỗi thời gian trong lượt chạy song song và đạt khi chạy lại riêng bộ unit. |
| Trình duyệt trên DB nâng cấp | Playwright 7/7, 0 skip trên DB khôi phục từ bản sao lưu ngày 01/12. |
| Nâng cấp DB | Khôi phục được cả bốn DB từ bản `20261201_231236`. Cả hai lượt migration giữ 19 campaign, 40 quyên góp, 4 chương trình, 9 đơn đăng ký và 5 câu hỏi cũ. Playwright trên bản khôi phục xác nhận tạo được campaign, quyên góp, đăng ký chương trình và câu hỏi mới. |
| Áp dụng RAM và sao lưu dev | Xác minh đủ 4 bản sao SQL và 3 bản sao volume Docker. Sau khi khởi động lại WSL, Docker Desktop và project, số bản ghi trên cả 7 bảng SQL đối chiếu giữ nguyên. Mailpit còn đủ 2 thư cũ theo ID và RabbitMQ mở lại đúng node với 6 hàng đợi bền vững. Bản sao lưu và manifest SHA‑256 nằm tại `%USERPROFILE%/GiveAid-backups/ram-rollout-20261208-160641/`. |

## Demo ba vai trò và AC-20 trên commit dc63593

Ngày 08/12/2026, Playwright Chromium chạy trên Windows, qua Gateway và SQL Server Docker riêng, với RabbitMQ, Redis và Mailpit. Dữ liệu demo gồm một bài đã xuất bản, một bài ẩn và tài khoản thử nghiệm. Ba vai trò sử dụng các phiên trình duyệt độc lập. User xác minh email qua Mailpit trước khi gửi hồ sơ.

Mỗi luồng có một mẫu đo bằng đồng hồ đơn điệu của Playwright. Luồng đọc tính từ lúc gọi mở trang hoặc tải lại đến khi nội dung đích xuất hiện. Luồng ghi tính từ lúc bấm nút đến khi giao diện xác nhận trạng thái mới. Thời gian nhập form, đăng nhập, xác minh email và chụp ảnh nằm ngoài số đo. Trình duyệt tải qua Vite local. Kết quả đối chiếu ngưỡng ≤ 3 giây trên môi trường demo này.

| Vai trò | Luồng và mốc hoàn tất | Thời gian | AC-20 |
| --- | --- | ---: | --- |
| Khách | Mở bài About CMS đã xuất bản → tiêu đề bài xuất hiện | 973 ms | Đạt |
| Khách | Mở bài About CMS chưa xuất bản → hiện trang không tìm thấy | 722 ms | Đạt |
| Admin | Lưu đối tác tài trợ → tên xuất hiện trong bảng | 309 ms | Đạt |
| Khách | Mở /partners → thấy nhà tài trợ và mục NGO riêng | 792 ms | Đạt |
| Admin | Lưu ảnh Gallery → tiêu đề ảnh xuất hiện | 199 ms | Đạt |
| Admin | Tải lại Gallery → ảnh thử nghiệm vẫn xuất hiện | 1.250 ms | Đạt |
| User | Gửi hồ sơ Nhà từ thiện → Gateway trả thành công và form chuyển sang trạng thái đã gửi | 149 ms | Đạt |
| Admin | Bấm duyệt hồ sơ và xác nhận → màn quản trị báo đã cấp quyền | 210 ms | Đạt |
| User sau khi được duyệt | Mở trang Nhà từ thiện sau khi đăng nhập lại → API thống kê trả thành công và tiêu đề trang xuất hiện | 850 ms | Đạt |

Bằng chứng local nằm tại `%USERPROFILE%/GiveAid-test-results/ram-20261208-201911/playwright/`. Thư mục có chín ảnh PNG, `measurements.json`, `demo-run.log`, báo cáo HTML và kịch bản Playwright. Lượt đầu dừng vì bộ chọn Playwright khớp hai ô trong bảng đối tác. Lượt chạy lại trên DB mới đạt đủ chín luồng. Invite Friend nằm ngoài kịch bản.

## Việc cần làm theo thứ tự

### P0 · Admin About CMS · AC-03 đạt trên DB thử nghiệm

- [x] Admin cập nhật được bảy trang trên DB mới và quản lý được bài đã ẩn. Playwright qua Gateway dùng phiên Admin và Khách riêng để kiểm tra sửa, xuất bản, ẩn và xuất bản lại. API quản trị trả 401 cho Khách và 403 cho User thường. Integration đạt 28/28, Playwright 10/10 và Vitest 51/51. [Ca kiểm thử Playwright](../frontend/e2e/about-cms-admin.spec.ts)

- [x] Kiểm tra migration trên bản khôi phục ContentDb từ backup ngày 08/12/2026. Trên bản sao, sửa một bài thành bản nháp để kiểm tra dữ liệu đã biên tập. Đối chiếu SHA-256 từng hàng trước và sau hai lần chạy cho thấy cả tám bản ghi giữ nguyên toàn bộ trường. Đủ bảy slug chuẩn, mỗi slug xuất hiện một lần. Nhật ký và hash nằm tại `%USERPROFILE%/GiveAid-test-results/giveaid-about-upgrade-257db3be/`. [Migration](../database/migrations/20261208_Seed_AboutPages.sql)

**Tiêu chí nghiệm thu**

- Trên DB cài mới bằng quy trình chuẩn của dự án, cả bảy trang About Us có bản ghi thật và Admin lưu được thay đổi cho từng trang. Trên DB nâng cấp, nội dung, slug và trạng thái công bố hiện có được giữ.
- Dùng hai phiên riêng qua Gateway. Admin sửa và xuất bản bài, Khách thấy nội dung đã lưu. Sau khi Admin ẩn bài, Khách không thấy trong danh sách và URL trực tiếp trả 404. Tải lại Admin vẫn thấy và sửa được bài ẩn. Khi xuất bản lại, Khách thấy nội dung mới.
- Khách và User thường bị từ chối khi gọi API đọc danh sách quản trị hoặc ghi nội dung. Danh sách và URL công khai chỉ trả bài đã xuất bản.
- Khi API quản trị trả danh sách rỗng hoặc lỗi, giao diện thể hiện đúng trạng thái. Kiểm tra thử tải lại sau lỗi và xác nhận không có bản ghi mẫu hoặc nút lưu cho slug không tồn tại.

### P1 · Admin Dashboard · Đạt kiểm thử trên DB thử nghiệm

- [x] Bỏ dữ liệu mẫu khỏi số liệu và danh sách trên Dashboard. Tổng quyên góp dùng API thống kê. Mục tiêu và tiến độ dùng dữ liệu chiến dịch. Dashboard hiển thị trạng thái tải, rỗng hoặc lỗi có nút thử lại. Danh sách tài khoản mang nhãn **Thành viên** theo nguồn API. [Mã Dashboard](../frontend/src/pages/admin/AdminDashboardPage.tsx)

Playwright dùng phiên Admin qua Gateway và SQL Server riêng. Giao diện được đối chiếu với dữ liệu API sau mỗi lần thay đổi bộ dữ liệu. DB thử nghiệm vẫn có tài khoản Admin để đăng nhập.

| Bộ dữ liệu | Kết quả đối chiếu |
| --- | --- |
| Không có chiến dịch hoặc quyên góp | Tổng chiến dịch bằng 0. Danh sách chiến dịch và giao dịch hiển thị trạng thái rỗng. |
| Ba chiến dịch đang hoạt động | Tổng bằng 3. Nhóm đang hoạt động chiếm 100%. |
| Một đang hoạt động, một đã tắt, một đã lưu trữ | Tổng bằng 3. Nhóm đang hoạt động chiếm 33,3%. Nhóm chờ duyệt hoặc không hoạt động chiếm 66,7%. |

Trước bản sửa, ba ca hồi quy thất bại khi kiểm tra tổng 0, 3 và 4 chiến dịch. Sau bản sửa, **55/55 Vitest đạt**, gồm bốn ca Dashboard kiểm tra bộ dữ liệu rỗng, toàn bộ đang hoạt động, bộ dữ liệu mô phỏng có chiến dịch đạt mục tiêu và thử lại khi API lỗi. Frontend build thành công. Kịch bản Playwright đối chiếu ba bộ dữ liệu trên đạt. Báo cáo cục bộ nằm tại `%USERPROFILE%/GiveAid-test-results/ram-20261208-223611/playwright/playwright-report/index.html`. [Ca hồi quy Vitest](../frontend/src/__tests__/adminDashboard.test.tsx)

### P0 · Sửa danh sách nhà hảo tâm

- [x] API chỉ dành cho Admin tổng hợp các giao dịch thành công theo email đã chuẩn hóa. Danh sách và lịch sử có phân trang riêng. Tổng tiền tính từ giá trị quyên góp, tách phí xử lý. Mỗi khoản lịch sử hiển thị loại đóng góp của chính khoản đó. API sổ giao dịch giữ hợp đồng hiện có. [AdminDonationsPage](../frontend/src/pages/admin/AdminDonationsPage.tsx) · [DonationService](../backend/Services/Donation/Donation.Api/Services/Implementations/DonationService.cs)
- [x] Bộ lọc 30/90 ngày dùng khoảng thời gian lùi từ thời điểm hiện tại theo UTC và ngày của lần quyên góp thành công gần nhất. CSV dùng cùng truy vấn và bộ lọc của danh sách. Kiểm thử xác nhận 17 giao dịch trên hai trang, số tiền và lịch sử khớp, có Monthly Pledge, có giao dịch thất bại và có dữ liệu sát mốc 30/90 ngày. Thay bộ lọc sổ giao dịch giữ nguyên bộ lọc và dữ liệu của danh sách nhà hảo tâm. [Kiểm thử backend](../backend/Tests/GiveAid.IntegrationTests/AdminDonorDirectoryTests.cs) · [Kiểm thử frontend](../frontend/src/__tests__/adminDonorDirectory.test.tsx)

### P0 · Chốt những thao tác Admin được bàn giao

- [x] Sửa chuỗi tiếng Việt lỗi mã hóa trên hai màn hình. Nhãn, lỗi và xác nhận thao tác dùng bộ dịch VI/EN hiện có. Đã bỏ các nút chưa có nghiệp vụ và giữ việc xem biên lai quyên góp từ sổ giao dịch. [AdminDonationsPage](../frontend/src/pages/admin/AdminDonationsPage.tsx) · [AdminUsersPage](../frontend/src/pages/admin/AdminUsersPage.tsx) · [Bản dịch VI](../frontend/src/i18n/locales/vi/admin.json) · [Bản dịch EN](../frontend/src/i18n/locales/en/admin.json)
- [x] Màn Thành viên dùng phân trang, lọc khóa tài khoản và tìm theo tên/email phía server. Kiểm thử trên hơn 50 tài khoản đã xác nhận tìm được tài khoản ở ngoài trang đầu, truy vấn lại thấy trạng thái khóa/mở khóa và vai trò sau khi cập nhật. [AdminUsersPage](../frontend/src/pages/admin/AdminUsersPage.tsx) · [Kiểm thử backend](../backend/Tests/GiveAid.IntegrationTests/AdminMemberDirectoryTests.cs)

### P0 · Nghiệm thu bản web trên đúng commit

- [x] Đồng bộ Node 24 trong README, frontend và hai job CI. `npm ci` thành công trong thư mục sạch. [CI](../.github/workflows/ci.yml) · [Lockfile](../frontend/package-lock.json)
- [x] Chốt mã nguồn sau khi merge #2, #3 và #4 vào `develop`. [`1b8fdea`](https://github.com/HuyNguyen2610205/eProject/commit/1b8fdea919fa6f64456fa9d10f2aa482d6223502)
- [x] Đồng bộ bộ lọc phạm vi ở các job kiểm thử trong CI. Backend integration loại cả ca cleanup có dữ liệu lời mời. Đã kiểm tra bộ lọc chọn 27 integration test và 9 kịch bản Playwright. [GitHub Actions](../.github/workflows/ci.yml)
- [x] Xác nhận 5/5 job trên commit mã nguồn sau merge và ba artifact kiểm thử. [GitHub Actions #39](https://github.com/HuyNguyen2610205/eProject/actions/runs/48066692850)
- [x] Chạy đủ 9 Playwright với Admin hợp lệ trên hạ tầng thử nghiệm riêng. Một lượt kiểm tra riêng xác nhận BW-15/17 báo lỗi khi thiếu thông tin Admin với `E2E_REQUIRE_ADMIN=true`. Cleanup được thử trên hai câu hỏi có cùng tiêu đề. Câu có email thuộc lượt chạy bị xóa cùng lịch sử trạng thái, câu ngoài lượt chạy được giữ. [Playwright](../frontend/e2e/business-workflows-phase1-4.spec.ts) · [Cleanup](../database/scripts/cleanup-e2e-data.ps1)
- [x] Khôi phục bản sao DB có dữ liệu từ trước 04/12, chạy migration hai lần, đối chiếu số bản ghi và các giá trị được bổ sung. Kiểm thử tạo bản ghi mới cho campaign, donation, programme registration và query qua trình duyệt trên DB đã nâng cấp. [Migrations](../database/migrations) · [Hướng dẫn triển khai](DEPLOYMENT_GUIDE.md)
- [x] Chạy lại integration và Playwright với giới hạn RAM mới. Lưu đỉnh working set của Vmmem, đỉnh RAM cgroup và bằng chứng 0 OOM, 0 restart trong cả hai lượt.

### P1 · Hoàn tất hồ sơ và tiêu chí chất lượng

- [x] Lưu bằng chứng demo theo vai trò Khách, User và Admin trên commit dc63593.
- [x] Đo AC-20 cho chín luồng ưu tiên trên DB demo. Cả chín đạt ngưỡng ≤ 3 giây trong lượt đo.
- [x] Đồng bộ README, báo cáo dự án và hồ sơ QA theo `dc63593`. Gói `GiveAid-handoff-dc63593.zip` lưu ba artifact gốc CI #41, chín ảnh demo, số đo AC-20, CSV RAM/OOM và bản sao tài liệu. [README](../README.md) · [Báo cáo dự án](PROJECT_REPORT.md) · [Hồ sơ kiểm thử](TESTING_DOCUMENTATION.md)
- [ ] Xử lý hoặc ghi nhận quyết định chấp nhận rủi ro cho ba mục mức cao từ `npm audit --omit=dev` ngày 08/12 (`follow-redirects`, `react-router`, `react-router-dom`). Rà 26 cảnh báo lint, ưu tiên dependency của React hooks và cập nhật trạng thái trong effect ở các màn quyên góp/quản trị. [Lockfile frontend](../frontend/package-lock.json)

### Sau đánh giá · Chứng nhận

- [ ] Đính kèm chứng nhận chính thức khi Aptech cấp. [Mục chứng nhận trong báo cáo](PROJECT_REPORT.md#1-certificate-of-completion-vị-trí-đính-kèm-chứng-nhận)

### Theo phạm vi · Staging/Production và Android

- [ ] Nếu bàn giao môi trường triển khai, chạy smoke test qua HTTPS với CORS/cookie thực tế và SMTP TLS trên staging. Kiểm tra email xác minh, đặt lại mật khẩu, biên lai và thông báo nghiệp vụ. Diễn tập backup/restore trước khi duyệt triển khai. [Hướng dẫn triển khai](DEPLOYMENT_GUIDE.md)
- [ ] Nếu bàn giao Android, chốt URL Gateway HTTPS cho WebView, chạy build sạch và thử cài trên thiết bị/emulator. Xác minh login, refresh cookie, mở link từ email và luồng quyên góp giả lập. Lưu APK/AAB và hướng dẫn build theo cùng commit bản giao.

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

**Điều kiện nộp bản web:** chốt quyết định về các rủi ro phụ thuộc còn mở. Chứng nhận Aptech bổ sung sau đánh giá.
