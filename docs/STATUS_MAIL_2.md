# Status Mail số 2 — Báo cáo Tiến độ & Chuẩn bị Bàn giao eProject

**Ngày gửi dự kiến:** 01/12/2026  
**Dự án:** Give-AID NGO Platform (*Rooted Together*) — Phiên bản `v2.2`  
**Kính gửi:** eProjects Team / Giảng viên hướng dẫn  
**Nhánh làm việc:** `develop`  

---

## 1. Tóm tắt Trạng thái Hiện tại

Nhóm dự án đã hoàn tất toàn bộ giai đoạn khắc phục bảo mật **P0 (Mục 1–6)**, hoàn thiện chức năng & kỹ thuật **P1 (Mục 7–16)**, bộ yêu cầu nâng cấp kiến trúc & độ tin cậy **v2.2 (`R-01` → `R-10`)**, kiểm thử tự động đa tầng (**Unit + Integration + Playwright E2E + CI workflow**) và hồ sơ tài liệu bàn giao đồng bộ.

## 2. Các Hạng mục Đã Hoàn thành & Xác minh

- **Kiến trúc & Bảo mật Nâng cao (`v2.0` + `v2.2`):**
  - Hoàn thiện xác thực email bắt buộc, quên/đặt lại mật khẩu, Password Policy 8 ký tự, Lockout 5/5 và **HttpOnly Cookie Refresh Token + Rotation/Reuse Detection + Signed CSRF + Single-Flight Refresh**.
  - **Idempotency & Tracking quyên góp chuẩn hóa (`R-01`, `FIX-01`–`FIX-04`):** `POST /api/donations` áp dụng `[Authorize]` (`IdempotencyScope = user:<UserId>`, quyết định `DEC-01`) + chữ ký HMAC-SHA256 v2 `RequestFingerprint` (trả HTTP `409 Conflict` khi dùng lại key với payload khác) và **gỡ bỏ hoàn toàn `TrackingToken`** khỏi `DonationReceiptResponse` & `TrackingTokenRotateResponse` (cấp lại link qua `DonationTrackingRotatedEvent` email đã mã hóa).
  - **Bảo vệ Transactional Outbox (`R-03`):** Toàn bộ email, token, link và lời nhắn trong Outbox/RabbitMQ được mã hóa **AES-256-GCM** gắn AAD (`PayloadVersion|EventType|MessageId`), hỗ trợ xoay vòng khóa `PreviousKeys` qua các lần restart.
  - **Database-per-Service 4 DB & Durable Inbox (`R-02`, `FIX-05`–`FIX-07`):** Tạo database riêng `NotificationDb` (`04_NotificationDb_Full.sql` + EF Core Migration `InitialNotificationDb`) chứa bảng `ProcessedMessages` (Unique Index `(MessageId, ConsumerName)`, Lease heartbeat `RenewLeaseAsync`, `LeaseLostException`, RowVersion CAS, bỏ `IMemoryCache` fallback, `PermanentNotificationException` -> `DeadLettered`, bounded SMTP timeout, cleanup retention >= 14 ngày).
  - **Khôi phục Friend Invitation & Redis Fail-Closed (`R-06`, `FIX-08`, `FIX-09`):** Khôi phục toàn vẹn `EmailInvitations` (forward migration `20261201_Restore_EmailInvitations.sql`), API `POST /api/content/invitations`, `InviteFriendModal`, **Redis 7 distributed rate limiter** (fail-closed + auth password ngoài Development) và phản hồi HTTP `429` kèm `Retry-After` không auto-retry ở FE.
  - **Phạm vi SMTP (`R-08`):** Nghiệm thu toàn bộ luồng email qua **Mailpit** (`localhost:1025` / `http://localhost:8025`); `MailKitEmailSender` giữ nguyên enforcement bắt buộc TLS + kiểm chứng certificate ở Staging/Production. *(Lưu ý minh bạch: Kết nối SMTP Provider thật trên Staging/Production chưa được thử nghiệm trong đợt nghiệm thu local này).*

- **Kết quả Kiểm thử Tự động Mới nhất (01/12/2026 — Commit `1e42fb7`, sau `FIX-01` → `FIX-09`):**
  - **Backend Release Build:** `0 Warnings, 0 Errors`.
  - **Backend Unit Tests (`GiveAid.Tests`):** **68/68 Passed** (`0 Failed`, `0 Skipped`) kèm XPlat Code Coverage (`coverage.cobertura.xml`).
  - **Backend Integration Tests (`GiveAid.IntegrationTests` — Testcontainers SQL Server 2022, RabbitMQ, Mailpit, Redis, YARP):** **12/12 Passed** (`0 Failed`, `0 Skipped`).
  - **Frontend Lint / TypeCheck / Vitest / Build:** `0 errors`, Vitest **5 files / 15 tests Passed**, `vite build` thành công.
  - **Frontend Playwright E2E (Chromium headless trên stack thật):** **4/4 test cases trên 2 spec files Passed** (`38.4s` trên CI, `0 skipped`, `E2E_REQUIRE_ADMIN=true`).
  - **Database Backup, Checksum SHA-256 & Trial Restore:** Sao lưu & khôi phục thử nghiệm thành công **4 databases** (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb` — batch `20261201_220258`).
  - **Secret Scan (`Gitleaks`):** Quét toàn bộ 20 commits lịch sử Git trên CI (`secret-scan`) & bản source sạch — `no leaks found` (exit code 0). Toàn bộ secret dev cục bộ trong `.env` không trùng với bất kỳ giá trị mẫu lịch sử nào.
  - **GitHub Actions CI trên nhánh `develop` (`R-07`):** Đã commit (`1e42fb7105656f759d901e12102c969494a9a9d5`) và push lên `origin/develop`. Toàn bộ **5/5 jobs PASS** (`secret-scan`, `backend-unit`, `backend-integration`, `frontend`, `e2e-playwright`):
    - **Push Run ID:** [`46674211300`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46674211300) (`completed / success`)
    - **PR Run ID:** [`46674224717`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46674224717) (`completed / success`)

- **Bộ Hồ sơ Bàn giao Đã Hoàn thiện (`docs/` & `Downloads` tách riêng theo `R-09`):**
  - [PROJECT_REPORT.md](./PROJECT_REPORT.md) (13/13 mục, kèm vị trí đính kèm Certificate chính thức)
  - [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) + 4 ERD nguồn ([IdentityDb.mmd](./erd/IdentityDb.mmd), [DonationDb.mmd](./erd/DonationDb.mmd), [ContentDb.mmd](./erd/ContentDb.mmd), [NotificationDb.mmd](./erd/NotificationDb.mmd))
  - [TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md) (20 AC SRS + Ma trận 29/29 tiêu chí cuối đều PASS)
  - [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) & [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)

## 3. Đầu việc Cuối cùng Phía Chủ Repository / Hội đồng

1. Vào **GitHub Repository Settings -> Code security** của `HuyNguyen2610205/eProject` xác nhận/bật **Secret Scanning** và **Push Protection** trên GitHub UI (`R-10`).
2. Đính kèm bản **Certificate of Completion** chính thức vào `docs/certificates/` và Mục 1 của [PROJECT_REPORT.md](./PROJECT_REPORT.md) khi được Hội đồng cấp (khi bàn giao, nộp tách biệt gói source sạch và gói artifacts + 4 file `.bak` + SHA-256 theo `R-09`).
3. Trước khi vận hành Staging/Production thực tế (`R-08`), cấu hình và kiểm thử kết nối SMTP provider có TLS/CA thật.

Trân trọng,  
Nhóm Phát triển Dự án Give-AID
