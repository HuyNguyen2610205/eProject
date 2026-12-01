# Status Mail số 2 — Báo cáo Tiến độ & Chuẩn bị Bàn giao eProject

**Ngày gửi dự kiến:** 01/12/2026  
**Dự án:** Give-AID NGO Platform (*Rooted Together*) — Phiên bản `v2.4`  
**Kính gửi:** eProjects Team / Giảng viên hướng dẫn  
**Nhánh làm việc:** `develop`  

---

## 1. Tóm tắt Trạng thái Hiện tại

Nhóm dự án đã hoàn tất toàn bộ giai đoạn khắc phục bảo mật **P0 (Mục 1–6)**, hoàn thiện chức năng & kỹ thuật **P1 (Mục 7–16)**, bộ yêu cầu nâng cấp kiến trúc & độ tin cậy **v2.2 / v2.3 (`R-01` → `R-10`, `FIX-01` → `FIX-09`)**, vòng đóng gói hoàn thiện cuối **v2.4 (`F-01` → `F-05`)**, kiểm thử tự động đa tầng (**Unit + Integration + Repeated Local E2E + CI workflow**) và hồ sơ tài liệu bàn giao đồng bộ.

## 2. Các Hạng mục Đã Hoàn thành & Xác minh

- **Kiến trúc & Bảo mật Nâng cao (`v2.0` + `v2.2`):**
  - Hoàn thiện xác thực email bắt buộc, quên/đặt lại mật khẩu, Password Policy 8 ký tự, Lockout 5/5 và **HttpOnly Cookie Refresh Token + Rotation/Reuse Detection + Signed CSRF + Single-Flight Refresh**.
  - **Idempotency & Tracking quyên góp chuẩn hóa (`R-01`, `FIX-01`–`FIX-04`):** `POST /api/donations` áp dụng `[Authorize]` (`IdempotencyScope = user:<UserId>`, quyết định `DEC-01`) + chữ ký HMAC-SHA256 v2 `RequestFingerprint` (trả HTTP `409 Conflict` khi dùng lại key với payload khác) và **gỡ bỏ hoàn toàn `TrackingToken`** khỏi `DonationReceiptResponse` & `TrackingTokenRotateResponse` (cấp lại link qua `DonationTrackingRotatedEvent` email đã mã hóa).
  - **Bảo vệ Transactional Outbox (`R-03`):** Toàn bộ email, token, link và lời nhắn trong Outbox/RabbitMQ được mã hóa **AES-256-GCM** gắn AAD (`PayloadVersion|EventType|MessageId`), hỗ trợ xoay vòng khóa `PreviousKeys` qua các lần restart.
  - **Database-per-Service 4 DB & Durable Inbox (`R-02`, `FIX-05`–`FIX-07`):** Tạo database riêng `NotificationDb` (`04_NotificationDb_Full.sql` + EF Core Migration `InitialNotificationDb`) chứa bảng `ProcessedMessages` (Unique Index `(MessageId, ConsumerName)`, Lease heartbeat `RenewLeaseAsync`, `LeaseLostException`, RowVersion CAS, bỏ `IMemoryCache` fallback, `PermanentNotificationException` -> `DeadLettered`, bounded SMTP timeout, cleanup retention >= 14 ngày).
  - **Khôi phục Friend Invitation & Redis Fail-Closed (`R-06`, `FIX-08`, `FIX-09`):** Khôi phục toàn vẹn `EmailInvitations` (forward migration `20261201_Restore_EmailInvitations.sql`), API `POST /api/content/invitations`, `InviteFriendModal`, **Redis 7 distributed rate limiter** (fail-closed + auth password ngoài Development) và phản hồi HTTP `429` kèm `Retry-After` không auto-retry ở FE.
  - **Phạm vi SMTP (`R-08`):** Nghiệm thu toàn bộ luồng email qua **Mailpit** (`localhost:1025` / `http://localhost:8025`); `MailKitEmailSender` giữ nguyên enforcement bắt buộc TLS + kiểm chứng certificate ở Staging/Production. *(Lưu ý minh bạch: Kết nối SMTP Provider thật trên Staging/Production chưa được thử nghiệm trong đợt nghiệm thu local này).*

- **Hoàn thiện Vận hành & Đóng gói Cuối v2.4 (`F-01` → `F-05`):**
  - Tách hoàn toàn tài khoản `admin@eproject.com` khỏi `01_IdentityDb_Full.sql` sang `database/seeds/01_IdentityDb_DevelopmentSeed.sql` (chỉ chạy trong `Development`); bổ sung `ProductionAdminBootstrapper` (`bootstrap-production-admin.ps1`) cho Production từ secret env và cấm tài khoản demo ngoài Development (`F-01`).
  - Nâng cấp Heartbeat gia hạn lease **fail-closed** trên `Notification.Api` (`LeaseLost`, retry transient hữu hạn trước `LeaseSafetyMargin`, permanent error fail ngay, `MailKitEmailSender` propagate `OperationCanceledException` và không ghi trạng thái mù khi DB gián đoạn — `F-02`).
  - Thống nhất nguồn cấu hình retry duy nhất `NotificationDeliveryRetryOptions` (**`MaxDeliveryAttempts = 4`**: `1` chính + `3` exponential retries) cho cả MassTransit & `NotificationDb`, chặn tự reclaim `DeadLettered` và mở cổng Ops `allow-redrive` bảo vệ bằng `X-Internal-Secret` kèm validate retention >= retry window (`F-03`).
  - Duy trì hạ tầng container ephemeral trên GitHub CI (`Method A`) và thêm cơ chế dọn dữ liệu `E2E_TEST_RUN_ID` tự động sau E2E local (`cleanup-e2e-data.ps1` + `global-teardown.ts`, bị khóa ngoài `Development`/`Testing` — `F-04`).
- **Kết quả Kiểm thử Tự động Mới nhất (01/12/2026 — bản v2.4):**
  - **Backend Release Build:** `0 Warnings, 0 Errors`.
  - **Backend Unit Tests (`GiveAid.Tests`):** **78/78 Passed** (`0 Failed`, `0 Skipped`) kèm XPlat Code Coverage (`coverage.cobertura.xml`).
  - **Backend Integration Tests (`GiveAid.IntegrationTests` — Testcontainers SQL Server 2022, RabbitMQ, Mailpit, Redis, YARP):** **16/16 Passed** (`0 Failed`, `0 Skipped`).
  - **Frontend Lint / TypeCheck / Vitest / Build:** `0 errors`, Vitest **5 files / 15 tests Passed**, `vite build` thành công.
  - **Frontend Playwright E2E (Chromium headless lặp 2 lượt liên tiếp Local + Cleanup):** **4/4 test cases Passed ở cả lượt 1 (`46.9s`) và lượt 2 (`43.5s`)**, `0` dữ liệu rò rỉ sau teardown, `E2E_REQUIRE_ADMIN=true`.
  - **Database Backup, Checksum SHA-256 & Trial Restore:** Sao lưu & khôi phục thử nghiệm thành công **4 databases** (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb` — batch `20261201_231236`).
  - **Secret Scan (`Gitleaks`) & GitHub Repo Security API:** Quét toàn bộ 23 commits lịch sử Git trên CI (`secret-scan`) & bản source sạch (`no leaks found`); GitHub API xác nhận `secret_scanning: enabled` và `secret_scanning_push_protection: enabled`.
  - **GitHub Actions CI trên nhánh `develop` (`F-05` / `R-07`):** Đã commit (`fe7b2e374bffaef790fbe028656041b9eb481baf`) và push lên `origin/develop`. Toàn bộ **5/5 jobs `success`** (`secret-scan`, `backend-unit`, `backend-integration`, `frontend`, `e2e-playwright` với `4 passed (37.5s)`):
    - **Push Run ID:** [`46702463988`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702463988) (`completed / success`)
    - **PR Run ID:** [`46702484910`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702484910) (`completed / success`)

- **Bộ Hồ sơ Bàn giao Đã Hoàn thiện (`docs/` & `Downloads` tách riêng theo `R-09`):**
  - [PROJECT_REPORT.md](./PROJECT_REPORT.md) (13/13 mục, kèm vị trí đính kèm Certificate chính thức)
  - [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) + 4 ERD nguồn ([IdentityDb.mmd](./erd/IdentityDb.mmd), [DonationDb.mmd](./erd/DonationDb.mmd), [ContentDb.mmd](./erd/ContentDb.mmd), [NotificationDb.mmd](./erd/NotificationDb.mmd))
  - [TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md) (20 AC SRS + Ma trận 29/29 tiêu chí cuối đều PASS)
  - [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) & [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)

## 3. Đầu việc Cuối cùng Phía Chủ Repository / Hội đồng

1. **Đã hoàn thành trên GitHub Settings (`R-10`):** GitHub API xác nhận `secret_scanning: enabled` và `secret_scanning_push_protection: enabled` trên repository `HuyNguyen2610205/eProject`.
2. Đính kèm bản **Certificate of Completion** chính thức vào `docs/certificates/` và Mục 1 của [PROJECT_REPORT.md](./PROJECT_REPORT.md) khi được Hội đồng cấp (khi bàn giao, nộp tách biệt gói source sạch và gói artifacts + 4 file `.bak` + SHA-256 theo `R-09`).
3. Trước khi vận hành Staging/Production thực tế (`R-08`), cấu hình và kiểm thử kết nối SMTP provider có TLS/CA thật.

Trân trọng,  
Nhóm Phát triển Dự án Give-AID
