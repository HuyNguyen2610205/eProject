# 🗺️ LỘ TRÌNH PHÁT TRIỂN DỰ ÁN (PROJECT ROADMAP)
## Give-AID NGO Platform (*Rooted Together*) — Cổng Thông Tin & Quyên Góp Từ Thiện Trực Tuyến

> **Căn cứ tài liệu:** Đặc tả SRS v1.0, Aptech eProject Specification & Kế hoạch hoàn thiện Give-AID v2.2  
> **Ngày cập nhật:** 01/12/2026  
> **Phiên bản hệ thống:** `v2.2-hardened`  
> **Kiến trúc:** .NET 10 Microservices (Database-per-service: `IdentityDb`, `DonationDb`, `ContentDb`, `NotificationDb`) + YARP API Gateway (`:5169`) + Redis 7 Distributed Rate Limiting + RabbitMQ/MassTransit Transactional Outbox (AES-256-GCM AAD) + Mailpit (Dev) + React 19 Client (`:5173`)  
> **Trạng thái tổng thể:** Đã hoàn tất **100% Phần I–IV, Hardening v2.2 & Post-Audit v2.3 (`FIX-01`–`FIX-09`) và CI trên nhánh `develop`** — bao gồm tách DB `NotificationDb` + Lease heartbeat, khôi phục Friend Invitation (`R-06`), bảo vệ HMAC v2 Donation Idempotency (`R-01`, `FIX-02/03`), gỡ bỏ hoàn toàn `TrackingToken` khỏi HTTP (`FIX-01`), mã hóa Outbox AES-256-GCM AAD (`R-03`), Redis fail-closed + `Retry-After` (`FIX-08/09`), quét Gitleaks (`20 commits, 0 leaks`), backup/trial restore 4 DB, và **GitHub Actions CI Run `46674211300` (`5/5 jobs success`)**. Ghi nhận lưu ý `R-08` (chưa test SMTP TLS provider thật ngoài Staging/Production), bật GitHub Secret Scanning/Push Protection trên UI (`R-10`) và đính kèm Certificate khi được cấp (`R-09`).

---

## 📊 I. TỔNG QUAN TIẾN ĐỘ THEO GIAI ĐOẠN (PROGRESS OVERVIEW)

```mermaid
flowchart TD
    M1["🟢 Phần I (Mục 1–6): P0 Bảo mật Cốt lõi\nEmail Verify, Reset Link, Tracking không PII, SMTP TLS, Secrets"] --> M2["🟢 Phần II & v2.2/v2.3 (Mục 7–16, FIX-01..09)\nHttpOnly Cookie + CSRF, HMAC v2 Idempotency 409, AES-256-GCM Outbox, NotificationDb Lease, Redis Fail-Closed"]
    M2 --> M3["🟢 Phần III (Mục 17–20): Kiểm thử & GitHub CI\n68 Unit + 15 Vitest + 12 Integration + 4/4 E2E + Run 46674211300 (5/5 Green)"]
    M3 --> M4["🟢 Phần IV (Mục 21–26, R-05..R-10): Tài liệu & Bàn giao\nProject Report, 4 ERD, Testing Docs, Backup 4 DB, Clean Source + Separate Artifact ZIP"]
```

| Cột mốc / Giai đoạn | Trọng tâm & Deliverables thực tế | Trạng thái | Kết quả xác minh |
|---|---|---|---|
| **Nền tảng & Chức năng Core** | Microservices `Identity.Api`, `Donation.Api`, `Content.Api`, `Notification.Api`, `ApiGateway`; Redis 7; React 19 Client & Admin Portal (Neoclassical Botanical `DESIGN.md`, USD $1–$100.000, i18n VI/EN). | 🟢 **HOÀN THÀNH** | Build & chạy full stack qua `start.ps1` |
| **Phần I — P0 Bảo mật (Mục 1–6)** | Fix Email Verification E2E, Resend/Forgot chống enumeration, `PublicDonationTrackResponse` + SHA-256 token 256-bit, bỏ bypass SSL SMTP, Password Reset `FrontendBaseUrl`, quản lý `.env`/secrets. | 🟢 **HOÀN THÀNH** | Verified via `P0SecurityTests`, Integration & E2E |
| **Phần II — P1 Kỹ thuật & Hardening** | Lockout 5/5, Policy 8 ký tự, `HttpOnly` Cookie + CSRF, Luhn/Expiry/CVV, `[Authorize]` HMAC v2 Idempotency `409` + gỡ hoàn toàn `TrackingToken` khỏi HTTP DTOs (`R-01`, `FIX-01`–`FIX-04`), Outbox AES-256-GCM AAD (`R-03`), DB riêng `NotificationDb` + Lease Renewal / No-Memory-Fallback (`R-02`, `FIX-05`–`FIX-07`), Friend Invitation + Redis Fail-Closed + `Retry-After` (`R-06`, `FIX-08`–`FIX-09`), `docker-compose.prod.yml`. | 🟢 **HOÀN THÀNH** | Verified via `V22HardeningTests`, `V22ResilienceAndSecurityTests` & `docker compose config` |
| **Phần III — Testing, QA & GitHub CI (Mục 17–20)** | Backend Unit + Integration trên SQL Server 2022/RabbitMQ/Redis/Mailpit thật, Vitest/Vite build, Playwright E2E Chromium headless (`E2E_REQUIRE_ADMIN=true`), Gitleaks & `.github/workflows/ci.yml`. | 🟢 **ĐẠT LOCAL & CI** | **68 Unit, 15 Vitest, 12 Integration, 4/4 E2E Passed, CI Run `46674211300` (5/5 Green)** |
| **Phần IV — Tài liệu & Bàn giao (Mục 21–26)** | `docs/PROJECT_REPORT.md`, `docs/DATABASE_DOCUMENTATION.md` + **4 ERD** `.mmd`, `docs/TESTING_DOCUMENTATION.md`, `docs/DEMO_SCRIPT.md`, `docs/DEPLOYMENT_GUIDE.md`, `docs/STATUS_MAIL_2.md`, Backup/Trial Restore **4 DB** + SHA-256, 0 absolute local links, đóng gói tách biệt Source & Artifacts. | 🟢 **HOÀN THÀNH** | Toàn bộ tài liệu khớp schema, CI & kết quả test mới nhất |

---

## 🏛️ II. BẢN ĐỒ KIẾN TRÚC HỆ THỐNG HIỆN HÀNH (01/12/2026)

```text
                       [ Frontend Web (React 19 - Port 5173) ]
                       - Neoclassical Botanical (Rooted Together) + i18n VI/EN
                       - Access Token in-memory + Single-Flight Silent Refresh
                       - useDonationIdempotencyKey + InviteFriendModal + Playwright E2E
                                          │
                                          │ (HTTPS/HTTP + Bearer JWT + HttpOnly Cookie + X-CSRF-Token)
                                          ▼
                   ┌──────────────────────────────────────────────┐
                   │          Gateway: ApiGateway (:5169)         │
                   │  - YARP Reverse Proxy tập trung              │
                   │  - Xác thực JWT & Policy (AdminOnly, Auth)   │
                   │  - Anti-Header Spoofing (Strip X-User-*)     │
                   │  - Redis 7 Distributed Rate Limiting (:6379) │
                   └───────┬──────────────┬──────────────┬────────┘
                           │              │              │
        ┌──────────────────┘              │              └──────────────────┐
        ▼                                 ▼                                 ▼
┌─────────────────┐             ┌─────────────────┐               ┌─────────────────┐
│  Identity.Api   │             │  Donation.Api   │               │   Content.Api   │
│   (Port 5131)   │             │   (Port 5141)   │               │   (Port 5151)   │
│ ─────────────── │             │ ─────────────── │               │ ─────────────── │
│ - Verify Email  │             │ - Causes CRUD   │               │ - NGOs & Causes │
│ - Cookie/CSRF   │             │ - Mock Luhn USD │               │ - Programmes    │
│ - Lockout 5/5   │             │ - Track SHA-256 │               │ - 7 About CMS   │
│ - Philanthropist│             │ - HMAC Idemp 409│               │ - Queries/Invite│
└────────┬────────┘             └────────┬────────┘               └────────┬────────┘
         │  [Outbox AES-256-GCM AAD]     │  [Outbox AES-256-GCM AAD]       │  [Outbox AES-256-GCM AAD]
         └───────────────────────────────┼─────────────────────────────────┘
                                         ▼
                           [ RabbitMQ (giveaid_app) :5672 ]
                           - Exponential Backoff + _error DLQ
                                         │
                                         ▼
                   ┌──────────────────────────────────────────────┐
                   │          Notification.Api (:5121)            │
                   │  - Durable Deduplication -> NotificationDb   │
                   │  - MailKitEmailSender (HTML Encode + TLS)    │
                   └─────────────────────┬────────────────────────┘
                                         ▼
                        Mailpit (:1025/:8025 Dev) / SMTP TLS (Prod)

   Dữ liệu cô lập (4 DBs): [ IdentityDb (16 bảng) ] · [ DonationDb (5 bảng + 1 View) ] · [ ContentDb (14 bảng) ] · [ NotificationDb (ProcessedMessages) ]
```

---

## 📋 III. ĐỐI CHIẾU YÊU CẦU CHỨC NĂNG (FR-01 → FR-26)

- **FR-01 → FR-26:** Đã hoàn thành **100%**, bao gồm tra cứu công khai `/donations/track` (`FR-17`), phê duyệt `Philanthropist` và **FR-18 (*Friend Invitation*)** đã được khôi phục đầy đủ theo quyết định v2.2 (`EmailInvitation`, `20261201_Restore_EmailInvitations.sql`, `InvitationsController`, `InviteFriendModal.tsx`, Redis distributed rate limit `429`).

---

## 📅 IV. MA TRẬN NGHIỆM THU 20 TIÊU CHÍ SRS (AC-01 → AC-20)

| Tiêu chí | Nội dung nghiệm thu SRS | Trạng thái hiện tại (01/12/2026) | Bằng chứng |
|:---:|---|---|---|
| **AC-01** | Trang chủ đủ 6 menu; điều hướng nhất quán | 🟢 **PASS** | `AppRoutes.tsx`, `vite build`, E2E routing |
| **AC-02** | Khách/User xem công khai; User không sửa trang quản trị | 🟢 **PASS** | `ApiGatewayYarpSecurityTests`, `donation-programmes-admin.spec.ts` |
| **AC-03** | Admin cập nhật 7 trang About Us | 🟢 **PASS** | `AboutPagesController`, `AdminAboutCmsPage`, `AboutCmsPage` |
| **AC-04** | Admin thêm/cập nhật đối tác & logo | 🟢 **PASS** | `AboutPagesController` (`/api/content/partners`), `AdminPartnersPage` |
| **AC-05** | User gửi câu hỏi lưu DB; Admin trả lời qua email | 🟢 **PASS** | `QueriesController` + Outbox AES-256-GCM + `EmailTemplateSecurityTests` |
| **AC-06** | Thành viên đăng ký hiện trong danh sách Admin | 🟢 **PASS** | `UsersController` (`AdminOnly`), `AdminUsersPage` |
| **AC-07** | Admin quản lý Causes; User xem danh mục công bố | 🟢 **PASS** | `CausesController`, E2E `AdminCampaignEditorPage` |
| **AC-08** | Admin thêm NGO hợp lệ & gắn Causes | 🟢 **PASS** | `NgoServiceTests`, `NgosController` |
| **AC-09** | Admin tạo Programme & kiểm tra ngày bắt đầu/kết thúc | 🟢 **PASS** | `ProgrammesController`, `AdminProgrammesPage`, E2E |
| **AC-10** | Admin quản lý ảnh Gallery | 🟢 **PASS** | `AboutPagesController` (`/api/content/galleries`), `AdminGalleryPage` |
| **AC-11** | Register hợp lệ, validate thiếu/sai, chặn trùng email, Verify bắt buộc | 🟢 **PASS** | `P0SecurityTests`, `AuthServiceTests`, `auth-security.spec.ts` |
| **AC-12** | User chọn Cause, nhập tiền USD hợp lệ, nhận biên lai (không trả `TrackingToken` qua HTTP) | 🟢 **PASS** | `DonationServiceTests`, `V22HardeningTests`, `V22ResilienceAndSecurityTests`, E2E |
| **AC-13** | Từ chối số tiền <= 0, thẻ sai Luhn / hết hạn / CVV sai | 🟢 **PASS** | `P1TechnicalTests`, `p1Security.test.tsx`, E2E |
| **AC-14** | Giao dịch có mã `GD-...` & tra cứu công khai bảo mật | 🟢 **PASS** | `DonationTrackingSecurityTests`, `DonationIntegrationTests`, E2E |
| **AC-15** | Không thu tiền thật; không lưu PAN/CVV | 🟢 **PASS** | Schema `DonationDb`, `DonateRequest`, E2E browser storage check |
| **AC-16** | Mời bạn bè gửi email (*Friend Invitation*) | 🟢 **PASS** | `InvitationTests`, `v22Features.test.tsx`, `V22ResilienceAndSecurityTests` (Mailpit + Redis 429), Playwright E2E |
| **AC-17** | User/Guest đăng ký Programme, chống đăng ký trùng lặp | 🟢 **PASS** | Filtered unique index `ProgrammeRegistrations`, E2E |
| **AC-18** | User thường bị chặn truy cập Admin qua URL | 🟢 **PASS** | `PermissionTests`, `ApiGatewayYarpSecurityTests`, E2E |
| **AC-19** | Lỗi trả `ApiResponse` rõ ràng, không lộ thông tin nhạy cảm | 🟢 **PASS** | Unit & Integration Tests (`IDEMPOTENCY_KEY_CONFLICT`, `429`, validation) |
| **AC-20** | Thời gian phản hồi hợp lý (≤ 3 giây) | 🟢 **PASS** | Toàn bộ Playwright E2E `4/4` test cases trên `2` spec files hoàn thành trong `38.4s` trên CI (0 skipped) |

> Chi tiết 29 tiêu chí nghiệm thu cuối cùng & bằng chứng từng đợt kiểm thử xem tại [docs/TESTING_DOCUMENTATION.md](./docs/TESTING_DOCUMENTATION.md).
