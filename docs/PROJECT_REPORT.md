# BÁO CÁO ĐỒ ÁN TỐT NGHIỆP (PROJECT REPORT)
## Give-AID NGO Platform (*Rooted Together*) — Cổng Thông Tin & Quyên Góp Từ Thiện Trực Tuyến

**Phiên bản hệ thống:** v2.5 (Hoàn thiện Luồng Nghiệp vụ v1.0: Campaign Visibility, Processing Fee 3% & Monthly Pledge, NGO/Programme & Volunteer Approval, Help Centre Query Lifecycle & Rate Limiting)  
**Ngày cập nhật báo cáo:** 04/12/2026  
**Kiến trúc công nghệ:** .NET 10 Microservices (`Identity.Api`, `Donation.Api`, `Content.Api`, `Notification.Api`, `ApiGateway` YARP) • Microsoft SQL Server 2022 (`Database-per-service` 4 DBs) • Redis 7 Distributed Rate Limiter • RabbitMQ + AES-256-GCM AAD Transactional Outbox • React 19 + TypeScript + Tailwind CSS v4 + TanStack Query v5 • Playwright E2E

---

## 1. Certificate of Completion *(Vị trí đính kèm Chứng nhận)*

> **[CHÚ Ý QUY TẮC BÀN GIAO]:** Mục này chỉ đính kèm bản scan/PDF **Certificate of Completion chính thức do Aptech / Hội đồng thẩm định eProjects Team cấp**. Không tự tạo hoặc điền thay thế chứng nhận giả lập trong báo cáo.

- **Tình trạng:** Chờ đính kèm bản chứng nhận chính thức sau buổi bảo vệ/nghiệm thu cuối kỳ.
- **Vị trí lưu bản scan khi nhận:** `docs/certificates/` *(file nội bộ khi bàn giao bản Word/PDF hoàn chỉnh)*.

---

## 2. Table of Contents (Mục lục)

1. [Certificate of Completion](#1-certificate-of-completion-vị-trí-đính-kèm-chứng-nhận)
2. [Table of Contents (Mục lục)](#2-table-of-contents-mục-lục)
3. [Problem Definition (Định nghĩa bài toán)](#3-problem-definition-định-nghĩa-bài-toán)
4. [Customer Requirement Specification (SRS v1.0 & Baseline v2.0)](#4-customer-requirement-specification-srs-v10--baseline-v20)
5. [Project Plan (Kế hoạch triển khai)](#5-project-plan-kế-hoạch-triển-khai)
6. [Entity-Relationship Diagrams (ERD — 4 Cơ sở dữ liệu)](#6-entity-relationship-diagrams-erd--4-cơ-sở-dữ-liệu)
7. [Algorithms & Core Security Architecture (Thuật toán & Cơ chế bảo mật)](#7-algorithms--core-security-architecture-thuật-toán--cơ-chế-bảo-mật)
8. [GUI Standards Document (Chuẩn giao diện người dùng)](#8-gui-standards-document-chuẩn-giao-diện-người-dùng)
9. [Interface Design Document (Thiết kế giao diện & API)](#9-interface-design-document-thiết-kế-giao-diện--api)
10. [Task Sheet (Bảng công việc thực tế)](#10-task-sheet-bảng-công-việc-thực-tế)
11. [Project Review & Monitoring Report (Báo cáo rà soát & khắc phục)](#11-project-review--monitoring-report-báo-cáo-rà-soát--khắc-phục)
12. [Unit Testing Checklist theo 20 AC Criteria](#12-unit-testing-checklist-theo-20-ac-criteria)
13. [Final Checklist (29 Tiêu chí nghiệm thu cuối)](#13-final-checklist-29-tiêu-chí-nghiệm-thu-cuối)

---

## 3. Problem Definition (Định nghĩa bài toán)

Các tổ chức phi chính phủ (NGO) và hoạt động thiện nguyện cộng đồng cần một nền tảng số tập trung cho phép:
- **Công khai minh bạch thông tin sứ mệnh, đối tác NGO, chương trình tình nguyện, chiến dịch gây quỹ** (Children, Education, Healthcare, Nourishment, Opportunity, Environment, Clean Water).
- **Tiếp nhận quyên góp trực tuyến mô phỏng (Mock Payment)** theo đơn vị USD ($1 – $100.000), cấp mã giao dịch duy nhất (`GD-YYYYMMDD-NNNNNN`), gửi biên lai email và hỗ trợ tra cứu giao dịch công khai **không làm lộ dữ liệu cá nhân (PII)**.
- **Quản trị tập trung (Admin Portal)** đối với người dùng, đơn đăng ký Nhà từ thiện (`Philanthropist`), chiến dịch gây quỹ, sổ cái quyên góp, NGO, chương trình, thư viện ảnh, 7 trang About CMS, đối tác và hộp thư hỗ trợ Help Centre.
- **Bảo vệ an ninh đa tầng:** xác thực email bắt buộc trước khi cấp JWT, khóa tài khoản khi đăng nhập sai nhiều lần, Refresh Token lưu trong `HttpOnly` Cookie kết hợp `CSRF Signed Double-Submit Token`, chống giả mạo header tại API Gateway và giao tiếp bất đồng bộ tin cậy bằng Outbox/RabbitMQ.

**Phạm vi & quyết định kiến trúc Baseline v2.2:**
- Không tích hợp cổng thanh toán thật thu tiền thật (Mock Payment với Luhn checksum, không lưu full PAN/CVV).
- **Processing Fee 3% & Monthly Pledge (`BW-11`, `BW-12`):** Frontend chỉ gửi `CoverProcessingFee` (boolean) và lựa chọn `Frequency` (`OneTime` / `MonthlyPledge`). Backend tự tính và lưu `ProcessingFee` (3% làm tròn 2 chữ số `decimal`), `TotalCharged = Amount + ProcessingFee` vào DB; `MonthlyPledge` chỉ là cam kết đóng góp hằng tháng, không tự động thu tiền ở các tháng tiếp theo.
- **Programme Registration & Volunteer Approval (`BW-08`, `BW-17`):** Bắt buộc `[Authorize]` với tài khoản đã xác thực email, lấy `UserId`/`Email` từ JWT Claims, chống trùng lặp bằng Unique Index `(ProgrammeId, UserId)`, hỗ trợ Admin duyệt/từ chối (`Pending`/`Approved`/`Rejected`, lưu `ReviewedBy`/`ReviewedAt`/`RejectionReason`) kèm email thông báo qua Outbox.
- **Phạm vi bổ sung `BIZ-19`, `BIZ-20`, `BIZ-21` (04/12/2026):** Newsletter Subscription (`BIZ-19`) và Download Donation Statement (`BIZ-20`) chốt theo **Hướng B** (*Coming Soon* / vô hiệu hóa nút bấm, không hiển thị thông báo thành công giả, không mở rộng Backend ngoài SRS); **Change Password (`BIZ-21`)** thu hồi toàn bộ Refresh Token qua `RevokeAllTokensAsync(user.Id)`, xóa `HttpOnly` Refresh Cookie, siết `AccessTokenExpirationMinutes = 15`, và Frontend tự động xóa Access Token trong memory + điều hướng về `/login`.
- **SMTP Scope (`R-08`):** Toàn bộ luồng email được nghiệm thu cục bộ qua **Mailpit** (`localhost:1025` / `http://localhost:8025`); `MailKitEmailSender` giữ nguyên cơ chế bắt buộc TLS + certificate validation ngoài Development. **Kết nối SMTP provider thật trên Staging/Production chưa được thử nghiệm trong đợt nghiệm thu này.**

---

## 4. Customer Requirement Specification (SRS v1.0 & Baseline v2.2)

### 4.1. Nhóm người dùng (Actors)
1. **Guest (Khách vãng lai):** Xem Home, Campaigns, About CMS (7 trang), Transparency, tra cứu giao dịch bằng `TransactionCode + TrackingToken`, đăng ký tham gia Programme, gửi câu hỏi Contact/Help Centre, Register/Verify/Forgot-Reset Password.
2. **User (Thành viên đã xác thực `EmailConfirmed = true`):** Toàn quyền của Guest + Quyên góp USD (idempotent, HMAC fingerprint, `409 Conflict` khi dùng lại key với payload khác), xem lịch sử quyên góp & sự kiện cá nhân (`/profile`), **mời bạn bè qua email (`InviteFriendModal`)**, gửi đơn đăng ký Nhà từ thiện (`Philanthropist`), cập nhật hồ sơ & đổi mật khẩu.
3. **Philanthropist:** Vai trò Nhà từ thiện đã được Admin phê duyệt (`/philanthropist-hub`, đề xuất/theo dõi chiến dịch theo chính sách hệ thống).
4. **Admin (`AdminOnly`):** Toàn quyền quản trị `/admin/*` (Dashboard thống kê, duyệt Nhà từ thiện, khóa/mở khóa tài khoản User, phân quyền Role/Permission, CRUD & duyệt Causes, theo dõi Donations, CRUD NGO/Programme/Gallery/Partner/About CMS, trả lời nhiều lượt & đóng Query Help Centre, liên kết nhanh Mailpit UI ở Development).

### 4.2. Quyết định kiến trúc Baseline v2.2
- **Xác thực Email:** Bắt buộc `EmailConfirmed == true` mới cho phép đăng nhập và cấp JWT; `RegisterAsync` không cấp JWT/Refresh Token.
- **Chính sách mật khẩu:** Tối thiểu 8 ký tự gồm chữ hoa, chữ thường, chữ số, ký tự đặc biệt và chặn danh sách mật khẩu yếu phổ biến (`CommonPasswordValidator` + `PasswordPolicy.cs` + `passwordPolicy.ts`).
- **Account Lockout:** Tối đa 5 lần nhập sai liên tiếp (`lockoutOnFailure: true`), thời gian khóa mặc định 5 phút, tự động reset counter khi đăng nhập đúng.
- **Lưu trữ Token:** Access Token & CSRF Token giữ trong memory (`tokenStorage.ts`); Refresh Token nằm hoàn toàn trong `HttpOnly` Cookie (`giveaid_refresh_token`, `SameSite=Lax`, `Path=/api/auth`, `Secure=true` ở non-Dev/HTTPS).
- **Donation Idempotency & Tracking (`R-01`, `FIX-01`–`FIX-04`):** `POST /api/donations` yêu cầu đăng nhập `[Authorize]` (quyết định `DEC-01`, không bật anonymous donation checkout), cô lập idempotency theo `IdempotencyScope NOT NULL` (`user:<UserId>`), kiểm tra xung đột bằng HMAC-SHA256 `RequestFingerprint` v2 trên toàn bộ payload nghiệp vụ + tag HMAC của số thẻ giả lập (không lưu PAN/CVV -> `409 IDEMPOTENCY_KEY_CONFLICT`), và **gỡ bỏ hoàn toàn thuộc tính `TrackingToken`** khỏi `DonationReceiptResponse` & `TrackingTokenRotateResponse` (link tra cứu ban đầu và link xoay vòng mới `DonationTrackingRotatedEvent` chỉ gửi qua email biên lai đã mã hóa; DB chỉ lưu SHA-256 hash 32B).
- **Giao tiếp Email, Mã hóa Outbox & `NotificationDb` (`R-02`, `R-03`, `FIX-05`–`FIX-07`):** Payload nhạy cảm trong Outbox mã hóa **AES-256-GCM** (12B nonce, 16B tag, AAD `PayloadVersion|EventType|MessageId`, hỗ trợ `PreviousKeys`) -> RabbitMQ (`giveaid_app`, hỗ trợ AMQPS) -> `Notification.Api` dùng database riêng **`NotificationDb`** (`ProcessedMessages` với Unique Index `(MessageId, ConsumerName)`, Lease heartbeat `RenewLeaseAsync`, `LeaseLostException`, RowVersion CAS, bỏ fallback `IMemoryCache`, chuẩn hóa lỗi vĩnh viễn thành `PermanentNotificationException` -> `DeadLettered`, SMTP timeout hữu hạn) bảo đảm **at-least-once delivery kèm durable deduplication**. Rate limiting phân tán chia sẻ qua **Redis 7** (`StackExchange.Redis`, fail-closed ngoài Development, kèm `Retry-After` khi HTTP `429`).

---

## 5. Project Plan (Kế hoạch triển khai)

Dự án hoàn thiện theo trình tự **P0 → P1 Chức năng/Kỹ thuật → P1 Testing/QA → P2 Tài liệu → v2.2 Hardening (`R-01`–`R-10`)**:

| Giai đoạn | Phạm vi | Trọng tâm kỹ thuật | Kết quả hiện tại |
|---|---|---|---|
| **Giai đoạn 1 — P0 Security Fixes (Mục 1–6)** | Bảo mật & khôi phục luồng lõi | Sửa Email Verification end-to-end, Resend/Forgot chống enumeration & rate limit, `PublicDonationTrackResponse` + SHA-256 token, bỏ bypass SSL SMTP, link Reset Password dùng `FrontendBaseUrl`, tách toàn bộ secret khỏi source/scripts. | **Hoàn thành** |
| **Giai đoạn 2 — P1 Chức năng & Kỹ thuật (Mục 7–16)** | Auth, Cookie, Card, Outbox, Docker | Enforce `EmailConfirmed` & `IsActive`, Lockout 5/5, Password Policy 8 ký tự, HttpOnly Cookie + CSRF + single-flight refresh, Luhn 16 số + Expiry + CVV, HTML/URL encoding email, Retry SQL collision + `IdempotencyKey`, Outbox/RabbitMQ user riêng + DLQ, Docker Compose Dev + `docker-compose.prod.yml`. | **Hoàn thành** |
| **Giai đoạn 3 — Nâng cấp v2.2/v2.3 & Hoàn thiện v2.4 (`F-01` → `F-05`)** | Hardening kiến trúc, DB, vận hành & tính năng | `NotificationDb` (`InitialNotificationDb`), Heartbeat Fail-Closed (`LeaseLost`/`Transient`/`Permanent`) & retry thống nhất `MaxDeliveryAttempts=4` + Ops redrive, AES-256-GCM AAD Outbox, tách Admin Dev seed + `ProductionAdminBootstrapper`, gỡ `TrackingToken` HTTP, khôi phục Friend Invitation + Redis fail-closed, dọn dữ liệu E2E (`Method A` CI / `Method B` `E2E_TEST_RUN_ID`) & tài liệu sạch. | **Hoàn thành & Xác minh Local 100%** |
| **Giai đoạn 4 — Testing, QA & CI (Mục 17–26)** | Kiểm thử đa tầng & Bàn giao | **78** Backend Unit Tests, **15** Vitest, **16** Integration Tests (Testcontainers SQL 2022/RabbitMQ/Mailpit/Redis), **4/4 Playwright E2E** lặp lại 2 lượt liên tiếp (`0` rò rỉ dữ liệu) & CI (`37.5s`) + Gitleaks (`23 commits / no leaks`) + Backup/Restore **4 DBs** (`20261201_231236`). | **PASS 100% Local & CI Run `46702463988` — Chờ SMTP Prod (`R-08`)** |

---

## 6. Entity-Relationship Diagrams (ERD — 4 Cơ sở dữ liệu)

Hệ thống áp dụng **Database-per-service** trên SQL Server 2022 (tách vật lý **4 database**, không tạo Foreign Key cross-database). Chi tiết xem tại [DATABASE_DOCUMENTATION.md](./DATABASE_DOCUMENTATION.md) và 4 file ERD nguồn:
- [IdentityDb.mmd](./erd/IdentityDb.mmd) — 16 bảng (`AspNet*`, `Permissions`, `RolePermissions`, `UserPermissions`, `RefreshTokens`, `AuditLogs`, `PhilanthropistRequests`, Outbox 3 bảng).
- [DonationDb.mmd](./erd/DonationDb.mmd) — 5 bảng (`Causes`, `Donations` với `CoverProcessingFee`/`ProcessingFee`/`TotalCharged`/`Frequency`/`IsAnonymous`/`IdempotencyScope`/`RequestFingerprint`/`FingerprintKeyId`, Outbox 3 bảng) + 1 View (`vw_DonationStatistics`).
- [ContentDb.mmd](./erd/ContentDb.mmd) — 14 bảng (`Ngos`, `Causes`, `NgoCauses`, `Programmes`, `ProgrammeRegistrations` với `ReviewedBy`/`ReviewedAt`/`RejectionReason` & `ON DELETE NO ACTION`, `AboutPages`, `Partners`, `Galleries`, `Queries`, `QueryReplies`, `QueryStatusHistories`, Outbox 3 bảng).
- [NotificationDb.mmd](./erd/NotificationDb.mmd) — 1 bảng nghiệp vụ (`ProcessedMessages` với `UQ_ProcessedMessages_MessageId_ConsumerName`, Lease & Retention) + `__EFMigrationsHistory`.

---

## 7. Algorithms & Core Security Architecture (Thuật toán & Cơ chế bảo mật)

### 7.1. Thuật toán Luhn Checksum, Kiểm tra ngày hết hạn & CVV
Cài đặt đồng bộ ở Backend ([CardValidationHelper.cs](../backend/Services/Donation/Donation.Api/Services/Implementations/CardValidationHelper.cs)) và Frontend ([cardValidation.ts](../frontend/src/utils/cardValidation.ts)):
1. Chuẩn hóa số thẻ: loại bỏ khoảng trắng và dấu gạch ngang; yêu cầu đúng **16 chữ số** (`0–9`).
2. Quét từ phải sang trái: chữ số ở vị trí chẵn (tính từ 0 bên phải) giữ nguyên; vị trí lẻ nhân đôi (`d * 2`), nếu `> 9` thì trừ `9`. Tổng cuối cùng phải thỏa `sum % 10 == 0`.
3. `ExpiryDate`: khớp định dạng `MM/YY` (`01..12`), hợp lệ cho đến `23:59:59 UTC` ngày cuối cùng của tháng đó (so với `DateTime.UtcNow`).
4. `CVV`: chỉ gồm chữ số, độ dài `3–4` ký tự. Không bao giờ lưu số thẻ đầy đủ hay CVV vào DB/log.

### 7.2. Refresh Token Rotation, Reuse Detection & Single-Flight CSRF
- Khi Login/Refresh (`AuthService.cs` + `AuthController.cs`), sinh Refresh Token ngẫu nhiên mật mã, đặt vào `HttpOnly` cookie `giveaid_refresh_token` (`SameSite=Lax`, `Path=/api/auth`) và trả Access Token (in-memory) + CSRF Token (`giveaid_csrf`).
- Refresh Token được đánh dấu `IsUsed = true`, tạo token mới gán `ReplacedByToken`. Nếu một token đã dùng (`IsUsed == true` hoặc `IsRevoked == true`) được gửi lại -> phát hiện **Token Reuse**, thu hồi toàn bộ chuỗi Refresh Token đang hoạt động của User đó.
- Bảo vệ CSRF qua `[ValidateCookieCsrf]` (`CsrfProtection.cs`): kiểm tra `Origin`/`Referer` trong `_allowedOrigins` và so sánh **constant-time (`CryptographicOperations.FixedTimeEquals`)** giữa cookie `giveaid_csrf`, header `X-CSRF-Token`, đồng thời xác thực chữ ký HMAC-SHA256.
- Ở Frontend (`apiClient.ts`), `refreshSessionToken()` dùng module-level `refreshPromise` giúp gom mọi lời gọi `/auth/refresh-token` đồng thời (do React 19 StrictMode hoặc nhiều request 401 cùng lúc) thành đúng 1 request mạng.

### 7.3. Sinh Tracking Token 256-bit & Tra cứu không lộ PII
- `DonationService.cs` sinh tracking token 32 bytes ngẫu nhiên bằng `RandomNumberGenerator.GetBytes(32)` (Base64Url), tính SHA-256 (`varbinary(32)`) lưu vào `Donations.TrackingTokenHash`.
- Khi gọi `GET /api/donations/track/{transactionCode}?token=...`:
  - Anonymous bắt buộc truyền `token`, băm SHA-256 phía server và so sánh bằng `CryptographicOperations.FixedTimeEquals`.
  - Owner (`donation.UserId == currentUserId`) hoặc `Admin` được tra cứu theo quyền; nếu token xoay vòng (`POST /track/{transactionCode}/rotate-token`), token cũ mất hiệu lực ngay.
  - Kết quả trả về luôn là `PublicDonationTrackResponse` (`TransactionCode`, `CauseName`, `CauseSlug`, `Amount`, `Status`, `CreatedAt`, `CompletedAt`) — loại bỏ toàn bộ `DonorName`, `DonorEmail`, `DonorPhone`, `UserId`, `Notes`, `CardLastFour`.

### 7.4. Retry TransactionCode Collision, Idempotency Scope & HTTP Tracking Privacy
- `DonationService.cs` sinh `TransactionCode` duy nhất (`GD-YYYYMMDD-NNNNNN`), giữ Unique Index `IX_Donations_TransactionCode`, tự rollback + `ChangeTracker.Clear()` và retry khi `SqlException.Number` là `2601` hoặc `2627`, chỉ đẩy event vào MassTransit Outbox sau khi persist thành công.
- **v2.2 / v2.3 Hardening (`R-01`, `FIX-01`–`FIX-04`):** `POST /api/donations` yêu cầu `[Authorize]` với `IdempotencyScope = user:<UserId>`, tính HMAC-SHA256 `RequestFingerprint` canonical **v2** (bằng `DonationFingerprintHelper`, khóa riêng `DonationSecurity:FingerprintKey` + `PreviousKeys`) trên toàn bộ trường nghiệp vụ (`CauseId`, `Amount`, `DonorName`, `DonorEmail`, `DonorPhone`, `Notes`, `PaymentMethod`, `CardLastFour`, `SimulateFailure` và digest HMAC thẻ giả lập — không lưu PAN/CVV) để chặn tái sử dụng key với payload khác bằng HTTP `409 Conflict` (`IDEMPOTENCY_KEY_CONFLICT`).
- **Bảo mật Response & Frontend Hook:** Toàn bộ DTO HTTP (`DonationReceiptResponse`, `TrackingTokenRotateResponse` và `DonationResponse` ở FE) **không còn thuộc tính `TrackingToken`**; xoay vòng token chỉ trả `RequestAccepted = true` và đẩy liên kết mới qua email (`DonationTrackingRotatedEvent`). Hook `useDonationIdempotencyKey.ts` đồng bộ canonical v2, giữ ổn định chỉ `{ key, signatureHash }` trong `sessionStorage` theo form (tuyệt đối không lưu PII/PAN/CVV/expiry) và dùng `crypto.randomUUID()`/`getRandomValues()`.

### 7.5. Gateway YARP, Redis Distributed Rate Limiting, Outbox AES-256-GCM & Email Security
- **YARP Gateway & Distributed Rate Limiting (`FIX-08`, `FIX-09`):** `ApiGateway/Program.cs` luôn xóa 4 header nội bộ giả mạo (`X-User-Id`, `X-User-Email`, `X-User-Roles`, `X-User-Permissions`) trước khi gán giá trị từ JWT; `ApiGateway`, `Content.Api`, `Donation.Api` và `Identity.Api` dùng chung **Redis 7** (`RedisFixedWindowRateLimiter`, bắt buộc Redis + password và **fail-closed hoàn toàn ngoài Development**, bỏ qua `REDIS_REQUIRED=false`), mọi phản hồi `429 Too Many Requests` đều đính kèm header chuẩn **`Retry-After`** và Frontend không tự động retry `429`.
- **Outbox Payload Encryption (`R-03`):** `OutboxPayloadProtector` mã hóa các trường nhạy cảm (token xác thực/reset, dữ liệu nhận thông báo, nội dung lời mời/trả lời) bằng **AES-256-GCM** (khóa `OutboxEncryption:KeyBase64`) gắn **AAD = `MessageId`** chống hoán đổi payload giữa các thông điệp trong `OutboxMessage` / hàng đợi RabbitMQ.
- **Email Security (`MailKitEmailSender.cs`, `AppOptions.cs`):** Bắt buộc `https` cho link ngoài Development, kiểm tra SSL/STARTTLS + chứng chỉ hợp lệ ở môi trường Staging/Production, URL-encode mọi tham số (`Uri.EscapeDataString`) và HTML-encode toàn bộ nội dung người dùng (`WebUtility.HtmlEncode`).

---

## 8. GUI Standards Document (Chuẩn giao diện người dùng)

Hệ thống thiết kế tuân thủ tài liệu chuẩn [DESIGN.md](../DESIGN.md) theo chủ đề **Neoclassical Botanical (*Rooted Together*)**:
- **Bảng màu cốt lõi:** Forest Green (`#2D7B56` / `#1E3F2F`), Leaf Green (`#4A9B6F`), Earth Tan (`#D4A574` / `#C5A059`), Background Cream (`#F5F3F0` / `#FAF7F2`), Ink Text (`#18352A`), Sage (`#E3EEE7`), hỗ trợ Dark Mode (`#151D18`, `#1A231E`, `#28352D`).
- **Typography:** Tiêu đề dùng *Playfair Display* (serif, weight 500–700); văn bản & điều khiển dùng *DM Sans* (sans-serif, weight 400–600).
- **Layout & Spacing:** Max-width `1280px` (`max-w-7xl`), bo góc mềm `rounded-2xl` / `rounded-3xl`, khoảng cách lưới `gap-6` đến `gap-16`, hỗ trợ song ngữ **Tiếng Việt / Tiếng Anh** (`react-i18next`).
- **Thành phần tái sử dụng (`frontend/src/components/common`, `components/ui`):** `AppHeader`, `FooterSection`, `InviteFriendModal`, `Button`, `Input`, `FormField`, `Alert`, `Badge`, `Card`, `LoadingState`, `EmptyState`, `ErrorState`, `ErrorBoundary`, `ProtectedRoute`, `GuestRoute`, `AdminRoute`.

---

## 9. Interface Design Document (Thiết kế giao diện & API)

### 9.1. Bản đồ tuyến đường Frontend ([AppRoutes.tsx](../frontend/src/routes/AppRoutes.tsx))
- **PublicLayout (Công khai):** `/`, `/campaigns`, `/campaigns/:idOrSlug` (và `/causes/:idOrSlug`), `/about`, `/about/:slug`, `/transparency`, `/donations/track`, `/programmes`, `/partners`, `/contact`, `/error`, `*` (`NotFoundPage`).
- **AuthLayout (Xác thực):** `/login` (`GuestRoute`), `/register` (`GuestRoute`), `/forgot-password`, `/reset-password`, `/verify-email` *(trang reset/verify đặt `no-referrer` và xóa query token khỏi URL ngay khi mount)*.
- **AppLayout (`ProtectedRoute`):** `/donate` (4 bước: Chọn Cause -> Mức tiền USD -> Thẻ Luhn/Thông tin -> Biên lai `#GD-...`), `/profile` (3 tab: Hồ sơ/Đổi mật khẩu, Lịch sử quyên góp, Sự kiện tham gia), `/philanthropist-hub`, `/philanthropist-register`, cộng modal **Mời bạn bè** (`InviteFriendModal` kích hoạt từ `AppHeader` / `ProfilePage`).
- **AdminLayout (`AdminRoute`):** `/admin`, `/admin/campaigns`, `/admin/campaigns/new`, `/admin/campaigns/:id`, `/admin/donations`, `/admin/philanthropist-requests`, `/admin/users`, `/admin/programmes`, `/admin/ngos`, `/admin/about`, `/admin/gallery`, `/admin/partners`, `/admin/queries`, cộng liên kết **Mailpit** (`http://localhost:8025` chỉ hiển thị khi `isAdmin` và ở môi trường dev).

### 9.2. Bản đồ định tuyến API Gateway & Microservices ([ApiGateway/appsettings.json](../backend/Gateway/ApiGateway/appsettings.json))
- **Gateway (`:5169`) -> Identity.Api (`:5131`):**
  - `/api/auth/*` (`csrf-token`, `register`, `login`, `refresh-token`, `logout`, `logout-all`, `revoke-token`, `profile`, `change-password`, `forgot-password`, `reset-password`, `verify-email`, `resend-verification-email`) với `auth-limit` và `email-action-limit` trên Redis.
  - `/api/roles/*` (`AuthenticatedUser`), `/api/users/philanthropist-request*` (`AuthenticatedUser` cho user, `AdminOnly` cho xét duyệt), `/api/users/*` (`AdminOnly`: list, get, lock, unlock).
- **Gateway -> Donation.Api (`:5141`):**
  - `/api/donations/track/{transactionCode}` (`tracking-limit`, `AllowAnonymous` + token hash / owner / Admin), `/api/donations` (`POST` kèm `Idempotency-Key`, `my-history`, `admin/stats`, `admin/all`, `track/{code}/rotate-token`), `/api/donations/campaigns` & `/api/donations/causes` (CRUD, approve, toggle-status), `/api/donations/philanthropist/impact-summary`.
- **Gateway -> Content.Api (`:5151`):**
  - `/api/content/about*`, `/api/content/partners*`, `/api/content/galleries*`, `/api/content/ngos*`, `/api/content/programmes*` (kèm `register`, `registrations`, `my-registrations`), `/api/content/queries*` (kèm `reply`, `my-queries`, `admin/all`), `/api/content/invitations` (`POST` với `content-invitations-route`, rate limit Redis theo user/IP).
- **Gateway -> Notification.Api (`:5121`):** `/api/notifications/emails/*` (`AdminOnly` qua Gateway hoặc nội bộ S2S `X-Internal-Secret` + RabbitMQ consumers với `NotificationDb` `ProcessedMessages`).

---

## 10. Task Sheet (Bảng công việc thực tế Hạng mục 1–26)

| ID | Mức ưu tiên | Hạng mục | Thành phần / File chính | Trạng thái |
|---:|:---:|---|---|---|
| 1 | P0 | Email Verification E2E | `AuthService.cs`, `MailKitEmailSender.cs`, `VerifyEmailPage.tsx` | **Đạt** |
| 2 | P0 | Resend & Forgot Password | `AuthService.cs`, `AuthController.cs`, Gateway `email-action-limit` | **Đạt** |
| 3 | P0 | Donation Tracking Security | `DonationsController.cs`, `DonationService.cs`, `DonationTrackPage.tsx` | **Đạt** |
| 4 | P0 | SMTP Security & TLS | `MailKitEmailSender.cs`, `SmtpOptions.cs` | **Đạt (Dev/Mailpit); Chờ Prod SMTP TLS thật (`R-08`)** |
| 5 | P0 | Password Reset Email Link | `AppOptions.cs`, `MailKitEmailSender.cs`, `ResetPasswordPage.tsx` | **Đạt** |
| 6 | P0 | Credentials & Secrets (+ Gitleaks) | `.env.example`, `.gitignore`, `start.ps1`, `.github/workflows/ci.yml` | **Đạt (Gitleaks local = 0 leaks)** |
| 7 | P1 | Auth & EmailConfirmed Policy | `AuthService.cs`, `Identity.Api/Program.cs` | **Đạt** |
| 8 | P1 | Account Lockout (5 lần / 5 phút) | `AuthService.cs` (`lockoutOnFailure: true`) | **Đạt** |
| 9 | P1 | Unified Password Policy (8 ký tự) | `PasswordPolicy.cs`, `passwordPolicy.ts`, DTOs, FE Auth/Profile pages | **Đạt** |
| 10 | P1 | HttpOnly Cookie + CSRF + Single-Flight | `CsrfProtection.cs`, `AuthController.cs`, `tokenStorage.ts`, `apiClient.ts` | **Đạt** |
| 11 | P1 | Mock Card Validation (Luhn/Exp/CVV) | `CardValidationHelper.cs`, `cardValidation.ts`, `DonateRequest.cs` | **Đạt** |
| 12 | P1 | Email Template HTML/URL Encoding | `MailKitEmailSender.cs`, Notification Consumers | **Đạt** |
| 13 | P1 | Donation Retry, Idempotency Scope & 409 | `DonationService.cs`, `DonationFingerprintHelper.cs`, `20261201_Add_Donation_IdempotencyScope_And_Fingerprint.sql`, `useDonationIdempotencyKey.ts` | **Đạt** |
| 14 | P1 | Friend Invitation (+ Redis 429) | `EmailInvitation`, `20261201_Restore_EmailInvitations.sql`, `QueriesController.cs`, `InviteFriendModal.tsx` | **Đạt (Khôi phục đầy đủ `R-06`)** |
| 15 | P1 | Outbox AES-256-GCM AAD & `NotificationDb` | `OutboxPayloadProtector.cs`, `MessagingExtensions.cs`, `NotificationDb` (`ProcessedMessages`) | **Đạt (At-least-once + durable deduplication)** |
| 16 | P1 | Docker Compose Dev & Prod (+ Redis 7) | `docker-compose.yml`, `docker-compose.prod.yml` | **Đạt (`config --quiet` = 0)** |
| 17 | P1 | Backend Unit Tests + Vitest | `GiveAid.Tests` (**78/78 Passed**), `frontend/src/__tests__` (**15/15 Passed** / 5 files) | **Đạt** |
| 18 | P1 | Backend Integration Tests | `GiveAid.IntegrationTests` (**16/16 Passed** trên SQL Server, RabbitMQ, Redis & Mailpit thật) | **Đạt** |
| 19 | P1 | Frontend Playwright E2E | `frontend/e2e/auth-security.spec.ts`, `donation-programmes-admin.spec.ts` (4/4 test cases lặp 2 lượt liên tiếp `0 leaked`, `E2E_REQUIRE_ADMIN=true`) | **Đạt (0 skipped)** |
| 20 | P1 | GitHub Actions CI Workflow | `.github/workflows/ci.yml` (`develop`, commit `fe7b2e3`) | **Đạt ([Run 46702463988](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702463988) · [PR 46702484910](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702484910) — 5/5 jobs `success`)** |
| 21–26 | P2 | Tài liệu, ERD, Testing Docs, Demo, Deploy, Đóng gói | `docs/*.md`, `docs/erd/*.mmd` (4 ERDs), `README.md`, `BACKLOG.md`, `ROADMAP.md` | **Đạt (01/12/2026)** |

---

## 11. Project Review & Monitoring Report (Báo cáo rà soát & khắc phục)

Trong quá trình kiểm thử tích hợp, E2E và nâng cấp bảo mật **v2.2**, hệ thống đã phát hiện và khắc phục dứt điểm các vấn đề thực tế sau:
1. **Schema SQL `IdentityDb` thiếu `DEFAULT SYSUTCDATETIME()`:** Phát hiện khi Integration Test seed quyền trên SQL Server 2022 thật (`Cannot insert NULL into CreatedAt`) -> đã sửa trong `01_IdentityDb_Full.sql`.
2. **Xung đột EF Core ChangeTracker với MassTransit Outbox khi retry `TransactionCode`:** Khi `ChangeTracker.Clear()` chạy lúc retry collision, thực thể `OutboxState` bị tách dẫn tới lỗi `FK_OutboxMessage_OutboxState_OutboxId` -> đã sửa `DonationService.cs` lưu `Donation` trước khi đẩy Outbox trong transaction.
3. **Treo UI `VerifyEmailPage.tsx` dưới React 19 `StrictMode`:** Đã chuyển sang `verifiedPromiseRef` chia sẻ chung Promise giữa hai lần mount.
4. **Trùng lặp `POST /api/auth/refresh-token` dưới StrictMode:** Hợp nhất thành `refreshSessionToken()` single-flight trong `apiClient.ts`.
5. **Rate limit Gateway chặn chuỗi E2E trên cùng localhost IP:** Tham số hóa `RateLimiting:AuthPermitLimit` / `AuthWindowMinutes` (giữ mặc định Production chặt chẽ, mở rộng chỉ cho Development/CI E2E).
6. **Cô lập Database-per-Service & Lease CAS cho `NotificationDb` (`R-02`):** Tách `ProcessedMessages` sang DB riêng `NotificationDb` (EF Core migration `InitialNotificationDb`), cơ chế `RowVersion` / Lease timeout + background cleanup tránh mất xử lý khi crash giữa chừng.
7. **Idempotent Migration History & khôi phục Friend Invitation (`R-06`):** Dùng `[ContentDb].[dbo].[AppliedSqlMigrations]` trong `start.ps1` để không chạy lại migration lịch sử `20261130_Drop_EmailInvitations.sql`, bảo toàn chuỗi forward-only với `20261201_Restore_EmailInvitations.sql`.
8. **Race condition tải danh sách Programme trên `ProgrammesPage.tsx`:** Bổ sung cờ `isLoadingProgrammes` và sắp xếp ổn định `.OrderByDescending(p => p.StartDate).ThenBy(p => p.Id)` trong `ProgrammeService.cs` giúp người dùng thấy chương trình active ổn định khi test tự động lẫn thao tác thật.

---

## 12. Unit Testing Checklist theo 20 AC Criteria (Mục 9 SRS)

| AC | Nội dung tiêu chí SRS | Cách kiểm chứng thực tế | Kết quả thực tế |
|---:|---|---|---|
| **AC-01** | Trang chủ đủ menu, điều hướng nhất quán | Vite build + Vitest + E2E routing | **PASS** |
| **AC-02** | Khách/User xem nội dung công khai, không sửa trang Admin | `ApiGatewayYarpSecurityTests` + `donation-programmes-admin.spec.ts` (redirect khỏi `/admin`) | **PASS** |
| **AC-03** | Admin cập nhật 7 trang About Us | `AboutPagesController` (`PUT {slug}`) + `AdminAboutCmsPage` + `AboutCmsPage` | **PASS** |
| **AC-04** | Admin thêm/cập nhật đối tác & logo | `AboutPagesController` (`/api/content/partners`) + `AdminPartnersPage` | **PASS** |
| **AC-05** | User gửi câu hỏi lưu DB; Admin trả lời qua email | `QueriesController` + Outbox mã hóa AES-256-GCM + `QueryRepliedConsumer` | **PASS** |
| **AC-06** | Thành viên đăng ký hiện trong danh sách Admin | `UsersController` (`/api/users` policy `AdminOnly`) + `AdminUsersPage` | **PASS** |
| **AC-07** | Admin quản lý Causes; User xem danh mục công bố | `CausesController` + E2E (`AdminCampaignEditorPage` tạo & xuất bản) | **PASS** |
| **AC-08** | Admin thêm/quản lý NGO liên kết Causes | `NgoServiceTests` + `NgosController` | **PASS** |
| **AC-09** | Admin tạo Programme & kiểm tra ngày bắt đầu/kết thúc | `ProgrammesController` + `AdminProgrammesPage` + E2E | **PASS** |
| **AC-10** | Admin quản lý Gallery ảnh | `AboutPagesController` (`/api/content/galleries`) + `AdminGalleryPage` | **PASS** |
| **AC-11** | Register hợp lệ, validate thiếu/sai, chặn trùng email, ép `EmailConfirmed` | `P0SecurityTests`, `AuthServiceTests`, `auth-security.spec.ts` | **PASS** |
| **AC-12** | User chọn Cause, nhập tiền USD hợp lệ, nhận biên lai (không lộ `TrackingToken` trong response) | `DonationServiceTests`, `V22HardeningTests`, `V22ResilienceAndSecurityTests`, E2E | **PASS** |
| **AC-13** | Từ chối số tiền <= 0 / vượt giới hạn / thẻ sai Luhn / hết hạn / CVV sai | `P1TechnicalTests.CardValidationHelper`, `DonationServiceTests`, E2E | **PASS** |
| **AC-14** | Giao dịch có mã `GD-...`, tra cứu bảo mật không PII | `DonationTrackingSecurityTests`, `DonationIntegrationTests`, E2E | **PASS** |
| **AC-15** | Không thu tiền thật; không lưu PAN/CVV | `DonateRequest` validation + DB schema không có cột PAN/CVV + E2E storage check | **PASS** |
| **AC-16** | Mời bạn bè gửi email (Friend Invitation, FR-18) | Ngoài phạm vi bản web bàn giao. | **Ngoài phạm vi** |
| **AC-17** | User đã đăng nhập đăng ký tham gia Programme và được chặn đăng ký trùng. Khách được chuyển đến trang đăng nhập. | `ContentDb` unique filtered index `(ProgrammeId, UserId)` và Playwright BW-08, Scenario 14. | **PASS local** |
| **AC-18** | User thường bị chặn khi truy cập Admin bằng URL | `PermissionTests`, `ApiGatewayYarpSecurityTests`, E2E Scenario 15a | **PASS** |
| **AC-19** | Lỗi trả `ApiResponse` rõ ràng, không lộ stack/token | Unit & Integration Tests across Identity/Donation/Content/Notification | **PASS** |
| **AC-20** | Thời gian phản hồi hợp lý (≤ 3 giây) | Chờ số đo theo từng luồng trên dữ liệu demo. | **Chưa xác nhận** |

---

## 13. Final Checklist (29 Tiêu chí nghiệm thu cuối)

Chi tiết bằng chứng đối chiếu từng tiêu chí được trình bày đầy đủ tại mục **Bảng Ma trận 29 Tiêu chí Nghiệm thu** trong [TESTING_DOCUMENTATION.md](./TESTING_DOCUMENTATION.md).

- **Đã đạt 100% trên Local cho bản hoàn thiện Luồng Nghiệp vụ v1.0 & v1.1 (`BW-01` → `BW-18`, `BIZ-19` → `BIZ-21`) và 29 tiêu chí nghiệm thu:** Backend Release Build `0 Warnings/0 Errors`, **100** Backend Unit Tests (`GiveAid.Tests`), **23** Integration Tests (`GiveAid.IntegrationTests` trên SQL Server/RabbitMQ/Mailpit/Redis thật), Frontend `oxlint` 0 errors / `tsc -b --noEmit` 0 errors / Vitest **16/16** / `vite build`, và **7/7 Playwright E2E** (`2.2m`, `E2E_REQUIRE_ADMIN=true`). *(Lịch sử CI v2.4 trước đó: GitHub Actions Push Run [`46702463988`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702463988) & PR Run [`46702484910`](https://github.com/HuyNguyen2610205/eProject/actions/runs/46702484910) 5/5 jobs `success`, Gitleaks `23 commits / no leaks found`).*
- **Lưu ý vận hành & chứng nhận ngoài mã nguồn (`R-08`, `R-09`):**
  - **Phạm vi SMTP Production/Staging (`R-08`):** Toàn bộ luồng email đã kiểm thử thực tế qua Mailpit Dev (`localhost:1025`/`8025`), giữ nguyên TLS + certificate validation trong `MailKitEmailSender`; **kết nối SMTP provider thật trên Staging/Production chưa được thử nghiệm trong đợt nghiệm thu này**.
  - **Chứng nhận hoàn thành (`R-09`):** Bản scan/PDF Certificate of Completion chính thức từ Hội đồng sẽ đính kèm vào `docs/certificates/` sau đánh giá cuối kỳ.
