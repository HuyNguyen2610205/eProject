# KẾ HOẠCH HOÀN THIỆN GIVE-AID NGO PLATFORM (eProject)

**Phiên bản:** 2.1 – Kế hoạch sau triển khai và rà soát source lần cuối  
**Ngày cập nhật:** 01/12/2026  
**Nhánh/source được rà soát:** `Give-AID-eProject-20261201(1).zip`  
**Tài liệu baseline:** `Ke-hoach-hoan-thien-Give-AID-v2.docx` và `ke-hoach-hoan-thien-give-aid.md`  
**Phạm vi:** Giữ nguyên 26 hạng mục chính, 4 giai đoạn và 29 tiêu chí nghiệm thu của kế hoạch v2.0.

---

## 1. Mục đích của phiên bản 2.1

Phiên bản này cập nhật kế hoạch v2.0 sau khi rà soát source ZIP mới nhất. Mục tiêu không phải xây dựng lại project, mà là:

1. Ghi nhận các hạng mục đã được triển khai trong source mới.
2. Tách biệt rõ **đã có code**, **đã có báo cáo test**, và **đã được xác minh độc lập**.
3. Chỉ giữ lại các việc cần sửa, gia cố, kiểm thử hoặc bổ sung bằng chứng.
4. Giữ nguyên kiến trúc Microservices, YARP API Gateway, Database-per-service, RabbitMQ, MassTransit và Transactional Outbox.
5. Chốt lộ trình cuối cùng để nghiệm thu và bàn giao.

> **Nguyên tắc trạng thái:** Source code có triển khai không đồng nghĩa runtime đã được xác minh. Các kết quả PASS được nêu trong `docs/TESTING_DOCUMENTATION.md` là kết quả do project cung cấp; trong lần rà soát này chưa chạy lại độc lập toàn bộ .NET, Docker và Playwright. ZIP hiện tại cũng không chứa `.trx`, coverage report, Playwright HTML report hoặc thư mục `.git` để kiểm chứng độc lập các bằng chứng đó.

## 2. Kết luận audit hiện tại

### 2.1. Những phần đã được triển khai trong source

- Email Verification bắt buộc; `RegisterAsync` không cấp Access Token/Refresh Token; Login chặn tài khoản chưa xác thực.
- Resend Verification và Forgot Password đã loại bỏ việc trả raw token trong response.
- Frontend đã có luồng Verify Email và Reset Password kết nối API.
- Mailpit đã có trong Docker Compose; có cấu hình Development/Production riêng.
- SMTP certificate validation bypass đã được loại bỏ.
- Donation Tracking dùng `TrackingTokenHash`, `PublicDonationTrackResponse` và kiểm tra token cho truy cập anonymous.
- Refresh Token dùng HttpOnly Cookie; Access Token giữ trong memory; đã có CSRF/CORS/Origin handling và silent refresh.
- Account Lockout, Password Policy, Luhn, Expiry và CVV validation đã được bổ sung.
- Transaction Code retry và Backend Idempotency Key đã có triển khai.
- RabbitMQ/MassTransit, retry/error queue và Outbox được cấu hình.
- Đã có Backend Unit Tests, Backend Integration Tests, Frontend Vitest và Playwright E2E.
- Đã có GitHub Actions workflow cho Backend, Frontend, Integration và E2E.
- Đã có Project Report, Database Documentation, 3 ERD, Testing Documentation, Demo Script, Deployment Guide và Status Mail.

### 2.2. Các vấn đề còn lại được xác định trong audit

| ID | Vấn đề | Mức độ | Kết luận |
|---|---|---|---|
| R-01 | Frontend sinh Idempotency Key mới ở mỗi lần submit, không giữ key khi retry sau timeout/mất response | P1 – Cao | Cần sửa |
| R-02 | Notification consumer chống trùng bằng `IMemoryCache`, mất dữ liệu khi restart và không dùng chung giữa nhiều instance | P1 – Cao | Cần chuyển sang Inbox/ProcessedMessages bền vững |
| R-03 | Event Outbox/RabbitMQ còn mang raw Verification Token, Password Reset Token và Tracking Token/link | P1 – Bảo mật | Cần bảo vệ payload nhạy cảm khi lưu và truyền |
| R-04 | Playwright cho Programme Registration dùng `if (joinBtn.count() > 0)`, nên có thể bỏ qua chức năng mà test vẫn PASS | P1 – QA | Cần assertion bắt buộc |
| R-05 | Tài liệu `docs/*.md` còn liên kết tuyệt đối dạng `file:///<DRIVE>:/Users/<USER>/.../eProject/...` (khoảng 55 liên kết) | P2 – Tài liệu | Cần thay bằng relative links |
| R-06 | Friend Invitation đã bị gỡ khỏi DB/Backend/Frontend nhưng còn là tiêu chí trong kế hoạch baseline | Phạm vi | Chỉ N/A sau khi có phê duyệt thay đổi phạm vi được lưu lại |
| R-07 | GitHub Actions workflow đã có nhưng tài liệu ghi chưa có Run ID thực tế trên GitHub | Nghiệm thu | Cần push và lưu CI run evidence |
| R-08 | SMTP TLS Production/Staging chưa có bằng chứng kết nối với provider thật | Production | Cần kiểm thử trên staging nếu triển khai môi trường này |
| R-09 | ZIP không chứa `.trx`, coverage, Playwright report hoặc backup `.bak`; tài liệu có ghi kết quả nhưng artifact cần bàn giao riêng | Bàn giao | Cần tập hợp artifact an toàn |
| R-10 | ZIP không có `.git`; không thể xác minh lịch sử commit hoặc việc rotate secret trong Git history | Bảo mật/Git | Cần cung cấp kết quả secret scan và xác nhận rotate/revoke |

### 2.3. Phạm vi không cần xây dựng lại

Giữ nguyên các thành phần đã có: Microservices, YARP Gateway, 3 Database, Identity, Donation, Content, Notification, RabbitMQ/MassTransit, Outbox, Admin Portal, frontend React, Refresh Token Rotation, Mailpit, Docker Compose và CI workflow. Chỉ sửa các điểm cụ thể trong kế hoạch này.

---

## 3. Quy ước trạng thái

| Trạng thái | Ý nghĩa |
|---|---|
| **Đã triển khai trong source** | Đã tìm thấy code/config tương ứng trong ZIP. Chưa mặc định runtime đã đạt. |
| **Theo tài liệu báo PASS** | `docs/TESTING_DOCUMENTATION.md` hoặc `docs/PROJECT_REPORT.md` ghi PASS; cần đối chiếu artifact/CI nếu chưa có. |
| **Cần sửa** | Audit tìm thấy thiếu sót hoặc rủi ro cụ thể. |
| **Chờ xác minh bên ngoài** | Cần GitHub Actions, SMTP provider, repo settings hoặc môi trường triển khai thật. |
| **N/A có điều kiện** | Chỉ được chốt N/A sau khi thay đổi phạm vi được chủ dự án/giảng viên chấp thuận và lưu bằng chứng. |

Mỗi công việc còn lại cần ghi: người phụ trách, nhánh/PR, file thay đổi, test liên quan, kết quả, ngày hoàn thành và liên kết bằng chứng.

---

## 4. Ma trận trạng thái 26 hạng mục của kế hoạch v2.0

| # | Hạng mục | Trạng thái sau audit | Việc còn lại |
|---:|---|---|---|
| 1 | Email Verification | Đã triển khai trong source; tài liệu báo E2E PASS | Chạy lại E2E và lưu report; kiểm tra token không nằm trong URL log/telemetry/referrer |
| 2 | Resend Verification và Forgot Password | Đã triển khai trong source | Bổ sung/kiểm tra rate limit, Outbox payload encryption và evidence không log token |
| 3 | Donation Tracking API | Đã triển khai trong source | Kiểm tra lại response thực tế, rate limit và secret scan; bảo vệ raw token trong event/outbox |
| 4 | SMTP Security | Đã sửa certificate validation; Mailpit dùng Development | Kiểm thử TLS với SMTP provider thật ở Staging nếu có |
| 5 | Password Reset Email Link | Đã triển khai trong source; tài liệu báo E2E PASS | Chạy lại E2E và kiểm tra token URL không bị lưu trong log/referrer |
| 6 | Credentials và Secrets | Đã có `.env.example`, cấu hình env và tách môi trường | Xác minh Git history/rotate bằng secret scan; ZIP không có `.git` |
| 7 | Authentication/Email Verification bắt buộc | Đã triển khai trong source | Chạy lại test Register không cấp JWT, Login trước Verify bị chặn |
| 8 | Account Lockout | Đã triển khai trong source | Chạy lại Unit/Integration Test 5 lần sai/5 phút |
| 9 | Password Policy | Đã triển khai trong source | Chạy lại Backend/Frontend validation và i18n |
| 10 | Refresh Token Cookie và CSRF | Đã triển khai trong source | Chạy lại test cookie, CSRF, Origin, silent refresh và concurrent 401 |
| 11 | Card Validation Mock Payment | Đã triển khai trong source | Chạy lại Luhn/Expiry/CVV tests; xác nhận không có PAN/CVV trong DB/log |
| 12 | Email Template Security | Đã triển khai trong source | Chạy lại test HTML encoding/URL validation; kiểm tra mọi template mới |
| 13 | Transaction Code và Donation Idempotency | Backend đã có retry/idempotency; Frontend retry chưa an toàn | Sửa R-01; test request lặp và concurrent request |
| 14 | Friend Invitation | Đã gỡ theo migration `20261130_Drop_EmailInvitations.sql` | Chỉ chốt N/A sau khi có phê duyệt thay đổi phạm vi; cập nhật mọi ma trận liên quan |
| 15 | RabbitMQ/MassTransit/Outbox | Đã tích hợp retry/error queue/Outbox | Sửa R-02 và R-03; test restart, redelivery và nhiều instance |
| 16 | Docker Compose/Deployment | Đã có Compose Dev/Prod, Mailpit, healthcheck | Chạy clean-start trên môi trường sạch; lưu output `docker compose ps` và healthcheck |
| 17 | Backend Unit Tests | Có test classes; tài liệu báo 46/46 PASS | Chạy lại và lưu `.trx` + coverage report |
| 18 | Backend Integration Tests | Có project Testcontainers; tài liệu báo 7/7 PASS | Chạy lại với SQL Server/RabbitMQ/Mailpit và lưu `.trx` |
| 19 | Frontend E2E Tests | Có 4 test cases theo source; tài liệu báo PASS | Sửa R-04; chạy lại và lưu Playwright HTML report/trace |
| 20 | GitHub Actions CI | Workflow 4 jobs đã có | Push nhánh mục tiêu, lấy Run ID và lưu link CI thực tế |
| 21 | Secret/credential production | Tài liệu báo đã scan cấu hình | Cần bằng chứng scan/revoke; bật Secret Scanning/Push Protection nếu repo hỗ trợ |
| 22 | Security sign-off | Tài liệu báo PASS trong phạm vi Dev/Local | Chỉ sign-off phạm vi đã test; SMTP Production và secret history vẫn chờ xác minh |
| 23 | Project Report | File đã có | Sửa liên kết tuyệt đối R-05; cập nhật trạng thái/ngoại lệ cuối cùng |
| 24 | Database Documentation/3 ERD | Có tài liệu và 3 file ERD `.mmd` | Đối chiếu lần cuối với schema/migration; thay liên kết tuyệt đối nếu có |
| 25 | Testing Documentation | Có ma trận 29 tiêu chí | Chỉnh “4/4 Specs” thành “4/4 test cases trên 2 spec files”; cập nhật evidence thực tế |
| 26 | Đóng gói và bàn giao | Có Demo Script, Deployment Guide, Status Mail; backup được mô tả là lưu ngoài ZIP | Tập hợp artifact test, backup/checksum/restore evidence và Certificate chính thức khi được cấp |

---

# PHẦN I. P1 – CÁC VIỆC KỸ THUẬT CÒN PHẢI SỬA

## 5. R-01 – Sửa vòng đời Idempotency Key ở Frontend Donation

**Ưu tiên:** P1 – Cao  
**File chính:** `frontend/src/pages/DonatePage.tsx`, `frontend/src/services/donationService.ts`  
**Backend liên quan:** `backend/Services/Donation/Donation.Api/Services/Implementations/DonationService.cs`

### Hiện trạng

Backend đã nhận và tra cứu `IdempotencyKey` theo user, đồng thời có unique/retry logic. Tuy nhiên, `DonatePage.tsx` tạo một UUID mới bên trong mỗi lần submit. Nếu Backend đã commit Donation nhưng response bị mất, người dùng bấm lại sẽ tạo key mới và có thể tạo giao dịch thứ hai.

### Yêu cầu chỉnh sửa

1. Tạo key một lần cho một ý định giao dịch, ví dụ dùng `useRef<string | null>` hoặc state có kiểm soát.
2. Dùng lại cùng key cho mọi lần retry của cùng giao dịch khi timeout, lỗi mạng hoặc response không xác định.
3. Không tạo key mới chỉ vì người dùng bấm lại nút sau lỗi mạng.
4. Chỉ reset key khi giao dịch đã xác định thành công/thất bại cuối cùng hoặc người dùng chủ động hủy và bắt đầu một giao dịch mới.
5. Không lưu key cùng dữ liệu thẻ; không log thông tin thanh toán.
6. Xác định rõ cách xử lý trường hợp payload khác nhưng dùng lại cùng key: Backend nên từ chối với conflict nếu cùng key nhưng payload fingerprint khác, thay vì trả kết quả giao dịch không liên quan.

### Kiểm thử bắt buộc

- Request đầu tiên được Backend commit nhưng client không nhận response; retry phải trả cùng Donation.
- Hai request đồng thời cùng user/key chỉ tạo một Donation và một event Outbox.
- Cùng key nhưng payload khác phải bị từ chối rõ ràng.
- Key mới cho một Donation mới phải tạo giao dịch mới.

**Tiêu chí hoàn thành:** Một thao tác Donate chỉ sinh tối đa một giao dịch dù client retry sau timeout/mất response.

## 6. R-02 – Thay Consumer Idempotency Memory Cache bằng Inbox bền vững

**Ưu tiên:** P1 – Cao  
**File hiện tại:** `backend/Services/Notification/Notification.Api/Consumers/ConsumerIdempotencyHelper.cs`  
**Các consumer:** `DonationCompletedConsumer.cs`, `IdentityNotificationConsumers.cs`, `ContentNotificationConsumers.cs`  
**Database:** Notification DB hoặc một persistence store phù hợp với kiến trúc hiện tại.

### Hiện trạng

`ConsumerIdempotencyHelper` sử dụng `IMemoryCache` với TTL 24 giờ. Cache này mất khi service restart và không chia sẻ giữa nhiều instance. Vì vậy, redelivery sau restart hoặc chạy nhiều replica có thể lặp side effect.

### Yêu cầu chỉnh sửa

1. Tạo bảng/store `ProcessedMessages` hoặc Inbox bền vững.
2. Đặt unique constraint theo `(ConsumerName, MessageId)` hoặc khóa tương đương.
3. Ghi nhận message đã xử lý thành công một cách bền vững.
4. Khi nhận message trùng, bỏ qua side effect và acknowledge theo cơ chế MassTransit.
5. Xử lý concurrency bằng unique constraint/transaction, không dựa trên check-then-set trong memory.
6. Xác định trạng thái xử lý và chính sách retry khi consumer lỗi.
7. Thêm cleanup/retention policy cho processed message records.
8. Bổ sung Integration Tests: duplicate delivery, restart Notification Service, hai consumer instance, xử lý lỗi trước/sau khi gửi email.

**Lưu ý:** SMTP không bảo đảm exactly-once tuyệt đối nếu process crash sau khi provider nhận email nhưng trước khi app ghi nhận hoàn tất. Mục tiêu là durable deduplication và giảm tối đa gửi trùng; nếu provider hỗ trợ idempotency key thì tích hợp thêm.

**Tiêu chí hoàn thành:** Consumer deduplication tồn tại qua restart và hoạt động nhất quán khi chạy nhiều instance.

## 7. R-03 – Bảo vệ dữ liệu nhạy cảm trong Outbox/RabbitMQ

**Ưu tiên:** P1 – Bảo mật  
**Files cần rà soát:**

- `backend/Shared/GiveAid.Shared/Events/IntegrationEvents.cs`
- `backend/Services/Identity/Identity.Api/Services/Implementations/NotificationClient.cs`
- `backend/Services/Donation/Donation.Api/Services/Implementations/NotificationClient.cs`
- Notification consumers và Outbox configuration.

### Hiện trạng

Các integration event còn chứa raw Verification Token, Password Reset Token, Tracking Token hoặc link chứa token. Các payload này có thể tồn tại trong Outbox Database và RabbitMQ message store cho đến khi xử lý/xóa theo retention policy.

### Yêu cầu chỉnh sửa

1. Không log event payload, raw token, confirmation URL, reset URL hoặc tracking URL.
2. Mã hóa phần payload nhạy cảm trước khi ghi vào Outbox; chỉ Notification Service/consumer được phép giải mã để gửi email.
3. Quản lý encryption key ngoài source code bằng Environment Variables/Secret Manager; không lưu key chung trong cùng database với ciphertext.
4. Có kế hoạch rotation key và xử lý message cũ chưa được dispatch khi key thay đổi.
5. Giới hạn quyền đọc Outbox table, RabbitMQ Management UI, queue và backup.
6. Bật TLS cho RabbitMQ khi triển khai qua mạng không tin cậy; trong local Docker có thể dùng private/local binding.
7. Quy định retention/cleanup cho Outbox và message đã xử lý; không xóa dữ liệu chưa dispatch.
8. Đánh giá có thể thay raw token bằng reference/one-time delivery record hay không, miễn vẫn bảo đảm email có thể gửi sau khi transaction commit.
9. Bổ sung kiểm thử xác nhận token không xuất hiện ở log, test output, telemetry hoặc plaintext Outbox storage.

**Tiêu chí hoàn thành:** Token chỉ được giải mã ở nơi cần gửi email; dữ liệu lưu bền vững không chứa raw token ở dạng plaintext và quyền truy cập được giới hạn.

## 8. R-04 – Làm cho Playwright E2E assertion bắt buộc

**Ưu tiên:** P1 – QA  
**File:** `frontend/e2e/donation-programmes-admin.spec.ts`

### Hiện trạng

Programme Registration hiện dùng điều kiện `if ((await joinBtn.count()) > 0)`. Nếu nút không xuất hiện, test bỏ qua luồng đăng ký nhưng vẫn có thể PASS.

### Yêu cầu chỉnh sửa

1. Thay điều kiện `if` bằng `await expect(joinBtn).toBeVisible()`.
2. Sau khi bấm Join, xác nhận form/modal hiển thị.
3. Submit thông tin hợp lệ và kiểm tra success state hoặc record trong My Registrations.
4. Bổ sung test negative: dữ liệu thiếu/sai bị validation từ chối.
5. Nếu chương trình đã đăng ký, kiểm tra hành vi duplicate theo yêu cầu nghiệp vụ.
6. Test Admin CRUD phải fail nếu thiếu credentials trong job CI bắt buộc; không dùng `test.skip` trong required CI job mà không có job riêng/explicit reason.
7. Bảo đảm test cleanup dữ liệu test và không xóa dữ liệu ngoài phạm vi test.
8. Ghi đúng số test cases và số spec files trong Testing Documentation.

**Tiêu chí hoàn thành:** Không có chức năng quan trọng nào bị bỏ qua âm thầm mà test vẫn PASS.

---

# PHẦN II. P2 – TÀI LIỆU, EVIDENCE VÀ BÀN GIAO

## 9. R-05 – Sửa toàn bộ liên kết đường dẫn máy cá nhân

**Ưu tiên:** P2 – Bắt buộc trước khi gửi project  
**Phạm vi:**

- `docs/PROJECT_REPORT.md`
- `docs/DATABASE_DOCUMENTATION.md`
- `docs/TESTING_DOCUMENTATION.md`
- `docs/DEMO_SCRIPT.md`
- `docs/DEPLOYMENT_GUIDE.md`
- `docs/STATUS_MAIL_2.md`

### Yêu cầu

1. Thay các link tuyệt đối dạng `file:///<DRIVE>:/Users/<USER>/.../eProject/...` bằng relative link trong repository.
2. Kiểm tra tất cả link Markdown có mở được sau khi clone ZIP/repository sang máy khác.
3. Dùng đường dẫn từ vị trí file hiện tại, ví dụ:

```markdown
[AuthService.cs](../backend/Services/Identity/Identity.Api/Services/Implementations/AuthService.cs)
```

4. Kiểm tra anchor trong cùng tài liệu và link tới 3 ERD `.mmd`.
5. Chạy script rà link để không còn đường dẫn ổ đĩa cá nhân.

**Tiêu chí hoàn thành:** Tài liệu có thể đọc từ GitHub hoặc máy tính khác mà không phụ thuộc `C:/Users/HP/...`.

## 10. R-06 – Chốt thay đổi phạm vi Friend Invitation

**Hiện trạng:** Code và migration `20261130_Drop_EmailInvitations.sql` cho thấy Friend Invitation đã được gỡ; `PROJECT_REPORT.md` và `TESTING_DOCUMENTATION.md` đang đánh dấu N/A.

### Yêu cầu

1. Lưu quyết định thay đổi phạm vi: người phê duyệt, ngày, lý do, tác động SRS/AC.
2. Nếu giảng viên/chủ dự án chấp thuận bỏ tính năng: giữ N/A, cập nhật tất cả tài liệu/ma trận và không ghi là PASS.
3. Nếu không được chấp thuận: đưa tính năng vào backlog để khôi phục DB/API/UI và kiểm thử end-to-end.
4. Không nhầm Friend Invitation với Programme Registration; hai chức năng này là hai nghiệp vụ khác nhau.

**Tiêu chí hoàn thành:** Có phê duyệt rõ ràng cho trạng thái N/A hoặc có triển khai lại chức năng.

## 11. R-07 – Chạy GitHub Actions trên nhánh mục tiêu

**Ưu tiên:** P2 – Bằng chứng nghiệm thu

1. Commit các thay đổi đã review.
2. Push nhánh `develop` và tạo PR vào `main` nếu quy trình dự án yêu cầu.
3. Xác nhận đủ các job: Backend Unit, Backend Integration, Frontend, Playwright E2E.
4. Kiểm tra artifact `.trx`, coverage, Playwright report/trace được upload.
5. Lưu URL và Run ID của CI vào `docs/TESTING_DOCUMENTATION.md` và `docs/STATUS_MAIL_2.md`.
6. Không đưa secret/PII vào log hoặc artifact.
7. Nếu job E2E cần Admin credentials, cung cấp ephemeral secret trong CI; không skip test bắt buộc.

**Tiêu chí hoàn thành:** Có GitHub Actions run thật trên nhánh mục tiêu với toàn bộ required checks xanh.

## 12. R-08 – Xác minh SMTP TLS ở Staging/Production (nếu triển khai)

1. Mailpit tiếp tục chỉ dùng Development/Testing.
2. Cấu hình một SMTP provider hoặc transactional email provider cho Staging.
3. Kiểm tra TLS certificate validation, STARTTLS/SSL mode và lỗi kết nối.
4. Xác nhận hệ thống không fallback âm thầm sang plaintext khi TLS thất bại.
5. Không ghi credential thật vào source, `.env.example`, screenshot hoặc test artifact.
6. Lưu kết quả test đã che địa chỉ/credential nhạy cảm.

**Tiêu chí hoàn thành:** SMTP TLS được xác minh trên provider thật nếu phạm vi nghiệm thu có Staging/Production. Nếu đồ án chỉ yêu cầu local/demo, ghi rõ chưa triển khai SMTP production thay vì đánh dấu đã test.

## 13. R-09 – Đóng gói Test Evidence và Backup/Restore

### Test artifacts cần bàn giao

- Backend Unit Test `.trx`.
- Backend Integration Test `.trx`.
- Coverage report (`coverage.cobertura.xml` hoặc định dạng được chọn).
- Frontend Vitest output.
- Playwright HTML report, screenshot/trace khi fail.
- GitHub Actions URL/Run ID.

### Database backup cần lưu riêng

- `IdentityDb` backup.
- `DonationDb` backup.
- `ContentDb` backup.
- SHA-256 checksum cho từng file.
- Kết quả `RESTORE VERIFYONLY`.
- Kết quả trial restore vào database tạm.

Không commit file `.bak` có dữ liệu người dùng hoặc secret lên repository public. Lưu backup trong vị trí được kiểm soát quyền truy cập và mã hóa khi cần.

## 14. R-10 – Xác minh Secret Management và Git History

1. Chạy Gitleaks hoặc secret scanner trên working tree và lịch sử Git đầy đủ.
2. Nếu phát hiện secret cũ còn hiệu lực: revoke/rotate ngay.
3. Giữ nguyên Git history theo quyết định; không force push trong kế hoạch mặc định.
4. Bật GitHub Secret Scanning/Push Protection nếu repository hỗ trợ.
5. Lưu kết quả scan không chứa secret thật.
6. Vì ZIP không có `.git`, cần thực hiện bước này trên repository clone thật.

**Tiêu chí hoàn thành:** Không còn secret hiệu lực bị commit; secret đã lộ được revoke/rotate; có bằng chứng scan repository.

---

## 15. Cập nhật trạng thái 29 tiêu chí nghiệm thu

Bảng dưới đây phân biệt trạng thái đã ghi trong tài liệu project với trạng thái sau audit. Không tự động giữ PASS nếu phát hiện test đang bỏ qua chức năng hoặc chưa có bằng chứng độc lập.

| # | Tiêu chí | Trạng thái sau audit | Bằng chứng cần có để chốt |
|---:|---|---|---|
| 1 | Backend Release Build | Theo tài liệu báo PASS | CI log/artifact mới nhất |
| 2 | Frontend lint/typecheck/build | Theo tài liệu báo PASS | CI artifact mới nhất |
| 3 | Docker Compose dependency | Theo tài liệu báo PASS | `docker compose ps`, healthcheck trên clean environment |
| 4 | SQL Server và RabbitMQ kết nối | Theo tài liệu báo PASS | Integration test result |
| 5 | Migration/seed Database | Theo tài liệu báo PASS | Khởi tạo DB sạch và schema check |
| 6 | API Gateway routing | Theo tài liệu báo PASS | Gateway Integration Test |
| 7 | Authentication/Authorization | Theo tài liệu báo PASS | 401/403, role, email-confirmation tests |
| 8 | Email Verification E2E | Theo tài liệu báo PASS | Playwright + Mailpit report |
| 9 | Password Reset E2E | Theo tài liệu báo PASS | Playwright + Mailpit report |
| 10 | Account Lockout | Theo tài liệu báo PASS | Lockout tests |
| 11 | Donation Mock | Theo tài liệu báo PASS | Donation tests và E2E |
| 12 | Luhn/Expiry/CVV và không lưu PAN/CVV | Theo tài liệu báo PASS | Unit/Integration/E2E và DB/log review |
| 13 | Donation Tracking không lộ PII | Đã triển khai; cần bổ sung retry/idempotency end-to-end | Security tests và response assertions |
| 14 | Friend Invitation | N/A có điều kiện | Phê duyệt thay đổi phạm vi được lưu lại |
| 15 | RabbitMQ/Outbox | Có triển khai; còn hardening Inbox và payload token | Duplicate/restart/multi-instance tests; Outbox inspection |
| 16 | Refresh Token/HttpOnly/CSRF | Theo tài liệu báo PASS | Cookie + CSRF integration/E2E |
| 17 | Backend Unit Tests | Tài liệu báo 46/46 PASS | `.trx` và coverage artifact |
| 18 | Backend Integration Tests | Tài liệu báo 7/7 PASS | `.trx` và test environment details |
| 19 | Frontend E2E | Tài liệu báo 4/4; Programme check hiện có thể bị skip âm thầm | Sửa assertion và chạy lại Playwright report |
| 20 | GitHub Actions CI | Chờ CI run thực tế | Run URL/Run ID trên nhánh mục tiêu |
| 21 | Không có secret hardcode trong Production | Tài liệu báo PASS; Git history chưa xác minh trong ZIP | Gitleaks full-history report + rotate confirmation |
| 22 | Không còn lỗi bảo mật nghiêm trọng trong phạm vi audit | PASS chỉ trong phạm vi Dev/Local theo tài liệu; còn R-03 cần xử lý | Security review sau khi sửa R-03; ghi rõ scope |
| 23 | Project Report | Đã có; cần sửa local absolute links | Link check và review report |
| 24 | 3 ERD | Đã có; cần đối chiếu schema cuối | ERD/schema review |
| 25 | Testing Checklist | Đã có; cần sửa số liệu/spec wording và bổ sung evidence | Checklist + artifacts |
| 26 | Demo Data/Script | Theo tài liệu đã có | Demo run-through |
| 27 | Deployment Guide | Đã có; cần thử trên môi trường sạch | Clean-machine deployment record |
| 28 | Backup/Restore | Tài liệu ghi đã thực hiện; backup không nằm trong ZIP | Backup files + checksum + restore evidence |
| 29 | README/BACKLOG/ROADMAP | Đã cập nhật; cần đồng bộ sau khi xử lý các mục mới | Final documentation review |

> Tiêu chí #14 chỉ được tính là N/A khi có phê duyệt thay đổi phạm vi. Tiêu chí #20 chưa PASS cho đến khi có GitHub Actions Run ID thật. Các tiêu chí “theo tài liệu báo PASS” phải có artifact/log kiểm tra lại trước khi ký nghiệm thu.

---

## 16. Lệnh xác minh cuối cùng

Chạy trong môi trường phát triển sạch, sau khi đã cấu hình `.env` và khởi động dependency.

### 16.1. Backend

```powershell
dotnet restore backend/eProject.slnx
dotnet build backend/eProject.slnx -c Release --no-restore
dotnet test backend/Tests/GiveAid.Tests/GiveAid.Tests.csproj -c Release --logger "trx;LogFileName=unit-tests.trx"
dotnet test backend/Tests/GiveAid.IntegrationTests/GiveAid.IntegrationTests.csproj -c Release --logger "trx;LogFileName=integration-tests.trx"
```

### 16.2. Frontend

```powershell
npm --prefix frontend ci
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build
npm --prefix frontend run e2e
```

### 16.3. Docker và cấu hình

```powershell
docker compose config --quiet
docker compose up -d
docker compose ps
```

Kiểm tra SQL Server, RabbitMQ và Mailpit healthy. Mailpit UI Development: `http://localhost:8025`; SMTP từ host: `localhost:1025`.

### 16.4. Link và secret scan

```powershell
# Tìm local absolute links trong tài liệu
Get-ChildItem docs -Recurse -File -Filter *.md |
  Select-String -Pattern 'file:///[A-Z]:/Users/'

# Kiểm tra working tree; chạy Gitleaks full history trên repository clone thật
git status --short
```

Lệnh Gitleaks cụ thể tùy phiên bản cài đặt; cần chạy cả scan working tree và scan Git history, không chỉ scan file hiện tại.

---

## 17. Thứ tự thực hiện còn lại

| Thứ tự | Công việc | Ưu tiên | Điều kiện đóng |
|---:|---|---|---|
| 1 | R-01 – Giữ Idempotency Key qua retry ở DonatePage | P1 | Timeout/retry trả cùng Donation |
| 2 | R-03 – Mã hóa/bảo vệ token trong Outbox và message | P1 – Security | Không có raw token plaintext trong Outbox/log |
| 3 | R-02 – Durable Inbox/ProcessedMessages | P1 | Duplicate sau restart/multi-instance không lặp side effect |
| 4 | R-04 – Bắt buộc assertion Programme Registration/Admin E2E | P1 – QA | Test fail khi chức năng không xuất hiện |
| 5 | Chạy lại toàn bộ Unit/Integration/Vitest/Playwright | P1 – QA | Có `.trx`, coverage và Playwright report |
| 6 | Push và lấy GitHub Actions Run ID | P1 – Gate | Required jobs xanh trên nhánh mục tiêu |
| 7 | Xác minh Friend Invitation N/A | Scope Gate | Có quyết định phê duyệt rõ ràng |
| 8 | Sửa 55 local file links | P2 | Không còn `file:///<DRIVE>:/Users/...` |
| 9 | Tập hợp backup/checksum/restore evidence | P2 | Có artifact lưu an toàn và restore test |
| 10 | Secret scan full Git history | P2 – Security | Có scan report và xác nhận rotate/revoke |
| 11 | SMTP TLS Staging nếu thuộc phạm vi | Production Gate | Có kết quả provider TLS thật |
| 12 | Cập nhật README/BACKLOG/ROADMAP/Testing Docs | P2 | Tài liệu khớp source và kết quả test mới nhất |

---

## 18. Definition of Done

Một đầu việc chỉ được đánh dấu **Đạt** khi:

1. Code đã được review và không còn thay đổi chưa kiểm soát.
2. Test tương ứng đã được chạy trên đúng loại môi trường.
3. Test có cả positive case và negative/error case.
4. Có bằng chứng có thể kiểm tra lại: CI URL, `.trx`, coverage, Playwright report, screenshot hoặc log đã làm sạch.
5. Không tạo thêm secret exposure, PII leak hoặc side effect trùng.
6. Tài liệu liên quan được cập nhật.

### Definition of Done toàn dự án

- Không còn P0/P1 security issue đã biết chưa xử lý.
- R-01 đến R-04 đã được sửa và có test PASS.
- CI có Run ID thật trên nhánh mục tiêu.
- Friend Invitation có quyết định scope N/A được phê duyệt hoặc được triển khai lại.
- Tất cả 29 tiêu chí có trạng thái PASS/N/A có phê duyệt/ngoại lệ được ghi rõ; không tự đánh dấu PASS khi chưa có bằng chứng.
- Documentation links hoạt động ngoài máy của người phát triển.
- Backup/Restore evidence được lưu riêng an toàn.
- Clean-machine deployment đã được chạy thử theo Deployment Guide.

---

## 19. Kết luận

Source ZIP ngày 01/12/2026 cho thấy Give-AID đã hoàn thiện phần lớn các thay đổi của kế hoạch v2.0. Không cần viết lại kiến trúc hoặc xây dựng lại module chính. Giai đoạn tiếp theo tập trung vào bốn việc kỹ thuật quan trọng: **Idempotency Key phía Frontend, durable consumer idempotency, bảo vệ token trong Outbox/RabbitMQ và làm cho E2E assertion bắt buộc**. Sau đó hoàn tất CI run, xác minh Git history, sửa liên kết tài liệu và tập hợp bằng chứng bàn giao.

Project chỉ được công nhận hoàn thiện sau khi các việc còn lại có test/evidence tương ứng và 29 tiêu chí nghiệm thu được chốt đúng trạng thái thực tế.
