# Tài liệu Kiểm thử (Testing Documentation) — Give-AID NGO Platform

**Automation 4 role (18/12/2026):** chạy `npm --prefix frontend run e2e:isolated` để dựng dữ liệu/tài khoản riêng và chạy full E2E. Hướng dẫn hiện hành: [runbook](AUTOMATION_TEST_RUNBOOK.md), [ma trận bao phủ](AUTOMATION_COVERAGE.md), [kế hoạch](AUTOMATION_TEST_PLAN.md). Các kết quả bên dưới thuộc các đợt lịch sử, không thay thế báo cáo của lượt chạy mới.

**Phiên bản hệ thống:** v2.5 (Hoàn thiện Luồng Nghiệp vụ v1.0: Giai đoạn 1–5, `BW-01` → `BW-18`)  
**Thời điểm chạy kiểm thử gần nhất:** 08/12/2026

**Mục tiêu:** Tổng hợp chiến lược kiểm thử, test cases, kết quả thực tế (`.trx`, `coverage.cobertura.xml`, Vitest, Playwright E2E lặp lại + CI report, 4-DB Backup/Restore, Gitleaks), các lỗi đã phát hiện/khắc phục và bảng nghiệm thu **20 AC Criteria (SRS)** + **29 Tiêu chí Nghiệm thu cuối**.

---

## 1. Môi trường & Công cụ Kiểm thử

| Thành phần | Phiên bản / Cấu hình thực tế |
|---|---|
| **.NET SDK** | `10.0.401` (`backend/eProject.slnx`) |
| **Node.js / npm** | `v24.21.0` / `npm 11.19.0` |
| **Unit Test Framework (BE)** | `xUnit` + `Moq` + `coverlet.collector` (XPlat Code Coverage) |
| **Integration Test Stack (BE)** | `WebApplicationFactory` + YARP `IForwarderHttpClientFactory` + `Testcontainers` 4.17.0 (SQL Server 2022, RabbitMQ 3.13, Mailpit, Redis 7-alpine) |
| **Frontend Test Stack** | `oxlint` (116 rules), `tsc -b --noEmit`, `Vitest v3.2.7`, `Vite v8.3.4` |
| **E2E Browser Automation** | `@playwright/test` `v1.65.1` trên Chromium headless (`workers: 1`, lưu screenshot/trace khi lỗi, `E2E_REQUIRE_ADMIN=true`) |
| **Database & Infrastructure Local** | SQL Server 2022 Express (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`), RabbitMQ (`giveaid-rabbitmq`), Mailpit (`giveaid-mailpit`), Redis (`giveaid-redis`) |
| **Dữ liệu kiểm thử** | Hoàn toàn giả lập không PII thật (`e2e.*.<E2E_TEST_RUN_ID>.*@example.com`, thẻ giả lập Luhn `4242 4242 4242 4242`), tự động dọn dẹp theo `E2E_TEST_RUN_ID` sau E2E. |

---

## 2. Kết quả trên commit bàn giao dc63593

Commit bàn giao `dc63593` trên `develop` đạt **193/193 test** và **5/5 job CI** ngày 08/12/2026. Kết quả gồm 106/106 backend unit, 27/27 integration, 51/51 Vitest và 9/9 Playwright Chromium. Invite Friend và ca cleanup có dữ liệu lời mời nằm ngoài phạm vi nghiệm thu. [GitHub Actions #41](https://github.com/HuyNguyen2610205/eProject/actions/runs/48067632782)

| Kiểm tra | Kết quả | Bằng chứng CI |
| --- | --- | --- |
| Backend unit | 106/106 | unit-test-results |
| Integration | 27/27 | integration-test-results |
| Frontend | 51/51 Vitest, lint, typecheck và build đạt | Log job frontend |
| Playwright Chromium | 9/9 | playwright-report |
| Gitleaks | Đạt | Log job Secret Scan |

AC-20 đạt ở cả 9 luồng demo trên DB riêng, 149–1.250 ms với một mẫu mỗi luồng. [Demo, số đo và RAM/OOM](COMPLETION_PLAN.md)

### Nghiệm thu giai đoạn 4 trên Web và Android ngày 09/12/2026

Lượt `p412090849342e26` chạy trên code `b52d3ae` cùng các thay đổi Capacitor và giao diện từ giai đoạn 2–3 trong workspace. Chromium và Android WebView trên emulator API 37 dùng chung YARP Gateway, bốn cơ sở dữ liệu SQL Server riêng và các container Redis, RabbitMQ, Mailpit dành cho kiểm thử. Các ca ghi dữ liệu dùng tài khoản giả lập và tài khoản quản trị riêng. Thanh toán dùng thẻ thử của hệ thống mô phỏng.

| Bộ kiểm thử | Kết quả | Phạm vi |
| --- | --- | --- |
| Backend unit | 106/106 đạt | Toàn bộ `GiveAid.Tests`. |
| Backend integration | 29/29 đạt | Toàn bộ `GiveAid.IntegrationTests` với Testcontainers. |
| Frontend unit | 56/56 đạt | Toàn bộ Vitest. |
| Web E2E | 10/10 đạt | Toàn bộ Playwright Chromium, gồm các ca yêu cầu Admin. |
| Android E2E | 8/8 đạt | App Capacitor debug trên emulator, kết nối với API thật và đối chiếu với Chromium. |

| Luồng Android | Bằng chứng |
| --- | --- |
| Khách xem chiến dịch | Gateway trả `200` và dữ liệu chiến dịch hiển thị trong app. |
| Tài khoản | Đăng ký trong app, lấy liên kết xác minh từ Mailpit và đăng nhập thành công trên cả app lẫn web. |
| Quyên góp giả lập | App nhận mã giao dịch với `200`. Gửi lại cùng khóa và dữ liệu trả cùng mã. Đổi số tiền với khóa cũ trả `409 IDEMPOTENCY_KEY_CONFLICT`. Web hiển thị đúng một giao dịch. |
| Tra cứu công khai | Liên kết từ email hiển thị giao dịch cho khách. Token sai bị từ chối. Kết quả công khai không chứa email, số điện thoại hoặc ghi chú của người quyên góp. |
| Đăng ký chương trình | App tạo đăng ký với `200`, lần đăng ký trùng trả `400`, web hiển thị cùng chương trình. |
| Hỗ trợ và phân quyền | App gửi yêu cầu hỗ trợ. API quản trị trả `403` cho người dùng thường, và tuyến quản trị trên app từ chối tài khoản này. |
| Duyệt và phản hồi | Admin trên web duyệt đăng ký, Mailpit nhận email và hồ sơ Android hiển thị `Approved`. API gửi phản hồi hỗ trợ trả `200`. |
| Quản trị trên Android | Tài khoản Admin của môi trường thử mở được trang quản trị trong Android WebView. |

Đối soát SQL sau lượt Android ghi nhận **1 khoản quyên góp, 1 đăng ký `Approved`, 1 yêu cầu hỗ trợ `Resolved` và 1 phản hồi** cho tài khoản kiểm thử. Ca đặt lại mật khẩu, CRUD chiến dịch và quản trị nội dung thuộc lượt web. Kiểm thử Android dùng bản debug và emulator API 37. SMTP được xác minh bằng Mailpit cục bộ.

### Nghiệm thu APK Android giai đoạn 5 ngày 09/12/2026

Bản **Rooted Together Trial** `1.0-trial` (`org.rootedtogether.app.trial`) được build với R8, ký v2 và cài thành công trên emulator API 37. Android không cấp endpoint WebView DevTools cho tiến trình Trial. APK dùng giao diện đóng gói và gọi backend qua proxy HTTPS cục bộ.

| Kiểm tra | Kết quả |
| --- | --- |
| Tải dữ liệu | API danh sách chiến dịch trả `200` và dữ liệu hiện trong app. |
| Đăng nhập và hồ sơ | API đăng nhập và hồ sơ trả `200` trên APK đã cài. Cookie phiên qua HTTPS dùng `HttpOnly`, `Secure` và `SameSite=Lax`. |
| Khởi động lại | Sau khi dừng hẳn tiến trình app, refresh trả `200` và mở được hồ sơ. WebView ghi cookie xuống bộ nhớ bền vững sau đăng nhập, làm mới phiên và đăng xuất. |
| Đăng xuất | Logout trả `200`. Lần khởi động lạnh tiếp theo trả `401` khi thử làm mới phiên. |
| Cấu hình phát hành | Gradle từ chối hostname localhost cho `release`. Đã kiểm tra asset và manifest release với hostname mẫu, cùng các thiết lập TLS tách riêng khỏi Trial. |
| Hồi quy | 56/56 Vitest và 2/2 Playwright về xác thực web đạt. Android debug unit test và lint khi build Trial chạy thành công. |

Nghiệm thu sử dụng backend Development và Mailpit. Việc nghiệm thu bản phân phối với tên miền thật, khóa ký phát hành và điện thoại vật lý thuộc đợt triển khai riêng. [Hướng dẫn chạy backend, build và cài APK](DEPLOYMENT_GUIDE.md#35-cài-apk-android-trial-và-nối-backend-cục-bộ)

### Kiểm thử hồi quy toàn bộ bộ test ngày 09/12/2026

| Bộ kiểm thử | Kết quả |
| --- | --- |
| Backend unit và integration | 106/106 unit và 29/29 integration đạt. |
| Frontend | Build và lint đạt, 56/56 Vitest đạt. |
| Web E2E | 9/10 đạt trong lượt chạy liền. Ca danh sách đối tác nhận `429` trong lượt chạy và đạt khi chạy riêng, nên cả 10 ca đều có kết quả đạt. |
| Android debug | 1/1 unit, 1/1 instrumentation, 9/9 luồng nghiệp vụ và 24/24 kiểm tra mở màn hình đạt trên emulator API 37. |
| APK Trial đã ký | Đăng nhập, hồ sơ, khôi phục phiên sau khi tắt tiến trình và đăng xuất đạt. Sáu màn hình công khai và nút Back được kiểm tra trực tiếp trên APK. |

Các luồng nghiệp vụ chạy với Gateway, SQL Server và Mailpit, gồm xác thực tài khoản, quyên góp giả lập và chống trùng, tra cứu công khai, chương trình tình nguyện, hỗ trợ và cấp quyền nhà từ thiện. Sau khi Admin phê duyệt nhà từ thiện, phiên cũ bị thu hồi và lần đăng nhập mới mở được khu vực tương ứng. Đối soát SQL của tài khoản Android ghi nhận đúng một khoản quyên góp, một đăng ký chương trình đã duyệt, một yêu cầu hỗ trợ đã giải quyết với một phản hồi, và một hồ sơ nhà từ thiện được duyệt.

Đã cập nhật ca instrumentation theo package Android thực tế và sửa ca đặt lại mật khẩu để chờ phản hồi API và màn hình xác nhận trước khi đăng nhập lại. Ca About CMS từng hết thời gian chờ email xác minh và đạt khi chạy lại. Kiểm thử này dùng emulator, hệ thống thanh toán mô phỏng và SMTP cục bộ.

### Kiểm thử hiển thị thanh toán ngày 09/12/2026

Kiểm tra trang `/donate` trên Chrome mobile 320 và 390 px, Chrome desktop 1280 px (VI/EN) và WebView Android debug 411 px trên emulator API 37. Các giao dịch dùng thẻ mô phỏng và cơ sở dữ liệu riêng. Các phản hồi `409`, `429`, `503`, mất mạng và chuỗi lỗi không có dấu cách được mô phỏng có kiểm soát. Ca từ chối `402`, giới hạn số tiền `400` và biên nhận thành công `200` chạy qua backend thật.

| Phát hiện | Kết quả quan sát |
| --- | --- |
| Sai số tiền thập phân | Nhập `12.50` hiển thị `1250` trên web mobile và Android. Bắt request trên web xác nhận payload có `amount: 1250`. Request này được chặn trong test trước khi tới backend. |
| Lỗi nằm ngoài vùng nhìn | Ngay sau khi bấm gửi, lỗi số thẻ sai, thẻ hết hạn, CVV ngắn, vượt hạn mức, thẻ bị từ chối, mất mạng và các lỗi API thử nghiệm nằm phía trên viewport. Banner lỗi ở bước nhập thẻ chưa có `role="alert"` hoặc `aria-live`. Ca số tiền bằng 0 có alert cạnh trường nhập và nằm trong vùng nhìn. |
| Chuỗi dài làm tràn bố cục | Với phản hồi thử nghiệm chứa chuỗi dài không có dấu cách, trang rộng thêm khoảng 3.095 px trên web 320 px và 3.003 px trên Android. Test không thể bấm nút gửi lại cho tới khi mở lại biểu mẫu. |
| Trộn ngôn ngữ | Giao diện EN vẫn hiển thị nội dung tiếng Việt do backend trả về cho thẻ bị từ chối và số tiền vượt giới hạn. |

Kiểm tra thêm cho thấy trường tên chủ thẻ bắt buộc chặn gửi, HTTP `429` hiển thị đúng thời gian chờ 37 giây, và lỗi mất mạng giữ nguyên khóa chống trùng khi gửi lại. Trong ca phản hồi chậm, nút hiện trạng thái đang xử lý và bấm đúp chỉ phát một request thành công. Biên nhận tối thiểu có phí trả đúng $1.00 + $0.03 = $1.03. Đối soát SQL tìm thấy bốn giao dịch thử thành công và không có tài khoản thử nào bị ghi trùng giao dịch thành công.

#### Kiểm thử hồi quy sau khi sửa

| Hạng mục | Kết quả trên web và Android |
| --- | --- |
| Nhập số tiền | `12.50` và `12,50` đều hiển thị `$12.50` ở bước xác nhận. API và biên nhận xác nhận đúng `12.50 USD` khi gửi `12.50`. Các giá trị `0`, `0.99`, `12.345` và `1,250` bị chặn trước bước thanh toán. |
| Hiển thị lỗi | Cảnh báo ở cạnh nút thanh toán, tự nhận tiêu điểm và nằm trong vùng nhìn sau khi gửi. Vùng cảnh báo có `role="alert"`. |
| Lỗi dài | Chuỗi thử nghiệm 385 ký tự liền dòng xuống dòng trong khung. Chiều ngang trang tăng 0 px ở cả Chrome 320 px và WebView 411 px. Nút gửi vẫn bấm được. |
| Ngôn ngữ | Phản hồi `400` khi vượt hạn mức và `402` khi thẻ bị từ chối hiển thị đúng tiếng Anh ở chế độ EN trên Chrome và Android. |
| Gửi lại | Lỗi mất mạng giữ nguyên khóa chống trùng. Chậm phản hồi làm nút hiển thị trạng thái đang xử lý. Bấm đúp chỉ tạo một yêu cầu thanh toán thành công. Biên nhận web cho khoản `$1.00` có phí trả đúng `$1.03`. |

Đạt 28/28 kiểm tra trên Chrome và 23/23 trên Android WebView. Ca Playwright cho quyên góp, biên nhận và tra cứu đã xác minh số tiền trong request lẫn phản hồi API. Các phản hồi `409`, `429`, `503`, mất mạng và lỗi chuỗi dài được mô phỏng. APK Trial đã được ký, cài trên emulator và nhận `200` từ API danh mục quyên góp qua HTTPS. Kết quả chi tiết và ảnh nằm trong thư mục cục bộ `.logs/payment-fix-qa/`.

### Lịch sử kiểm thử 04/12/2026

| Hạng mục kiểm thử | Lệnh thực thi | Kết quả quan sát | Bằng chứng / Artifact |
|---|---|---|---|
| **Backend Build (Release)** | `dotnet build backend/eProject.slnx -c Release --nologo` | **0 Warnings, 0 Errors** | Console build log |
| **Backend Unit Tests** | `dotnet test backend/Tests/GiveAid.Tests/GiveAid.Tests.csproj -c Release --no-build` | **100 Passed, 0 Failed, 0 Skipped** (`6s`) | `GiveAid.Tests` (gồm `Biz21ChangePasswordTests`) |
| **Backend Integration Tests** | `dotnet test backend/Tests/GiveAid.IntegrationTests/GiveAid.IntegrationTests.csproj -c Release --no-build` | **23 Passed, 0 Failed, 0 Skipped** (`58s`) | Testcontainers SQL/RabbitMQ/Redis/Mailpit (gồm `Biz21ChangePasswordIntegrationTests`) |
| **Frontend Lint / TypeCheck / Vitest / Build** | `oxlint`, `tsc -b --noEmit`, `npx vitest run`, `npm run build` | **0 Errors** (`oxlint` 27 warnings), **6/6 Files — 16/16 Vitest Passed**, `vite build` (`2210 modules`) | Console logs & `frontend/dist/` |
| **Frontend Playwright E2E** | `npm --prefix frontend run e2e` (`E2E_REQUIRE_ADMIN=true`) | **7/7 Passed (`2.2m`)** trên `3` spec files (`0 skipped`) | `auth-security`, `business-workflows-phase1-4`, `donation-programmes-admin` |

### Lịch sử đợt nghiệm thu v2.4 (01/12/2026)

| Hạng mục kiểm thử | Lệnh thực thi | Kết quả quan sát | Bằng chứng / Artifact |
|---|---|---|---|
| **Backend Build (Release)** | `dotnet build backend/eProject.slnx -c Release --nologo` | **0 Warnings, 0 Errors** (`11.85s`) | Console build log |
| **Backend Unit Tests** | `dotnet test backend/Tests/GiveAid.Tests/GiveAid.Tests.csproj -c Release --no-build` | **78 Passed, 0 Failed, 0 Skipped** (`2s`) | `unit-tests.trx` & `coverage.cobertura.xml` |
| **Backend Integration Tests** | `dotnet test backend/Tests/GiveAid.IntegrationTests/GiveAid.IntegrationTests.csproj -c Release --no-build` | **16 Passed, 0 Failed, 0 Skipped** (`31s`) | Testcontainers Docker (`29.9.3`) & `integration-tests.trx` |
| **Frontend TypeCheck** | `npm --prefix frontend run typecheck` | **0 Errors** (`tsc -b --noEmit`) | Console build log |
| **Frontend Lint** | `npm --prefix frontend run lint` | **0 Errors**, 26 cảnh báo sẵn có trên 151 files | Console `oxlint` log |
| **Frontend Unit Tests (Vitest)** | `npm --prefix frontend test -- --run` | **5/5 Test Files, 15/15 Tests Passed** (`4.47s`) | `vitest run` output |
| **Frontend Build (Production)** | `npm --prefix frontend run build` | **Build thành công** (`dist/`, 2211 modules, `1.13s`) | `frontend/dist/` |
| **Frontend Playwright E2E (2 lượt liên tiếp Local)** | `npm --prefix frontend run e2e` *(stack local `start.ps1`, `E2E_REQUIRE_ADMIN=true`, `E2E_CLEANUP_ENABLED=true`)* | **4/4 Passed lượt 1 (`46.9s`)** & **4/4 Passed lượt 2 (`43.5s`)**, `0 leaked rows`, giữ nguyên `admin@eproject.com` | Playwright + DB verification logs |
| **Docker Compose Validate** | `docker compose -f docker-compose.yml config --quiet` & `docker compose -f docker-compose.prod.yml config --quiet` | **Exit code 0** cho cả 2 file | Console CLI output |
| **SQL Backup, Verify & Restore Test** | `database/backup-databases.ps1 -TrialRestore` (4 DB) | **4/4 hợp lệ** (`29`/`5`/`15`/`2` bảng) + SHA-256 checksums (`20261201_231236`) | Output `sqlcmd` & `Get-FileHash` (mục 6) |
| **Gitleaks & GitHub Repo Security API** | `zricethezav/gitleaks:latest detect` & GitHub REST API `/repos/...` | **23 commits scanned — `no leaks found`**; GitHub `secret_scanning: enabled`, `secret_scanning_push_protection: enabled` | Job `Secret Scan` CI Run `46702463988` |

---

## 3. Unit Testing Checklist lịch sử

> **Cập nhật R-06:** Tính năng **Friend Invitation** đã được khôi phục đầy đủ kèm lớp `InvitationTests`, kiểm chứng tự mời bị chặn, validation, danh tính từ JWT claims, AES-GCM Outbox, Consumer HTML encoding và Redis rate limiting.

### 3.1. Backend Unit Tests (`78 Passed`)

| Nhóm / Test Class | File nguồn | Phạm vi kiểm thử chính (Expected vs Actual) | Trạng thái |
|---|---|---|---|
| `P0SecurityTests` | [P0SecurityTests.cs](../backend/Tests/GiveAid.Tests/P0SecurityTests.cs) | `RegisterAsync` không cấp JWT/RefreshToken và gửi Event có `UserId`; chặn Login khi `!EmailConfirmed`; `VerifyEmailAsync` xác nhận lần đầu & từ chối dùng lại; Resend/Forgot chống enumeration & rate limit; `MailKitEmailSender` ép TLS ở Production & HTML-encode link/input. | **PASS** |
| `P1TechnicalTests` | [P1TechnicalTests.cs](../backend/Tests/GiveAid.Tests/P1TechnicalTests.cs) | `LoginAsync` Lockout 5 lần sai & reset khi login đúng; `PasswordPolicy` đồng bộ; `RefreshTokenAsync` phát hiện reuse, thu hồi toàn bộ token user & chạy cookie-only; `CsrfTokenService` kiểm tra chữ ký & Origin; `CardValidationHelper` (Luhn 16 số, expiry MM/YY, CVV); `DonationService` retry SQL collision & replay `IdempotencyKey`; Notification consumer dedup `MessageId`. | **PASS** |
| `Part3UnitTests` (`PermissionTests`, `AuthServiceTests`, `EmailVerificationTests`, `PasswordResetTests`, `PasswordPolicyTests`, `EmailTemplateSecurityTests`, `DonationTrackingSecurityTests`) | [Part3UnitTests.cs](../backend/Tests/GiveAid.Tests/Part3UnitTests.cs) | `PermissionAuthorizationHandler` kiểm tra Auth/Admin/Claim; Login/Refresh chặn user inactive hoặc chưa verify; `RevokeAll` xóa phiên; Verify từ chối arg/token sai; ResetPassword từ chối token sai & thu hồi RefreshToken khi thành công; chặn weak/common passwords & validate DTO; kiểm tra URL https & HTML escape; tracking từ chối token giả mạo và chỉ serialize trường công khai. | **PASS** |
| `V22HardeningTests` (`DonationIdempotencyTests`, `OutboxEncryptionTests`, `DurableConsumerIdempotencyTests`, `InvitationTests`) | [V22HardeningTests.cs](../backend/Tests/GiveAid.Tests/V22HardeningTests.cs) | • **R-01:** Canonical HMAC-SHA256 không chứa PAN/CVV, key rotation `PreviousKeys`, `409 IDEMPOTENCY_KEY_CONFLICT`, cô lập theo `IdempotencyScope`, `TrackingToken == null` khi replay/tạo mới.<br>• **R-03:** AES-256-GCM nonce duy nhất mỗi lần mã hóa, AAD fail khi sửa `MessageId`/`EventType`/`PayloadVersion`, xoay vòng khóa `PreviousKeys`, từ chối plaintext.<br>• **R-02:** `SqlNotificationDeduplicationStore` giữ lease khi đang xử lý, reclaim lease hết hạn tăng `AttemptCount`, chuẩn hóa `LastErrorCode` không PII, xóa batch retention terminal rows mà giữ nguyên active lease.<br>• **R-06:** `ContentCmsService.SendFriendInvitationAsync` chặn self-invite & lưu atomic UoW; `FriendInvitationRequestedConsumer` giải mã AAD + HTML-encode; `RedisFixedWindowStore` chặn vượt ngưỡng & fail-fast khi `RequireDistributed=true`. | **Lịch sử. Các ca Invite Friend nằm ngoài bàn giao.** |
| `V23PostAuditTests` (`TrackingTokenRotationSecurityTests`, `DonationFingerprintV2Tests`, `DurableInboxLeaseAndRetryTests`, `RedisFailClosedAndRetryAfterTests`) | [V23PostAuditTests.cs](../backend/Tests/GiveAid.Tests/V23PostAuditTests.cs) | • **FIX-01:** Gỡ bỏ thuộc tính `TrackingToken` khỏi DTO HTTP tạo mới & xoay vòng; rollback hash cũ nếu gửi email Outbox lỗi.<br>• **FIX-02:** Canonical v2 kiểm tra đủ `DonorPhone`/`Notes`/`PaymentMethod`/`SimulateFailure` & phân biệt thẻ khác PAN trùng 4 số cuối (`409`).<br>• **FIX-05/06/07:** `RenewLeaseAsync` + heartbeat hủy token & ném `LeaseLostException`, bỏ fallback `IMemoryCache`, `PermanentNotificationException` vào `DeadLettered` không retry.<br>• **FIX-08/09:** Staging/Production bỏ qua `REDIS_REQUIRED=false`, bắt buộc Redis + password, fail-closed `DistributedRateLimiterUnavailableException`, xuất `Retry-After` chuẩn trên 429. | **PASS** |
| `DonationServiceTests` | [DonationServiceTests.cs](../backend/Tests/GiveAid.Tests/DonationServiceTests.cs) | Giao dịch hợp lệ lưu hash & xếp hàng email (không còn thuộc tính `TrackingToken` trên DTO); xoay vòng trả `RequestAccepted` & vô hiệu token cũ; mô phỏng thẻ lỗi lưu `Failed` và bỏ qua email; Cause inactive bị từ chối; Tracking bắt buộc token & loại bỏ PII. | **PASS** |
| `TokenServiceTests` | [TokenServiceTests.cs](../backend/Tests/GiveAid.Tests/TokenServiceTests.cs) | Access Token chứa đúng claim roles/permissions; Refresh Token sinh chuỗi ngẫu nhiên mật mã duy nhất. | **PASS** |
| `UserServiceTests` | [UserServiceTests.cs](../backend/Tests/GiveAid.Tests/UserServiceTests.cs) | Chặn tự khóa chính mình (`PreventSelfLock`), chặn khóa tài khoản Admin khác, cập nhật `IsActive` & `LockoutEnd` hợp lệ. | **PASS** |
| `NgoServiceTests` | [NgoServiceTests.cs](../backend/Tests/GiveAid.Tests/NgoServiceTests.cs) | Lọc NGO inactive, caching truy vấn mặc định, tạo NGO hợp lệ & hủy cache. | **PASS** |
| `NotificationConsumerTests` | [NotificationConsumerTests.cs](../backend/Tests/GiveAid.Tests/NotificationConsumerTests.cs) | `DonationCompletedConsumer` và `UserRegisteredVerificationConsumer` giải mã AAD và gọi `IEmailSender`. | **PASS** |
| `V24ClosureTests` (`F-01` → `F-03`) | [V24ClosureTests.cs](../backend/Tests/GiveAid.Tests/V24ClosureTests.cs) | • **F-01:** `ProductionAdminBootstrapper` chặn thiếu secret, chặn `admin@eproject.com` ngoài `Development`, tạo Admin chuẩn `EmailConfirmed=true`, idempotent không ghi đè mật khẩu, không lộ secret ra log.<br>• **F-02:** Heartbeat `LeaseLost` hủy `actionCts`, retry transient trong ngân sách trước `LeaseSafetyMargin`, fails-closed khi cạn retry hoặc gặp lỗi vĩnh viễn, `MarkFailed` DB outage ném `LeaseLostException`, `MailKitEmailSender` propagate cancellation.<br>• **F-03:** `NotificationDeliveryRetryOptions` mặc định `MaxDeliveryAttempts=4` (`3` retries), validate retention > retry window, `DeadLettered` không tự reclaim khi chưa gọi `RequeueDeadLetteredAsync`. | **PASS** |

### 3.2. Frontend Unit Tests (`Vitest — 5 Files / 15 Tests Passed`)

| File Test | Số Test | Nội dung kiểm chứng | Trạng thái |
|---|---:|---|---|
| [p1Security.test.tsx](../frontend/src/__tests__/p1Security.test.tsx) | 3 | Password policy 8 ký tự (khớp BE), Luhn/Expiry/CVV helper, `tokenStorage` chỉ lưu Access/CSRF trong memory & xóa key legacy `localStorage`. | **PASS** |
| [authPages.test.tsx](../frontend/src/__tests__/authPages.test.tsx) | 3 | `VerifyEmailPage` gọi `POST /api/auth/verify-email` thành công / thất bại; `authService.verifyEmail` & `resendVerificationEmail` gọi đúng endpoint. | **PASS** |
| [components.test.tsx](../frontend/src/__tests__/components.test.tsx) | 2 | Render & kiểm tra quyền menu Mailpit ở `AppHeader`, `FooterSection`. | **PASS** |
| `services.test.ts` -> [services.test.ts](../frontend/src/__tests__/services.test.ts) | 4 | Chuẩn hóa tham số, `rotateTrackingToken` & kết nối HTTP service layer. | **PASS** |
| [v22Features.test.tsx](../frontend/src/__tests__/v22Features.test.tsx) | 3 | Hook `useDonationIdempotencyKey` (v2, Web Crypto, khôi phục `sessionStorage` không PII/PAN/CVV); `InviteFriendModal` chặn tự mời & gửi payload; HTTP `429` + `Retry-After` hiển thị thời gian chờ & không auto-retry. | **Lịch sử. Các ca Invite Friend nằm ngoài bàn giao.** |

---

## 4. Integration Testing Checklist (`GiveAid.IntegrationTests — 16/16 Passed`)

Tất cả chạy qua `WebApplicationFactory` nối với **SQL Server 2022**, **RabbitMQ**, **Mailpit** và **Redis 7-alpine** container thật qua [GiveAidPlatformFixture.cs](../backend/Tests/GiveAid.IntegrationTests/Fixtures/GiveAidPlatformFixture.cs):

| File / Test Method | Kịch bản & Kiểm chứng thực tế | Kết quả |
|---|---|---|
| `SqlServerPersistenceAndRetryTests.Databases_InitializedWithExpectedSchemasConstraintsAndMigrations` | Khởi tạo sạch **4 DB** từ `01..04_*.sql` + `migrations/*.sql`; xác minh index `IX_Donations_IdempotencyScope_IdempotencyKey`, roles, `ContentDb.EmailInvitations` + seed Programme, `NotificationDb.ProcessedMessages` với `UQ_ProcessedMessages_MessageId_ConsumerName`. | **PASS** |
| `SqlServerPersistenceAndRetryTests.DonationService_RealSqlServerUniqueCollision_RetriesCleanlyAndPersists` | Ép đụng độ thật `SqlException` unique constraint trên `IX_Donations_TransactionCode`, kiểm tra retry thành công và không làm vỡ Outbox transaction. | **PASS** |
| `RabbitMqOutboxAndNotificationTests.RegisterUser_PersistsOutbox_PublishesToRabbitMq_AndDeliversVerificationEmailToMailpit` | Đăng ký qua Gateway -> lưu Outbox đã mã hóa `IdentityDb` -> dispatch RabbitMQ thật -> `Notification.Api` consumer giải mã & gửi email vào Mailpit thật. | **PASS** |
| `RabbitMqOutboxAndNotificationTests.RabbitMq_ConsumerRetryAndErrorDeadLetterQueue_RoutesFailedMessageToErrorQueue` | Consumer gặp lỗi vượt giới hạn retry -> kiểm tra message đi vào `_error` Dead-Letter Queue thực tế qua RabbitMQ Management API. | **PASS** |
| `ApiGatewayYarpSecurityTests.AuthFlow_EnforcesEmailConfirmed_HttpOnlyCookieRefresh_Csrf_AndReuseRevocation` | E2E API qua YARP: Register -> Login trước verify bị chặn 400 (`EMAIL_NOT_CONFIRMED`) -> Verify qua link Mailpit -> Login cấp Cookie `HttpOnly` (không có `refreshToken` trong JSON) -> chặn thiếu CSRF / Origin giả (`403`) -> Refresh xoay vòng token -> dùng lại token cũ kích hoạt reuse revocation. | **PASS** |
| `ApiGatewayYarpSecurityTests.YarpGateway_BlocksHeaderSpoofing_EnforcesRbac_AndAppliesRateLimiting` | Giả mạo header `X-User-Id`/`X-User-Roles` bị Gateway bóc bỏ; User truy cập route Admin bị `403 Forbidden`; vượt ngưỡng truy cập `tracking-limit` nhận `429 TooManyRequests`. | **PASS** |
| `DonationIntegrationTests.EndToEndDonation_PersistsTrackingHash_SendsMailpitEmail_IsIdempotent_AndProtectsPii` | Donate với `IdempotencyKey` -> JSON không có thuộc tính `trackingToken`; replay cùng mã GD; đổi `amount`/`donorPhone`/`notes` cùng key trả **`409 Conflict`**; Mailpit nhận link tracking; xoay vòng `rotate-token` không lộ token qua HTTP, gửi token mới qua Mailpit và vô hiệu token cũ (`404`). | **PASS** |
| `V22ResilienceAndSecurityTests.OutboxPersistence_ContainsZeroPlaintext_AndSupportsKeyRotationAcrossWorkerRestart` | **R-03:** Xác minh `[OutboxMessage].[Body]` trong SQL **không chứa plaintext** email/sender/message (chỉ có `v1:<KeyId>:<nonce>:<ct>:<tag>`); consumer dùng khóa mới + `PreviousKeys` giải mã thành công event mã hóa bằng khóa cũ qua RabbitMQ và gửi tới Mailpit. | **PASS** |
| `V22ResilienceAndSecurityTests.NotificationDb_DeduplicatesAcrossMultipleWorkerInstances_AndExposesAtLeastOnceLeaseBoundary` | **R-02 / FIX-05:** 2 `Notification.Api` instances đồng thời chia sẻ `NotificationDb` & RabbitMQ chỉ gửi **đúng 1 email** Mailpit với 1 dòng `Succeeded`; kiểm chứng `RenewLeaseAsync`, reclaim (`AttemptCount = 2`) và `LeaseLost` cho lease cũ trên SQL Server thật. | **PASS** |
| `V22ResilienceAndSecurityTests.FriendInvitation_RejectsSelfInvite_DeliversToMailpit_AndEnforcesRedisDistributedRateLimitAcrossInstances` | **R-06 / FIX-09:** `POST /api/content/invitations` chặn tự mời (`400`), gửi HTML-encoded email mời tới Mailpit; **2 `Content.Api` instances** chia sẻ cùng Redis container với limit 3 request cho cùng User -> request thứ 4 sang instance 2 nhận **`429 TooManyRequests`** kèm header **`Retry-After`**. | **Lịch sử. Các ca Invite Friend nằm ngoài bàn giao.** |
| `V22ResilienceAndSecurityTests.ProductionRateLimiter_WithoutRedisOrWhenDisconnected_FailsClosedWithNoInMemoryFallback` | **FIX-08:** Gateway trong Production thiếu Redis (kể cả `REDIS_REQUIRED=false`) fail-fast khi khởi động; endpoint có Redis mất kết nối trả **`503`** (không fallback In-Memory `200`). | **PASS** |
| `V22ResilienceAndSecurityTests.CorruptedNotificationPayload_RoutesDirectlyToDeadLettered_WithoutRetry` | **FIX-07:** Payload giải mã hỏng gửi qua RabbitMQ thật đi thẳng sang `DeadLettered` (`AttemptCount = 1`) không retry. | **PASS** |
| `V24ClosureIntegrationTests.IdentityCleanSqlAndDevSeedAndProdBootstrap_BehavePerEnvironmentPolicy` | **F-01:** `01_IdentityDb_Full.sql` sạch trên SQL Server thật (`0` tài khoản `admin@eproject.com`, giữ đủ roles/permissions); `ProductionAdminBootstrapper` tạo Admin Production hợp lệ; `01_IdentityDb_DevelopmentSeed.sql` chạy 2 lần tạo đúng 1 Admin Development. | **PASS** |
| `V24ClosureIntegrationTests.NotificationDb_RealSqlServer_EnforcesActiveLease_ExpiryReclaim_AndRejectsStaleWorkerMutations` | **F-02:** Worker 2 bị chặn khi lease còn hiệu lực, reclaim khi quá hạn (`AttemptCount=2`), worker 1 cầm lease cũ bị từ chối `LeaseLost` ở cả Renew / MarkSucceeded / MarkFailed trên SQL Server thật. | **PASS** |
| `V24ClosureIntegrationTests.RabbitMqAndNotificationDb_Retry4AttemptsToDlq_Permanent1AttemptToDlq_AndOpsRedriveSucceeds` | **F-03:** Lỗi tạm thời chạy đủ **4 lần thử** (`1` chính + `3` retry) -> `DeadLettered` (`AttemptCount=4`) + queue `*_error`; lỗi vĩnh viễn dừng sau **1 lần thử** -> `DeadLettered`; gọi `allow-redrive` (`X-Internal-Secret`) mở khóa chuyển `Failed` (`AttemptCount=0`), redrive thành công `Succeeded` và chống xử lý trùng lặp. | **PASS** |
| `V24ClosureIntegrationTests.CleanupE2eScript_GuardsEnvironments_AndDeletesOnlyTargetRunRowsAcrossDatabases` | **F-04:** Script `cleanup-e2e-data.ps1` từ chối `Production`/`Staging`/ID không hợp lệ; khi chạy `Testing` chỉ xóa dữ liệu `runA` trên `AspNetUsers`, `Donations`, `Causes`, `ProgrammeRegistrations`, `EmailInvitations`, bảo toàn nguyên vẹn dữ liệu `runB`. | **PASS** |

---

## 5. Kịch bản E2E của lượt nghiệm thu v2.4

Chạy tuần tự với 1 worker ([playwright.config.ts](../frontend/playwright.config.ts)) trên toàn bộ stack khởi động từ `start.ps1`, với `E2E_REQUIRE_ADMIN=true` và `E2E_TEST_RUN_ID`:

| Spec / Kịch bản | Mapping Kế hoạch (§19) | Bước kiểm chứng & Expected Result | Actual Result |
|---|---|---|---|
| [auth-security.spec.ts](../frontend/e2e/auth-security.spec.ts) (`Scenarios 1-7`) | #1, #2, #3, #4, #5, #6, #7 | Register -> không JWT trong storage -> Login trước verify bị chặn -> link `/verify-email` từ Mailpit -> Verify thành công -> Login -> tải lại `/profile` silent refresh khôi phục phiên -> Logout xóa phiên & redirect `/login`. | **PASS (`9.8s`)** |
| [auth-security.spec.ts](../frontend/e2e/auth-security.spec.ts) (`Scenarios 8-9`) | #8, #9 | Forgot Password -> Mailpit nhận link *"đặt lại mật khẩu"* -> token giả bị từ chối -> link reset thật đổi mật khẩu mới -> Login & vào `/profile`. | **PASS (`11.3s`)** |
| [donation-programmes-admin.spec.ts](../frontend/e2e/donation-programmes-admin.spec.ts) (`Scenarios 10-15`) | #10–#15, #16 (User guard) | `/donate` từ chối thẻ sai Luhn/hết hạn/CVV -> thẻ Luhn hợp lệ nhận `#GD-...`, không PAN/CVV trong storage -> lấy link `/donations/track` từ Mailpit -> tab ẩn danh thiếu/sai token báo lỗi, đúng link không chứa PII -> vào `/programmes` **bắt buộc** tìm & đăng ký cùng một thẻ chương trình, kiểm tra chống đăng ký trùng lặp -> `/profile` kiểm tra cả tab Donations & Events -> mở modal **Mời bạn bè** chặn tự mời -> gửi mời hợp lệ nhận email trong Mailpit -> thử vào `/admin` bị chặn. | **PASS (`24.4s`)** |
| [donation-programmes-admin.spec.ts](../frontend/e2e/donation-programmes-admin.spec.ts) (`Scenario 15b`) | #16 (Admin CRUD) | Chạy **bắt buộc** (`E2E_REQUIRE_ADMIN=true`, không skip): đăng nhập Admin -> `/admin/campaigns/new` tạo & xuất bản chiến dịch `E2E Clean Water <runId>` -> hiển thị trong danh sách Admin. *(Sau test dọn sạch toàn bộ dữ liệu theo `E2E_TEST_RUN_ID`).* | **PASS (`2.9s`)** |

---

## 6. Bằng chứng Kiểm thử Backup & Restore 4 Databases (AC-28)

Đã thực hiện trực tiếp bằng [backup-databases.ps1](../database/backup-databases.ps1) (`-TrialRestore`) trên `SQL Server 2022 Express (localhost)` ngày `01/12/2026`:
- Chạy `BACKUP DATABASE` cho cả **4 DB** (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`) vào `database/backups/` (gitignored theo rule `*.bak`).
- Chạy `RESTORE VERIFYONLY`: cả 4 file trả về `The backup set on file 1 is valid.`
- Chạy `RESTORE DATABASE ..._Verify_<stamp>` bằng `WITH MOVE`, kiểm tra `INFORMATION_SCHEMA.TABLES` thành công rồi xóa 4 DB tạm:

| File Backup (gitignored) | SHA-256 Checksum | `RESTORE VERIFYONLY` | Trial `RESTORE` |
|---|---|---|---|
| `IdentityDb_20261201_231236.bak` | `1CF5E4B6BE88970A83312B0CE9DD5D30AEC6443AFC710F324BEBE7F4D3A11F5C` | Hợp lệ | Thành công (`29` base tables trên instance local) |
| `DonationDb_20261201_231236.bak` | `2C452FBA7E914D0BCBCA0B874616FCF8962CF07759A9875B6133D65FA16BE916` | Hợp lệ | Thành công (`5` base tables) |
| `ContentDb_20261201_231236.bak` | `C654954B37FF84039DE78D11BB5938459A0AA3725D2355A7DC8481A26BD9E66C` | Hợp lệ | Thành công (`15` base tables — gồm `EmailInvitations` & `AppliedSqlMigrations`) |
| `NotificationDb_20261201_231236.bak` | `21D5C714391D47C74CEEFC83D5FFEC6D42B58792F679FE27D86C96A7FE77FF5F` | Hợp lệ | Thành công (`2` base tables — `ProcessedMessages` & `__EFMigrationsHistory`) |

---

## 7. Ma trận Nghiệm thu Cuối cùng (29 Tiêu chí v2.2 — `R-01` → `R-10`)

> **Quyết định phạm vi SMTP (`R-08`):** Đợt nghiệm thu hiện tại kiểm thử đầy đủ toàn bộ kịch bản gửi email qua **Mailpit local (`localhost:1025` / `http://localhost:8025`)**. Yêu cầu bắt buộc TLS + certificate validation hợp lệ trên Staging/Production vẫn giữ nguyên trong `MailKitEmailSender.cs`, nhưng **kết nối SMTP provider thật trên Staging/Production chưa được thử nghiệm trong đợt nghiệm thu này**.

| # | Tiêu chí | Bằng chứng thực tế | Trạng thái |
|---:|---|---|---|
| 1 | Backend Build thành công ở Release | `dotnet build backend/eProject.slnx -c Release` -> **0 Warnings, 0 Errors** | **PASS** |
| 2 | Frontend lint, typecheck và build thành công | `oxlint` 0 errors, `tsc -b --noEmit` 0 errors, `vite build` thành công | **PASS** |
| 3 | Docker Compose khởi động dependency đúng | `docker-compose.yml` & `docker-compose.prod.yml` `config --quiet` = 0; RabbitMQ, Mailpit, Redis hoạt động thực tế | **PASS** |
| 4 | SQL Server, RabbitMQ & Redis hoạt động, kết nối được | `SqlServerPersistenceAndRetryTests`, `RabbitMqOutboxAndNotificationTests`, `V22ResilienceAndSecurityTests` (4 DB + RabbitMQ + Redis 7-alpine) | **PASS** |
| 5 | Database migration/seed đúng | Khởi tạo sạch `01..04_*.sql` + 5 file `database/migrations/*.sql` + EF Migration `InitialNotificationDb` | **PASS** |
| 6 | API Gateway định tuyến chính xác | `ApiGatewayYarpSecurityTests` (gồm route `/api/content/invitations`) | **PASS** |
| 7 | Authentication/Authorization hoạt động đúng | `PermissionTests`, `ApiGatewayYarpSecurityTests`, E2E Scenarios 1–7 & 15a | **PASS** |
| 8 | Email Verification E2E hoạt động | Mailpit local thật + `P0SecurityTests` + `auth-security.spec.ts` *(Staging/Prod SMTP provider ngoài chưa test theo R-08)* | **PASS (Demo Local / R-08)** |
| 9 | Password Reset E2E hoạt động | Mailpit local thật + `PasswordResetTests` + `auth-security.spec.ts` *(R-08 Dev scope)* | **PASS (Demo Local / R-08)** |
| 10 | Account Lockout hoạt động theo policy | `P1TechnicalTests.LoginAsync_AccountLockout...` (5 lần sai / 5 phút) | **PASS** |
| 11 | Donation Mock & Idempotency Scope/Conflict hoạt động đúng | `DonationServiceTests`, `DonationIdempotencyTests` (`409` conflict), `DonationIntegrationTests`, E2E Scenario 10 | **PASS** |
| 12 | Luhn/Expiry/CVV validation; không lưu PAN/CVV | `CardValidationHelper`, `p1Security.test.tsx`, E2E Scenario 11 & storage check | **PASS** |
| 13 | Donation Tracking không lộ PII & không trả raw token trong HTTP POST | `DonationTrackingSecurityTests`, `DonationIntegrationTests` (`TrackingToken == null` ở HTTP), E2E 12–13 | **PASS** |
| 14 | Friend Invitation hoạt động từ FE -> BE/Email & Redis 429 | Ngoài phạm vi bản web bàn giao. Bộ lọc CI cũng loại ca cleanup có dữ liệu lời mời. | **Ngoài phạm vi** |
| 15 | RabbitMQ, AES-GCM Outbox & `NotificationDb` Deduplication | `OutboxEncryptionTests`, `DurableConsumerIdempotencyTests`, `V22ResilienceAndSecurityTests` (zero plaintext Outbox, key rotation, 2-worker dedup) | **PASS** |
| 16 | Refresh Token Rotation, HttpOnly Cookie & CSRF | `P1TechnicalTests`, `ApiGatewayYarpSecurityTests`, `auth-security.spec.ts` | **PASS** |
| 17 | Backend unit và Vitest | 106/106 backend unit, 51/51 Vitest. [GitHub Actions #41](https://github.com/HuyNguyen2610205/eProject/actions/runs/48067632782) | **PASS** |
| 18 | Backend Integration Tests đạt | 27/27 trên DB thử nghiệm. [GitHub Actions #41](https://github.com/HuyNguyen2610205/eProject/actions/runs/48067632782) | **PASS** |
| 19 | Frontend E2E Tests đạt | Chromium 9/9 trên DB thử nghiệm, có Admin. [GitHub Actions #41](https://github.com/HuyNguyen2610205/eProject/actions/runs/48067632782) | **PASS** |
| 20 | GitHub Actions CI đạt trên nhánh mục tiêu | 5/5 trên `dc63593`, nhánh `develop`. [GitHub Actions #41](https://github.com/HuyNguyen2610205/eProject/actions/runs/48067632782) | **PASS** |
| 21 | Không còn credential mặc định/secret hardcode Production | Quét toàn bộ repo + 23 commits lịch sử bằng **Gitleaks** (`no leaks found`); tách hoàn toàn `admin@eproject.com` sang Dev seed + `ProductionAdminBootstrapper`; GitHub **Secret Scanning & Push Protection** đã bật (`enabled` qua GitHub API). | **PASS** |
| 22 | Không còn lỗi bảo mật nghiêm trọng chưa xử lý trong audit | Khắc phục toàn bộ `P0`, `P1` và `R-01`–`R-10`; kết nối SMTP TLS provider ngoài ở Staging/Production chưa test thực tế theo quyết định `R-08` | **PASS (Scope Dev/Local; R-08 SMTP Prod chưa test)** |
| 23 | Project Report hoàn chỉnh | [PROJECT_REPORT.md](./PROJECT_REPORT.md) (13/13 mục) | **PASS** |
| 24 | ERD đầy đủ cho 4 Databases | [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) + 4 ERD `.mmd` (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`) | **PASS** |
| 25 | Unit Testing Checklist theo 20 AC Criteria hoàn chỉnh | Mục 12 `PROJECT_REPORT.md` & Mục 3, 7 tài liệu này (toàn bộ 20/20 AC PASS) | **PASS** |
| 26 | Demo Data & Demo Script đầy đủ | [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) | **PASS** |
| 27 | Deployment Guide đầy đủ và chạy được | [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) (`start.ps1`, `stop.ps1`, `docker compose`, `backup-databases.ps1`) | **PASS** |
| 28 | Có Database Backup & hướng dẫn Restore đã thử | 4 file `.bak` mới nhất + SHA-256 + `RESTORE VERIFYONLY` + Trial Restore (Mục 6) | **PASS** |
| 29 | `README`, `BACKLOG`, `ROADMAP` & Links đồng bộ thực tế | 0 đường dẫn tuyệt đối cục bộ trên toàn bộ Markdown; toàn bộ tài liệu đồng bộ v2.2 | **PASS** |
