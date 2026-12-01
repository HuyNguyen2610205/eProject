# BACKLOG DỰ ÁN GIVE-AID (*ROOTED TOGETHER*)

> **Cập nhật:** 01/12/2026  
> **Nguồn yêu cầu:** `NGO-website.doc`, `Project Specification - NGO.DOC` & Kế hoạch hoàn thiện Give-AID v2.2  
> **Liên kết:** [ROADMAP.md](./ROADMAP.md) · [PROJECT_REPORT.md](./docs/PROJECT_REPORT.md) · [TESTING_DOCUMENTATION.md](./docs/TESTING_DOCUMENTATION.md) · [DESIGN.md](./DESIGN.md)  
> **Stack:** .NET 10 Microservices (Database-per-service: `IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`) + YARP API Gateway + Redis 7 + RabbitMQ/MassTransit Outbox (AES-256-GCM AAD) + Mailpit (Dev) + React 19 + Playwright.

---

## I. BẢNG PHỦ YÊU CẦU ĐỀ BÀI & BẢO MẬT (CẬP NHẬT 01/12/2026 — v2.2)

| Yêu cầu trong spec / Kế hoạch v2.2 | Hiện trạng thực tế |
| :--- | :--- |
| Menu Home, Donate, Track Donation, Help Centre, About us, Partners, Register | ✅ Đầy đủ điều hướng, hỗ trợ i18n Việt/Anh, thêm trang công khai `/donations/track` |
| ADMIN: sửa Partner, About us (7 sub-links), Help Centre, Contact, link Mailpit (Dev) | ✅ Hoàn thành (API + Admin Portal + nút Mailpit chỉ hiển thị cho Admin) |
| ADMIN: danh mục Donation/Cause & Phê duyệt Nhà từ thiện | ✅ Hoàn thành (`AdminCausesPage`, `AdminCampaignEditorPage`, `AdminPhilanthropistRequestsPage`) |
| ADMIN: xem & khóa/mở khóa thành viên; quản lý NGO, Programme, Gallery | ✅ Hoàn thành (`AdminUsersPage`, `AdminNgosPage`, `AdminProgrammesPage`, `AdminGalleryPage`) |
| ADMIN: trả lời Help Centre queries nhiều lượt + gửi email Outbox | ✅ Hoàn thành (`AdminQueriesPage` + `QueriesController` + Outbox AES-256-GCM + RabbitMQ consumer) |
| USER: đăng ký (8-char policy, không cấp JWT trước verify) & Email Verification E2E | ✅ Hoàn thành (Mailpit Dev / SMTP TLS Prod bắt buộc ngoài Dev, `VerifyEmailPage` StrictMode-safe) |
| USER: login an toàn (`HttpOnly` Cookie, CSRF signed double-submit, Lockout 5/5) | ✅ Hoàn thành (`AuthController`, `CsrfProtection`, single-flight `apiClient`) |
| USER: donate mock USD ($1–$100.000, Luhn 16 số, expiry, CVV) & Idempotency `409` | ✅ Hoàn thành (`DonationFingerprintHelper` HMAC-SHA256, `useDonationIdempotencyKey`, không trả `TrackingToken` qua HTTP, tra cứu `/donations/track`) |
| USER: mời bạn bè qua email (*Invite Friend*) | ✅ **Đã khôi phục đầy đủ (`R-06`):** `EmailInvitation` (`20261201_Restore_EmailInvitations.sql`), `InvitationsController`, Outbox AES-GCM, **Redis 7 rate limiting**, `InviteFriendModal.tsx` |
| USER: raise query & đăng ký tham gia Programme | ✅ Hoàn thành (`ContactPage`, `HelpCentreSection`, `ProgrammesPage` guard tải danh sách & chống trùng lặp) |
| QA: Unit, Vitest, Integration (SQL/RabbitMQ/Redis/Mailpit), Playwright E2E lặp lại, Gitleaks & CI | ✅ Đạt local & CI v2.4 (`fe7b2e3`): **78/78** Unit, **15/15** Vitest, **16/16** Integration, **4/4** Playwright E2E x2 lượt (`0 leaked`) & CI (`37.5s`), Gitleaks `23 commits / 0 leaks`, CI Run [`46702463988`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702463988) **5/5 Green** |

---

## II. BACKLOG THEO MỨC ƯU TIÊN

### P0 — Bảo mật & Sửa lỗi Bắt buộc (Hạng mục 1–6) — ✅ HOÀN TẤT (30/11/2026)
- [x] **Item 1:** Hoàn thiện Email Verification E2E (`/verify-email`, `UserId`, `history.replaceState`, `no-referrer`, không lộ token).
- [x] **Item 2:** Sửa Resend Verification & bảo vệ Forgot Password (chống enumeration, rate limit Gateway `email-action-limit`, gửi qua Outbox).
- [x] **Item 3:** Bảo mật Donation Tracking API (`PublicDonationTrackResponse` không PII, SHA-256 hash 32B + `FixedTimeEquals`, rotate token, rate limit `tracking-limit`, trang `DonationTrackPage.tsx`).
- [x] **Item 4:** Sửa bảo mật SMTP (`MailKitEmailSender.cs` bỏ callback bypass SSL, bắt buộc TLS + cert validation ngoài Development). *(Lưu ý `R-08`: đợt này chỉ test local qua Mailpit; SMTP provider TLS Staging/Prod chưa test thực tế).*
- [x] **Item 5:** Sửa Password Reset Email Link (`FrontendBaseUrl`, encode URL, thu hồi phiên cũ khi reset thành công).
- [x] **Item 6:** Quản lý Credentials & Secrets + quét Gitleaks (gỡ `appsettings.Development.json` khỏi git tracking, tách `.env` / `.env.example`, giữ ổn định keys giữa các lần `start.ps1`).

### P1 — Chức năng, Kỹ thuật, Kiến trúc & Hardening v2.2 (Hạng mục 7–16, `R-01`–`R-06`) — ✅ HOÀN TẤT (01/12/2026)
- [x] **Item 7:** Ép buộc `EmailConfirmed == true` và `IsActive == true` khi cấp JWT/Refresh.
- [x] **Item 8:** Hoàn thiện Account Lockout (`lockoutOnFailure: true`, 5 lần sai / 5 phút, reset counter).
- [x] **Item 9:** Thống nhất Password Policy 8 ký tự (BE `PasswordPolicy.cs` + `CommonPasswordValidator` & FE `passwordPolicy.ts`).
- [x] **Item 10:** Chuyển Refresh Token sang `HttpOnly` Cookie + Signed CSRF + Single-Flight Refresh (`apiClient.ts`, `tokenStorage.ts`).
- [x] **Item 11:** Hoàn thiện Card Validation (Luhn 16 chữ số, expiry `MM/YY`, CVV 3–4 số; không lưu PAN/CVV).
- [x] **Item 12:** Bảo vệ Email Template (HTML-encode toàn bộ input động, URL encode, scheme allowlist).
- [x] **Item 13 (`R-01`, `FIX-01`–`FIX-04`):** Retry SQL `TransactionCode` collision (`2601/2627`) + `[Authorize]` `IdempotencyScope = user:<UserId>` (`DEC-01`) + HMAC-SHA256 v2 `RequestFingerprint` (tất cả trường nghiệp vụ + digest thẻ giả lập -> `409 IDEMPOTENCY_KEY_CONFLICT`) + gỡ bỏ hoàn toàn `TrackingToken` khỏi `DonationReceiptResponse` & `TrackingTokenRotateResponse` (chỉ gửi qua email / `DonationTrackingRotatedEvent`) + `useDonationIdempotencyKey.ts` (`sessionStorage` không PII/PAN).
- [x] **Item 14 (`R-06`, `FIX-08`, `FIX-09`):** Khôi phục Friend Invitation qua forward migration `20261201_Restore_EmailInvitations.sql`, `InvitationsController`, ContentDb Transactional Outbox, **Redis 7 distributed rate limiting (`429` + header `Retry-After`, fail-closed + password auth ngoài Development)** và `InviteFriendModal.tsx` (kèm nút Mailpit cho Admin).
- [x] **Item 15 (`R-02`, `R-03`, `FIX-05`–`FIX-07`):** RabbitMQ & MassTransit với **OutboxPayloadProtector** (AES-256-GCM + AAD = `PayloadVersion|EventType|MessageId`), tách CSDL thứ 4 **`NotificationDb`** (`04_NotificationDb_Full.sql`, EF Core migration `InitialNotificationDb`, bảng `ProcessedMessages` + Lease heartbeat `RenewLeaseAsync` + `LeaseLostException` + RowVersion CAS + bỏ `IMemoryCache` fallback + `PermanentNotificationException` fail-fast `DeadLettered` + bounded SMTP timeout).
- [x] **Item 16:** Docker Compose Dev (`RabbitMQ`, `Redis 7`, `Mailpit`, `MSSQL`) + `docker-compose.prod.yml` mạng nội bộ (`config --quiet` = 0).

### P1 — Testing & Quality Assurance (Hạng mục 17–20 + Hoàn thiện v2.4 `F-01` → `F-05`) — ✅ ĐẠT LOCAL & GITHUB ACTIONS CI (01–02/12/2026)
- [x] **Item 17:** Backend Unit Tests (**78/78 Passed**, gồm `V24ClosureTests`) & Frontend Vitest (**15/15 Passed** trên `5` files).
- [x] **Item 18:** Backend Integration Tests (**16/16 Passed** trên SQL Server 2022, RabbitMQ, Redis 7, Mailpit & YARP thật, gồm `V24ClosureIntegrationTests`).
- [x] **Item 19 (`R-04`, `F-04`):** Frontend Playwright E2E (`4/4` test cases Passed **2 lượt liên tiếp** `46.9s` & `43.5s` với `E2E_CLEANUP_ENABLED=true`, `0` rò rỉ dữ liệu, và `37.5s` trên CI với `E2E_REQUIRE_ADMIN=true`).
- [x] **Item 20 (`R-07`, `R-10`, `F-05`):** GitHub **Secret Scanning & Push Protection** đã bật (`enabled` qua API); đẩy `fe7b2e3` lên `origin/develop` — **5/5 jobs `success`**: [Push Run `46702463988`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702463988) · [PR Run `46702484910`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702484910).

### P2 — Tài liệu & Bàn giao eProject (Hạng mục 21–26, `R-05`, `R-08`, `R-09`) — ✅ HOÀN TẤT HỒ SƠ (01/12/2026)
- [x] **Item 21:** [docs/PROJECT_REPORT.md](./docs/PROJECT_REPORT.md) (13/13 mục, cập nhật v2.2 & ghi rõ giới hạn SMTP `R-08`, chừa vị trí Certificate thật).
- [x] **Item 22:** [docs/DATABASE_DOCUMENTATION.md](./docs/DATABASE_DOCUMENTATION.md) & **4 ERD** `.mmd` (`IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`).
- [x] **Item 23:** [docs/TESTING_DOCUMENTATION.md](./docs/TESTING_DOCUMENTATION.md) (Checklists + 20 AC không N/A + 29 Final Criteria trung thực).
- [x] **Item 24:** [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md) (Dữ liệu sạch + kịch bản Demo gồm Invite Friend -> Mailpit + fallback).
- [x] **Item 25:** [docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md) (Dev vs Prod + `NotificationDb`, `OUTBOX_ENCRYPTION_KEY_BASE64`, `backup-databases.ps1 -TrialRestore` 4 DB).
- [x] **Item 26:** [docs/STATUS_MAIL_2.md](./docs/STATUS_MAIL_2.md), cập nhật `README.md`, `BACKLOG.md`, `ROADMAP.md`, Backup **4 DB** + SHA-256 + Trial Restore thành công, 0 liên kết tuyệt đối cá nhân (`R-05`).
  - [ ] *Chờ thực hiện sau đánh giá:* Đính kèm bản Certificate of Completion chính thức được Aptech cấp.

---

## III. TỔNG KẾT HIỆN TRẠNG (01/12/2026)

- **Code, Bảo mật & Kiểm thử tự động (Local v2.4 & CI):** **100% đạt** (**78** Unit Tests, **15** Vitest, **16** Integration Tests, **4/4** Playwright E2E lặp 2 lượt `0` rò rỉ dữ liệu & `37.5s` trên CI, **GitHub Actions CI Run `46702463988` & PR `46702484910` 5/5 jobs green**, Gitleaks `23 commits / 0 leaks`, GitHub Secret Scanning & Push Protection `enabled`, `0` lỗi build/lint/typecheck).
- **Hồ sơ Tài liệu Bàn giao (`docs/` & gói tách riêng `R-09`):** **100% hoàn thành** theo v2.4 (`F-01`–`F-05`) với 4 ERD, **0** absolute local paths, và gói artifacts/backups tách riêng khỏi mã nguồn sạch.
- **Đầu việc hành chính / vận hành còn lại:** Đính kèm Certificate chính thức khi được cấp (`R-09`), và kiểm thử SMTP TLS provider thật khi deploy Production (`R-08`).
