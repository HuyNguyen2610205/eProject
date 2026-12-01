# KẾ HOẠCH HOÀN THIỆN GIVE-AID NGO PLATFORM (eProject)

**Phiên bản:** 2.0 – Bản cập nhật hoàn chỉnh  
**Ngày cập nhật:** 30/11/2026  
**Phạm vi:** 26 hạng mục, 4 giai đoạn và 29 tiêu chí nghiệm thu  
**Cơ sở:** Kế hoạch người dùng cung cấp, kết quả rà soát source ZIP `eProject-develop.zip` và các quyết định đã thống nhất trong quá trình trao đổi.

---

## 1. Mục tiêu và nguyên tắc triển khai

Tài liệu này là kế hoạch chuẩn để hoàn thiện Give-AID NGO Platform về chức năng, bảo mật, độ ổn định, kiểm thử, triển khai và hồ sơ bàn giao.

### 1.1. Mục tiêu

- Khắc phục các lỗi bảo mật và luồng nghiệp vụ đã xác định trong source code.
- Hoàn thiện các chức năng đã có nhưng chưa kết nối đầy đủ giữa Backend, Frontend và Notification Service.
- Bổ sung kiểm thử tự động để có bằng chứng chất lượng thay vì chỉ dựa trên việc source code đã tồn tại.
- Chuẩn hóa cấu hình Development, Testing/Staging và Production.
- Hoàn thiện Project Report, ERD, Test Documentation, Demo Script và Deployment Guide.
- Không xây dựng lại các module/kiến trúc đã có nếu chỉ cần sửa hoặc gia cố.

### 1.2. Nguyên tắc

1. **Sửa lỗi trước, thêm tính năng sau:** ưu tiên khắc phục P0 trước khi mở rộng phạm vi.
2. **Backend là nguồn quyết định:** Frontend có thể validate để hỗ trợ trải nghiệm, nhưng Backend phải kiểm tra lại dữ liệu và quyền truy cập.
3. **Không coi “đã có code” là “đã hoàn thành”:** một hạng mục chỉ được nghiệm thu khi có test hoặc bằng chứng chạy thực tế.
4. **Không làm lộ secret hoặc dữ liệu cá nhân:** token, mật khẩu, CVV và PII không được ghi vào log hoặc trả qua API công khai.
5. **Giữ nguyên kiến trúc hiện tại:** tiếp tục sử dụng Microservices, YARP API Gateway, Database-per-service, RabbitMQ, MassTransit và Transactional Outbox.
6. **Không viết lại lịch sử Git theo mặc định:** xoay vòng/revoke secret cũ, loại bỏ hardcode và giữ commit history. Chỉ xem xét rewrite history nếu có lý do bảo mật đặc biệt và kế hoạch phối hợp riêng.
7. **Tách biệt môi trường:** Mailpit chỉ dùng Development; không dùng SMTP plaintext hoặc credential demo trong Production.
8. **Không tuyên bố hoàn thành khi chưa chạy kiểm thử:** kết quả phải được ghi nhận bằng log/test report có thể kiểm tra lại.

---

## 2. Các quyết định kiến trúc đã thống nhất

Các quyết định dưới đây được xem là baseline để triển khai, không còn là câu hỏi mở.

| Chủ đề | Quyết định | Ghi chú triển khai |
|---|---|---|
| Email Verification | Bắt buộc `EmailConfirmed == true` mới được đăng nhập và nhận JWT. | `RegisterAsync` không tạo Access Token hoặc Refresh Token. |
| Register | Tạo tài khoản ở trạng thái chưa xác thực, gửi email và trả trạng thái chờ xác thực. | Tài khoản demo/seed hợp lệ phải được đánh dấu `EmailConfirmed = true`. |
| Password Policy | Baseline eProject: tối thiểu 8 ký tự, chữ hoa, chữ thường, số và ký tự đặc biệt. | Backend là nguồn quyết định; Frontend đồng bộ. Có thể điều chỉnh khi có yêu cầu bảo mật/đặc tả mới. |
| Donation Tracking | Dùng `PublicDonationTrackResponse`, không trả PII. Truy cập ẩn danh cần token ngẫu nhiên 32 bytes. | Chỉ lưu SHA-256 hash của token; không lưu/trả token gốc trong các API list/history/admin. |
| Refresh Token | Lưu trong HttpOnly Cookie; Access Token lưu in-memory. | Có CSRF protection thực chất, CORS origin cụ thể và silent refresh. |
| Email trong Development | Dùng Mailpit trong Docker Compose. | UI `http://localhost:8025`, SMTP `localhost:1025` khi Backend chạy trên host. |
| Email trong Production | Dùng SMTP provider thật hoặc dịch vụ transactional email. | Bắt buộc TLS và kiểm tra certificate mặc định. |
| Secret/Git | Rotate/revoke secret, xóa hardcode, dùng environment/secret manager. Giữ Git history. | Không force push trong kế hoạch mặc định. Secret đã lộ phải được thay ngay. |
| Payment | Tiếp tục Mock Payment theo phạm vi hiện tại. | Không nhận thẻ thật; không lưu PAN/CVV; Luhn chỉ kiểm tra cấu trúc số thẻ. |

### 2.1. Quy ước trạng thái hạng mục

- **Chưa bắt đầu:** chưa triển khai công việc.
- **Đang thực hiện:** đã có người phụ trách và đang sửa.
- **Đã triển khai – chờ kiểm thử:** code đã cập nhật nhưng chưa có bằng chứng test đạt.
- **Đạt:** code, kiểm thử và tiêu chí nghiệm thu đều đạt.
- **Không áp dụng:** chỉ dùng khi có phê duyệt thay đổi phạm vi và ghi rõ lý do.

Mỗi hạng mục cần ghi: người phụ trách, nhánh/PR, file thay đổi, test liên quan, kết quả, ngày hoàn thành và bằng chứng.

---

## 3. Tổng quan lộ trình

| Giai đoạn | Hạng mục | Mục tiêu |
|---|---:|---|
| **Phần I – P0** | 1–6 | Bảo mật và khôi phục các luồng Email, Tracking, SMTP, Password Reset, Secrets. |
| **Phần II – P1 Chức năng & Kỹ thuật** | 7–16 | Hoàn thiện Authentication, Lockout, Password Policy, Token Storage, Donation, Invitation, RabbitMQ và Docker. |
| **Phần III – P1 Testing & QA** | 17–20 | Unit, Integration, E2E và CI. |
| **Phần IV – P2 Tài liệu & Bàn giao** | 21–26 | Report, ERD, kiểm thử, demo, deployment và đóng gói. |

**Thứ tự phụ thuộc:** P0 → P1 Chức năng/Kỹ thuật → P1 Testing/QA → P2 Tài liệu/Bàn giao. Có thể chuẩn bị tài liệu song song, nhưng chỉ chốt kết quả nghiệm thu sau khi test cuối cùng đạt.

---

# PHẦN I. P0 – CÁC LỖI BẮT BUỘC PHẢI SỬA (HẠNG MỤC 1–6)

## 1. Hoàn thiện Email Verification

**File/thành phần cần kiểm tra:**

- `Identity.Api/Services/Implementations/AuthService.cs`
- `Identity.Api/Controllers/AuthController.cs`
- `IntegrationEvents.cs`, `NotificationClient.cs`, `SendVerificationEmailRequest.cs`
- `Notification.Api/Services/Implementations/MailKitEmailSender.cs`
- `frontend/src/services/authService.ts`
- `frontend/src/pages/VerifyEmailPage.tsx`

**Hiện trạng được ghi nhận:** Register/Resend chưa truyền đầy đủ `userId` cho luồng email; Notification đang tạo link trỏ sai về API GET không tồn tại; Frontend Verify Email hiển thị trạng thái tĩnh và chưa gọi API xác thực.

**Yêu cầu thực hiện:**

1. Bổ sung `UserId` vào event/request gửi email xác thực, hoặc truyền một confirmation URL đã được tạo an toàn từ cấu hình `FrontendBaseUrl`.
2. Cấu hình `FrontendBaseUrl` theo môi trường, ưu tiên biến `FRONTEND_BASE_URL`; Development mặc định `http://localhost:5173`.
3. Email xác thực phải dẫn về Frontend `/verify-email`, không dẫn đến endpoint GET không tồn tại ở API Gateway.
4. Frontend đọc `userId` và `token` từ URL, gọi `POST /api/auth/verify-email` và chỉ báo thành công sau khi Backend trả kết quả thành công.
5. Sau khi đọc token, Frontend cần loại token khỏi URL bằng `history.replaceState`; đặt `Referrer-Policy: no-referrer` cho trang xác thực; không tải analytics/third-party resources trên trang có token.
6. Không ghi URL đầy đủ, verification token hoặc reset token vào log, telemetry hay error tracking.
7. Token phải có thời hạn, dùng một lần theo cơ chế của Identity và xử lý rõ token hết hạn, sai, thiếu hoặc đã sử dụng.
8. Cung cấp chức năng gửi lại email từ màn hình lỗi/chưa nhận email; chức năng này phải tuân thủ hạng mục 2.
9. Nếu gửi email thất bại, tài khoản vẫn ở trạng thái chưa xác thực; không cấp JWT để “bỏ qua” lỗi gửi mail. Cho phép gửi lại qua cơ chế retry/resend.

**Luồng nghiệm thu:** Register → nhận email trong Mailpit → bấm Verify → Frontend gọi API → Backend xác nhận → chuyển về Login → đăng nhập.

**Tiêu chí hoàn thành:** xác thực hoạt động end-to-end; token không bị trả/log; lỗi được hiển thị đúng; tài khoản chưa xác thực không thể đăng nhập.

## 2. Sửa Resend Verification Email và bảo vệ Forgot Password

**File/thành phần:** `AuthService.cs`, `AuthController.cs`, Notification Client và các API liên quan.

### 2.1. Resend Verification Email

- Không trả `verificationToken`, `userId` hoặc email nhạy cảm không cần thiết trong response.
- Không log raw token hoặc confirmation URL.
- Trả thông điệp chung chống Account Enumeration, ví dụ: “Nếu email tồn tại và chưa được xác thực, liên kết xác thực mới sẽ được gửi.”
- Áp dụng rate limit theo IP và giới hạn/cooldown theo tài khoản hoặc email đã chuẩn hóa.
- Mức tham khảo: tối đa 3 yêu cầu/5 phút; cần điều chỉnh theo môi trường và kiểm thử thực tế.
- Gửi email qua Outbox/retry bền vững nếu kiến trúc hiện tại hỗ trợ; không chỉ dựa vào `try/catch` rồi bỏ sự kiện.
- Log lỗi gửi email có correlation ID nhưng không chứa token, email đầy đủ hoặc PII không cần thiết.

### 2.2. Forgot Password / Reset Password

- Response Forgot Password phải giống nhau dù email tồn tại hay không.
- Không trả Reset Token trong JSON, không log token và không hiển thị token trong thông báo lỗi.
- Rate limit theo IP và tài khoản/email; tránh cho phép gửi hàng loạt.
- Token phải hết hạn, dùng một lần và được xác thực bằng cơ chế an toàn của ASP.NET Core Identity.
- Link Reset phải trỏ về Frontend Base URL: `/reset-password`, không dùng `localhost:5169` hoặc API port.
- Frontend đọc email/token, loại token khỏi URL ngay sau khi lấy dữ liệu, hiển thị lỗi token sai/hết hạn và gọi API đổi mật khẩu.
- Sau khi đổi mật khẩu thành công, điều hướng về Login và yêu cầu đăng nhập lại.
- Thu hồi các Refresh Token cũ theo chính sách bảo vệ tài khoản sau khi reset password.

**Tiêu chí hoàn thành:** Resend và Forgot Password không tiết lộ tài khoản/token; có rate limit; Reset Password hoạt động end-to-end.

## 3. Bảo mật Donation Tracking API

**File/thành phần:**

- `Donation.cs`, `DonationDbContext.cs`, migration/schema SQL
- `DonationsController.cs`, `DonationService.cs`
- `PublicDonationTrackResponse.cs` (tạo mới)
- Email receipt/Donation notification event

### 3.1. Mô hình token

1. Sinh tracking token bằng bộ sinh ngẫu nhiên mật mã, ví dụ `RandomNumberGenerator.GetBytes(32)` (32 bytes, 256-bit entropy).
2. Chỉ lưu SHA-256 hash của token, không lưu token gốc. Có thể dùng cột `TrackingTokenHash varbinary(32)`; nếu dùng chuỗi hex thì phải bảo đảm độ dài/cấu trúc cố định.
3. Token gốc chỉ được dùng để tạo link receipt email hoặc trả cho chủ thể đúng một lần nếu có yêu cầu nghiệp vụ rõ ràng; không trả token trong Donation list, My History hoặc Admin All.
4. Không log raw token, tracking URL hoặc query string chứa token.
5. Nếu event Outbox cần mang token gốc để Notification gửi email, phải giới hạn quyền đọc Outbox, không log payload, đặt chính sách lưu giữ/dọn dẹp và coi payload là dữ liệu nhạy cảm.
6. Có phương án phát hành lại/thu hồi token nếu link bị lộ.

### 3.2. DTO và quyền truy cập

`PublicDonationTrackResponse` chỉ chứa dữ liệu được phép công khai, ví dụ:

- `TransactionCode`
- `CauseName`, `CauseSlug`
- `Amount`, `Status`
- `CreatedAt`, `CompletedAt`

Không chứa `DonorName`, `DonorEmail`, `DonorPhone`, `UserId`, `Notes`, `CardLastFour` hoặc dữ liệu định danh khác.

Quy tắc endpoint `GET /api/donations/track/{transactionCode}?token=...`:

- Anonymous: bắt buộc token; hash token gửi lên và so sánh hash với giá trị lưu bằng `CryptographicOperations.FixedTimeEquals` trên byte arrays có cùng độ dài.
- Authenticated owner: cho phép nếu `donation.UserId == currentUserId`.
- Admin: cho phép theo policy/role hiện có.
- Dù là owner/Admin, endpoint tracking vẫn trả Public DTO; dữ liệu đầy đủ (nếu cần) lấy qua API history/admin đã được bảo vệ riêng.
- Mã giao dịch không được coi là secret hoặc yếu tố xác thực duy nhất.
- Rate limit theo IP và/hoặc tracking key; trả lỗi không tiết lộ giao dịch tồn tại khi token sai/thiếu.
- Không trả Tracking Token trong `DonationResponse` chung hoặc các API danh sách.

**Tiêu chí hoàn thành:** anonymous thiếu/sai token bị từ chối; owner/Admin tra cứu theo quyền; response công khai không có PII; token gốc không được lưu hoặc log.

## 4. Sửa bảo mật SMTP

**File:** `MailKitEmailSender.cs`, `SmtpOptions.cs`, cấu hình môi trường.

- Xóa hoàn toàn `ServerCertificateValidationCallback` luôn trả `true`.
- Dùng certificate validation mặc định của hệ điều hành/thư viện; không bỏ qua lỗi certificate.
- Validate `Host`, `Port`, `SenderEmail` và chế độ bảo mật khi khởi động/khởi tạo sender.
- Production/Staging bắt buộc TLS: `SslOnConnect` (thường port 465) hoặc `StartTls` (thường port 587) theo nhà cung cấp.
- Không fallback âm thầm sang SMTP plaintext khi TLS thất bại ở Production/Staging.
- Chỉ Development với Mailpit mới cho phép SMTP plaintext/no-auth theo cấu hình local.
- Không hardcode credential SMTP trong source/config được commit.
- Log trạng thái kết nối và mã lỗi nhưng không log username/password, nội dung token hoặc toàn bộ email nhạy cảm.

**Tiêu chí hoàn thành:** Production/Staging xác thực TLS đúng; Mailpit hoạt động ở Development; không có callback bỏ qua certificate.

## 5. Sửa Password Reset Email Link

**File/thành phần:** `MailKitEmailSender.cs`, `SmtpOptions.cs`/AppOptions, `ResetPasswordPage.tsx`, `authService.ts`.

- Dùng `FrontendBaseUrl` theo môi trường; không hardcode port API `5169` làm URL Frontend.
- Link dẫn đến `/reset-password` và mang email/token đúng định dạng.
- Encode từng query parameter bằng `Uri.EscapeDataString`.
- Frontend xác thực trạng thái token qua API; không báo thành công chỉ dựa trên việc mở link.
- Xóa token khỏi URL sau khi đọc; bật `Referrer-Policy: no-referrer`; không nạp analytics/third-party script tại trang này.
- Sau reset thành công, yêu cầu đăng nhập lại; hiển thị thông báo chung nếu token sai/hết hạn.

**Tiêu chí hoàn thành:** Forgot Password → Mailpit/SMTP nhận email → bấm link → Reset Password → Login bằng mật khẩu mới thành công.

## 6. Quản lý Credentials và Secrets – giữ nguyên Git history

**File/thành phần:** `docker-compose.yml`, `start.ps1`, `MessagingExtensions.cs`, `appsettings*.json`, `.env`, `.env.example`, `.gitignore`, GitHub repository settings.

- Rà soát source hiện tại và Git history bằng Gitleaks/secret scanner cùng các lệnh Git phù hợp.
- Nếu phát hiện secret đã commit và còn hiệu lực: revoke/rotate ngay, không chỉ xóa khỏi file hiện tại.
- Theo quyết định hiện tại: giữ lịch sử commit, không force push/rewrite history theo mặc định.
- Chỉ xem xét làm sạch lịch sử trong một quy trình riêng nếu có yêu cầu bảo mật/pháp lý, đã đánh giá fork/clone/collaborator và được chủ dự án phê duyệt.
- Chuyển JWT Secret, Internal Secret, SQL SA Password, RabbitMQ credentials và SMTP credentials sang Environment Variables/Secret Manager.
- Tạo `.env.example` chỉ chứa placeholder; `.env` thật phải nằm trong `.gitignore`.
- Không commit `appsettings.Development.json`, `appsettings.Local.json`, private keys, certificates, backup database và file chứa dữ liệu thật.
- RabbitMQ dùng user riêng của ứng dụng, không dùng `guest/guest` cho ứng dụng.
- Admin seed mặc định chỉ ở Development; Production cần bootstrap an toàn hoặc secret qua môi trường, buộc đổi mật khẩu ban đầu.
- Tách cấu hình Development, Testing, Staging và Production; không dùng Dev secret cho môi trường khác.
- Bật GitHub Secret Scanning/Push Protection nếu repository và gói dịch vụ hỗ trợ.

**Tiêu chí hoàn thành:** không còn secret trong source hiện tại; secret cũ có nguy cơ lộ đã được revoke/rotate; `.env` không commit; Git history được giữ nguyên theo quyết định.

---

# PHẦN II. P1 – HOÀN THIỆN CHỨC NĂNG VÀ KỸ THUẬT (HẠNG MỤC 7–16)

## 7. Hoàn thiện Authentication và chính sách Email Verification bắt buộc

**File:** `AuthService.cs`, `AuthController.cs`, `Identity.Api/Program.cs`, seed data.

### Register

- Tạo tài khoản với `EmailConfirmed = false`.
- Gán role mặc định User theo đúng quy tắc hiện tại.
- Tạo và gửi verification email.
- Không tạo Access Token hoặc Refresh Token trong `RegisterAsync`.
- Response chỉ thể hiện đăng ký thành công/chờ xác thực; không chứa token.
- Nếu gửi email tạm thời thất bại, tài khoản vẫn chưa xác thực; cung cấp Resend và cơ chế retry.

### Login

- Kiểm tra tài khoản tồn tại, `IsActive`, trạng thái lockout và mật khẩu.
- Bắt buộc `EmailConfirmed == true` trước khi cấp JWT/Refresh Token.
- Với tài khoản chưa xác thực, trả lỗi/mã trạng thái nhất quán và hướng dẫn gửi lại email; không trả token.
- Không tiết lộ email có tồn tại hay không qua thông báo đăng nhập sai.
- Chỉ cấp token sau khi toàn bộ điều kiện đăng nhập đạt.

### Verify Email và tài khoản demo

- Verify Email chỉ cập nhật trạng thái sau khi Identity xác nhận token hợp lệ.
- Không tự cấp JWT ở bước Verify; người dùng quay về Login.
- Seed Admin/User demo trong Development phải có `EmailConfirmed = true`.
- Production không dùng mật khẩu demo công khai; quy trình tạo Admin phải an toàn.
- Kiểm tra `IsActive` trong Login, Refresh, Revoke và các luồng token cần thiết.

**Tiêu chí hoàn thành:** tài khoản chưa xác thực không đăng nhập được; Register không trả/cấp JWT; sau Verify người dùng đăng nhập được.

## 8. Hoàn thiện Account Lockout

**File:** `AuthService.cs`, `Identity.Api/Program.cs`.

- Không chỉ dùng `CheckPasswordAsync()` nếu nó không ghi nhận số lần đăng nhập sai.
- Dùng `SignInManager.CheckPasswordSignInAsync(user, password, lockoutOnFailure: true)` hoặc cơ chế tương đương được kiểm thử với ASP.NET Core Identity.
- Giữ chính sách dự kiến: 5 lần sai liên tiếp, khóa 5 phút (nếu phù hợp yêu cầu eProject).
- Đăng nhập đúng phải reset số lần thất bại theo cấu hình Identity.
- Tài khoản bị khóa phải nhận response phù hợp, không lộ thông tin nhạy cảm.
- Thống nhất xử lý email không tồn tại và mật khẩu sai để hạn chế Account Enumeration.
- Kiểm thử lockout qua service thực tế, không chỉ kiểm tra cấu hình.

**Tiêu chí hoàn thành:** sai mật khẩu đủ số lần sẽ khóa; tài khoản đang khóa không đăng nhập; đăng nhập hợp lệ sau thời gian khóa hoạt động đúng.

## 9. Chuẩn hóa Password Policy

**File:** `Identity.Api/Program.cs`, `RegisterRequest.cs`, `ResetPasswordRequest.cs`, `ChangePasswordRequest.cs`, các trang Frontend.

- Baseline hiện tại của eProject: tối thiểu 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt.
- Cấu hình tập trung tại Identity; DTO validation phải nhất quán với chính sách đó.
- Frontend Register, Reset Password và Change Password hiển thị đúng yêu cầu và cùng quy tắc.
- Cho phép mật khẩu/passphrase dài hơn; không cắt chuỗi hoặc giới hạn độ dài quá thấp.
- Kiểm tra mật khẩu phổ biến/đã bị lộ nếu phạm vi và thư viện cho phép.
- Không lưu mật khẩu dạng plaintext; sử dụng ASP.NET Core Identity PasswordHasher.
- Ghi rõ trong tài liệu đây là chính sách của đồ án; nếu triển khai production, rà soát chính sách theo yêu cầu bảo mật hiện hành thay vì mặc định coi quy tắc ký tự phức tạp là đủ.
- Cập nhật chuỗi i18n `vi` và `en`.

**Tiêu chí hoàn thành:** Backend và Frontend áp dụng cùng một policy; test xác nhận mật khẩu đạt/không đạt.

## 10. Cải thiện Refresh Token Storage – HttpOnly Cookie và CSRF

**File/thành phần:** `AuthController.cs`, `ApiGateway/Program.cs`, `tokenStorage.ts`, `apiClient.ts`, `authService.ts`, `AuthContext.tsx`.

### Backend/Gateway

- Refresh Token được đặt trong cookie `HttpOnly`; không trả raw Refresh Token trong JSON response.
- Cookie dùng `SameSite=Lax` nếu phù hợp topology, `Secure=true` ở HTTPS/Staging/Production; Development localhost có cấu hình riêng rõ ràng.
- Đặt Path phù hợp (ví dụ `/api/auth`); không đặt Domain rộng nếu không cần.
- Login/Refresh set cookie; Logout/Revoke thu hồi token và xóa cookie với cùng Path/SameSite/Secure.
- Giữ Refresh Token Rotation và phát hiện reuse hiện có; khi phát hiện reuse, thu hồi token family/session theo chính sách đã định.
- Bổ sung CSRF protection thực chất: synchronizer token hoặc signed double-submit token; không chỉ dựa vào một header cố định `X-Requested-With`.
- Kiểm tra `Origin` (và `Referer` như lớp bổ sung) cho endpoint dùng cookie.
- CORS tại điểm browser-facing/API Gateway chỉ cho phép origin cụ thể, `AllowCredentials()` và không dùng wildcard `*`.
- Không cần mở CORS công khai ở từng microservice nếu browser chỉ truy cập qua Gateway.

### Frontend

- Access Token lưu trong biến/memory; Refresh Token tuyệt đối không lưu trong localStorage/sessionStorage.
- Axios/fetch bật `withCredentials: true` khi gọi endpoint cookie.
- Lấy/đính kèm CSRF token theo cơ chế Backend đã chọn.
- Khi app khởi chạy, gọi silent refresh một lần để khôi phục phiên; xử lý trường hợp không có cookie như trạng thái chưa đăng nhập bình thường.
- Khi nhiều request đồng thời nhận 401, dùng một luồng refresh duy nhất (single-flight/queue) để tránh refresh token race.
- Sau khi refresh thất bại, xóa access token trong memory và yêu cầu đăng nhập lại.

**Tiêu chí hoàn thành:** DevTools xác nhận cookie HttpOnly; JS không đọc được Refresh Token; reload khôi phục phiên qua refresh; CSRF request trái phép bị từ chối.

## 11. Hoàn thiện Card Validation cho Mock Payment

**File:** `DonateRequest.cs`, `DonationService.cs` và test liên quan.

- Triển khai Luhn cho số thẻ giả lập theo format của project.
- Kiểm tra độ dài/số ký tự đúng với loại thẻ mô phỏng; hiện yêu cầu 16 chữ số nếu specification giữ nguyên.
- Kiểm tra ExpiryDate `MM/YY`, không chấp nhận thẻ hết hạn; tháng hiện tại vẫn hợp lệ đến hết tháng theo quy tắc đã công bố.
- Kiểm tra CVV 3–4 chữ số theo format mock.
- Xử lý null, empty, whitespace và ký tự không phải số.
- Không lưu PAN/CVV trong database; không ghi request body hoặc dữ liệu thẻ vào log/telemetry.
- Không sử dụng thẻ ngân hàng thật để demo; ghi rõ Mock Payment không thực hiện giao dịch tiền thật.
- Luhn chỉ xác nhận checksum, không chứng minh thẻ thực hoặc giao dịch có khả năng thanh toán.

**Tiêu chí hoàn thành:** test Luhn valid/invalid, ngày hết hạn, CVV, dữ liệu biên; không có PAN/CVV trong DB/log.

## 12. Bảo vệ Email Template và nội dung HTML

**File:** `MailKitEmailSender.cs`, `DonationCompletedConsumer.cs`, `ContentNotificationConsumers.cs`.

- HTML-encode mọi dữ liệu người dùng được nội suy vào HTML: tên, cause, transaction code, query subject, reply message, sender name, message và trường tương tự.
- Dùng URL encoding cho từng query parameter; không dùng HTML encoding thay cho URL encoding.
- Chỉ cho phép URL scheme an toàn (`https`, hoặc `http` localhost ở Development) khi chèn link.
- Không chèn raw token vào log; token chỉ xuất hiện ở URL cần gửi cho người nhận.
- Kiểm thử chuỗi chứa `<script>`, HTML tags, dấu nháy, ampersand và URL bất thường.

**Tiêu chí hoàn thành:** dữ liệu đầu vào không thể chèn HTML/script vào email; link vẫn hoạt động.

## 13. Cải thiện Transaction Code Generation và tính idempotent của Donation

**File:** `DonationService.cs`, `DonationDbContext.cs`, transaction/outbox liên quan.

- Giữ Unique Index trên `TransactionCode`.
- Chỉ retry khi xác định được lỗi vi phạm unique constraint của SQL Server (2601/2627); không retry mọi `DbUpdateException`.
- Giới hạn số lần retry, ví dụ 3–5 lần; mỗi lần sinh TransactionCode mới.
- Xử lý trạng thái EF Core tracking sau khi SaveChanges thất bại: detach/clear entity lỗi hoặc dùng DbContext mới cho từng attempt để không tái lưu entity lỗi.
- Bảo đảm Donation và Outbox được lưu nhất quán; không phát event trùng khi retry.
- Bổ sung Idempotency Key cho yêu cầu tạo Donation (nếu chưa có) để client retry do timeout không tạo hai Donation cho cùng một thao tác; lưu unique key theo user/request scope và trả lại kết quả đã tạo khi request lặp.
- Ghi log correlation ID và mã lỗi, không log dữ liệu thẻ.

**Tiêu chí hoàn thành:** collision được retry có kiểm soát; request lặp không tạo donation trùng; Outbox không phát notification trùng.

## 14. Hoàn thiện Friend Invitation

**Backend:** `Content.Api` Invitations Controller/`ContentCmsService`.

- Xác minh endpoint hiện có, validation email, độ dài lời nhắn và authorization.
- Áp dụng rate limit theo UserId/IP, giới hạn số invitation trong khoảng thời gian hợp lý.
- Tránh gửi invitation tới chính email của người dùng nếu nghiệp vụ không cho phép.
- Không tiết lộ trạng thái tài khoản người nhận.

**Frontend:**

- Bổ sung `sendFriendInvitation({ toEmail, message })` trong service.
- Thêm `InviteFriendModal` hoặc khu vực Invitation trên Profile/Header/Home.
- Validate email và giới hạn độ dài message.
- Có loading, success/error toast và xử lý rate limit.
- Cập nhật i18n Việt/Anh.

**Tiêu chí hoàn thành:** người dùng gửi invitation từ UI; request đi qua Gateway tới Backend; email được nhận trong Mailpit ở Development.

## 15. Cải thiện RabbitMQ và MassTransit

**File/thành phần:** `MessagingExtensions.cs`, `docker-compose.yml`, consumer và Outbox config.

- Tạo user RabbitMQ riêng cho Give-AID qua environment variables; không dùng `guest/guest` cho ứng dụng.
- Đảm bảo hostname đúng theo topology: Backend chạy trên host dùng `localhost:5672`; Backend container dùng hostname service `rabbitmq` (hoặc tên service thực tế).
- Cấu hình retry/redelivery có exponential backoff và giới hạn số lần; tránh retry vô hạn.
- Sau khi retry hết, message phải đi vào error/dead-letter queue theo MassTransit/version đang sử dụng.
- Consumer phải idempotent: xử lý message lặp không tạo email, donation side effect hoặc record trùng.
- Kiểm tra Outbox delivery, lỗi kết nối, reconnect và xử lý message thất bại.
- Không log payload chứa token, email hoặc PII không cần thiết.
- Có correlation ID/trace ID để theo dõi liên service.

**Tiêu chí hoàn thành:** message được xử lý đúng, có retry/DLQ, không mất hoặc xử lý lặp gây side effect; service reconnect được sau khi RabbitMQ khởi động lại.

## 16. Cải thiện Docker Compose và Deployment Configuration

**File:** `docker-compose.yml`, có thể tách `docker-compose.prod.yml`, scripts khởi động.

### Mailpit cho Development

Thêm Mailpit vào Compose; cấu hình mẫu:

```yaml
mailpit:
  image: axllent/mailpit:latest
  container_name: giveaid-mailpit
  restart: unless-stopped
  ports:
    - "127.0.0.1:8025:8025"
    - "127.0.0.1:1025:1025"
  environment:
    MP_MAX_MESSAGES: "5000"
    MP_DATABASE: "/data/mailpit.db"
  volumes:
    - mailpit_data:/data
```

Thêm `mailpit_data` vào named volumes. Với Backend chạy trên host: SMTP host `localhost`, port `1025`; UI `http://localhost:8025`. Nếu Notification Service chạy trong Docker, SMTP host dùng tên service `mailpit`, không dùng `localhost`.

**Giới hạn:** Mailpit chỉ dùng Development/Testing; không gửi email ra Internet và không dùng trong Production.

### Docker/Infrastructure

- RabbitMQ, SQL Server, Mailpit chỉ bind localhost trong local development nếu không cần truy cập từ máy khác.
- Production dùng private Docker network; không public trực tiếp SQL Server, RabbitMQ AMQP hoặc Management UI.
- Bổ sung healthcheck phù hợp từng image/version; `depends_on: condition: service_healthy` nếu được Compose/runtime hỗ trợ.
- Có `restart: unless-stopped`, named persistent volumes và cấu hình resource phù hợp.
- Healthcheck không thay thế retry/reconnect ở ứng dụng.
- Bổ sung `.env.example`; file `.env` không commit.
- Xác nhận `docker compose config` không in secret thật vào log/CI output.
- Cấu hình Notification SMTP theo môi trường: Mailpit plaintext chỉ ở Development; Production/Staging bắt buộc TLS.

**Tiêu chí hoàn thành:** Compose khởi động dependency đúng; Healthcheck đạt; dữ liệu persistent; các service kết nối đúng hostname/port; không public cổng nội bộ trong Production.

---

# PHẦN III. P1 – TESTING VÀ QUALITY ASSURANCE (HẠNG MỤC 17–20)

## 17. Hoàn thiện Backend Unit Tests

**Project:** `backend/Tests/GiveAid.Tests` (điều chỉnh đúng tên project thực tế nếu repository khác).

Giữ các test class hiện có và bổ sung:

- `AuthServiceTests`: Register không cấp JWT; Login với EmailConfirmed true/false; IsActive; refresh rotation/reuse; revoke/revoke all.
- `EmailVerificationTests`: Verify hợp lệ, sai, hết hạn, đã dùng; Resend không lộ token hoặc account existence.
- `LoginLockoutTests`: sai 5 lần khóa 5 phút theo policy; đăng nhập đúng reset counter; tài khoản đang lockout bị từ chối.
- `PasswordResetTests`: Forgot Password chống enumeration; token reset hết hạn/sai; reset thành công; refresh token cũ bị thu hồi.
- `PasswordPolicyTests`: các password hợp lệ/không hợp lệ theo policy thống nhất.
- `LuhnValidationTests`: valid/invalid, độ dài, ký tự, ngày hết hạn, CVV.
- `DonationTrackingSecurityTests`: DTO không chứa PII; anonymous thiếu/sai token bị từ chối; owner/Admin theo quyền; hash/token constant-time comparison.
- `TransactionCodeCollisionTests`: unique collision retry; retry vượt giới hạn; DbContext state; idempotency key.
- `InvitationTests`: validation, authorization, rate limit.
- `PermissionTests`: `PermissionAuthorizationHandler`, AdminOnly và User access.
- `EmailTemplateSecurityTests`: HTML encoding và URL validation.

Dùng mock cho dependency ở Unit Test; không dùng EF InMemory để khẳng định hành vi đặc thù SQL Server như unique constraint/error number. Phần đó phải kiểm tra ở Integration Tests.

**Tiêu chí hoàn thành:** test chạy repeatable, không phụ thuộc dịch vụ bên ngoài, bao phủ cả positive và negative cases; báo cáo coverage được lưu.

## 18. Bổ sung Backend Integration Tests

**Project:** `backend/Tests/GiveAid.IntegrationTests` hoặc cấu trúc tương đương.

Dùng `WebApplicationFactory` và Testcontainers/service containers cho dependency thật ở phạm vi cần thiết.

- SQL Server: migrations, seed, CRUD, unique constraints, transaction rollback, persistence và retry.
- RabbitMQ/MassTransit: publish event, consumer nhận, retry, error/DLQ, reconnect.
- Transactional Outbox: commit business data + outbox; dispatch sau khi broker hoạt động; kiểm tra không mất message.
- API Gateway/YARP: routing, auth forwarding, anti-header spoofing (`X-User-*`), rate limiting.
- Authentication/Authorization: 401/403, Admin vs User, EmailConfirmed enforcement, cookie refresh flow, CSRF rejection.
- Donation: tracking token hash, public DTO không PII, idempotency và payment mock.
- Notification: Mailpit nhận email trong integration/e2e environment; kiểm tra nội dung/link không chứa secret ngoài người nhận dự kiến.

**Tiêu chí hoàn thành:** test chạy trên dịch vụ thật hoặc container tương ứng, không dùng mock để thay thế toàn bộ tích hợp cần xác nhận.

## 19. Bổ sung Frontend E2E Tests bằng Playwright

Cài `@playwright/test`, tạo `playwright.config.ts` và thư mục `frontend/e2e/`.

Các kịch bản cần bao phủ:

1. Register hợp lệ; tài khoản ở trạng thái chưa xác thực.
2. Login trước xác thực bị chặn và không có JWT.
3. Email Verification xuất hiện trong Mailpit.
4. Bấm link Verify và xác nhận thành công.
5. Login thành công sau Verify.
6. Logout và cookie refresh bị xóa/thu hồi theo thiết kế.
7. Reload trang thực hiện silent refresh; Refresh Token không đọc được từ JS.
8. Forgot Password nhận email trong Mailpit.
9. Reset Password hợp lệ; token sai/hết hạn bị từ chối.
10. Donation mock với dữ liệu Luhn hợp lệ.
11. Card invalid/expired/CVV invalid bị từ chối; không lưu dữ liệu thẻ.
12. Anonymous Donation Tracking thiếu/sai token bị từ chối.
13. Tracking đúng token chỉ trả public fields, không PII.
14. User Profile, Donation History và Programme Registration.
15. Friend Invitation từ UI và nhận email.
16. Admin Dashboard/CRUD; User không truy cập được chức năng Admin (403/redirect).

Có thể gộp test theo spec file nhưng phải báo cáo rõ số kịch bản và kết quả thực tế. Test phải dùng dữ liệu riêng, có cleanup và không phụ thuộc dữ liệu thủ công từ máy phát triển.

**Tiêu chí hoàn thành:** luồng chính chạy tự động trên browser thật/headless, có screenshot/trace khi fail.

## 20. Hoàn thiện CI Testing

**File:** `.github/workflows/ci.yml`.

- Giữ các bước Backend Restore/Build/Unit Tests và Frontend Lint/Build/Vitest đang có.
- Bổ sung Backend Integration Tests với SQL Server và RabbitMQ service containers/Testcontainers.
- Bổ sung Mailpit cho test luồng email nếu cần.
- Bổ sung Playwright E2E job, cài browser dependencies và khởi động toàn bộ app/dependencies cần thiết.
- Tạo script `npm run e2e` (hoặc tên thống nhất) thay vì phụ thuộc lệnh thủ công không chuẩn hóa.
- Upload `.trx`, coverage, Playwright HTML report, screenshots/traces khi fail; đảm bảo artifact không chứa secret hoặc PII thật.
- Chạy pipeline trên Pull Request và push tới `main`/`develop` theo workflow policy của repository.
- Bảo vệ branch bằng required checks nếu repository settings cho phép.
- Không ghi secret ra console hoặc artifact.

**Tiêu chí hoàn thành:** pipeline fail khi Build/Test bắt buộc fail; có bằng chứng CI run đạt trên nhánh mục tiêu.

---

# PHẦN IV. P2 – TÀI LIỆU VÀ BÀN GIAO (HẠNG MỤC 21–26)

## 21. Hoàn thiện Project Report

Tạo `docs/PROJECT_REPORT.md` hoặc bản Word/PDF theo specification eProject. Bao gồm 13 mục đã nêu trong kế hoạch gốc:

1. Certificate of Completion (chỉ đính kèm chứng nhận thực tế được cấp; không tự tạo chứng nhận).
2. Table of Contents.
3. Problem Definition.
4. Customer Requirement Specification (SRS v1.0).
5. Project Plan.
6. E-R Diagrams cho IdentityDb, DonationDb và ContentDb.
7. Algorithms (Luhn, Token Rotation, Gateway Security và logic quan trọng khác).
8. GUI Standards Document.
9. Interface Design Document.
10. Task Sheet.
11. Project Review & Monitoring Report.
12. Unit Testing Checklist theo 20 AC Criteria.
13. Final Checklist.

Nội dung phải khớp với source code và kết quả kiểm thử; không ghi chức năng chưa triển khai là đã hoàn thành.

## 22. Hoàn thiện Database Documentation

Tạo `docs/DATABASE_DOCUMENTATION.md` và ERD có thể render/đọc được:

- IdentityDb: tables, PK/FK, indexes, quan hệ và Identity entities.
- DonationDb: donations, transaction code, tracking token hash, Outbox và các quan hệ liên quan.
- ContentDb: NGO, Campaign/Cause, Programme, Content, Query/Invitation và các entity thực tế trong source.
- Giải thích Database-per-service; nêu rõ không tạo FK cross-database nếu kiến trúc không hỗ trợ.
- Ghi chú migration/version và cách khởi tạo schema.
- Kiểm tra ERD khớp schema thực tế, không chỉ vẽ theo dự kiến.

**Sản phẩm:** 3 ERD (PNG/SVG/PDF hoặc Mermaid source) và tài liệu mô tả.

## 23. Hoàn thiện Testing Documentation

Tạo `docs/TESTING_DOCUMENTATION.md` và các file checklist phù hợp:

- Unit Testing Checklist.
- Integration Testing Checklist.
- E2E Test Cases.
- Test Cases cho Authentication, Email Verification, Password Reset, Lockout, Donation, Tracking, Content, Invitation, Admin, Gateway.
- Expected Result và Actual Result.
- Test environment, test data, phiên bản ứng dụng và thời điểm chạy.
- Lưu kết quả thật (TRX, coverage, Playwright report) và ghi nhận lỗi đã phát hiện/khắc phục.
- Đánh dấu 20 AC Criteria theo kết quả thực tế; không đánh dấu pass nếu chưa chạy.

## 24. Chuẩn bị Demo Data và Demo Script

Tạo `docs/DEMO_SCRIPT.md`.

- Chuẩn bị tài khoản Admin/User demo; seed an toàn, tài khoản demo chỉ dùng Development/Testing.
- Admin/User seed cần `EmailConfirmed = true` để có thể demo; mật khẩu phải lấy từ cấu hình môi trường hoặc secret an toàn, không ghi mật khẩu thật vào repository công khai.
- Chuẩn bị NGO, Campaign/Cause, Programme, Donation, Content và Query sample.
- Không sử dụng email, số điện thoại hoặc dữ liệu cá nhân thật.
- Kịch bản demo: Register → Verify bằng Mailpit → Login → xem Campaign → Donate Mock → Track Donation → Donation History → Programme Registration → Invite Friend → Admin Dashboard/CRUD → Reply Query → Forgot Password → Reset Password.
- Có kịch bản dự phòng nếu SMTP provider ngoài hoặc mạng Internet không khả dụng; Development dùng Mailpit.

## 25. Hoàn thiện Deployment Guide và Backup/Restore

Tạo `docs/DEPLOYMENT_GUIDE.md`.

Bao gồm:

- Yêu cầu môi trường và phiên bản runtime/tooling.
- Cài đặt Backend/Frontend.
- Chạy Docker Compose.
- Cấu hình Environment Variables và `.env.example`.
- Cấu hình Mailpit trong Development; cấu hình SMTP TLS trong Production.
- Tạo Database/chạy migrations/seed.
- Healthcheck và kiểm tra service status.
- Cách xem log an toàn, không làm lộ secret/PII.
- Backup/Restore IdentityDb, DonationDb, ContentDb.
- Mã hóa backup, hạn chế quyền truy cập và thời hạn lưu giữ; không commit backup có dữ liệu cá nhân vào repository công khai.
- Troubleshooting các lỗi phổ biến (SQL, RabbitMQ, SMTP/Mailpit, Gateway, CORS/Cookie).
- Tách hướng dẫn Development và Production; không dùng credential demo ở Production.

## 26. Đóng gói và bàn giao

- Rà soát source, loại log/cache/build artifact không cần thiết (`.logs/`, `test-results/`, `node_modules`, `bin`, `obj` nếu không thuộc gói bàn giao).
- Kiểm tra `.gitignore`, secret scan và `git status`.
- Giữ Git history theo quyết định; không force push.
- Backup mới nhất cho 3 Database trong khu vực lưu trữ được bảo vệ; cung cấp checksum và hướng dẫn restore.
- Cập nhật README, BACKLOG và ROADMAP theo tình trạng source và test thực tế.
- Chuẩn bị `docs/STATUS_MAIL_2.md`.
- Kiểm tra từ một máy/môi trường sạch có thể làm theo Deployment Guide để chạy được hệ thống.
- Chuẩn bị source ZIP, report, ERD, test report, demo script, deployment guide và database backup theo yêu cầu nộp.

---

## 4. Cấu hình Development – Mailpit

Mailpit là SMTP sink cho Development/Testing, giúp xem email và bấm Verify/Reset link mà không gửi thư ra ngoài.

### 4.1. Docker Compose

```yaml
mailpit:
  image: axllent/mailpit:latest
  container_name: giveaid-mailpit
  restart: unless-stopped
  ports:
    - "127.0.0.1:8025:8025"
    - "127.0.0.1:1025:1025"
  environment:
    MP_MAX_MESSAGES: "5000"
    MP_DATABASE: "/data/mailpit.db"
  volumes:
    - mailpit_data:/data
```

Bổ sung volume:

```yaml
volumes:
  mailpit_data:
```

### 4.2. Cấu hình Notification Service

Khi Notification Service chạy trực tiếp trên host:

```json
{
  "SmtpOptions": {
    "Host": "localhost",
    "Port": 1025,
    "Username": "",
    "Password": "",
    "SenderEmail": "noreply@giveaid.local",
    "SenderName": "Give-AID Platform",
    "EnableSsl": false,
    "EnableStartTls": false
  },
  "AppOptions": {
    "FrontendBaseUrl": "http://localhost:5173"
  }
}
```

Nếu Notification Service chạy bên trong Docker, SMTP Host phải là hostname service `mailpit`, không phải `localhost`.

- Mailpit UI: `http://localhost:8025`
- SMTP: `localhost:1025` từ host
- Chỉ dùng plaintext/no-auth trong Development/Testing local.
- Không dùng Mailpit trong Production.

---

## 5. Kế hoạch kiểm thử và xác minh

### 5.1. Automated Tests

**Backend Build và Unit/Integration Tests**

```powershell
dotnet build backend/eProject.slnx -c Release
dotnet test backend/eProject.slnx -c Release --verbosity normal
```

**Frontend Lint, Typecheck, Unit Test và Build**

```powershell
npm --prefix frontend ci
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build
```

Nếu chưa có script `typecheck` hoặc `e2e`, bổ sung script tương ứng vào `frontend/package.json` và tài liệu hóa lệnh chính xác.

**Playwright E2E**

```powershell
npm --prefix frontend run e2e
```

**Docker Compose**

```powershell
docker compose config --quiet
docker compose up -d
docker compose ps
```

Kiểm tra logs/healthcheck của SQL Server, RabbitMQ và Mailpit. Không đưa secret thật vào command history hoặc CI output.

### 5.2. Manual Verification

Thực hiện ít nhất các luồng sau trên trình duyệt:

1. Register → kiểm tra response không có Access/Refresh Token.
2. Trước khi xác thực, thử Login → bị từ chối.
3. Mở Mailpit `http://localhost:8025`, nhận email Verify và bấm link.
4. Verify thành công → Login thành công.
5. Kiểm tra cookie Refresh Token có HttpOnly, đúng SameSite/Secure/Path; JS không đọc được cookie.
6. Reload trang → silent refresh khôi phục phiên; logout → cookie bị xóa và token bị thu hồi.
7. Gửi request giả mạo CSRF/origin không hợp lệ → bị từ chối.
8. Đăng nhập sai đủ số lần → Account Lockout hoạt động.
9. Donate Mock với Luhn hợp lệ; thử Luhn sai, thẻ hết hạn, CVV sai.
10. Xác nhận Database và log không lưu PAN/CVV.
11. Donation Tracking anonymous thiếu/sai token → bị từ chối; token hợp lệ → chỉ trả public fields.
12. Owner/Admin tra cứu theo đúng quyền.
13. Friend Invitation từ UI → email xuất hiện trong Mailpit.
14. Admin CRUD/Reply Query; User không truy cập chức năng Admin.
15. Forgot Password → nhận email Mailpit → Reset Password → Login bằng mật khẩu mới.
16. Tắt RabbitMQ rồi bật lại → service reconnect; kiểm tra message/outbox không mất hoặc tạo side effect trùng.
17. Kiểm tra Git status và secret scan lần cuối.

---

## 6. Tiêu chí nghiệm thu cuối cùng (29 tiêu chí)

Chỉ đánh dấu **PASS** khi đã có bằng chứng thực tế (test result, screenshot, log đã che dữ liệu nhạy cảm, CI run hoặc tài liệu được kiểm tra).

| # | Tiêu chí | Bằng chứng tối thiểu |
|---:|---|---|
| 1 | Backend Build thành công ở Release. | Build log/CI artifact. |
| 2 | Frontend lint, typecheck và build thành công. | CI artifact. |
| 3 | Docker Compose khởi động các dependency đúng. | `docker compose ps` và health status. |
| 4 | SQL Server và RabbitMQ hoạt động, kết nối được. | Integration Test/healthcheck. |
| 5 | Database được migration/seed đúng. | Migration log và kiểm tra schema. |
| 6 | API Gateway định tuyến chính xác. | Gateway Integration Tests. |
| 7 | Authentication/Authorization hoạt động đúng. | Auth tests 401/403 và role tests. |
| 8 | Email Verification end-to-end hoạt động. | Mailpit email + E2E result. |
| 9 | Password Reset end-to-end hoạt động. | Mailpit email + E2E result. |
| 10 | Account Lockout hoạt động theo policy. | Lockout Unit/Integration Test. |
| 11 | Donation Mock hoạt động đúng. | Donation tests. |
| 12 | Luhn/Expiry/CVV validation hoạt động đúng. | Card validation tests; không có PAN/CVV trong DB/log. |
| 13 | Donation Tracking không làm lộ PII. | Security tests và response assertion. |
| 14 | Friend Invitation hoạt động từ Frontend đến Backend/Email. | E2E test và Mailpit message. |
| 15 | RabbitMQ và Transactional Outbox xử lý message đúng. | Integration tests, retry/DLQ evidence. |
| 16 | Refresh Token Rotation, HttpOnly Cookie và CSRF hoạt động đúng. | Cookie/security integration tests. |
| 17 | Backend Unit Tests đạt. | `dotnet test` report. |
| 18 | Backend Integration Tests đạt. | Integration test report. |
| 19 | Frontend E2E Tests đạt. | Playwright HTML report. |
| 20 | GitHub Actions CI đạt trên nhánh mục tiêu. | Link/run ID CI. |
| 21 | Không còn credential mặc định/secret hardcode trong cấu hình Production. | Secret scan + config review. |
| 22 | Không còn lỗi bảo mật nghiêm trọng chưa xử lý trong phạm vi audit. | Security checklist/sign-off. |
| 23 | Project Report hoàn chỉnh. | Report được rà soát. |
| 24 | ERD đầy đủ cho 3 Database. | ERD và schema đối chiếu. |
| 25 | Unit Testing Checklist hoàn chỉnh. | Checklist 20 AC có kết quả thực tế. |
| 26 | Demo Data và Demo Script đầy đủ. | Demo run-through. |
| 27 | Deployment Guide đầy đủ và chạy được. | Thực hiện theo guide trên môi trường sạch. |
| 28 | Có Database Backup và hướng dẫn Restore đã thử. | Backup, checksum và restore test. |
| 29 | README, BACKLOG và ROADMAP phản ánh đúng source/test. | Review tài liệu cuối cùng. |

---

## 7. Quản lý tiến độ và Definition of Done

Mỗi hạng mục trong 26 hạng mục phải có các trường theo dõi:

| Trường | Nội dung |
|---|---|
| ID | 1–26 |
| Priority | P0 / P1 / P2 |
| Status | Chưa bắt đầu / Đang thực hiện / Chờ kiểm thử / Đạt |
| Owner | Người phụ trách |
| Branch/PR | Nhánh và Pull Request liên quan |
| Files | File chính đã thay đổi |
| Tests | Unit/Integration/E2E liên quan |
| Evidence | Link CI, report, screenshot hoặc log đã làm sạch |
| Completed Date | Ngày hoàn thành thực tế |

**Definition of Done cho mỗi hạng mục:**

1. Code thay đổi đã được review.
2. Không tạo thêm secret, PII leak hoặc lỗi bảo mật mới.
3. Có test tương ứng cho logic và trường hợp lỗi.
4. Test liên quan đã chạy và PASS.
5. Cấu hình/tài liệu liên quan được cập nhật.
6. Không đánh dấu Done chỉ vì code đã được viết hoặc commit.

**Definition of Done cho toàn dự án:** cả 29 tiêu chí nghiệm thu đều có bằng chứng PASS hoặc có phê duyệt ngoại lệ được ghi rõ; không còn P0 mở; các P1/P2 theo phạm vi đã được hoàn tất; hướng dẫn triển khai và restore được thử nghiệm thực tế.

---

## 8. Rủi ro và lưu ý triển khai

| Rủi ro | Biện pháp |
|---|---|
| Email provider/SMTP lỗi | Dùng Mailpit trong Development; Outbox/retry và Resend trong môi trường thật. |
| Token bị lộ qua URL/log | Không log URL; strip token khỏi URL; no-referrer; không có third-party script trên trang token. |
| Cookie không hoạt động qua Gateway/CORS | Test origin, credentials, SameSite, Secure, Path và CSRF trong Integration/E2E. |
| RabbitMQ khởi động chậm/mất kết nối | Healthcheck, retry/backoff, reconnect và DLQ. |
| Duplicate Donation do client retry | Idempotency Key và unique constraint. |
| Retry DbContext gây trạng thái lỗi | DbContext mới hoặc detach/clear entity có kiểm soát. |
| Secret cũ vẫn hiệu lực trong Git history | Rotate/revoke; giữ history theo quyết định; không chỉ xóa khỏi HEAD. |
| Backup chứa PII/secret | Mã hóa, hạn chế quyền, không commit công khai và có retention policy. |
| Test phụ thuộc dữ liệu local | Seed dữ liệu tự động, cô lập test và cleanup. |
| Tài liệu nói quá mức so với code | Chỉ ghi PASS khi có test/bằng chứng và review cuối. |

---

## 9. Kết luận

Kế hoạch này giữ nguyên định hướng và 26 hạng mục chính trong tài liệu ban đầu, đồng thời cập nhật các quyết định đã thống nhất và bổ sung các kiểm soát còn thiếu. Không yêu cầu viết lại kiến trúc Microservices hay xây dựng lại các module đã có.

Thứ tự triển khai chính thức:

**P0 – Bảo mật và luồng cốt lõi → P1 – Chức năng/Kỹ thuật → P1 – Testing/QA → P2 – Tài liệu/Bàn giao.**

Give-AID chỉ được xác nhận hoàn thiện khi các chức năng chạy end-to-end, các kiểm thử bắt buộc đạt, các lỗi bảo mật đã xác định được xử lý và hồ sơ bàn giao phản ánh đúng trạng thái thực tế của source code.
